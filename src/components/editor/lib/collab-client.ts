import type { CollabElement } from "./types";

/* ------------------------------------------------------------------
   Live collaboration helpers
------------------------------------------------------------------ */

export function normalizeCollabElement(value: unknown): CollabElement | null {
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

export function sortCollabElements(elements: CollabElement[]) {
  return elements.slice().sort((a, b) => {
    const aIndex = typeof a.index === "string" ? a.index : "";
    const bIndex = typeof b.index === "string" ? b.index : "";
    if (aIndex !== bIndex) return aIndex < bIndex ? -1 : 1;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}

export function sameSceneState(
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
