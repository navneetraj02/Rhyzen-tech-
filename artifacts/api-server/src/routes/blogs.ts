import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { Router, type IRouter } from "express";
import { z } from "zod";
import {
  extractBearerToken,
  requireEmployeeAuth,
  signEmployeeToken,
  verifyEmployeeToken,
} from "../lib/auth";
import {
  createBlogPost,
  deleteBlogPost,
  getBlogPostAuthor,
  listBlogPosts,
  subscribeToBlogEvents,
  toggleLikeBlogPost,
  type BlogAttachment,
} from "../lib/blogStore";
import {
  authenticateEmployeeAccount,
  listEmployees,
  registerEmployee,
} from "../lib/employeeStore";

const router: IRouter = Router();

const UPLOADS_DIR = process.env.UPLOADS_DIR
  ? path.resolve(process.env.UPLOADS_DIR)
  : path.resolve(process.cwd(), "uploads");
const MAX_FILE_BYTES = 100 * 1024 * 1024; // 100 MB

const ALLOWED_IMAGE_EXTS = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp", ".heic", ".heif", ".avif", ".tiff"]);
const BLOCKED_SCRIPT_EXTS = new Set([
  ".html",
  ".htm",
  ".xhtml",
  ".svg",
  ".js",
  ".mjs",
  ".cjs",
  ".php",
  ".jsp",
  ".asp",
  ".aspx",
  ".exe",
  ".msi",
  ".bat",
  ".cmd",
  ".com",
  ".scr",
]);

const attachmentSchema = z.object({
  id: z.string().min(1).max(100),
  name: z.string().min(1).max(200),
  url: z.string().min(1).max(500),
  mimeType: z.string().min(1).max(150),
  size: z.number().nonnegative(),
  kind: z.enum(["image", "file"]),
});

const signupRequestSchema = z.object({
  name: z.string().trim().min(2, "Full name is required").max(100),
  email: z.string().trim().email("Enter a valid work email").max(150),
  role: z.string().trim().min(2, "Role is required").max(120),
  badge: z.string().trim().max(32).optional(),
  password: z.string().trim().min(6, "Password must be at least 6 characters").max(100),
});

const authRequestSchema = z.object({
  email: z.string().trim().email("Enter a valid work email").max(150),
  passcode: z.string().trim().min(1, "Password or employee passcode is required"),
  name: z.string().trim().max(100).optional(),
  role: z.string().trim().max(120).optional(),
  badge: z.string().trim().max(32).optional(),
  image: z.string().trim().nullable().optional(),
});

const uploadRequestSchema = z.object({
  fileName: z.string().trim().min(1).max(200),
  mimeType: z.string().trim().min(1).max(150),
  dataBase64: z.string().min(1),
});

const createBlogRequestSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(180),
  excerpt: z.string().trim().max(400).optional(),
  content: z.string().trim().min(20, "Content must be at least 20 characters"),
  category: z.string().trim().min(2, "Category is required").max(60),
  authorName: z.string().trim().min(2, "Author name is required").max(100),
  authorRole: z.string().trim().min(2, "Author role is required").max(120),
  authorImage: z.string().trim().nullable().optional(),
  authorBadge: z.string().trim().max(32).optional(),
  tag: z.string().trim().max(40).optional(),
  attachments: z.array(attachmentSchema).max(25).optional(),
});

const likeRequestSchema = z.object({
  delta: z.union([z.literal(1), z.literal(-1)]).default(1),
});

// List RHYGEN employees for portal directory
router.get("/employees", async (_req, res, next) => {
  try {
    const employees = await listEmployees();
    res.json({ employees });
  } catch (err) {
    next(err);
  }
});

// Create a new employee account with work email & password
router.post("/auth/signup", async (req, res, next) => {
  try {
    const parsed = signupRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: "Please fill all required sign-up fields (password min 6 characters).",
        details: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const result = await registerEmployee(parsed.data);
    if ("error" in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    const token = signEmployeeToken({
      name: result.employee.name,
      email: result.employee.email,
      role: result.employee.role,
      badge: result.employee.badge,
      image: result.employee.image ?? null,
    });

    res.status(201).json({
      token,
      employee: result.employee,
    });
  } catch (err) {
    next(err);
  }
});

// Authenticate RHYGEN employee via personal password or company passcode
router.post("/auth/employee", async (req, res, next) => {
  try {
    const parsed = authRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: "Please enter your work email and password or passcode.",
        details: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const employee = await authenticateEmployeeAccount({
      email: parsed.data.email,
      secret: parsed.data.passcode,
      name: parsed.data.name,
      role: parsed.data.role,
      badge: parsed.data.badge,
      image: parsed.data.image ?? null,
    });

    if (!employee) {
      res.status(401).json({ error: "Invalid work email, password, or company passcode." });
      return;
    }

    const token = signEmployeeToken({
      name: employee.name,
      email: employee.email,
      role: employee.role,
      badge: employee.badge,
      image: employee.image ?? null,
    });

    res.json({ token, employee });
  } catch (err) {
    next(err);
  }
});

// Verify existing session token
router.get("/auth/session", (req, res) => {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ authenticated: false });
    return;
  }
  const employee = verifyEmployeeToken(token);
  if (!employee) {
    res.status(401).json({ authenticated: false });
    return;
  }
  res.json({ authenticated: true, employee });
});

// Upload image or shareable file for a blog post (requires employee auth)
router.post("/blogs/upload", requireEmployeeAuth, async (req, res, next) => {
  try {
    const parsed = uploadRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid upload payload." });
      return;
    }

    const { fileName, mimeType, dataBase64 } = parsed.data;
    const ext = path.extname(fileName).toLowerCase();
    const isImage =
      ALLOWED_IMAGE_EXTS.has(ext) ||
      (mimeType.startsWith("image/") && !mimeType.includes("svg"));

    if (BLOCKED_SCRIPT_EXTS.has(ext)) {
      res.status(400).json({
        error: "Executable or HTML/SVG script files are blocked for security. Zip the file if you need to share it.",
      });
      return;
    }

    const cleanedBase64 = dataBase64.includes(",") ? dataBase64.split(",")[1] : dataBase64;
    const buffer = Buffer.from(cleanedBase64, "base64");
    if (buffer.length === 0 || buffer.length > MAX_FILE_BYTES) {
      res.status(400).json({ error: "File size must be between 1 byte and 100 MB." });
      return;
    }

    await fs.mkdir(UPLOADS_DIR, { recursive: true });
    const safeBase = path
      .basename(fileName, ext)
      .replace(/[^a-zA-Z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48);
    const safeExt = (ext || (isImage ? ".png" : ".bin")).replace(/[^a-z0-9.]/g, "");
    const id = `${Date.now().toString(36)}-${crypto.randomBytes(4).toString("hex")}`;
    const storedName = `${id}-${safeBase || "upload"}${safeExt}`;
    await fs.writeFile(path.join(UPLOADS_DIR, storedName), buffer);

    const attachment: BlogAttachment = {
      id,
      name: path.basename(fileName),
      url: `/api/uploads/${storedName}`,
      mimeType,
      size: buffer.length,
      kind: isImage ? "image" : "file",
    };

    res.status(201).json({ attachment });
  } catch (err) {
    next(err);
  }
});

// List all published blogs (public)
router.get("/blogs", async (req, res, next) => {
  try {
    const category = typeof req.query.category === "string" ? req.query.category : undefined;
    const q = typeof req.query.q === "string" ? req.query.q.trim().toLowerCase() : undefined;

    let posts = await listBlogPosts();
    if (category && category !== "All") {
      posts = posts.filter((p) => p.category === category);
    }
    if (q) {
      posts = posts.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.excerpt.toLowerCase().includes(q) ||
          p.authorName.toLowerCase().includes(q) ||
          p.tag.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q),
      );
    }

    res.json({ posts });
  } catch (err) {
    next(err);
  }
});

// Real-time Server-Sent Events stream (public)
router.get("/blogs/stream", (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();

  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);

  const heartbeat = setInterval(() => {
    res.write(": ping\n\n");
  }, 25000);

  const unsubscribe = subscribeToBlogEvents((event) => {
    res.write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);
  });

  req.on("close", () => {
    clearInterval(heartbeat);
    unsubscribe();
  });
});

// Publish a new employee blog post (requires employee auth)
router.post("/blogs", requireEmployeeAuth, async (req, res, next) => {
  try {
    const parsed = createBlogRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: "Invalid blog payload",
        details: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const employee = (req as typeof req & { employee?: { name: string; email: string; role: string; badge: string; image?: string | null } }).employee;
    const post = await createBlogPost({
      ...parsed.data,
      authorName: employee?.name || parsed.data.authorName,
      authorEmail: employee?.email || null,
      authorRole: employee?.role || parsed.data.authorRole,
      authorBadge: employee?.badge || parsed.data.authorBadge,
      authorImage: employee?.image ?? parsed.data.authorImage,
    });
    res.status(201).json({ post });
  } catch (err) {
    next(err);
  }
});

// Toggle appreciation like on a blog post (public)
router.post("/blogs/:id/like", async (req, res, next) => {
  try {
    const parsed = likeRequestSchema.safeParse(req.body ?? {});
    const delta = parsed.success ? parsed.data.delta : 1;
    const postId = String(req.params.id);
    const post = await toggleLikeBlogPost(postId, delta);
    if (!post) {
      res.status(404).json({ error: "Blog post not found" });
      return;
    }
    res.json({ post });
  } catch (err) {
    next(err);
  }
});

// Delete a blog post (requires employee auth & author match)
router.delete("/blogs/:id", requireEmployeeAuth, async (req, res, next) => {
  try {
    const postId = String(req.params.id);
    const employee = (req as typeof req & { employee?: { name: string; email: string } }).employee;
    const owner = await getBlogPostAuthor(postId);
    if (!owner) {
      res.status(404).json({ error: "Blog post not found" });
      return;
    }
    const matchesEmail =
      Boolean(owner.authorEmail) &&
      Boolean(employee?.email) &&
      owner.authorEmail!.trim().toLowerCase() === employee!.email.trim().toLowerCase();
    const matchesLegacyName =
      !owner.authorEmail &&
      Boolean(employee?.name) &&
      owner.authorName.trim().toLowerCase() === employee!.name.trim().toLowerCase();

    if (!matchesEmail && !matchesLegacyName) {
      res.status(403).json({
        error: `Only the author (${owner.authorName}) can delete this blog post.`,
      });
      return;
    }

    const ok = await deleteBlogPost(postId);
    if (!ok) {
      res.status(404).json({ error: "Blog post not found" });
      return;
    }
    res.json({ deleted: true, id: postId });
  } catch (err) {
    next(err);
  }
});

export default router;
