"use client";

import { useCallback, useEffect, useRef, useState, type MutableRefObject } from "react";
import { CaptureUpdateAction, reconcileElements } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { OrderedExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import {
  isValidRoomId,
  makeRoomId,
  normalizeRoomId,
  type CollabClientPresence,
} from "@/lib/collab-shared";
import type { PersistedBoard } from "@/lib/storage";
import {
  normalizeCollabElement,
  sameSceneState,
  sortCollabElements,
} from "../lib/collab-client";
import { DEFAULT_TITLE } from "../lib/constants";
import { useCollabIdentity } from "./useCollabIdentity";
import { useCollabStream } from "./useCollabStream";
import { writeSystemClipboardText } from "../lib/element-actions";
import type { CollabElement, CollabStatus, ToastTone } from "../lib/types";

type UseCollabOptions = {
  ready: boolean;
  apiRef: MutableRefObject<ExcalidrawImperativeAPI | null>;
  titleRef: MutableRefObject<string>;
  setTitle: (title: string) => void;
  buildLiveSnapshot: () => PersistedBoard | null;
  queueSave: (snapshot: PersistedBoard) => void;
  pushToast: (message: string, tone?: ToastTone) => void;
};

/**
 * Owns the live collaboration session: identity, SSE room stream, presence,
 * reconciliation of remote elements and the share/join controls.
 */
export function useCollab({
  ready,
  apiRef,
  titleRef,
  setTitle,
  buildLiveSnapshot,
  queueSave,
  pushToast,
}: UseCollabOptions) {
  const [collabOpen, setCollabOpen] = useState(false);
  const [collabRoom, setCollabRoom] = useState<string | null>(null);
  const [collabStatus, setCollabStatus] = useState<CollabStatus>("idle");
  const [collabPeers, setCollabPeers] = useState<CollabClientPresence[]>([]);
  const [collabClientId, setCollabClientId] = useState("");
  const [collabName, setCollabName] = useState("Guest");
  const [collabColorIndex, setCollabColorIndex] = useState(0);
  const [collabJoinCode, setCollabJoinCode] = useState("");
  const [collabLinkCopied, setCollabLinkCopied] = useState(false);


  const collabEventSourceRef = useRef<EventSource | null>(null);
  const collabRoomRef = useRef<string | null>(null);
  const collabClientIdRef = useRef("");
  const collabNameRef = useRef("Guest");
  const collabColorIndexRef = useRef(0);
  const collabInitRoomRef = useRef<string | null>(null);
  const collabKnownElementsRef = useRef<
    Map<string, { version: number; versionNonce: number }>
  >(new Map());
  const collabKnownFilesRef = useRef<Set<string>>(new Set());
  const collabPostTimerRef = useRef<number | null>(null);
  const collabPresenceTimerRef = useRef<number | null>(null);
  const collabSelectedIdsRef = useRef<Record<string, boolean>>({});
  const collabSelectionKeyRef = useRef("");
  const collabPointerRef = useRef<{
    pointer: { x: number; y: number; tool: "pointer" | "laser" };
    button: "up" | "down";
  } | null>(null);
  const collabPeersRef = useRef<CollabClientPresence[]>([]);
  const collabSentTitleRef = useRef("");
  const collabAutoJoinRef = useRef(false);
  /* ------------------------------------------------------------------
     Live collaboration (SSE presence + reconciled scene sync)
  ------------------------------------------------------------------ */

  const applyCollabCollaborators = useCallback((peers: CollabClientPresence[]) => {
    const api = apiRef.current;
    if (!api) return;
    const collaborators = new Map<string, unknown>();
    for (const peer of peers) {
      collaborators.set(peer.id, {
        id: peer.id,
        socketId: peer.id,
        username: peer.name,
        color: { background: peer.color.background, stroke: peer.color.stroke },
        pointer: peer.pointer
          ? { x: peer.pointer.x, y: peer.pointer.y, tool: peer.pointer.tool }
          : undefined,
        button: peer.button,
        selectedElementIds: peer.selectedElementIds,
      });
    }
    api.updateScene({
      appState: { collaborators } as never,
      captureUpdate: CaptureUpdateAction.NEVER,
    });
  }, []);

  const updateCollabPeers = useCallback(
    (next: CollabClientPresence[]) => {
      collabPeersRef.current = next;
      setCollabPeers(next);
      applyCollabCollaborators(next);
    },
    [applyCollabCollaborators],
  );

  const noteCollabElements = useCallback((elements: unknown[]) => {
    const known = collabKnownElementsRef.current;
    for (const raw of elements) {
      const el = normalizeCollabElement(raw);
      if (!el) continue;
      const existing = known.get(el.id);
      if (
        !existing ||
        el.version > existing.version ||
        (el.version === existing.version && el.versionNonce < existing.versionNonce)
      ) {
        known.set(el.id, { version: el.version, versionNonce: el.versionNonce });
      }
    }
  }, []);

  const addCollabFiles = useCallback((files: Record<string, unknown> | undefined) => {
    const api = apiRef.current;
    if (!api || !files) return;
    const knownFiles = collabKnownFilesRef.current;
    const current = api.getFiles();
    const toAdd: unknown[] = [];
    for (const [fileId, file] of Object.entries(files)) {
      knownFiles.add(fileId);
      if (!current[fileId] && file && typeof file === "object") toAdd.push(file);
    }
    if (toAdd.length) api.addFiles(toAdd as never);
  }, []);

  const setCollabTitleFromRoom = useCallback(
    (nextTitle: unknown) => {
      if (typeof nextTitle !== "string") return;
      const cleaned = nextTitle.trim();
      if (!cleaned || cleaned === titleRef.current.trim()) return;
      titleRef.current = cleaned;
      setTitle(cleaned);
      const snapshot = buildLiveSnapshot();
      if (snapshot) queueSave(snapshot);
    },
    [buildLiveSnapshot, queueSave],
  );

  const applyRemoteElements = useCallback(
    (remoteRaw: unknown[], files?: Record<string, unknown> | null) => {
      const api = apiRef.current;
      if (!api) return;
      if (files) addCollabFiles(files);
      const valid = sortCollabElements(
        remoteRaw
          .map(normalizeCollabElement)
          .filter((el): el is CollabElement => el !== null),
      );
      if (!valid.length) return;
      noteCollabElements(valid);
      const localAll = api.getSceneElementsIncludingDeleted() as unknown as OrderedExcalidrawElement[];
      try {
        const reconciled = reconcileElements(
          localAll as never,
          valid as never,
          api.getAppState() as never,
        ) as unknown as OrderedExcalidrawElement[];
        if (!sameSceneState(localAll, reconciled)) {
          api.updateScene({
            elements: reconciled,
            captureUpdate: CaptureUpdateAction.NEVER,
          });
        }
      } catch {
        // Malformed remote fragments are ignored; local scene stays intact.
      }
    },
    [addCollabFiles, noteCollabElements],
  );

  const adoptRemoteScene = useCallback(
    (remoteElements: CollabElement[], files?: Record<string, unknown>) => {
      const api = apiRef.current;
      if (!api) return;
      const known = new Map<string, { version: number; versionNonce: number }>();
      for (const el of remoteElements) {
        known.set(el.id, { version: el.version, versionNonce: el.versionNonce });
      }
      collabKnownElementsRef.current = known;
      collabKnownFilesRef.current = new Set();
      if (files) addCollabFiles(files);

      const sorted = sortCollabElements(remoteElements) as unknown as OrderedExcalidrawElement[];
      const localAll = api.getSceneElementsIncludingDeleted() as unknown as OrderedExcalidrawElement[];
      if (!sameSceneState(localAll, sorted)) {
        api.updateScene({
          elements: sorted,
          appState: {
            selectedElementIds: {},
            selectedGroupIds: {},
            selectedLinearElement: null,
          } as never,
          captureUpdate: CaptureUpdateAction.NEVER,
        });
        api.history.clear();
        const live = sorted.filter((el) => !el.isDeleted);
        if (live.length) {
          window.setTimeout(() => {
            try {
              api.scrollToContent(live as never, {
                fitToContent: true,
                animate: true,
                duration: 280,
              });
            } catch {
              // Fitting is only a convenience.
            }
          }, 80);
        }
      }
      const snapshot = buildLiveSnapshot();
      if (snapshot) queueSave(snapshot);
    },
    [addCollabFiles, buildLiveSnapshot, queueSave],
  );

  const sendCollabPresence = useCallback(() => {
    const room = collabRoomRef.current;
    const clientId = collabClientIdRef.current;
    if (!room || !clientId) return;
    const pointer = collabPointerRef.current;
    void fetch(`/api/rooms/${encodeURIComponent(room)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      body: JSON.stringify({
        type: "presence",
        clientId,
        name: collabNameRef.current,
        colorIndex: collabColorIndexRef.current,
        pointer: pointer?.pointer ?? null,
        button: pointer?.button ?? "up",
        selectedElementIds: collabSelectedIdsRef.current,
      }),
    }).catch(() => undefined);
  }, []);

  const queueCollabPresence = useCallback(
    (immediate = false) => {
      if (!collabRoomRef.current) return;
      if (immediate) {
        if (collabPresenceTimerRef.current) {
          window.clearTimeout(collabPresenceTimerRef.current);
          collabPresenceTimerRef.current = null;
        }
        sendCollabPresence();
        return;
      }
      if (collabPresenceTimerRef.current) return;
      collabPresenceTimerRef.current = window.setTimeout(() => {
        collabPresenceTimerRef.current = null;
        sendCollabPresence();
      }, 45);
    },
    [sendCollabPresence],
  );

  const publishCollabChanges = useCallback(async () => {
    const room = collabRoomRef.current;
    const clientId = collabClientIdRef.current;
    const api = apiRef.current;
    if (!room || !clientId || !api) return;

    const all = api.getSceneElementsIncludingDeleted() as unknown as CollabElement[];
    const known = collabKnownElementsRef.current;
    const changed: CollabElement[] = [];
    for (const el of all) {
      if (!el || typeof el !== "object" || typeof el.id !== "string") continue;
      if (typeof el.version !== "number" || typeof el.versionNonce !== "number") continue;
      const previous = known.get(el.id);
      if (
        !previous ||
        previous.version !== el.version ||
        previous.versionNonce !== el.versionNonce
      ) {
        changed.push(el);
      }
    }

    const allFiles = api.getFiles() as unknown as Record<string, unknown>;
    const filesToSend: Record<string, unknown> = {};
    for (const [fileId, file] of Object.entries(allFiles)) {
      if (!collabKnownFilesRef.current.has(fileId)) filesToSend[fileId] = file;
    }

    const currentTitle = titleRef.current.trim() || DEFAULT_TITLE;
    const titleChanged = currentTitle !== collabSentTitleRef.current;
    if (!changed.length && !Object.keys(filesToSend).length && !titleChanged) return;

    try {
      const response = await fetch(`/api/rooms/${encodeURIComponent(room)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          type: "elements",
          clientId,
          elements: changed,
          files: filesToSend,
          title: currentTitle,
        }),
      });
      if (!response.ok) return;
      const data = (await response.json()) as {
        ok?: boolean;
        elements?: unknown[];
        files?: Record<string, unknown>;
      };
      collabSentTitleRef.current = currentTitle;
      for (const fileId of Object.keys(filesToSend)) collabKnownFilesRef.current.add(fileId);
      if (Array.isArray(data.elements)) applyRemoteElements(data.elements, data.files);
    } catch {
      // Local-first: edits stay on this device and sync on the next change.
    }
  }, [applyRemoteElements]);

  const scheduleCollabPublish = useCallback(
    (delay = 90) => {
      if (!collabRoomRef.current) return;
      if (collabPostTimerRef.current) window.clearTimeout(collabPostTimerRef.current);
      collabPostTimerRef.current = window.setTimeout(() => {
        collabPostTimerRef.current = null;
        void publishCollabChanges();
      }, delay);
    },
    [publishCollabChanges],
  );

  const handleCollabInit = useCallback(
    (raw: unknown) => {
      const api = apiRef.current;
      const room = collabRoomRef.current;
      if (!api || !room) return;
      const data = raw as {
        revision?: number;
        title?: string;
        elements?: unknown[];
        files?: Record<string, unknown>;
        clients?: CollabClientPresence[];
      };
      const selfId = collabClientIdRef.current;
      if (typeof data.title === "string" && data.title.trim()) {
        collabSentTitleRef.current = data.title.trim();
        setCollabTitleFromRoom(data.title);
      }
      const peers = Array.isArray(data.clients)
        ? data.clients.filter((client) => client && client.id !== selfId)
        : [];
      updateCollabPeers(peers);

      const remote = (Array.isArray(data.elements) ? data.elements : [])
        .map(normalizeCollabElement)
        .filter((el): el is CollabElement => el !== null);
      const files = data.files && typeof data.files === "object" ? data.files : undefined;

      if (!remote.length) {
        // First person in the room: publish the current local board.
        collabInitRoomRef.current = room;
        collabKnownElementsRef.current = new Map();
        collabKnownFilesRef.current = new Set();
        if (files) addCollabFiles(files);
        scheduleCollabPublish(10);
        return;
      }

      if (collabInitRoomRef.current !== room) {
        // Joining an existing room: show the room's shared board.
        collabInitRoomRef.current = room;
        adoptRemoteScene(remote, files);
      } else {
        // Reconnected: merge any edits made while offline.
        noteCollabElements(remote);
        if (files) addCollabFiles(files);
        applyRemoteElements(remote);
        scheduleCollabPublish(80);
      }
    },
    [
      addCollabFiles,
      adoptRemoteScene,
      applyRemoteElements,
      noteCollabElements,
      scheduleCollabPublish,
      setCollabTitleFromRoom,
      updateCollabPeers,
    ],
  );

  const startCollabSession = useCallback(
    (rawRoomId?: string) => {
      const roomId = rawRoomId ? normalizeRoomId(rawRoomId) : makeRoomId();
      if (!isValidRoomId(roomId)) {
        pushToast("Room codes use 6–40 letters, numbers, or dashes.", "error");
        return false;
      }
      if (roomId === collabRoomRef.current) return true;

      try {
        collabEventSourceRef.current?.close();
      } catch {
        // Already closed.
      }
      collabEventSourceRef.current = null;
      if (collabPostTimerRef.current) {
        window.clearTimeout(collabPostTimerRef.current);
        collabPostTimerRef.current = null;
      }
      if (collabPresenceTimerRef.current) {
        window.clearTimeout(collabPresenceTimerRef.current);
        collabPresenceTimerRef.current = null;
      }
      collabInitRoomRef.current = null;
      collabKnownElementsRef.current = new Map();
      collabKnownFilesRef.current = new Set();
      collabSentTitleRef.current = "";
      collabPeersRef.current = [];
      applyCollabCollaborators([]);
      setCollabPeers([]);
      collabRoomRef.current = roomId;
      setCollabStatus("connecting");
      setCollabRoom(roomId);
      setCollabLinkCopied(false);

      const url = new URL(window.location.href);
      url.searchParams.set("room", roomId);
      window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
      return true;
    },
    [applyCollabCollaborators, pushToast],
  );

  const leaveCollabSession = useCallback((options?: { silent?: boolean }) => {
    const room = collabRoomRef.current;
    collabRoomRef.current = null;
    collabInitRoomRef.current = null;
    try {
      collabEventSourceRef.current?.close();
    } catch {
      // Already closed.
    }
    collabEventSourceRef.current = null;
    if (collabPostTimerRef.current) {
      window.clearTimeout(collabPostTimerRef.current);
      collabPostTimerRef.current = null;
    }
    if (collabPresenceTimerRef.current) {
      window.clearTimeout(collabPresenceTimerRef.current);
      collabPresenceTimerRef.current = null;
    }
    collabKnownElementsRef.current = new Map();
    collabKnownFilesRef.current = new Set();
    collabSentTitleRef.current = "";
    collabSelectedIdsRef.current = {};
    collabSelectionKeyRef.current = "";
    collabPointerRef.current = null;
    collabPeersRef.current = [];
    applyCollabCollaborators([]);
    setCollabPeers([]);
    setCollabStatus("idle");
    setCollabRoom(null);
    setCollabOpen(false);
    setCollabLinkCopied(false);
    if (room) {
      const url = new URL(window.location.href);
      url.searchParams.delete("room");
      window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    }
    if (!options?.silent) {
      pushToast("Left the live session. Your board is still saved locally.", "default");
    }
  }, [applyCollabCollaborators, pushToast]);

  useCollabIdentity({
    collabClientIdRef,
    collabNameRef,
    collabColorIndexRef,
    setCollabClientId,
    setCollabName,
    setCollabColorIndex,
  });

  useCollabStream({
    ready,
    collabRoom,
    collabClientId,
    collabName,
    collabColorIndex,
    titleRef,
    collabEventSourceRef,
    collabRoomRef,
    collabClientIdRef,
    collabNameRef,
    collabColorIndexRef,
    collabPeersRef,
    setCollabStatus,
    handleCollabInit,
    queueCollabPresence,
    applyRemoteElements,
    updateCollabPeers,
    setCollabTitleFromRoom,
  });

  // Auto-join a room linked in the URL: /app?room=inko-abcd1234
  useEffect(() => {
    if (!ready || collabAutoJoinRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const rawRoom = params.get("room");
    if (!rawRoom) return;
    collabAutoJoinRef.current = true;
    const room = normalizeRoomId(rawRoom);
    if (!isValidRoomId(room)) {
      pushToast("That live-session link is invalid or has expired.", "error");
      return;
    }
    startCollabSession(room);
  }, [ready, pushToast, startCollabSession]);

  const handleCollabPointer = useCallback(
    (payload: {
      pointer: { x: number; y: number; tool: "pointer" | "laser" };
      button: "up" | "down";
    }) => {
      if (!collabRoomRef.current) return;
      collabPointerRef.current = { pointer: payload.pointer, button: payload.button };
      queueCollabPresence(false);
    },
    [queueCollabPresence],
  );

  const handleCollabNameChange = useCallback(
    (value: string) => {
      const next = value.slice(0, 28);
      setCollabName(next);
      const trimmed = next.trim() || "Guest";
      collabNameRef.current = trimmed;
      try {
        localStorage.setItem("inko.collab.name", trimmed);
      } catch {
        // Storage is optional.
      }
      if (collabRoomRef.current) queueCollabPresence(true);
    },
    [queueCollabPresence],
  );

  const copyCollabLink = useCallback(async () => {
    if (!collabRoom) return;
    const link = `${window.location.origin}/app?room=${encodeURIComponent(collabRoom)}`;
    const ok = await writeSystemClipboardText(link);
    if (ok) {
      setCollabLinkCopied(true);
      pushToast("Invite link copied. Share it to collaborate live.", "success");
      window.setTimeout(() => setCollabLinkCopied(false), 2200);
    } else {
      pushToast("Couldn't copy the link — select it and copy manually.", "error");
    }
  }, [collabRoom, pushToast]);

  const syncCollabSelection = useCallback(
    (selectedMap: Record<string, boolean>) => {
      const selectionKey = Object.keys(selectedMap)
        .filter((id) => selectedMap[id])
        .sort()
        .join("|");
      if (selectionKey === collabSelectionKeyRef.current) return;
      collabSelectionKeyRef.current = selectionKey;
      const selectedForPresence: Record<string, boolean> = {};
      for (const id of selectionKey ? selectionKey.split("|") : []) {
        selectedForPresence[id] = true;
      }
      collabSelectedIdsRef.current = selectedForPresence;
      if (collabRoomRef.current) queueCollabPresence(false);
    },
    [queueCollabPresence],
  );

  const notifySceneChanged = useCallback(
    (delay = 90) => {
      scheduleCollabPublish(delay);
    },
    [scheduleCollabPublish],
  );

  const leaveActiveSession = useCallback(() => {
    if (collabRoomRef.current) leaveCollabSession({ silent: true });
  }, [leaveCollabSession]);

  return {
    collabOpen,
    setCollabOpen,
    collabRoom,
    collabStatus,
    collabPeers,
    collabClientId,
    collabName,
    collabColorIndex,
    collabJoinCode,
    setCollabJoinCode,
    collabLinkCopied,
    handleCollabPointer,
    handleCollabNameChange,
    copyCollabLink,
    startCollabSession,
    leaveCollabSession,
    leaveActiveSession,
    syncCollabSelection,
    notifySceneChanged,
  };
}
