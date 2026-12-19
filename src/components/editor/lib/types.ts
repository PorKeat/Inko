export type Theme = "light" | "dark";
export type ToolType =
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
export type ExportFormat = "png" | "svg" | "json";
export type ToastTone = "default" | "success" | "error";
export type ToastState = { id: number; message: string; tone: ToastTone };
export type CloudSummary = {
  id: string;
  title: string;
  updatedAt: number;
  elementCount: number;
};
export type ContextMenuState = {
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
export type ContextCommand =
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
export type ReorderMode = "front" | "forward" | "backward" | "back";
export type StyleClipboard = {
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
export type StyleEdge = "sharp" | "round";
export type StyleArrowType = "sharp" | "round" | "elbow";
export type ArrowheadValue = string | null;
export type StyleState = {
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
export type StylePatch = Partial<{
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
export type CollabStatus = "idle" | "connecting" | "connected" | "reconnecting" | "error";
export type CollabElement = Record<string, unknown> & {
  id: string;
  version: number;
  versionNonce: number;
};

export type SelectionInfo = {
  count: number;
  allLocked: boolean;
  types: string[];
  hasBoundText: boolean;
};
