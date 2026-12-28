import { resolveMediaUrl } from "./blogApi";

export function isHtmlContent(content: string): boolean {
  if (!content) return false;
  return /<\/?(p|div|h[1-6]|ul|ol|li|table|thead|tbody|tr|th|td|blockquote|pre|code|strong|b|em|i|u|s|strike|sub|sup|span|font|a|hr|br|svg|img|figure|figcaption)\b/i.test(
    content,
  );
}

export function stripHtmlToText(content: string): string {
  if (!content) return "";
  if (typeof window !== "undefined" && typeof DOMParser !== "undefined") {
    try {
      const doc = new DOMParser().parseFromString(content, "text/html");
      return (doc.body.textContent || "").replace(/\s+/g, " ").trim();
    } catch {
      // Fallback below
    }
  }
  return content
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

export function isAttachmentEmbeddedInContent(
  content: string,
  attachment: { id: string; url: string },
): boolean {
  if (!content || !/<img\b/i.test(content)) return false;
  const targetId = (attachment.id || "").trim();
  const targetPath = normalizeImagePath(attachment.url);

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
  if (!content || !/<img\b/i.test(content)) return content;
  if (typeof window === "undefined" || typeof DOMParser === "undefined") {
    return content;
  }
  const targetId = (attachment.id || "").trim();
  const targetPath = normalizeImagePath(attachment.url);
  const doc = new DOMParser().parseFromString(content, "text/html");
  let changed = false;

  Array.from(doc.body.querySelectorAll("img")).forEach((img) => {
    const attrId = img.getAttribute("data-attachment-id")?.trim();
    const src = img.getAttribute("src")?.trim() || "";
    const matches =
      (Boolean(targetId) && attrId === targetId) ||
      src === attachment.url ||
      src === resolveMediaUrl(attachment.url) ||
      (Boolean(targetPath) && normalizeImagePath(src) === targetPath);
    if (!matches) return;

    const figure = img.closest("figure[data-inline-image]");
    if (figure) {
      figure.remove();
    } else {
      img.remove();
    }
    changed = true;
  });

  return changed ? doc.body.innerHTML : content;
}

export function extractFirstImageUrl(content: string): string | null {
  if (!content || !/<img\b/i.test(content)) return null;
  if (typeof window !== "undefined" && typeof DOMParser !== "undefined") {
    try {
      const doc = new DOMParser().parseFromString(content, "text/html");
      const img = doc.body.querySelector("img[src]");
      const src = img?.getAttribute("src")?.trim();
      if (src && isSafeImageUrl(src)) {
        return resolveMediaUrl(src);
      }
      return null;
    } catch {
      // fallback below
    }
  }
  const match = content.match(/<img[^>]+src=["']([^"']+)["']/i);
  if (match?.[1] && isSafeImageUrl(match[1])) {
    return resolveMediaUrl(match[1]);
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
  if (!content || !/<table\b/i.test(content)) return null;
  if (typeof window === "undefined" || typeof DOMParser === "undefined") {
    const match = content.match(/<table[\s\S]*?<\/table>/i);
    return match ? sanitizeBlogHtml(match[0]) : null;
  }
  const doc = new DOMParser().parseFromString(content, "text/html");
  const table = doc.body.querySelector("table");
  if (!table) return null;
  return sanitizeBlogHtml(table.outerHTML);
}

export function getCardSummaryText(content: string, fallbackExcerpt: string): string {
  if (!content || !/<table\b/i.test(content)) {
    return fallbackExcerpt;
  }
  // Remove tables when generating card summary text so cell values don't dump as "Header 1 Cell Cell"
  const withoutTables = content.replace(/<table[\s\S]*?<\/table>/gi, " ");
  const text = stripHtmlToText(withoutTables);
  if (text.length > 0) {
    return text.length > 165 ? `${text.slice(0, 162).trim()}...` : text;
  }
  return "";
}
