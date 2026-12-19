"use client";

import {
  AlertCircle,
  Check,
  ChevronLeft,
  Cloud,
  CloudUpload,
  Download,
  FilePlus2,
  FolderOpen,
  Info,
  Loader2,
  Moon,
  RefreshCw,
  Sun,
  X,
} from "lucide-react";
import { InkoLogo } from "@/components/brand/InkoLogo";
import type { SaveStatus } from "@/lib/storage";
import { PAPER_SWATCHES } from "../lib/constants";
import { formatBoardDate } from "../lib/editor-utils";
import type { CloudSummary, Theme } from "../lib/types";

type BoardDrawerProps = {
  drawerView: "menu" | "cloud";
  onViewChange: (view: "menu" | "cloud") => void;
  onClose: () => void;
  title: string;
  onTitleChange: (value: string) => void;
  onTitleBlur: () => void;
  saveStatus: SaveStatus;
  statusLabel: string;
  onRequestNewBoard: () => void;
  onOpenFile: () => void;
  onSaveCopy: () => void;
  onOpenExport: () => void;
  cloudBoards: CloudSummary[];
  cloudLoading: boolean;
  cloudSaving: boolean;
  cloudOpeningId: string | null;
  onSaveToCloud: () => void;
  onRefreshCloud: () => void;
  onOpenCloudBoard: (id: string) => void;
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
  paperBg: string;
  onPaperChange: (color: string) => void;
  onAboutOpen: () => void;
};

/** Left slide-over board menu with cloud snapshots, appearance and About. */
export default function BoardDrawer({
  drawerView,
  onViewChange,
  onClose,
  title,
  onTitleChange,
  onTitleBlur,
  saveStatus,
  statusLabel,
  onRequestNewBoard,
  onOpenFile,
  onSaveCopy,
  onOpenExport,
  cloudBoards,
  cloudLoading,
  cloudSaving,
  cloudOpeningId,
  onSaveToCloud,
  onRefreshCloud,
  onOpenCloudBoard,
  theme,
  onThemeChange,
  paperBg,
  onPaperChange,
  onAboutOpen,
}: BoardDrawerProps) {
  return (
    <>
          <div className="inko-overlay" onClick={() => onClose()} aria-hidden="true" />
          <aside className="board-drawer" role="dialog" aria-modal="true" aria-label="Board menu">
            {drawerView === "menu" ? (
              <>
                <div className="drawer-head">
                  <div className="drawer-head__brand">
                    <InkoLogo size={36} caption="Local-first whiteboard" />
                  </div>
                  <button type="button" className="icon-btn" onClick={() => onClose()} aria-label="Close menu">
                    <X size={18} />
                  </button>
                </div>

                <div className="drawer-board">
                  <input
                    className="drawer-title"
                    value={title}
                    onChange={(event) => onTitleChange(event.target.value)}
                    onBlur={onTitleBlur}
                    aria-label="Board title"
                    placeholder="Untitled board"
                    spellCheck={false}
                    maxLength={80}
                  />
                  <div
                    className={`drawer-save is-${saveStatus}`}
                    role="status"
                    aria-live="polite"
                    title="Changes autosave in this browser"
                  >
                    <span className="drawer-save__icon" aria-hidden="true">
                      {saveStatus === "saved" ? (
                        <Check size={11} strokeWidth={3.2} />
                      ) : saveStatus === "saving" ? (
                        <Loader2 size={11} className="spin" />
                      ) : (
                        <AlertCircle size={11} strokeWidth={2.4} />
                      )}
                    </span>
                    <span>{statusLabel}</span>
                  </div>
                </div>

                <button
                  type="button"
                  className="drawer-export"
                  onClick={() => {
                    onClose();
                    onOpenExport();
                  }}
                >
                  <Download size={16} strokeWidth={2.1} />
                  Export board
                </button>

                <div className="drawer-section">
                  <span className="drawer-section__title">Board</span>
                  <button type="button" className="drawer-item" onClick={onRequestNewBoard}>
                    <span className="drawer-item__icon drawer-item__icon--blue">
                      <FilePlus2 size={17} />
                    </span>
                    <span className="drawer-item__copy">
                      <strong>New canvas</strong>
                      <small>Start fresh with a blank page</small>
                    </span>
                  </button>
                  <button type="button" className="drawer-item" onClick={onOpenFile}>
                    <span className="drawer-item__icon">
                      <FolderOpen size={17} />
                    </span>
                    <span className="drawer-item__copy">
                      <strong>Open a file</strong>
                      <small>Bring in an Inko or Excalidraw board</small>
                    </span>
                  </button>
                  <button type="button" className="drawer-item" onClick={() => void onSaveCopy()}>
                    <span className="drawer-item__icon">
                      <Download size={17} />
                    </span>
                    <span className="drawer-item__copy">
                      <strong>Save a copy</strong>
                      <small>Download this board to your device</small>
                    </span>
                  </button>
                  <button type="button" className="drawer-item" onClick={() => void onSaveToCloud()} disabled={cloudSaving}>
                    <span className="drawer-item__icon">
                      {cloudSaving ? <Loader2 size={17} className="spin" /> : <CloudUpload size={17} />}
                    </span>
                    <span className="drawer-item__copy">
                      <strong>{cloudSaving ? "Saving to cloud…" : "Save to cloud"}</strong>
                      <small>Store a snapshot through Inko&apos;s Next.js API</small>
                    </span>
                  </button>
                  <button
                    type="button"
                    className="drawer-item"
                    onClick={() => {
                      onViewChange("cloud");
                    }}
                  >
                    <span className="drawer-item__icon">
                      <Cloud size={17} />
                    </span>
                    <span className="drawer-item__copy">
                      <strong>Cloud boards</strong>
                      <small>Open a snapshot saved on this server</small>
                    </span>
                    <ChevronLeft size={16} className="drawer-item__chevron drawer-item__chevron--left" />
                  </button>
                </div>

                <div className="drawer-section">
                  <span className="drawer-section__title">Appearance</span>
                  <div className="theme-switch" role="group" aria-label="Theme">
                    <button
                      type="button"
                      className={theme === "light" ? "is-active" : ""}
                      onClick={() => onThemeChange("light")}
                      aria-pressed={theme === "light"}
                    >
                      <Sun size={15} /> Light
                    </button>
                    <button
                      type="button"
                      className={theme === "dark" ? "is-active" : ""}
                      onClick={() => onThemeChange("dark")}
                      aria-pressed={theme === "dark"}
                    >
                      <Moon size={15} /> Dark
                    </button>
                  </div>
                  <div className="drawer-paper">
                    <span className="drawer-paper__label">Canvas paper</span>
                    <div className="paper-swatches">
                      {PAPER_SWATCHES.map((paper) => (
                        <button
                          key={paper.value}
                          type="button"
                          className={`paper-swatch${paperBg.toLowerCase() === paper.value.toLowerCase() ? " is-active" : ""}`}
                          style={{ background: paper.value }}
                          onClick={() => onPaperChange(paper.value)}
                          aria-label={paper.name}
                          title={paper.name}
                          aria-pressed={paperBg.toLowerCase() === paper.value.toLowerCase()}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <div className="drawer-foot">
                  <button
                    type="button"
                    className="drawer-foot__about"
                    onClick={() => {
                      onClose();
                      onAboutOpen();
                    }}
                  >
                    <Info size={15} /> About Inko
                  </button>
                  <span>v0.2 · Next.js · ReactBits · GSAP</span>
                </div>
              </>
            ) : (
              <>
                <div className="drawer-head">
                  <button
                    type="button"
                    className="drawer-back"
                    onClick={() => onViewChange("menu")}
                  >
                    <ChevronLeft size={16} /> Board
                  </button>
                  <button type="button" className="icon-btn" onClick={() => onClose()} aria-label="Close menu">
                    <X size={18} />
                  </button>
                </div>
                <div className="cloud-head">
                  <span className="drawer-section__title">Cloud boards</span>
                  <h2>Saved through Inko&apos;s API.</h2>
                  <p>
                    Snapshots live in this Next.js app&apos;s local data folder. Great for moving
                    between browsers on the same machine — swap in a database for production.
                  </p>
                  <button type="button" className="cloud-save" onClick={() => void onSaveToCloud()} disabled={cloudSaving}>
                    {cloudSaving ? <Loader2 size={15} className="spin" /> : <CloudUpload size={15} />}
                    {cloudSaving ? "Saving current board…" : "Save current board to cloud"}
                  </button>
                </div>
                <div className="cloud-list">
                  <div className="cloud-list__head">
                    <span>{cloudBoards.length} saved {cloudBoards.length === 1 ? "board" : "boards"}</span>
                    <button type="button" className="cloud-refresh" onClick={() => void onRefreshCloud()} aria-label="Refresh cloud boards">
                      <RefreshCw size={14} className={cloudLoading ? "spin" : ""} /> Refresh
                    </button>
                  </div>
                  {cloudLoading && cloudBoards.length === 0 ? (
                    <div className="cloud-empty">
                      <Loader2 size={18} className="spin" /> Looking for boards…
                    </div>
                  ) : cloudBoards.length === 0 ? (
                    <div className="cloud-empty">
                      <Cloud size={20} />
                      <strong>No cloud boards yet</strong>
                      <span>Save the current canvas and it will appear here.</span>
                    </div>
                  ) : (
                    cloudBoards.map((board) => (
                      <article className="cloud-card" key={board.id}>
                        <div>
                          <strong>{board.title}</strong>
                          <span>
                            {formatBoardDate(board.updatedAt)} · {board.elementCount}{" "}
                            {board.elementCount === 1 ? "element" : "elements"}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => void onOpenCloudBoard(board.id)}
                          disabled={cloudOpeningId === board.id}
                        >
                          {cloudOpeningId === board.id ? (
                            <Loader2 size={14} className="spin" />
                          ) : (
                            <FolderOpen size={14} />
                          )}
                          Open
                        </button>
                      </article>
                    ))
                  )}
                </div>
              </>
            )}
          </aside>
    </>
  );
}
