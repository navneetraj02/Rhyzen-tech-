export function isHtmlContent(content: string): boolean {
  if (!content) return false;
  return /<\/?(p|div|h[1-6]|ul|ol|li|table|thead|tbody|tr|th|td|blockquote|pre|code|strong|b|em|i|u|s|strike|sub|sup|span|font|a|hr|br|svg)\b/i.test(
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
        } else if (name === "style") {
          const safe = sanitizeStyle(attr.value);
          if (safe) el.setAttribute("style", safe);
          else el.removeAttribute("style");
        }
      }

      cleanNode(el);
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
