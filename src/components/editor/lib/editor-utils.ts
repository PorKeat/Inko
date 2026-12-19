import { CaptureUpdateAction } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { OrderedExcalidrawElement } from "@excalidraw/excalidraw/element/types";

export function fingerprintOf(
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

export function fileBase(title: string) {
  const cleaned = title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return (cleaned || "inko-board").slice(0, 48);
}

export function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function formatBoardDate(timestamp: number) {
  try {
    return new Date(timestamp).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
    });
  } catch {
    return "recently";
  }
}

export function focusCanvas() {
  window.requestAnimationFrame(() => {
    document
      .querySelector<HTMLElement>(".excalidraw__canvas.interactive")
      ?.focus({ preventScroll: true });
  });
}

export function sendUndoShortcut(redo = false) {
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
export function enterLinearPointEditor(api: ExcalidrawImperativeAPI, elementId: string) {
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
