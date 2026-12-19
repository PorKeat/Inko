"use client";

import { useCallback, useRef, useState } from "react";
import { Excalidraw, FONT_FAMILY } from "@excalidraw/excalidraw";
import "@excalidraw/excalidraw/index.css";
import "./styles/base.css";
import "./styles/legacy-dock.css";
import "./styles/onboarding.css";
import "./styles/drawer-cloud.css";
import "./styles/modals.css";
import "./styles/toast-motion.css";
import "./styles/responsive-legacy.css";
import "./styles/chrome-toolbar.css";
import "./styles/chrome-mobile.css";
import "./styles/context-menu.css";
import "./styles/sidebar-properties.css";
import "./styles/share-collab.css";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { AlertCircle, CheckCircle2, Info } from "lucide-react";
import { isValidRoomId, normalizeRoomId } from "@/lib/collab-shared";
import type { PersistedBoard } from "@/lib/storage";
import BootScreen from "./BootScreen";
import ContextMenu from "./components/ContextMenu";
import SharePanel from "./components/SharePanel";
import TopActions from "./components/TopActions";
import OnboardingCard from "./components/OnboardingCard";
import Toolbar from "./components/Toolbar";
import PropertiesSidebar from "./components/PropertiesSidebar";
import BoardDrawer from "./components/BoardDrawer";
import ExportModal from "./components/ExportModal";
import AboutModal from "./components/AboutModal";
import ConfirmNewModal from "./components/ConfirmNewModal";
import CornerControls from "./components/CornerControls";
import { applyStyleToSelection } from "./lib/style-actions";
import { useCollab } from "./hooks/useCollab";
import { useContextMenu } from "./hooks/useContextMenu";
import { useEditorIO } from "./hooks/useEditorIO";
import { useSceneChange } from "./hooks/useSceneChange";
import { useGlobalShortcuts } from "./hooks/useGlobalShortcuts";
import { useEditorAnimations } from "./hooks/useEditorAnimations";
import { useToast } from "./hooks/useToast";
import { useBoardPersistence } from "./hooks/useBoardPersistence";
import { useBoardSession } from "./hooks/useBoardSession";

import { DEFAULT_TITLE, LIGHT_PAPER, UI_OPTIONS } from "./lib/constants";
import type {
  SelectionInfo,
  StylePatch,
  StyleState,
  Theme,
  ToolType,
} from "./lib/types";
import { focusCanvas, sendUndoShortcut } from "./lib/editor-utils";


export default function InkoEditor({ autoSample = false }: { autoSample?: boolean }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<ExcalidrawImperativeAPI | null>(null);

  const [title, setTitle] = useState(DEFAULT_TITLE);
  const [theme, setTheme] = useState<Theme>("light");
  const [showWelcome, setShowWelcome] = useState(true);
  const [elementCount, setElementCount] = useState(0);

  const [activeTool, setActiveTool] = useState<ToolType>("selection");
  const [styleState, setStyleState] = useState<StyleState>({
    stroke: "#0B1D3F",
    fill: "#E7F1FF",
    fillStyle: "solid",
    strokeWidth: 2,
    strokeStyle: "solid",
    roughness: 1,
    edges: "round",
    arrowType: "sharp",
    startArrowhead: null,
    endArrowhead: "arrow",
    fontFamily: FONT_FAMILY.Excalifont,
    fontSize: 20,
    bg: LIGHT_PAPER,
  });
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [selectionInfo, setSelectionInfo] = useState<SelectionInfo>({
    count: 0,
    allLocked: false,
    types: [],
    hasBoundText: false,
  });
  const [zoomPercent, setZoomPercent] = useState(100);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerView, setDrawerView] = useState<"menu" | "cloud">("menu");
  const [exportOpen, setExportOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [confirmNewOpen, setConfirmNewOpen] = useState(false);


  const titleRef = useRef(DEFAULT_TITLE);
  const themeRef = useRef<Theme>("light");
  const latestRef = useRef<PersistedBoard | null>(null);
  const fingerprintRef = useRef<string | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const hasContentRef = useRef(false);
  const countRef = useRef(0);
  const showWelcomeRef = useRef(true);
  const activeToolRef = useRef<ToolType>("selection");
  const zoomRef = useRef(100);
  const styleKeyRef = useRef("");
  const pendingSampleRef = useRef(false);

  const autoLinearEditIdRef = useRef<string | null>(null);

  const { toast, pushToast } = useToast();

  const {
    ready,
    initialData,
    saveStatus,
    setSaveStatus,
    queueSave,
    buildLiveSnapshot,
  } = useBoardPersistence({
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
  });

  const {
    collabOpen,
    setCollabOpen,
    collabRoom,
    collabStatus,
    collabPeers,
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
  } = useCollab({
    ready,
    apiRef,
    titleRef,
    setTitle,
    buildLiveSnapshot,
    queueSave,
    pushToast,
  });

  const handleChange = useSceneChange({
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
  });

  const activateTool = useCallback((type: ToolType) => {
    const api = apiRef.current;
    if (!api) return;
    api.setActiveTool({ type } as never);
    activeToolRef.current = type;
    setActiveTool(type);
    focusCanvas();
  }, []);

  const {
    dismissWelcome,
    resetWorkspace,
    requestNewBoard,
    startBlank,
    loadSample,
  } = useBoardSession({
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
  });

  const handleUndo = useCallback(() => {
    sendUndoShortcut(false);
    focusCanvas();
  }, []);

  const handleRedo = useCallback(() => {
    sendUndoShortcut(true);
    focusCanvas();
  }, []);

  const adjustZoom = useCallback((factor: number) => {
    const api = apiRef.current;
    if (!api) return;
    const current = api.getAppState().zoom?.value ?? 1;
    const next = Math.min(4, Math.max(0.2, current * factor));
    api.updateScene({ appState: { zoom: { value: next } as never } as never });
    zoomRef.current = Math.round(next * 100);
    setZoomPercent(Math.round(next * 100));
  }, []);

  const fitToScreen = useCallback(() => {
    const api = apiRef.current;
    if (!api) return;
    const elements = api.getSceneElements();
    if (!elements.length) return;
    api.scrollToContent(elements, { fitToContent: true, animate: true, duration: 280 });
  }, []);

  const applyStyle = useCallback((patch: StylePatch) => {
    const api = apiRef.current;
    if (api) applyStyleToSelection(api, patch);
  }, []);

  const {
    contextMenu,
    contextMenuRef,
    hasStyleClipboard,
    runContextCommand,
    handleContextMenu,
  } = useContextMenu({
    apiRef,
    showWelcomeRef,
    pushToast,
    fitToScreen,
    setExportOpen,
    surfacesOpen: drawerOpen || exportOpen || aboutOpen || confirmNewOpen,
  });

  const handleTitleChange = useCallback(
    (value: string) => {
      setTitle(value);
      titleRef.current = value;
      const snapshot = buildLiveSnapshot();
      if (snapshot) queueSave(snapshot);
      notifySceneChanged(160);
    },
    [buildLiveSnapshot, notifySceneChanged, queueSave],
  );

  const handleTitleBlur = useCallback(() => {
    if (titleRef.current.trim()) return;
    setTitle(DEFAULT_TITLE);
    titleRef.current = DEFAULT_TITLE;
    const snapshot = buildLiveSnapshot();
    if (snapshot) queueSave(snapshot);
    notifySceneChanged(160);
  }, [buildLiveSnapshot, notifySceneChanged, queueSave]);

  const {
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
  } = useEditorIO({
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
  });

  useGlobalShortcuts({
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
  });

  useEditorAnimations(ready, showWelcome, rootRef);

  if (!ready || !initialData) return <BootScreen />;

  const statusLabel =
    saveStatus === "saving"
      ? "Saving…"
      : saveStatus === "error"
        ? "Couldn't save"
        : "All changes saved";

  const isMacPlatform =
    typeof navigator !== "undefined" &&
    /Mac|iPhone|iPad|iPod/i.test(`${navigator.platform ?? ""} ${navigator.userAgent ?? ""}`);
  const modKey = isMacPlatform ? "⌘" : "Ctrl+";
  const altKey = isMacPlatform ? "⌥" : "Alt+";
  const shiftKey = isMacPlatform ? "⇧" : "Shift+";

  const submitJoinCode = () => {
    const room = normalizeRoomId(collabJoinCode);
    if (!isValidRoomId(room)) {
      pushToast("Room codes use 6–40 letters, numbers, or dashes.", "error");
      return;
    }
    if (startCollabSession(room)) setCollabJoinCode("");
  };

  return (
    <div
      ref={rootRef}
      className={`inko-editor-root theme-${theme}`}
      data-save-status={saveStatus}
      onContextMenu={handleContextMenu}
    >
      <div className="inko-canvas-wrap">
        <Excalidraw
          excalidrawAPI={(api) => {
            apiRef.current = api;
            // Read-only diagnostic hook used by local end-to-end checks.
            (window as unknown as { __inkoApi?: ExcalidrawImperativeAPI }).__inkoApi = api;
          }}
          initialData={initialData}
          onChange={handleChange as never}
          onPointerUpdate={handleCollabPointer}
          isCollaborating={collabStatus === "connected"}
          theme={theme}
          UIOptions={UI_OPTIONS as never}
        />
      </div>

      <TopActions
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((open) => !open)}
        collabOpen={collabOpen}
        collabStatus={collabStatus}
        collabPeersCount={collabPeers.length}
        onToggleCollab={() => setCollabOpen((open) => !open)}
        onExport={() => setExportOpen(true)}
        onOpenBoardMenu={() => {
          setDrawerView("menu");
          setDrawerOpen(true);
        }}
        onUndo={handleUndo}
        onRedo={handleRedo}
      />

      {collabOpen ? (
        <SharePanel
          status={collabStatus}
          room={collabRoom}
          peers={collabPeers}
          name={collabName}
          colorIndex={collabColorIndex}
          joinCode={collabJoinCode}
          linkCopied={collabLinkCopied}
          onJoinCodeChange={setCollabJoinCode}
          onSubmitJoinCode={submitJoinCode}
          onStartSession={() => startCollabSession()}
          onCopyLink={() => void copyCollabLink()}
          onLeave={() => leaveCollabSession()}
          onNameChange={handleCollabNameChange}
          onClose={() => setCollabOpen(false)}
        />
      ) : null}

      <Toolbar
        activeTool={activeTool}
        selectionInfo={selectionInfo}
        onActivateTool={activateTool}
        onLockCommand={() => runContextCommand("lock")}
        onPickImage={() => imageInputRef.current?.click()}
      />

      {sidebarOpen ? (
        <PropertiesSidebar
          styleState={styleState}
          selectionInfo={selectionInfo}
          onStyleChange={applyStyle}
          onClose={() => setSidebarOpen(false)}
        />
      ) : null}

      <CornerControls
        zoomPercent={zoomPercent}
        onZoom={adjustZoom}
        onFit={fitToScreen}
        onUndo={handleUndo}
        onRedo={handleRedo}
      />

      {showWelcome ? (
        <OnboardingCard
          onStartBlank={startBlank}
          onLoadSample={loadSample}
          onOpenFile={openFilePicker}
        />
      ) : null}

      {/* Hidden inputs */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".excalidraw,.inko,application/json"
        className="inko-file-input"
        onChange={handleFileInputChange}
        tabIndex={-1}
        aria-hidden="true"
      />
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        className="inko-file-input"
        onChange={handleImageInputChange}
        tabIndex={-1}
        aria-hidden="true"
      />

      {/* Toast */}
      {toast ? (
        <div key={toast.id} className={`inko-toast is-${toast.tone}`} role="status" aria-live="polite">
          {toast.tone === "error" ? (
            <AlertCircle size={16} />
          ) : toast.tone === "success" ? (
            <CheckCircle2 size={16} />
          ) : (
            <Info size={16} />
          )}
          <span>{toast.message}</span>
        </div>
      ) : null}

      {drawerOpen ? (
        <BoardDrawer
          drawerView={drawerView}
          onViewChange={setDrawerView}
          onClose={() => setDrawerOpen(false)}
          title={title}
          onTitleChange={handleTitleChange}
          onTitleBlur={handleTitleBlur}
          saveStatus={saveStatus}
          statusLabel={statusLabel}
          onRequestNewBoard={requestNewBoard}
          onOpenFile={openFilePicker}
          onSaveCopy={() => void handleExport("json")}
          onOpenExport={() => setExportOpen(true)}
          cloudBoards={cloudBoards}
          cloudLoading={cloudLoading}
          cloudSaving={cloudSaving}
          cloudOpeningId={cloudOpeningId}
          onSaveToCloud={() => void handleSaveToCloud()}
          onRefreshCloud={() => void refreshCloudBoards()}
          onOpenCloudBoard={(id) => void openCloudBoard(id)}
          theme={theme}
          onThemeChange={setThemeMode}
          paperBg={styleState.bg}
          onPaperChange={setPaper}
          onAboutOpen={() => setAboutOpen(true)}
        />
      ) : null}

      {exportOpen ? (
        <ExportModal
          title={title}
          elementCount={elementCount}
          exporting={exporting}
          onExport={(format) => void handleExport(format)}
          onClose={() => setExportOpen(false)}
        />
      ) : null}

      {aboutOpen ? <AboutModal onClose={() => setAboutOpen(false)} /> : null}

      {confirmNewOpen ? (
        <ConfirmNewModal
          onClose={() => setConfirmNewOpen(false)}
          onConfirm={resetWorkspace}
        />
      ) : null}

      {contextMenu ? (
        <ContextMenu
          key={`${contextMenu.rawX}:${contextMenu.rawY}:${contextMenu.hasSelection}`}
          menu={contextMenu}
          menuRef={contextMenuRef}
          hasStyleClipboard={hasStyleClipboard}
          onCommand={runContextCommand}
          modKey={modKey}
          altKey={altKey}
          shiftKey={shiftKey}
        />
      ) : null}
    </div>
  );
}
