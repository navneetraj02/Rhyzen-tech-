import { marked } from "marked";
import { resolveMediaUrl } from "./blogApi";

export function isHtmlContent(content: string): boolean {
  if (!content) return false;
  return /<\/?(p|div|h[1-6]|ul|ol|li|table|thead|tbody|tr|th|td|blockquote|pre|code|strong|b|em|i|u|s|strike|sub|sup|span|font|a|hr|br|svg|img|figure|figcaption)\b/i.test(
    content,
  );
}

function hasMarkdownSyntax(content: string): boolean {
  if (!content) return false;
  return (
    /!\[[^\]]*\]\([^)]+\)/.test(content) ||
    /(^|\n)#{1,6}\s+/.test(content) ||
    /(^|\n)\|.*\|.*\n\|[\s:|-]+\|/.test(content) ||
    /(^|\n)```/.test(content) ||
    /\*\*[^*\n]+\*\*/.test(content) ||
    /~~[^~\n]+~~/.test(content) ||
    /\[[^\]]+\]\([^)]+\)/.test(content) ||
    /(^|\n)>\s+/.test(content) ||
    /(^|\n)([-*+]|\d+\.)\s+/.test(content) ||
    /(^|\n)---+\s*(\n|$)/.test(content)
  );
}

export function isLegacyRichHtml(content: string): boolean {
  if (!content) return false;
  const hasBlockHtml = /<\/?(p|div|h[1-6]|table|thead|tbody|tr|th|td|ul|ol|li|blockquote|pre)\b/i.test(
    content,
  );
  if (!hasBlockHtml) return false;
  return !hasMarkdownSyntax(content);
}

export function renderBlogContentToHtml(content: string): string {
  if (!content) return "";
  if (isLegacyRichHtml(content)) {
    return sanitizeBlogHtml(content);
  }
  const parsed = marked.parse(content, {
    gfm: true,
    breaks: true,
    async: false,
  }) as string;
  return sanitizeBlogHtml(parsed);
}

export function stripHtmlToText(content: string): string {
  if (!content) return "";
  const html = isLegacyRichHtml(content)
    ? content
    : (marked.parse(content, { gfm: true, breaks: true, async: false }) as string);
  if (typeof window !== "undefined" && typeof DOMParser !== "undefined") {
    try {
      const doc = new DOMParser().parseFromString(html, "text/html");
      return (doc.body.textContent || "").replace(/\s+/g, " ").trim();
    } catch {
      // Fallback below
    }
  }
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const ALLOWED_TAGS = new Set([
  "p",
  "div",
  "span",
  "br",
  "hr",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "strike",
  "del",
  "mark",
  "sub",
  "sup",
  "font",
  "ul",
  "ol",
  "li",
  "blockquote",
  "pre",
  "code",
  "a",
  "table",
  "thead",
  "tbody",
  "tfoot",
  "tr",
  "th",
  "td",
  "figure",
  "figcaption",
  "img",
  "svg",
  "path",
  "circle",
  "rect",
  "polygon",
  "line",
  "polyline",
]);

const ALLOWED_ATTRS = new Set([
  "href",
  "src",
  "alt",
  "title",
  "loading",
  "target",
  "rel",
  "style",
  "class",
  "color",
  "face",
  "size",
  "colspan",
  "rowspan",
  "align",
  "data-shape",
  "data-callout",
  "data-inline-image",
  "data-attachment-id",
  "data-align",
  "viewbox",
  "width",
  "height",
  "fill",
  "stroke",
  "stroke-width",
  "stroke-linecap",
  "stroke-linejoin",
  "d",
  "cx",
  "cy",
  "r",
  "x",
  "y",
  "rx",
  "ry",
  "x1",
  "y1",
  "x2",
  "y2",
  "points",
]);

function isSafeUrl(url: string): boolean {
  const trimmed = url.trim().toLowerCase();
  if (!trimmed) return false;
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://") || trimmed.startsWith("mailto:") || trimmed.startsWith("tel:") || trimmed.startsWith("/") || trimmed.startsWith("#")) {
    return true;
  }
  return false;
}

function isSafeImageUrl(url: string): boolean {
  const trimmed = url.trim().toLowerCase();
  if (!trimmed) return false;
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return true;
  }
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return true;
  }
  if (/^data:image\/(png|jpe?g|webp|gif|bmp|avif);base64,/i.test(trimmed)) {
    return true;
  }
  return false;
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function buildInlineImageHtml(img: { id: string; name: string; url: string }): string {
  const safeId = escapeHtmlAttr(img.id);
  const safeAlt = escapeHtmlAttr(img.name || "Article image");
  const resolvedSrc = escapeHtmlAttr(resolveMediaUrl(img.url));
  return `<figure data-inline-image="true" data-attachment-id="${safeId}" data-align="center" style="margin:18px auto;width:100%;max-width:760px;text-align:center;"><img src="${resolvedSrc}" alt="${safeAlt}" data-attachment-id="${safeId}" data-inline-image="true" loading="lazy" style="max-width:100%;max-height:460px;width:auto;height:auto;display:inline-block;border-radius:12px;border:1px solid rgba(255,255,255,0.12);background:rgba(0,0,0,0.35);object-fit:contain;" /></figure><p><br></p>`;
}

function normalizeImagePath(url: string): string {
  const trimmed = (url || "").trim();
  if (!trimmed) return "";
  try {
    if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
      const parsed = new URL(trimmed);
      if (parsed.pathname.startsWith("/api/uploads/")) {
        return parsed.pathname;
      }
      return `${parsed.origin}${parsed.pathname}`;
    }
  } catch {
    // ignore invalid URL
  }
  return trimmed.split("?")[0];
}

export function buildMarkdownImage(img: { id: string; name: string; url: string }): string {
  const safeAlt = (img.name || "image").replace(/[\[\]\r\n]/g, " ").trim();
  const safeUrl = resolveMediaUrl(img.url);
  return `![${safeAlt}](${safeUrl})`;
}

export function buildResizedMarkdownImageHtml(opts: {
  id?: string;
  alt: string;
  src: string;
  width?: string; // e.g. "360px" or "50%"
  align?: "left" | "center" | "right";
}): string {
  const safeAlt = escapeHtmlAttr(opts.alt || "Article image");
  const safeSrc = escapeHtmlAttr(resolveMediaUrl(opts.src));
  const idAttr = opts.id ? ` data-attachment-id="${escapeHtmlAttr(opts.id)}"` : "";
  const align = opts.align || "center";
  const margin =
    align === "left"
      ? "18px auto 18px 0"
      : align === "right"
        ? "18px 0 18px auto"
        : "18px auto";
  const isPct = Boolean(opts.width && opts.width.endsWith("%"));
  const figureMaxWidth = isPct && opts.width !== "100%" ? opts.width! : "100%";
  const imgWidth = opts.width
    ? isPct
      ? "100%"
      : opts.width
    : "auto";
  return `<figure data-inline-image="true"${idAttr} data-align="${align}" style="margin:${margin};width:100%;max-width:${figureMaxWidth};text-align:${align};"><img src="${safeSrc}" alt="${safeAlt}"${idAttr} data-inline-image="true" loading="lazy" style="width:${imgWidth};max-width:100%;height:auto;display:inline-block;border-radius:12px;border:1px solid rgba(255,255,255,0.12);background:rgba(0,0,0,0.35);object-fit:contain;" /></figure>`;
}

export function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function collectMarkdownImageUrls(content: string): string[] {
  const urls: string[] = [];
  const regex = /!\[[^\]]*\]\(([^)\s]+)(?:\s+["'][^"']*["'])?\)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(content)) !== null) {
    if (match[1]) urls.push(match[1].trim());
  }
  return urls;
}

export function isAttachmentEmbeddedInContent(
  content: string,
  attachment: { id: string; url: string },
): boolean {
  if (!content) return false;
  const targetId = (attachment.id || "").trim();
  const targetPath = normalizeImagePath(attachment.url);

  // Check Markdown image syntax ![alt](url)
  const mdUrls = collectMarkdownImageUrls(content);
  for (const raw of mdUrls) {
    if (raw === attachment.url || raw === resolveMediaUrl(attachment.url)) return true;
    if (targetPath && normalizeImagePath(raw) === targetPath) return true;
  }

  if (!/<img\b/i.test(content)) return false;

  if (typeof window !== "undefined" && typeof DOMParser !== "undefined") {
    try {
      const doc = new DOMParser().parseFromString(content, "text/html");
      const imgs = Array.from(doc.body.querySelectorAll("img"));
      return imgs.some((img) => {
        const attrId = img.getAttribute("data-attachment-id")?.trim();
        if (targetId && attrId && attrId === targetId) return true;
        const src = img.getAttribute("src")?.trim() || "";
        if (!src) return false;
        if (src === attachment.url || src === resolveMediaUrl(attachment.url)) return true;
        return Boolean(targetPath) && normalizeImagePath(src) === targetPath;
      });
    } catch {
      // fallback below
    }
  }

  if (targetId && content.includes(`data-attachment-id="${targetId}"`)) {
    return true;
  }
  if (attachment.url && content.includes(attachment.url)) {
    return true;
  }
  if (targetPath && content.includes(targetPath)) {
    return true;
  }
  return false;
}

export function removeAttachmentFromHtml(
  content: string,
  attachment: { id: string; url: string },
): string {
  if (!content) return content;
  const targetId = (attachment.id || "").trim();
  const targetPath = normalizeImagePath(attachment.url);
  const resolved = resolveMediaUrl(attachment.url);

  let next = content;

  // Remove Markdown image syntax ![alt](url)
  next = next.replace(
    /!\[[^\]]*\]\(([^)\s]+)(?:\s+["'][^"']*["'])?\)\n?/g,
    (full, url: string) => {
      const raw = url.trim();
      if (
        raw === attachment.url ||
        raw === resolved ||
        (Boolean(targetPath) && normalizeImagePath(raw) === targetPath)
      ) {
        return "";
      }
      return full;
    },
  );

  // Remove inline HTML <figure data-inline-image>...</figure> or <img> matching id/url
  if (/<figure\b[^>]*data-inline-image|<img\b/i.test(next)) {
    next = next.replace(
      /<figure\b[^>]*data-inline-image[^>]*>[\s\S]*?<\/figure>\n?/gi,
      (full) => {
        if (
          (targetId && full.includes(`data-attachment-id="${targetId}"`)) ||
          (attachment.url && full.includes(attachment.url)) ||
          (resolved && full.includes(resolved)) ||
          (targetPath && full.includes(targetPath))
        ) {
          return "";
        }
        return full;
      },
    );
    next = next.replace(/<img\b[^>]*\/?>\n?/gi, (full) => {
      if (
        (targetId && full.includes(`data-attachment-id="${targetId}"`)) ||
        (attachment.url && full.includes(attachment.url)) ||
        (resolved && full.includes(resolved)) ||
        (targetPath && full.includes(targetPath))
      ) {
        return "";
      }
      return full;
    });
  }

  return next.replace(/\n{3,}/g, "\n\n");
}

export function replaceImageInContent(
  content: string,
  targetSrc: string,
  replacement: string,
): string {
  if (!content || !targetSrc) return content;
  const targetPath = normalizeImagePath(targetSrc);
  const resolvedTarget = resolveMediaUrl(targetSrc);
  let replaced = false;

  // Try replacing matching HTML <figure data-inline-image> first
  let next = content.replace(
    /<figure\b[^>]*data-inline-image[^>]*>[\s\S]*?<\/figure>/gi,
    (full) => {
      if (replaced) return full;
      const srcMatch = full.match(/<img[^>]+src=["']([^"']+)["']/i);
      const src = srcMatch?.[1]?.trim() || "";
      if (
        src === targetSrc ||
        src === resolvedTarget ||
        (Boolean(targetPath) && normalizeImagePath(src) === targetPath)
      ) {
        replaced = true;
        return replacement;
      }
      return full;
    },
  );
  if (replaced) return next;

  // Try replacing standalone HTML <img>
  next = next.replace(/<img\b[^>]*\/?>/gi, (full) => {
    if (replaced) return full;
    const srcMatch = full.match(/src=["']([^"']+)["']/i);
    const src = srcMatch?.[1]?.trim() || "";
    if (
      src === targetSrc ||
      src === resolvedTarget ||
      (Boolean(targetPath) && normalizeImagePath(src) === targetPath)
    ) {
      replaced = true;
      return replacement;
    }
    return full;
  });
  if (replaced) return next;

  // Try replacing Markdown ![alt](url)
  next = next.replace(
    /!\[[^\]]*\]\(([^)\s]+)(?:\s+["'][^"']*["'])?\)/g,
    (full, url: string) => {
      if (replaced) return full;
      const raw = url.trim();
      if (
        raw === targetSrc ||
        raw === resolvedTarget ||
        (Boolean(targetPath) && normalizeImagePath(raw) === targetPath)
      ) {
        replaced = true;
        return replacement;
      }
      return full;
    },
  );
  return next;
}

export function extractFirstImageUrl(content: string): string | null {
  if (!content) return null;
  // Find whichever comes first: markdown image or HTML img
  const mdMatch = content.match(/!\[[^\]]*\]\(([^)\s]+)(?:\s+["'][^"']*["'])?\)/);
  const htmlMatch = content.match(/<img[^>]+src=["']([^"']+)["']/i);

  const mdIdx = mdMatch?.index ?? Infinity;
  const htmlIdx = htmlMatch?.index ?? Infinity;

  if (mdIdx === Infinity && htmlIdx === Infinity) return null;
  const chosen = mdIdx < htmlIdx ? mdMatch?.[1] : htmlMatch?.[1];
  if (chosen && isSafeImageUrl(chosen.trim())) {
    return resolveMediaUrl(chosen.trim());
  }
  return null;
}

export function getGalleryImages<T extends { id: string; url: string; kind: "image" | "file" }>(
  content: string,
  attachments: T[],
  inlineOnlyIds?: Set<string>,
): T[] {
  const imageAttachments = attachments.filter((a) => a.kind === "image");
  if (imageAttachments.length === 0) return [];
  return imageAttachments.filter((img) => {
    if (inlineOnlyIds?.has(img.id)) return false;
    if (isAttachmentEmbeddedInContent(content, img)) return false;
    return true;
  });
}

function sanitizeStyle(style: string): string {
  // Strip dangerous CSS patterns like expression(), url(), behavior
  if (/expression\s*\(|javascript:|behavior\s*:|@import/i.test(style)) {
    return "";
  }
  return style.replace(/url\s*\([^)]*\)/gi, "").trim();
}

export function sanitizeBlogHtml(html: string): string {
  if (!html) return "";
  if (typeof window === "undefined" || typeof DOMParser === "undefined") {
    return html
      .replace(/<script[\s\S]*?<\/script>/gi, "")
      .replace(/<iframe[\s\S]*?<\/iframe>/gi, "")
      .replace(/\son[a-z]+\s*=\s*"[^"]*"/gi, "")
      .replace(/\son[a-z]+\s*=\s*'[^']*'/gi, "");
  }

  const doc = new DOMParser().parseFromString(html, "text/html");

  const cleanNode = (node: Node) => {
    const children = Array.from(node.childNodes);
    for (const child of children) {
      if (child.nodeType === Node.COMMENT_NODE) {
        child.remove();
        continue;
      }
      if (child.nodeType !== Node.ELEMENT_NODE) continue;

      const el = child as Element;
      const tag = el.tagName.toLowerCase();

      if (tag === "script" || tag === "style" || tag === "iframe" || tag === "object" || tag === "embed" || tag === "form" || tag === "input") {
        el.remove();
        continue;
      }

      if (!ALLOWED_TAGS.has(tag)) {
        // Unwrap unknown tags but preserve their text/children
        const parent = el.parentNode;
        if (parent) {
          while (el.firstChild) {
            parent.insertBefore(el.firstChild, el);
          }
          el.remove();
        }
        continue;
      }

      // Clean attributes
      for (const attr of Array.from(el.attributes)) {
        const name = attr.name.toLowerCase();
        if (name.startsWith("on") || !ALLOWED_ATTRS.has(name)) {
          el.removeAttribute(attr.name);
          continue;
        }
        if (name === "href") {
          if (!isSafeUrl(attr.value)) {
            el.removeAttribute(attr.name);
          } else {
            el.setAttribute("target", "_blank");
            el.setAttribute("rel", "noopener noreferrer");
          }
        } else if (name === "src" && tag === "img") {
          if (!isSafeImageUrl(attr.value)) {
            el.removeAttribute(attr.name);
          } else {
            el.setAttribute("src", resolveMediaUrl(attr.value));
          }
        } else if (name === "style") {
          const safe = sanitizeStyle(attr.value);
          if (safe) el.setAttribute("style", safe);
          else el.removeAttribute("style");
        }
      }

      if (tag === "img") {
        if (!el.getAttribute("src")) {
          el.remove();
          continue;
        }
        el.setAttribute("loading", "lazy");
      }

      cleanNode(el);

      if (tag === "figure" && el.hasAttribute("data-inline-image") && !el.querySelector("img")) {
        el.remove();
      }
    }
  };

  cleanNode(doc.body);

  // Wrap every table in a horizontally scrollable container so tables never overflow on small phones
  doc.body.querySelectorAll("table").forEach((table) => {
    if (table.parentElement?.classList.contains("rich-table-scroll")) return;
    const wrapper = doc.createElement("div");
    wrapper.className = "rich-table-scroll";
    table.parentNode?.insertBefore(wrapper, table);
    wrapper.appendChild(table);
  });

  return doc.body.innerHTML;
}

export function extractFirstTableHtml(content: string): string | null {
  if (!content) return null;
  const html = renderBlogContentToHtml(content);
  if (!/<table\b/i.test(html)) return null;
  if (typeof window === "undefined" || typeof DOMParser === "undefined") {
    const match = html.match(/<table[\s\S]*?<\/table>/i);
    return match ? sanitizeBlogHtml(match[0]) : null;
  }
  const doc = new DOMParser().parseFromString(html, "text/html");
  const table = doc.body.querySelector("table");
  if (!table) return null;
  return sanitizeBlogHtml(table.outerHTML);
}

export function getCardSummaryText(content: string, fallbackExcerpt: string): string {
  if (!content) return fallbackExcerpt;
  const html = renderBlogContentToHtml(content);
  const hasTable = /<table\b/i.test(html);
  const hasMarkdownOrHtml = hasTable || hasMarkdownSyntax(content) || isHtmlContent(content);
  if (!hasMarkdownOrHtml) {
    return fallbackExcerpt;
  }
  // Remove tables when generating card summary text so cell values don't dump as "Header 1 Cell Cell"
  const withoutTables = html.replace(/<table[\s\S]*?<\/table>/gi, " ");
  const text = stripHtmlToText(withoutTables);
  if (text.length > 0) {
    return text.length > 165 ? `${text.slice(0, 162).trim()}...` : text;
  }
  return "";
}
