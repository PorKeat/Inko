"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type MutableRefObject,
} from "react";
import {
  CaptureUpdateAction,
  convertToExcalidrawElements,
  exportToBlob,
  exportToSvg,
  loadFromBlob,
  serializeAsJSON,
  viewportCoordsToSceneCoords,
} from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { PersistedBoard } from "@/lib/storage";
import { DEFAULT_TITLE, LIGHT_PAPER } from "../lib/constants";
import { fileBase, triggerDownload } from "../lib/editor-utils";
import type { CloudSummary, ExportFormat, Theme, ToastTone, ToolType } from "../lib/types";

type UseEditorIOOptions = {
  apiRef: MutableRefObject<ExcalidrawImperativeAPI | null>;
  titleRef: MutableRefObject<string>;
  themeRef: MutableRefObject<Theme>;
  activeToolRef: MutableRefObject<ToolType>;
  setTitle: (title: string) => void;
  setActiveTool: (tool: ToolType) => void;
  setExportOpen: (open: boolean) => void;
  setDrawerOpen: (open: boolean) => void;
  setTheme: (theme: Theme) => void;
  dismissWelcome: () => void;
  leaveActiveSession: () => void;
  buildLiveSnapshot: () => PersistedBoard | null;
  pushToast: (message: string, tone?: ToastTone) => void;
  drawerOpen: boolean;
  drawerView: "menu" | "cloud";
};

/** File import, image insertion, exports and cloud board snapshots. */
export function useEditorIO({
  apiRef,
  titleRef,
  themeRef,
  activeToolRef,
  setTitle,
  setActiveTool,
  setExportOpen,
  setDrawerOpen,
  setTheme,
  dismissWelcome,
  leaveActiveSession,
  buildLiveSnapshot,
  pushToast,
  drawerOpen,
  drawerView,
}: UseEditorIOOptions) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const [exporting, setExporting] = useState<ExportFormat | null>(null);
  const [cloudBoards, setCloudBoards] = useState<CloudSummary[]>([]);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [cloudSaving, setCloudSaving] = useState(false);
  const [cloudOpeningId, setCloudOpeningId] = useState<string | null>(null);

  const openFilePicker = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleFileInputChange = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const input = event.currentTarget;
      const file = input.files?.[0];
      input.value = "";
      if (!file) return;
      const api = apiRef.current;
      if (!api) return;
      try {
        if (file.size > 40 * 1024 * 1024) throw new Error("Board file is too large");
        const restored = await loadFromBlob(file, api.getAppState(), api.getSceneElements());
        leaveActiveSession();
        api.addFiles(Object.values(restored.files));
        api.updateScene({
          elements: restored.elements,
          appState: {
            ...restored.appState,
            showWelcomeScreen: false,
            theme: themeRef.current,
            viewBackgroundColor:
              typeof restored.appState.viewBackgroundColor === "string"
                ? restored.appState.viewBackgroundColor
                : LIGHT_PAPER,
          } as never,
          captureUpdate: CaptureUpdateAction.IMMEDIATELY,
        });
        const nextTitle = file.name.replace(/\.(excalidraw|inko|json)$/i, "") || "Imported board";
        titleRef.current = nextTitle;
        setTitle(nextTitle);
        dismissWelcome();
        setDrawerOpen(false);
        activeToolRef.current = "selection";
        setActiveTool("selection");
        api.setActiveTool({ type: "selection" });
        window.setTimeout(() => {
          try {
            api.scrollToContent(restored.elements, {
              fitToContent: true,
              animate: true,
              duration: 280,
            });
          } catch {
            // Optional convenience.
          }
        }, 80);
        pushToast(`Opened ${file.name}`, "success");
      } catch {
        pushToast("Couldn't open that file. Choose an Inko or Excalidraw board.", "error");
      }
    },
    [dismissWelcome, leaveActiveSession, pushToast],
  );

  const handleImageInputChange = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const input = event.currentTarget;
      const file = input.files?.[0];
      input.value = "";
      if (!file) return;
      const api = apiRef.current;
      if (!api) return;
      if (!file.type.startsWith("image/")) {
        pushToast("Choose an image file to place on the canvas.", "error");
        return;
      }
      try {
        const dataURL = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error("Could not read image"));
          reader.readAsDataURL(file);
        });
        const image = new window.Image();
        image.src = dataURL;
        await new Promise<void>((resolve, reject) => {
          image.onload = () => resolve();
          image.onerror = () => reject(new Error("Could not load image"));
        });
        const ratio = Math.min(1, 460 / image.naturalWidth, 360 / image.naturalHeight);
        const width = Math.max(40, Math.round(image.naturalWidth * ratio));
        const height = Math.max(40, Math.round(image.naturalHeight * ratio));
        const fileId = `inko-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        const appState = api.getAppState();
        const center = viewportCoordsToSceneCoords(
          { clientX: appState.width / 2, clientY: appState.height / 2 },
          appState,
        );
        api.addFiles([
          {
            id: fileId as never,
            dataURL: dataURL as never,
            mimeType: file.type as never,
            created: Date.now(),
            lastRetrieved: Date.now(),
          },
        ]);
        const [element] = convertToExcalidrawElements(
          [
            {
              type: "image",
              x: center.x - width / 2,
              y: center.y - height / 2,
              width,
              height,
              fileId,
            },
          ] as never,
          { regenerateIds: true },
        );
        const nextElements = [...api.getSceneElements(), element];
        api.updateScene({
          elements: nextElements,
          appState: {
            selectedElementIds: { [element.id]: true },
          } as never,
          captureUpdate: CaptureUpdateAction.IMMEDIATELY,
        });
        api.setActiveTool({ type: "selection" });
        activeToolRef.current = "selection";
        setActiveTool("selection");
        dismissWelcome();
        pushToast("Image added to the canvas.", "success");
      } catch {
        pushToast("Couldn't add that image. Try a PNG, JPG, or WebP.", "error");
      }
    },
    [dismissWelcome, pushToast],
  );

  const setThemeMode = useCallback((next: Theme) => {
    const api = apiRef.current;
    themeRef.current = next;
    setTheme(next);
    document.documentElement.classList.toggle("inko-theme-dark", next === "dark");
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", next === "dark" ? "#0b1220" : "#f7f9fd");
    if (api) {
      api.updateScene({
        appState: { theme: next } as never,
        captureUpdate: CaptureUpdateAction.NEVER,
      });
    }
  }, []);

  const setPaper = useCallback(
    (color: string) => {
      const api = apiRef.current;
      if (!api) return;
      api.updateScene({ appState: { viewBackgroundColor: color } as never });
    },
    [],
  );

  const handleExport = useCallback(
    async (format: ExportFormat) => {
      const api = apiRef.current;
      if (!api) return;
      const elements = api.getSceneElements().filter((el) => !el.isDeleted);
      if (elements.length === 0) {
        pushToast("Draw something first, then export it.", "error");
        return;
      }
      setExporting(format);
      const base = fileBase(titleRef.current);
      try {
        const appState = api.getAppState();
        const files = api.getFiles();
        if (format === "png") {
          const blob = await exportToBlob({
            elements: elements as never,
            appState: {
              ...appState,
              exportBackground: true,
              viewBackgroundColor: appState.viewBackgroundColor,
            } as never,
            files,
            mimeType: "image/png",
            exportPadding: 32,
            getDimensions: (width: number, height: number) => ({ width, height, scale: 2 }),
          });
          triggerDownload(blob, `${base}.png`);
        } else if (format === "svg") {
          const svg = await exportToSvg({
            elements: elements as never,
            appState: { ...appState, exportBackground: true } as never,
            files,
            exportPadding: 32,
          });
          const text = new XMLSerializer().serializeToString(svg);
          triggerDownload(new Blob([text], { type: "image/svg+xml" }), `${base}.svg`);
        } else {
          const json = serializeAsJSON(
            elements as never,
            { ...appState, name: titleRef.current.trim() || DEFAULT_TITLE },
            files,
            "local",
          );
          triggerDownload(new Blob([json], { type: "application/json" }), `${base}.excalidraw`);
        }
        setExporting(null);
        setExportOpen(false);
        pushToast(
          format === "json"
            ? "Board file saved to your downloads."
            : `${format.toUpperCase()} image saved to your downloads.`,
          "success",
        );
      } catch {
        setExporting(null);
        pushToast("Couldn't export that board. Please try again.", "error");
      }
    },
    [pushToast],
  );

  const refreshCloudBoards = useCallback(async () => {
    setCloudLoading(true);
    try {
      const response = await fetch("/api/boards", { cache: "no-store" });
      if (!response.ok) throw new Error("Could not load cloud boards");
      const data = (await response.json()) as { boards?: CloudSummary[] };
      setCloudBoards(Array.isArray(data.boards) ? data.boards : []);
    } catch {
      pushToast("Cloud boards are unavailable right now.", "error");
    } finally {
      setCloudLoading(false);
    }
  }, [pushToast]);

  const handleSaveToCloud = useCallback(async () => {
    const snapshot = buildLiveSnapshot();
    if (!snapshot) return;
    if (snapshot.elements.length === 0) {
      pushToast("Draw something first, then save it to the cloud.", "error");
      return;
    }
    setCloudSaving(true);
    try {
      const response = await fetch("/api/boards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: snapshot.title,
          elements: snapshot.elements,
          appState: snapshot.appState,
          files: snapshot.files,
        }),
      });
      if (!response.ok) throw new Error("Cloud save failed");
      const data = (await response.json()) as { board?: { title?: string } };
      pushToast(`Saved “${data.board?.title ?? snapshot.title}” to cloud.`, "success");
      await refreshCloudBoards();
    } catch {
      pushToast("Couldn't save to cloud. Check the server and try again.", "error");
    } finally {
      setCloudSaving(false);
    }
  }, [buildLiveSnapshot, pushToast, refreshCloudBoards]);

  const openCloudBoard = useCallback(
    async (id: string) => {
      const api = apiRef.current;
      if (!api) return;
      setCloudOpeningId(id);
      try {
        const response = await fetch(`/api/boards/${id}`, { cache: "no-store" });
        if (!response.ok) throw new Error("Could not load board");
        const data = (await response.json()) as {
          board?: {
            title?: string;
            elements?: unknown[];
            appState?: Record<string, unknown>;
            files?: Record<string, unknown>;
          };
        };
        const board = data.board;
        if (!board?.elements) throw new Error("Board missing");
        const file = new Blob(
          [
            JSON.stringify({
              type: "excalidraw",
              version: 2,
              source: window.location.origin,
              elements: board.elements,
              appState: board.appState ?? {},
              files: board.files ?? {},
            }),
          ],
          { type: "application/json" },
        );
        const restored = await loadFromBlob(file, api.getAppState(), api.getSceneElements());
        leaveActiveSession();
        api.addFiles(Object.values(restored.files));
        api.updateScene({
          elements: restored.elements,
          appState: {
            ...restored.appState,
            showWelcomeScreen: false,
            theme: themeRef.current,
            viewBackgroundColor:
              typeof restored.appState.viewBackgroundColor === "string"
                ? restored.appState.viewBackgroundColor
                : LIGHT_PAPER,
          } as never,
          captureUpdate: CaptureUpdateAction.IMMEDIATELY,
        });
        const nextTitle = board.title?.trim() || "Cloud board";
        titleRef.current = nextTitle;
        setTitle(nextTitle);
        dismissWelcome();
        setDrawerOpen(false);
        activeToolRef.current = "selection";
        setActiveTool("selection");
        api.setActiveTool({ type: "selection" });
        window.setTimeout(() => {
          try {
            api.scrollToContent(restored.elements, {
              fitToContent: true,
              animate: true,
              duration: 280,
            });
          } catch {
            // Optional convenience.
          }
        }, 80);
        pushToast(`Opened “${nextTitle}” from cloud.`, "success");
      } catch {
        pushToast("Couldn't open that cloud board.", "error");
      } finally {
        setCloudOpeningId(null);
      }
    },
    [dismissWelcome, leaveActiveSession, pushToast],
  );

  // Load the cloud list whenever the cloud view opens.
  useEffect(() => {
    if (drawerOpen && drawerView === "cloud") void refreshCloudBoards();
  }, [drawerOpen, drawerView, refreshCloudBoards]);

  return {
    fileInputRef,
    imageInputRef,
    exporting,
    cloudBoards,
    cloudLoading,
    cloudSaving,
    cloudOpeningId,
    openFilePicker,
    handleFileInputChange,
    handleImageInputChange,
    handleExport,
    refreshCloudBoards,
    handleSaveToCloud,
    openCloudBoard,
    setThemeMode,
    setPaper,
  };
}
