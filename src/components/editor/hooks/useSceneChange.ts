"use client";

import {
  useCallback,
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
} from "react";
import { FONT_FAMILY } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { OrderedExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { pickPersistableAppState, type PersistedBoard } from "@/lib/storage";
import { DEFAULT_TITLE, LIGHT_PAPER } from "../lib/constants";
import { enterLinearPointEditor, fingerprintOf } from "../lib/editor-utils";
import { isBoundLabel } from "../lib/element-actions";
import type {
  ArrowheadValue,
  SelectionInfo,
  StyleArrowType,
  StyleEdge,
  StyleState,
  Theme,
  ToolType,
} from "../lib/types";

export type SceneChangeAppState = {
  theme?: string;
  activeTool?: { type?: string };
  zoom?: { value?: number };
  currentItemStrokeColor?: string;
  currentItemBackgroundColor?: string;
  currentItemFillStyle?: string;
  currentItemStrokeWidth?: number;
  currentItemStrokeStyle?: string;
  currentItemRoughness?: number;
  currentItemFontFamily?: number;
  currentItemFontSize?: number;
  currentItemRoundness?: string;
  currentItemArrowType?: string;
  currentItemStartArrowhead?: string | null;
  currentItemEndArrowhead?: string | null;
  editingLinearElement?: unknown;
  viewBackgroundColor?: string;
  selectedElementIds?: Record<string, boolean>;
};

export type UseSceneChangeOptions = {
  apiRef: MutableRefObject<ExcalidrawImperativeAPI | null>;
  titleRef: MutableRefObject<string>;
  hasContentRef: MutableRefObject<boolean>;
  themeRef: MutableRefObject<Theme>;
  activeToolRef: MutableRefObject<ToolType>;
  zoomRef: MutableRefObject<number>;
  styleKeyRef: MutableRefObject<string>;
  autoLinearEditIdRef: MutableRefObject<string | null>;
  countRef: MutableRefObject<number>;
  showWelcomeRef: MutableRefObject<boolean>;
  fingerprintRef: MutableRefObject<string | null>;
  setTheme: (theme: Theme) => void;
  setActiveTool: (tool: ToolType) => void;
  setZoomPercent: (value: number) => void;
  setSelectionInfo: Dispatch<SetStateAction<SelectionInfo>>;
  setStyleState: (style: StyleState) => void;
  setElementCount: (count: number) => void;
  setShowWelcome: (show: boolean) => void;
  syncCollabSelection: (selectedMap: Record<string, boolean>) => void;
  notifySceneChanged: () => void;
  queueSave: (snapshot: PersistedBoard) => void;
};

/** Keeps Inko UI state, autosave and collaboration in sync with Excalidraw scene changes. */
export function useSceneChange({
  apiRef,
  titleRef,
  hasContentRef,
  themeRef,
  activeToolRef,
  zoomRef,
  styleKeyRef,
  autoLinearEditIdRef,
  countRef,
  showWelcomeRef,
  fingerprintRef,
  setTheme,
  setActiveTool,
  setZoomPercent,
  setSelectionInfo,
  setStyleState,
  setElementCount,
  setShowWelcome,
  syncCollabSelection,
  notifySceneChanged,
  queueSave,
}: UseSceneChangeOptions) {
  return useCallback(
    (
      elements: readonly OrderedExcalidrawElement[],
      appState: SceneChangeAppState,
      files: Record<string, unknown>,
    ) => {
      const nextTheme: Theme = appState.theme === "dark" ? "dark" : "light";
      if (nextTheme !== themeRef.current) {
        themeRef.current = nextTheme;
        setTheme(nextTheme);
      }

      const nextTool = (appState.activeTool?.type ?? "selection") as ToolType;
      if (nextTool !== activeToolRef.current) {
        activeToolRef.current = nextTool;
        setActiveTool(nextTool);
      }

      const zoomValue = appState.zoom?.value ?? 1;
      const nextZoom = Math.round(zoomValue * 100);
      if (nextZoom !== zoomRef.current) {
        zoomRef.current = nextZoom;
        setZoomPercent(nextZoom);
      }

      const selectedMap = (appState.selectedElementIds ?? {}) as Record<string, boolean>;
      const selectedLive = elements.filter(
        (el) => !el.isDeleted && selectedMap[el.id] === true,
      );
      const primary = selectedLive.find((el) => !isBoundLabel(el, selectedMap)) ?? selectedLive[0];
      const primarySelected = selectedLive.filter((el) => !isBoundLabel(el, selectedMap));
      const selectedCount = primarySelected.length;
      const allLocked = selectedCount > 0 && primarySelected.every((el) => el.locked);
      const selectedTypes = Array.from(new Set(primarySelected.map((el) => el.type))).sort();
      const hasBoundText =
        selectedCount > 0 &&
        primarySelected.every((el) => {
          if (el.type === "text") return true;
          const bound = el.boundElements?.find((item) => item.type === "text");
          if (!bound) return false;
          return elements.some(
            (candidate) =>
              candidate.id === bound.id &&
              !candidate.isDeleted &&
              candidate.type === "text",
          );
        });
      setSelectionInfo((prev) => {
        const sameTypes =
          prev.types.length === selectedTypes.length &&
          prev.types.every((type, index) => type === selectedTypes[index]);
        return prev.count === selectedCount &&
          prev.allLocked === allLocked &&
          prev.hasBoundText === hasBoundText &&
          sameTypes
          ? prev
          : { count: selectedCount, allLocked, types: selectedTypes, hasBoundText };
      });

      let textEl:
        | (OrderedExcalidrawElement & { fontSize?: number; fontFamily?: number })
        | undefined;
      if (primary?.type === "text") {
        textEl = primary as OrderedExcalidrawElement & {
          fontSize?: number;
          fontFamily?: number;
        };
      } else if (primary?.boundElements) {
        const bound = primary.boundElements.find((item) => item.type === "text");
        if (bound) {
          const candidate = elements.find((el) => el.id === bound.id && !el.isDeleted);
          if (candidate?.type === "text") {
            textEl = candidate as OrderedExcalidrawElement & {
              fontSize?: number;
              fontFamily?: number;
            };
          }
        }
      }
      const arrowEl =
        primary?.type === "arrow"
          ? primary
          : selectedLive.find((el) => el.type === "arrow");
      const supportsEdges =
        primary &&
        ["rectangle", "diamond", "ellipse", "image", "frame", "magicframe"].includes(
          primary.type,
        );

      const stroke = primary?.strokeColor ?? appState.currentItemStrokeColor ?? "#0B1D3F";
      const fill = primary?.backgroundColor ?? appState.currentItemBackgroundColor ?? "transparent";
      const fillStyle = primary?.fillStyle ?? appState.currentItemFillStyle ?? "solid";
      const strokeWidth = Number(primary?.strokeWidth ?? appState.currentItemStrokeWidth ?? 2);
      const strokeStyle = primary?.strokeStyle ?? appState.currentItemStrokeStyle ?? "solid";
      const roughness = Number(primary?.roughness ?? appState.currentItemRoughness ?? 1);
      const edges: StyleEdge = supportsEdges
        ? primary?.roundness
          ? "round"
          : "sharp"
        : appState.currentItemRoundness === "sharp"
          ? "sharp"
          : "round";
      const arrowType: StyleArrowType = arrowEl
        ? "elbowed" in arrowEl && (arrowEl as { elbowed?: boolean }).elbowed
          ? "elbow"
          : arrowEl.roundness
            ? "round"
            : "sharp"
        : appState.currentItemArrowType === "round"
          ? "round"
          : appState.currentItemArrowType === "elbow"
            ? "elbow"
            : "sharp";
      const arrowheadEl = arrowEl as unknown as
        | { startArrowhead?: string | null; endArrowhead?: string | null }
        | undefined;
      const startArrowhead: ArrowheadValue = arrowheadEl
        ? arrowheadEl.startArrowhead ?? null
        : appState.currentItemStartArrowhead ?? null;
      const endArrowhead: ArrowheadValue = arrowheadEl
        ? arrowheadEl.endArrowhead ?? null
        : appState.currentItemEndArrowhead ?? "arrow";
      const fontFamily = Number(
        textEl?.fontFamily ?? appState.currentItemFontFamily ?? FONT_FAMILY.Excalifont,
      );
      const fontSize = Number(textEl?.fontSize ?? appState.currentItemFontSize ?? 20);
      const bg = String(appState.viewBackgroundColor ?? LIGHT_PAPER);
      const nextStyle: StyleState = {
        stroke,
        fill,
        fillStyle: String(fillStyle),
        strokeWidth,
        strokeStyle: String(strokeStyle),
        roughness,
        edges,
        arrowType,
        startArrowhead,
        endArrowhead,
        fontFamily,
        fontSize,
        bg,
      };
      const styleKey = JSON.stringify(nextStyle);
      if (styleKey !== styleKeyRef.current) {
        styleKeyRef.current = styleKey;
        setStyleState(nextStyle);
      }

      syncCollabSelection(selectedMap);

      // Selecting a single arrow or line opens Excalidraw's multi-point editor
      // automatically so every vertex and segment midpoint can be dragged directly.
      const linearCandidate =
        primarySelected.length === 1 &&
        primary &&
        (primary.type === "arrow" || primary.type === "line")
          ? primary
          : null;
      const linearCandidateId =
        linearCandidate && !linearCandidate.locked ? linearCandidate.id : null;
      if (!linearCandidateId) {
        autoLinearEditIdRef.current = null;
      } else if (linearCandidateId !== autoLinearEditIdRef.current) {
        autoLinearEditIdRef.current = linearCandidateId;
        const activeToolType = appState.activeTool?.type ?? "selection";
        const alreadyEditing = Boolean(appState.editingLinearElement);
        const isElbow =
          linearCandidate?.type === "arrow" &&
          "elbowed" in linearCandidate &&
          Boolean((linearCandidate as { elbowed?: boolean }).elbowed);
        if (activeToolType === "selection" && !alreadyEditing && !isElbow) {
          window.setTimeout(() => {
            const api = apiRef.current;
            if (api) enterLinearPointEditor(api, linearCandidateId);
          }, 0);
        }
      }

      const content = elements.some((el) => !el.isDeleted);
      hasContentRef.current = content;
      const count = elements.filter((el) => !el.isDeleted).length;
      if (count !== countRef.current) {
        countRef.current = count;
        setElementCount(count);
      }
      if (content && showWelcomeRef.current) {
        showWelcomeRef.current = false;
        setShowWelcome(false);
      }

      const appStateRecord = appState as Record<string, unknown>;
      const picked = pickPersistableAppState(appStateRecord);
      const snapshotTitle = titleRef.current.trim() || DEFAULT_TITLE;
      const fingerprint = fingerprintOf(elements, picked, files, snapshotTitle);
      if (fingerprint === fingerprintRef.current) return;
      fingerprintRef.current = fingerprint;

      notifySceneChanged();
      queueSave({
        schema: 1,
        title: snapshotTitle,
        elements: elements.map((el) => ({ ...el })),
        appState: picked,
        files: { ...files },
        savedAt: Date.now(),
        source: "local",
      });
    },
    [notifySceneChanged, queueSave, syncCollabSelection],
  );}
