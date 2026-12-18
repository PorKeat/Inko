"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from "react";
import {
  CaptureUpdateAction,
  Excalidraw,
  FONT_FAMILY,
  ROUNDNESS,
  convertToExcalidrawElements,
  exportToBlob,
  exportToClipboard,
  exportToSvg,
  getCommonBounds,
  getTextFromElements,
  loadFromBlob,
  newElementWith,
  reconcileElements,
  serializeAsJSON,
  viewportCoordsToSceneCoords,
} from "@excalidraw/excalidraw";
import "@excalidraw/excalidraw/index.css";
import "./editor.css";
import type {
  ExcalidrawImperativeAPI,
  ExcalidrawInitialDataState,
} from "@excalidraw/excalidraw/types";
import type { OrderedExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ChevronsDown,
  ChevronsUp,
  Circle,
  ClipboardPaste,
  Cloud,
  CloudUpload,
  Copy,
  CopyPlus,
  Diamond,
  Download,
  Eraser,
  FileJson,
  FilePlus2,
  FolderOpen,
  Frame,
  Group,
  Hand,
  Image as ImageIcon,
  ImageDown,
  Info,
  Layers,
  Link2,
  Loader2,
  Lock,
  LogOut,
  Maximize2,
  Menu,
  Minus,
  Moon,
  MousePointer2,
  PaintBucket,
  Palette,
  PanelLeft,
  PenLine,
  Play,
  Plus,
  Redo2,
  RefreshCw,
  Scissors,
  Share2,
  Slash,
  Square,
  Sun,
  Trash2,
  Type,
  Undo2,
  Ungroup,
  Unlock,
  Users,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { InkoMark, InkoLogo, InkoWordmark } from "@/components/brand/InkoLogo";
import {
  COLLAB_COLORS,
  colorFromIndex,
  isValidRoomId,
  makeRoomId,
  normalizeRoomId,
  type CollabClientPresence,
} from "@/lib/collab-shared";
import { createSampleBoard } from "@/lib/sample";
import {
  clearBoard,
  loadBoard,
  pickPersistableAppState,
  saveBoard,
  type PersistedBoard,
  type SaveStatus,
} from "@/lib/storage";
import BootScreen from "./BootScreen";

gsap.registerPlugin(useGSAP);

const LIGHT_PAPER = "#F7F9FD";
const DEFAULT_TITLE = "Untitled board";

const NEW_APP_STATE = {
  viewBackgroundColor: LIGHT_PAPER,
  showWelcomeScreen: false,
  currentItemStrokeColor: "#0B1D3F",
  currentItemBackgroundColor: "#E7F1FF",
  currentItemFillStyle: "solid",
  currentItemStrokeWidth: 2,
  currentItemFontSize: 20,
};

type Theme = "light" | "dark";
type ToolType =
  | "selection"
  | "hand"
  | "rectangle"
  | "diamond"
  | "ellipse"
  | "freedraw"
  | "arrow"
  | "line"
  | "text"
  | "eraser";
type ExportFormat = "png" | "svg" | "json";
type ToastTone = "default" | "success" | "error";
type ToastState = { id: number; message: string; tone: ToastTone };
type CloudSummary = {
  id: string;
  title: string;
  updatedAt: number;
  elementCount: number;
};
type ContextMenuState = {
  x: number;
  y: number;
  rawX: number;
  rawY: number;
  hasSelection: boolean;
  selectedCount: number;
  canGroup: boolean;
  canUngroup: boolean;
  allLocked: boolean;
  hasText: boolean;
  arrangeOpen: boolean;
};
type ContextCommand =
  | "cut"
  | "copy"
  | "paste"
  | "wrap-frame"
  | "copy-png"
  | "copy-svg"
  | "copy-text"
  | "copy-styles"
  | "paste-styles"
  | "group"
  | "ungroup"
  | "bring-front"
  | "bring-forward"
  | "send-backward"
  | "send-back"
  | "duplicate"
  | "lock"
  | "delete"
  | "select-all"
  | "fit"
  | "export";
type ReorderMode = "front" | "forward" | "backward" | "back";
type StyleClipboard = {
  strokeColor?: string;
  backgroundColor?: string;
  fillStyle?: string;
  strokeWidth?: number;
  strokeStyle?: string;
  roughness?: number;
  opacity?: number;
  roundness?: unknown;
  fontSize?: number;
  fontFamily?: number;
  textAlign?: string;
  verticalAlign?: string;
};
type StyleEdge = "sharp" | "round";
type StyleArrowType = "sharp" | "round" | "elbow";
type ArrowheadValue = string | null;
type StyleState = {
  stroke: string;
  fill: string;
  fillStyle: string;
  strokeWidth: number;
  strokeStyle: string;
  roughness: number;
  edges: StyleEdge;
  arrowType: StyleArrowType;
  startArrowhead: ArrowheadValue;
  endArrowhead: ArrowheadValue;
  fontFamily: number;
  fontSize: number;
  bg: string;
};
type StylePatch = Partial<{
  stroke: string;
  fill: string;
  fillStyle: string;
  strokeWidth: number;
  strokeStyle: string;
  roughness: number;
  edges: StyleEdge;
  arrowType: StyleArrowType;
  startArrowhead: ArrowheadValue;
  endArrowhead: ArrowheadValue;
  fontFamily: number;
  fontSize: number;
}>;
type CollabStatus = "idle" | "connecting" | "connected" | "reconnecting" | "error";
type CollabElement = Record<string, unknown> & {
  id: string;
  version: number;
  versionNonce: number;
};

const STROKE_COLORS = [
  { name: "Ink navy", value: "#0B1D3F" },
  { name: "Cobalt", value: "#1268FF" },
  { name: "Sky", value: "#0EA5E9" },
  { name: "Mint", value: "#10B981" },
  { name: "Amber", value: "#F59E0B" },
  { name: "Coral", value: "#EF4444" },
  { name: "Violet", value: "#8B5CF6" },
];

const FILL_COLORS = [
  { name: "No fill", value: "transparent" },
  { name: "Ice", value: "#E7F1FF" },
  { name: "Sky", value: "#E7FAFF" },
  { name: "Mint", value: "#E9FBF4" },
  { name: "Butter", value: "#FFF3CC" },
  { name: "Blush", value: "#FDE8FF" },
  { name: "Lilac", value: "#F1F0FF" },
];

const STROKE_WIDTHS = [
  { label: "Thin", short: "S", value: 1 },
  { label: "Medium", short: "M", value: 2 },
  { label: "Bold", short: "L", value: 4 },
];

const FONT_SIZES = [
  { label: "Small text", short: "S", value: 16 },
  { label: "Medium text", short: "M", value: 20 },
  { label: "Large text", short: "L", value: 28 },
  { label: "Extra large text", short: "XL", value: 36 },
];

const FILL_STYLE_OPTIONS = [
  { label: "Hachure fill", value: "hachure" },
  { label: "Cross-hatch fill", value: "cross-hatch" },
  { label: "Solid fill", value: "solid" },
] as const;

const STROKE_STYLE_OPTIONS = [
  { label: "Solid line", value: "solid" },
  { label: "Dashed line", value: "dashed" },
  { label: "Dotted line", value: "dotted" },
] as const;

const SLOPPINESS_OPTIONS = [
  { label: "Architect", value: 0 },
  { label: "Artist", value: 1 },
  { label: "Cartoonist", value: 2 },
] as const;

const EDGE_OPTIONS = [
  { label: "Sharp edges", value: "sharp" },
  { label: "Round edges", value: "round" },
] as const;

const ARROW_TYPE_OPTIONS = [
  { label: "Sharp arrow", value: "sharp" },
  { label: "Round arrow", value: "round" },
  { label: "Elbow arrow", value: "elbow" },
] as const;

const ARROWHEAD_OPTIONS = [
  { label: "None", value: null },
  { label: "Arrow", value: "arrow" },
  { label: "Triangle", value: "triangle" },
  { label: "Bar", value: "bar" },
  { label: "Dot", value: "dot" },
] as const;

const FONT_FAMILY_OPTIONS = [
  { label: "Hand-drawn font", value: FONT_FAMILY.Excalifont },
  { label: "Normal font", value: FONT_FAMILY.Helvetica },
  { label: "Code font", value: FONT_FAMILY.Cascadia },
] as const;

const PAPER_SWATCHES = [
  { name: "Cloud paper", value: "#F7F9FD" },
  { name: "Warm paper", value: "#FFFDF7" },
  { name: "Mist blue", value: "#EFF5FF" },
  { name: "Soft blush", value: "#FBF3FF" },
  { name: "Fresh mint", value: "#F1FAF5" },
  { name: "Pure white", value: "#FFFFFF" },
];

const UI_OPTIONS = {
  canvasActions: {
    loadScene: false,
    saveToActiveFile: false,
    export: false,
    saveAsImage: false,
    toggleTheme: null,
    changeViewBackgroundColor: false,
    clearCanvas: false,
  },
  tools: { image: true },
};

const SHAPE_TYPES = ["rectangle", "diamond", "ellipse"];

function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    target.isContentEditable ||
    target.closest(".excalidraw-wysiwyg") !== null
  );
}

/* ------------------------------------------------------------------
   Right-click context menu helpers
------------------------------------------------------------------ */

function makeElementId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `el-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 11)}`;
}

function randomSeedValue() {
  return Math.floor(Math.random() * 2147483647);
}

function isBoundTextOfSelection(
  el: OrderedExcalidrawElement,
  selectedIds: Set<string>,
) {
  return (
    el.type === "text" &&
    "containerId" in el &&
    Boolean(el.containerId) &&
    selectedIds.has(String(el.containerId))
  );
}

/** Selected elements plus any bound labels that belong to selected containers. */
function expandSelection(
  elements: readonly OrderedExcalidrawElement[],
  selectedIds: Set<string>,
) {
  const byId = new Map(elements.map((el) => [el.id, el]));
  const ids = new Set(selectedIds);
  for (const id of Array.from(ids)) {
    const el = byId.get(id);
    if (!el) continue;
    for (const bound of el.boundElements ?? []) {
      const child = byId.get(bound.id);
      if (
        child &&
        !child.isDeleted &&
        child.type === "text" &&
        "containerId" in child &&
        child.containerId === el.id
      ) {
        ids.add(child.id);
      }
    }
  }
  return elements.filter((el) => !el.isDeleted && ids.has(el.id));
}

/** A copy of the fragment with fresh ids, seeds and remapped internal bindings. */
function cloneFragment(
  elements: readonly OrderedExcalidrawElement[],
  offsetX: number,
  offsetY: number,
) {
  const idMap = new Map<string, string>();
  for (const el of elements) idMap.set(el.id, makeElementId());
  const groupMap = new Map<string, string>();
  const now = Date.now();

  const clones = elements.map((el) => {
    const copy = JSON.parse(JSON.stringify(el)) as OrderedExcalidrawElement;
    const next = copy as unknown as Record<string, unknown>;
    next.id = idMap.get(el.id);
    next.x = el.x + offsetX;
    next.y = el.y + offsetY;
    next.index = null;
    next.version = 1;
    next.versionNonce = randomSeedValue();
    next.seed = randomSeedValue();
    next.updated = now;
    next.isDeleted = false;

    if (el.groupIds?.length) {
      next.groupIds = el.groupIds.map((groupId) => {
        if (!groupMap.has(groupId)) groupMap.set(groupId, makeElementId());
        return groupMap.get(groupId);
      });
    }

    if (Array.isArray(el.boundElements)) {
      next.boundElements = el.boundElements
        .map((bound) => {
          const mapped = idMap.get(bound.id);
          return mapped ? { ...bound, id: mapped } : null;
        })
        .filter(Boolean);
    }

    if ("containerId" in el && el.containerId) {
      next.containerId = idMap.get(String(el.containerId)) ?? null;
    }
    if ("startBinding" in el && el.startBinding) {
      const mapped = idMap.get(String(el.startBinding.elementId));
      next.startBinding = mapped ? { ...el.startBinding, elementId: mapped } : null;
    }
    if ("endBinding" in el && el.endBinding) {
      const mapped = idMap.get(String(el.endBinding.elementId));
      next.endBinding = mapped ? { ...el.endBinding, elementId: mapped } : null;
    }
    if (el.frameId) next.frameId = idMap.get(el.frameId) ?? null;

    return next as unknown as OrderedExcalidrawElement;
  });

  return { clones, idMap };
}

function selectionForClones(
  clones: readonly OrderedExcalidrawElement[],
  selectedIds: Set<string>,
) {
  const nextSelected: Record<string, boolean> = {};
  for (const el of clones) {
    if (!isBoundTextOfSelection(el, selectedIds)) nextSelected[el.id] = true;
  }
  return nextSelected;
}

/** Tombstone selected elements and repair any bindings that pointed at them. */
function deleteElementsFromScene(
  allElements: readonly OrderedExcalidrawElement[],
  requestedIds: Set<string>,
) {
  const deletedIds = new Set(requestedIds);
  const byId = new Map(allElements.map((el) => [el.id, el]));

  for (const id of Array.from(deletedIds)) {
    const el = byId.get(id);
    if (!el) continue;
    for (const bound of el.boundElements ?? []) {
      const child = byId.get(bound.id);
      if (
        child &&
        child.type === "text" &&
        "containerId" in child &&
        child.containerId === el.id
      ) {
        deletedIds.add(child.id);
      }
    }
  }

  const elements = allElements.map((el) => {
    if (deletedIds.has(el.id)) {
      if (el.isDeleted) return el;
      return newElementWith(
        el as never,
        { isDeleted: true, boundElements: null } as never,
        true,
      ) as unknown as OrderedExcalidrawElement;
    }

    const updates: Record<string, unknown> = {};
    if (el.boundElements?.some((bound) => deletedIds.has(bound.id))) {
      updates.boundElements = (el.boundElements ?? []).filter(
        (bound) => !deletedIds.has(bound.id),
      );
    }
    if (
      "startBinding" in el &&
      el.startBinding &&
      deletedIds.has(String(el.startBinding.elementId))
    ) {
      updates.startBinding = null;
    }
    if (
      "endBinding" in el &&
      el.endBinding &&
      deletedIds.has(String(el.endBinding.elementId))
    ) {
      updates.endBinding = null;
    }
    if (el.frameId && deletedIds.has(el.frameId)) updates.frameId = null;

    return Object.keys(updates).length
      ? (newElementWith(el as never, updates as never, true) as unknown as OrderedExcalidrawElement)
      : el;
  });

  return { elements, deletedIds };
}

function reorderElements(
  allElements: readonly OrderedExcalidrawElement[],
  selectedIds: Set<string>,
  mode: ReorderMode,
) {
  const isPicked = (el: OrderedExcalidrawElement) =>
    !el.isDeleted && selectedIds.has(el.id);
  const picked = allElements.filter(isPicked);
  const rest = allElements.filter((el) => !isPicked(el));

  if (mode === "front") return [...rest, ...picked];
  if (mode === "back") return [...picked, ...rest];

  const next = allElements.slice();
  if (mode === "forward") {
    for (let i = next.length - 2; i >= 0; i--) {
      if (!isPicked(next[i])) continue;
      let j = i + 1;
      while (j < next.length && next[j].isDeleted) j++;
      if (j < next.length && !isPicked(next[j])) {
        [next[i], next[j]] = [next[j], next[i]];
      }
    }
  } else {
    for (let i = 1; i < next.length; i++) {
      if (!isPicked(next[i])) continue;
      let j = i - 1;
      while (j >= 0 && next[j].isDeleted) j--;
      if (j >= 0 && !isPicked(next[j])) {
        [next[i], next[j]] = [next[j], next[i]];
      }
    }
  }
  return next;
}

function extractStyle(el: OrderedExcalidrawElement): StyleClipboard {
  const style: StyleClipboard = { opacity: el.opacity };
  if (el.type !== "image" && el.type !== "frame" && el.type !== "magicframe") {
    style.strokeColor = el.strokeColor;
    style.strokeStyle = el.strokeStyle;
    style.roughness = el.roughness;
    style.roundness = el.roundness;
    if (SHAPE_TYPES.includes(el.type) || el.type === "arrow" || el.type === "line" || el.type === "freedraw") {
      style.strokeWidth = el.strokeWidth;
    }
  }
  if (SHAPE_TYPES.includes(el.type)) {
    style.backgroundColor = el.backgroundColor;
    style.fillStyle = el.fillStyle;
  }
  if (el.type === "text") {
    const textEl = el as OrderedExcalidrawElement & {
      fontSize?: number;
      fontFamily?: number;
      textAlign?: string;
      verticalAlign?: string;
    };
    style.fontSize = textEl.fontSize;
    style.fontFamily = textEl.fontFamily;
    style.textAlign = textEl.textAlign;
    style.verticalAlign = textEl.verticalAlign;
  }
  return style;
}

function buildStyleUpdates(el: OrderedExcalidrawElement, style: StyleClipboard) {
  const updates: Record<string, unknown> = {};
  if (style.opacity !== undefined) updates.opacity = style.opacity;
  if (el.type === "image" || el.type === "frame" || el.type === "magicframe") {
    return updates;
  }
  if (style.strokeColor !== undefined) updates.strokeColor = style.strokeColor;
  if (style.strokeStyle !== undefined) updates.strokeStyle = style.strokeStyle;
  if (style.roughness !== undefined) updates.roughness = style.roughness;
  if (style.roundness !== undefined) updates.roundness = style.roundness;
  if (
    style.strokeWidth !== undefined &&
    (SHAPE_TYPES.includes(el.type) ||
      el.type === "arrow" ||
      el.type === "line" ||
      el.type === "freedraw")
  ) {
    updates.strokeWidth = style.strokeWidth;
  }
  if (style.backgroundColor !== undefined && SHAPE_TYPES.includes(el.type)) {
    updates.backgroundColor = style.backgroundColor;
    updates.fillStyle = style.fillStyle;
  }
  if (el.type === "text") {
    if (style.fontSize !== undefined) updates.fontSize = style.fontSize;
    if (style.fontFamily !== undefined) updates.fontFamily = style.fontFamily;
    if (style.textAlign !== undefined) updates.textAlign = style.textAlign;
    if (style.verticalAlign !== undefined) updates.verticalAlign = style.verticalAlign;
  }
  return updates;
}

async function writeSystemClipboardText(text: string) {
  try {
    if (!navigator.clipboard?.writeText) return false;
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------
   Text measuring for the properties sidebar (font family / font size)
------------------------------------------------------------------ */

let measureCanvasContext: CanvasRenderingContext2D | null = null;

function measureContext() {
  if (typeof document === "undefined") return null;
  if (!measureCanvasContext) {
    measureCanvasContext = document.createElement("canvas").getContext("2d");
  }
  return measureCanvasContext;
}

function fontFamilyCss(fontFamily: number) {
  switch (fontFamily) {
    case FONT_FAMILY.Excalifont:
      return '"Excalifont", Xiaolai, sans-serif';
    case FONT_FAMILY.Helvetica:
      return "Helvetica, Arial, sans-serif";
    case FONT_FAMILY.Cascadia:
      return 'Cascadia, "Cascadia Code", "SFMono-Regular", Menlo, monospace';
    case FONT_FAMILY.Virgil:
      return 'Virgil, "Excalifont", sans-serif';
    default:
      return "sans-serif";
  }
}

function measureLineWidth(text: string, fontSize: number, fontFamily: number) {
  const context = measureContext();
  if (context) {
    context.font = `${fontSize}px ${fontFamilyCss(fontFamily)}`;
    return context.measureText(text).width;
  }
  return text.length * fontSize * 0.58;
}

function wrapTextToWidth(
  original: string,
  maxWidth: number,
  fontSize: number,
  fontFamily: number,
) {
  const lines: string[] = [];
  for (const paragraph of original.split("\n")) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push("");
      continue;
    }
    let currentLine = words[0];
    for (let index = 1; index < words.length; index++) {
      const candidate = `${currentLine} ${words[index]}`;
      if (measureLineWidth(candidate, fontSize, fontFamily) <= maxWidth) {
        currentLine = candidate;
      } else {
        lines.push(currentLine);
        currentLine = words[index];
      }
    }
    lines.push(currentLine);
  }
  return lines;
}

function measureTextElement(
  textEl: OrderedExcalidrawElement,
  container: OrderedExcalidrawElement | null,
) {
  const raw = textEl as unknown as Record<string, unknown>;
  const original = String(raw.originalText ?? raw.text ?? "");
  const fontSize = Number(raw.fontSize ?? 20);
  const fontFamily = Number(raw.fontFamily ?? FONT_FAMILY.Excalifont);
  const lineHeight = Number(raw.lineHeight ?? 1.25);
  const autoResize = raw.autoResize !== false;

  let lines: string[];
  if (container) {
    const maxWidth = Math.max(20, Number((container as unknown as Record<string, unknown>).width ?? 160) - 20);
    lines = wrapTextToWidth(original, maxWidth, fontSize, fontFamily);
  } else if (!autoResize && typeof raw.width === "number" && raw.width > 0) {
    lines = wrapTextToWidth(original, raw.width, fontSize, fontFamily);
  } else {
    lines = original.split("\n");
  }

  const width = Math.max(
    1,
    ...lines.map((line) => measureLineWidth(line || " ", fontSize, fontFamily)),
  );
  const height = Math.max(1, lines.length * fontSize * lineHeight);
  return { text: lines.join("\n"), width, height };
}

/* ------------------------------------------------------------------
   Live collaboration helpers
------------------------------------------------------------------ */

function normalizeCollabElement(value: unknown): CollabElement | null {
  if (!value || typeof value !== "object") return null;
  const candidate = value as Record<string, unknown>;
  if (
    typeof candidate.id !== "string" ||
    !candidate.id ||
    typeof candidate.version !== "number" ||
    !Number.isFinite(candidate.version) ||
    typeof candidate.versionNonce !== "number" ||
    !Number.isFinite(candidate.versionNonce)
  ) {
    return null;
  }
  return candidate as CollabElement;
}

function sortCollabElements(elements: CollabElement[]) {
  return elements.slice().sort((a, b) => {
    const aIndex = typeof a.index === "string" ? a.index : "";
    const bIndex = typeof b.index === "string" ? b.index : "";
    if (aIndex !== bIndex) return aIndex < bIndex ? -1 : 1;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}

function sameSceneState(
  a: readonly {
    id: string;
    version: number;
    versionNonce: number;
    isDeleted?: boolean;
  }[],
  b: readonly {
    id: string;
    version: number;
    versionNonce: number;
    isDeleted?: boolean;
  }[],
) {
  if (a.length !== b.length) return false;
  for (let index = 0; index < a.length; index++) {
    const left = a[index];
    const right = b[index];
    if (
      left.id !== right.id ||
      left.version !== right.version ||
      left.versionNonce !== right.versionNonce ||
      Boolean(left.isDeleted) !== Boolean(right.isDeleted)
    ) {
      return false;
    }
  }
  return true;
}

function isBoundLabel(el: OrderedExcalidrawElement, selectedMap: Record<string, boolean>) {
  return (
    el.type === "text" &&
    "containerId" in el &&
    Boolean(el.containerId) &&
    selectedMap[String(el.containerId)] === true
  );
}

function fingerprintOf(
  elements: readonly OrderedExcalidrawElement[],
  appState: Record<string, unknown>,
  files: Record<string, unknown>,
  title: string,
) {
  const elementPart = elements
    .map(
      (el) =>
        `${el.id}:${el.version}:${el.versionNonce}:${el.isDeleted ? 1 : 0}:${
          "text" in el ? String(el.text ?? "").length : ""
        }`,
    )
    .join("|");
  const filePart = Object.keys(files).sort().join(",");
  return `${title}::${elementPart}::${JSON.stringify(appState)}::${filePart}`;
}

function fileBase(title: string) {
  const cleaned = title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return (cleaned || "inko-board").slice(0, 48);
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function formatBoardDate(timestamp: number) {
  try {
    return new Date(timestamp).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
    });
  } catch {
    return "recently";
  }
}

function focusCanvas() {
  window.requestAnimationFrame(() => {
    document
      .querySelector<HTMLElement>(".excalidraw__canvas.interactive")
      ?.focus({ preventScroll: true });
  });
}

function sendUndoShortcut(redo = false) {
  const canvas =
    document.querySelector<HTMLElement>(".excalidraw__canvas.interactive") ??
    document.querySelector<HTMLElement>(".excalidraw");
  if (!canvas) return;
  const key = "z";
  const code = "KeyZ";
  const keyCode = 90;
  canvas.dispatchEvent(
    new KeyboardEvent("keydown", {
      key,
      code,
      keyCode,
      which: keyCode,
      metaKey: true,
      ctrlKey: true,
      shiftKey: redo,
      bubbles: true,
      cancelable: true,
    }),
  );
}

/**
 * Open Excalidraw's multi-point linear editor for a selected arrow/line without
 * dispatching its Cmd+Enter shortcut (which would add an extra undo entry).
 * The engine treats `editingLinearElement` as a plain data object; updateScene
 * with CaptureUpdateAction.NEVER keeps history clean while exposing every vertex
 * and segment midpoint handle for direct dragging.
 */
function enterLinearPointEditor(api: ExcalidrawImperativeAPI, elementId: string) {
  const element = api.getSceneElements().find((el) => el.id === elementId && !el.isDeleted);
  if (!element || (element.type !== "arrow" && element.type !== "line") || element.locked) {
    return false;
  }
  if (
    element.type === "arrow" &&
    "elbowed" in element &&
    (element as { elbowed?: boolean }).elbowed
  ) {
    return false;
  }
  const state = api.getAppState() as unknown as {
    editingLinearElement?: { elementId?: string } | null;
    activeTool?: { type?: string };
    selectedElementIds?: Record<string, boolean>;
  };
  if (state.activeTool?.type !== "selection") return false;
  if (
    state.editingLinearElement &&
    state.editingLinearElement.elementId === elementId
  ) {
    return false;
  }
  const selectedMap = state.selectedElementIds ?? {};
  const ids = Object.keys(selectedMap).filter((id) => selectedMap[id]);
  if (ids.length !== 1 || ids[0] !== elementId) return false;

  const editor = {
    elementId,
    selectedPointsIndices: null,
    lastUncommittedPoint: null,
    isDragging: false,
    pointerOffset: { x: 0, y: 0 },
    startBindingElement: "keep",
    endBindingElement: "keep",
    pointerDownState: {
      prevSelectedPointsIndices: null,
      lastClickedPoint: -1,
      lastClickedIsEndPoint: false,
      origin: null,
      segmentMidpoint: { value: null, index: null, added: false },
    },
    hoverPointIndex: -1,
    segmentMidPointHoveredCoords: null,
    elbowed: false,
  };
  api.updateScene({
    appState: { editingLinearElement: editor, selectedLinearElement: editor } as never,
    captureUpdate: CaptureUpdateAction.NEVER,
  });
  return true;
}

export default function InkoEditor({ autoSample = false }: { autoSample?: boolean }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<ExcalidrawImperativeAPI | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  const [ready, setReady] = useState(false);
  const [initialData, setInitialData] = useState<ExcalidrawInitialDataState | null>(null);
  const [title, setTitle] = useState(DEFAULT_TITLE);
  const [theme, setTheme] = useState<Theme>("light");
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("saved");
  const [showWelcome, setShowWelcome] = useState(true);
  const [elementCount, setElementCount] = useState(0);

  const [activeTool, setActiveTool] = useState<ToolType>("selection");
  const [styleState, setStyleState] = useState<StyleState>({
    stroke: "#0B1D3F",
    fill: "#E7F1FF",
    fillStyle: "solid",
    strokeWidth: 2,
    strokeStyle: "solid",
    roughness: 1,
    edges: "round",
    arrowType: "sharp",
    startArrowhead: null,
    endArrowhead: "arrow",
    fontFamily: FONT_FAMILY.Excalifont,
    fontSize: 20,
    bg: LIGHT_PAPER,
  });
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [selectionInfo, setSelectionInfo] = useState({ count: 0, allLocked: false });
  const [zoomPercent, setZoomPercent] = useState(100);

  const [collabOpen, setCollabOpen] = useState(false);
  const [collabRoom, setCollabRoom] = useState<string | null>(null);
  const [collabStatus, setCollabStatus] = useState<CollabStatus>("idle");
  const [collabPeers, setCollabPeers] = useState<CollabClientPresence[]>([]);
  const [collabClientId, setCollabClientId] = useState("");
  const [collabName, setCollabName] = useState("Guest");
  const [collabColorIndex, setCollabColorIndex] = useState(0);
  const [collabJoinCode, setCollabJoinCode] = useState("");
  const [collabLinkCopied, setCollabLinkCopied] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerView, setDrawerView] = useState<"menu" | "cloud">("menu");
  const [exportOpen, setExportOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [confirmNewOpen, setConfirmNewOpen] = useState(false);
  const [exporting, setExporting] = useState<ExportFormat | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [hasStyleClipboard, setHasStyleClipboard] = useState(false);

  const [cloudBoards, setCloudBoards] = useState<CloudSummary[]>([]);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [cloudSaving, setCloudSaving] = useState(false);
  const [cloudOpeningId, setCloudOpeningId] = useState<string | null>(null);

  const titleRef = useRef(DEFAULT_TITLE);
  const themeRef = useRef<Theme>("light");
  const latestRef = useRef<PersistedBoard | null>(null);
  const fingerprintRef = useRef<string | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const hasContentRef = useRef(false);
  const countRef = useRef(0);
  const showWelcomeRef = useRef(true);
  const activeToolRef = useRef<ToolType>("selection");
  const zoomRef = useRef(100);
  const styleKeyRef = useRef("");
  const pendingSampleRef = useRef(false);
  const toastTimerRef = useRef<number | null>(null);
  const contextMenuRef = useRef<HTMLDivElement | null>(null);
  const clipboardRef = useRef<OrderedExcalidrawElement[] | null>(null);
  const pasteCountRef = useRef(0);
  const styleClipboardRef = useRef<StyleClipboard | null>(null);

  const collabEventSourceRef = useRef<EventSource | null>(null);
  const collabRoomRef = useRef<string | null>(null);
  const collabClientIdRef = useRef("");
  const collabNameRef = useRef("Guest");
  const collabColorIndexRef = useRef(0);
  const collabInitRoomRef = useRef<string | null>(null);
  const collabKnownElementsRef = useRef<
    Map<string, { version: number; versionNonce: number }>
  >(new Map());
  const collabKnownFilesRef = useRef<Set<string>>(new Set());
  const collabPostTimerRef = useRef<number | null>(null);
  const collabPresenceTimerRef = useRef<number | null>(null);
  const collabSelectedIdsRef = useRef<Record<string, boolean>>({});
  const collabSelectionKeyRef = useRef("");
  const collabPointerRef = useRef<{
    pointer: { x: number; y: number; tool: "pointer" | "laser" };
    button: "up" | "down";
  } | null>(null);
  const collabPeersRef = useRef<CollabClientPresence[]>([]);
  const collabSentTitleRef = useRef("");
  const collabAutoJoinRef = useRef(false);
  const autoLinearEditIdRef = useRef<string | null>(null);

  // Load the last locally saved board before mounting the canvas engine.
  useEffect(() => {
    let cancelled = false;

    (async () => {
      let board: PersistedBoard | null = null;
      try {
        board = await loadBoard();
      } catch {
        board = null;
      }
      if (cancelled) return;

      if (board) {
        const savedTheme: Theme = board.appState.theme === "dark" ? "dark" : "light";
        themeRef.current = savedTheme;
        setTheme(savedTheme);
        const savedTitle = board.title?.trim() || DEFAULT_TITLE;
        titleRef.current = savedTitle;
        setTitle(savedTitle);
        const content = board.elements.some(
          (el) =>
            el && typeof el === "object" && !(el as { isDeleted?: boolean }).isDeleted,
        );
        hasContentRef.current = content;
        if (!content && autoSample) pendingSampleRef.current = true;
        showWelcomeRef.current = !content;
        setShowWelcome(!content);
        setElementCount(
          board.elements.filter(
            (el) =>
              el && typeof el === "object" && !(el as { isDeleted?: boolean }).isDeleted,
          ).length,
        );
        setInitialData({
          elements: board.elements,
          appState: {
            ...board.appState,
            theme: savedTheme,
            showWelcomeScreen: false,
          },
          files: board.files,
        } as ExcalidrawInitialDataState);
      } else {
        setInitialData({
          elements: [],
          appState: { ...NEW_APP_STATE, theme: "light" },
          files: {},
        } as ExcalidrawInitialDataState);
        if (autoSample) pendingSampleRef.current = true;
      }
      setReady(true);
    })();

    return () => {
      cancelled = true;
    };
  }, [autoSample]);

  const pushToast = useCallback((message: string, tone: ToastTone = "default") => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ id: Date.now(), message, tone });
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const queueSave = useCallback((snapshot: PersistedBoard) => {
    latestRef.current = snapshot;
    setSaveStatus("saving");
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(async () => {
      saveTimerRef.current = null;
      const latest = latestRef.current;
      if (!latest) return;
      try {
        await saveBoard(latest);
        setSaveStatus("saved");
      } catch {
        setSaveStatus("error");
      }
    }, 450);
  }, []);

  const buildLiveSnapshot = useCallback((): PersistedBoard | null => {
    const api = apiRef.current;
    if (!api) return null;
    const appState = api.getAppState();
    return {
      schema: 1,
      title: titleRef.current.trim() || DEFAULT_TITLE,
      elements: api.getSceneElements().map((el) => ({ ...el })),
      appState: pickPersistableAppState(appState as unknown as Record<string, unknown>),
      files: { ...api.getFiles() },
      savedAt: Date.now(),
      source: "local",
    };
  }, []);

  /* ------------------------------------------------------------------
     Live collaboration (SSE presence + reconciled scene sync)
  ------------------------------------------------------------------ */

  const applyCollabCollaborators = useCallback((peers: CollabClientPresence[]) => {
    const api = apiRef.current;
    if (!api) return;
    const collaborators = new Map<string, unknown>();
    for (const peer of peers) {
      collaborators.set(peer.id, {
        id: peer.id,
        socketId: peer.id,
        username: peer.name,
        color: { background: peer.color.background, stroke: peer.color.stroke },
        pointer: peer.pointer
          ? { x: peer.pointer.x, y: peer.pointer.y, tool: peer.pointer.tool }
          : undefined,
        button: peer.button,
        selectedElementIds: peer.selectedElementIds,
      });
    }
    api.updateScene({
      appState: { collaborators } as never,
      captureUpdate: CaptureUpdateAction.NEVER,
    });
  }, []);

  const updateCollabPeers = useCallback(
    (next: CollabClientPresence[]) => {
      collabPeersRef.current = next;
      setCollabPeers(next);
      applyCollabCollaborators(next);
    },
    [applyCollabCollaborators],
  );

  const noteCollabElements = useCallback((elements: unknown[]) => {
    const known = collabKnownElementsRef.current;
    for (const raw of elements) {
      const el = normalizeCollabElement(raw);
      if (!el) continue;
      const existing = known.get(el.id);
      if (
        !existing ||
        el.version > existing.version ||
        (el.version === existing.version && el.versionNonce < existing.versionNonce)
      ) {
        known.set(el.id, { version: el.version, versionNonce: el.versionNonce });
      }
    }
  }, []);

  const addCollabFiles = useCallback((files: Record<string, unknown> | undefined) => {
    const api = apiRef.current;
    if (!api || !files) return;
    const knownFiles = collabKnownFilesRef.current;
    const current = api.getFiles();
    const toAdd: unknown[] = [];
    for (const [fileId, file] of Object.entries(files)) {
      knownFiles.add(fileId);
      if (!current[fileId] && file && typeof file === "object") toAdd.push(file);
    }
    if (toAdd.length) api.addFiles(toAdd as never);
  }, []);

  const setCollabTitleFromRoom = useCallback(
    (nextTitle: unknown) => {
      if (typeof nextTitle !== "string") return;
      const cleaned = nextTitle.trim();
      if (!cleaned || cleaned === titleRef.current.trim()) return;
      titleRef.current = cleaned;
      setTitle(cleaned);
      const snapshot = buildLiveSnapshot();
      if (snapshot) queueSave(snapshot);
    },
    [buildLiveSnapshot, queueSave],
  );

  const applyRemoteElements = useCallback(
    (remoteRaw: unknown[], files?: Record<string, unknown> | null) => {
      const api = apiRef.current;
      if (!api) return;
      if (files) addCollabFiles(files);
      const valid = sortCollabElements(
        remoteRaw
          .map(normalizeCollabElement)
          .filter((el): el is CollabElement => el !== null),
      );
      if (!valid.length) return;
      noteCollabElements(valid);
      const localAll = api.getSceneElementsIncludingDeleted() as unknown as OrderedExcalidrawElement[];
      try {
        const reconciled = reconcileElements(
          localAll as never,
          valid as never,
          api.getAppState() as never,
        ) as unknown as OrderedExcalidrawElement[];
        if (!sameSceneState(localAll, reconciled)) {
          api.updateScene({
            elements: reconciled,
            captureUpdate: CaptureUpdateAction.NEVER,
          });
        }
      } catch {
        // Malformed remote fragments are ignored; local scene stays intact.
      }
    },
    [addCollabFiles, noteCollabElements],
  );

  const adoptRemoteScene = useCallback(
    (remoteElements: CollabElement[], files?: Record<string, unknown>) => {
      const api = apiRef.current;
      if (!api) return;
      const known = new Map<string, { version: number; versionNonce: number }>();
      for (const el of remoteElements) {
        known.set(el.id, { version: el.version, versionNonce: el.versionNonce });
      }
      collabKnownElementsRef.current = known;
      collabKnownFilesRef.current = new Set();
      if (files) addCollabFiles(files);

      const sorted = sortCollabElements(remoteElements) as unknown as OrderedExcalidrawElement[];
      const localAll = api.getSceneElementsIncludingDeleted() as unknown as OrderedExcalidrawElement[];
      if (!sameSceneState(localAll, sorted)) {
        api.updateScene({
          elements: sorted,
          appState: {
            selectedElementIds: {},
            selectedGroupIds: {},
            selectedLinearElement: null,
          } as never,
          captureUpdate: CaptureUpdateAction.NEVER,
        });
        api.history.clear();
        const live = sorted.filter((el) => !el.isDeleted);
        if (live.length) {
          window.setTimeout(() => {
            try {
              api.scrollToContent(live as never, {
                fitToContent: true,
                animate: true,
                duration: 280,
              });
            } catch {
              // Fitting is only a convenience.
            }
          }, 80);
        }
      }
      const snapshot = buildLiveSnapshot();
      if (snapshot) queueSave(snapshot);
    },
    [addCollabFiles, buildLiveSnapshot, queueSave],
  );

  const sendCollabPresence = useCallback(() => {
    const room = collabRoomRef.current;
    const clientId = collabClientIdRef.current;
    if (!room || !clientId) return;
    const pointer = collabPointerRef.current;
    void fetch(`/api/rooms/${encodeURIComponent(room)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      body: JSON.stringify({
        type: "presence",
        clientId,
        name: collabNameRef.current,
        colorIndex: collabColorIndexRef.current,
        pointer: pointer?.pointer ?? null,
        button: pointer?.button ?? "up",
        selectedElementIds: collabSelectedIdsRef.current,
      }),
    }).catch(() => undefined);
  }, []);

  const queueCollabPresence = useCallback(
    (immediate = false) => {
      if (!collabRoomRef.current) return;
      if (immediate) {
        if (collabPresenceTimerRef.current) {
          window.clearTimeout(collabPresenceTimerRef.current);
          collabPresenceTimerRef.current = null;
        }
        sendCollabPresence();
        return;
      }
      if (collabPresenceTimerRef.current) return;
      collabPresenceTimerRef.current = window.setTimeout(() => {
        collabPresenceTimerRef.current = null;
        sendCollabPresence();
      }, 45);
    },
    [sendCollabPresence],
  );

  const publishCollabChanges = useCallback(async () => {
    const room = collabRoomRef.current;
    const clientId = collabClientIdRef.current;
    const api = apiRef.current;
    if (!room || !clientId || !api) return;

    const all = api.getSceneElementsIncludingDeleted() as unknown as CollabElement[];
    const known = collabKnownElementsRef.current;
    const changed: CollabElement[] = [];
    for (const el of all) {
      if (!el || typeof el !== "object" || typeof el.id !== "string") continue;
      if (typeof el.version !== "number" || typeof el.versionNonce !== "number") continue;
      const previous = known.get(el.id);
      if (
        !previous ||
        previous.version !== el.version ||
        previous.versionNonce !== el.versionNonce
      ) {
        changed.push(el);
      }
    }

    const allFiles = api.getFiles() as unknown as Record<string, unknown>;
    const filesToSend: Record<string, unknown> = {};
    for (const [fileId, file] of Object.entries(allFiles)) {
      if (!collabKnownFilesRef.current.has(fileId)) filesToSend[fileId] = file;
    }

    const currentTitle = titleRef.current.trim() || DEFAULT_TITLE;
    const titleChanged = currentTitle !== collabSentTitleRef.current;
    if (!changed.length && !Object.keys(filesToSend).length && !titleChanged) return;

    try {
      const response = await fetch(`/api/rooms/${encodeURIComponent(room)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          type: "elements",
          clientId,
          elements: changed,
          files: filesToSend,
          title: currentTitle,
        }),
      });
      if (!response.ok) return;
      const data = (await response.json()) as {
        ok?: boolean;
        elements?: unknown[];
        files?: Record<string, unknown>;
      };
      collabSentTitleRef.current = currentTitle;
      for (const fileId of Object.keys(filesToSend)) collabKnownFilesRef.current.add(fileId);
      if (Array.isArray(data.elements)) applyRemoteElements(data.elements, data.files);
    } catch {
      // Local-first: edits stay on this device and sync on the next change.
    }
  }, [applyRemoteElements]);

  const scheduleCollabPublish = useCallback(
    (delay = 90) => {
      if (!collabRoomRef.current) return;
      if (collabPostTimerRef.current) window.clearTimeout(collabPostTimerRef.current);
      collabPostTimerRef.current = window.setTimeout(() => {
        collabPostTimerRef.current = null;
        void publishCollabChanges();
      }, delay);
    },
    [publishCollabChanges],
  );

  const handleCollabInit = useCallback(
    (raw: unknown) => {
      const api = apiRef.current;
      const room = collabRoomRef.current;
      if (!api || !room) return;
      const data = raw as {
        revision?: number;
        title?: string;
        elements?: unknown[];
        files?: Record<string, unknown>;
        clients?: CollabClientPresence[];
      };
      const selfId = collabClientIdRef.current;
      if (typeof data.title === "string" && data.title.trim()) {
        collabSentTitleRef.current = data.title.trim();
        setCollabTitleFromRoom(data.title);
      }
      const peers = Array.isArray(data.clients)
        ? data.clients.filter((client) => client && client.id !== selfId)
        : [];
      updateCollabPeers(peers);

      const remote = (Array.isArray(data.elements) ? data.elements : [])
        .map(normalizeCollabElement)
        .filter((el): el is CollabElement => el !== null);
      const files = data.files && typeof data.files === "object" ? data.files : undefined;

      if (!remote.length) {
        // First person in the room: publish the current local board.
        collabInitRoomRef.current = room;
        collabKnownElementsRef.current = new Map();
        collabKnownFilesRef.current = new Set();
        if (files) addCollabFiles(files);
        scheduleCollabPublish(10);
        return;
      }

      if (collabInitRoomRef.current !== room) {
        // Joining an existing room: show the room's shared board.
        collabInitRoomRef.current = room;
        adoptRemoteScene(remote, files);
      } else {
        // Reconnected: merge any edits made while offline.
        noteCollabElements(remote);
        if (files) addCollabFiles(files);
        applyRemoteElements(remote);
        scheduleCollabPublish(80);
      }
    },
    [
      addCollabFiles,
      adoptRemoteScene,
      applyRemoteElements,
      noteCollabElements,
      scheduleCollabPublish,
      setCollabTitleFromRoom,
      updateCollabPeers,
    ],
  );

  const startCollabSession = useCallback(
    (rawRoomId?: string) => {
      const roomId = rawRoomId ? normalizeRoomId(rawRoomId) : makeRoomId();
      if (!isValidRoomId(roomId)) {
        pushToast("Room codes use 6–40 letters, numbers, or dashes.", "error");
        return false;
      }
      if (roomId === collabRoomRef.current) return true;

      try {
        collabEventSourceRef.current?.close();
      } catch {
        // Already closed.
      }
      collabEventSourceRef.current = null;
      if (collabPostTimerRef.current) {
        window.clearTimeout(collabPostTimerRef.current);
        collabPostTimerRef.current = null;
      }
      if (collabPresenceTimerRef.current) {
        window.clearTimeout(collabPresenceTimerRef.current);
        collabPresenceTimerRef.current = null;
      }
      collabInitRoomRef.current = null;
      collabKnownElementsRef.current = new Map();
      collabKnownFilesRef.current = new Set();
      collabSentTitleRef.current = "";
      collabPeersRef.current = [];
      applyCollabCollaborators([]);
      setCollabPeers([]);
      collabRoomRef.current = roomId;
      setCollabStatus("connecting");
      setCollabRoom(roomId);
      setCollabLinkCopied(false);

      const url = new URL(window.location.href);
      url.searchParams.set("room", roomId);
      window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
      return true;
    },
    [applyCollabCollaborators, pushToast],
  );

  const leaveCollabSession = useCallback((options?: { silent?: boolean }) => {
    const room = collabRoomRef.current;
    collabRoomRef.current = null;
    collabInitRoomRef.current = null;
    try {
      collabEventSourceRef.current?.close();
    } catch {
      // Already closed.
    }
    collabEventSourceRef.current = null;
    if (collabPostTimerRef.current) {
      window.clearTimeout(collabPostTimerRef.current);
      collabPostTimerRef.current = null;
    }
    if (collabPresenceTimerRef.current) {
      window.clearTimeout(collabPresenceTimerRef.current);
      collabPresenceTimerRef.current = null;
    }
    collabKnownElementsRef.current = new Map();
    collabKnownFilesRef.current = new Set();
    collabSentTitleRef.current = "";
    collabSelectedIdsRef.current = {};
    collabSelectionKeyRef.current = "";
    collabPointerRef.current = null;
    collabPeersRef.current = [];
    applyCollabCollaborators([]);
    setCollabPeers([]);
    setCollabStatus("idle");
    setCollabRoom(null);
    setCollabOpen(false);
    setCollabLinkCopied(false);
    if (room) {
      const url = new URL(window.location.href);
      url.searchParams.delete("room");
      window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    }
    if (!options?.silent) {
      pushToast("Left the live session. Your board is still saved locally.", "default");
    }
  }, [applyCollabCollaborators, pushToast]);

  const handleChange = useCallback(
    (
      elements: readonly OrderedExcalidrawElement[],
      appState: {
        theme?: string;
        activeTool?: { type?: string };
        zoom?: { value?: number };
        currentItemStrokeColor?: string;
        currentItemBackgroundColor?: string;
        currentItemFillStyle?: string;
        currentItemStrokeWidth?: number;
        currentItemStrokeStyle?: string;
        currentItemRoughness?: number;
        currentItemFontFamily?: number;
        currentItemFontSize?: number;
        currentItemRoundness?: string;
        currentItemArrowType?: string;
        currentItemStartArrowhead?: string | null;
        currentItemEndArrowhead?: string | null;
        editingLinearElement?: unknown;
        viewBackgroundColor?: string;
        selectedElementIds?: Record<string, boolean>;
      },
      files: Record<string, unknown>,
    ) => {
      const nextTheme: Theme = appState.theme === "dark" ? "dark" : "light";
      if (nextTheme !== themeRef.current) {
        themeRef.current = nextTheme;
        setTheme(nextTheme);
      }

      const nextTool = (appState.activeTool?.type ?? "selection") as ToolType;
      if (nextTool !== activeToolRef.current) {
        activeToolRef.current = nextTool;
        setActiveTool(nextTool);
      }

      const zoomValue = appState.zoom?.value ?? 1;
      const nextZoom = Math.round(zoomValue * 100);
      if (nextZoom !== zoomRef.current) {
        zoomRef.current = nextZoom;
        setZoomPercent(nextZoom);
      }

      const selectedMap = (appState.selectedElementIds ?? {}) as Record<string, boolean>;
      const selectedLive = elements.filter(
        (el) => !el.isDeleted && selectedMap[el.id] === true,
      );
      const primary = selectedLive.find((el) => !isBoundLabel(el, selectedMap)) ?? selectedLive[0];
      const primarySelected = selectedLive.filter((el) => !isBoundLabel(el, selectedMap));
      const selectedCount = primarySelected.length;
      const allLocked = selectedCount > 0 && primarySelected.every((el) => el.locked);
      setSelectionInfo((prev) =>
        prev.count === selectedCount && prev.allLocked === allLocked
          ? prev
          : { count: selectedCount, allLocked },
      );

      let textEl:
        | (OrderedExcalidrawElement & { fontSize?: number; fontFamily?: number })
        | undefined;
      if (primary?.type === "text") {
        textEl = primary as OrderedExcalidrawElement & {
          fontSize?: number;
          fontFamily?: number;
        };
      } else if (primary?.boundElements) {
        const bound = primary.boundElements.find((item) => item.type === "text");
        if (bound) {
          const candidate = elements.find((el) => el.id === bound.id && !el.isDeleted);
          if (candidate?.type === "text") {
            textEl = candidate as OrderedExcalidrawElement & {
              fontSize?: number;
              fontFamily?: number;
            };
          }
        }
      }
      const arrowEl =
        primary?.type === "arrow"
          ? primary
          : selectedLive.find((el) => el.type === "arrow");
      const supportsEdges =
        primary &&
        ["rectangle", "diamond", "ellipse", "image", "frame", "magicframe"].includes(
          primary.type,
        );

      const stroke = primary?.strokeColor ?? appState.currentItemStrokeColor ?? "#0B1D3F";
      const fill = primary?.backgroundColor ?? appState.currentItemBackgroundColor ?? "transparent";
      const fillStyle = primary?.fillStyle ?? appState.currentItemFillStyle ?? "solid";
      const strokeWidth = Number(primary?.strokeWidth ?? appState.currentItemStrokeWidth ?? 2);
      const strokeStyle = primary?.strokeStyle ?? appState.currentItemStrokeStyle ?? "solid";
      const roughness = Number(primary?.roughness ?? appState.currentItemRoughness ?? 1);
      const edges: StyleEdge = supportsEdges
        ? primary?.roundness
          ? "round"
          : "sharp"
        : appState.currentItemRoundness === "sharp"
          ? "sharp"
          : "round";
      const arrowType: StyleArrowType = arrowEl
        ? "elbowed" in arrowEl && (arrowEl as { elbowed?: boolean }).elbowed
          ? "elbow"
          : arrowEl.roundness
            ? "round"
            : "sharp"
        : appState.currentItemArrowType === "round"
          ? "round"
          : appState.currentItemArrowType === "elbow"
            ? "elbow"
            : "sharp";
      const arrowheadEl = arrowEl as unknown as
        | { startArrowhead?: string | null; endArrowhead?: string | null }
        | undefined;
      const startArrowhead: ArrowheadValue = arrowheadEl
        ? arrowheadEl.startArrowhead ?? null
        : appState.currentItemStartArrowhead ?? null;
      const endArrowhead: ArrowheadValue = arrowheadEl
        ? arrowheadEl.endArrowhead ?? null
        : appState.currentItemEndArrowhead ?? "arrow";
      const fontFamily = Number(
        textEl?.fontFamily ?? appState.currentItemFontFamily ?? FONT_FAMILY.Excalifont,
      );
      const fontSize = Number(textEl?.fontSize ?? appState.currentItemFontSize ?? 20);
      const bg = String(appState.viewBackgroundColor ?? LIGHT_PAPER);
      const nextStyle: StyleState = {
        stroke,
        fill,
        fillStyle: String(fillStyle),
        strokeWidth,
        strokeStyle: String(strokeStyle),
        roughness,
        edges,
        arrowType,
        startArrowhead,
        endArrowhead,
        fontFamily,
        fontSize,
        bg,
      };
      const styleKey = JSON.stringify(nextStyle);
      if (styleKey !== styleKeyRef.current) {
        styleKeyRef.current = styleKey;
        setStyleState(nextStyle);
      }

      const selectionKey = Object.keys(selectedMap)
        .filter((id) => selectedMap[id])
        .sort()
        .join("|");
      if (selectionKey !== collabSelectionKeyRef.current) {
        collabSelectionKeyRef.current = selectionKey;
        const selectedForPresence: Record<string, boolean> = {};
        for (const id of selectionKey ? selectionKey.split("|") : []) {
          selectedForPresence[id] = true;
        }
        collabSelectedIdsRef.current = selectedForPresence;
        if (collabRoomRef.current) queueCollabPresence(false);
      }

      // Selecting a single arrow or line opens Excalidraw's multi-point editor
      // automatically so every vertex and segment midpoint can be dragged directly.
      const linearCandidate =
        primarySelected.length === 1 &&
        primary &&
        (primary.type === "arrow" || primary.type === "line")
          ? primary
          : null;
      const linearCandidateId =
        linearCandidate && !linearCandidate.locked ? linearCandidate.id : null;
      if (!linearCandidateId) {
        autoLinearEditIdRef.current = null;
      } else if (linearCandidateId !== autoLinearEditIdRef.current) {
        autoLinearEditIdRef.current = linearCandidateId;
        const activeToolType = appState.activeTool?.type ?? "selection";
        const alreadyEditing = Boolean(appState.editingLinearElement);
        const isElbow =
          linearCandidate?.type === "arrow" &&
          "elbowed" in linearCandidate &&
          Boolean((linearCandidate as { elbowed?: boolean }).elbowed);
        if (activeToolType === "selection" && !alreadyEditing && !isElbow) {
          window.setTimeout(() => {
            const api = apiRef.current;
            if (api) enterLinearPointEditor(api, linearCandidateId);
          }, 0);
        }
      }

      const content = elements.some((el) => !el.isDeleted);
      hasContentRef.current = content;
      const count = elements.filter((el) => !el.isDeleted).length;
      if (count !== countRef.current) {
        countRef.current = count;
        setElementCount(count);
      }
      if (content && showWelcomeRef.current) {
        showWelcomeRef.current = false;
        setShowWelcome(false);
      }

      const appStateRecord = appState as Record<string, unknown>;
      const picked = pickPersistableAppState(appStateRecord);
      const snapshotTitle = titleRef.current.trim() || DEFAULT_TITLE;
      const fingerprint = fingerprintOf(elements, picked, files, snapshotTitle);
      if (fingerprint === fingerprintRef.current) return;
      fingerprintRef.current = fingerprint;

      scheduleCollabPublish();
      queueSave({
        schema: 1,
        title: snapshotTitle,
        elements: elements.map((el) => ({ ...el })),
        appState: picked,
        files: { ...files },
        savedAt: Date.now(),
        source: "local",
      });
    },
    [queueCollabPresence, queueSave, scheduleCollabPublish],
  );

  // Collaboration identity: unique per tab, display name persisted locally.
  useEffect(() => {
    let id = "";
    try {
      id = sessionStorage.getItem("inko.collab.clientId") || "";
    } catch {
      id = "";
    }
    if (!id) {
      id = `c-${makeRoomId().slice(5)}-${Math.random().toString(36).slice(2, 6)}`;
      try {
        sessionStorage.setItem("inko.collab.clientId", id);
      } catch {
        // Storage is optional.
      }
    }
    let savedName = "";
    try {
      savedName = localStorage.getItem("inko.collab.name") || "";
    } catch {
      savedName = "";
    }
    const name = savedName.trim() || `Guest ${id.slice(-3).toUpperCase()}`;
    let storedColor = "";
    try {
      storedColor = localStorage.getItem("inko.collab.color") || "";
    } catch {
      storedColor = "";
    }
    let colorIndex = Number.parseInt(storedColor, 10);
    if (!Number.isFinite(colorIndex)) {
      colorIndex =
        Array.from(id).reduce((sum, char) => sum + char.charCodeAt(0), 0) %
        COLLAB_COLORS.length;
    }
    collabClientIdRef.current = id;
    collabNameRef.current = name;
    collabColorIndexRef.current = colorIndex;
    setCollabClientId(id);
    setCollabName(name);
    setCollabColorIndex(colorIndex);
  }, []);

  // Open the SSE stream whenever a live room becomes active.
  useEffect(() => {
    if (!ready || !collabRoom || !collabClientId) return;
    const room = collabRoom;
    collabRoomRef.current = room;
    collabClientIdRef.current = collabClientId;
    const displayName = collabNameRef.current || collabName || "Guest";
    const colorIndex = collabColorIndexRef.current ?? collabColorIndex;
    setCollabStatus((prev) => (prev === "connected" ? prev : "connecting"));

    const params = new URLSearchParams({
      clientId: collabClientId,
      name: displayName,
      color: String(colorIndex),
      title: titleRef.current.trim() || DEFAULT_TITLE,
    });
    const es = new EventSource(
      `/api/rooms/${encodeURIComponent(room)}/stream?${params.toString()}`,
    );
    collabEventSourceRef.current = es;
    let cancelled = false;

    const parse = (event: Event) => {
      try {
        return JSON.parse((event as MessageEvent).data) as Record<string, unknown>;
      } catch {
        return null;
      }
    };

    es.onopen = () => {
      if (!cancelled) setCollabStatus("connected");
    };

    es.addEventListener("init", (event) => {
      if (cancelled) return;
      setCollabStatus("connected");
      const data = parse(event);
      if (data) handleCollabInit(data);
      queueCollabPresence(true);
    });

    es.addEventListener("elements", (event) => {
      if (cancelled) return;
      const data = parse(event);
      if (!data) return;
      if (Array.isArray(data.elements)) {
        const files =
          data.files && typeof data.files === "object"
            ? (data.files as Record<string, unknown>)
            : undefined;
        applyRemoteElements(data.elements, files);
      }
    });

    es.addEventListener("presence", (event) => {
      if (cancelled) return;
      const data = parse(event);
      if (!data || !Array.isArray(data.clients)) return;
      const peers = (data.clients as CollabClientPresence[])
        .filter((client) => client && client.id !== collabClientIdRef.current)
        .map((client) => ({
          ...client,
          color: { ...client.color },
        }));
      updateCollabPeers(peers);
    });

    es.addEventListener("cursor", (event) => {
      if (cancelled) return;
      const data = parse(event);
      if (!data || typeof data.clientId !== "string") return;
      if (data.clientId === collabClientIdRef.current) return;
      const peers = collabPeersRef.current;
      const previous = peers.find((peer) => peer.id === data.clientId);
      const rawColor = data.color as { background?: string; stroke?: string } | undefined;
      const color = {
        background: rawColor?.background ?? previous?.color.background ?? COLLAB_COLORS[1].background,
        stroke: rawColor?.stroke ?? previous?.color.stroke ?? COLLAB_COLORS[1].stroke,
      };
      const pointer = data.pointer as
        | { x?: number; y?: number; tool?: string }
        | null
        | undefined;
      const nextPeer: CollabClientPresence = {
        id: data.clientId,
        name: typeof data.name === "string" ? data.name : previous?.name ?? "Guest",
        color,
        pointer:
          pointer && typeof pointer.x === "number" && typeof pointer.y === "number"
            ? { x: pointer.x, y: pointer.y, tool: pointer.tool === "laser" ? "laser" : "pointer" }
            : null,
        button: data.button === "down" ? "down" : "up",
        selectedElementIds:
          data.selectedElementIds && typeof data.selectedElementIds === "object"
            ? (data.selectedElementIds as Record<string, boolean>)
            : {},
      };
      updateCollabPeers([...peers.filter((peer) => peer.id !== data.clientId), nextPeer]);
    });

    es.addEventListener("title", (event) => {
      if (cancelled) return;
      const data = parse(event);
      if (data && typeof data.title === "string") setCollabTitleFromRoom(data.title);
    });

    es.onerror = () => {
      if (cancelled) return;
      setCollabStatus(es.readyState === EventSource.CLOSED ? "error" : "reconnecting");
    };

    return () => {
      cancelled = true;
      try {
        es.close();
      } catch {
        // Already closed.
      }
      if (collabEventSourceRef.current === es) collabEventSourceRef.current = null;
    };
    // Name/colour changes are sent over presence without re-opening the stream.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    ready,
    collabRoom,
    collabClientId,
    applyRemoteElements,
    handleCollabInit,
    queueCollabPresence,
    setCollabTitleFromRoom,
    updateCollabPeers,
  ]);

  // Auto-join a room linked in the URL: /app?room=inko-abcd1234
  useEffect(() => {
    if (!ready || collabAutoJoinRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const rawRoom = params.get("room");
    if (!rawRoom) return;
    collabAutoJoinRef.current = true;
    const room = normalizeRoomId(rawRoom);
    if (!isValidRoomId(room)) {
      pushToast("That live-session link is invalid or has expired.", "error");
      return;
    }
    startCollabSession(room);
  }, [ready, pushToast, startCollabSession]);

  const handleCollabPointer = useCallback(
    (payload: {
      pointer: { x: number; y: number; tool: "pointer" | "laser" };
      button: "up" | "down";
    }) => {
      if (!collabRoomRef.current) return;
      collabPointerRef.current = { pointer: payload.pointer, button: payload.button };
      queueCollabPresence(false);
    },
    [queueCollabPresence],
  );

  const handleCollabNameChange = useCallback(
    (value: string) => {
      const next = value.slice(0, 28);
      setCollabName(next);
      const trimmed = next.trim() || "Guest";
      collabNameRef.current = trimmed;
      try {
        localStorage.setItem("inko.collab.name", trimmed);
      } catch {
        // Storage is optional.
      }
      if (collabRoomRef.current) queueCollabPresence(true);
    },
    [queueCollabPresence],
  );

  const copyCollabLink = useCallback(async () => {
    if (!collabRoom) return;
    const link = `${window.location.origin}/app?room=${encodeURIComponent(collabRoom)}`;
    const ok = await writeSystemClipboardText(link);
    if (ok) {
      setCollabLinkCopied(true);
      pushToast("Invite link copied. Share it to collaborate live.", "success");
      window.setTimeout(() => setCollabLinkCopied(false), 2200);
    } else {
      pushToast("Couldn't copy the link — select it and copy manually.", "error");
    }
  }, [collabRoom, pushToast]);

  // Flush pending autosave when the tab is hidden.
  useEffect(() => {
    const flush = () => {
      if (!saveTimerRef.current) return;
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
      const snapshot = latestRef.current;
      if (snapshot) void saveBoard({ ...snapshot, savedAt: Date.now() }).catch(() => undefined);
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, []);

  const dismissWelcome = useCallback(() => {
    showWelcomeRef.current = false;
    setShowWelcome(false);
  }, []);

  const activateTool = useCallback((type: ToolType) => {
    const api = apiRef.current;
    if (!api) return;
    api.setActiveTool({ type } as never);
    activeToolRef.current = type;
    setActiveTool(type);
    focusCanvas();
  }, []);

  const handleUndo = useCallback(() => {
    sendUndoShortcut(false);
    focusCanvas();
  }, []);

  const handleRedo = useCallback(() => {
    sendUndoShortcut(true);
    focusCanvas();
  }, []);

  const adjustZoom = useCallback((factor: number) => {
    const api = apiRef.current;
    if (!api) return;
    const current = api.getAppState().zoom?.value ?? 1;
    const next = Math.min(4, Math.max(0.2, current * factor));
    api.updateScene({ appState: { zoom: { value: next } as never } as never });
    zoomRef.current = Math.round(next * 100);
    setZoomPercent(Math.round(next * 100));
  }, []);

  const fitToScreen = useCallback(() => {
    const api = apiRef.current;
    if (!api) return;
    const elements = api.getSceneElements();
    if (!elements.length) return;
    api.scrollToContent(elements, { fitToContent: true, animate: true, duration: 280 });
  }, []);

  const applyStyle = useCallback(
    (patch: StylePatch) => {
      const api = apiRef.current;
      if (!api) return;

      const appPatch: Record<string, unknown> = {};
      if (patch.stroke !== undefined) appPatch.currentItemStrokeColor = patch.stroke;
      if (patch.fill !== undefined) appPatch.currentItemBackgroundColor = patch.fill;
      if (patch.fillStyle !== undefined) appPatch.currentItemFillStyle = patch.fillStyle;
      if (patch.strokeWidth !== undefined) appPatch.currentItemStrokeWidth = patch.strokeWidth;
      if (patch.strokeStyle !== undefined) appPatch.currentItemStrokeStyle = patch.strokeStyle;
      if (patch.roughness !== undefined) appPatch.currentItemRoughness = patch.roughness;
      if (patch.edges !== undefined) appPatch.currentItemRoundness = patch.edges;
      if (patch.arrowType !== undefined) appPatch.currentItemArrowType = patch.arrowType;
      if (patch.startArrowhead !== undefined) {
        appPatch.currentItemStartArrowhead = patch.startArrowhead;
      }
      if (patch.endArrowhead !== undefined) {
        appPatch.currentItemEndArrowhead = patch.endArrowhead;
      }
      if (patch.fontFamily !== undefined) appPatch.currentItemFontFamily = patch.fontFamily;
      if (patch.fontSize !== undefined) appPatch.currentItemFontSize = patch.fontSize;

      const appState = api.getAppState();
      const selectedMap = (appState.selectedElementIds ?? {}) as Record<string, boolean>;
      const selectedIds = Object.keys(selectedMap).filter((id) => selectedMap[id]);
      const singleSelectedId = selectedIds.length === 1 ? selectedIds[0] : null;

      if (selectedIds.length === 0) {
        api.updateScene({ appState: appPatch as never });
        return;
      }

      const elements = api.getSceneElements();
      const affected = new Set(selectedIds);
      for (const el of elements) {
        if (!affected.has(el.id)) continue;
        for (const bound of el.boundElements ?? []) {
          if (bound.type === "text") affected.add(bound.id);
        }
      }

      const linearTypes = ["arrow", "line", "freedraw"];
      const shapeTypes = ["rectangle", "diamond", "ellipse"];
      const edgeTypes = ["rectangle", "diamond", "ellipse", "image", "frame", "magicframe"];

      const nextElements = elements.map((el) => {
        if (!affected.has(el.id)) return el;
        const updates: Record<string, unknown> = {};
        const isShape = shapeTypes.includes(el.type);
        const isLinearLike = linearTypes.includes(el.type);

        if (patch.stroke !== undefined && el.type !== "image") {
          updates.strokeColor = patch.stroke;
        }
        if (patch.fill !== undefined && isShape) {
          updates.backgroundColor = patch.fill;
        }
        if (patch.fillStyle !== undefined && isShape) {
          updates.fillStyle = patch.fillStyle;
        }
        if (
          patch.strokeWidth !== undefined &&
          (isShape || el.type === "arrow" || el.type === "line" || el.type === "freedraw")
        ) {
          updates.strokeWidth = patch.strokeWidth;
        }
        if (patch.strokeStyle !== undefined && (isShape || isLinearLike)) {
          updates.strokeStyle = patch.strokeStyle;
        }
        if (patch.roughness !== undefined && (isShape || isLinearLike)) {
          updates.roughness = patch.roughness;
        }
        if (patch.edges !== undefined && edgeTypes.includes(el.type)) {
          updates.roundness =
            patch.edges === "round"
              ? { type: ROUNDNESS.ADAPTIVE_RADIUS }
              : null;
        }
        if (patch.arrowType !== undefined && el.type === "arrow") {
          const arrowEl = el as OrderedExcalidrawElement & {
            points?: readonly (readonly [number, number])[];
            elbowed?: boolean;
            fixedSegments?: unknown;
          };
          updates.roundness =
            patch.arrowType === "round"
              ? { type: ROUNDNESS.PROPORTIONAL_RADIUS }
              : null;
          updates.elbowed = patch.arrowType === "elbow";
          if ("fixedSegments" in el || patch.arrowType === "elbow") {
            updates.fixedSegments = null;
          }
          if (Array.isArray(arrowEl.points) && arrowEl.points.length > 1) {
            const points = arrowEl.points;
            const start = points[0];
            const end = points[points.length - 1];
            if (patch.arrowType === "elbow") {
              const dx = end[0] - start[0];
              const dy = end[1] - start[1];
              if (Math.abs(dx) >= Math.abs(dy)) {
                const midX = start[0] + dx / 2;
                updates.points = [start, [midX, start[1]], [midX, end[1]], end];
              } else {
                const midY = start[1] + dy / 2;
                updates.points = [start, [start[0], midY], [end[0], midY], end];
              }
            } else if (arrowEl.elbowed) {
              updates.points = [start, end];
              updates.fixedSegments = null;
            }
          }
        }
        if (el.type === "arrow") {
          if (patch.startArrowhead !== undefined) {
            updates.startArrowhead = patch.startArrowhead;
          }
          if (patch.endArrowhead !== undefined) {
            updates.endArrowhead = patch.endArrowhead;
          }
        }
        if (patch.fontSize !== undefined && el.type === "text") {
          updates.fontSize = patch.fontSize;
        }
        if (patch.fontFamily !== undefined && el.type === "text") {
          updates.fontFamily = patch.fontFamily;
        }

        if (Object.keys(updates).length === 0) return el;
        return newElementWith(el as never, updates as never, true) as unknown as OrderedExcalidrawElement;
      });

      // Re-measure labels after a font change so text wraps and centers cleanly.
      if (patch.fontSize !== undefined || patch.fontFamily !== undefined) {
        const updatedById = new Map(nextElements.map((el) => [el.id, el]));
        for (const id of Array.from(affected)) {
          const textEl = updatedById.get(id);
          if (!textEl || textEl.type !== "text") continue;
          const rawText = textEl as unknown as Record<string, unknown>;
          const containerId =
            typeof rawText.containerId === "string" ? rawText.containerId : null;
          let container = containerId ? updatedById.get(containerId) ?? null : null;
          const layout = measureTextElement(textEl, container);
          const textUpdates: Record<string, unknown> = {
            text: layout.text,
            width: layout.width,
            height: layout.height,
          };
          if (container) {
            let containerRaw = container as unknown as Record<string, unknown>;
            let containerWidth = Number(containerRaw.width ?? 0);
            let containerHeight = Number(containerRaw.height ?? 0);
            if (["rectangle", "diamond", "ellipse"].includes(String(containerRaw.type))) {
              const minWidth = Math.ceil(layout.width + 28);
              const minHeight = Math.ceil(layout.height + 24);
              if (minWidth > containerWidth || minHeight > containerHeight) {
                const nextWidth = Math.max(containerWidth, minWidth);
                const nextHeight = Math.max(containerHeight, minHeight);
                container = newElementWith(
                  container as never,
                  { width: nextWidth, height: nextHeight } as never,
                  true,
                ) as unknown as OrderedExcalidrawElement;
                updatedById.set(container.id, container);
                containerRaw = container as unknown as Record<string, unknown>;
                containerWidth = nextWidth;
                containerHeight = nextHeight;
              }
            }
            textUpdates.x =
              Number(containerRaw.x ?? 0) + (containerWidth - layout.width) / 2;
            textUpdates.y =
              Number(containerRaw.y ?? 0) + (containerHeight - layout.height) / 2;
            textUpdates.angle = Number(containerRaw.angle ?? 0);
          }
          const updatedText = newElementWith(
            textEl as never,
            textUpdates as never,
            true,
          ) as unknown as OrderedExcalidrawElement;
          updatedById.set(id, updatedText);
        }
        for (let index = 0; index < nextElements.length; index++) {
          const updated = updatedById.get(nextElements[index].id);
          if (updated) nextElements[index] = updated;
        }
      }

      api.updateScene({
        elements: nextElements,
        appState: appPatch as never,
        captureUpdate: CaptureUpdateAction.IMMEDIATELY,
      });

      // Keep point editing ready after switching an arrow between sharp / round / elbow.
      if (patch.arrowType !== undefined && singleSelectedId) {
        const targetId = singleSelectedId;
        window.setTimeout(() => {
          const latestApi = apiRef.current;
          if (!latestApi) return;
          const state = latestApi.getAppState() as unknown as {
            editingLinearElement?: { elementId?: string } | null;
            selectedElementIds?: Record<string, boolean>;
            activeTool?: { type?: string };
          };
          if (state.activeTool?.type !== "selection") return;
          const current = latestApi
            .getSceneElements()
            .find((el) => el.id === targetId && !el.isDeleted);
          if (!current || current.type !== "arrow" || current.locked) return;
          const map = state.selectedElementIds ?? {};
          const ids = Object.keys(map).filter((id) => map[id]);
          if (ids.length !== 1 || ids[0] !== targetId) return;
          const isElbow = "elbowed" in current && Boolean((current as { elbowed?: boolean }).elbowed);
          if (isElbow) {
            if (
              state.editingLinearElement &&
              state.editingLinearElement.elementId === targetId
            ) {
              latestApi.updateScene({
                appState: { editingLinearElement: null } as never,
                captureUpdate: CaptureUpdateAction.NEVER,
              });
            }
            return;
          }
          enterLinearPointEditor(latestApi, targetId);
        }, 0);
      }
    },
    [],
  );

  /* ------------------------------------------------------------------
     Right-click context menu
  ------------------------------------------------------------------ */

  const runContextCommand = useCallback(
    (command: ContextCommand) => {
      setContextMenu(null);
      const api = apiRef.current;
      if (!api) return;

      const execute = async () => {
        const allElements = api.getSceneElements();
        const appState = api.getAppState();
        const selectedMap = (appState.selectedElementIds ?? {}) as Record<string, boolean>;
        const selectedIdSet = new Set(
          Object.keys(selectedMap).filter((id) => selectedMap[id]),
        );
        const liveElements = allElements.filter((el) => !el.isDeleted);
        const selected = expandSelection(liveElements, selectedIdSet);
        const selectedIds = new Set(selected.map((el) => el.id));
        const primarySelected = liveElements.filter(
          (el) => selectedIdSet.has(el.id) && !isBoundTextOfSelection(el, selectedIdSet),
        );

        const selectionOnly = () => {
          if (selected.length > 0) return true;
          pushToast("Select something on the canvas first.", "default");
          return false;
        };

        switch (command) {
          case "copy":
          case "cut": {
            if (!selectionOnly()) return;
            const fragment = JSON.parse(
              JSON.stringify(selected),
            ) as OrderedExcalidrawElement[];
            clipboardRef.current = fragment;
            pasteCountRef.current = 0;
            const writePromise = writeSystemClipboardText(
              JSON.stringify({ type: "excalidraw/clipboard", elements: fragment }),
            );
            if (command === "cut") {
              const { elements: next } = deleteElementsFromScene(allElements, selectedIds);
              api.updateScene({
                elements: next,
                appState: {
                  selectedElementIds: {},
                  selectedGroupIds: {},
                  selectedLinearElement: null,
                  editingLinearElement: null,
                } as never,
                captureUpdate: CaptureUpdateAction.IMMEDIATELY,
              });
            }
            await writePromise;
            pushToast(
              command === "cut"
                ? `Cut ${selected.length} ${selected.length === 1 ? "element" : "elements"}.`
                : `Copied ${selected.length} ${selected.length === 1 ? "element" : "elements"}.`,
              "success",
            );
            return;
          }
          case "paste": {
            let fragment = clipboardRef.current;
            if (!fragment?.length) {
              try {
                const text = await navigator.clipboard.readText();
                const parsed = JSON.parse(text) as {
                  type?: string;
                  elements?: OrderedExcalidrawElement[];
                };
                if (parsed?.type === "excalidraw/clipboard" && Array.isArray(parsed.elements)) {
                  fragment = parsed.elements.filter(
                    (el) =>
                      el &&
                      typeof el === "object" &&
                      !el.isDeleted &&
                      typeof el.id === "string",
                  );
                }
              } catch {
                fragment = null;
              }
            }
            if (!fragment?.length) {
              pushToast("Nothing to paste yet. Copy an element first.", "default");
              return;
            }
            pasteCountRef.current += 1;
            const offset = 20 * pasteCountRef.current;
            const { clones } = cloneFragment(fragment, offset, offset);
            const cloneIds = new Set(clones.map((el) => el.id));
            api.updateScene({
              elements: [...allElements, ...clones],
              appState: {
                selectedElementIds: selectionForClones(clones, cloneIds),
                selectedGroupIds: {},
                selectedLinearElement: null,
                editingLinearElement: null,
              } as never,
              captureUpdate: CaptureUpdateAction.IMMEDIATELY,
            });
            pushToast(
              `Pasted ${clones.length} ${clones.length === 1 ? "element" : "elements"}.`,
              "success",
            );
            return;
          }
          case "wrap-frame": {
            if (!selectionOnly()) return;
            const [minX, minY, maxX, maxY] = getCommonBounds(selected as never);
            const padding = 40;
            const [frameEl] = convertToExcalidrawElements(
              [
                {
                  type: "frame",
                  children: [],
                  name: "Frame",
                  x: minX - padding,
                  y: minY - padding,
                  width: Math.max(120, maxX - minX + padding * 2),
                  height: Math.max(80, maxY - minY + padding * 2),
                },
              ] as never,
              { regenerateIds: true },
            );
            if (!frameEl) return;
            const frameId = frameEl.id;
            const next = allElements.map((el) =>
              selectedIds.has(el.id) && !el.isDeleted
                ? (newElementWith(
                    el as never,
                    { frameId } as never,
                    true,
                  ) as unknown as OrderedExcalidrawElement)
                : el,
            );
            next.push(frameEl);
            api.updateScene({
              elements: next,
              appState: {
                selectedElementIds: { [frameId]: true },
                selectedGroupIds: {},
                selectedLinearElement: null,
                editingLinearElement: null,
              } as never,
              captureUpdate: CaptureUpdateAction.IMMEDIATELY,
            });
            pushToast("Wrapped selection in a frame.", "success");
            return;
          }
          case "copy-png":
          case "copy-svg": {
            if (!selectionOnly()) return;
            const type = command === "copy-png" ? "png" : "svg";
            try {
              await exportToClipboard({
                elements: selected as never,
                appState: {
                  ...appState,
                  exportBackground: true,
                  viewBackgroundColor: appState.viewBackgroundColor,
                } as never,
                files: api.getFiles(),
                type,
              });
              pushToast(
                type === "png"
                  ? "Copied PNG image to clipboard."
                  : "Copied SVG image to clipboard.",
                "success",
              );
            } catch {
              pushToast(
                `Couldn't copy ${type.toUpperCase()} — check your browser's clipboard permission.`,
                "error",
              );
            }
            return;
          }
          case "copy-text": {
            if (!selectionOnly()) return;
            const text = getTextFromElements(selected as never, "\n").trim();
            if (!text) {
              pushToast("No text to copy — select a text element.", "default");
              return;
            }
            const ok = await writeSystemClipboardText(text);
            pushToast(
              ok ? "Copied text to clipboard." : "Couldn't copy text — clipboard is unavailable.",
              ok ? "success" : "error",
            );
            return;
          }
          case "copy-styles": {
            if (!selectionOnly()) return;
            styleClipboardRef.current = extractStyle(selected[0]);
            setHasStyleClipboard(true);
            pushToast("Style copied.", "success");
            return;
          }
          case "paste-styles": {
            const style = styleClipboardRef.current;
            if (!style) {
              pushToast("Copy a style first.", "default");
              return;
            }
            if (!selectionOnly()) return;
            const next = allElements.map((el) => {
              if (!selectedIds.has(el.id) || el.isDeleted) return el;
              const updates = buildStyleUpdates(el, style);
              if (!Object.keys(updates).length) return el;
              return newElementWith(
                el as never,
                updates as never,
                true,
              ) as unknown as OrderedExcalidrawElement;
            });
            api.updateScene({
              elements: next,
              captureUpdate: CaptureUpdateAction.IMMEDIATELY,
            });
            pushToast("Style pasted.", "success");
            return;
          }
          case "group": {
            if (!selectionOnly()) return;
            if (primarySelected.length < 2) {
              pushToast("Select two or more elements to group.", "default");
              return;
            }
            const groupId = makeElementId();
            const next = allElements.map((el) =>
              selectedIds.has(el.id) && !el.isDeleted
                ? (newElementWith(
                    el as never,
                    { groupIds: [...el.groupIds, groupId] } as never,
                    true,
                  ) as unknown as OrderedExcalidrawElement)
                : el,
            );
            api.updateScene({
              elements: next,
              captureUpdate: CaptureUpdateAction.IMMEDIATELY,
            });
            pushToast("Grouped selection.", "success");
            return;
          }
          case "ungroup": {
            if (!selectionOnly()) return;
            const next = allElements.map((el) => {
              if (!selectedIds.has(el.id) || el.isDeleted || !el.groupIds?.length) return el;
              return newElementWith(
                el as never,
                { groupIds: el.groupIds.slice(0, -1) } as never,
                true,
              ) as unknown as OrderedExcalidrawElement;
            });
            api.updateScene({
              elements: next,
              captureUpdate: CaptureUpdateAction.IMMEDIATELY,
            });
            pushToast("Ungrouped selection.", "success");
            return;
          }
          case "bring-front":
          case "bring-forward":
          case "send-backward":
          case "send-back": {
            if (!selectionOnly()) return;
            const mode: ReorderMode =
              command === "bring-front"
                ? "front"
                : command === "bring-forward"
                  ? "forward"
                  : command === "send-backward"
                    ? "backward"
                    : "back";
            api.updateScene({
              elements: reorderElements(allElements, selectedIds, mode),
              captureUpdate: CaptureUpdateAction.IMMEDIATELY,
            });
            return;
          }
          case "duplicate": {
            if (!selectionOnly()) return;
            const { clones } = cloneFragment(selected, 20, 20);
            const cloneIds = new Set(clones.map((el) => el.id));
            api.updateScene({
              elements: [...allElements, ...clones],
              appState: {
                selectedElementIds: selectionForClones(clones, cloneIds),
                selectedGroupIds: {},
                selectedLinearElement: null,
                editingLinearElement: null,
              } as never,
              captureUpdate: CaptureUpdateAction.IMMEDIATELY,
            });
            pushToast(
              `Duplicated ${selected.length} ${selected.length === 1 ? "element" : "elements"}.`,
              "success",
            );
            return;
          }
          case "lock": {
            if (!selectionOnly()) return;
            const allLocked =
              primarySelected.length > 0 && primarySelected.every((el) => el.locked);
            const nextLocked = !allLocked;
            const next = allElements.map((el) =>
              selectedIds.has(el.id) && !el.isDeleted
                ? (newElementWith(
                    el as never,
                    { locked: nextLocked } as never,
                    true,
                  ) as unknown as OrderedExcalidrawElement)
                : el,
            );
            api.updateScene({
              elements: next,
              appState: {
                selectedLinearElement: nextLocked ? null : appState.selectedLinearElement,
                ...(nextLocked ? { editingLinearElement: null } : {}),
              } as never,
              captureUpdate: CaptureUpdateAction.IMMEDIATELY,
            });
            pushToast(
              nextLocked ? "Locked selection." : "Unlocked selection.",
              "success",
            );
            return;
          }
          case "delete": {
            if (!selectionOnly()) return;
            const { elements: next } = deleteElementsFromScene(allElements, selectedIds);
            api.updateScene({
              elements: next,
              appState: {
                selectedElementIds: {},
                selectedGroupIds: {},
                selectedLinearElement: null,
                editingLinearElement: null,
              } as never,
              captureUpdate: CaptureUpdateAction.IMMEDIATELY,
            });
            return;
          }
          case "select-all": {
            const ids: Record<string, boolean> = {};
            for (const el of liveElements) ids[el.id] = true;
            api.updateScene({
              appState: {
                selectedElementIds: ids,
                selectedGroupIds: {},
                selectedLinearElement: null,
                editingLinearElement: null,
              } as never,
            });
            return;
          }
          case "fit": {
            fitToScreen();
            return;
          }
          case "export": {
            setExportOpen(true);
            return;
          }
        }
      };

      void execute()
        .catch(() => {
          pushToast("That action couldn't be completed. Please try again.", "error");
        })
        .finally(() => {
          if (command === "export") return;
          if (document.querySelector(".inko-modal, .board-drawer")) return;
          focusCanvas();
        });
    },
    [fitToScreen, pushToast],
  );

  const handleContextMenu = useCallback((event: ReactMouseEvent<HTMLDivElement>) => {
    const target = event.target instanceof HTMLElement ? event.target : null;
    if (!target) return;

    // Leave native text editing menus alone inside inputs and the canvas text editor.
    if (
      target.closest(
        "input, textarea, select, [contenteditable='true'], .excalidraw-wysiwyg",
      )
    ) {
      return;
    }

    event.preventDefault();

    if (
      target.closest(
        ".onboarding, .board-drawer, .inko-modal, .inko-overlay, .share-popover, .props-sidebar, .tool-dock, .corner-controls, .canvas-top-right, .canvas-menu-btn, .inko-toast, .inko-ctx",
      )
    ) {
      return;
    }
    if (!target.closest(".inko-canvas-wrap")) return;
    if (showWelcomeRef.current) return;

    const { clientX, clientY } = event;
    // Let the engine finish any selection update it performs for the right-click.
    window.setTimeout(() => {
      const api = apiRef.current;
      if (!api) return;
      const appState = api.getAppState();
      const selectedMap = (appState.selectedElementIds ?? {}) as Record<string, boolean>;
      const selectedIdSet = new Set(
        Object.keys(selectedMap).filter((id) => selectedMap[id]),
      );
      const liveElements = api.getSceneElements().filter((el) => !el.isDeleted);
      const expanded = expandSelection(liveElements, selectedIdSet);
      const primarySelected = liveElements.filter(
        (el) => selectedIdSet.has(el.id) && !isBoundTextOfSelection(el, selectedIdSet),
      );

      setContextMenu({
        x: clientX,
        y: clientY,
        rawX: clientX,
        rawY: clientY,
        hasSelection: expanded.length > 0,
        selectedCount: primarySelected.length,
        canGroup: primarySelected.length >= 2,
        canUngroup: expanded.some((el) => el.groupIds?.length > 0),
        allLocked: primarySelected.length > 0 && primarySelected.every((el) => el.locked),
        hasText: expanded.some(
          (el) =>
            el.type === "text" &&
            Boolean(String((el as { text?: string }).text ?? "").trim()),
        ),
        arrangeOpen: false,
      });
    }, 0);
  }, []);

  const contextMenuOpen = contextMenu !== null;

  // Keep the context menu inside the viewport, even when its Arrange list expands.
  useLayoutEffect(() => {
    if (!contextMenu) return;
    const node = contextMenuRef.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    const margin = 8;
    const x = Math.max(margin, Math.min(contextMenu.rawX, window.innerWidth - rect.width - margin));
    const y = Math.max(margin, Math.min(contextMenu.rawY, window.innerHeight - rect.height - margin));
    if (Math.abs(x - contextMenu.x) > 0.5 || Math.abs(y - contextMenu.y) > 0.5) {
      setContextMenu((prev) => (prev ? { ...prev, x, y } : prev));
    }
  }, [contextMenu]);

  // Dismiss on outside press, Escape, blur, resize, or when another surface opens.
  useEffect(() => {
    if (!contextMenuOpen) return;
    if (drawerOpen || exportOpen || aboutOpen || confirmNewOpen) {
      setContextMenu(null);
      return;
    }
    const onPointerDown = (event: PointerEvent) => {
      const node = contextMenuRef.current;
      if (node && event.target instanceof Node && node.contains(event.target)) return;
      setContextMenu(null);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setContextMenu(null);
      }
    };
    const close = () => setContextMenu(null);
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("blur", close);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("blur", close);
      window.removeEventListener("resize", close);
    };
  }, [contextMenuOpen, drawerOpen, exportOpen, aboutOpen, confirmNewOpen]);

  const handleTitleChange = useCallback(
    (value: string) => {
      setTitle(value);
      titleRef.current = value;
      const snapshot = buildLiveSnapshot();
      if (snapshot) queueSave(snapshot);
      scheduleCollabPublish(160);
    },
    [buildLiveSnapshot, queueSave, scheduleCollabPublish],
  );

  const handleTitleBlur = useCallback(() => {
    if (titleRef.current.trim()) return;
    setTitle(DEFAULT_TITLE);
    titleRef.current = DEFAULT_TITLE;
    const snapshot = buildLiveSnapshot();
    if (snapshot) queueSave(snapshot);
    scheduleCollabPublish(160);
  }, [buildLiveSnapshot, queueSave, scheduleCollabPublish]);

  const resetWorkspace = useCallback(() => {
    const api = apiRef.current;
    if (!api) return;
    if (collabRoomRef.current) leaveCollabSession({ silent: true });
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    latestRef.current = null;
    fingerprintRef.current = null;
    hasContentRef.current = false;
    countRef.current = 0;
    void clearBoard();
    setElementCount(0);
    setSaveStatus("saved");
    setConfirmNewOpen(false);
    setDrawerOpen(false);
    titleRef.current = DEFAULT_TITLE;
    setTitle(DEFAULT_TITLE);
    showWelcomeRef.current = true;
    setShowWelcome(true);
    activeToolRef.current = "selection";
    setActiveTool("selection");
    api.history.clear();
    api.updateScene({
      elements: [],
      appState: {
        ...NEW_APP_STATE,
        theme: themeRef.current,
        scrollX: 0,
        scrollY: 0,
      } as never,
      captureUpdate: CaptureUpdateAction.NEVER,
    });
  }, [leaveCollabSession]);

  const requestNewBoard = useCallback(() => {
    if (hasContentRef.current) {
      setDrawerOpen(false);
      setConfirmNewOpen(true);
    } else {
      resetWorkspace();
    }
  }, [resetWorkspace]);

  const startBlank = useCallback(() => {
    dismissWelcome();
    activateTool("selection");
    pushToast("Blank canvas ready — pick a tool above.", "default");
  }, [activateTool, dismissWelcome, pushToast]);

  // Warm the hand-drawn font so the first sample/label measurements are accurate.
  useEffect(() => {
    if (typeof document === "undefined" || !("fonts" in document)) return;
    void document.fonts.load('20px "Excalifont"').catch(() => undefined);
  }, []);

  const loadSample = useCallback(() => {
    const api = apiRef.current;
    if (!api) return;
    const mountSample = () => {
      const elements = createSampleBoard();
      if (collabRoomRef.current) leaveCollabSession({ silent: true });
      titleRef.current = "Inko sample board";
      setTitle("Inko sample board");
      dismissWelcome();
      setDrawerOpen(false);
      activeToolRef.current = "selection";
      setActiveTool("selection");
      api.updateScene({
        elements,
        appState: {
          showWelcomeScreen: false,
          viewBackgroundColor: LIGHT_PAPER,
          theme: themeRef.current,
        } as never,
        captureUpdate: CaptureUpdateAction.IMMEDIATELY,
      });
      window.setTimeout(() => {
        try {
          api.scrollToContent(elements, { fitToContent: true, animate: true, duration: 280 });
        } catch {
          // Fitting is only a convenience; the board is already loaded.
        }
      }, 80);
      pushToast("Sample board loaded. Try dragging a shape!", "success");
    };

    if (document.fonts?.check('20px "Excalifont"')) {
      mountSample();
    } else {
      void document.fonts
        .load('20px "Excalifont"')
        .then(mountSample)
        .catch(mountSample);
    }
  }, [dismissWelcome, leaveCollabSession, pushToast]);

  // Honor /app?sample=1 on a first visit without touching an existing saved board.
  useEffect(() => {
    if (!ready || !pendingSampleRef.current) return;
    pendingSampleRef.current = false;
    const timer = window.setTimeout(() => loadSample(), 60);
    return () => window.clearTimeout(timer);
  }, [ready, loadSample]);

  const openFilePicker = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleFileInputChange = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const input = event.currentTarget;
      const file = input.files?.[0];
      input.value = "";
      if (!file) return;
      const api = apiRef.current;
      if (!api) return;
      try {
        if (file.size > 40 * 1024 * 1024) throw new Error("Board file is too large");
        const restored = await loadFromBlob(file, api.getAppState(), api.getSceneElements());
        if (collabRoomRef.current) leaveCollabSession({ silent: true });
        api.addFiles(Object.values(restored.files));
        api.updateScene({
          elements: restored.elements,
          appState: {
            ...restored.appState,
            showWelcomeScreen: false,
            theme: themeRef.current,
            viewBackgroundColor:
              typeof restored.appState.viewBackgroundColor === "string"
                ? restored.appState.viewBackgroundColor
                : LIGHT_PAPER,
          } as never,
          captureUpdate: CaptureUpdateAction.IMMEDIATELY,
        });
        const nextTitle = file.name.replace(/\.(excalidraw|inko|json)$/i, "") || "Imported board";
        titleRef.current = nextTitle;
        setTitle(nextTitle);
        dismissWelcome();
        setDrawerOpen(false);
        activeToolRef.current = "selection";
        setActiveTool("selection");
        api.setActiveTool({ type: "selection" });
        window.setTimeout(() => {
          try {
            api.scrollToContent(restored.elements, {
              fitToContent: true,
              animate: true,
              duration: 280,
            });
          } catch {
            // Optional convenience.
          }
        }, 80);
        pushToast(`Opened ${file.name}`, "success");
      } catch {
        pushToast("Couldn't open that file. Choose an Inko or Excalidraw board.", "error");
      }
    },
    [dismissWelcome, leaveCollabSession, pushToast],
  );

  const handleImageInputChange = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const input = event.currentTarget;
      const file = input.files?.[0];
      input.value = "";
      if (!file) return;
      const api = apiRef.current;
      if (!api) return;
      if (!file.type.startsWith("image/")) {
        pushToast("Choose an image file to place on the canvas.", "error");
        return;
      }
      try {
        const dataURL = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error("Could not read image"));
          reader.readAsDataURL(file);
        });
        const image = new window.Image();
        image.src = dataURL;
        await new Promise<void>((resolve, reject) => {
          image.onload = () => resolve();
          image.onerror = () => reject(new Error("Could not load image"));
        });
        const ratio = Math.min(1, 460 / image.naturalWidth, 360 / image.naturalHeight);
        const width = Math.max(40, Math.round(image.naturalWidth * ratio));
        const height = Math.max(40, Math.round(image.naturalHeight * ratio));
        const fileId = `inko-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        const appState = api.getAppState();
        const center = viewportCoordsToSceneCoords(
          { clientX: appState.width / 2, clientY: appState.height / 2 },
          appState,
        );
        api.addFiles([
          {
            id: fileId as never,
            dataURL: dataURL as never,
            mimeType: file.type as never,
            created: Date.now(),
            lastRetrieved: Date.now(),
          },
        ]);
        const [element] = convertToExcalidrawElements(
          [
            {
              type: "image",
              x: center.x - width / 2,
              y: center.y - height / 2,
              width,
              height,
              fileId,
            },
          ] as never,
          { regenerateIds: true },
        );
        const nextElements = [...api.getSceneElements(), element];
        api.updateScene({
          elements: nextElements,
          appState: {
            selectedElementIds: { [element.id]: true },
          } as never,
          captureUpdate: CaptureUpdateAction.IMMEDIATELY,
        });
        api.setActiveTool({ type: "selection" });
        activeToolRef.current = "selection";
        setActiveTool("selection");
        dismissWelcome();
        pushToast("Image added to the canvas.", "success");
      } catch {
        pushToast("Couldn't add that image. Try a PNG, JPG, or WebP.", "error");
      }
    },
    [dismissWelcome, pushToast],
  );

  const setThemeMode = useCallback((next: Theme) => {
    const api = apiRef.current;
    themeRef.current = next;
    setTheme(next);
    document.documentElement.classList.toggle("inko-theme-dark", next === "dark");
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", next === "dark" ? "#0b1220" : "#f7f9fd");
    if (api) {
      api.updateScene({
        appState: { theme: next } as never,
        captureUpdate: CaptureUpdateAction.NEVER,
      });
    }
  }, []);

  const setPaper = useCallback(
    (color: string) => {
      const api = apiRef.current;
      if (!api) return;
      api.updateScene({ appState: { viewBackgroundColor: color } as never });
    },
    [],
  );

  const handleExport = useCallback(
    async (format: ExportFormat) => {
      const api = apiRef.current;
      if (!api) return;
      const elements = api.getSceneElements().filter((el) => !el.isDeleted);
      if (elements.length === 0) {
        pushToast("Draw something first, then export it.", "error");
        return;
      }
      setExporting(format);
      const base = fileBase(titleRef.current);
      try {
        const appState = api.getAppState();
        const files = api.getFiles();
        if (format === "png") {
          const blob = await exportToBlob({
            elements: elements as never,
            appState: {
              ...appState,
              exportBackground: true,
              viewBackgroundColor: appState.viewBackgroundColor,
            } as never,
            files,
            mimeType: "image/png",
            exportPadding: 32,
            getDimensions: (width: number, height: number) => ({ width, height, scale: 2 }),
          });
          triggerDownload(blob, `${base}.png`);
        } else if (format === "svg") {
          const svg = await exportToSvg({
            elements: elements as never,
            appState: { ...appState, exportBackground: true } as never,
            files,
            exportPadding: 32,
          });
          const text = new XMLSerializer().serializeToString(svg);
          triggerDownload(new Blob([text], { type: "image/svg+xml" }), `${base}.svg`);
        } else {
          const json = serializeAsJSON(
            elements as never,
            { ...appState, name: titleRef.current.trim() || DEFAULT_TITLE },
            files,
            "local",
          );
          triggerDownload(new Blob([json], { type: "application/json" }), `${base}.excalidraw`);
        }
        setExporting(null);
        setExportOpen(false);
        pushToast(
          format === "json"
            ? "Board file saved to your downloads."
            : `${format.toUpperCase()} image saved to your downloads.`,
          "success",
        );
      } catch {
        setExporting(null);
        pushToast("Couldn't export that board. Please try again.", "error");
      }
    },
    [pushToast],
  );

  const refreshCloudBoards = useCallback(async () => {
    setCloudLoading(true);
    try {
      const response = await fetch("/api/boards", { cache: "no-store" });
      if (!response.ok) throw new Error("Could not load cloud boards");
      const data = (await response.json()) as { boards?: CloudSummary[] };
      setCloudBoards(Array.isArray(data.boards) ? data.boards : []);
    } catch {
      pushToast("Cloud boards are unavailable right now.", "error");
    } finally {
      setCloudLoading(false);
    }
  }, [pushToast]);

  const handleSaveToCloud = useCallback(async () => {
    const snapshot = buildLiveSnapshot();
    if (!snapshot) return;
    if (snapshot.elements.length === 0) {
      pushToast("Draw something first, then save it to the cloud.", "error");
      return;
    }
    setCloudSaving(true);
    try {
      const response = await fetch("/api/boards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: snapshot.title,
          elements: snapshot.elements,
          appState: snapshot.appState,
          files: snapshot.files,
        }),
      });
      if (!response.ok) throw new Error("Cloud save failed");
      const data = (await response.json()) as { board?: { title?: string } };
      pushToast(`Saved “${data.board?.title ?? snapshot.title}” to cloud.`, "success");
      await refreshCloudBoards();
    } catch {
      pushToast("Couldn't save to cloud. Check the server and try again.", "error");
    } finally {
      setCloudSaving(false);
    }
  }, [buildLiveSnapshot, pushToast, refreshCloudBoards]);

  const openCloudBoard = useCallback(
    async (id: string) => {
      const api = apiRef.current;
      if (!api) return;
      setCloudOpeningId(id);
      try {
        const response = await fetch(`/api/boards/${id}`, { cache: "no-store" });
        if (!response.ok) throw new Error("Could not load board");
        const data = (await response.json()) as {
          board?: {
            title?: string;
            elements?: unknown[];
            appState?: Record<string, unknown>;
            files?: Record<string, unknown>;
          };
        };
        const board = data.board;
        if (!board?.elements) throw new Error("Board missing");
        const file = new Blob(
          [
            JSON.stringify({
              type: "excalidraw",
              version: 2,
              source: window.location.origin,
              elements: board.elements,
              appState: board.appState ?? {},
              files: board.files ?? {},
            }),
          ],
          { type: "application/json" },
        );
        const restored = await loadFromBlob(file, api.getAppState(), api.getSceneElements());
        if (collabRoomRef.current) leaveCollabSession({ silent: true });
        api.addFiles(Object.values(restored.files));
        api.updateScene({
          elements: restored.elements,
          appState: {
            ...restored.appState,
            showWelcomeScreen: false,
            theme: themeRef.current,
            viewBackgroundColor:
              typeof restored.appState.viewBackgroundColor === "string"
                ? restored.appState.viewBackgroundColor
                : LIGHT_PAPER,
          } as never,
          captureUpdate: CaptureUpdateAction.IMMEDIATELY,
        });
        const nextTitle = board.title?.trim() || "Cloud board";
        titleRef.current = nextTitle;
        setTitle(nextTitle);
        dismissWelcome();
        setDrawerOpen(false);
        activeToolRef.current = "selection";
        setActiveTool("selection");
        api.setActiveTool({ type: "selection" });
        window.setTimeout(() => {
          try {
            api.scrollToContent(restored.elements, {
              fitToContent: true,
              animate: true,
              duration: 280,
            });
          } catch {
            // Optional convenience.
          }
        }, 80);
        pushToast(`Opened “${nextTitle}” from cloud.`, "success");
      } catch {
        pushToast("Couldn't open that cloud board.", "error");
      } finally {
        setCloudOpeningId(null);
      }
    },
    [dismissWelcome, leaveCollabSession, pushToast],
  );

  // Load the cloud list whenever the cloud view opens.
  useEffect(() => {
    if (drawerOpen && drawerView === "cloud") void refreshCloudBoards();
  }, [drawerOpen, drawerView, refreshCloudBoards]);

  // Global shortcuts: undo handled by Excalidraw, file/export helpers handled by Inko.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        // Escape inside the canvas text editor belongs to Excalidraw (finish editing).
        if (event.target instanceof Element && event.target.closest(".excalidraw-wysiwyg")) {
          return;
        }
        if (exportOpen) {
          event.preventDefault();
          event.stopPropagation();
          setExportOpen(false);
        } else if (aboutOpen) {
          event.preventDefault();
          event.stopPropagation();
          setAboutOpen(false);
        } else if (confirmNewOpen) {
          event.preventDefault();
          event.stopPropagation();
          setConfirmNewOpen(false);
        } else if (collabOpen) {
          event.preventDefault();
          event.stopPropagation();
          setCollabOpen(false);
        } else if (drawerOpen) {
          event.preventDefault();
          event.stopPropagation();
          setDrawerOpen(false);
        } else if (sidebarOpen) {
          event.preventDefault();
          event.stopPropagation();
          setSidebarOpen(false);
        }
        return;
      }

      if (
        event.key === "?" &&
        !isTypingTarget(event.target) &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey
      ) {
        event.preventDefault();
        event.stopImmediatePropagation();
        setAboutOpen(true);
        return;
      }

      if ((event.metaKey || event.ctrlKey) && !event.altKey) {
        const key = event.key.toLowerCase();
        if (!event.shiftKey && key === "s") {
          event.preventDefault();
          event.stopImmediatePropagation();
          void handleExport("json");
        } else if (!event.shiftKey && key === "o") {
          event.preventDefault();
          event.stopImmediatePropagation();
          openFilePicker();
        } else if (event.shiftKey && key === "e") {
          event.preventDefault();
          event.stopImmediatePropagation();
          setExportOpen(true);
        }
      }
    };

    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [
    aboutOpen,
    collabOpen,
    confirmNewOpen,
    drawerOpen,
    exportOpen,
    handleExport,
    openFilePicker,
    sidebarOpen,
  ]);

  // Chrome entrance animation.
  useGSAP(
    () => {
      if (!ready) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
      tl.from(".canvas-menu-btn", { y: -14, opacity: 0, duration: 0.45 })
        .from(".canvas-top-right", { y: -14, opacity: 0, duration: 0.45 }, "-=0.35")
        .from(".tool-dock", { y: -14, opacity: 0, duration: 0.5 }, "-=0.35")
        .from(".corner-controls", { y: 14, opacity: 0, duration: 0.45 }, "-=0.35");
      return () => {
        tl.kill();
      };
    },
    { dependencies: [ready], scope: rootRef, revertOnUpdate: true },
  );

  // Onboarding card entrance.
  useGSAP(
    () => {
      if (!ready || !showWelcome) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
      tl.from(".onboarding__card", { y: 26, opacity: 0, scale: 0.97, duration: 0.55 })
        .from(".onboarding__mark", { y: 10, opacity: 0, duration: 0.4 }, "-=0.25")
        .from(".onboarding__title", { y: 14, opacity: 0, duration: 0.45 }, "-=0.2")
        .from(".onboarding__copy", { y: 12, opacity: 0, duration: 0.4 }, "-=0.25")
        .from(".onboarding__actions", { y: 14, opacity: 0, duration: 0.45 }, "-=0.2")
        .from(".onboarding__tips > *", { y: 8, opacity: 0, duration: 0.35, stagger: 0.05 }, "-=0.15");
      return () => {
        tl.kill();
      };
    },
    { dependencies: [ready, showWelcome], scope: rootRef, revertOnUpdate: true },
  );

  if (!ready || !initialData) return <BootScreen />;

  const statusLabel =
    saveStatus === "saving"
      ? "Saving…"
      : saveStatus === "error"
        ? "Couldn't save"
        : "All changes saved";

  const isMacPlatform =
    typeof navigator !== "undefined" &&
    /Mac|iPhone|iPad|iPod/i.test(`${navigator.platform ?? ""} ${navigator.userAgent ?? ""}`);
  const modKey = isMacPlatform ? "⌘" : "Ctrl+";
  const altKey = isMacPlatform ? "⌥" : "Alt+";
  const shiftKey = isMacPlatform ? "⇧" : "Shift+";

  const ctxItem = ({
    command,
    icon,
    label,
    shortcut,
    disabled,
    danger,
  }: {
    command: ContextCommand;
    icon: ReactNode;
    label: string;
    shortcut?: string;
    disabled?: boolean;
    danger?: boolean;
  }) => (
    <button
      type="button"
      role="menuitem"
      className={`inko-ctx__item${danger ? " is-danger" : ""}`}
      disabled={disabled}
      data-ctx-action={command}
      onClick={() => runContextCommand(command)}
    >
      <span className="inko-ctx__icon" aria-hidden="true">
        {icon}
      </span>
      <span className="inko-ctx__label">{label}</span>
      {shortcut ? <kbd className="inko-ctx__shortcut">{shortcut}</kbd> : null}
    </button>
  );

  const renderToolButton = (
    type: ToolType,
    label: string,
    icon: ReactNode,
    active: boolean,
    onClick?: () => void,
  ) => (
    <button
      type="button"
      className={`tool-btn${active ? " is-active" : ""}`}
      onClick={onClick ?? (() => activateTool(type))}
      aria-pressed={active}
      aria-label={label}
      title={label}
    >
      {icon}
      <span className="tool-btn__label">{label}</span>
    </button>
  );

  const shareLink =
    collabRoom && typeof window !== "undefined"
      ? `${window.location.origin}/app?room=${collabRoom}`
      : "";
  const submitJoinCode = () => {
    const room = normalizeRoomId(collabJoinCode);
    if (!isValidRoomId(room)) {
      pushToast("Room codes use 6–40 letters, numbers, or dashes.", "error");
      return;
    }
    if (startCollabSession(room)) setCollabJoinCode("");
  };
  const ownColor = colorFromIndex(collabColorIndex);
  const ownName = collabName.trim() || "Guest";

  // Arrange opens as a separate flyout panel to the side (flips left / falls back inline if cramped).
  const ctxViewportWidth = typeof window !== "undefined" ? window.innerWidth : 1440;
  const ctxMenuWidth = ctxViewportWidth <= 520 ? 262 : 278;
  const ctxSubmenuWidth = 216;
  const ctxSubmenuPlacement: "right" | "left" | "inline" = contextMenu
    ? contextMenu.x + ctxMenuWidth + 6 + ctxSubmenuWidth <= ctxViewportWidth - 8
      ? "right"
      : contextMenu.x - 6 - ctxSubmenuWidth >= 8
        ? "left"
        : "inline"
    : "right";

  const renderArrowheadIcon = (value: ArrowheadValue, side: "start" | "end") => {
    const atStart = side === "start";
    return (
      <svg viewBox="0 0 28 16" width="24" height="14" aria-hidden="true">
        <path
          d="M5 8H23"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        {value === "arrow" ? (
          <path
            d={atStart ? "M10.5 4L5.5 8L10.5 12" : "M17.5 4L22.5 8L17.5 12"}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : null}
        {value === "triangle" ? (
          <path
            d={atStart ? "M11 3.4L3.8 8L11 12.6Z" : "M17 3.4L24.2 8L17 12.6Z"}
            fill="currentColor"
            stroke="none"
          />
        ) : null}
        {value === "bar" ? (
          <path
            d={atStart ? "M6 3.6V12.4" : "M22 3.6V12.4"}
            fill="none"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        ) : null}
        {value === "dot" ? (
          <circle cx={atStart ? 6.2 : 21.8} cy="8" r="2.6" fill="currentColor" />
        ) : null}
      </svg>
    );
  };

  return (
    <div
      ref={rootRef}
      className={`inko-editor-root theme-${theme}`}
      data-save-status={saveStatus}
      onContextMenu={handleContextMenu}
    >
      <div className="inko-canvas-wrap">
        <Excalidraw
          excalidrawAPI={(api) => {
            apiRef.current = api;
            // Read-only diagnostic hook used by local end-to-end checks.
            (window as unknown as { __inkoApi?: ExcalidrawImperativeAPI }).__inkoApi = api;
          }}
          initialData={initialData}
          onChange={handleChange as never}
          onPointerUpdate={handleCollabPointer}
          isCollaborating={collabStatus === "connected"}
          theme={theme}
          UIOptions={UI_OPTIONS as never}
        />
      </div>

      {/* Top-left: properties sidebar toggle */}
      <button
        type="button"
        className={`canvas-menu-btn${sidebarOpen ? " is-open" : ""}`}
        onClick={() => setSidebarOpen((open) => !open)}
        aria-label="Toggle properties sidebar"
        aria-expanded={sidebarOpen}
        aria-controls="props-sidebar"
        title="Properties"
      >
        <PanelLeft size={19} strokeWidth={2} />
      </button>

      {/* Top-right: share, export, board menu */}
      <div className="canvas-top-right">
        <div className="mobile-history">
          <button type="button" className="floating-icon-btn" onClick={handleUndo} aria-label="Undo" title="Undo">
            <Undo2 size={17} strokeWidth={2} />
          </button>
          <button type="button" className="floating-icon-btn" onClick={handleRedo} aria-label="Redo" title="Redo">
            <Redo2 size={17} strokeWidth={2} />
          </button>
        </div>
        <button
          type="button"
          className={`floating-share${collabStatus === "connected" ? " is-live" : collabStatus === "connecting" || collabStatus === "reconnecting" ? " is-connecting" : ""}`}
          onClick={() => setCollabOpen((open) => !open)}
          aria-label="Share and collaborate"
          aria-expanded={collabOpen}
          title={
            collabStatus === "connected"
              ? `Live collaboration · ${collabPeers.length + 1} in room`
              : "Share & collaborate"
          }
        >
          <Share2 size={16} strokeWidth={2.1} />
          <span>{collabStatus === "connected" ? "Live" : "Share"}</span>
          {collabStatus === "connected" ? <i className="floating-share__dot" aria-hidden="true" /> : null}
        </button>
        <button
          type="button"
          className="floating-export"
          onClick={() => setExportOpen(true)}
          aria-label="Export board"
          title="Export board"
        >
          <Download size={16} strokeWidth={2.1} />
          <span>Export</span>
        </button>
        <button
          type="button"
          className="floating-icon-btn canvas-board-btn"
          onClick={() => {
            setDrawerView("menu");
            setDrawerOpen(true);
          }}
          aria-label="Open board menu"
          title="Board menu"
        >
          <Menu size={18} strokeWidth={2} />
        </button>
      </div>

      {/* Share & live collaboration panel */}
      {collabOpen ? (
        <>
          <div
            className="share-popover-backdrop"
            aria-hidden="true"
            onClick={() => setCollabOpen(false)}
          />
          <section className="share-popover" role="dialog" aria-label="Share and collaborate">
            <div className="share-head">
              <div>
                <span className="share-kicker">
                  <Users size={13} /> Live collaboration
                </span>
                <h2>
                  {collabRoom
                    ? collabStatus === "connected"
                      ? "You're live"
                      : collabStatus === "error"
                        ? "Connection lost"
                        : "Connecting…"
                    : "Work on this board together"}
                </h2>
              </div>
              <button
                type="button"
                className="share-close"
                onClick={() => setCollabOpen(false)}
                aria-label="Close share panel"
              >
                <X size={17} />
              </button>
            </div>

            {!collabRoom ? (
              <>
                <p className="share-copy">
                  Start a live room and share the link. Everyone in the room sees edits and
                  cursors in real time — no account needed.
                </p>
                <label className="share-field">
                  <span>Your display name</span>
                  <input
                    value={collabName}
                    onChange={(event) => handleCollabNameChange(event.target.value)}
                    maxLength={28}
                    placeholder="Guest"
                    aria-label="Display name"
                    spellCheck={false}
                  />
                </label>
                <button
                  type="button"
                  className="share-primary"
                  onClick={() => startCollabSession()}
                >
                  <Wifi size={16} /> Start live session
                </button>
                <div className="share-divider">
                  <span>or join with a room code</span>
                </div>
                <div className="share-join">
                  <input
                    value={collabJoinCode}
                    onChange={(event) => setCollabJoinCode(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        submitJoinCode();
                      }
                    }}
                    placeholder="inko-xxxxxxxx"
                    aria-label="Room code"
                    spellCheck={false}
                  />
                  <button type="button" onClick={submitJoinCode}>
                    Join
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className={`share-status is-${collabStatus}`} role="status" aria-live="polite">
                  {collabStatus === "connected" ? (
                    <Wifi size={15} />
                  ) : collabStatus === "error" ? (
                    <WifiOff size={15} />
                  ) : (
                    <Loader2 size={15} className="spin" />
                  )}
                  <div>
                    <strong>
                      {collabStatus === "connected"
                        ? "Live now"
                        : collabStatus === "connecting"
                          ? "Connecting to room…"
                          : collabStatus === "reconnecting"
                            ? "Reconnecting…"
                            : collabStatus === "error"
                              ? "Connection lost"
                              : "Not connected"}
                    </strong>
                    <small>
                      {collabStatus === "connected"
                        ? `${collabPeers.length + 1} ${collabPeers.length === 0 ? "person" : "people"} in room`
                        : `Room ${collabRoom}`}
                    </small>
                  </div>
                </div>
                <label className="share-field">
                  <span>Invite link</span>
                  <div className="share-link-row">
                    <input
                      readOnly
                      value={shareLink}
                      aria-label="Invite link"
                      onFocus={(event) => event.currentTarget.select()}
                    />
                    <button
                      type="button"
                      onClick={() => void copyCollabLink()}
                      aria-label="Copy invite link"
                    >
                      {collabLinkCopied ? <Check size={15} /> : <Link2 size={15} />}
                      {collabLinkCopied ? "Copied" : "Copy link"}
                    </button>
                  </div>
                </label>
                <label className="share-field">
                  <span>Shown to collaborators</span>
                  <input
                    value={collabName}
                    onChange={(event) => handleCollabNameChange(event.target.value)}
                    maxLength={28}
                    placeholder="Guest"
                    aria-label="Display name"
                    spellCheck={false}
                  />
                </label>
                <div className="share-people">
                  <div className="share-people__row">
                    <span
                      className="share-avatar"
                      style={{
                        background: ownColor.background,
                        borderColor: ownColor.stroke,
                        color: ownColor.stroke,
                      }}
                    >
                      {ownName.slice(0, 1).toUpperCase()}
                    </span>
                    <div>
                      <strong>
                        {ownName} <em>you</em>
                      </strong>
                      <small>Editing now</small>
                    </div>
                  </div>
                  {collabPeers.map((peer) => (
                    <div className="share-people__row" key={peer.id}>
                      <span
                        className="share-avatar"
                        style={{
                          background: peer.color.background,
                          borderColor: peer.color.stroke,
                          color: peer.color.stroke,
                        }}
                      >
                        {(peer.name || "G").slice(0, 1).toUpperCase()}
                      </span>
                      <div>
                        <strong>{peer.name}</strong>
                        <small>{peer.pointer ? "Moving around" : "Viewing"}</small>
                      </div>
                    </div>
                  ))}
                  {collabPeers.length === 0 ? (
                    <p className="share-empty">
                      Share the invite link to bring someone into this room.
                    </p>
                  ) : null}
                </div>
                <button
                  type="button"
                  className="share-leave"
                  onClick={() => leaveCollabSession()}
                >
                  <LogOut size={15} /> Leave live session
                </button>
              </>
            )}
          </section>
        </>
      ) : null}

      {/* Top toolbar */}
      <div className="tool-dock" role="toolbar" aria-label="Drawing tools">
        <button
          type="button"
          className={`tool-btn tool-btn--lock${selectionInfo.count > 0 && selectionInfo.allLocked ? " is-active" : ""}`}
          onClick={() => runContextCommand("lock")}
          disabled={selectionInfo.count === 0}
          aria-pressed={selectionInfo.count > 0 && selectionInfo.allLocked}
          aria-label={selectionInfo.count > 0 && selectionInfo.allLocked ? "Unlock selection" : "Lock selection"}
          title={
            selectionInfo.count === 0
              ? "Select an element to lock"
              : selectionInfo.allLocked
                ? "Unlock selection"
                : "Lock selection"
          }
        >
          {selectionInfo.count > 0 && selectionInfo.allLocked ? (
            <Unlock size={17} strokeWidth={1.9} />
          ) : (
            <Lock size={17} strokeWidth={1.9} />
          )}
        </button>
        {renderToolButton("hand", "Pan", <Hand size={18} strokeWidth={1.9} />, activeTool === "hand")}
        {renderToolButton("selection", "Select", <MousePointer2 size={18} strokeWidth={2} />, activeTool === "selection")}
        {renderToolButton("rectangle", "Rectangle", <Square size={18} strokeWidth={1.9} />, activeTool === "rectangle")}
        {renderToolButton("diamond", "Diamond", <Diamond size={18} strokeWidth={1.9} />, activeTool === "diamond")}
        {renderToolButton("ellipse", "Ellipse", <Circle size={18} strokeWidth={1.9} />, activeTool === "ellipse")}
        {renderToolButton("arrow", "Arrow", <ArrowUpRight size={18} strokeWidth={2} />, activeTool === "arrow")}
        {renderToolButton("line", "Line", <Slash size={18} strokeWidth={2} />, activeTool === "line")}
        {renderToolButton("freedraw", "Draw", <PenLine size={18} strokeWidth={1.9} />, activeTool === "freedraw")}
        {renderToolButton("text", "Text", <Type size={18} strokeWidth={2} />, activeTool === "text")}
        {renderToolButton(
          "selection",
          "Image",
          <ImageIcon size={18} strokeWidth={1.9} />,
          false,
          () => imageInputRef.current?.click(),
        )}
        {renderToolButton("eraser", "Erase", <Eraser size={18} strokeWidth={1.9} />, activeTool === "eraser")}
      </div>

      {/* Selection properties sidebar */}
      {sidebarOpen ? (
        <aside className="props-sidebar" id="props-sidebar" aria-label="Properties">
          <div className="props-head">
            <div>
              <strong>Properties</strong>
              <span>
                {selectionInfo.count > 0
                  ? `${selectionInfo.count} ${selectionInfo.count === 1 ? "element" : "elements"} selected`
                  : "Canvas defaults"}
              </span>
            </div>
            <button
              type="button"
              className="props-close"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close properties"
            >
              <X size={16} />
            </button>
          </div>
          <div className="props-scroll">
            <section className="prop-section">
              <span className="prop-label">Stroke</span>
              <div className="prop-swatches">
                {STROKE_COLORS.map((color) => (
                  <button
                    key={color.value}
                    type="button"
                    className={`prop-swatch${styleState.stroke.toLowerCase() === color.value.toLowerCase() ? " is-active" : ""}`}
                    style={{ background: color.value }}
                    onClick={() => applyStyle({ stroke: color.value })}
                    aria-label={color.name}
                    title={color.name}
                    aria-pressed={styleState.stroke.toLowerCase() === color.value.toLowerCase()}
                  />
                ))}
              </div>
            </section>

            <section className="prop-section">
              <span className="prop-label">Background</span>
              <div className="prop-swatches">
                {FILL_COLORS.map((color) => (
                  <button
                    key={color.value}
                    type="button"
                    className={`prop-swatch prop-swatch--fill${styleState.fill.toLowerCase() === color.value.toLowerCase() ? " is-active" : ""}${color.value === "transparent" ? " is-none" : ""}`}
                    style={{ background: color.value === "transparent" ? undefined : color.value }}
                    onClick={() => applyStyle({ fill: color.value })}
                    aria-label={color.name}
                    title={color.name}
                    aria-pressed={styleState.fill.toLowerCase() === color.value.toLowerCase()}
                  />
                ))}
              </div>
            </section>

            <section className="prop-section">
              <span className="prop-label">Fill</span>
              <div className="prop-options prop-options--compact">
                {FILL_STYLE_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    className={`prop-option${styleState.fillStyle === option.value ? " is-active" : ""}`}
                    onClick={() => applyStyle({ fillStyle: option.value })}
                    aria-label={option.label}
                    title={option.label}
                    aria-pressed={styleState.fillStyle === option.value}
                  >
                    <span className={`prop-fill-icon prop-fill-icon--${option.value}`} aria-hidden="true" />
                  </button>
                ))}
              </div>
            </section>

            <section className="prop-section">
              <span className="prop-label">Stroke width</span>
              <div className="prop-options prop-options--compact">
                {STROKE_WIDTHS.map((width) => (
                  <button
                    key={width.value}
                    type="button"
                    className={`prop-option${Number(styleState.strokeWidth) === width.value ? " is-active" : ""}`}
                    onClick={() => applyStyle({ strokeWidth: width.value })}
                    aria-label={`${width.label} stroke width`}
                    title={`${width.label} line`}
                    aria-pressed={Number(styleState.strokeWidth) === width.value}
                  >
                    <span className={`prop-line prop-line--${width.short.toLowerCase()}`} aria-hidden="true" />
                  </button>
                ))}
              </div>
            </section>

            <section className="prop-section">
              <span className="prop-label">Stroke style</span>
              <div className="prop-options prop-options--compact">
                {STROKE_STYLE_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    className={`prop-option${styleState.strokeStyle === option.value ? " is-active" : ""}`}
                    onClick={() => applyStyle({ strokeStyle: option.value })}
                    aria-label={option.label}
                    title={option.label}
                    aria-pressed={styleState.strokeStyle === option.value}
                  >
                    <span className={`prop-stroke-icon prop-stroke-icon--${option.value}`} aria-hidden="true" />
                  </button>
                ))}
              </div>
            </section>

            <section className="prop-section">
              <span className="prop-label">Sloppiness</span>
              <div className="prop-options prop-options--compact">
                {SLOPPINESS_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    className={`prop-option${Number(styleState.roughness) === option.value ? " is-active" : ""}`}
                    onClick={() => applyStyle({ roughness: option.value })}
                    aria-label={option.label}
                    title={option.label}
                    aria-pressed={Number(styleState.roughness) === option.value}
                  >
                    <svg viewBox="0 0 28 16" width="24" height="14" aria-hidden="true">
                      <path
                        d={
                          option.value === 0
                            ? "M3 9c4-1 8-1 12 0s7 1 10-1"
                            : option.value === 1
                              ? "M3 9c3-3 5 2 8-1s5-2 8 0 4 0 6-2"
                              : "M3 10c3-4 5 3 8-1s4-4 8-1 4 1 6-2"
                        }
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                      />
                    </svg>
                  </button>
                ))}
              </div>
            </section>

            <section className="prop-section">
              <span className="prop-label">Edges</span>
              <div className="prop-options prop-options--compact">
                {EDGE_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    className={`prop-option${styleState.edges === option.value ? " is-active" : ""}`}
                    onClick={() => applyStyle({ edges: option.value })}
                    aria-label={option.label}
                    title={option.label}
                    aria-pressed={styleState.edges === option.value}
                  >
                    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                      <rect
                        x="4"
                        y="4"
                        width="16"
                        height="16"
                        rx={option.value === "round" ? 6 : 1.5}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                      />
                    </svg>
                  </button>
                ))}
              </div>
            </section>

            <section className="prop-section">
              <span className="prop-label">Arrow type</span>
              <div className="prop-options prop-options--compact">
                {ARROW_TYPE_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    className={`prop-option${styleState.arrowType === option.value ? " is-active" : ""}`}
                    onClick={() => applyStyle({ arrowType: option.value })}
                    aria-label={option.label}
                    title={option.label}
                    aria-pressed={styleState.arrowType === option.value}
                  >
                    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                      <path
                        d={
                          option.value === "sharp"
                            ? "M5 19L19 5M11 5h8v8"
                            : option.value === "round"
                              ? "M5 19c0-8 6-14 14-14M12 5h7v7"
                              : "M5 19h7V9h7M15 6l4 3-4 3"
                        }
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </button>
                ))}
              </div>
            </section>

            <section className="prop-section">
              <span className="prop-label">Arrowheads</span>
              <div className="prop-arrowhead-row">
                <span className="prop-sublabel">Start</span>
                <div
                  className="prop-options prop-options--arrowheads"
                  role="group"
                  aria-label="Start arrowhead"
                >
                  {ARROWHEAD_OPTIONS.map((option) => (
                    <button
                      key={`start-${option.label}`}
                      type="button"
                      className={`prop-option prop-option--arrowhead${styleState.startArrowhead === option.value ? " is-active" : ""}`}
                      onClick={() => applyStyle({ startArrowhead: option.value })}
                      aria-label={`${option.label} start arrowhead`}
                      title={`Start: ${option.label}`}
                      aria-pressed={styleState.startArrowhead === option.value}
                    >
                      {renderArrowheadIcon(option.value, "start")}
                    </button>
                  ))}
                </div>
              </div>
              <div className="prop-arrowhead-row">
                <span className="prop-sublabel">End</span>
                <div
                  className="prop-options prop-options--arrowheads"
                  role="group"
                  aria-label="End arrowhead"
                >
                  {ARROWHEAD_OPTIONS.map((option) => (
                    <button
                      key={`end-${option.label}`}
                      type="button"
                      className={`prop-option prop-option--arrowhead${styleState.endArrowhead === option.value ? " is-active" : ""}`}
                      onClick={() => applyStyle({ endArrowhead: option.value })}
                      aria-label={`${option.label} end arrowhead`}
                      title={`End: ${option.label}`}
                      aria-pressed={styleState.endArrowhead === option.value}
                    >
                      {renderArrowheadIcon(option.value, "end")}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            <section className="prop-section">
              <span className="prop-label">Font family</span>
              <div className="prop-options">
                {FONT_FAMILY_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    className={`prop-option prop-option--font${Number(styleState.fontFamily) === option.value ? " is-active" : ""}`}
                    onClick={() => applyStyle({ fontFamily: option.value })}
                    aria-label={option.label}
                    title={option.label}
                    aria-pressed={Number(styleState.fontFamily) === option.value}
                  >
                    {option.value === FONT_FAMILY.Excalifont ? (
                      <PenLine size={16} strokeWidth={1.9} />
                    ) : option.value === FONT_FAMILY.Helvetica ? (
                      <span className="prop-font-glyph">A</span>
                    ) : (
                      <span className="prop-font-glyph prop-font-glyph--code">&lt;/&gt;</span>
                    )}
                  </button>
                ))}
              </div>
            </section>

            <section className="prop-section">
              <span className="prop-label">Font size</span>
              <div className="prop-options prop-options--compact">
                {FONT_SIZES.map((size) => (
                  <button
                    key={size.value}
                    type="button"
                    className={`prop-option prop-option--text${Number(styleState.fontSize) === size.value ? " is-active" : ""}`}
                    onClick={() => applyStyle({ fontSize: size.value })}
                    aria-label={size.label}
                    title={size.label}
                    aria-pressed={Number(styleState.fontSize) === size.value}
                  >
                    {size.short}
                  </button>
                ))}
              </div>
            </section>
          </div>
        </aside>
      ) : null}

      {/* Compact zoom, fit, undo and redo cluster */}
      <div className="corner-controls" role="toolbar" aria-label="Canvas controls">
        <button type="button" className="zoom-btn" onClick={() => adjustZoom(1 / 1.2)} aria-label="Zoom out" title="Zoom out">
          <Minus size={15} strokeWidth={2.2} />
        </button>
        <span className="zoom-value" aria-live="polite">
          {zoomPercent}%
        </span>
        <button type="button" className="zoom-btn" onClick={() => adjustZoom(1.2)} aria-label="Zoom in" title="Zoom in">
          <Plus size={15} strokeWidth={2.2} />
        </button>
        <span className="zoom-rule" aria-hidden="true" />
        <button type="button" className="zoom-btn" onClick={fitToScreen} aria-label="Fit board to screen" title="Fit board to screen">
          <Maximize2 size={15} strokeWidth={2} />
        </button>
        <span className="zoom-rule" aria-hidden="true" />
        <button type="button" className="zoom-btn" onClick={handleUndo} aria-label="Undo" title="Undo">
          <Undo2 size={15} strokeWidth={2} />
        </button>
        <button type="button" className="zoom-btn" onClick={handleRedo} aria-label="Redo" title="Redo">
          <Redo2 size={15} strokeWidth={2} />
        </button>
      </div>

      {/* Onboarding */}
      {showWelcome ? (
        <div className="onboarding">
          <div className="onboarding__glow" aria-hidden="true" />
          <div className="onboarding__card">
            <div className="onboarding__mark">
              <InkoMark size={64} title="Inko" />
            </div>
            <h1 className="onboarding__title">
              What will you <span>ink</span> today?
            </h1>
            <p className="onboarding__copy">
              Sketch a thought, map a flow, or untangle a plan. Pick a starting point — you can
              change your mind as you go.
            </p>
            <div className="onboarding__actions">
              <button type="button" className="onboarding__primary" onClick={startBlank}>
                <Plus size={17} strokeWidth={2.2} />
                Start with a blank canvas
              </button>
              <div className="onboarding__row">
                <button type="button" className="onboarding__secondary" onClick={loadSample}>
                  <Play size={14} fill="currentColor" strokeWidth={1.6} />
                  Explore a sample board
                </button>
                <button type="button" className="onboarding__secondary" onClick={openFilePicker}>
                  <FolderOpen size={15} strokeWidth={1.9} />
                  Open a file
                </button>
              </div>
            </div>
            <div className="onboarding__tips">
              <span>
                <MousePointer2 size={14} /> Pick a tool
              </span>
              <span>
                <PenLine size={14} /> Draw anywhere
              </span>
              <span>
                <Check size={14} /> Autosaves as you go
              </span>
            </div>
          </div>
        </div>
      ) : null}

      {/* Hidden inputs */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".excalidraw,.inko,application/json"
        className="inko-file-input"
        onChange={handleFileInputChange}
        tabIndex={-1}
        aria-hidden="true"
      />
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        className="inko-file-input"
        onChange={handleImageInputChange}
        tabIndex={-1}
        aria-hidden="true"
      />

      {/* Toast */}
      {toast ? (
        <div key={toast.id} className={`inko-toast is-${toast.tone}`} role="status" aria-live="polite">
          {toast.tone === "error" ? (
            <AlertCircle size={16} />
          ) : toast.tone === "success" ? (
            <CheckCircle2 size={16} />
          ) : (
            <Info size={16} />
          )}
          <span>{toast.message}</span>
        </div>
      ) : null}

      {/* Board drawer */}
      {drawerOpen ? (
        <>
          <div className="inko-overlay" onClick={() => setDrawerOpen(false)} aria-hidden="true" />
          <aside className="board-drawer" role="dialog" aria-modal="true" aria-label="Board menu">
            {drawerView === "menu" ? (
              <>
                <div className="drawer-head">
                  <div className="drawer-head__brand">
                    <InkoLogo size={36} caption="Local-first whiteboard" />
                  </div>
                  <button type="button" className="icon-btn" onClick={() => setDrawerOpen(false)} aria-label="Close menu">
                    <X size={18} />
                  </button>
                </div>

                <div className="drawer-board">
                  <input
                    className="drawer-title"
                    value={title}
                    onChange={(event) => handleTitleChange(event.target.value)}
                    onBlur={handleTitleBlur}
                    aria-label="Board title"
                    placeholder="Untitled board"
                    spellCheck={false}
                    maxLength={80}
                  />
                  <div
                    className={`drawer-save is-${saveStatus}`}
                    role="status"
                    aria-live="polite"
                    title="Changes autosave in this browser"
                  >
                    <span className="drawer-save__icon" aria-hidden="true">
                      {saveStatus === "saved" ? (
                        <Check size={11} strokeWidth={3.2} />
                      ) : saveStatus === "saving" ? (
                        <Loader2 size={11} className="spin" />
                      ) : (
                        <AlertCircle size={11} strokeWidth={2.4} />
                      )}
                    </span>
                    <span>{statusLabel}</span>
                  </div>
                </div>

                <button
                  type="button"
                  className="drawer-export"
                  onClick={() => {
                    setDrawerOpen(false);
                    setExportOpen(true);
                  }}
                >
                  <Download size={16} strokeWidth={2.1} />
                  Export board
                </button>

                <div className="drawer-section">
                  <span className="drawer-section__title">Board</span>
                  <button type="button" className="drawer-item" onClick={requestNewBoard}>
                    <span className="drawer-item__icon drawer-item__icon--blue">
                      <FilePlus2 size={17} />
                    </span>
                    <span className="drawer-item__copy">
                      <strong>New canvas</strong>
                      <small>Start fresh with a blank page</small>
                    </span>
                  </button>
                  <button type="button" className="drawer-item" onClick={openFilePicker}>
                    <span className="drawer-item__icon">
                      <FolderOpen size={17} />
                    </span>
                    <span className="drawer-item__copy">
                      <strong>Open a file</strong>
                      <small>Bring in an Inko or Excalidraw board</small>
                    </span>
                  </button>
                  <button type="button" className="drawer-item" onClick={() => void handleExport("json")}>
                    <span className="drawer-item__icon">
                      <Download size={17} />
                    </span>
                    <span className="drawer-item__copy">
                      <strong>Save a copy</strong>
                      <small>Download this board to your device</small>
                    </span>
                  </button>
                  <button type="button" className="drawer-item" onClick={() => void handleSaveToCloud()} disabled={cloudSaving}>
                    <span className="drawer-item__icon">
                      {cloudSaving ? <Loader2 size={17} className="spin" /> : <CloudUpload size={17} />}
                    </span>
                    <span className="drawer-item__copy">
                      <strong>{cloudSaving ? "Saving to cloud…" : "Save to cloud"}</strong>
                      <small>Store a snapshot through Inko&apos;s Next.js API</small>
                    </span>
                  </button>
                  <button
                    type="button"
                    className="drawer-item"
                    onClick={() => {
                      setDrawerView("cloud");
                    }}
                  >
                    <span className="drawer-item__icon">
                      <Cloud size={17} />
                    </span>
                    <span className="drawer-item__copy">
                      <strong>Cloud boards</strong>
                      <small>Open a snapshot saved on this server</small>
                    </span>
                    <ChevronLeft size={16} className="drawer-item__chevron drawer-item__chevron--left" />
                  </button>
                </div>

                <div className="drawer-section">
                  <span className="drawer-section__title">Appearance</span>
                  <div className="theme-switch" role="group" aria-label="Theme">
                    <button
                      type="button"
                      className={theme === "light" ? "is-active" : ""}
                      onClick={() => setThemeMode("light")}
                      aria-pressed={theme === "light"}
                    >
                      <Sun size={15} /> Light
                    </button>
                    <button
                      type="button"
                      className={theme === "dark" ? "is-active" : ""}
                      onClick={() => setThemeMode("dark")}
                      aria-pressed={theme === "dark"}
                    >
                      <Moon size={15} /> Dark
                    </button>
                  </div>
                  <div className="drawer-paper">
                    <span className="drawer-paper__label">Canvas paper</span>
                    <div className="paper-swatches">
                      {PAPER_SWATCHES.map((paper) => (
                        <button
                          key={paper.value}
                          type="button"
                          className={`paper-swatch${styleState.bg.toLowerCase() === paper.value.toLowerCase() ? " is-active" : ""}`}
                          style={{ background: paper.value }}
                          onClick={() => setPaper(paper.value)}
                          aria-label={paper.name}
                          title={paper.name}
                          aria-pressed={styleState.bg.toLowerCase() === paper.value.toLowerCase()}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <div className="drawer-foot">
                  <button
                    type="button"
                    className="drawer-foot__about"
                    onClick={() => {
                      setDrawerOpen(false);
                      setAboutOpen(true);
                    }}
                  >
                    <Info size={15} /> About Inko
                  </button>
                  <span>v0.2 · Next.js · ReactBits · GSAP</span>
                </div>
              </>
            ) : (
              <>
                <div className="drawer-head">
                  <button
                    type="button"
                    className="drawer-back"
                    onClick={() => setDrawerView("menu")}
                  >
                    <ChevronLeft size={16} /> Board
                  </button>
                  <button type="button" className="icon-btn" onClick={() => setDrawerOpen(false)} aria-label="Close menu">
                    <X size={18} />
                  </button>
                </div>
                <div className="cloud-head">
                  <span className="drawer-section__title">Cloud boards</span>
                  <h2>Saved through Inko&apos;s API.</h2>
                  <p>
                    Snapshots live in this Next.js app&apos;s local data folder. Great for moving
                    between browsers on the same machine — swap in a database for production.
                  </p>
                  <button type="button" className="cloud-save" onClick={() => void handleSaveToCloud()} disabled={cloudSaving}>
                    {cloudSaving ? <Loader2 size={15} className="spin" /> : <CloudUpload size={15} />}
                    {cloudSaving ? "Saving current board…" : "Save current board to cloud"}
                  </button>
                </div>
                <div className="cloud-list">
                  <div className="cloud-list__head">
                    <span>{cloudBoards.length} saved {cloudBoards.length === 1 ? "board" : "boards"}</span>
                    <button type="button" className="cloud-refresh" onClick={() => void refreshCloudBoards()} aria-label="Refresh cloud boards">
                      <RefreshCw size={14} className={cloudLoading ? "spin" : ""} /> Refresh
                    </button>
                  </div>
                  {cloudLoading && cloudBoards.length === 0 ? (
                    <div className="cloud-empty">
                      <Loader2 size={18} className="spin" /> Looking for boards…
                    </div>
                  ) : cloudBoards.length === 0 ? (
                    <div className="cloud-empty">
                      <Cloud size={20} />
                      <strong>No cloud boards yet</strong>
                      <span>Save the current canvas and it will appear here.</span>
                    </div>
                  ) : (
                    cloudBoards.map((board) => (
                      <article className="cloud-card" key={board.id}>
                        <div>
                          <strong>{board.title}</strong>
                          <span>
                            {formatBoardDate(board.updatedAt)} · {board.elementCount}{" "}
                            {board.elementCount === 1 ? "element" : "elements"}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => void openCloudBoard(board.id)}
                          disabled={cloudOpeningId === board.id}
                        >
                          {cloudOpeningId === board.id ? (
                            <Loader2 size={14} className="spin" />
                          ) : (
                            <FolderOpen size={14} />
                          )}
                          Open
                        </button>
                      </article>
                    ))
                  )}
                </div>
              </>
            )}
          </aside>
        </>
      ) : null}

      {/* Export modal */}
      {exportOpen ? (
        <div
          className="inko-overlay inko-overlay--modal"
          onClick={(event) => {
            if (event.target === event.currentTarget) setExportOpen(false);
          }}
        >
          <section className="inko-modal export-modal" role="dialog" aria-modal="true" aria-labelledby="export-title">
            <div className="modal-head">
              <div>
                <span className="modal-kicker">Take it with you</span>
                <h2 id="export-title">Export “{title.trim() || DEFAULT_TITLE}”</h2>
              </div>
              <button type="button" className="icon-btn" onClick={() => setExportOpen(false)} aria-label="Close export">
                <X size={18} />
              </button>
            </div>
            <p className="modal-copy">
              {elementCount > 0
                ? `${elementCount} ${elementCount === 1 ? "element" : "elements"} on this canvas. Pick the format that fits where it's going.`
                : "This canvas is empty. Draw a little something first."}
            </p>
            <div className="export-grid">
              <button type="button" className="export-tile" disabled={elementCount === 0 || exporting !== null} onClick={() => void handleExport("png")}>
                <span className="export-tile__icon export-tile__icon--blue">
                  {exporting === "png" ? <Loader2 size={20} className="spin" /> : <ImageDown size={20} />}
                </span>
                <strong>PNG image</strong>
                <small>Sharp 2× image for slides, docs, and chat.</small>
                <span className="export-tile__cta">Download PNG</span>
              </button>
              <button type="button" className="export-tile" disabled={elementCount === 0 || exporting !== null} onClick={() => void handleExport("svg")}>
                <span className="export-tile__icon export-tile__icon--violet">
                  {exporting === "svg" ? <Loader2 size={20} className="spin" /> : <PenLine size={20} />}
                </span>
                <strong>SVG vector</strong>
                <small>Scalable artwork that stays crisp at any size.</small>
                <span className="export-tile__cta">Download SVG</span>
              </button>
              <button type="button" className="export-tile" disabled={elementCount === 0 || exporting !== null} onClick={() => void handleExport("json")}>
                <span className="export-tile__icon export-tile__icon--green">
                  {exporting === "json" ? <Loader2 size={20} className="spin" /> : <FileJson size={20} />}
                </span>
                <strong>Board file</strong>
                <small>A portable .excalidraw file to reopen in Inko.</small>
                <span className="export-tile__cta">Download board file</span>
              </button>
            </div>
          </section>
        </div>
      ) : null}

      {/* About modal */}
      {aboutOpen ? (
        <div
          className="inko-overlay inko-overlay--modal"
          onClick={(event) => {
            if (event.target === event.currentTarget) setAboutOpen(false);
          }}
        >
          <section className="inko-modal about-modal" role="dialog" aria-modal="true" aria-labelledby="about-title">
            <button type="button" className="modal-close" onClick={() => setAboutOpen(false)} aria-label="Close">
              <X size={18} />
            </button>
            <div className="about-brand">
              <InkoMark size={58} title="Inko" />
              <div>
                <InkoWordmark />
                <p>Inko 0.2 · Next.js + ReactBits + GSAP</p>
              </div>
            </div>
            <h2 id="about-title">Ideas, drawn in ink.</h2>
            <p className="modal-copy">
              Inko is a quiet place to sketch, connect, and refine ideas. Everything autosaves
              in this browser — no account, no noise, and a simple cloud snapshot when you want
              to move between browsers.
            </p>
            <div className="shortcut-grid">
              <div>
                <kbd>Double-click</kbd>
                <span>Edit any shape or text</span>
              </div>
              <div>
                <kbd>Space + drag</kbd>
                <span>Pan around the canvas</span>
              </div>
              <div>
                <kbd>Right-click</kbd>
                <span>Copy, style, arrange, lock, or delete</span>
              </div>
              <div>
                <kbd>⌘ / Ctrl + S</kbd>
                <span>Save a board file to your device</span>
              </div>
              <div>
                <kbd>⌘ / Ctrl + O</kbd>
                <span>Open a board from your device</span>
              </div>
              <div>
                <kbd>⌘ / Ctrl + Shift + E</kbd>
                <span>Open the export sheet</span>
              </div>
            </div>
            <div className="about-legal">
              <p>
                Canvas engine based on Excalidraw (MIT). Motion and UI components adapted from
                ReactBits, animated with GSAP. Excalifont is licensed under SIL OFL 1.1. See{" "}
                <a href="/third-party-notices.txt" target="_blank" rel="noreferrer">
                  third-party notices
                </a>
                .
              </p>
              <p>Inko is an independent product and is not affiliated with Excalidraw.</p>
            </div>
            <button type="button" className="inko-button inko-button--primary" onClick={() => setAboutOpen(false)} autoFocus>
              Back to the canvas
            </button>
          </section>
        </div>
      ) : null}

      {/* Confirm new canvas */}
      {confirmNewOpen ? (
        <div
          className="inko-overlay inko-overlay--modal"
          onClick={(event) => {
            if (event.target === event.currentTarget) setConfirmNewOpen(false);
          }}
        >
          <section className="inko-modal confirm-modal" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
            <button type="button" className="modal-close" onClick={() => setConfirmNewOpen(false)} aria-label="Close">
              <X size={18} />
            </button>
            <div className="confirm-icon" aria-hidden="true">
              <FilePlus2 size={22} strokeWidth={1.8} />
            </div>
            <h2 id="confirm-title">Start a fresh canvas?</h2>
            <p className="modal-copy">
              This clears the board saved in this browser. If you want to keep the current one,
              save a copy or a cloud snapshot first.
            </p>
            <div className="modal-actions">
              <button type="button" className="inko-button inko-button--ghost" onClick={() => setConfirmNewOpen(false)} autoFocus>
                Keep drawing
              </button>
              <button type="button" className="inko-button inko-button--primary" onClick={resetWorkspace}>
                Start fresh
              </button>
            </div>
          </section>
        </div>
      ) : null}

      {/* Right-click context menu */}
      {contextMenu ? (
        <div
          ref={contextMenuRef}
          className="inko-ctx"
          role="menu"
          aria-label={contextMenu.hasSelection ? "Selection actions" : "Canvas actions"}
          data-testid="inko-context-menu"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onContextMenu={(event) => event.preventDefault()}
        >
          {contextMenu.hasSelection ? (
            <>
              {ctxItem({
                command: "cut",
                icon: <Scissors size={15} strokeWidth={1.9} />,
                label: "Cut",
                shortcut: `${modKey}X`,
              })}
              {ctxItem({
                command: "copy",
                icon: <Copy size={15} strokeWidth={1.9} />,
                label: "Copy",
                shortcut: `${modKey}C`,
              })}
              {ctxItem({
                command: "paste",
                icon: <ClipboardPaste size={15} strokeWidth={1.9} />,
                label: "Paste",
                shortcut: `${modKey}V`,
              })}

              <div className="inko-ctx__sep" role="separator" />
              {ctxItem({
                command: "wrap-frame",
                icon: <Frame size={15} strokeWidth={1.9} />,
                label: "Wrap selection in frame",
              })}

              <div className="inko-ctx__sep" role="separator" />
              {ctxItem({
                command: "copy-png",
                icon: <ImageDown size={15} strokeWidth={1.9} />,
                label: "Copy to clipboard as PNG",
              })}
              {ctxItem({
                command: "copy-svg",
                icon: <PenLine size={15} strokeWidth={1.9} />,
                label: "Copy to clipboard as SVG",
              })}
              {ctxItem({
                command: "copy-text",
                icon: <Type size={15} strokeWidth={1.9} />,
                label: "Copy to clipboard as text",
                disabled: !contextMenu.hasText,
              })}

              <div className="inko-ctx__sep" role="separator" />
              {ctxItem({
                command: "copy-styles",
                icon: <Palette size={15} strokeWidth={1.9} />,
                label: "Copy styles",
                shortcut: `${altKey}${modKey}C`,
              })}
              {ctxItem({
                command: "paste-styles",
                icon: <PaintBucket size={15} strokeWidth={1.9} />,
                label: "Paste styles",
                shortcut: `${altKey}${modKey}V`,
                disabled: !hasStyleClipboard,
              })}

              <div className="inko-ctx__sep" role="separator" />
              {ctxItem({
                command: "group",
                icon: <Group size={15} strokeWidth={1.9} />,
                label: "Group selection",
                shortcut: `${modKey}G`,
                disabled: !contextMenu.canGroup,
              })}
              {ctxItem({
                command: "ungroup",
                icon: <Ungroup size={15} strokeWidth={1.9} />,
                label: "Ungroup selection",
                shortcut: `${shiftKey}${modKey}G`,
                disabled: !contextMenu.canUngroup,
              })}

              <div className="inko-ctx__sep" role="separator" />
              <div
                className={`inko-ctx__sub${contextMenu.arrangeOpen ? " is-open" : ""}`}
                onPointerEnter={() =>
                  setContextMenu((prev) =>
                    prev && !prev.arrangeOpen ? { ...prev, arrangeOpen: true } : prev,
                  )
                }
              >
                <button
                  type="button"
                  role="menuitem"
                  className="inko-ctx__item"
                  aria-haspopup="menu"
                  aria-expanded={contextMenu.arrangeOpen}
                  onClick={() =>
                    setContextMenu((prev) =>
                      prev ? { ...prev, arrangeOpen: true } : prev,
                    )
                  }
                >
                  <span className="inko-ctx__icon" aria-hidden="true">
                    <Layers size={15} strokeWidth={1.9} />
                  </span>
                  <span className="inko-ctx__label">Arrange</span>
                  <ChevronRight
                    size={14}
                    className={`inko-ctx__chevron${contextMenu.arrangeOpen ? " is-open" : ""}`}
                  />
                </button>
                {contextMenu.arrangeOpen ? (
                  <div
                    className={`inko-ctx__submenu${ctxSubmenuPlacement === "left" ? " is-left" : ctxSubmenuPlacement === "inline" ? " is-inline" : ""}`}
                    role="menu"
                    aria-label="Arrange"
                  >
                    {ctxItem({
                      command: "bring-front",
                      icon: <ChevronsUp size={15} strokeWidth={1.9} />,
                      label: "Bring to front",
                      shortcut: `${altKey}${modKey}]`,
                    })}
                    {ctxItem({
                      command: "bring-forward",
                      icon: <ArrowUp size={15} strokeWidth={1.9} />,
                      label: "Bring forward",
                      shortcut: `${modKey}]`,
                    })}
                    {ctxItem({
                      command: "send-backward",
                      icon: <ArrowDown size={15} strokeWidth={1.9} />,
                      label: "Send backward",
                      shortcut: `${modKey}[`,
                    })}
                    {ctxItem({
                      command: "send-back",
                      icon: <ChevronsDown size={15} strokeWidth={1.9} />,
                      label: "Send to back",
                      shortcut: `${altKey}${modKey}[`,
                    })}
                  </div>
                ) : null}
              </div>

              <div className="inko-ctx__sep" role="separator" />
              {ctxItem({
                command: "duplicate",
                icon: <CopyPlus size={15} strokeWidth={1.9} />,
                label: "Duplicate",
                shortcut: `${modKey}D`,
              })}
              {ctxItem({
                command: "lock",
                icon: contextMenu.allLocked ? (
                  <Unlock size={15} strokeWidth={1.9} />
                ) : (
                  <Lock size={15} strokeWidth={1.9} />
                ),
                label: contextMenu.allLocked ? "Unlock" : "Lock",
                shortcut: `${shiftKey}${modKey}L`,
              })}

              <div className="inko-ctx__sep" role="separator" />
              {ctxItem({
                command: "delete",
                icon: <Trash2 size={15} strokeWidth={1.9} />,
                label: "Delete",
                shortcut: "Del",
                danger: true,
              })}
            </>
          ) : (
            <>
              {ctxItem({
                command: "paste",
                icon: <ClipboardPaste size={15} strokeWidth={1.9} />,
                label: "Paste",
                shortcut: `${modKey}V`,
              })}

              <div className="inko-ctx__sep" role="separator" />
              {ctxItem({
                command: "select-all",
                icon: <MousePointer2 size={15} strokeWidth={1.9} />,
                label: "Select all",
                shortcut: `${modKey}A`,
              })}
              {ctxItem({
                command: "fit",
                icon: <Maximize2 size={15} strokeWidth={1.9} />,
                label: "Fit board to screen",
                shortcut: `${shiftKey}1`,
              })}

              <div className="inko-ctx__sep" role="separator" />
              {ctxItem({
                command: "export",
                icon: <Download size={15} strokeWidth={1.9} />,
                label: "Export board…",
              })}
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
