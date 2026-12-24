/// <reference types="node" />
import crypto from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";
import pg from "pg";
import { put } from "@vercel/blob";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";

const { Pool } = pg;

interface BlogAttachment {
  id: string;
  name: string;
  url: string;
  mimeType: string;
  size: number;
  kind: "image" | "file";
}

interface EmployeePayload {
  name: string;
  email: string;
  role: string;
  badge: string;
  image?: string | null;
  exp: number;
}

const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_FILE_BYTES = 100 * 1024 * 1024; // 100 MB

const ALLOWED_IMAGE_EXTS = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".gif",
  ".bmp",
  ".heic",
  ".heif",
  ".avif",
  ".tiff",
]);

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

const SEED_EMPLOYEES = [
  {
    name: "Aditya Anand",
    email: "aditya@rhygentech.com",
    role: "Co-Founder · Electrical Systems & Business",
    badge: "IIT BOMBAY",
    image: "/aditya.png",
  },
  {
    name: "Sajal Deolikar",
    email: "sajal@rhygentech.com",
    role: "Co-Founder · Embedded Systems & Algorithms",
    badge: "IIT BOMBAY",
    image: "/sajal.png",
  },
  {
    name: "Sannidhya Kaushal",
    email: "sannidhya@rhygentech.com",
    role: "Co-Founder · Mechanical Design & Vehicle Integration",
    badge: "IIT BOMBAY",
    image: "/sannidhya.jpg",
  },
  {
    name: "Devyanee Mundhe",
    email: "devyanee@rhygentech.com",
    role: "Founding Team · Strategy Head",
    badge: "LSR",
    image: "/devyanee.jpg",
  },
  {
    name: "Divakar Kumar",
    email: "divakar@rhygentech.com",
    role: "Founding Team · Operations Head",
    badge: "IIT BOMBAY",
    image: "/divakar.jpg",
  },
  {
    name: "Kshitij Vaze",
    email: "kshitij@rhygentech.com",
    role: "Founding Team · Embedded Engineer",
    badge: "PCCOE",
    image: "/kshitij.jpg",
  },
  {
    name: "Harshvardhan Korgaonkar",
    email: "harshvardhan@rhygentech.com",
    role: "Mechanical Design Engineer",
    badge: "COEP",
    image: "/harshvardhan.jpg",
  },
  {
    name: "Soham Ganesh Devne",
    email: "soham@rhygentech.com",
    role: "Embedded Systems Engineer",
    badge: "PICT",
    image: "/soham.jpg",
  },
  {
    name: "Arkapravo Patra",
    email: "arkapravo@rhygentech.com",
    role: "Mechanical RnD Engineer",
    badge: "IIT BOMBAY",
    image: "/arkapravo.jpg",
  },
  {
    name: "Aryan Thakur",
    email: "aryan@rhygentech.com",
    role: "Business Operations",
    badge: "NSUT",
    image: "/aryan.jpg",
  },
  {
    name: "Hrishikesh Vijay Mavily",
    email: "hrishikesh@rhygentech.com",
    role: "Embedded Systems Engineer",
    badge: "IIT BOMBAY",
    image: "/hrishikesh.jpg",
  },
];

const SEED_POSTS = [
  {
    slug: "why-hybridization-beats-full-evs-for-indias-mid-mile-freight",
    title: "Why Hybridization Beats Full EVs for India's Mid-Mile Freight Today",
    excerpt:
      "Battery weight, grid downtime, and thin 5% fleet margins change the math. Here is what our chassis dyno and highway telemetry proved on real Indian duty cycles.",
    content: `Electrifying heavy and light commercial trucking in India runs into a stubborn physics and economics wall when approached with pure battery-electric drivetrains alone. For operators running 250–400 km daily loops across state highways, every extra ton of lithium-ion pack directly cannibalizes payload and stretches payback horizons beyond what thin ~5% operating margins can absorb.

At RHYGEN, we built our Architecture 2.0 around a different premise: keep the diesel prime mover fleets already trust, downsize its transient workload, and pair it with a compact, thermally safe LFP buffer plus a high-torque permanent-magnet motor bolted directly onto the driveline.

During our Tata Ace baseline and Pune integration runs, regenerative braking alone recaptured up to 70% of urban stop-and-go kinetic energy, while steady-state highway cruising allowed the engine to remain locked inside its peak brake-specific fuel consumption island.

The result is not a laboratory compromise — it is up to ~50% emissions reduction, zero charging downtime, and a roughly 3x improvement in net operator profitability without asking fleets to rebuild their depots.`,
    category: "Operations & Strategy",
    authorName: "Aditya Anand",
    authorRole: "Co-Founder · Electrical Systems & Business",
    authorImage: "/aditya.png",
    authorBadge: "IIT BOMBAY",
    tag: "Unit Economics",
    readTime: "4 min read",
    likes: 34,
  },
  {
    slug: "inside-the-hcu-real-time-torque-split-on-steep-ghat-gradients",
    title: "Inside the HCU: Real-Time Torque Split on Steep Ghat Gradients",
    excerpt:
      "How our embedded Hybrid Control Unit blends driver pedal maps, gradient estimation, and battery state-of-charge at 1,000 Hz without driver intervention.",
    content: `A commercial truck driver climbing the Mumbai–Pune Expressway ghats should never have to think about whether electric torque assist or diesel combustion is carrying the load. The Hybrid Control Unit (HCU) has to anticipate demand milliseconds before turbo lag appears.

Our embedded control stack ingests CAN-bus throttle gradients, wheel-speed differentials, inverter temperature, and cell-level BMS telemetry every millisecond. When a steep grade causes diesel engine RPM to dip below its efficient torque band, the HCU commands instantaneous 220 Nm electric fill-in torque from the PM motor.

As the vehicle crests the grade and transitions into downhill braking, the same power electronics invert seamlessly into controlled regeneration—protecting mechanical brake pads from thermal fade while topping up the 32 kWh buffer for the next climb.

Every kilometer logged feeds back into our drive-cycle classifier, continuously tightening fuel-burn variance across diverse Indian routes.`,
    category: "Embedded & AI",
    authorName: "Sajal Deolikar",
    authorRole: "Co-Founder · Embedded Systems & Algorithms",
    authorImage: "/sajal.png",
    authorBadge: "IIT BOMBAY",
    tag: "HCU Firmware",
    readTime: "5 min read",
    likes: 29,
  },
  {
    slug: "packaging-a-60-kw-coupling-without-re-engineering-the-ladder-frame",
    title: "Packaging a 60 kW Coupling Without Re-Engineering the Ladder Frame",
    excerpt:
      "Designing a ruggedized IP67 mechanical coupler and vibration-isolated subframe that bolts onto existing commercial chassis in Pune.",
    content: `Retrofitting existing commercial trucks only scales if installation stays fast, repeatable, and structurally conservative. Early in Prototype 1.0, our mechanical mandate was clear: zero permanent frame cuts and full preservation of ground clearance across rough rural approach angles.

Using modal and fatigue FEA under overloaded Indian axle assumptions, we converged on a compact inline transmission-coupled housing paired with custom elastomer mounts. Moving into Architecture 2.0 in Pune, we upgraded every high-voltage enclosure to IP67 dust-and-monsoon protection and routed liquid cooling loops neatly inside the existing frame rails.

The outcome is a bolt-on hybrid module that mechanics can service with standard workshop tooling while withstanding 24/7 commercial vibration profiles.`,
    category: "Powertrain & Mechanical",
    authorName: "Sannidhya Kaushal",
    authorRole: "Co-Founder · Mechanical Design & Vehicle Integration",
    authorImage: "/sannidhya.jpg",
    authorBadge: "IIT BOMBAY",
    tag: "Chassis Integration",
    readTime: "4 min read",
    likes: 22,
  },
  {
    slug: "field-notes-from-maharashtra-route-trials-and-dyno-correlation",
    title: "Field Notes from Maharashtra Route Trials & Dyno Correlation",
    excerpt:
      "Comparing ARAI chassis dynamometer efficiency curves against real-world traffic, heat, and stop-start freight corridors.",
    content: `Lab numbers only matter if they survive afternoon highway heat, unpredictable traffic waves, and variable cargo loads. Over the past quarter, our testing team cross-validated our dyno baseline models against live road logs around Pune and Mumbai freight corridors.

By instrumenting exhaust temperatures, inverter losses, and DC-bus ripple under real cargo weights, we eliminated edge-case thermal throttling and refined regenerative cut-in thresholds during low-speed bumper-to-bumper congestion.

Seeing the live fuel-consumption curve flatten in real time on the road is the clearest proof yet that pragmatic hybrid retrofits belong on every freight highway in India.`,
    category: "Field Testing",
    authorName: "Harshvardhan Korgaonkar",
    authorRole: "Mechanical Design Engineer",
    authorImage: "/harshvardhan.jpg",
    authorBadge: "COEP",
    tag: "Road Validation",
    readTime: "3 min read",
    likes: 18,
  },
];

let poolInstance: pg.Pool | null = null;
let initPromise: Promise<void> | null = null;

function getDbUrl(): string | null {
  return (
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    null
  );
}

function getPool(): pg.Pool {
  if (poolInstance) return poolInstance;
  const conn = getDbUrl();
  if (!conn) {
    throw new Error(
      "Database is not connected yet. In Vercel Dashboard, open Storage → Create Neon Postgres and redeploy.",
    );
  }
  const isLocal = conn.includes("localhost") || conn.includes("127.0.0.1");
  poolInstance = new Pool({
    connectionString: conn,
    max: 5,
    ssl: isLocal ? undefined : { rejectUnauthorized: false },
  });
  return poolInstance;
}

function getBlobToken(): string | undefined {
  if (process.env.BLOB_READ_WRITE_TOKEN) return process.env.BLOB_READ_WRITE_TOKEN;
  const match = Object.keys(process.env).find(
    (key) => key.endsWith("_READ_WRITE_TOKEN") && Boolean(process.env[key]),
  );
  return match ? process.env[match] : undefined;
}

function getSigningSecret(): string {
  return (
    process.env.JWT_SECRET ||
    process.env.EMPLOYEE_PORTAL_SECRET ||
    process.env.POSTGRES_PASSWORD ||
    "rhygen-vercel-signing-secret"
  );
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function verifyPasswordHash(password: string, storedHash: string): boolean {
  const [salt, expectedHex] = storedHash.split(":");
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function getDefaultSeedPassword(name: string): string {
  const first = name.trim().split(/\s+/)[0]?.toLowerCase() || "rhygen";
  return `${first}#2026`;
}

function signEmployeeToken(payload: Omit<EmployeePayload, "exp">): string {
  const fullPayload: EmployeePayload = {
    ...payload,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

function verifyEmployeeToken(token: string): EmployeePayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");
  if (!safeEqual(providedSig, expectedSig)) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as EmployeePayload;
    if (!parsed.name || !parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function extractBearerToken(req: IncomingMessage): string | null {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith("Bearer ")) return null;
  return auth.slice(7).trim() || null;
}

function formatDisplayDate(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
}

function estimateReadTime(text: string): string {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const mins = Math.max(1, Math.ceil(words / 180));
  return `${mins} min read`;
}

function makeSlug(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${base || "rhygen-post"}-${Date.now().toString(36)}`;
}

async function ensureSchemaAndSeed(): Promise<void> {
  if (!initPromise) {
    initPromise = (async () => {
      const pool = getPool();

      await pool.query(`
        CREATE TABLE IF NOT EXISTS blog_employees (
          id SERIAL PRIMARY KEY,
          name TEXT NOT NULL,
          email TEXT NOT NULL UNIQUE,
          role TEXT NOT NULL,
          department TEXT NOT NULL DEFAULT 'Engineering',
          badge TEXT NOT NULL DEFAULT 'RHYGEN',
          avatar_url TEXT,
          password_hash TEXT,
          is_active BOOLEAN NOT NULL DEFAULT TRUE,
          created_at TIMESTAMP NOT NULL DEFAULT NOW()
        );
      `);

      await pool.query(`
        CREATE TABLE IF NOT EXISTS blog_posts (
          id SERIAL PRIMARY KEY,
          slug TEXT NOT NULL UNIQUE,
          title TEXT NOT NULL,
          excerpt TEXT NOT NULL,
          content TEXT NOT NULL,
          category TEXT NOT NULL,
          tag TEXT NOT NULL DEFAULT 'Team Update',
          author_name TEXT NOT NULL,
          author_email TEXT,
          author_role TEXT NOT NULL,
          author_image TEXT,
          author_badge TEXT NOT NULL DEFAULT 'RHYGEN',
          attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
          read_time TEXT NOT NULL DEFAULT '3 min read',
          likes INTEGER NOT NULL DEFAULT 0,
          status TEXT NOT NULL DEFAULT 'published',
          published_at TIMESTAMP NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMP NOT NULL DEFAULT NOW()
        );
      `);

      // Safe migration for existing databases created before author_email existed
      await pool.query(
        "ALTER TABLE blog_posts ADD COLUMN IF NOT EXISTS author_email TEXT",
      );

      // Seed existing employees with hashed firstname#2026 passwords (idempotent)
      const empCountRes = await pool.query<{ count: string }>(
        "SELECT COUNT(*)::text AS count FROM blog_employees",
      );
      if (Number(empCountRes.rows[0]?.count || 0) === 0) {
        for (const emp of SEED_EMPLOYEES) {
          const pwHash = hashPassword(getDefaultSeedPassword(emp.name));
          await pool.query(
            `INSERT INTO blog_employees (name, email, role, badge, avatar_url, password_hash, is_active)
             VALUES ($1, $2, $3, $4, $5, $6, TRUE)
             ON CONFLICT (email) DO NOTHING`,
            [emp.name, emp.email, emp.role, emp.badge, emp.image, pwHash],
          );
        }
      } else {
        // Ensure any seeded employee missing a password gets firstname#2026
        for (const emp of SEED_EMPLOYEES) {
          const existing = await pool.query<{ id: number; password_hash: string | null }>(
            "SELECT id, password_hash FROM blog_employees WHERE email = $1 LIMIT 1",
            [emp.email],
          );
          if (existing.rows.length > 0 && !existing.rows[0].password_hash) {
            const pwHash = hashPassword(getDefaultSeedPassword(emp.name));
            await pool.query(
              "UPDATE blog_employees SET password_hash = $1 WHERE id = $2",
              [pwHash, existing.rows[0].id],
            );
          }
        }
      }

      // Seed default blog posts if table is empty
      const postCountRes = await pool.query<{ count: string }>(
        "SELECT COUNT(*)::text AS count FROM blog_posts",
      );
      if (Number(postCountRes.rows[0]?.count || 0) === 0) {
        for (const seed of [...SEED_POSTS].reverse()) {
          await pool.query(
            `INSERT INTO blog_posts
              (slug, title, excerpt, content, category, tag, author_name, author_role, author_image, author_badge, attachments, read_time, likes, status)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, '[]'::jsonb, $11, $12, 'published')
             ON CONFLICT (slug) DO NOTHING`,
            [
              seed.slug,
              seed.title,
              seed.excerpt,
              seed.content,
              seed.category,
              seed.tag,
              seed.authorName,
              seed.authorRole,
              seed.authorImage,
              seed.authorBadge,
              seed.readTime,
              seed.likes,
            ],
          );
        }
      }
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  await initPromise;
}

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(payload));
}

function setCors(req: IncomingMessage, res: ServerResponse): void {
  const origin = req.headers.origin;
  if (origin) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  } else {
    res.setHeader("Access-Control-Allow-Origin", "*");
  }
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,DELETE,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
}

async function readJsonBody(req: IncomingMessage): Promise<Record<string, any>> {
  const maybeReq = req as IncomingMessage & { body?: unknown };
  if (maybeReq.body && typeof maybeReq.body === "object") {
    return maybeReq.body as Record<string, any>;
  }
  if (typeof maybeReq.body === "string" && maybeReq.body.trim()) {
    return JSON.parse(maybeReq.body);
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) return {};
  return JSON.parse(raw);
}

function rowToPostDTO(row: Record<string, any>) {
  return {
    id: String(row.id),
    slug: String(row.slug),
    title: String(row.title),
    excerpt: String(row.excerpt),
    content: String(row.content),
    category: String(row.category),
    authorName: String(row.author_name),
    authorEmail: row.author_email ? String(row.author_email) : null,
    authorRole: String(row.author_role),
    authorImage: row.author_image ?? null,
    authorBadge: row.author_badge ?? "RHYGEN",
    tag: String(row.tag ?? "Team Update"),
    attachments: Array.isArray(row.attachments) ? row.attachments : [],
    publishedAt: formatDisplayDate(row.published_at),
    readTime: String(row.read_time ?? "3 min read"),
    likes: Number(row.likes ?? 0),
    isCustom: true,
  };
}

function requireAuth(req: IncomingMessage, res: ServerResponse): EmployeePayload | null {
  const token = extractBearerToken(req);
  if (!token) {
    sendJson(res, 401, { error: "Employee authentication required." });
    return null;
  }
  const employee = verifyEmployeeToken(token);
  if (!employee) {
    sendJson(res, 401, { error: "Invalid or expired employee session." });
    return null;
  }
  return employee;
}

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  setCors(req, res);

  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    res.end();
    return;
  }

  const parsedUrl = new URL(req.url || "/api", "http://localhost");
  const pathname = parsedUrl.pathname.replace(/\/+$/, "") || "/api";
  const method = (req.method || "GET").toUpperCase();

  try {
    // Health check (works even before DB is attached so you can see status clearly)
    if (pathname === "/api/healthz" && method === "GET") {
      sendJson(res, 200, {
        status: "ok",
        runtime: "vercel",
        databaseConfigured: Boolean(getDbUrl()),
        blobConfigured: Boolean(getBlobToken()),
      });
      return;
    }

    // Graceful SSE endpoint for Vercel serverless (frontend auto-polls live every 5s)
    if (pathname === "/api/blogs/stream" && method === "GET") {
      res.statusCode = 200;
      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache, no-transform");
      res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, mode: "serverless" })}\n\n`);
      res.end();
      return;
    }

    // Verify existing session token (no DB hit needed)
    if (pathname === "/api/auth/session" && method === "GET") {
      const token = extractBearerToken(req);
      if (!token) {
        sendJson(res, 401, { authenticated: false });
        return;
      }
      const employee = verifyEmployeeToken(token);
      if (!employee) {
        sendJson(res, 401, { authenticated: false });
        return;
      }
      sendJson(res, 200, { authenticated: true, employee });
      return;
    }

    // Direct browser -> Vercel Blob upload token endpoint (supports videos & any file up to 100 MB)
    if (pathname === "/api/blogs/upload-token" && method === "POST") {
      const blobToken = getBlobToken();
      if (!blobToken) {
        sendJson(res, 503, {
          error:
            "File storage is not connected yet. In Vercel Dashboard, open Storage → Create Blob Store and redeploy.",
        });
        return;
      }
      const body = (await readJsonBody(req)) as HandleUploadBody;
      const jsonResponse = await handleUpload({
        body,
        request: req,
        token: blobToken,
        onBeforeGenerateToken: async (blobPathname) => {
          const employee = verifyEmployeeToken(extractBearerToken(req) || "");
          if (!employee) {
            throw new Error("Employee authentication required.");
          }
          const ext = path.extname(blobPathname).toLowerCase();
          if (BLOCKED_SCRIPT_EXTS.has(ext)) {
            throw new Error(
              "Executable or HTML/SVG script files are blocked for security. Zip the file if you need to share it.",
            );
          }
          return {
            addRandomSuffix: true,
            maximumSizeInBytes: MAX_FILE_BYTES,
            tokenPayload: JSON.stringify({ email: employee.email }),
          };
        },
        onUploadCompleted: async () => {
          // URL is returned directly to the client and saved with the blog post payload
        },
      });
      sendJson(res, 200, jsonResponse);
      return;
    }

    // Small-file upload fallback via @vercel/blob put() (<= 4 MB due to Vercel request limit)
    if (pathname === "/api/blogs/upload" && method === "POST") {
      if (!requireAuth(req, res)) return;
      const blobToken = getBlobToken();
      if (!blobToken) {
        sendJson(res, 503, {
          error:
            "File storage is not connected yet. In Vercel Dashboard, open Storage → Create Blob Store and redeploy.",
        });
        return;
      }
      const body = await readJsonBody(req);
      const fileName = String(body.fileName || "upload").trim();
      const mimeType = String(body.mimeType || "application/octet-stream").trim();
      const dataBase64 = String(body.dataBase64 || "");
      const ext = path.extname(fileName).toLowerCase();
      if (BLOCKED_SCRIPT_EXTS.has(ext)) {
        sendJson(res, 400, {
          error:
            "Executable or HTML/SVG script files are blocked for security. Zip the file if you need to share it.",
        });
        return;
      }
      const cleaned = dataBase64.includes(",") ? dataBase64.split(",")[1] : dataBase64;
      const buffer = Buffer.from(cleaned, "base64");
      if (buffer.length === 0 || buffer.length > MAX_FILE_BYTES) {
        sendJson(res, 400, { error: "File size must be between 1 byte and 100 MB." });
        return;
      }
      const safeBase = path
        .basename(fileName, ext)
        .replace(/[^a-zA-Z0-9_-]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 48);
      const safeExt = (ext || ".bin").replace(/[^a-z0-9.]/g, "");
      const isImage =
        ALLOWED_IMAGE_EXTS.has(ext) ||
        (mimeType.startsWith("image/") && !mimeType.includes("svg"));
      const blob = await put(`blog/${safeBase || "upload"}${safeExt}`, buffer, {
        access: "public",
        addRandomSuffix: true,
        contentType: mimeType,
        token: blobToken,
      });
      const attachment: BlogAttachment = {
        id: `${Date.now().toString(36)}-${crypto.randomBytes(4).toString("hex")}`,
        name: path.basename(fileName),
        url: blob.url,
        mimeType,
        size: buffer.length,
        kind: isImage ? "image" : "file",
      };
      sendJson(res, 201, { attachment });
      return;
    }

    // All remaining routes require Neon Postgres (auto-initialized on first call)
    await ensureSchemaAndSeed();
    const pool = getPool();

    // GET /api/employees
    if (pathname === "/api/employees" && method === "GET") {
      const result = await pool.query(
        `SELECT id, name, email, role, badge, avatar_url, password_hash
         FROM blog_employees
         WHERE is_active = TRUE
         ORDER BY id ASC`,
      );
      const employees = result.rows.map((row) => ({
        id: String(row.id),
        name: String(row.name),
        email: String(row.email),
        role: String(row.role),
        badge: String(row.badge),
        image: row.avatar_url ?? null,
        hasPassword: Boolean(row.password_hash),
      }));
      sendJson(res, 200, { employees });
      return;
    }

    // POST /api/auth/signup
    if (pathname === "/api/auth/signup" && method === "POST") {
      const body = await readJsonBody(req);
      const name = String(body.name || "").trim();
      const email = String(body.email || "").trim().toLowerCase();
      const role = String(body.role || "").trim();
      const badge = String(body.badge || "RHYGEN").trim().slice(0, 32) || "RHYGEN";
      const password = String(body.password || "").trim();

      if (name.length < 2 || !email.includes("@") || role.length < 2 || password.length < 6) {
        sendJson(res, 400, {
          error: "Please fill all required sign-up fields (password min 6 characters).",
        });
        return;
      }

      const existing = await pool.query<{ id: number; password_hash: string | null }>(
        "SELECT id, password_hash FROM blog_employees WHERE email = $1 LIMIT 1",
        [email],
      );
      if (existing.rows.length > 0 && existing.rows[0].password_hash) {
        sendJson(res, 409, {
          error: "An account with this work email already exists. Please sign in.",
        });
        return;
      }

      const passwordHash = hashPassword(password);
      let row;
      if (existing.rows.length > 0) {
        const updated = await pool.query(
          `UPDATE blog_employees
           SET name = $1, role = $2, badge = $3, password_hash = $4
           WHERE id = $5
           RETURNING id, name, email, role, badge, avatar_url`,
          [name, role, badge, passwordHash, existing.rows[0].id],
        );
        row = updated.rows[0];
      } else {
        const inserted = await pool.query(
          `INSERT INTO blog_employees (name, email, role, badge, avatar_url, password_hash, is_active)
           VALUES ($1, $2, $3, $4, NULL, $5, TRUE)
           RETURNING id, name, email, role, badge, avatar_url`,
          [name, email, role, badge, passwordHash],
        );
        row = inserted.rows[0];
      }

      const employee = {
        id: String(row.id),
        name: String(row.name),
        email: String(row.email),
        role: String(row.role),
        badge: String(row.badge),
        image: row.avatar_url ?? null,
        hasPassword: true,
      };
      const token = signEmployeeToken({
        name: employee.name,
        email: employee.email,
        role: employee.role,
        badge: employee.badge,
        image: employee.image,
      });
      sendJson(res, 201, { token, employee });
      return;
    }

    // POST /api/auth/employee
    if (pathname === "/api/auth/employee" && method === "POST") {
      const body = await readJsonBody(req);
      const email = String(body.email || "").trim().toLowerCase();
      const passcode = String(body.passcode || "").trim();

      if (!email || !passcode) {
        sendJson(res, 400, { error: "Please enter your work email and password." });
        return;
      }

      const result = await pool.query(
        `SELECT id, name, email, role, badge, avatar_url, password_hash
         FROM blog_employees
         WHERE email = $1 AND is_active = TRUE
         LIMIT 1`,
        [email],
      );

      if (result.rows.length === 0) {
        sendJson(res, 401, { error: "Invalid work email or password." });
        return;
      }

      const emp = result.rows[0];
      const passwordOk = emp.password_hash
        ? verifyPasswordHash(passcode, String(emp.password_hash))
        : false;
      const adminPasscode = process.env.EMPLOYEE_PORTAL_PASSCODE;
      const adminOk = adminPasscode ? safeEqual(passcode, adminPasscode.trim()) : false;

      if (!passwordOk && !adminOk) {
        sendJson(res, 401, { error: "Invalid work email or password." });
        return;
      }

      const employee = {
        id: String(emp.id),
        name: String(emp.name),
        email: String(emp.email),
        role: String(emp.role),
        badge: String(emp.badge),
        image: emp.avatar_url ?? null,
        hasPassword: Boolean(emp.password_hash),
      };
      const token = signEmployeeToken({
        name: employee.name,
        email: employee.email,
        role: employee.role,
        badge: employee.badge,
        image: employee.image,
      });
      sendJson(res, 200, { token, employee });
      return;
    }

    // GET /api/blogs
    if (pathname === "/api/blogs" && method === "GET") {
      const result = await pool.query(
        `SELECT * FROM blog_posts
         WHERE status = 'published'
         ORDER BY published_at DESC, id DESC`,
      );
      let posts = result.rows.map(rowToPostDTO);

      const category = parsedUrl.searchParams.get("category") || undefined;
      const q = (parsedUrl.searchParams.get("q") || "").trim().toLowerCase();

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

      sendJson(res, 200, { posts });
      return;
    }

    // POST /api/blogs
    if (pathname === "/api/blogs" && method === "POST") {
      const authEmployee = requireAuth(req, res);
      if (!authEmployee) return;
      const body = await readJsonBody(req);
      const title = String(body.title || "").trim();
      const content = String(body.content || "").trim();
      const plainTextContent = content.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
      const category = String(body.category || "").trim();
      const authorName = authEmployee.name.trim();
      const authorEmail = authEmployee.email.trim().toLowerCase();
      const authorRole = (authEmployee.role || String(body.authorRole || "")).trim();

      if (title.length < 3 || plainTextContent.length < 10 || category.length < 2 || !authorName) {
        sendJson(res, 400, { error: "Please fill in title, category, and article content." });
        return;
      }

      const plainWithoutTables = content
        .replace(/<table[\s\S]*?<\/table>/gi, " ")
        .replace(/<[^>]*>/g, " ")
        .replace(/\s+/g, " ")
        .trim();
      const excerpt =
        String(body.excerpt || "").trim() ||
        (plainWithoutTables.length > 0
          ? plainWithoutTables.length > 165
            ? `${plainWithoutTables.slice(0, 162).trim()}...`
            : plainWithoutTables
          : "View full article details.");
      const tag = String(body.tag || "Team Update").trim().slice(0, 40) || "Team Update";
      const authorBadge = (authEmployee.badge || String(body.authorBadge || "RHYGEN")).trim().slice(0, 32) || "RHYGEN";
      const authorImage = authEmployee.image ?? (body.authorImage ? String(body.authorImage).trim() : null);
      const attachments = Array.isArray(body.attachments) ? body.attachments.slice(0, 25) : [];
      const slug = makeSlug(title);
      const readTime = estimateReadTime(plainTextContent);

      const inserted = await pool.query(
        `INSERT INTO blog_posts
          (slug, title, excerpt, content, category, tag, author_name, author_email, author_role, author_image, author_badge, attachments, read_time, likes, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb, $13, 1, 'published')
         RETURNING *`,
        [
          slug,
          title,
          excerpt,
          content,
          category,
          tag,
          authorName,
          authorEmail,
          authorRole,
          authorImage,
          authorBadge,
          JSON.stringify(attachments),
          readTime,
        ],
      );

      sendJson(res, 201, { post: rowToPostDTO(inserted.rows[0]) });
      return;
    }

    // POST /api/blogs/:id/like
    const likeMatch = pathname.match(/^\/api\/blogs\/(\d+)\/like$/);
    if (likeMatch && method === "POST") {
      const body = await readJsonBody(req);
      const delta = body.delta === -1 ? -1 : 1;
      const updated = await pool.query(
        `UPDATE blog_posts
         SET likes = GREATEST(0, likes + $1), updated_at = NOW()
         WHERE id = $2
         RETURNING *`,
        [delta, Number(likeMatch[1])],
      );
      if (updated.rows.length === 0) {
        sendJson(res, 404, { error: "Blog post not found" });
        return;
      }
      sendJson(res, 200, { post: rowToPostDTO(updated.rows[0]) });
      return;
    }

    // DELETE /api/blogs/:id (author-only!)
    const deleteMatch = pathname.match(/^\/api\/blogs\/(\d+)$/);
    if (deleteMatch && method === "DELETE") {
      const authEmployee = requireAuth(req, res);
      if (!authEmployee) return;
      const id = Number(deleteMatch[1]);
      const existing = await pool.query<{
        id: number;
        author_email: string | null;
        author_name: string;
      }>(
        "SELECT id, author_email, author_name FROM blog_posts WHERE id = $1 LIMIT 1",
        [id],
      );
      if (existing.rows.length === 0) {
        sendJson(res, 404, { error: "Blog post not found" });
        return;
      }
      const post = existing.rows[0];
      const matchesEmail =
        Boolean(post.author_email) &&
        post.author_email!.trim().toLowerCase() === authEmployee.email.trim().toLowerCase();
      const matchesLegacyName =
        !post.author_email &&
        post.author_name.trim().toLowerCase() === authEmployee.name.trim().toLowerCase();

      if (!matchesEmail && !matchesLegacyName) {
        sendJson(res, 403, {
          error: `Only the author (${post.author_name}) can delete this blog post.`,
        });
        return;
      }

      await pool.query("DELETE FROM blog_posts WHERE id = $1", [id]);
      sendJson(res, 200, { deleted: true, id: String(id) });
      return;
    }

    sendJson(res, 404, { error: `API route not found: ${method} ${pathname}` });
  } catch (err) {
    console.error("Vercel API error:", err);
    const message = err instanceof Error ? err.message : "Internal server error";
    sendJson(res, 500, { error: message });
  }
}
