"use client";

import {
  useCallback,
  useEffect,
  useState,
  type MutableRefObject,
} from "react";
import type {
  ExcalidrawImperativeAPI,
  ExcalidrawInitialDataState,
} from "@excalidraw/excalidraw/types";
import {
  loadBoard,
  pickPersistableAppState,
  saveBoard,
  type PersistedBoard,
  type SaveStatus,
} from "@/lib/storage";
import { DEFAULT_TITLE, NEW_APP_STATE } from "../lib/constants";
import type { Theme } from "../lib/types";

type UseBoardPersistenceOptions = {
  autoSample: boolean;
  apiRef: MutableRefObject<ExcalidrawImperativeAPI | null>;
  titleRef: MutableRefObject<string>;
  themeRef: MutableRefObject<Theme>;
  latestRef: MutableRefObject<PersistedBoard | null>;
  saveTimerRef: MutableRefObject<number | null>;
  hasContentRef: MutableRefObject<boolean>;
  showWelcomeRef: MutableRefObject<boolean>;
  pendingSampleRef: MutableRefObject<boolean>;
  setTheme: (theme: Theme) => void;
  setTitle: (title: string) => void;
  setShowWelcome: (show: boolean) => void;
  setElementCount: (count: number) => void;
};

/** Loads the locally saved board and debounces/queues autosave snapshots. */
export function useBoardPersistence({
  autoSample,
  apiRef,
  titleRef,
  themeRef,
  latestRef,
  saveTimerRef,
  hasContentRef,
  showWelcomeRef,
  pendingSampleRef,
  setTheme,
  setTitle,
  setShowWelcome,
  setElementCount,
}: UseBoardPersistenceOptions) {
  const [ready, setReady] = useState(false);
  const [initialData, setInitialData] = useState<ExcalidrawInitialDataState | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("saved");

  // Load the last locally saved board before mounting the canvas engine.
  useEffect(() => {
    let cancelled = false;

    (async () => {
      let board: PersistedBoard | null = null;
      try {
        board = await loadBoard();
      } catch {
        board = null;
      }
      if (cancelled) return;

      if (board) {
        const savedTheme: Theme = board.appState.theme === "dark" ? "dark" : "light";
        themeRef.current = savedTheme;
        setTheme(savedTheme);
        const savedTitle = board.title?.trim() || DEFAULT_TITLE;
        titleRef.current = savedTitle;
        setTitle(savedTitle);
        const content = board.elements.some(
          (el) =>
            el && typeof el === "object" && !(el as { isDeleted?: boolean }).isDeleted,
        );
        hasContentRef.current = content;
        if (!content && autoSample) pendingSampleRef.current = true;
        showWelcomeRef.current = !content;
        setShowWelcome(!content);
        setElementCount(
          board.elements.filter(
            (el) =>
              el && typeof el === "object" && !(el as { isDeleted?: boolean }).isDeleted,
          ).length,
        );
        setInitialData({
          elements: board.elements,
          appState: {
            ...board.appState,
            theme: savedTheme,
            showWelcomeScreen: false,
          },
          files: board.files,
        } as ExcalidrawInitialDataState);
      } else {
        setInitialData({
          elements: [],
          appState: { ...NEW_APP_STATE, theme: "light" },
          files: {},
        } as ExcalidrawInitialDataState);
        if (autoSample) pendingSampleRef.current = true;
      }
      setReady(true);
    })();

    return () => {
      cancelled = true;
    };
  }, [autoSample]);

  const queueSave = useCallback((snapshot: PersistedBoard) => {
    latestRef.current = snapshot;
    setSaveStatus("saving");
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(async () => {
      saveTimerRef.current = null;
      const latest = latestRef.current;
      if (!latest) return;
      try {
        await saveBoard(latest);
        setSaveStatus("saved");
      } catch {
        setSaveStatus("error");
      }
    }, 450);
  }, []);

  const buildLiveSnapshot = useCallback((): PersistedBoard | null => {
    const api = apiRef.current;
    if (!api) return null;
    const appState = api.getAppState();
    return {
      schema: 1,
      title: titleRef.current.trim() || DEFAULT_TITLE,
      elements: api.getSceneElements().map((el) => ({ ...el })),
      appState: pickPersistableAppState(appState as unknown as Record<string, unknown>),
      files: { ...api.getFiles() },
      savedAt: Date.now(),
      source: "local",
    };
  }, []);

  // Flush pending autosave when the tab is hidden.
  useEffect(() => {
    const flush = () => {
      if (!saveTimerRef.current) return;
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
      const snapshot = latestRef.current;
      if (snapshot) void saveBoard({ ...snapshot, savedAt: Date.now() }).catch(() => undefined);
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, []);

  return { ready, initialData, saveStatus, setSaveStatus, queueSave, buildLiveSnapshot };
}
