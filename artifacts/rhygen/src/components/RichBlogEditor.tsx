import { useEffect, useRef, useState } from "react";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Code,
  Highlighter,
  IndentDecrease,
  IndentIncrease,
  Italic,
  Link2,
  List,
  ListOrdered,
  Maximize2,
  Minimize2,
  Minus,
  Palette,
  Quote,
  Redo2,
  RemoveFormatting,
  Shapes,
  Strikethrough,
  Subscript,
  Superscript,
  Table2,
  Underline,
  Undo2,
  Plus,
  Trash2,
} from "lucide-react";
import { stripHtmlToText } from "../lib/richContent";

interface RichBlogEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
}

const TEXT_COLORS = [
  "#FFFFFF",
  "#CBD2E6",
  "#4b3eff",
  "#7b70ff",
  "#38bdf8",
  "#34d399",
  "#fbbf24",
  "#fb7185",
  "#94a3b8",
  "#000000",
];

const HIGHLIGHT_COLORS = [
  "transparent",
  "rgba(75, 62, 255, 0.35)",
  "rgba(56, 189, 248, 0.28)",
  "rgba(52, 211, 153, 0.28)",
  "rgba(251, 191, 36, 0.3)",
  "rgba(251, 113, 133, 0.3)",
  "rgba(255, 255, 255, 0.16)",
];

const FONT_OPTIONS = [
  { label: "Inter (Sans)", value: "'Inter', sans-serif" },
  { label: "Roboto", value: "'Roboto', sans-serif" },
  { label: "Poppins", value: "'Poppins', sans-serif" },
  { label: "Montserrat", value: "'Montserrat', sans-serif" },
  { label: "Space Grotesk", value: "'Space Grotesk', sans-serif" },
  { label: "Playfair Display", value: "'Playfair Display', serif" },
  { label: "Merriweather", value: "'Merriweather', serif" },
  { label: "Lora (Serif)", value: "'Lora', serif" },
  { label: "Georgia (Serif)", value: "Georgia, serif" },
  { label: "JetBrains Mono", value: "'JetBrains Mono', monospace" },
  { label: "Courier New", value: "'Courier New', monospace" },
  { label: "Caveat (Script)", value: "'Caveat', cursive" },
];

const FONT_SIZE_PRESETS = [
  8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 20, 22, 24, 28, 32, 36, 40, 48, 56, 64, 72,
];

const SHAPE_PRESETS = [
  {
    id: "rect",
    label: "Rectangle",
    html: `<div data-shape="rect" style="margin:14px 0;padding:16px 20px;border:2px solid #4b3eff;background:rgba(75,62,255,0.12);border-radius:6px;color:#ffffff;">Write text inside this box...</div><p><br></p>`,
  },
  {
    id: "rounded",
    label: "Rounded Card",
    html: `<div data-shape="rounded" style="margin:14px 0;padding:18px 22px;border:1px solid rgba(255,255,255,0.18);background:rgba(255,255,255,0.05);border-radius:16px;color:#ffffff;"><strong>Card Title</strong><br>Key highlight or note goes here.</div><p><br></p>`,
  },
  {
    id: "callout",
    label: "Callout Banner",
    html: `<div data-callout="info" style="margin:16px 0;padding:16px 20px;border-left:4px solid #4b3eff;background:rgba(75,62,255,0.12);border-radius:0 12px 12px 0;color:#e2e8f0;"><strong>Key Takeaway:</strong> Highlight an important result or insight here.</div><p><br></p>`,
  },
  {
    id: "circle",
    label: "Circle Badge",
    html: `<div data-shape="circle" style="display:inline-flex;align-items:center;justify-content:center;width:96px;height:96px;margin:10px 8px;border-radius:9999px;border:2px solid #4b3eff;background:rgba(75,62,255,0.18);color:#ffffff;font-weight:700;text-align:center;font-size:13px;">+50%</div><p><br></p>`,
  },
  {
    id: "pill",
    label: "Pill Label",
    html: `<span data-shape="pill" style="display:inline-block;padding:4px 14px;margin:2px 4px;border-radius:9999px;border:1px solid rgba(75,62,255,0.6);background:rgba(75,62,255,0.2);color:#ffffff;font-size:12px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;">LABEL</span>&nbsp;`,
  },
  {
    id: "triangle",
    label: "Triangle",
    html: `<div data-shape="triangle" style="display:inline-flex;align-items:center;margin:10px 8px;"><svg width="64" height="56" viewBox="0 0 64 56" fill="none"><polygon points="32,4 60,52 4,52" fill="rgba(75,62,255,0.22)" stroke="#4b3eff" stroke-width="2.5" stroke-linejoin="round"/></svg></div>&nbsp;`,
  },
  {
    id: "diamond",
    label: "Diamond",
    html: `<div data-shape="diamond" style="display:inline-flex;align-items:center;margin:10px 8px;"><svg width="60" height="60" viewBox="0 0 60 60" fill="none"><polygon points="30,4 56,30 30,56 4,30" fill="rgba(75,62,255,0.22)" stroke="#4b3eff" stroke-width="2.5" stroke-linejoin="round"/></svg></div>&nbsp;`,
  },
  {
    id: "star",
    label: "Star",
    html: `<div data-shape="star" style="display:inline-flex;align-items:center;margin:10px 8px;"><svg width="56" height="56" viewBox="0 0 56 56" fill="none"><polygon points="28,4 35,20 52,21 39,33 43,50 28,41 13,50 17,33 4,21 21,20" fill="rgba(75,62,255,0.24)" stroke="#4b3eff" stroke-width="2" stroke-linejoin="round"/></svg></div>&nbsp;`,
  },
  {
    id: "arrow",
    label: "Arrow Line",
    html: `<div data-shape="arrow" style="display:flex;align-items:center;margin:14px 0;"><svg width="240" height="24" viewBox="0 0 240 24" fill="none"><line x1="2" y1="12" x2="226" y2="12" stroke="#4b3eff" stroke-width="3" stroke-linecap="round"/><polyline points="216,4 230,12 216,20" fill="none" stroke="#4b3eff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></div><p><br></p>`,
  },
];

export function RichBlogEditor({ value, onChange, placeholder }: RichBlogEditorProps) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const lastHtmlRef = useRef<string>("");
  const savedRangeRef = useRef<Range | null>(null);

  const [openMenu, setOpenMenu] = useState<
    null | "textColor" | "highlight" | "table" | "shapes" | "link"
  >(null);
  const [tableRows, setTableRows] = useState(3);
  const [tableCols, setTableCols] = useState(3);
  const [customFontSize, setCustomFontSize] = useState("16");
  const [expanded, setExpanded] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkLabel, setLinkLabel] = useState("");
  const [insideTable, setInsideTable] = useState(false);
  const [isEmpty, setIsEmpty] = useState(() => stripHtmlToText(value).length === 0);

  // Sync external clears (e.g., after publishing a post)
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    if (value !== lastHtmlRef.current) {
      el.innerHTML = value;
      lastHtmlRef.current = value;
      setIsEmpty(stripHtmlToText(value).length === 0 && !value.includes("<table") && !value.includes("<svg"));
    }
  }, [value]);

  const saveSelection = () => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (editorRef.current?.contains(range.commonAncestorContainer)) {
      savedRangeRef.current = range.cloneRange();
    }
    // Track if cursor is inside a table
    let node: Node | null = range.startContainer;
    let foundTable = false;
    while (node && node !== editorRef.current) {
      if (node.nodeName === "TABLE") {
        foundTable = true;
        break;
      }
      node = node.parentNode;
    }
    setInsideTable(foundTable);
  };

  const restoreSelection = () => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    const range = savedRangeRef.current;
    if (!range) return;
    const sel = window.getSelection();
    if (!sel) return;
    sel.removeAllRanges();
    sel.addRange(range);
  };

  const emitChange = () => {
    const el = editorRef.current;
    if (!el) return;
    const html = el.innerHTML;
    lastHtmlRef.current = html;
    setIsEmpty(stripHtmlToText(html).length === 0 && !html.includes("<table") && !html.includes("<svg") && !html.includes("data-shape"));
    onChange(html);
  };

  const exec = (cmd: string, val?: string) => {
    restoreSelection();
    document.execCommand(cmd, false, val);
    saveSelection();
    emitChange();
  };

  const insertHtml = (snippet: string) => {
    restoreSelection();
    document.execCommand("insertHTML", false, snippet);
    saveSelection();
    emitChange();
  };

  const handleBlockFormat = (tag: string) => {
    restoreSelection();
    if (tag === "code") {
      const selText = window.getSelection()?.toString() || "code snippet here";
      insertHtml(
        `<pre style="background:rgba(0,0,0,0.45);border:1px solid rgba(255,255,255,0.12);border-radius:10px;padding:12px 14px;overflow-x:auto;font-family:ui-monospace,monospace;font-size:13px;color:#cbd2e6;"><code>${selText.replace(/</g, "&lt;").replace(/>/g, "&gt;")}</code></pre><p><br></p>`,
      );
      return;
    }
    document.execCommand("formatBlock", false, `<${tag}>`);
    saveSelection();
    emitChange();
  };

  const handleInsertTable = (rows: number, cols: number) => {
    const r = Math.max(1, Math.min(8, rows));
    const c = Math.max(1, Math.min(8, cols));
    let headerCells = "";
    for (let j = 0; j < c; j++) {
      headerCells += `<th style="border:1px solid rgba(255,255,255,0.22);padding:8px 12px;background:rgba(75,62,255,0.22);text-align:left;font-weight:700;color:#ffffff;">Header ${j + 1}</th>`;
    }
    let bodyRows = "";
    for (let i = 1; i < r; i++) {
      let tds = "";
      for (let j = 0; j < c; j++) {
        tds += `<td style="border:1px solid rgba(255,255,255,0.16);padding:8px 12px;color:#cbd2e6;">Cell</td>`;
      }
      bodyRows += `<tr>${tds}</tr>`;
    }
    const tableHtml = `<table style="width:100%;border-collapse:collapse;margin:14px 0;font-size:14px;"><thead><tr>${headerCells}</tr></thead><tbody>${bodyRows}</tbody></table><p><br></p>`;
    insertHtml(tableHtml);
    setOpenMenu(null);
  };

  const findActiveTable = (): { table: HTMLTableElement; row: HTMLTableRowElement | null; cell: HTMLTableCellElement | null } | null => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return null;
    let node: Node | null = sel.getRangeAt(0).startContainer;
    let table: HTMLTableElement | null = null;
    let row: HTMLTableRowElement | null = null;
    let cell: HTMLTableCellElement | null = null;
    while (node && node !== editorRef.current) {
      if (node.nodeName === "TD" || node.nodeName === "TH") cell = node as HTMLTableCellElement;
      if (node.nodeName === "TR") row = node as HTMLTableRowElement;
      if (node.nodeName === "TABLE") {
        table = node as HTMLTableElement;
        break;
      }
      node = node.parentNode;
    }
    return table ? { table, row, cell } : null;
  };

  const handleAddTableRow = () => {
    restoreSelection();
    const ctx = findActiveTable();
    if (!ctx) return;
    const cols = ctx.row?.cells.length || ctx.table.rows[0]?.cells.length || 2;
    const tbody = ctx.table.tBodies[0] || ctx.table;
    const tr = tbody.insertRow();
    for (let i = 0; i < cols; i++) {
      const td = tr.insertCell();
      td.style.border = "1px solid rgba(255,255,255,0.16)";
      td.style.padding = "8px 12px";
      td.style.color = "#cbd2e6";
      td.textContent = "Cell";
    }
    emitChange();
  };

  const handleAddTableCol = () => {
    restoreSelection();
    const ctx = findActiveTable();
    if (!ctx) return;
    Array.from(ctx.table.rows).forEach((tr, idx) => {
      const cell = document.createElement(idx === 0 && tr.parentElement?.nodeName === "THEAD" ? "th" : "td");
      cell.style.border = idx === 0 && tr.parentElement?.nodeName === "THEAD"
        ? "1px solid rgba(255,255,255,0.22)"
        : "1px solid rgba(255,255,255,0.16)";
      cell.style.padding = "8px 12px";
      if (cell.tagName === "TH") {
        cell.style.background = "rgba(75,62,255,0.22)";
        cell.style.fontWeight = "700";
        cell.style.color = "#ffffff";
        cell.textContent = `Col ${tr.cells.length + 1}`;
      } else {
        cell.style.color = "#cbd2e6";
        cell.textContent = "Cell";
      }
      tr.appendChild(cell);
    });
    emitChange();
  };

  const handleDeleteTable = () => {
    restoreSelection();
    const ctx = findActiveTable();
    if (!ctx) return;
    ctx.table.remove();
    setInsideTable(false);
    emitChange();
  };

  const handleInsertLink = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = linkUrl.trim();
    if (!trimmed) return;
    const safeHref = /^https?:\/\//i.test(trimmed) || /^mailto:/i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const label = linkLabel.trim() || safeHref;
    insertHtml(`<a href="${safeHref}" target="_blank" rel="noopener noreferrer" style="color:#7b70ff;text-decoration:underline;">${label.replace(/</g, "&lt;")}</a>&nbsp;`);
    setLinkUrl("");
    setLinkLabel("");
    setOpenMenu(null);
  };

  const applyCustomFontSizePx = (rawPx: string | number) => {
    const num = Math.max(6, Math.min(120, Math.round(Number(rawPx) || 16)));
    setCustomFontSize(String(num));
    restoreSelection();
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);

    if (range.collapsed) {
      // Insert a styled zero-width-space span so typing immediately uses the exact px size
      const span = document.createElement("span");
      span.style.fontSize = `${num}px`;
      span.innerHTML = "\u200B";
      range.insertNode(span);
      const next = document.createRange();
      next.setStart(span.firstChild!, 1);
      next.collapse(true);
      sel.removeAllRanges();
      sel.addRange(next);
    } else {
      document.execCommand("fontSize", false, "7");
      const el = editorRef.current;
      if (el) {
        el.querySelectorAll('font[size="7"]').forEach((node) => {
          const span = document.createElement("span");
          span.style.fontSize = `${num}px`;
          span.innerHTML = node.innerHTML;
          node.replaceWith(span);
        });
      }
    }
    saveSelection();
    emitChange();
  };

  const toolBtn =
    "p-1.5 sm:p-2 rounded-lg text-white/75 hover:text-white hover:bg-white/10 active:bg-[#4b3eff]/30 transition-colors cursor-pointer shrink-0";
  const selectCls =
    "bg-white/[0.06] border border-white/10 rounded-lg px-2 py-1 text-[11px] sm:text-xs text-white focus:outline-none focus:border-[#4b3eff] cursor-pointer";

  const wordCount = stripHtmlToText(value).split(/\s+/).filter(Boolean).length;

  return (
    <div
      className={
        expanded
          ? "fixed inset-3 sm:inset-6 z-[300] flex flex-col rounded-2xl border border-[#4b3eff]/60 bg-[#090A14] shadow-[0_30px_90px_rgba(0,0,0,0.85)] overflow-hidden"
          : "rounded-2xl border border-white/15 bg-white/[0.03] overflow-hidden focus-within:border-[#4b3eff] transition-colors"
      }
    >
      {/* Google Docs-style Rich Toolbar */}
      <div className="border-b border-white/10 bg-[#0D0E1D]/95 p-2 space-y-1.5 relative z-20">
        {/* Row 1: History, Style, Font, Size, Basic Formatting, Colors */}
        <div className="flex flex-wrap items-center gap-1">
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => exec("undo")} className={toolBtn} title="Undo">
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => exec("redo")} className={toolBtn} title="Redo">
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          <span className="w-[1px] h-5 bg-white/10 mx-1" />

          <select
            aria-label="Text Style"
            defaultValue="p"
            onChange={(e) => handleBlockFormat(e.target.value)}
            className={selectCls}
          >
            <option value="p" className="bg-[#0B0C18]">Normal text</option>
            <option value="h1" className="bg-[#0B0C18]">Title (H1)</option>
            <option value="h2" className="bg-[#0B0C18]">Heading 2</option>
            <option value="h3" className="bg-[#0B0C18]">Heading 3</option>
            <option value="h4" className="bg-[#0B0C18]">Subtitle (H4)</option>
            <option value="blockquote" className="bg-[#0B0C18]">Quote</option>
            <option value="code" className="bg-[#0B0C18]">Code Block</option>
          </select>

          <select
            aria-label="Font Family"
            defaultValue="'Inter', sans-serif"
            onChange={(e) => exec("fontName", e.target.value)}
            className={`${selectCls} max-w-[130px] sm:max-w-[150px]`}
          >
            {FONT_OPTIONS.map((f) => (
              <option key={f.label} value={f.value} className="bg-[#0B0C18]">{f.label}</option>
            ))}
          </select>

          <div className="inline-flex items-center gap-1 bg-white/[0.05] border border-white/10 rounded-lg px-1.5 py-0.5">
            <select
              aria-label="Font Size Preset"
              value={FONT_SIZE_PRESETS.includes(Number(customFontSize)) ? customFontSize : ""}
              onChange={(e) => {
                if (e.target.value) applyCustomFontSizePx(e.target.value);
              }}
              className="bg-transparent text-[11px] sm:text-xs text-white focus:outline-none cursor-pointer"
            >
              <option value="" className="bg-[#0B0C18]">px</option>
              {FONT_SIZE_PRESETS.map((sz) => (
                <option key={sz} value={String(sz)} className="bg-[#0B0C18]">{sz}px</option>
              ))}
            </select>
            <input
              type="number"
              min={6}
              max={120}
              aria-label="Custom Font Size (px)"
              value={customFontSize}
              onChange={(e) => setCustomFontSize(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  applyCustomFontSizePx(customFontSize);
                }
              }}
              onBlur={() => applyCustomFontSizePx(customFontSize)}
              className="w-10 bg-black/30 border border-white/10 rounded px-1 py-0.5 text-[11px] text-white text-center focus:outline-none focus:border-[#4b3eff]"
              title="Custom font size in px (6–120), press Enter"
            />
          </div>

          <span className="w-[1px] h-5 bg-white/10 mx-1" />

          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => exec("bold")} className={toolBtn} title="Bold">
            <Bold className="w-3.5 h-3.5" />
          </button>
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => exec("italic")} className={toolBtn} title="Italic">
            <Italic className="w-3.5 h-3.5" />
          </button>
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => exec("underline")} className={toolBtn} title="Underline">
            <Underline className="w-3.5 h-3.5" />
          </button>
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => exec("strikeThrough")} className={toolBtn} title="Strikethrough">
            <Strikethrough className="w-3.5 h-3.5" />
          </button>
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => exec("subscript")} className={toolBtn} title="Subscript">
            <Subscript className="w-3.5 h-3.5" />
          </button>
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => exec("superscript")} className={toolBtn} title="Superscript">
            <Superscript className="w-3.5 h-3.5" />
          </button>

          {/* Text Color */}
          <div className="relative">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setOpenMenu((m) => (m === "textColor" ? null : "textColor"))}
              className={toolBtn}
              title="Text Color"
            >
              <Palette className="w-3.5 h-3.5" />
            </button>
            {openMenu === "textColor" && (
              <div className="absolute left-0 top-full mt-1.5 p-2.5 rounded-xl bg-[#0F1020] border border-white/15 shadow-2xl grid grid-cols-5 gap-1.5 z-40 w-44">
                {TEXT_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      exec("foreColor", color);
                      setOpenMenu(null);
                    }}
                    style={{ backgroundColor: color }}
                    className="w-6 h-6 rounded-md border border-white/20 hover:scale-110 transition-transform cursor-pointer"
                    title={color}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Highlight Color */}
          <div className="relative">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setOpenMenu((m) => (m === "highlight" ? null : "highlight"))}
              className={toolBtn}
              title="Highlight Color"
            >
              <Highlighter className="w-3.5 h-3.5" />
            </button>
            {openMenu === "highlight" && (
              <div className="absolute left-0 top-full mt-1.5 p-2.5 rounded-xl bg-[#0F1020] border border-white/15 shadow-2xl flex flex-wrap gap-1.5 z-40 w-44">
                {HIGHLIGHT_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      exec("hiliteColor", color);
                      setOpenMenu(null);
                    }}
                    style={{ backgroundColor: color === "transparent" ? "#0B0C18" : color }}
                    className="w-6 h-6 rounded-md border border-white/25 hover:scale-110 transition-transform cursor-pointer"
                    title={color === "transparent" ? "No Highlight" : color}
                  />
                ))}
              </div>
            )}
          </div>

          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => exec("removeFormat")} className={toolBtn} title="Clear Formatting">
            <RemoveFormatting className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Row 2: Alignment, Lists, Indent, Quote, Code, Link, Table, Shapes, Divider */}
        <div className="flex flex-wrap items-center gap-1 pt-1 border-t border-white/[0.06]">
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => exec("justifyLeft")} className={toolBtn} title="Align Left">
            <AlignLeft className="w-3.5 h-3.5" />
          </button>
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => exec("justifyCenter")} className={toolBtn} title="Align Center">
            <AlignCenter className="w-3.5 h-3.5" />
          </button>
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => exec("justifyRight")} className={toolBtn} title="Align Right">
            <AlignRight className="w-3.5 h-3.5" />
          </button>
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => exec("justifyFull")} className={toolBtn} title="Justify">
            <AlignJustify className="w-3.5 h-3.5" />
          </button>

          <span className="w-[1px] h-5 bg-white/10 mx-1" />

          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => exec("insertUnorderedList")} className={toolBtn} title="Bullet List">
            <List className="w-3.5 h-3.5" />
          </button>
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => exec("insertOrderedList")} className={toolBtn} title="Numbered List">
            <ListOrdered className="w-3.5 h-3.5" />
          </button>
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => exec("outdent")} className={toolBtn} title="Decrease Indent">
            <IndentDecrease className="w-3.5 h-3.5" />
          </button>
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => exec("indent")} className={toolBtn} title="Increase Indent">
            <IndentIncrease className="w-3.5 h-3.5" />
          </button>

          <span className="w-[1px] h-5 bg-white/10 mx-1" />

          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => handleBlockFormat("blockquote")} className={toolBtn} title="Quote">
            <Quote className="w-3.5 h-3.5" />
          </button>
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => handleBlockFormat("code")} className={toolBtn} title="Code Block">
            <Code className="w-3.5 h-3.5" />
          </button>
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => insertHtml(`<hr style="border:none;border-top:1px solid rgba(255,255,255,0.2);margin:20px 0;" /><p><br></p>`)} className={toolBtn} title="Horizontal Line">
            <Minus className="w-3.5 h-3.5" />
          </button>

          {/* Insert Link */}
          <div className="relative">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setOpenMenu((m) => (m === "link" ? null : "link"))}
              className={toolBtn}
              title="Insert Link"
            >
              <Link2 className="w-3.5 h-3.5" />
            </button>
            {openMenu === "link" && (
              <form
                onSubmit={handleInsertLink}
                className="absolute left-0 top-full mt-1.5 p-3 rounded-xl bg-[#0F1020] border border-white/15 shadow-2xl w-64 space-y-2 z-40"
              >
                <p className="text-[10px] font-bold uppercase tracking-wider text-white/50">Insert Link</p>
                <input
                  type="text"
                  value={linkLabel}
                  onChange={(e) => setLinkLabel(e.target.value)}
                  placeholder="Text (optional)"
                  className="w-full bg-white/5 border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#4b3eff]"
                />
                <input
                  type="text"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder="https://example.com"
                  className="w-full bg-white/5 border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#4b3eff]"
                  required
                />
                <div className="flex justify-end gap-2 pt-1">
                  <button type="button" onClick={() => setOpenMenu(null)} className="px-2.5 py-1 text-[11px] text-white/60 hover:text-white cursor-pointer">
                    Cancel
                  </button>
                  <button type="submit" className="px-3 py-1 rounded-lg bg-[#4b3eff] text-[11px] font-bold text-white hover:bg-[#5f53ff] cursor-pointer">
                    Insert
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Insert Table */}
          <div className="relative">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setOpenMenu((m) => (m === "table" ? null : "table"))}
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              title="Insert Table"
            >
              <Table2 className="w-3.5 h-3.5 text-[#4b3eff]" />
              <span>Table</span>
            </button>
            {openMenu === "table" && (
              <div className="absolute left-0 top-full mt-1.5 p-3 rounded-xl bg-[#0F1020] border border-white/15 shadow-2xl w-56 space-y-2.5 z-40">
                <p className="text-[10px] font-bold uppercase tracking-wider text-white/50">Insert Table</p>
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-[11px] text-white/70 flex flex-col gap-1">
                    Rows
                    <input
                      type="number"
                      min={1}
                      max={8}
                      value={tableRows}
                      onChange={(e) => setTableRows(Number(e.target.value) || 2)}
                      className="bg-white/5 border border-white/15 rounded-lg px-2 py-1 text-xs text-white focus:outline-none focus:border-[#4b3eff]"
                    />
                  </label>
                  <label className="text-[11px] text-white/70 flex flex-col gap-1">
                    Columns
                    <input
                      type="number"
                      min={1}
                      max={8}
                      value={tableCols}
                      onChange={(e) => setTableCols(Number(e.target.value) || 2)}
                      className="bg-white/5 border border-white/15 rounded-lg px-2 py-1 text-xs text-white focus:outline-none focus:border-[#4b3eff]"
                    />
                  </label>
                </div>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleInsertTable(tableRows, tableCols)}
                  className="w-full py-1.5 rounded-lg bg-[#4b3eff] hover:bg-[#5f53ff] text-xs font-bold text-white cursor-pointer"
                >
                  Insert {tableRows} × {tableCols} Table
                </button>
              </div>
            )}
          </div>

          {/* Insert Shapes */}
          <div className="relative">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setOpenMenu((m) => (m === "shapes" ? null : "shapes"))}
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              title="Insert Shapes & Callouts"
            >
              <Shapes className="w-3.5 h-3.5 text-[#4b3eff]" />
              <span>Shapes</span>
            </button>
            {openMenu === "shapes" && (
              <div className="absolute right-0 sm:left-0 top-full mt-1.5 p-2.5 rounded-xl bg-[#0F1020] border border-white/15 shadow-2xl w-64 grid grid-cols-2 gap-1.5 z-40">
                {SHAPE_PRESETS.map((shape) => (
                  <button
                    key={shape.id}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      insertHtml(shape.html);
                      setOpenMenu(null);
                    }}
                    className="px-2.5 py-2 rounded-lg bg-white/[0.04] hover:bg-[#4b3eff]/20 border border-white/10 hover:border-[#4b3eff]/50 text-[11px] font-medium text-white/85 hover:text-white text-left transition-colors cursor-pointer"
                  >
                    {shape.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Contextual Table Controls */}
          {insideTable && (
            <div className="flex items-center gap-1 ml-auto pl-2 border-l border-white/10">
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleAddTableRow}
                className="inline-flex items-center gap-0.5 px-2 py-1 rounded bg-white/5 hover:bg-white/15 text-[10px] font-semibold text-white/80 cursor-pointer"
                title="Add row"
              >
                <Plus className="w-3 h-3" /> Row
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleAddTableCol}
                className="inline-flex items-center gap-0.5 px-2 py-1 rounded bg-white/5 hover:bg-white/15 text-[10px] font-semibold text-white/80 cursor-pointer"
                title="Add column"
              >
                <Plus className="w-3 h-3" /> Col
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleDeleteTable}
                className="p-1 rounded bg-red-500/15 hover:bg-red-500/30 text-red-300 cursor-pointer"
                title="Delete table"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          )}
          {/* Expand / Fullscreen Writing Mode */}
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className={`${toolBtn} ml-auto`}
            title={expanded ? "Exit Fullscreen" : "Expand Writing Pad"}
          >
            {expanded ? <Minimize2 className="w-3.5 h-3.5 text-[#4b3eff]" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Writing Canvas */}
      <div className={`relative ${expanded ? "flex-1 flex flex-col min-h-0" : ""}`} onClick={() => openMenu && setOpenMenu(null)}>
        {isEmpty && (
          <div className="pointer-events-none absolute top-5 left-5 right-5 text-sm sm:text-base text-white/30 leading-relaxed">
            {placeholder || "Start writing your article... Use the toolbar above for headings, fonts, custom sizes, bold, underline, alignment, tables, shapes, links, and more."}
          </div>
        )}
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          onInput={emitChange}
          onBlur={() => {
            saveSelection();
            emitChange();
          }}
          onMouseUp={saveSelection}
          onKeyUp={saveSelection}
          className={`rich-blog-content overflow-y-auto px-4 sm:px-6 py-5 text-sm sm:text-base text-white/90 focus:outline-none leading-relaxed resize-y ${
            expanded ? "flex-1 min-h-0" : "min-h-[420px] sm:min-h-[520px] md:min-h-[600px] max-h-[85vh]"
          }`}
        />
      </div>

      {/* Subtle Footer Bar */}
      <div className="px-4 py-1.5 border-t border-white/[0.06] bg-[#0B0C18]/60 flex items-center justify-between text-[10px] font-mono text-white/40">
        <span>Rich Editor · Supports formatting, tables & shapes</span>
        <span>{wordCount} {wordCount === 1 ? "word" : "words"}</span>
      </div>
    </div>
  );
}
