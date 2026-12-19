"use client";

import { useEffect, type MutableRefObject } from "react";
import { COLLAB_COLORS, makeRoomId } from "@/lib/collab-shared";

type UseCollabIdentityOptions = {
  collabClientIdRef: MutableRefObject<string>;
  collabNameRef: MutableRefObject<string>;
  collabColorIndexRef: MutableRefObject<number>;
  setCollabClientId: (id: string) => void;
  setCollabName: (name: string) => void;
  setCollabColorIndex: (index: number) => void;
};

/** Creates a per-tab collaborator identity and restores the saved display name/color. */
export function useCollabIdentity({
  collabClientIdRef,
  collabNameRef,
  collabColorIndexRef,
  setCollabClientId,
  setCollabName,
  setCollabColorIndex,
}: UseCollabIdentityOptions) {
  // Collaboration identity: unique per tab, display name persisted locally.
  useEffect(() => {
    let id = "";
    try {
      id = sessionStorage.getItem("inko.collab.clientId") || "";
    } catch {
      id = "";
    }
    if (!id) {
      id = `c-${makeRoomId().slice(5)}-${Math.random().toString(36).slice(2, 6)}`;
      try {
        sessionStorage.setItem("inko.collab.clientId", id);
      } catch {
        // Storage is optional.
      }
    }
    let savedName = "";
    try {
      savedName = localStorage.getItem("inko.collab.name") || "";
    } catch {
      savedName = "";
    }
    const name = savedName.trim() || `Guest ${id.slice(-3).toUpperCase()}`;
    let storedColor = "";
    try {
      storedColor = localStorage.getItem("inko.collab.color") || "";
    } catch {
      storedColor = "";
    }
    let colorIndex = Number.parseInt(storedColor, 10);
    if (!Number.isFinite(colorIndex)) {
      colorIndex =
        Array.from(id).reduce((sum, char) => sum + char.charCodeAt(0), 0) %
        COLLAB_COLORS.length;
    }
    collabClientIdRef.current = id;
    collabNameRef.current = name;
    collabColorIndexRef.current = colorIndex;
    setCollabClientId(id);
    setCollabName(name);
    setCollabColorIndex(colorIndex);
  }, []);
}
