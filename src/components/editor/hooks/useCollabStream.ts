"use client";

import {
  useEffect,
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
} from "react";
import { COLLAB_COLORS, type CollabClientPresence } from "@/lib/collab-shared";
import { DEFAULT_TITLE } from "../lib/constants";
import type { CollabStatus } from "../lib/types";

type UseCollabStreamOptions = {
  ready: boolean;
  collabRoom: string | null;
  collabClientId: string;
  collabName: string;
  collabColorIndex: number;
  titleRef: MutableRefObject<string>;
  collabEventSourceRef: MutableRefObject<EventSource | null>;
  collabRoomRef: MutableRefObject<string | null>;
  collabClientIdRef: MutableRefObject<string>;
  collabNameRef: MutableRefObject<string>;
  collabColorIndexRef: MutableRefObject<number>;
  collabPeersRef: MutableRefObject<CollabClientPresence[]>;
  setCollabStatus: Dispatch<SetStateAction<CollabStatus>>;
  handleCollabInit: (data: unknown) => void;
  queueCollabPresence: (immediate?: boolean) => void;
  applyRemoteElements: (remoteRaw: unknown[], files?: Record<string, unknown> | null) => void;
  updateCollabPeers: (next: CollabClientPresence[]) => void;
  setCollabTitleFromRoom: (title: unknown) => void;
};

/** Opens the room SSE stream and routes init/elements/presence/cursor/title events. */
export function useCollabStream({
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
}: UseCollabStreamOptions) {
  // Open the SSE stream whenever a live room becomes active.
  useEffect(() => {
    if (!ready || !collabRoom || !collabClientId) return;
    const room = collabRoom;
    collabRoomRef.current = room;
    collabClientIdRef.current = collabClientId;
    const displayName = collabNameRef.current || collabName || "Guest";
    const colorIndex = collabColorIndexRef.current ?? collabColorIndex;
    setCollabStatus((prev) => (prev === "connected" ? prev : "connecting"));

    const params = new URLSearchParams({
      clientId: collabClientId,
      name: displayName,
      color: String(colorIndex),
      title: titleRef.current.trim() || DEFAULT_TITLE,
    });
    const es = new EventSource(
      `/api/rooms/${encodeURIComponent(room)}/stream?${params.toString()}`,
    );
    collabEventSourceRef.current = es;
    let cancelled = false;

    const parse = (event: Event) => {
      try {
        return JSON.parse((event as MessageEvent).data) as Record<string, unknown>;
      } catch {
        return null;
      }
    };

    es.onopen = () => {
      if (!cancelled) setCollabStatus("connected");
    };

    es.addEventListener("init", (event) => {
      if (cancelled) return;
      setCollabStatus("connected");
      const data = parse(event);
      if (data) handleCollabInit(data);
      queueCollabPresence(true);
    });

    es.addEventListener("elements", (event) => {
      if (cancelled) return;
      const data = parse(event);
      if (!data) return;
      if (Array.isArray(data.elements)) {
        const files =
          data.files && typeof data.files === "object"
            ? (data.files as Record<string, unknown>)
            : undefined;
        applyRemoteElements(data.elements, files);
      }
    });

    es.addEventListener("presence", (event) => {
      if (cancelled) return;
      const data = parse(event);
      if (!data || !Array.isArray(data.clients)) return;
      const peers = (data.clients as CollabClientPresence[])
        .filter((client) => client && client.id !== collabClientIdRef.current)
        .map((client) => ({
          ...client,
          color: { ...client.color },
        }));
      updateCollabPeers(peers);
    });

    es.addEventListener("cursor", (event) => {
      if (cancelled) return;
      const data = parse(event);
      if (!data || typeof data.clientId !== "string") return;
      if (data.clientId === collabClientIdRef.current) return;
      const peers = collabPeersRef.current;
      const previous = peers.find((peer) => peer.id === data.clientId);
      const rawColor = data.color as { background?: string; stroke?: string } | undefined;
      const color = {
        background: rawColor?.background ?? previous?.color.background ?? COLLAB_COLORS[1].background,
        stroke: rawColor?.stroke ?? previous?.color.stroke ?? COLLAB_COLORS[1].stroke,
      };
      const pointer = data.pointer as
        | { x?: number; y?: number; tool?: string }
        | null
        | undefined;
      const nextPeer: CollabClientPresence = {
        id: data.clientId,
        name: typeof data.name === "string" ? data.name : previous?.name ?? "Guest",
        color,
        pointer:
          pointer && typeof pointer.x === "number" && typeof pointer.y === "number"
            ? { x: pointer.x, y: pointer.y, tool: pointer.tool === "laser" ? "laser" : "pointer" }
            : null,
        button: data.button === "down" ? "down" : "up",
        selectedElementIds:
          data.selectedElementIds && typeof data.selectedElementIds === "object"
            ? (data.selectedElementIds as Record<string, boolean>)
            : {},
      };
      updateCollabPeers([...peers.filter((peer) => peer.id !== data.clientId), nextPeer]);
    });

    es.addEventListener("title", (event) => {
      if (cancelled) return;
      const data = parse(event);
      if (data && typeof data.title === "string") setCollabTitleFromRoom(data.title);
    });

    es.onerror = () => {
      if (cancelled) return;
      setCollabStatus(es.readyState === EventSource.CLOSED ? "error" : "reconnecting");
    };

    return () => {
      cancelled = true;
      try {
        es.close();
      } catch {
        // Already closed.
      }
      if (collabEventSourceRef.current === es) collabEventSourceRef.current = null;
    };
    // Name/colour changes are sent over presence without re-opening the stream.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    ready,
    collabRoom,
    collabClientId,
    applyRemoteElements,
    handleCollabInit,
    queueCollabPresence,
    setCollabTitleFromRoom,
    updateCollabPeers,
  ]);
}
