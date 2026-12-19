"use client";

import {
  useCallback,
  useEffect,
  type MutableRefObject,
} from "react";
import { CaptureUpdateAction } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { createSampleBoard } from "@/lib/sample";
import { clearBoard, type PersistedBoard } from "@/lib/storage";
import { DEFAULT_TITLE, LIGHT_PAPER, NEW_APP_STATE } from "../lib/constants";
import type { Theme, ToastTone, ToolType } from "../lib/types";

type UseBoardSessionOptions = {
  ready: boolean;
  apiRef: MutableRefObject<ExcalidrawImperativeAPI | null>;
  titleRef: MutableRefObject<string>;
  themeRef: MutableRefObject<Theme>;
  activeToolRef: MutableRefObject<ToolType>;
  hasContentRef: MutableRefObject<boolean>;
  showWelcomeRef: MutableRefObject<boolean>;
  countRef: MutableRefObject<number>;
  fingerprintRef: MutableRefObject<string | null>;
  latestRef: MutableRefObject<PersistedBoard | null>;
  saveTimerRef: MutableRefObject<number | null>;
  pendingSampleRef: MutableRefObject<boolean>;
  setTitle: (title: string) => void;
  setShowWelcome: (show: boolean) => void;
  setElementCount: (count: number) => void;
  setSaveStatus: (status: "saved" | "saving" | "error") => void;
  setConfirmNewOpen: (open: boolean) => void;
  setDrawerOpen: (open: boolean) => void;
  setActiveTool: (tool: ToolType) => void;
  leaveActiveSession: () => void;
  activateTool: (tool: ToolType) => void;
  pushToast: (message: string, tone?: ToastTone) => void;
};

/** Fresh/sample board actions, welcome dismissal and sample-route handling. */
export function useBoardSession({
  ready,
  apiRef,
  titleRef,
  themeRef,
  activeToolRef,
  hasContentRef,
  showWelcomeRef,
  countRef,
  fingerprintRef,
  latestRef,
  saveTimerRef,
  pendingSampleRef,
  setTitle,
  setShowWelcome,
  setElementCount,
  setSaveStatus,
  setConfirmNewOpen,
  setDrawerOpen,
  setActiveTool,
  leaveActiveSession,
  activateTool,
  pushToast,
}: UseBoardSessionOptions) {
  const dismissWelcome = useCallback(() => {
    showWelcomeRef.current = false;
    setShowWelcome(false);
  }, []);

  const resetWorkspace = useCallback(() => {
    const api = apiRef.current;
    if (!api) return;
    leaveActiveSession();
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    latestRef.current = null;
    fingerprintRef.current = null;
    hasContentRef.current = false;
    countRef.current = 0;
    void clearBoard();
    setElementCount(0);
    setSaveStatus("saved");
    setConfirmNewOpen(false);
    setDrawerOpen(false);
    titleRef.current = DEFAULT_TITLE;
    setTitle(DEFAULT_TITLE);
    showWelcomeRef.current = true;
    setShowWelcome(true);
    activeToolRef.current = "selection";
    setActiveTool("selection");
    api.history.clear();
    api.updateScene({
      elements: [],
      appState: {
        ...NEW_APP_STATE,
        theme: themeRef.current,
        scrollX: 0,
        scrollY: 0,
      } as never,
      captureUpdate: CaptureUpdateAction.NEVER,
    });
  }, [leaveActiveSession]);

  const requestNewBoard = useCallback(() => {
    if (hasContentRef.current) {
      setDrawerOpen(false);
      setConfirmNewOpen(true);
    } else {
      resetWorkspace();
    }
  }, [resetWorkspace]);

  const startBlank = useCallback(() => {
    dismissWelcome();
    activateTool("selection");
    pushToast("Blank canvas ready — pick a tool above.", "default");
  }, [activateTool, dismissWelcome, pushToast]);

  // Warm the hand-drawn font so the first sample/label measurements are accurate.
  useEffect(() => {
    if (typeof document === "undefined" || !("fonts" in document)) return;
    void document.fonts.load('20px "Excalifont"').catch(() => undefined);
  }, []);

  const loadSample = useCallback(() => {
    const api = apiRef.current;
    if (!api) return;
    const mountSample = () => {
      const elements = createSampleBoard();
      leaveActiveSession();
      titleRef.current = "Inko sample board";
      setTitle("Inko sample board");
      dismissWelcome();
      setDrawerOpen(false);
      activeToolRef.current = "selection";
      setActiveTool("selection");
      api.updateScene({
        elements,
        appState: {
          showWelcomeScreen: false,
          viewBackgroundColor: LIGHT_PAPER,
          theme: themeRef.current,
        } as never,
        captureUpdate: CaptureUpdateAction.IMMEDIATELY,
      });
      window.setTimeout(() => {
        try {
          api.scrollToContent(elements, { fitToContent: true, animate: true, duration: 280 });
        } catch {
          // Fitting is only a convenience; the board is already loaded.
        }
      }, 80);
      pushToast("Sample board loaded. Try dragging a shape!", "success");
    };

    if (document.fonts?.check('20px "Excalifont"')) {
      mountSample();
    } else {
      void document.fonts
        .load('20px "Excalifont"')
        .then(mountSample)
        .catch(mountSample);
    }
  }, [dismissWelcome, leaveActiveSession, pushToast]);

  // Honor /app?sample=1 on a first visit without touching an existing saved board.
  useEffect(() => {
    if (!ready || !pendingSampleRef.current) return;
    pendingSampleRef.current = false;
    const timer = window.setTimeout(() => loadSample(), 60);
    return () => window.clearTimeout(timer);
  }, [ready, loadSample]);

  return {
    dismissWelcome,
    resetWorkspace,
    requestNewBoard,
    startBlank,
    loadSample,
  };
}
