import {
  CaptureUpdateAction,
  ROUNDNESS,
  newElementWith,
} from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { OrderedExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { enterLinearPointEditor } from "./editor-utils";
import { measureTextElement } from "./text-measure";
import type { StylePatch } from "./types";

/** Apply one Properties-sidebar change to the selection (or to canvas defaults). */
export function applyStyleToSelection(api: ExcalidrawImperativeAPI, patch: StylePatch) {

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
      const latestApi = api;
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
}
