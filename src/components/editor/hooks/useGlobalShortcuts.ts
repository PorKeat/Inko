"use client";

import { useEffect } from "react";
import { isTypingTarget } from "../lib/element-actions";
import type { ExportFormat } from "../lib/types";

type UseGlobalShortcutsOptions = {
  exportOpen: boolean;
  aboutOpen: boolean;
  confirmNewOpen: boolean;
  collabOpen: boolean;
  drawerOpen: boolean;
  sidebarOpen: boolean;
  setExportOpen: (open: boolean) => void;
  setAboutOpen: (open: boolean) => void;
  setConfirmNewOpen: (open: boolean) => void;
  setCollabOpen: (open: boolean) => void;
  setDrawerOpen: (open: boolean) => void;
  setSidebarOpen: (open: boolean) => void;
  handleExport: (format: ExportFormat) => Promise<void> | void;
  openFilePicker: () => void;
};

/** Escape closes the topmost surface; Cmd/Ctrl shortcuts handle save, open and export. */
export function useGlobalShortcuts({
  exportOpen,
  aboutOpen,
  confirmNewOpen,
  collabOpen,
  drawerOpen,
  sidebarOpen,
  setExportOpen,
  setAboutOpen,
  setConfirmNewOpen,
  setCollabOpen,
  setDrawerOpen,
  setSidebarOpen,
  handleExport,
  openFilePicker,
}: UseGlobalShortcutsOptions) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        // Escape inside the canvas text editor belongs to Excalidraw (finish editing).
        if (event.target instanceof Element && event.target.closest(".excalidraw-wysiwyg")) {
          return;
        }
        if (exportOpen) {
          event.preventDefault();
          event.stopPropagation();
          setExportOpen(false);
        } else if (aboutOpen) {
          event.preventDefault();
          event.stopPropagation();
          setAboutOpen(false);
        } else if (confirmNewOpen) {
          event.preventDefault();
          event.stopPropagation();
          setConfirmNewOpen(false);
        } else if (collabOpen) {
          event.preventDefault();
          event.stopPropagation();
          setCollabOpen(false);
        } else if (drawerOpen) {
          event.preventDefault();
          event.stopPropagation();
          setDrawerOpen(false);
        } else if (sidebarOpen) {
          event.preventDefault();
          event.stopPropagation();
          setSidebarOpen(false);
        }
        return;
      }

      if (
        event.key === "?" &&
        !isTypingTarget(event.target) &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey
      ) {
        event.preventDefault();
        event.stopImmediatePropagation();
        setAboutOpen(true);
        return;
      }

      if ((event.metaKey || event.ctrlKey) && !event.altKey) {
        const key = event.key.toLowerCase();
        if (!event.shiftKey && key === "s") {
          event.preventDefault();
          event.stopImmediatePropagation();
          void handleExport("json");
        } else if (!event.shiftKey && key === "o") {
          event.preventDefault();
          event.stopImmediatePropagation();
          openFilePicker();
        } else if (event.shiftKey && key === "e") {
          event.preventDefault();
          event.stopImmediatePropagation();
          setExportOpen(true);
        }
      }
    };

    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [
    aboutOpen,
    collabOpen,
    confirmNewOpen,
    drawerOpen,
    exportOpen,
    handleExport,
    openFilePicker,
    sidebarOpen,
  ]);
}
