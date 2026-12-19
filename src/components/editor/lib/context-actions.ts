import {
  CaptureUpdateAction,
  convertToExcalidrawElements,
  exportToClipboard,
  getCommonBounds,
  getTextFromElements,
  newElementWith,
} from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { OrderedExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import {
  buildStyleUpdates,
  cloneFragment,
  deleteElementsFromScene,
  expandSelection,
  extractStyle,
  isBoundTextOfSelection,
  makeElementId,
  reorderElements,
  selectionForClones,
  writeSystemClipboardText,
} from "./element-actions";
import type { ContextCommand, ReorderMode, StyleClipboard, ToastTone } from "./types";

type MutableRef<T> = { current: T };

export type ContextActionDeps = {
  clipboardRef: MutableRef<OrderedExcalidrawElement[] | null>;
  pasteCountRef: MutableRef<number>;
  styleClipboardRef: MutableRef<StyleClipboard | null>;
  setHasStyleClipboard: (value: boolean) => void;
  pushToast: (message: string, tone?: ToastTone) => void;
  fitToScreen: () => void;
  setExportOpen: (open: boolean) => void;
};

/** Execute one right-click menu command against the current Excalidraw scene. */
export async function executeContextCommand(
  command: ContextCommand,
  api: ExcalidrawImperativeAPI,
  deps: ContextActionDeps,
) {
  const {
    clipboardRef,
    pasteCountRef,
    styleClipboardRef,
    setHasStyleClipboard,
    pushToast,
    fitToScreen,
    setExportOpen,
  } = deps;
  const allElements = api.getSceneElements();
  const appState = api.getAppState();
  const selectedMap = (appState.selectedElementIds ?? {}) as Record<string, boolean>;
  const selectedIdSet = new Set(
    Object.keys(selectedMap).filter((id) => selectedMap[id]),
  );
  const liveElements = allElements.filter((el) => !el.isDeleted);
  const selected = expandSelection(liveElements, selectedIdSet);
  const selectedIds = new Set(selected.map((el) => el.id));
  const primarySelected = liveElements.filter(
    (el) => selectedIdSet.has(el.id) && !isBoundTextOfSelection(el, selectedIdSet),
  );

  const selectionOnly = () => {
    if (selected.length > 0) return true;
    pushToast("Select something on the canvas first.", "default");
    return false;
  };

  switch (command) {
    case "copy":
    case "cut": {
      if (!selectionOnly()) return;
      const fragment = JSON.parse(
        JSON.stringify(selected),
      ) as OrderedExcalidrawElement[];
      clipboardRef.current = fragment;
      pasteCountRef.current = 0;
      const writePromise = writeSystemClipboardText(
        JSON.stringify({ type: "excalidraw/clipboard", elements: fragment }),
      );
      if (command === "cut") {
        const { elements: next } = deleteElementsFromScene(allElements, selectedIds);
        api.updateScene({
          elements: next,
          appState: {
            selectedElementIds: {},
            selectedGroupIds: {},
            selectedLinearElement: null,
            editingLinearElement: null,
          } as never,
          captureUpdate: CaptureUpdateAction.IMMEDIATELY,
        });
      }
      await writePromise;
      pushToast(
        command === "cut"
          ? `Cut ${selected.length} ${selected.length === 1 ? "element" : "elements"}.`
          : `Copied ${selected.length} ${selected.length === 1 ? "element" : "elements"}.`,
        "success",
      );
      return;
    }
    case "paste": {
      let fragment = clipboardRef.current;
      if (!fragment?.length) {
        try {
          const text = await navigator.clipboard.readText();
          const parsed = JSON.parse(text) as {
            type?: string;
            elements?: OrderedExcalidrawElement[];
          };
          if (parsed?.type === "excalidraw/clipboard" && Array.isArray(parsed.elements)) {
            fragment = parsed.elements.filter(
              (el) =>
                el &&
                typeof el === "object" &&
                !el.isDeleted &&
                typeof el.id === "string",
            );
          }
        } catch {
          fragment = null;
        }
      }
      if (!fragment?.length) {
        pushToast("Nothing to paste yet. Copy an element first.", "default");
        return;
      }
      pasteCountRef.current += 1;
      const offset = 20 * pasteCountRef.current;
      const { clones } = cloneFragment(fragment, offset, offset);
      const cloneIds = new Set(clones.map((el) => el.id));
      api.updateScene({
        elements: [...allElements, ...clones],
        appState: {
          selectedElementIds: selectionForClones(clones, cloneIds),
          selectedGroupIds: {},
          selectedLinearElement: null,
          editingLinearElement: null,
        } as never,
        captureUpdate: CaptureUpdateAction.IMMEDIATELY,
      });
      pushToast(
        `Pasted ${clones.length} ${clones.length === 1 ? "element" : "elements"}.`,
        "success",
      );
      return;
    }
    case "wrap-frame": {
      if (!selectionOnly()) return;
      const [minX, minY, maxX, maxY] = getCommonBounds(selected as never);
      const padding = 40;
      const [frameEl] = convertToExcalidrawElements(
        [
          {
            type: "frame",
            children: [],
            name: "Frame",
            x: minX - padding,
            y: minY - padding,
            width: Math.max(120, maxX - minX + padding * 2),
            height: Math.max(80, maxY - minY + padding * 2),
          },
        ] as never,
        { regenerateIds: true },
      );
      if (!frameEl) return;
      const frameId = frameEl.id;
      const next = allElements.map((el) =>
        selectedIds.has(el.id) && !el.isDeleted
          ? (newElementWith(
              el as never,
              { frameId } as never,
              true,
            ) as unknown as OrderedExcalidrawElement)
          : el,
      );
      next.push(frameEl);
      api.updateScene({
        elements: next,
        appState: {
          selectedElementIds: { [frameId]: true },
          selectedGroupIds: {},
          selectedLinearElement: null,
          editingLinearElement: null,
        } as never,
        captureUpdate: CaptureUpdateAction.IMMEDIATELY,
      });
      pushToast("Wrapped selection in a frame.", "success");
      return;
    }
    case "copy-png":
    case "copy-svg": {
      if (!selectionOnly()) return;
      const type = command === "copy-png" ? "png" : "svg";
      try {
        await exportToClipboard({
          elements: selected as never,
          appState: {
            ...appState,
            exportBackground: true,
            viewBackgroundColor: appState.viewBackgroundColor,
          } as never,
          files: api.getFiles(),
          type,
        });
        pushToast(
          type === "png"
            ? "Copied PNG image to clipboard."
            : "Copied SVG image to clipboard.",
          "success",
        );
      } catch {
        pushToast(
          `Couldn't copy ${type.toUpperCase()} — check your browser's clipboard permission.`,
          "error",
        );
      }
      return;
    }
    case "copy-text": {
      if (!selectionOnly()) return;
      const text = getTextFromElements(selected as never, "\n").trim();
      if (!text) {
        pushToast("No text to copy — select a text element.", "default");
        return;
      }
      const ok = await writeSystemClipboardText(text);
      pushToast(
        ok ? "Copied text to clipboard." : "Couldn't copy text — clipboard is unavailable.",
        ok ? "success" : "error",
      );
      return;
    }
    case "copy-styles": {
      if (!selectionOnly()) return;
      styleClipboardRef.current = extractStyle(selected[0]);
      setHasStyleClipboard(true);
      pushToast("Style copied.", "success");
      return;
    }
    case "paste-styles": {
      const style = styleClipboardRef.current;
      if (!style) {
        pushToast("Copy a style first.", "default");
        return;
      }
      if (!selectionOnly()) return;
      const next = allElements.map((el) => {
        if (!selectedIds.has(el.id) || el.isDeleted) return el;
        const updates = buildStyleUpdates(el, style);
        if (!Object.keys(updates).length) return el;
        return newElementWith(
          el as never,
          updates as never,
          true,
        ) as unknown as OrderedExcalidrawElement;
      });
      api.updateScene({
        elements: next,
        captureUpdate: CaptureUpdateAction.IMMEDIATELY,
      });
      pushToast("Style pasted.", "success");
      return;
    }
    case "group": {
      if (!selectionOnly()) return;
      if (primarySelected.length < 2) {
        pushToast("Select two or more elements to group.", "default");
        return;
      }
      const groupId = makeElementId();
      const next = allElements.map((el) =>
        selectedIds.has(el.id) && !el.isDeleted
          ? (newElementWith(
              el as never,
              { groupIds: [...el.groupIds, groupId] } as never,
              true,
            ) as unknown as OrderedExcalidrawElement)
          : el,
      );
      api.updateScene({
        elements: next,
        captureUpdate: CaptureUpdateAction.IMMEDIATELY,
      });
      pushToast("Grouped selection.", "success");
      return;
    }
    case "ungroup": {
      if (!selectionOnly()) return;
      const next = allElements.map((el) => {
        if (!selectedIds.has(el.id) || el.isDeleted || !el.groupIds?.length) return el;
        return newElementWith(
          el as never,
          { groupIds: el.groupIds.slice(0, -1) } as never,
          true,
        ) as unknown as OrderedExcalidrawElement;
      });
      api.updateScene({
        elements: next,
        captureUpdate: CaptureUpdateAction.IMMEDIATELY,
      });
      pushToast("Ungrouped selection.", "success");
      return;
    }
    case "bring-front":
    case "bring-forward":
    case "send-backward":
    case "send-back": {
      if (!selectionOnly()) return;
      const mode: ReorderMode =
        command === "bring-front"
          ? "front"
          : command === "bring-forward"
            ? "forward"
            : command === "send-backward"
              ? "backward"
              : "back";
      api.updateScene({
        elements: reorderElements(allElements, selectedIds, mode),
        captureUpdate: CaptureUpdateAction.IMMEDIATELY,
      });
      return;
    }
    case "duplicate": {
      if (!selectionOnly()) return;
      const { clones } = cloneFragment(selected, 20, 20);
      const cloneIds = new Set(clones.map((el) => el.id));
      api.updateScene({
        elements: [...allElements, ...clones],
        appState: {
          selectedElementIds: selectionForClones(clones, cloneIds),
          selectedGroupIds: {},
          selectedLinearElement: null,
          editingLinearElement: null,
        } as never,
        captureUpdate: CaptureUpdateAction.IMMEDIATELY,
      });
      pushToast(
        `Duplicated ${selected.length} ${selected.length === 1 ? "element" : "elements"}.`,
        "success",
      );
      return;
    }
    case "lock": {
      if (!selectionOnly()) return;
      const allLocked =
        primarySelected.length > 0 && primarySelected.every((el) => el.locked);
      const nextLocked = !allLocked;
      const next = allElements.map((el) =>
        selectedIds.has(el.id) && !el.isDeleted
          ? (newElementWith(
              el as never,
              { locked: nextLocked } as never,
              true,
            ) as unknown as OrderedExcalidrawElement)
          : el,
      );
      api.updateScene({
        elements: next,
        appState: {
          selectedLinearElement: nextLocked ? null : appState.selectedLinearElement,
          ...(nextLocked ? { editingLinearElement: null } : {}),
        } as never,
        captureUpdate: CaptureUpdateAction.IMMEDIATELY,
      });
      pushToast(
        nextLocked ? "Locked selection." : "Unlocked selection.",
        "success",
      );
      return;
    }
    case "delete": {
      if (!selectionOnly()) return;
      const { elements: next } = deleteElementsFromScene(allElements, selectedIds);
      api.updateScene({
        elements: next,
        appState: {
          selectedElementIds: {},
          selectedGroupIds: {},
          selectedLinearElement: null,
          editingLinearElement: null,
        } as never,
        captureUpdate: CaptureUpdateAction.IMMEDIATELY,
      });
      return;
    }
    case "select-all": {
      const ids: Record<string, boolean> = {};
      for (const el of liveElements) ids[el.id] = true;
      api.updateScene({
        appState: {
          selectedElementIds: ids,
          selectedGroupIds: {},
          selectedLinearElement: null,
          editingLinearElement: null,
        } as never,
      });
      return;
    }
    case "fit": {
      fitToScreen();
      return;
    }
    case "export": {
      setExportOpen(true);
      return;
    }
  }}
