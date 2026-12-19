import { newElementWith } from "@excalidraw/excalidraw";
import type { OrderedExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { SHAPE_TYPES } from "./constants";
import type { ReorderMode, StyleClipboard } from "./types";

export function isTypingTarget(target: EventTarget | null) {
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

export function makeElementId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `el-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 11)}`;
}

export function randomSeedValue() {
  return Math.floor(Math.random() * 2147483647);
}

export function isBoundTextOfSelection(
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
export function expandSelection(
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
export function cloneFragment(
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

export function selectionForClones(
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
export function deleteElementsFromScene(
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

export function reorderElements(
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

export function extractStyle(el: OrderedExcalidrawElement): StyleClipboard {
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

export function buildStyleUpdates(el: OrderedExcalidrawElement, style: StyleClipboard) {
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

export async function writeSystemClipboardText(text: string) {
  try {
    if (!navigator.clipboard?.writeText) return false;
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function isBoundLabel(el: OrderedExcalidrawElement, selectedMap: Record<string, boolean>) {
  return (
    el.type === "text" &&
    "containerId" in el &&
    Boolean(el.containerId) &&
    selectedMap[String(el.containerId)] === true
  );
}
