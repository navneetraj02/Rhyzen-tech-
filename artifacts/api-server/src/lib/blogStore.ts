import { EventEmitter } from "node:events";
import fs from "node:fs/promises";
import path from "node:path";
import { desc, eq, sql } from "drizzle-orm";
import { db, blogPostsTable, type BlogAttachment } from "@workspace/db";

export type { BlogAttachment };

export type BlogCategory = string;

export interface BlogPostDTO {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  category: BlogCategory;
  authorName: string;
  authorEmail?: string | null;
  authorRole: string;
  authorImage?: string | null;
  authorBadge?: string;
  tag: string;
  attachments: BlogAttachment[];
  publishedAt: string;
  readTime: string;
  likes: number;
  isCustom?: boolean;
}

export interface CreateBlogInput {
  title: string;
  excerpt?: string;
  content: string;
  category: BlogCategory;
  authorName: string;
  authorEmail?: string | null;
  authorRole: string;
  authorImage?: string | null;
  authorBadge?: string;
  tag?: string;
  attachments?: BlogAttachment[];
}

export type BlogStreamEvent =
  | { type: "post_created"; post: BlogPostDTO }
  | { type: "post_updated"; post: BlogPostDTO }
  | { type: "post_deleted"; id: string };

const blogEvents = new EventEmitter();
blogEvents.setMaxListeners(200);

const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.resolve(process.cwd(), "data");
const DATA_FILE = path.join(DATA_DIR, "blogs.json");

const SEED_POSTS: BlogPostDTO[] = [
  {
    id: "1",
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
    attachments: [],
    publishedAt: "Dec 10, 2026",
    readTime: "4 min read",
    likes: 34,
  },
  {
    id: "2",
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
    attachments: [],
    publishedAt: "Dec 04, 2026",
    readTime: "5 min read",
    likes: 29,
  },
  {
    id: "3",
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
    attachments: [],
    publishedAt: "Nov 26, 2026",
    readTime: "4 min read",
    likes: 22,
  },
  {
    id: "4",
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
    attachments: [],
    publishedAt: "Nov 18, 2026",
    readTime: "3 min read",
    likes: 18,
  },
];

function formatDisplayDate(date: Date): string {
  return date.toLocaleDateString("en-US", {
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

function rowToDTO(row: typeof blogPostsTable.$inferSelect): BlogPostDTO {
  return {
    id: String(row.id),
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt,
    content: row.content,
    category: row.category as BlogCategory,
    authorName: row.authorName,
    authorRole: row.authorRole,
    authorImage: row.authorImage,
    authorBadge: row.authorBadge,
    tag: row.tag,
    attachments: Array.isArray(row.attachments) ? row.attachments : [],
    publishedAt: formatDisplayDate(row.publishedAt),
    readTime: row.readTime,
    likes: row.likes,
    isCustom: true,
  };
}

async function readJsonPosts(): Promise<BlogPostDTO[]> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.map((p) => ({
        ...p,
        attachments: Array.isArray(p.attachments) ? p.attachments : [],
      }));
    }
  } catch {
    // Initialize seed data below
  }
  await fs.writeFile(DATA_FILE, JSON.stringify(SEED_POSTS, null, 2), "utf8");
  return [...SEED_POSTS];
}

async function writeJsonPosts(posts: BlogPostDTO[]): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(DATA_FILE, JSON.stringify(posts, null, 2), "utf8");
}

async function ensureDbSeeded(): Promise<void> {
  if (!db) return;
  const existing = await db.select({ id: blogPostsTable.id }).from(blogPostsTable).limit(1);
  if (existing.length > 0) return;
  for (const seed of [...SEED_POSTS].reverse()) {
    await db
      .insert(blogPostsTable)
      .values({
        slug: seed.slug,
        title: seed.title,
        excerpt: seed.excerpt,
        content: seed.content,
        category: seed.category,
        tag: seed.tag,
        authorName: seed.authorName,
        authorRole: seed.authorRole,
        authorImage: seed.authorImage ?? null,
        authorBadge: seed.authorBadge ?? "RHYGEN",
        readTime: seed.readTime,
        likes: seed.likes,
        status: "published",
      })
      .onConflictDoNothing();
  }
}

export function subscribeToBlogEvents(listener: (event: BlogStreamEvent) => void): () => void {
  blogEvents.on("change", listener);
  return () => {
    blogEvents.off("change", listener);
  };
}

function broadcast(event: BlogStreamEvent) {
  blogEvents.emit("change", event);
}

export async function listBlogPosts(): Promise<BlogPostDTO[]> {
  if (db) {
    await ensureDbSeeded();
    const rows = await db
      .select()
      .from(blogPostsTable)
      .where(eq(blogPostsTable.status, "published"))
      .orderBy(desc(blogPostsTable.publishedAt), desc(blogPostsTable.id));
    return rows.map(rowToDTO);
  }
  return readJsonPosts();
}

export async function createBlogPost(input: CreateBlogInput): Promise<BlogPostDTO> {
  const cleanContent = input.content.trim();
  const plainText = cleanContent.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  const plainWithoutTables = cleanContent
    .replace(/<table[\s\S]*?<\/table>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const excerpt =
    input.excerpt?.trim() ||
    (plainWithoutTables.length > 0
      ? plainWithoutTables.length > 165
        ? `${plainWithoutTables.slice(0, 162).trim()}...`
        : plainWithoutTables
      : "View full article details.");
  const readTime = estimateReadTime(plainText);
  const slug = makeSlug(input.title);
  const tag = input.tag?.trim() || "Team Update";
  const authorBadge = input.authorBadge?.trim() || "RHYGEN";
  const attachments = input.attachments ?? [];

  if (db) {
    const [inserted] = await db
      .insert(blogPostsTable)
      .values({
        slug,
        title: input.title.trim(),
        excerpt,
        content: cleanContent,
        category: input.category,
        tag,
        authorName: input.authorName.trim(),
        authorRole: input.authorRole.trim(),
        authorImage: input.authorImage ?? null,
        authorBadge,
        attachments,
        readTime,
        likes: 1,
        status: "published",
      })
      .returning();
    const dto = rowToDTO(inserted);
    broadcast({ type: "post_created", post: dto });
    return dto;
  }

  const posts = await readJsonPosts();
  const dto: BlogPostDTO = {
    id: String(Date.now()),
    slug,
    title: input.title.trim(),
    excerpt,
    content: cleanContent,
    category: input.category,
    authorName: input.authorName.trim(),
    authorEmail: input.authorEmail?.trim().toLowerCase() ?? null,
    authorRole: input.authorRole.trim(),
    authorImage: input.authorImage ?? null,
    authorBadge,
    tag,
    attachments,
    publishedAt: formatDisplayDate(new Date()),
    readTime,
    likes: 1,
    isCustom: true,
  };
  await writeJsonPosts([dto, ...posts]);
  broadcast({ type: "post_created", post: dto });
  return dto;
}

export async function toggleLikeBlogPost(id: string, delta: 1 | -1): Promise<BlogPostDTO | null> {
  if (db) {
    const numericId = Number(id);
    if (!Number.isFinite(numericId)) return null;
    const [updated] = await db
      .update(blogPostsTable)
      .set({
        likes: sql`GREATEST(0, ${blogPostsTable.likes} + ${delta})`,
        updatedAt: new Date(),
      })
      .where(eq(blogPostsTable.id, numericId))
      .returning();
    if (!updated) return null;
    const dto = rowToDTO(updated);
    broadcast({ type: "post_updated", post: dto });
    return dto;
  }

  const posts = await readJsonPosts();
  const idx = posts.findIndex((p) => p.id === id);
  if (idx === -1) return null;
  const updated: BlogPostDTO = {
    ...posts[idx],
    likes: Math.max(0, posts[idx].likes + delta),
  };
  posts[idx] = updated;
  await writeJsonPosts(posts);
  broadcast({ type: "post_updated", post: updated });
  return updated;
}

export async function getBlogPostAuthor(id: string): Promise<{ authorEmail?: string | null; authorName: string } | null> {
  if (db) {
    const numericId = Number(id);
    if (!Number.isFinite(numericId)) return null;
    const rows = await db
      .select({ authorName: blogPostsTable.authorName })
      .from(blogPostsTable)
      .where(eq(blogPostsTable.id, numericId))
      .limit(1);
    return rows.length > 0 ? { authorEmail: null, authorName: rows[0].authorName } : null;
  }
  const posts = await readJsonPosts();
  const found = posts.find((p) => p.id === id);
  return found ? { authorEmail: found.authorEmail ?? null, authorName: found.authorName } : null;
}

export async function deleteBlogPost(id: string): Promise<boolean> {
  if (db) {
    const numericId = Number(id);
    if (!Number.isFinite(numericId)) return false;
    const deleted = await db
      .delete(blogPostsTable)
      .where(eq(blogPostsTable.id, numericId))
      .returning({ id: blogPostsTable.id });
    if (deleted.length === 0) return false;
    broadcast({ type: "post_deleted", id });
    return true;
  }

  const posts = await readJsonPosts();
  const next = posts.filter((p) => p.id !== id);
  if (next.length === posts.length) return false;
  await writeJsonPosts(next);
  broadcast({ type: "post_deleted", id });
  return true;
}
