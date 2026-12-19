"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MutableRefObject,
} from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { OrderedExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { executeContextCommand } from "../lib/context-actions";
import { focusCanvas } from "../lib/editor-utils";
import { expandSelection, isBoundTextOfSelection } from "../lib/element-actions";
import type {
  ContextCommand,
  ContextMenuState,
  StyleClipboard,
  ToastTone,
} from "../lib/types";

type UseContextMenuOptions = {
  apiRef: MutableRefObject<ExcalidrawImperativeAPI | null>;
  showWelcomeRef: MutableRefObject<boolean>;
  pushToast: (message: string, tone?: ToastTone) => void;
  fitToScreen: () => void;
  setExportOpen: (open: boolean) => void;
  surfacesOpen: boolean;
};

/** Owns the right-click menu state, viewport clamping and command execution. */
export function useContextMenu({
  apiRef,
  showWelcomeRef,
  pushToast,
  fitToScreen,
  setExportOpen,
  surfacesOpen,
}: UseContextMenuOptions) {
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [hasStyleClipboard, setHasStyleClipboard] = useState(false);
  const contextMenuRef = useRef<HTMLDivElement | null>(null);
  const clipboardRef = useRef<OrderedExcalidrawElement[] | null>(null);
  const pasteCountRef = useRef(0);
  const styleClipboardRef = useRef<StyleClipboard | null>(null);

  const runContextCommand = useCallback(
    (command: ContextCommand) => {
      setContextMenu(null);
      const api = apiRef.current;
      if (!api) return;

      void executeContextCommand(command, api, {
        clipboardRef,
        pasteCountRef,
        styleClipboardRef,
        setHasStyleClipboard,
        pushToast,
        fitToScreen,
        setExportOpen,
      })
        .catch(() => {
          pushToast("That action couldn't be completed. Please try again.", "error");
        })
        .finally(() => {
          if (command === "export") return;
          if (document.querySelector(".inko-modal, .board-drawer")) return;
          focusCanvas();
        });
    },
    [apiRef, fitToScreen, pushToast, setExportOpen],
  );

  const handleContextMenu = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (!target) return;

      // Leave native text editing menus alone inside inputs and the canvas text editor.
      if (
        target.closest(
          "input, textarea, select, [contenteditable='true'], .excalidraw-wysiwyg",
        )
      ) {
        return;
      }

      event.preventDefault();

      if (
        target.closest(
          ".onboarding, .board-drawer, .inko-modal, .inko-overlay, .share-popover, .props-sidebar, .tool-dock, .corner-controls, .canvas-top-right, .canvas-menu-btn, .inko-toast, .inko-ctx",
        )
      ) {
        return;
      }
      if (!target.closest(".inko-canvas-wrap")) return;
      if (showWelcomeRef.current) return;

      const { clientX, clientY } = event;
      // Let the engine finish any selection update it performs for the right-click.
      window.setTimeout(() => {
        const api = apiRef.current;
        if (!api) return;
        const appState = api.getAppState();
        const selectedMap = (appState.selectedElementIds ?? {}) as Record<string, boolean>;
        const selectedIdSet = new Set(
          Object.keys(selectedMap).filter((id) => selectedMap[id]),
        );
        const liveElements = api.getSceneElements().filter((el) => !el.isDeleted);
        const expanded = expandSelection(liveElements, selectedIdSet);
        const primarySelected = liveElements.filter(
          (el) => selectedIdSet.has(el.id) && !isBoundTextOfSelection(el, selectedIdSet),
        );

        setContextMenu({
          x: clientX,
          y: clientY,
          rawX: clientX,
          rawY: clientY,
          hasSelection: expanded.length > 0,
          selectedCount: primarySelected.length,
          canGroup: primarySelected.length >= 2,
          canUngroup: expanded.some((el) => el.groupIds?.length > 0),
          allLocked: primarySelected.length > 0 && primarySelected.every((el) => el.locked),
          hasText: expanded.some(
            (el) =>
              el.type === "text" &&
              Boolean(String((el as { text?: string }).text ?? "").trim()),
          ),
          arrangeOpen: false,
        });
      }, 0);
    },
    [apiRef, showWelcomeRef],
  );

  const contextMenuOpen = contextMenu !== null;

  // Keep the context menu inside the viewport, even when its Arrange list expands.
  useLayoutEffect(() => {
    if (!contextMenu) return;
    const node = contextMenuRef.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    const margin = 8;
    const x = Math.max(
      margin,
      Math.min(contextMenu.rawX, window.innerWidth - rect.width - margin),
    );
    const y = Math.max(
      margin,
      Math.min(contextMenu.rawY, window.innerHeight - rect.height - margin),
    );
    if (Math.abs(x - contextMenu.x) > 0.5 || Math.abs(y - contextMenu.y) > 0.5) {
      setContextMenu((prev) => (prev ? { ...prev, x, y } : prev));
    }
  }, [contextMenu]);

  // Dismiss on outside press, Escape, blur, resize, or when another surface opens.
  useEffect(() => {
    if (!contextMenuOpen) return;
    if (surfacesOpen) {
      setContextMenu(null);
      return;
    }
    const onPointerDown = (event: PointerEvent) => {
      const node = contextMenuRef.current;
      if (node && event.target instanceof Node && node.contains(event.target)) return;
      setContextMenu(null);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setContextMenu(null);
      }
    };
    const close = () => setContextMenu(null);
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("blur", close);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("blur", close);
      window.removeEventListener("resize", close);
    };
  }, [contextMenuOpen, surfacesOpen]);

  return {
    contextMenu,
    contextMenuRef,
    hasStyleClipboard,
    runContextCommand,
    handleContextMenu,
  };
}
