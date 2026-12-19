import { FONT_FAMILY } from "@excalidraw/excalidraw";

export const LIGHT_PAPER = "#F7F9FD";
export const DEFAULT_TITLE = "Untitled board";

export const NEW_APP_STATE = {
  viewBackgroundColor: LIGHT_PAPER,
  showWelcomeScreen: false,
  currentItemStrokeColor: "#0B1D3F",
  currentItemBackgroundColor: "#E7F1FF",
  currentItemFillStyle: "solid",
  currentItemStrokeWidth: 2,
  currentItemFontSize: 20,
};

export const STROKE_COLORS = [
  { name: "Ink navy", value: "#0B1D3F" },
  { name: "Cobalt", value: "#1268FF" },
  { name: "Sky", value: "#0EA5E9" },
  { name: "Mint", value: "#10B981" },
  { name: "Amber", value: "#F59E0B" },
  { name: "Coral", value: "#EF4444" },
  { name: "Violet", value: "#8B5CF6" },
];

export const FILL_COLORS = [
  { name: "No fill", value: "transparent" },
  { name: "Ice", value: "#E7F1FF" },
  { name: "Sky", value: "#E7FAFF" },
  { name: "Mint", value: "#E9FBF4" },
  { name: "Butter", value: "#FFF3CC" },
  { name: "Blush", value: "#FDE8FF" },
  { name: "Lilac", value: "#F1F0FF" },
];

export const STROKE_WIDTHS = [
  { label: "Thin", short: "S", value: 1 },
  { label: "Medium", short: "M", value: 2 },
  { label: "Bold", short: "L", value: 4 },
];

export const FONT_SIZES = [
  { label: "Small text", short: "S", value: 16 },
  { label: "Medium text", short: "M", value: 20 },
  { label: "Large text", short: "L", value: 28 },
  { label: "Extra large text", short: "XL", value: 36 },
];

export const FILL_STYLE_OPTIONS = [
  { label: "Hachure fill", value: "hachure" },
  { label: "Cross-hatch fill", value: "cross-hatch" },
  { label: "Solid fill", value: "solid" },
] as const;

export const STROKE_STYLE_OPTIONS = [
  { label: "Solid line", value: "solid" },
  { label: "Dashed line", value: "dashed" },
  { label: "Dotted line", value: "dotted" },
] as const;

export const SLOPPINESS_OPTIONS = [
  { label: "Architect", value: 0 },
  { label: "Artist", value: 1 },
  { label: "Cartoonist", value: 2 },
] as const;

export const EDGE_OPTIONS = [
  { label: "Sharp edges", value: "sharp" },
  { label: "Round edges", value: "round" },
] as const;

export const ARROW_TYPE_OPTIONS = [
  { label: "Sharp arrow", value: "sharp" },
  { label: "Round arrow", value: "round" },
  { label: "Elbow arrow", value: "elbow" },
] as const;

export const ARROWHEAD_OPTIONS = [
  { label: "None", value: null },
  { label: "Arrow", value: "arrow" },
  { label: "Triangle", value: "triangle" },
  { label: "Bar", value: "bar" },
  { label: "Dot", value: "dot" },
] as const;

export const FONT_FAMILY_OPTIONS = [
  { label: "Hand-drawn font", value: FONT_FAMILY.Excalifont },
  { label: "Normal font", value: FONT_FAMILY.Helvetica },
  { label: "Code font", value: FONT_FAMILY.Cascadia },
] as const;

export const PAPER_SWATCHES = [
  { name: "Cloud paper", value: "#F7F9FD" },
  { name: "Warm paper", value: "#FFFDF7" },
  { name: "Mist blue", value: "#EFF5FF" },
  { name: "Soft blush", value: "#FBF3FF" },
  { name: "Fresh mint", value: "#F1FAF5" },
  { name: "Pure white", value: "#FFFFFF" },
];

export const UI_OPTIONS = {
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

export const SHAPE_TYPES = ["rectangle", "diamond", "ellipse"];
