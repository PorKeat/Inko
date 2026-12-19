import type { SelectionInfo } from "./types";

export type SectionKey =
  | "stroke"
  | "background"
  | "fill"
  | "strokeWidth"
  | "strokeStyle"
  | "roughness"
  | "edges"
  | "arrowType"
  | "arrowheads"
  | "fontFamily"
  | "fontSize";

const SECTION_ORDER: SectionKey[] = [
  "stroke",
  "background",
  "fill",
  "strokeWidth",
  "strokeStyle",
  "roughness",
  "edges",
  "arrowType",
  "arrowheads",
  "fontFamily",
  "fontSize",
];

const SHAPE_SECTIONS: SectionKey[] = [
  "stroke",
  "background",
  "fill",
  "strokeWidth",
  "strokeStyle",
  "roughness",
  "edges",
];
const LINEAR_SECTIONS: SectionKey[] = [
  "stroke",
  "strokeWidth",
  "strokeStyle",
  "roughness",
];
const ARROW_SECTIONS: SectionKey[] = [
  ...LINEAR_SECTIONS,
  "arrowType",
  "arrowheads",
];
const TEXT_SECTIONS: SectionKey[] = ["stroke", "fontFamily", "fontSize"];

/** Style capabilities per element type, aligned with applyStyleToSelection. */
const TYPE_SECTIONS: Record<string, SectionKey[]> = {
  rectangle: SHAPE_SECTIONS,
  diamond: SHAPE_SECTIONS,
  ellipse: SHAPE_SECTIONS,
  frame: ["stroke", "edges"],
  magicframe: ["stroke", "edges"],
  image: ["edges"],
  text: TEXT_SECTIONS,
  arrow: ARROW_SECTIONS,
  line: LINEAR_SECTIONS,
  freedraw: LINEAR_SECTIONS,
  embed: ["stroke"],
};

const TYPE_LABELS: Record<string, string> = {
  rectangle: "Rectangle",
  diamond: "Diamond",
  ellipse: "Ellipse",
  frame: "Frame",
  magicframe: "Frame",
  image: "Image",
  text: "Text",
  arrow: "Arrow",
  line: "Line",
  freedraw: "Draw",
  embed: "Embed",
};

const CANVAS_SECTIONS = SHAPE_SECTIONS;

export function resolvePropertyContext(selection: SelectionInfo) {
  if (selection.count === 0) {
    return { kind: "Canvas", sections: CANVAS_SECTIONS, isCanvas: true };
  }
  if (selection.types.length === 1) {
    const type = selection.types[0];
    const sections = [...(TYPE_SECTIONS[type] ?? ["stroke"])];
    if (selection.hasBoundText && !sections.includes("fontFamily")) {
      sections.push("fontFamily", "fontSize");
    }
    const kind = TYPE_LABELS[type] ?? `${type.charAt(0).toUpperCase()}${type.slice(1)}`;
    return { kind, sections, isCanvas: false };
  }
  const sections = SECTION_ORDER.filter((key) =>
    selection.types.every((type) => (TYPE_SECTIONS[type] ?? ["stroke"]).includes(key)),
  );
  if (selection.hasBoundText) {
    for (const key of ["fontFamily", "fontSize"] as const) {
      if (!sections.includes(key)) sections.push(key);
    }
  }
  return {
    kind: selection.types.length > 1 ? "Mixed" : "Selection",
    sections,
    isCanvas: false,
  };
}
