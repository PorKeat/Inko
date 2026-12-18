/** Shared constants and tiny helpers for Inko live collaboration. */

export const COLLAB_COLORS = [
  { background: "#dbe9ff", stroke: "#1268ff" },
  { background: "#ffe8cc", stroke: "#e8590c" },
  { background: "#d8f5e5", stroke: "#0f8a5f" },
  { background: "#f3d9fa", stroke: "#9c36b5" },
  { background: "#ffe0eb", stroke: "#d6336c" },
  { background: "#d3f4f7", stroke: "#0b8793" },
  { background: "#fff3bf", stroke: "#b7791f" },
] as const;

export type CollabPointer = {
  x: number;
  y: number;
  tool: "pointer" | "laser";
};

export type CollabClientPresence = {
  id: string;
  name: string;
  color: { background: string; stroke: string };
  pointer: CollabPointer | null;
  button: "up" | "down";
  selectedElementIds: Record<string, boolean>;
};

export function isValidRoomId(roomId: string) {
  return /^[a-z0-9-]{6,40}$/.test(roomId);
}

export function normalizeRoomId(input: string) {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "")
    .slice(0, 40);
}

export function makeRoomId() {
  const raw =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().replace(/-/g, "")
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  return `inko-${raw.slice(0, 8)}`;
}

export function colorFromIndex(index: number) {
  const safe = Number.isFinite(index) ? Math.abs(Math.trunc(index)) : 0;
  return COLLAB_COLORS[safe % COLLAB_COLORS.length];
}
