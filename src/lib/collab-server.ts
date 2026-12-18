import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import {
  COLLAB_COLORS,
  colorFromIndex,
  isValidRoomId,
  type CollabClientPresence,
  type CollabPointer,
} from "./collab-shared";

/**
 * In-memory collaboration hub backed by JSON snapshots in `.data/rooms/`.
 * It is intentionally dependency-free and works behind `next dev` / `next start`
 * (single Node process). For multi-instance production deployments, replace this
 * module with Redis Pub/Sub or a hosted realtime service — the route handlers and
 * client protocol stay the same.
 */

const ROOMS_DIR = path.join(process.cwd(), ".data", "rooms");

export type CollabElement = Record<string, unknown> & {
  id: string;
  version: number;
  versionNonce: number;
};

type RoomClient = {
  id: string;
  name: string;
  colorIndex: number;
  pointer: CollabPointer | null;
  button: "up" | "down";
  selectedElementIds: Record<string, boolean>;
  lastSeen: number;
};

type Subscriber = {
  subId: string;
  clientId: string;
  send: (event: string, data: unknown) => void;
};

type Room = {
  id: string;
  title: string;
  elements: Map<string, CollabElement>;
  files: Record<string, unknown>;
  clients: Map<string, RoomClient>;
  subscribers: Set<Subscriber>;
  revision: number;
  loaded: boolean;
  loadPromise: Promise<void> | null;
  saveTimer: ReturnType<typeof setTimeout> | null;
};

type CollabHub = {
  rooms: Map<string, Room>;
};

const globalHub = globalThis as unknown as { __inkoCollabHub?: CollabHub };

function hub(): CollabHub {
  if (!globalHub.__inkoCollabHub) {
    globalHub.__inkoCollabHub = { rooms: new Map() };
  }
  return globalHub.__inkoCollabHub;
}

function cleanTitle(input: unknown) {
  if (typeof input !== "string") return "";
  return input.replace(/\s+/g, " ").trim().slice(0, 100);
}

function cleanName(input: unknown) {
  if (typeof input !== "string") return "Guest";
  const cleaned = input.replace(/[<>]/g, "").trim().slice(0, 28);
  return cleaned || "Guest";
}

function cleanColorIndex(input: unknown) {
  const value = typeof input === "number" ? input : Number.parseInt(String(input ?? "0"), 10);
  if (!Number.isFinite(value)) return 0;
  return Math.abs(Math.trunc(value)) % COLLAB_COLORS.length;
}

function isCollabElement(value: unknown): value is CollabElement {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.id === "string" &&
    candidate.id.length > 0 &&
    candidate.id.length <= 128 &&
    typeof candidate.version === "number" &&
    Number.isFinite(candidate.version) &&
    typeof candidate.versionNonce === "number" &&
    Number.isFinite(candidate.versionNonce)
  );
}

/** Same conflict rule Excalidraw's reconcileElements uses: newer version wins; tie -> lower nonce. */
function beatsCandidate(incoming: CollabElement, existing: CollabElement) {
  if (incoming.version !== existing.version) return incoming.version > existing.version;
  return incoming.versionNonce < existing.versionNonce;
}

function sortedElements(room: Room) {
  return Array.from(room.elements.values()).sort((a, b) => {
    const aIndex = typeof a.index === "string" ? a.index : "";
    const bIndex = typeof b.index === "string" ? b.index : "";
    if (aIndex !== bIndex) return aIndex < bIndex ? -1 : 1;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}

function publicClients(room: Room): CollabClientPresence[] {
  return Array.from(room.clients.values())
    .sort((a, b) => a.lastSeen - b.lastSeen)
    .map((client) => ({
      id: client.id,
      name: client.name,
      color: { ...colorFromIndex(client.colorIndex) },
      pointer: client.pointer ? { ...client.pointer } : null,
      button: client.button,
      selectedElementIds: { ...client.selectedElementIds },
    }));
}

function roomFilePath(roomId: string) {
  return path.join(ROOMS_DIR, `${roomId}.json`);
}

function scheduleSave(room: Room) {
  if (room.saveTimer) clearTimeout(room.saveTimer);
  room.saveTimer = setTimeout(() => {
    room.saveTimer = null;
    void saveRoom(room).catch(() => undefined);
  }, 350);
  // Never keep a Node process alive purely for a debounce timer.
  room.saveTimer.unref?.();
}

async function saveRoom(room: Room) {
  try {
    await fs.mkdir(ROOMS_DIR, { recursive: true });
    const payload = {
      id: room.id,
      title: room.title,
      elements: sortedElements(room),
      files: room.files,
      revision: room.revision,
      updatedAt: Date.now(),
    };
    await fs.writeFile(roomFilePath(room.id), JSON.stringify(payload), "utf8");
  } catch {
    // Persistence is best-effort; live sync continues in memory.
  }
}

async function loadRoomFromDisk(room: Room) {
  try {
    const raw = await fs.readFile(roomFilePath(room.id), "utf8");
    const parsed = JSON.parse(raw) as {
      title?: unknown;
      elements?: unknown[];
      files?: unknown;
      revision?: unknown;
    };
    if (typeof parsed.title === "string" && parsed.title.trim()) {
      room.title = cleanTitle(parsed.title);
    }
    if (Array.isArray(parsed.elements)) {
      for (const item of parsed.elements) {
        if (isCollabElement(item)) room.elements.set(item.id, item);
      }
    }
    if (parsed.files && typeof parsed.files === "object" && !Array.isArray(parsed.files)) {
      room.files = parsed.files as Record<string, unknown>;
    }
    if (typeof parsed.revision === "number" && Number.isFinite(parsed.revision)) {
      room.revision = Math.max(0, Math.trunc(parsed.revision));
    }
  } catch {
    // A new room starts empty.
  }
}

function emptyRoom(roomId: string): Room {
  return {
    id: roomId,
    title: "",
    elements: new Map(),
    files: {},
    clients: new Map(),
    subscribers: new Set(),
    revision: 0,
    loaded: false,
    loadPromise: null,
    saveTimer: null,
  };
}

export async function ensureRoom(roomId: string, opts?: { title?: unknown }) {
  if (!isValidRoomId(roomId)) throw new Error("Invalid room id");
  let room = hub().rooms.get(roomId);
  if (!room) {
    room = emptyRoom(roomId);
    hub().rooms.set(roomId, room);
    const target = room;
    room.loadPromise = loadRoomFromDisk(target).finally(() => {
      target.loaded = true;
    });
  }
  if (!room.loaded && room.loadPromise) await room.loadPromise;

  const incomingTitle = cleanTitle(opts?.title);
  if (incomingTitle && !room.title) {
    room.title = incomingTitle;
    scheduleSave(room);
  }
  return room;
}

function sendEvent(room: Room, event: string, data: unknown, exceptClientId?: string) {
  for (const subscriber of Array.from(room.subscribers)) {
    if (exceptClientId && subscriber.clientId === exceptClientId) continue;
    subscriber.send(event, data);
  }
}

function broadcastPresence(room: Room, exceptClientId?: string) {
  sendEvent(room, "presence", { clients: publicClients(room) }, exceptClientId);
}

export function registerSubscriber(
  room: Room,
  input: { clientId: string; name: unknown; colorIndex: unknown; title?: unknown },
  send: Subscriber["send"],
) {
  const sub: Subscriber = { subId: randomUUID(), clientId: input.clientId, send };
  room.subscribers.add(sub);

  const existing = room.clients.get(input.clientId);
  const name = cleanName(input.name);
  const colorIndex =
    existing && existing.name === name ? existing.colorIndex : cleanColorIndex(input.colorIndex);
  room.clients.set(input.clientId, {
    id: input.clientId,
    name,
    colorIndex,
    pointer: existing?.pointer ?? null,
    button: existing?.button ?? "up",
    selectedElementIds: existing?.selectedElementIds ?? {},
    lastSeen: Date.now(),
  });

  const title = cleanTitle(input.title);
  if (title && !room.title) {
    room.title = title;
    scheduleSave(room);
  }

  // Let everyone else know the participant list changed.
  broadcastPresence(room, input.clientId);

  return {
    subId: sub.subId,
    snapshot: {
      roomId: room.id,
      selfId: input.clientId,
      revision: room.revision,
      title: room.title,
      elements: sortedElements(room),
      files: room.files,
      clients: publicClients(room),
    },
  };
}

export function removeSubscriber(room: Room, subId: string) {
  let removed: Subscriber | undefined;
  for (const sub of Array.from(room.subscribers)) {
    if (sub.subId === subId) {
      room.subscribers.delete(sub);
      removed = sub;
      break;
    }
  }
  if (!removed) return;

  const stillConnected = Array.from(room.subscribers).some(
    (sub) => sub.clientId === removed?.clientId,
  );
  if (!stillConnected) {
    room.clients.delete(removed.clientId);
    broadcastPresence(room);
  }
}

export function mergeElements(
  room: Room,
  input: {
    clientId?: unknown;
    elements: unknown;
    files?: unknown;
    title?: unknown;
  },
) {
  if (!Array.isArray(input.elements)) throw new Error("elements must be an array");
  if (input.elements.length > 20000) throw new Error("Too many elements in one update");

  const submittedIds = new Set<string>();
  const changed: CollabElement[] = [];

  for (const raw of input.elements) {
    if (!isCollabElement(raw)) continue;
    submittedIds.add(raw.id);
    const existing = room.elements.get(raw.id);
    if (!existing || beatsCandidate(raw, existing)) {
      room.elements.set(raw.id, raw);
      changed.push(raw);
    }
  }

  const addedFiles: Record<string, unknown> = {};
  if (input.files && typeof input.files === "object" && !Array.isArray(input.files)) {
    for (const [fileId, file] of Object.entries(input.files as Record<string, unknown>)) {
      if (!fileId || fileId.length > 128 || !file || typeof file !== "object") continue;
      if (!(fileId in room.files)) {
        room.files[fileId] = file;
        addedFiles[fileId] = file;
      }
    }
  }

  const nextTitle = cleanTitle(input.title);
  const titleChanged = Boolean(nextTitle && nextTitle !== room.title);
  if (titleChanged) room.title = nextTitle;

  const hasChanges = changed.length > 0 || Object.keys(addedFiles).length > 0 || titleChanged;
  if (hasChanges) {
    room.revision += 1;
    scheduleSave(room);
    sendEvent(room, "elements", {
      revision: room.revision,
      elements: changed,
      files: Object.keys(addedFiles).length ? addedFiles : undefined,
    });
    if (titleChanged) sendEvent(room, "title", { title: room.title });
  }

  const authoritative: CollabElement[] = [];
  for (const id of submittedIds) {
    const element = room.elements.get(id);
    if (element) authoritative.push(element);
  }

  return {
    revision: room.revision,
    elements: authoritative,
    files: addedFiles,
    title: room.title,
  };
}

export function updatePresence(
  room: Room,
  input: {
    clientId?: unknown;
    pointer?: unknown;
    button?: unknown;
    selectedElementIds?: unknown;
    name?: unknown;
    colorIndex?: unknown;
  },
) {
  const clientId = typeof input.clientId === "string" ? input.clientId : "";
  const client = clientId ? room.clients.get(clientId) : undefined;
  if (!client) return false;

  if (input.pointer && typeof input.pointer === "object") {
    const pointer = input.pointer as Record<string, unknown>;
    if (
      typeof pointer.x === "number" &&
      Number.isFinite(pointer.x) &&
      typeof pointer.y === "number" &&
      Number.isFinite(pointer.y)
    ) {
      client.pointer = {
        x: pointer.x,
        y: pointer.y,
        tool: pointer.tool === "laser" ? "laser" : "pointer",
      };
    }
  }
  if (input.button === "up" || input.button === "down") client.button = input.button;
  if (input.selectedElementIds && typeof input.selectedElementIds === "object") {
    const nextSelected: Record<string, boolean> = {};
    let count = 0;
    for (const [id, selected] of Object.entries(
      input.selectedElementIds as Record<string, unknown>,
    )) {
      if (selected === true && typeof id === "string") {
        nextSelected[id] = true;
        count += 1;
        if (count >= 5000) break;
      }
    }
    client.selectedElementIds = nextSelected;
  }
  if (typeof input.name === "string") client.name = cleanName(input.name);
  if (input.colorIndex !== undefined) client.colorIndex = cleanColorIndex(input.colorIndex);
  client.lastSeen = Date.now();

  sendEvent(
    room,
    "cursor",
    {
      clientId,
      name: client.name,
      color: { ...colorFromIndex(client.colorIndex) },
      pointer: client.pointer,
      button: client.button,
      selectedElementIds: client.selectedElementIds,
    },
    clientId,
  );
  return true;
}

export function roomSnapshot(room: Room) {
  return {
    roomId: room.id,
    title: room.title,
    revision: room.revision,
    elements: sortedElements(room),
    files: room.files,
    clients: publicClients(room),
  };
}
