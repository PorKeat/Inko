import { FONT_FAMILY } from "@excalidraw/excalidraw";
import type { OrderedExcalidrawElement } from "@excalidraw/excalidraw/element/types";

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

export function measureTextElement(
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
