import { upload as uploadBlobClient } from "@vercel/blob/client";
import { DEFAULT_BLOG_POSTS } from "../data/defaultBlogs";

export type BlogCategory = string;

export interface BlogAttachment {
  id: string;
  name: string;
  url: string;
  mimeType: string;
  size: number;
  kind: "image" | "file";
}

export interface BlogPost {
  id: string;
  slug?: string;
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

export interface CreateBlogPayload {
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

export interface AuthenticatedEmployee {
  id?: string;
  name: string;
  email: string;
  role: string;
  badge: string;
  image?: string | null;
  hasPassword?: boolean;
}

export interface EmployeeAuthResponse {
  token: string;
  employee: AuthenticatedEmployee;
}

const API_BASE =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)
    ?.trim()
    .replace(/\/+$/, "")
    .replace(/\/api$/i, "") || "";

export function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

export function resolveMediaUrl(url: string): string {
  if (!url) return url;
  if (url.startsWith("http://") || url.startsWith("https://") || url.startsWith("data:")) {
    return url;
  }
  if (url.startsWith("/api/")) {
    return apiUrl(url);
  }
  return url;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const VIDEO_EXTS = [".mp4", ".webm", ".mov", ".m4v", ".avi", ".mkv", ".3gp", ".ogv"];
const AUDIO_EXTS = [".mp3", ".wav", ".m4a", ".ogg", ".aac", ".flac"];

export function isVideoAttachment(att: BlogAttachment): boolean {
  if (att.mimeType?.toLowerCase().startsWith("video/")) return true;
  const lower = (att.name || att.url || "").toLowerCase();
  return VIDEO_EXTS.some((ext) => lower.endsWith(ext));
}

export function isAudioAttachment(att: BlogAttachment): boolean {
  if (att.mimeType?.toLowerCase().startsWith("audio/")) return true;
  const lower = (att.name || att.url || "").toLowerCase();
  return AUDIO_EXTS.some((ext) => lower.endsWith(ext));
}

async function parseApiError(res: Response, fallback: string): Promise<string> {
  if (res.status === 404) {
    return "Backend API is not connected on this URL (404). Make sure the API server is running and VITE_API_BASE_URL is set for live hosting.";
  }
  const contentType = res.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    const errBody = await res.json().catch(() => ({}));
    if (errBody?.error) return String(errBody.error);
  }
  return `${fallback} (${res.status})`;
}

export async function fetchEmployees(): Promise<AuthenticatedEmployee[]> {
  const res = await fetch(apiUrl("/api/employees"));
  if (!res.ok) {
    throw new Error(`Failed to fetch employees (${res.status})`);
  }
  const data = (await res.json()) as { employees: AuthenticatedEmployee[] };
  return data.employees;
}

export async function registerEmployeeAccount(payload: {
  name: string;
  email: string;
  role: string;
  badge?: string;
  password: string;
}): Promise<EmployeeAuthResponse> {
  const res = await fetch(apiUrl("/api/auth/signup"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(await parseApiError(res, "Sign up failed"));
  }
  return (await res.json()) as EmployeeAuthResponse;
}

export async function authenticateEmployee(payload: {
  email: string;
  passcode: string;
  name?: string;
  role?: string;
  badge?: string;
  image?: string | null;
}): Promise<EmployeeAuthResponse> {
  const res = await fetch(apiUrl("/api/auth/employee"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(await parseApiError(res, "Authentication failed"));
  }
  return (await res.json()) as EmployeeAuthResponse;
}

export async function verifyEmployeeSession(token: string): Promise<AuthenticatedEmployee | null> {
  const res = await fetch(apiUrl("/api/auth/session"), {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { authenticated: boolean; employee?: AuthenticatedEmployee };
  return data.authenticated && data.employee ? data.employee : null;
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

function isLocalhostHost(): boolean {
  if (typeof window === "undefined") return false;
  const host = window.location.hostname;
  return host === "localhost" || host === "127.0.0.1";
}

const IMAGE_EXTS = [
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
];

function isImageFile(file: File): boolean {
  const mime = (file.type || "").toLowerCase();
  if (mime.startsWith("image/") && !mime.includes("svg")) return true;
  const lower = file.name.toLowerCase();
  return IMAGE_EXTS.some((ext) => lower.endsWith(ext));
}

export async function uploadBlogAttachment(file: File, token: string): Promise<BlogAttachment> {
  // On Vercel (same-origin deployed site, no external API_BASE), stream directly to Vercel Blob
  // so videos and large files up to 100 MB bypass Vercel's 4.5 MB request body limit.
  if (!API_BASE && !isLocalhostHost()) {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]+/g, "-").slice(0, 80) || "upload";
    try {
      const blob = await uploadBlobClient(`blog/${safeName}`, file, {
        access: "public",
        handleUploadUrl: apiUrl("/api/blogs/upload-token"),
        headers: { Authorization: `Bearer ${token}` },
        contentType: file.type || "application/octet-stream",
        multipart: file.size > 4 * 1024 * 1024,
      });
      return {
        id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
        name: file.name,
        url: blob.url,
        mimeType: file.type || blob.contentType || "application/octet-stream",
        size: file.size,
        kind: isImageFile(file) ? "image" : "file",
      };
    } catch (err) {
      throw new Error(err instanceof Error ? err.message : `Failed to upload ${file.name}`);
    }
  }

  const dataBase64 = await readFileAsBase64(file);
  const res = await fetch(apiUrl("/api/blogs/upload"), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      fileName: file.name,
      mimeType: file.type || "application/octet-stream",
      dataBase64,
    }),
  });
  if (!res.ok) {
    throw new Error(await parseApiError(res, `Failed to upload ${file.name}`));
  }
  const data = (await res.json()) as { attachment: BlogAttachment };
  return data.attachment;
}

export async function fetchBlogPosts(): Promise<BlogPost[]> {
  try {
    const res = await fetch(apiUrl("/api/blogs"));
    const contentType = res.headers.get("content-type") || "";
    if (!res.ok || !contentType.includes("application/json")) {
      return DEFAULT_BLOG_POSTS;
    }
    const data = (await res.json()) as { posts?: BlogPost[] };
    if (!Array.isArray(data.posts) || data.posts.length === 0) {
      return DEFAULT_BLOG_POSTS;
    }
    return data.posts.map((p) => ({
      ...p,
      attachments: Array.isArray(p.attachments) ? p.attachments : [],
    }));
  } catch {
    return DEFAULT_BLOG_POSTS;
  }
}

export async function publishBlogPost(
  payload: CreateBlogPayload,
  token: string,
): Promise<BlogPost> {
  const res = await fetch(apiUrl("/api/blogs"), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(await parseApiError(res, "Failed to publish blog"));
  }
  const data = (await res.json()) as { post: BlogPost };
  return data.post;
}

export async function toggleLikeBlogPostApi(id: string, delta: 1 | -1): Promise<BlogPost> {
  const res = await fetch(apiUrl(`/api/blogs/${encodeURIComponent(id)}/like`), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ delta }),
  });
  if (!res.ok) {
    throw new Error(`Failed to update like (${res.status})`);
  }
  const data = (await res.json()) as { post: BlogPost };
  return data.post;
}

export async function deleteBlogPostApi(id: string, token: string): Promise<void> {
  const res = await fetch(apiUrl(`/api/blogs/${encodeURIComponent(id)}`), {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  if (!res.ok) {
    throw new Error(await parseApiError(res, "Failed to delete post"));
  }
}

export interface BlogStreamHandlers {
  onConnected?: () => void;
  onCreated?: (post: BlogPost) => void;
  onUpdated?: (post: BlogPost) => void;
  onDeleted?: (id: string) => void;
  onError?: () => void;
}

export function connectBlogStream(handlers: BlogStreamHandlers): () => void {
  if (typeof EventSource === "undefined") {
    return () => {};
  }

  // On Vercel same-origin deploys, serverless functions do not hold long-lived SSE sockets.
  // The page automatically polls every 5s instead, avoiding unnecessary reconnect churn.
  if (!API_BASE && !isLocalhostHost()) {
    return () => {};
  }

  const es = new EventSource(apiUrl("/api/blogs/stream"));

  es.addEventListener("connected", () => {
    handlers.onConnected?.();
  });

  es.addEventListener("post_created", (event) => {
    try {
      const payload = JSON.parse((event as MessageEvent).data) as { post: BlogPost };
      handlers.onCreated?.({
        ...payload.post,
        attachments: Array.isArray(payload.post.attachments) ? payload.post.attachments : [],
      });
    } catch {
      // ignore malformed SSE payload
    }
  });

  es.addEventListener("post_updated", (event) => {
    try {
      const payload = JSON.parse((event as MessageEvent).data) as { post: BlogPost };
      handlers.onUpdated?.({
        ...payload.post,
        attachments: Array.isArray(payload.post.attachments) ? payload.post.attachments : [],
      });
    } catch {
      // ignore
    }
  });

  es.addEventListener("post_deleted", (event) => {
    try {
      const payload = JSON.parse((event as MessageEvent).data) as { id: string };
      handlers.onDeleted?.(payload.id);
    } catch {
      // ignore
    }
  });

  es.onerror = () => {
    handlers.onError?.();
    // Avoid infinite reconnect loops when hosted statically without an API server
    if (!API_BASE && typeof window !== "undefined") {
      const host = window.location.hostname;
      if (host !== "localhost" && host !== "127.0.0.1") {
        es.close();
      }
    }
  };

  return () => {
    es.close();
  };
}
