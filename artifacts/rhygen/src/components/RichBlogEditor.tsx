import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Check,
  Code,
  Crop,
  Highlighter,
  ImagePlus,
  IndentDecrease,
  IndentIncrease,
  Italic,
  Link2,
  List,
  ListOrdered,
  Loader2,
  Maximize2,
  Minimize2,
  Minus,
  Palette,
  Quote,
  Redo2,
  RemoveFormatting,
  RotateCcw,
  Shapes,
  Strikethrough,
  Subscript,
  Superscript,
  Table2,
  Underline,
  Undo2,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { buildInlineImageHtml, stripHtmlToText } from "../lib/richContent";
import { resolveMediaUrl, type BlogAttachment } from "../lib/blogApi";

export interface RichBlogEditorHandle {
  insertImages: (images: BlogAttachment[]) => void;
  focus: () => void;
}

interface RichBlogEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  onUploadImage?: (file: File) => Promise<BlogAttachment>;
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

function hasVisualContent(html: string): boolean {
  return (
    stripHtmlToText(html).length > 0 ||
    html.includes("<table") ||
    html.includes("<svg") ||
    html.includes("<img") ||
    html.includes("data-shape")
  );
}

interface OverlayRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface CropBox {
  x: number; // normalized 0..1
  y: number;
  w: number;
  h: number;
}

type HandleMode = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w" | "move";

const FULL_CROP_BOX: CropBox = { x: 0, y: 0, w: 1, h: 1 };

function clampNum(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export const RichBlogEditor = forwardRef<RichBlogEditorHandle, RichBlogEditorProps>(
  function RichBlogEditor({ value, onChange, placeholder, onUploadImage }, ref) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const inlineImageInputRef = useRef<HTMLInputElement | null>(null);
  const selectedImgRef = useRef<HTMLImageElement | null>(null);
  const lastHtmlRef = useRef<string>("");
  const savedRangeRef = useRef<Range | null>(null);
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
  const [selectedImageState, setSelectedImageState] = useState<{
    width: string;
    align: "left" | "center" | "right";
  } | null>(null);
  const [imgOverlay, setImgOverlay] = useState<OverlayRect | null>(null);
  const [imageMode, setImageMode] = useState<"resize" | "crop">("resize");
  const [cropBox, setCropBox] = useState<CropBox>(FULL_CROP_BOX);
  const [applyingCrop, setApplyingCrop] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDraggingImage, setIsDraggingImage] = useState(false);
  const [isEmpty, setIsEmpty] = useState(() => !hasVisualContent(value));

  const syncImageOverlay = useCallback(() => {
    const img = selectedImgRef.current;
    const wrap = canvasWrapRef.current;
    const ed = editorRef.current;
    if (!img || !wrap || !ed || !img.isConnected) {
      setImgOverlay(null);
      return;
    }
    const imgRect = img.getBoundingClientRect();
    const wrapRect = wrap.getBoundingClientRect();
    const edRect = ed.getBoundingClientRect();
    // Hide overlay when image is scrolled completely outside the visible editor area
    if (
      imgRect.width === 0 ||
      imgRect.height === 0 ||
      imgRect.bottom < edRect.top ||
      imgRect.top > edRect.bottom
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

  // Keep overlay handles glued to the selected image on scroll & resize
  useEffect(() => {
    const ed = editorRef.current;
    const onUpdate = () => syncImageOverlay();
    ed?.addEventListener("scroll", onUpdate, { passive: true });
    window.addEventListener("resize", onUpdate);
    return () => {
      ed?.removeEventListener("scroll", onUpdate);
      window.removeEventListener("resize", onUpdate);
    };
  }, [syncImageOverlay, expanded]);

  // Preserve innerHTML when toggling fullscreen portal mount
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    if (el.innerHTML !== lastHtmlRef.current) {
      el.innerHTML = lastHtmlRef.current || value;
      setIsEmpty(!hasVisualContent(el.innerHTML));
    }
    syncImageOverlay();
  }, [expanded, value, syncImageOverlay]);

  const clearSelectedImage = () => {
    if (selectedImgRef.current) {
      selectedImgRef.current.removeAttribute("data-img-selected");
      selectedImgRef.current = null;
    }
    setSelectedImageState(null);
    setImgOverlay(null);
    setImageMode("resize");
    setCropBox(FULL_CROP_BOX);
  };

  // Sync external clears (e.g., after publishing a post)
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    if (value !== lastHtmlRef.current) {
      clearSelectedImage();
      el.innerHTML = value;
      lastHtmlRef.current = value;
      setIsEmpty(!hasVisualContent(value));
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
    const clone = el.cloneNode(true) as HTMLDivElement;
    clone.querySelectorAll("[data-img-selected]").forEach((node) => {
      node.removeAttribute("data-img-selected");
    });
    const html = clone.innerHTML;
    lastHtmlRef.current = html;
    setIsEmpty(!hasVisualContent(html));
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

  const insertInlineImages = (images: BlogAttachment[]) => {
    const el = editorRef.current;
    if (!el || images.length === 0) return;
    clearSelectedImage();
    const snippet = images.map((img) => buildInlineImageHtml(img)).join("");

    // Use saved range if it's still inside the editor; otherwise append at the end
    const saved = savedRangeRef.current;
    const canRestore = Boolean(saved && el.contains(saved.commonAncestorContainer));

    if (canRestore && saved) {
      el.focus();
      const sel = window.getSelection();
      if (sel) {
        sel.removeAllRanges();
        sel.addRange(saved);
      }
      const inserted = document.execCommand("insertHTML", false, snippet);
      if (!inserted) {
        el.insertAdjacentHTML("beforeend", snippet);
      }
    } else {
      el.insertAdjacentHTML("beforeend", snippet);
      el.focus();
      const lastChild = el.lastElementChild;
      if (lastChild) {
        const range = document.createRange();
        range.setStart(lastChild, 0);
        range.collapse(true);
        const sel = window.getSelection();
        if (sel) {
          sel.removeAllRanges();
          sel.addRange(range);
        }
      }
    }

    saveSelection();
    emitChange();
  };

  useImperativeHandle(ref, () => ({
    insertImages: (images: BlogAttachment[]) => insertInlineImages(images),
    focus: () => editorRef.current?.focus(),
  }));

  const handleUploadAndInsertFiles = async (files: File[]) => {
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
      if (inlineImageInputRef.current) inlineImageInputRef.current.value = "";
    }
  };

  const selectImageElement = (img: HTMLImageElement) => {
    if (selectedImgRef.current && selectedImgRef.current !== img) {
      selectedImgRef.current.removeAttribute("data-img-selected");
    }
    selectedImgRef.current = img;
    img.setAttribute("data-img-selected", "true");
    const figure = img.closest("figure[data-inline-image]") as HTMLElement | null;
    const currentAlign = (figure?.getAttribute("data-align") || "center") as
      | "left"
      | "center"
      | "right";
    const maxWidth = figure?.style.maxWidth || "100%";
    const widthPreset = maxWidth.includes("50%")
      ? "50%"
      : maxWidth.includes("75%")
        ? "75%"
        : "100%";
    setSelectedImageState({ width: widthPreset, align: currentAlign });
    setImageMode("resize");
    setCropBox(FULL_CROP_BOX);
    requestAnimationFrame(() => syncImageOverlay());
  };

  const startResizeDrag = (handle: HandleMode, e: React.PointerEvent) => {
    const img = selectedImgRef.current;
    const ed = editorRef.current;
    if (!img || !ed) return;
    e.preventDefault();
    e.stopPropagation();
    const imgRect = img.getBoundingClientRect();
    const edStyle = window.getComputedStyle(ed);
    const padX =
      (parseFloat(edStyle.paddingLeft) || 0) + (parseFloat(edStyle.paddingRight) || 0);
    const maxWidth = Math.max(120, ed.clientWidth - padX);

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

      const nextW = Math.round(clampNum(drag.startWidth + deltaW, 60, drag.maxWidth));
      const figure = currentImg.closest("figure[data-inline-image]") as HTMLElement | null;
      if (figure) {
        figure.style.maxWidth = "100%";
        figure.style.width = "100%";
      }
      currentImg.style.width = `${nextW}px`;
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
      syncImageOverlay();
      emitChange();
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

      setCropBox({
        x: left,
        y: top,
        w: right - left,
        h: bottom - top,
      });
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

  const handleToggleInlineCrop = () => {
    if (!selectedImgRef.current) return;
    if (imageMode === "crop") {
      setImageMode("resize");
      setCropBox(FULL_CROP_BOX);
    } else {
      setUploadError(null);
      setCropBox(FULL_CROP_BOX);
      setImageMode("crop");
      syncImageOverlay();
    }
  };

  const handleApplyInlineCrop = async () => {
    const img = selectedImgRef.current;
    if (!img || !onUploadImage) return;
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
      const targetDisplayWidth = Math.max(60, Math.round(displayRect.width * cropBox.w));

      const rawSrc = resolveMediaUrl(img.getAttribute("src") || "");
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

      const altName = img.getAttribute("alt")?.trim() || "article-image.jpg";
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

      img.setAttribute("src", resolveMediaUrl(uploaded.url));
      img.setAttribute("alt", uploaded.name);
      img.setAttribute("data-attachment-id", uploaded.id);
      img.style.width = `${targetDisplayWidth}px`;
      img.style.height = "auto";
      img.style.maxWidth = "100%";
      img.style.maxHeight = "none";
      const figure = img.closest("figure[data-inline-image]") as HTMLElement | null;
      if (figure) {
        figure.setAttribute("data-attachment-id", uploaded.id);
        figure.style.maxWidth = "100%";
        figure.style.width = "100%";
      }

      setImageMode("resize");
      setCropBox(FULL_CROP_BOX);
      requestAnimationFrame(() => syncImageOverlay());
      emitChange();
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Could not crop this image.",
      );
    } finally {
      setApplyingCrop(false);
    }
  };

  const handleEditorClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (openMenu) setOpenMenu(null);
    const target = e.target as HTMLElement | null;
    if (target && target.tagName === "IMG") {
      selectImageElement(target as HTMLImageElement);
      return;
    }
    if (selectedImgRef.current) {
      clearSelectedImage();
    }
  };

  const updateSelectedImageStyle = (opts: {
    width?: "25%" | "50%" | "75%" | "100%";
    align?: "left" | "center" | "right";
  }) => {
    const img = selectedImgRef.current;
    if (!img) return;
    let figure = img.closest("figure[data-inline-image]") as HTMLElement | null;
    if (!figure) {
      figure = document.createElement("figure");
      figure.setAttribute("data-inline-image", "true");
      figure.setAttribute("data-align", "center");
      figure.style.margin = "18px auto";
      figure.style.width = "100%";
      figure.style.maxWidth = "100%";
      figure.style.textAlign = "center";
      img.parentNode?.insertBefore(figure, img);
      figure.appendChild(img);
    }

    const nextWidth = opts.width || selectedImageState?.width || "100%";
    const nextAlign = opts.align || selectedImageState?.align || "center";

    if (opts.width) {
      // Clear fixed px width so percentage presets take full effect
      img.style.width = opts.width === "100%" ? "100%" : "100%";
      img.style.height = "auto";
      img.style.maxHeight = "none";
      img.style.maxWidth = "100%";
      figure.style.maxWidth = opts.width === "100%" ? "100%" : opts.width;
      figure.style.width = "100%";
    }

    figure.setAttribute("data-align", nextAlign);
    if (nextAlign === "left") {
      figure.style.margin = "18px auto 18px 0";
      figure.style.textAlign = "left";
    } else if (nextAlign === "right") {
      figure.style.margin = "18px 0 18px auto";
      figure.style.textAlign = "right";
    } else {
      figure.style.margin = "18px auto";
      figure.style.textAlign = "center";
    }

    setSelectedImageState({ width: nextWidth, align: nextAlign });
    requestAnimationFrame(() => syncImageOverlay());
    emitChange();
  };

  const handleDeleteSelectedImage = () => {
    const img = selectedImgRef.current;
    if (!img) return;
    const figure = img.closest("figure[data-inline-image]");
    if (figure) {
      figure.remove();
    } else {
      img.remove();
    }
    selectedImgRef.current = null;
    setSelectedImageState(null);
    setImgOverlay(null);
    setImageMode("resize");
    setCropBox(FULL_CROP_BOX);
    emitChange();
  };

  const handleEditorPaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    if (!onUploadImage) return;
    const items = Array.from(e.clipboardData?.files || []);
    const imageFiles = items.filter((f) => f.type.startsWith("image/"));
    if (imageFiles.length === 0) return;
    e.preventDefault();
    saveSelection();
    void handleUploadAndInsertFiles(imageFiles);
  };

  const handleEditorDrop = (e: React.DragEvent<HTMLDivElement>) => {
    setIsDraggingImage(false);
    if (!onUploadImage) return;
    const files = Array.from(e.dataTransfer?.files || []);
    const imageFiles = files.filter((f) => f.type.startsWith("image/"));
    if (imageFiles.length === 0) return;
    e.preventDefault();

    // Place caret at the exact drop point if the browser supports it
    const doc = document as Document & {
      caretRangeFromPoint?: (x: number, y: number) => Range | null;
      caretPositionFromPoint?: (
        x: number,
        y: number,
      ) => { offsetNode: Node; offset: number } | null;
    };
    if (typeof doc.caretRangeFromPoint === "function") {
      const range = doc.caretRangeFromPoint(e.clientX, e.clientY);
      if (range && editorRef.current?.contains(range.commonAncestorContainer)) {
        savedRangeRef.current = range.cloneRange();
      }
    } else if (typeof doc.caretPositionFromPoint === "function") {
      const pos = doc.caretPositionFromPoint(e.clientX, e.clientY);
      if (pos && editorRef.current?.contains(pos.offsetNode)) {
        const range = document.createRange();
        range.setStart(pos.offsetNode, pos.offset);
        range.collapse(true);
        savedRangeRef.current = range;
      }
    }

    void handleUploadAndInsertFiles(imageFiles);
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

  const editorShell = (
    <div
      className={
        expanded
          ? "fixed inset-2 sm:inset-4 z-[300] flex flex-col rounded-2xl border border-[#4b3eff]/60 bg-[#090A14] shadow-[0_30px_90px_rgba(0,0,0,0.85)] overflow-hidden"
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

          {/* Insert Inline Image */}
          {onUploadImage && (
            <>
              <input
                ref={inlineImageInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  const files = Array.from(e.target.files || []);
                  void handleUploadAndInsertFiles(files);
                }}
              />
              <button
                type="button"
                disabled={uploadingImage}
                onMouseDown={(e) => {
                  e.preventDefault();
                  saveSelection();
                }}
                onClick={() => inlineImageInputRef.current?.click()}
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold text-white/85 hover:text-white bg-[#4b3eff]/15 hover:bg-[#4b3eff]/30 border border-[#4b3eff]/35 transition-colors cursor-pointer disabled:opacity-60"
                title="Insert image at cursor position"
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

          {/* Contextual Table & Image Controls + Expand */}
          <div className="flex flex-wrap items-center gap-1 ml-auto">
            {selectedImageState && (
              <div className="flex items-center gap-1 pl-2 border-l border-white/10">
                {onUploadImage && (
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={handleToggleInlineCrop}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[10px] font-semibold border cursor-pointer ${
                      imageMode === "crop"
                        ? "bg-[#4b3eff] border-[#4b3eff] text-white"
                        : "bg-[#4b3eff]/20 hover:bg-[#4b3eff]/40 border-[#4b3eff]/40 text-white"
                    }`}
                    title="Crop image directly inside the editor"
                  >
                    <Crop className="w-3 h-3" />
                    {imageMode === "crop" ? "Cropping" : "Crop"}
                  </button>
                )}
                {(["25%", "50%", "75%", "100%"] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => updateSelectedImageStyle({ width: sz })}
                    className={`px-1.5 py-1 rounded text-[10px] font-semibold cursor-pointer ${
                      selectedImageState.width === sz
                        ? "bg-[#4b3eff] text-white"
                        : "bg-white/5 hover:bg-white/15 text-white/80"
                    }`}
                    title={`Set image width to ${sz}`}
                  >
                    {sz}
                  </button>
                ))}
                {(["left", "center", "right"] as const).map((al) => (
                  <button
                    key={al}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => updateSelectedImageStyle({ align: al })}
                    className={`p-1 rounded cursor-pointer ${
                      selectedImageState.align === al
                        ? "bg-[#4b3eff] text-white"
                        : "bg-white/5 hover:bg-white/15 text-white/80"
                    }`}
                    title={`Align image ${al}`}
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
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={handleDeleteSelectedImage}
                  className="p-1 rounded bg-red-500/15 hover:bg-red-500/30 text-red-300 cursor-pointer"
                  title="Remove image from article"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            )}

            {insideTable && (
              <div className="flex items-center gap-1 pl-2 border-l border-white/10">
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
              className={toolBtn}
              title={expanded ? "Exit Fullscreen" : "Expand Writing Pad"}
            >
              {expanded ? <Minimize2 className="w-3.5 h-3.5 text-[#4b3eff]" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
        {uploadError && (
          <p className="text-[11px] text-red-400 px-1 pt-0.5">{uploadError}</p>
        )}
      </div>

      {/* Writing Canvas */}
      <div
        ref={canvasWrapRef}
        className={`relative ${expanded ? "flex-1 flex flex-col min-h-0" : ""} ${
          isDraggingImage ? "ring-2 ring-inset ring-[#4b3eff] bg-[#4b3eff]/10" : ""
        }`}
        onClick={() => openMenu && setOpenMenu(null)}
        onDragOver={(e) => {
          if (onUploadImage && Array.from(e.dataTransfer.types || []).includes("Files")) {
            e.preventDefault();
            setIsDraggingImage(true);
          }
        }}
        onDragLeave={() => setIsDraggingImage(false)}
        onDrop={handleEditorDrop}
      >
        {isEmpty && (
          <div className="pointer-events-none absolute top-5 left-5 right-5 text-sm sm:text-base text-white/30 leading-relaxed">
            {placeholder || "Start writing your article... Use the toolbar above for headings, fonts, custom sizes, bold, underline, images, tables, shapes, links, and more."}
          </div>
        )}
        {isDraggingImage && (
          <div className="pointer-events-none absolute inset-3 rounded-xl border-2 border-dashed border-[#7b70ff] bg-[#0B0C18]/75 flex items-center justify-center z-30">
            <span className="text-xs sm:text-sm font-bold text-white">
              Drop image here to insert inline
            </span>
          </div>
        )}
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          onInput={() => {
            emitChange();
            syncImageOverlay();
          }}
          onClick={handleEditorClick}
          onPaste={handleEditorPaste}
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

        {/* In-Place Image Resize & Crop Overlay (stays right on the editor page) */}
        {imgOverlay && selectedImageState && (
          <div
            style={{
              top: `${imgOverlay.top}px`,
              left: `${imgOverlay.left}px`,
              width: `${imgOverlay.width}px`,
              height: `${imgOverlay.height}px`,
            }}
            className="pointer-events-none absolute z-30"
          >
            {/* Floating Mini Action Pill */}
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
                    title="Reset crop box"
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
                      onClick={handleToggleInlineCrop}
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
                      onClick={() => updateSelectedImageStyle({ width: sz })}
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold cursor-pointer ${
                        selectedImageState.width === sz
                          ? "bg-[#4b3eff] text-white"
                          : "text-white/75 hover:bg-white/10"
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                  <span className="w-px h-3.5 bg-white/15 mx-0.5" />
                  <button
                    type="button"
                    onClick={handleDeleteSelectedImage}
                    className="p-1 rounded-full hover:bg-red-500/25 text-red-300 cursor-pointer"
                    title="Delete image"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </>
              )}
            </div>

            {imageMode === "resize" ? (
              <div className="w-full h-full border-2 border-[#7b70ff] rounded-xl relative">
                {/* 4 Corner Drag Handles to resize smaller/bigger */}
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
                    title="Drag to resize image"
                    className={`pointer-events-auto absolute w-3.5 h-3.5 rounded-sm bg-white border-2 border-[#4b3eff] shadow-[0_0_8px_rgba(0,0,0,0.7)] touch-none ${item.cls}`}
                  />
                ))}

                {/* Side Drag Handles */}
                <div
                  onPointerDown={(e) => startResizeDrag("w", e)}
                  title="Drag to resize width"
                  className="pointer-events-auto absolute top-1/2 -left-1.5 -translate-y-1/2 w-2.5 h-8 rounded-full bg-white border-2 border-[#4b3eff] shadow cursor-ew-resize touch-none"
                />
                <div
                  onPointerDown={(e) => startResizeDrag("e", e)}
                  title="Drag to resize width"
                  className="pointer-events-auto absolute top-1/2 -right-1.5 -translate-y-1/2 w-2.5 h-8 rounded-full bg-white border-2 border-[#4b3eff] shadow cursor-ew-resize touch-none"
                />

                {/* Bottom Handle */}
                <div
                  onPointerDown={(e) => startResizeDrag("s", e)}
                  title="Drag to resize image"
                  className="pointer-events-auto absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-8 h-2.5 rounded-full bg-white border-2 border-[#4b3eff] shadow cursor-ns-resize touch-none"
                />

                {/* Live Pixel Size Pill */}
                <div
                  className={`pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-black/80 border border-white/15 text-[10px] font-mono text-white transition-opacity ${
                    isResizing ? "opacity-100" : "opacity-80"
                  }`}
                >
                  {Math.round(imgOverlay.width)} × {Math.round(imgOverlay.height)} px
                </div>
              </div>
            ) : (
              /* In-Place Crop Frame directly on the image inside the editor */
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
                  {/* Rule-of-thirds lines */}
                  <div className="pointer-events-none absolute inset-0">
                    <div className="absolute left-1/3 top-0 bottom-0 w-px bg-white/35" />
                    <div className="absolute left-2/3 top-0 bottom-0 w-px bg-white/35" />
                    <div className="absolute top-1/3 left-0 right-0 h-px bg-white/35" />
                    <div className="absolute top-2/3 left-0 right-0 h-px bg-white/35" />
                  </div>

                  {/* Corner Crop Handles */}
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

                  {/* Edge Crop Handles */}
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

      {/* Subtle Footer Bar */}
      <div className="px-4 py-1.5 border-t border-white/[0.06] bg-[#0B0C18]/60 flex items-center justify-between text-[10px] font-mono text-white/40">
        <span>Rich Editor · Click any placed image to drag its corners smaller/bigger or crop inline</span>
        <span>{wordCount} {wordCount === 1 ? "word" : "words"}</span>
      </div>
    </div>
  );

  return expanded && typeof document !== "undefined"
    ? createPortal(editorShell, document.body)
    : editorShell;
});
