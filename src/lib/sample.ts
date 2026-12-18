import { FONT_FAMILY, convertToExcalidrawElements } from "@excalidraw/excalidraw";

/**
 * A small welcome board, built with the same primitives the editor uses.
 * Kept intentionally airy: it should feel like a place to think, not a template.
 */
export function createSampleBoard() {
  const blue = "#1D6BFF";
  const ink = "#10254A";
  const sketchFont = FONT_FAMILY.Excalifont;

  const label = (text: string, fontSize = 20) => ({
    text,
    fontSize,
    fontFamily: sketchFont,
    strokeColor: ink,
  });

  const skeleton = [
    {
      type: "text",
      x: 100,
      y: 56,
      text: "Plan it in Inko",
      fontSize: 36,
      fontFamily: sketchFont,
      strokeColor: ink,
    },
    {
      type: "text",
      x: 100,
      y: 108,
      text: "A little sample board. Click a shape, or double-click to rewrite it.",
      fontSize: 17,
      fontFamily: FONT_FAMILY.Helvetica,
      strokeColor: "#51627F",
    },
    {
      type: "rectangle",
      x: 100,
      y: 180,
      width: 224,
      height: 112,
      strokeColor: blue,
      backgroundColor: "#E7F1FF",
      fillStyle: "solid",
      strokeWidth: 2,
      roughness: 1,
      roundness: { type: 3 },
      label: label("Drop every idea on the canvas"),
    },
    {
      type: "arrow",
      x: 332,
      y: 236,
      width: 62,
      height: 0,
      strokeColor: blue,
      strokeWidth: 2,
      points: [
        [0, 0],
        [62, 0],
      ],
      endArrowhead: "arrow",
    },
    {
      type: "rectangle",
      x: 402,
      y: 180,
      width: 224,
      height: 112,
      strokeColor: "#0B9AD8",
      backgroundColor: "#E8FAFF",
      fillStyle: "solid",
      strokeWidth: 2,
      roughness: 1,
      roundness: { type: 3 },
      label: label("Connect the dots that matter"),
    },
    {
      type: "arrow",
      x: 634,
      y: 236,
      width: 62,
      height: 0,
      strokeColor: blue,
      strokeWidth: 2,
      points: [
        [0, 0],
        [62, 0],
      ],
      endArrowhead: "arrow",
    },
    {
      type: "diamond",
      x: 704,
      y: 168,
      width: 232,
      height: 136,
      strokeColor: "#4F63F6",
      backgroundColor: "#EEF0FF",
      fillStyle: "solid",
      strokeWidth: 2,
      roughness: 1,
      label: label("What is the next clear step?", 19),
    },
    {
      type: "arrow",
      x: 820,
      y: 314,
      width: 0,
      height: 48,
      strokeColor: blue,
      strokeWidth: 2,
      points: [
        [0, 0],
        [0, 48],
      ],
      endArrowhead: "arrow",
    },
    {
      type: "rectangle",
      x: 704,
      y: 372,
      width: 232,
      height: 92,
      strokeColor: "#0D9B76",
      backgroundColor: "#E9FBF4",
      fillStyle: "solid",
      strokeWidth: 2,
      roughness: 1,
      roundness: { type: 3 },
      label: label("Make it real"),
    },
    {
      type: "rectangle",
      x: 100,
      y: 372,
      width: 224,
      height: 136,
      strokeColor: "#D18E18",
      backgroundColor: "#FFF7E5",
      fillStyle: "solid",
      strokeWidth: 2,
      strokeStyle: "dashed",
      roughness: 1,
      roundness: { type: 3 },
      label: label("Tip: double-click a shape to edit its words.", 18),
    },
    {
      type: "text",
      x: 352,
      y: 370,
      text: "Sketch the messy version first.\nClarity comes from moving\nthings around.",
      fontSize: 21,
      fontFamily: sketchFont,
      strokeColor: "#3D5375",
    },
  ];

  return convertToExcalidrawElements(skeleton as never, { regenerateIds: true });
}
