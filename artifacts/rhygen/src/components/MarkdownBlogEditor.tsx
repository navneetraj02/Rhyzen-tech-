import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Check,
  CheckSquare,
  Code,
  Columns2,
  Crop,
  Eye,
  FileCode2,
  Heading1,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Loader2,
  Maximize2,
  Minimize2,
  Minus,
  PenLine,
  Quote,
  RotateCcw,
  Strikethrough,
  Table2,
  Trash2,
  X,
} from "lucide-react";
import {
  buildMarkdownImage,
  buildResizedMarkdownImageHtml,
  removeAttachmentFromHtml,
  renderBlogContentToHtml,
  replaceImageInContent,
  stripHtmlToText,
} from "../lib/richContent";
import { resolveMediaUrl, type BlogAttachment } from "../lib/blogApi";

export interface MarkdownBlogEditorHandle {
  insertImages: (images: BlogAttachment[]) => void;
  focus: () => void;
}

interface MarkdownBlogEditorProps {
  value: string;
  onChange: (markdown: string) => void;
  placeholder?: string;
  onUploadImage?: (file: File) => Promise<BlogAttachment>;
}

type EditorMode = "split" | "write" | "preview";

interface OverlayRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface CropBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

type HandleMode = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w" | "move";

const FULL_CROP_BOX: CropBox = { x: 0, y: 0, w: 1, h: 1 };

function clampNum(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export const MarkdownBlogEditor = forwardRef<
  MarkdownBlogEditorHandle,
  MarkdownBlogEditorProps
>(function MarkdownBlogEditor({ value, onChange, placeholder, onUploadImage }, ref) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const previewScrollRef = useRef<HTMLDivElement | null>(null);
  const previewWrapRef = useRef<HTMLDivElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const selectionRef = useRef<{ start: number; end: number }>({
    start: value.length,
    end: value.length,
  });
  const selectedImgRef = useRef<HTMLImageElement | null>(null);
  const dragRef = useRef<{
    kind: "resize" | "crop";
    handle: HandleMode;
    startX: number;
    startY: number;
    startWidth: number;
    startHeight: number;
    maxWidth: number;
    startCrop: CropBox;
  } | null>(null);

  const [mode, setMode] = useState<EditorMode>(() =>
    typeof window !== "undefined" && window.innerWidth < 900 ? "write" : "split",
  );
  const [expanded, setExpanded] = useState(false);
  const [openMenu, setOpenMenu] = useState<null | "table" | "link">(null);
  const [tableRows, setTableRows] = useState(3);
  const [tableCols, setTableCols] = useState(3);
  const [linkLabel, setLinkLabel] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  // Selected preview image state for direct in-place resize & crop
  const [selectedImgMeta, setSelectedImgMeta] = useState<{
    src: string;
    alt: string;
    id?: string;
    width: string;
    align: "left" | "center" | "right";
  } | null>(null);
  const [imgOverlay, setImgOverlay] = useState<OverlayRect | null>(null);
  const [imageMode, setImageMode] = useState<"resize" | "crop">("resize");
  const [cropBox, setCropBox] = useState<CropBox>(FULL_CROP_BOX);
  const [applyingCrop, setApplyingCrop] = useState(false);
  const [isResizing, setIsResizing] = useState(false);

  const renderedPreviewHtml = useMemo(() => renderBlogContentToHtml(value), [value]);
  const wordCount = useMemo(
    () => stripHtmlToText(value).split(/\s+/).filter(Boolean).length,
    [value],
  );

  const saveSelection = () => {
    const el = textareaRef.current;
    if (!el) return;
    selectionRef.current = {
      start: el.selectionStart ?? value.length,
      end: el.selectionEnd ?? value.length,
    };
  };

  const replaceSelection = (
    build: (selected: string) => { text: string; selectStartOffset?: number; selectEndOffset?: number },
  ) => {
    const el = textareaRef.current;
    const start = el ? el.selectionStart : selectionRef.current.start;
    const end = el ? el.selectionEnd : selectionRef.current.end;
    const safeStart = clampNum(start, 0, value.length);
    const safeEnd = clampNum(end, safeStart, value.length);
    const selected = value.slice(safeStart, safeEnd);
    const built = build(selected);
    const next = value.slice(0, safeStart) + built.text + value.slice(safeEnd);
    onChange(next);

    const nextCaretStart =
      safeStart + (built.selectStartOffset ?? built.text.length);
    const nextCaretEnd =
      safeStart + (built.selectEndOffset ?? built.text.length);
    selectionRef.current = { start: nextCaretStart, end: nextCaretEnd };

    requestAnimationFrame(() => {
      if (!textareaRef.current) return;
      textareaRef.current.focus();
      textareaRef.current.setSelectionRange(nextCaretStart, nextCaretEnd);
    });
  };

  const wrapSelection = (prefix: string, suffix: string, fallback: string) => {
    replaceSelection((selected) => {
      const inner = selected || fallback;
      const text = `${prefix}${inner}${suffix}`;
      return {
        text,
        selectStartOffset: prefix.length,
        selectEndOffset: prefix.length + inner.length,
      };
    });
  };

  const insertLinePrefix = (prefix: string, fallback: string) => {
    replaceSelection((selected) => {
      const inner = selected || fallback;
      const lines = inner.split("\n").map((line) => `${prefix}${line}`);
      const beforeChar = value[selectionRef.current.start - 1];
      const lead = selectionRef.current.start > 0 && beforeChar !== "\n" ? "\n" : "";
      const text = `${lead}${lines.join("\n")}`;
      return {
        text,
        selectStartOffset: lead.length + prefix.length,
        selectEndOffset: text.length,
      };
    });
  };

  const insertBlock = (snippet: string) => {
    const start = clampNum(
      textareaRef.current?.selectionStart ?? selectionRef.current.start,
      0,
      value.length,
    );
    const end = clampNum(
      textareaRef.current?.selectionEnd ?? selectionRef.current.end,
      start,
      value.length,
    );
    const before = value.slice(0, start);
    const after = value.slice(end);
    const needLead = before.length > 0 && !before.endsWith("\n\n")
      ? before.endsWith("\n")
        ? "\n"
        : "\n\n"
      : "";
    const needTrail = after.length > 0 && !after.startsWith("\n\n")
      ? after.startsWith("\n")
        ? "\n"
        : "\n\n"
      : "\n\n";
    const fullInsert = `${needLead}${snippet}${needTrail}`;
    const next = before + fullInsert + after;
    onChange(next);
    const caret = before.length + fullInsert.length;
    selectionRef.current = { start: caret, end: caret };
    requestAnimationFrame(() => {
      if (!textareaRef.current) return;
      textareaRef.current.focus();
      textareaRef.current.setSelectionRange(caret, caret);
    });
  };

  const insertInlineImages = (images: BlogAttachment[]) => {
    if (images.length === 0) return;
    const md = images.map((img) => buildMarkdownImage(img)).join("\n\n");
    insertBlock(md);
  };

  useImperativeHandle(ref, () => ({
    insertImages: (images: BlogAttachment[]) => insertInlineImages(images),
    focus: () => textareaRef.current?.focus(),
  }));

  const handleUploadImages = async (files: File[]) => {
    const imageFiles = files.filter((f) => f.type.startsWith("image/"));
    if (imageFiles.length === 0) return;
    if (!onUploadImage) {
      setUploadError("Image upload is not configured.");
      return;
    }
    setUploadError(null);
    setUploadingImage(true);
    try {
      const uploaded: BlogAttachment[] = [];
      for (const file of imageFiles) {
        const att = await onUploadImage(file);
        uploaded.push(att);
      }
      insertInlineImages(uploaded);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Failed to upload image.");
    } finally {
      setUploadingImage(false);
      if (imageInputRef.current) imageInputRef.current.value = "";
    }
  };

  const handleInsertTable = (rows: number, cols: number) => {
    const r = Math.max(2, Math.min(10, rows));
    const c = Math.max(1, Math.min(8, cols));
    const headers = Array.from({ length: c }, (_, i) => `Header ${i + 1}`);
    const sep = Array.from({ length: c }, () => "---");
    const body = Array.from({ length: r - 1 }, () =>
      `| ${Array.from({ length: c }, () => "Cell").join(" | ")} |`,
    );
    const md = [
      `| ${headers.join(" | ")} |`,
      `| ${sep.join(" | ")} |`,
      ...body,
    ].join("\n");
    insertBlock(md);
    setOpenMenu(null);
  };

  const handleInsertLink = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = linkUrl.trim();
    if (!trimmed) return;
    const safeHref =
      /^https?:\/\//i.test(trimmed) || /^mailto:/i.test(trimmed)
        ? trimmed
        : `https://${trimmed}`;
    const label = linkLabel.trim() || safeHref;
    replaceSelection(() => ({
      text: `[${label}](${safeHref})`,
    }));
    setLinkUrl("");
    setLinkLabel("");
    setOpenMenu(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Tab") {
      e.preventDefault();
      replaceSelection(() => ({ text: "  " }));
      return;
    }
    if (e.metaKey || e.ctrlKey) {
      const key = e.key.toLowerCase();
      if (key === "b") {
        e.preventDefault();
        wrapSelection("**", "**", "bold text");
      } else if (key === "i") {
        e.preventDefault();
        wrapSelection("*", "*", "italic text");
      } else if (key === "k") {
        e.preventDefault();
        setOpenMenu("link");
      }
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    if (!onUploadImage) return;
    const files = Array.from(e.clipboardData?.files || []).filter((f) =>
      f.type.startsWith("image/"),
    );
    if (files.length === 0) return;
    e.preventDefault();
    saveSelection();
    void handleUploadImages(files);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    setIsDraggingFile(false);
    if (!onUploadImage) return;
    const files = Array.from(e.dataTransfer?.files || []).filter((f) =>
      f.type.startsWith("image/"),
    );
    if (files.length === 0) return;
    e.preventDefault();
    saveSelection();
    void handleUploadImages(files);
  };

  // --- Preview pane: direct in-place resize & crop ---
  const clearSelectedImage = useCallback(() => {
    if (selectedImgRef.current) {
      selectedImgRef.current.removeAttribute("data-img-selected");
      selectedImgRef.current = null;
    }
    setSelectedImgMeta(null);
    setImgOverlay(null);
    setImageMode("resize");
    setCropBox(FULL_CROP_BOX);
  }, []);

  const syncImageOverlay = useCallback(() => {
    const img = selectedImgRef.current;
    const wrap = previewWrapRef.current;
    const scroller = previewScrollRef.current;
    if (!img || !wrap || !scroller || !img.isConnected) {
      setImgOverlay(null);
      return;
    }
    const imgRect = img.getBoundingClientRect();
    const wrapRect = wrap.getBoundingClientRect();
    const scrollRect = scroller.getBoundingClientRect();
    if (
      imgRect.width === 0 ||
      imgRect.height === 0 ||
      imgRect.bottom < scrollRect.top ||
      imgRect.top > scrollRect.bottom
    ) {
      setImgOverlay(null);
      return;
    }
    setImgOverlay({
      top: imgRect.top - wrapRect.top,
      left: imgRect.left - wrapRect.left,
      width: imgRect.width,
      height: imgRect.height,
    });
  }, []);

  useEffect(() => {
    const scroller = previewScrollRef.current;
    const onUpdate = () => syncImageOverlay();
    scroller?.addEventListener("scroll", onUpdate, { passive: true });
    window.addEventListener("resize", onUpdate);
    return () => {
      scroller?.removeEventListener("scroll", onUpdate);
      window.removeEventListener("resize", onUpdate);
    };
  }, [syncImageOverlay, mode, expanded]);

  // Clear selection when markdown re-renders preview DOM
  useEffect(() => {
    if (selectedImgRef.current && !selectedImgRef.current.isConnected) {
      clearSelectedImage();
    }
  }, [renderedPreviewHtml, clearSelectedImage]);

  const handlePreviewClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target && target.tagName === "IMG") {
      const img = target as HTMLImageElement;
      if (selectedImgRef.current && selectedImgRef.current !== img) {
        selectedImgRef.current.removeAttribute("data-img-selected");
      }
      selectedImgRef.current = img;
      img.setAttribute("data-img-selected", "true");
      const figure = img.closest("figure[data-inline-image]") as HTMLElement | null;
      const align = (figure?.getAttribute("data-align") || "center") as
        | "left"
        | "center"
        | "right";
      const maxW = figure?.style.maxWidth || "100%";
      const widthPreset = maxW.includes("25%")
        ? "25%"
        : maxW.includes("50%")
          ? "50%"
          : maxW.includes("75%")
            ? "75%"
            : "100%";
      setSelectedImgMeta({
        src: img.getAttribute("src") || "",
        alt: img.getAttribute("alt") || "image",
        id: img.getAttribute("data-attachment-id") || undefined,
        width: widthPreset,
        align,
      });
      setImageMode("resize");
      setCropBox(FULL_CROP_BOX);
      requestAnimationFrame(() => syncImageOverlay());
      return;
    }
    if (selectedImgRef.current) {
      clearSelectedImage();
    }
  };

  const applyImageUpdateToMarkdown = (opts: {
    width?: string;
    align?: "left" | "center" | "right";
    newSrc?: string;
    newAlt?: string;
    newId?: string;
  }) => {
    if (!selectedImgMeta) return;
    const html = buildResizedMarkdownImageHtml({
      id: opts.newId ?? selectedImgMeta.id,
      alt: opts.newAlt ?? selectedImgMeta.alt,
      src: opts.newSrc ?? selectedImgMeta.src,
      width: opts.width ?? selectedImgMeta.width,
      align: opts.align ?? selectedImgMeta.align,
    });
    const next = replaceImageInContent(value, selectedImgMeta.src, html);
    if (next !== value) {
      onChange(next);
    }
    clearSelectedImage();
  };

  const startResizeDrag = (handle: HandleMode, e: React.PointerEvent) => {
    const img = selectedImgRef.current;
    const scroller = previewScrollRef.current;
    if (!img || !scroller || !selectedImgMeta) return;
    e.preventDefault();
    e.stopPropagation();
    const imgRect = img.getBoundingClientRect();
    const maxWidth = Math.max(120, scroller.clientWidth - 40);

    dragRef.current = {
      kind: "resize",
      handle,
      startX: e.clientX,
      startY: e.clientY,
      startWidth: imgRect.width,
      startHeight: imgRect.height,
      maxWidth,
      startCrop: cropBox,
    };
    setIsResizing(true);
    let latestWidthPx = Math.round(imgRect.width);

    const onMove = (ev: PointerEvent) => {
      const drag = dragRef.current;
      const currentImg = selectedImgRef.current;
      if (!drag || drag.kind !== "resize" || !currentImg) return;
      const dx = ev.clientX - drag.startX;
      const dy = ev.clientY - drag.startY;
      const aspect = drag.startWidth / Math.max(1, drag.startHeight);
      let deltaW = 0;
      if (drag.handle.includes("e")) deltaW = dx;
      else if (drag.handle.includes("w")) deltaW = -dx;
      else if (drag.handle === "s") deltaW = dy * aspect;
      else if (drag.handle === "n") deltaW = -dy * aspect;
      latestWidthPx = Math.round(clampNum(drag.startWidth + deltaW, 60, drag.maxWidth));
      currentImg.style.width = `${latestWidthPx}px`;
      currentImg.style.height = "auto";
      currentImg.style.maxWidth = "100%";
      currentImg.style.maxHeight = "none";
      syncImageOverlay();
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      dragRef.current = null;
      setIsResizing(false);
      applyImageUpdateToMarkdown({ width: `${latestWidthPx}px` });
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  const startCropDrag = (handle: HandleMode, e: React.PointerEvent) => {
    const img = selectedImgRef.current;
    if (!img) return;
    e.preventDefault();
    e.stopPropagation();
    const imgRect = img.getBoundingClientRect();
    if (imgRect.width <= 0 || imgRect.height <= 0) return;

    dragRef.current = {
      kind: "crop",
      handle,
      startX: e.clientX,
      startY: e.clientY,
      startWidth: imgRect.width,
      startHeight: imgRect.height,
      maxWidth: imgRect.width,
      startCrop: cropBox,
    };

    const MIN = 0.08;
    const onMove = (ev: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag || drag.kind !== "crop") return;
      const dx = (ev.clientX - drag.startX) / drag.startWidth;
      const dy = (ev.clientY - drag.startY) / drag.startHeight;
      const r = drag.startCrop;
      if (drag.handle === "move") {
        setCropBox({
          x: clampNum(r.x + dx, 0, 1 - r.w),
          y: clampNum(r.y + dy, 0, 1 - r.h),
          w: r.w,
          h: r.h,
        });
        return;
      }
      let left = r.x;
      let top = r.y;
      let right = r.x + r.w;
      let bottom = r.y + r.h;
      if (drag.handle.includes("w")) left = clampNum(r.x + dx, 0, right - MIN);
      if (drag.handle.includes("e")) right = clampNum(r.x + r.w + dx, left + MIN, 1);
      if (drag.handle.includes("n")) top = clampNum(r.y + dy, 0, bottom - MIN);
      if (drag.handle.includes("s")) bottom = clampNum(r.y + r.h + dy, top + MIN, 1);
      setCropBox({ x: left, y: top, w: right - left, h: bottom - top });
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      dragRef.current = null;
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  const handleApplyInlineCrop = async () => {
    const img = selectedImgRef.current;
    if (!img || !selectedImgMeta || !onUploadImage) return;
    const isUnchanged =
      cropBox.x <= 0.005 &&
      cropBox.y <= 0.005 &&
      cropBox.w >= 0.995 &&
      cropBox.h >= 0.995;
    if (isUnchanged) {
      setImageMode("resize");
      setCropBox(FULL_CROP_BOX);
      return;
    }

    setApplyingCrop(true);
    setUploadError(null);
    try {
      const displayRect = img.getBoundingClientRect();
      const targetWidthPx = Math.max(60, Math.round(displayRect.width * cropBox.w));

      const rawSrc = resolveMediaUrl(selectedImgMeta.src);
      const sourceImg = new Image();
      if (!rawSrc.startsWith("data:") && !rawSrc.startsWith("blob:")) {
        sourceImg.crossOrigin = "anonymous";
      }
      await new Promise<void>((resolve, reject) => {
        sourceImg.onload = () => resolve();
        sourceImg.onerror = () => reject(new Error("Could not load image for cropping."));
        sourceImg.src = rawSrc;
      });

      const sx = Math.round(cropBox.x * sourceImg.naturalWidth);
      const sy = Math.round(cropBox.y * sourceImg.naturalHeight);
      const sw = Math.max(1, Math.round(cropBox.w * sourceImg.naturalWidth));
      const sh = Math.max(1, Math.round(cropBox.h * sourceImg.naturalHeight));

      const canvas = document.createElement("canvas");
      canvas.width = sw;
      canvas.height = sh;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas unavailable.");
      ctx.drawImage(sourceImg, sx, sy, sw, sh, 0, 0, sw, sh);

      const altName = selectedImgMeta.alt || "image.jpg";
      const isPng = altName.toLowerCase().endsWith(".png");
      const outMime = isPng ? "image/png" : "image/jpeg";
      const outExt = isPng ? ".png" : ".jpg";
      const base = altName.replace(/\.[^.]+$/, "").replace(/-cropped$/, "");

      const blob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob(resolve, outMime, isPng ? undefined : 0.92);
      });
      if (!blob) throw new Error("Failed to export cropped image.");

      const file = new File([blob], `${base}-cropped${outExt}`, { type: outMime });
      const uploaded = await onUploadImage(file);
      applyImageUpdateToMarkdown({
        newSrc: uploaded.url,
        newAlt: uploaded.name,
        newId: uploaded.id,
        width: `${targetWidthPx}px`,
      });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Could not crop image.");
    } finally {
      setApplyingCrop(false);
    }
  };

  const handleDeleteSelectedImage = () => {
    if (!selectedImgMeta) return;
    const next = removeAttachmentFromHtml(value, {
      id: selectedImgMeta.id || "",
      url: selectedImgMeta.src,
    });
    onChange(next);
    clearSelectedImage();
  };

  const toolBtn =
    "p-1.5 sm:p-2 rounded-lg text-white/75 hover:text-white hover:bg-white/10 active:bg-[#4b3eff]/30 transition-colors cursor-pointer shrink-0";

  const editorShell = (
    <div
      className={
        expanded
          ? "fixed inset-2 sm:inset-4 z-[300] flex flex-col rounded-2xl border border-[#4b3eff]/60 bg-[#090A14] shadow-[0_30px_90px_rgba(0,0,0,0.85)] overflow-hidden"
          : "rounded-2xl border border-white/15 bg-white/[0.03] overflow-hidden focus-within:border-[#4b3eff] transition-colors"
      }
    >
      {/* Markdown Toolbar */}
      <div className="border-b border-white/10 bg-[#0D0E1D]/95 p-2 space-y-1.5 relative z-20">
        <div className="flex flex-wrap items-center gap-1">
          <span className="inline-flex items-center gap-1 px-2 py-1 mr-1 rounded-md bg-[#4b3eff]/15 border border-[#4b3eff]/35 text-[10px] font-mono font-bold uppercase tracking-wider text-[#7b70ff] shrink-0">
            <FileCode2 className="w-3 h-3" />
            MD
          </span>

          <button
            type="button"
            onClick={() => insertLinePrefix("# ", "Heading 1")}
            className={toolBtn}
            title="Heading 1 (# )"
          >
            <Heading1 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => insertLinePrefix("## ", "Heading 2")}
            className={toolBtn}
            title="Heading 2 (## )"
          >
            <Heading2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => insertLinePrefix("### ", "Heading 3")}
            className={toolBtn}
            title="Heading 3 (### )"
          >
            <Heading3 className="w-3.5 h-3.5" />
          </button>

          <span className="w-[1px] h-5 bg-white/10 mx-1" />

          <button
            type="button"
            onClick={() => wrapSelection("**", "**", "bold text")}
            className={toolBtn}
            title="Bold (**text**)"
          >
            <Bold className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => wrapSelection("*", "*", "italic text")}
            className={toolBtn}
            title="Italic (*text*)"
          >
            <Italic className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => wrapSelection("~~", "~~", "strikethrough")}
            className={toolBtn}
            title="Strikethrough (~~text~~)"
          >
            <Strikethrough className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => wrapSelection("`", "`", "code")}
            className={toolBtn}
            title="Inline Code (`code`)"
          >
            <Code className="w-3.5 h-3.5" />
          </button>

          <span className="w-[1px] h-5 bg-white/10 mx-1" />

          <button
            type="button"
            onClick={() => insertLinePrefix("- ", "List item")}
            className={toolBtn}
            title="Bullet List"
          >
            <List className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => insertLinePrefix("1. ", "List item")}
            className={toolBtn}
            title="Numbered List"
          >
            <ListOrdered className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => insertLinePrefix("- [ ] ", "Task item")}
            className={toolBtn}
            title="Checklist"
          >
            <CheckSquare className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => insertLinePrefix("> ", "Quote")}
            className={toolBtn}
            title="Blockquote"
          >
            <Quote className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => insertBlock("```\ncode snippet here\n```")}
            className="px-2 py-1 rounded-lg text-[11px] font-mono text-white/75 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            title="Code Block"
          >
            {"</>"}
          </button>
          <button
            type="button"
            onClick={() => insertBlock("---")}
            className={toolBtn}
            title="Horizontal Rule (---)"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>

          <span className="w-[1px] h-5 bg-white/10 mx-1" />

          {/* Insert Link */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === "link" ? null : "link"))}
              className={toolBtn}
              title="Insert Link ([text](url))"
            >
              <Link2 className="w-3.5 h-3.5" />
            </button>
            {openMenu === "link" && (
              <form
                onSubmit={handleInsertLink}
                className="absolute left-0 top-full mt-1.5 p-3 rounded-xl bg-[#0F1020] border border-white/15 shadow-2xl w-64 space-y-2 z-40"
              >
                <p className="text-[10px] font-bold uppercase tracking-wider text-white/50">
                  Insert Markdown Link
                </p>
                <input
                  type="text"
                  value={linkLabel}
                  onChange={(e) => setLinkLabel(e.target.value)}
                  placeholder="Link text (optional)"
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
                  <button
                    type="button"
                    onClick={() => setOpenMenu(null)}
                    className="px-2.5 py-1 text-[11px] text-white/60 hover:text-white cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-3 py-1 rounded-lg bg-[#4b3eff] text-[11px] font-bold text-white hover:bg-[#5f53ff] cursor-pointer"
                  >
                    Insert
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Insert Image */}
          {onUploadImage && (
            <>
              <input
                ref={imageInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  const files = Array.from(e.target.files || []);
                  void handleUploadImages(files);
                }}
              />
              <button
                type="button"
                disabled={uploadingImage}
                onMouseDown={() => saveSelection()}
                onClick={() => imageInputRef.current?.click()}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-white/90 hover:text-white bg-[#4b3eff]/20 hover:bg-[#4b3eff]/35 border border-[#4b3eff]/40 transition-colors cursor-pointer disabled:opacity-60"
                title="Upload & insert Markdown image at cursor"
              >
                {uploadingImage ? (
                  <Loader2 className="w-3.5 h-3.5 text-[#7b70ff] animate-spin" />
                ) : (
                  <ImagePlus className="w-3.5 h-3.5 text-[#7b70ff]" />
                )}
                <span>{uploadingImage ? "Uploading..." : "Image"}</span>
              </button>
            </>
          )}

          {/* Insert GFM Table */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === "table" ? null : "table"))}
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold text-white/85 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              title="Insert Markdown Table"
            >
              <Table2 className="w-3.5 h-3.5 text-[#7b70ff]" />
              <span>Table</span>
            </button>
            {openMenu === "table" && (
              <div className="absolute left-0 top-full mt-1.5 p-3 rounded-xl bg-[#0F1020] border border-white/15 shadow-2xl w-56 space-y-2.5 z-40">
                <p className="text-[10px] font-bold uppercase tracking-wider text-white/50">
                  Insert Markdown Table
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-[11px] text-white/70 flex flex-col gap-1">
                    Rows
                    <input
                      type="number"
                      min={2}
                      max={10}
                      value={tableRows}
                      onChange={(e) => setTableRows(Number(e.target.value) || 3)}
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
                      onChange={(e) => setTableCols(Number(e.target.value) || 3)}
                      className="bg-white/5 border border-white/15 rounded-lg px-2 py-1 text-xs text-white focus:outline-none focus:border-[#4b3eff]"
                    />
                  </label>
                </div>
                <button
                  type="button"
                  onClick={() => handleInsertTable(tableRows, tableCols)}
                  className="w-full py-1.5 rounded-lg bg-[#4b3eff] hover:bg-[#5f53ff] text-xs font-bold text-white cursor-pointer"
                >
                  Insert {tableRows} × {tableCols} Table
                </button>
              </div>
            )}
          </div>

          {/* Right side: Write / Split / Preview + Fullscreen */}
          <div className="flex items-center gap-1 ml-auto">
            <div className="inline-flex items-center p-0.5 rounded-lg bg-white/[0.05] border border-white/10">
              <button
                type="button"
                onClick={() => {
                  clearSelectedImage();
                  setMode("write");
                }}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider cursor-pointer ${
                  mode === "write"
                    ? "bg-[#4b3eff] text-white"
                    : "text-white/60 hover:text-white"
                }`}
                title="Write Markdown"
              >
                <PenLine className="w-3 h-3" />
                <span className="hidden sm:inline">Write</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  clearSelectedImage();
                  setMode("split");
                }}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider cursor-pointer ${
                  mode === "split"
                    ? "bg-[#4b3eff] text-white"
                    : "text-white/60 hover:text-white"
                }`}
                title="Split View (Write + Live Preview)"
              >
                <Columns2 className="w-3 h-3" />
                <span className="hidden sm:inline">Split</span>
              </button>
              <button
                type="button"
                onClick={() => setMode("preview")}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider cursor-pointer ${
                  mode === "preview"
                    ? "bg-[#4b3eff] text-white"
                    : "text-white/60 hover:text-white"
                }`}
                title="Live Preview"
              >
                <Eye className="w-3 h-3" />
                <span className="hidden sm:inline">Preview</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className={toolBtn}
              title={expanded ? "Exit Fullscreen" : "Expand Editor"}
            >
              {expanded ? (
                <Minimize2 className="w-3.5 h-3.5 text-[#7b70ff]" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>

        {uploadError && (
          <p className="text-[11px] text-red-400 px-1 pt-0.5">{uploadError}</p>
        )}
      </div>

      {/* Editor Body */}
      <div
        className={`grid ${
          mode === "split" ? "grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-white/10" : "grid-cols-1"
        } ${expanded ? "flex-1 min-h-0" : "min-h-[460px] sm:min-h-[540px] md:min-h-[600px] max-h-[82vh]"}`}
        onClick={() => openMenu && setOpenMenu(null)}
      >
        {/* Markdown Source Pane */}
        {(mode === "write" || mode === "split") && (
          <div
            className={`relative flex flex-col min-h-0 ${
              isDraggingFile ? "ring-2 ring-inset ring-[#4b3eff] bg-[#4b3eff]/10" : ""
            }`}
            onDragOver={(e) => {
              if (onUploadImage && Array.from(e.dataTransfer.types || []).includes("Files")) {
                e.preventDefault();
                setIsDraggingFile(true);
              }
            }}
            onDragLeave={() => setIsDraggingFile(false)}
            onDrop={handleDrop}
          >
            {isDraggingFile && (
              <div className="pointer-events-none absolute inset-3 rounded-xl border-2 border-dashed border-[#7b70ff] bg-[#0B0C18]/80 flex items-center justify-center z-30">
                <span className="text-xs sm:text-sm font-bold text-white">
                  Drop image to insert Markdown at cursor
                </span>
              </div>
            )}
            <textarea
              ref={textareaRef}
              value={value}
              onChange={(e) => {
                onChange(e.target.value);
                saveSelection();
              }}
              onSelect={saveSelection}
              onBlur={saveSelection}
              onKeyUp={saveSelection}
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
              spellCheck
              placeholder={
                placeholder ||
                `# Title\n\nWrite your article in **Markdown**...\n\n![image](url)\n\n| Header 1 | Header 2 |\n| --- | --- |\n| Cell | Cell |\n\nContinue writing below the table.`
              }
              className="w-full flex-1 min-h-[380px] bg-transparent px-4 sm:px-6 py-5 font-mono text-[13px] sm:text-sm text-white/90 placeholder:text-white/25 focus:outline-none leading-relaxed resize-none overflow-y-auto"
            />
          </div>
        )}

        {/* Live Rendered Preview Pane (with inline drag-to-resize & crop on images) */}
        {(mode === "preview" || mode === "split") && (
          <div ref={previewWrapRef} className="relative flex flex-col min-h-0 bg-[#080915]/70">
            <div className="px-4 py-1.5 border-b border-white/[0.06] flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-white/40 shrink-0">
              <span>Live Preview</span>
              <span>Click any image to resize or crop</span>
            </div>

            <div
              ref={previewScrollRef}
              onClick={handlePreviewClick}
              className="flex-1 min-h-[380px] overflow-y-auto px-4 sm:px-6 py-5 text-[#CBD2E6] text-sm sm:text-base leading-relaxed font-light"
            >
              {value.trim().length === 0 ? (
                <p className="text-white/25 italic text-sm">
                  Live preview will appear here as you write Markdown...
                </p>
              ) : (
                <div
                  className="rich-blog-content preview-editable-images"
                  dangerouslySetInnerHTML={{ __html: renderedPreviewHtml }}
                />
              )}
            </div>

            {/* In-Place Image Resize & Crop Overlay */}
            {imgOverlay && selectedImgMeta && (
              <div
                style={{
                  top: `${imgOverlay.top}px`,
                  left: `${imgOverlay.left}px`,
                  width: `${imgOverlay.width}px`,
                  height: `${imgOverlay.height}px`,
                }}
                className="pointer-events-none absolute z-30"
              >
                <div
                  onMouseDown={(e) => e.preventDefault()}
                  className="pointer-events-auto absolute -top-11 left-1/2 -translate-x-1/2 flex items-center gap-1 px-2 py-1 rounded-full bg-[#0D0E1D]/95 border border-[#4b3eff]/60 shadow-[0_10px_28px_rgba(0,0,0,0.75)] whitespace-nowrap"
                >
                  {imageMode === "crop" ? (
                    <>
                      <button
                        type="button"
                        disabled={applyingCrop}
                        onClick={() => void handleApplyInlineCrop()}
                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#4b3eff] hover:bg-[#5f53ff] disabled:opacity-60 text-[11px] font-bold text-white cursor-pointer"
                      >
                        <Check className="w-3 h-3" />
                        {applyingCrop ? "Applying..." : "Apply Crop"}
                      </button>
                      <button
                        type="button"
                        disabled={applyingCrop}
                        onClick={() => setCropBox(FULL_CROP_BOX)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/5 hover:bg-white/15 text-[11px] text-white/80 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Reset
                      </button>
                      <button
                        type="button"
                        disabled={applyingCrop}
                        onClick={() => {
                          setImageMode("resize");
                          setCropBox(FULL_CROP_BOX);
                        }}
                        className="p-1 rounded-full bg-white/5 hover:bg-white/15 text-white/75 cursor-pointer"
                        title="Cancel crop"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </>
                  ) : (
                    <>
                      {onUploadImage && (
                        <button
                          type="button"
                          onClick={() => {
                            setCropBox(FULL_CROP_BOX);
                            setImageMode("crop");
                            syncImageOverlay();
                          }}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#4b3eff]/25 hover:bg-[#4b3eff]/45 text-[11px] font-semibold text-white cursor-pointer"
                        >
                          <Crop className="w-3 h-3 text-[#7b70ff]" />
                          Crop
                        </button>
                      )}
                      <span className="w-px h-3.5 bg-white/15 mx-0.5" />
                      {(["25%", "50%", "75%", "100%"] as const).map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => applyImageUpdateToMarkdown({ width: sz })}
                          className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold cursor-pointer ${
                            selectedImgMeta.width === sz
                              ? "bg-[#4b3eff] text-white"
                              : "text-white/75 hover:bg-white/10"
                          }`}
                        >
                          {sz}
                        </button>
                      ))}
                      <span className="w-px h-3.5 bg-white/15 mx-0.5" />
                      {(["left", "center", "right"] as const).map((al) => (
                        <button
                          key={al}
                          type="button"
                          onClick={() => applyImageUpdateToMarkdown({ align: al })}
                          className={`p-1 rounded-full cursor-pointer ${
                            selectedImgMeta.align === al
                              ? "bg-[#4b3eff] text-white"
                              : "text-white/75 hover:bg-white/10"
                          }`}
                          title={`Align ${al}`}
                        >
                          {al === "left" ? (
                            <AlignLeft className="w-3 h-3" />
                          ) : al === "center" ? (
                            <AlignCenter className="w-3 h-3" />
                          ) : (
                            <AlignRight className="w-3 h-3" />
                          )}
                        </button>
                      ))}
                      <span className="w-px h-3.5 bg-white/15 mx-0.5" />
                      <button
                        type="button"
                        onClick={handleDeleteSelectedImage}
                        className="p-1 rounded-full hover:bg-red-500/25 text-red-300 cursor-pointer"
                        title="Remove image"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </>
                  )}
                </div>

                {imageMode === "resize" ? (
                  <div className="w-full h-full border-2 border-[#7b70ff] rounded-xl relative">
                    {(
                      [
                        { h: "nw", cls: "-top-2 -left-2 cursor-nwse-resize" },
                        { h: "ne", cls: "-top-2 -right-2 cursor-nesw-resize" },
                        { h: "sw", cls: "-bottom-2 -left-2 cursor-nesw-resize" },
                        { h: "se", cls: "-bottom-2 -right-2 cursor-nwse-resize" },
                      ] as const
                    ).map((item) => (
                      <div
                        key={item.h}
                        onPointerDown={(e) => startResizeDrag(item.h, e)}
                        className={`pointer-events-auto absolute w-3.5 h-3.5 rounded-sm bg-white border-2 border-[#4b3eff] shadow touch-none ${item.cls}`}
                      />
                    ))}
                    <div
                      onPointerDown={(e) => startResizeDrag("w", e)}
                      className="pointer-events-auto absolute top-1/2 -left-1.5 -translate-y-1/2 w-2.5 h-8 rounded-full bg-white border-2 border-[#4b3eff] shadow cursor-ew-resize touch-none"
                    />
                    <div
                      onPointerDown={(e) => startResizeDrag("e", e)}
                      className="pointer-events-auto absolute top-1/2 -right-1.5 -translate-y-1/2 w-2.5 h-8 rounded-full bg-white border-2 border-[#4b3eff] shadow cursor-ew-resize touch-none"
                    />
                    <div
                      onPointerDown={(e) => startResizeDrag("s", e)}
                      className="pointer-events-auto absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-8 h-2.5 rounded-full bg-white border-2 border-[#4b3eff] shadow cursor-ns-resize touch-none"
                    />
                    <div
                      className={`pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-black/80 border border-white/15 text-[10px] font-mono text-white ${
                        isResizing ? "opacity-100" : "opacity-80"
                      }`}
                    >
                      {Math.round(imgOverlay.width)} × {Math.round(imgOverlay.height)} px
                    </div>
                  </div>
                ) : (
                  <div className="w-full h-full relative overflow-hidden rounded-xl">
                    <div
                      onPointerDown={(e) => startCropDrag("move", e)}
                      style={{
                        left: `${cropBox.x * 100}%`,
                        top: `${cropBox.y * 100}%`,
                        width: `${cropBox.w * 100}%`,
                        height: `${cropBox.h * 100}%`,
                        boxShadow: "0 0 0 9999px rgba(0, 0, 0, 0.65)",
                      }}
                      className="pointer-events-auto absolute border-2 border-[#7b70ff] cursor-move touch-none"
                    >
                      <div className="pointer-events-none absolute inset-0">
                        <div className="absolute left-1/3 top-0 bottom-0 w-px bg-white/35" />
                        <div className="absolute left-2/3 top-0 bottom-0 w-px bg-white/35" />
                        <div className="absolute top-1/3 left-0 right-0 h-px bg-white/35" />
                        <div className="absolute top-2/3 left-0 right-0 h-px bg-white/35" />
                      </div>
                      {(
                        [
                          { h: "nw", cls: "-top-1.5 -left-1.5 cursor-nwse-resize" },
                          { h: "ne", cls: "-top-1.5 -right-1.5 cursor-nesw-resize" },
                          { h: "sw", cls: "-bottom-1.5 -left-1.5 cursor-nesw-resize" },
                          { h: "se", cls: "-bottom-1.5 -right-1.5 cursor-nwse-resize" },
                        ] as const
                      ).map((item) => (
                        <div
                          key={item.h}
                          onPointerDown={(e) => startCropDrag(item.h, e)}
                          className={`pointer-events-auto absolute w-3.5 h-3.5 rounded-sm bg-white border-2 border-[#4b3eff] shadow touch-none ${item.cls}`}
                        />
                      ))}
                      <div
                        onPointerDown={(e) => startCropDrag("n", e)}
                        className="pointer-events-auto absolute -top-1.5 left-1/2 -translate-x-1/2 w-7 h-2 rounded-full bg-white border border-[#4b3eff] cursor-ns-resize touch-none"
                      />
                      <div
                        onPointerDown={(e) => startCropDrag("s", e)}
                        className="pointer-events-auto absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-7 h-2 rounded-full bg-white border border-[#4b3eff] cursor-ns-resize touch-none"
                      />
                      <div
                        onPointerDown={(e) => startCropDrag("w", e)}
                        className="pointer-events-auto absolute top-1/2 -left-1.5 -translate-y-1/2 w-2 h-7 rounded-full bg-white border border-[#4b3eff] cursor-ew-resize touch-none"
                      />
                      <div
                        onPointerDown={(e) => startCropDrag("e", e)}
                        className="pointer-events-auto absolute top-1/2 -right-1.5 -translate-y-1/2 w-2 h-7 rounded-full bg-white border border-[#4b3eff] cursor-ew-resize touch-none"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer Bar */}
      <div className="px-4 py-1.5 border-t border-white/[0.06] bg-[#0B0C18]/60 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-white/40">
        <span>
          Markdown Editor (GFM) · Supports # headings, **bold**, ![image](url), | tables |, `code`, &amp; Ctrl/Cmd+B/I/K
        </span>
        <span>
          {wordCount} {wordCount === 1 ? "word" : "words"}
        </span>
      </div>
    </div>
  );

  return expanded && typeof document !== "undefined"
    ? createPortal(editorShell, document.body)
    : editorShell;
});
