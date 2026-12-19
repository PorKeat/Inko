"use client";

import { Download, Menu, PanelLeft, Redo2, Share2, Undo2 } from "lucide-react";
import type { CollabStatus } from "../lib/types";

type TopActionsProps = {
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  collabOpen: boolean;
  collabStatus: CollabStatus;
  collabPeersCount: number;
  onToggleCollab: () => void;
  onExport: () => void;
  onOpenBoardMenu: () => void;
  onUndo: () => void;
  onRedo: () => void;
};

/** Top-left Properties toggle and top-right Share / Export / board menu cluster. */
export default function TopActions({
  sidebarOpen,
  onToggleSidebar,
  collabOpen,
  collabStatus,
  collabPeersCount,
  onToggleCollab,
  onExport,
  onOpenBoardMenu,
  onUndo,
  onRedo,
}: TopActionsProps) {
  const live = collabStatus === "connected";
  const connecting = collabStatus === "connecting" || collabStatus === "reconnecting";

  return (
    <>
      <button
        type="button"
        className={`canvas-menu-btn${sidebarOpen ? " is-open" : ""}`}
        onClick={onToggleSidebar}
        aria-label="Toggle properties sidebar"
        aria-expanded={sidebarOpen}
        aria-controls="props-sidebar"
        title="Properties"
      >
        <PanelLeft size={19} strokeWidth={2} />
      </button>

      <div className="canvas-top-right">
        <div className="mobile-history">
          <button
            type="button"
            className="floating-icon-btn"
            onClick={onUndo}
            aria-label="Undo"
            title="Undo"
          >
            <Undo2 size={17} strokeWidth={2} />
          </button>
          <button
            type="button"
            className="floating-icon-btn"
            onClick={onRedo}
            aria-label="Redo"
            title="Redo"
          >
            <Redo2 size={17} strokeWidth={2} />
          </button>
        </div>
        <button
          type="button"
          className={`floating-share${live ? " is-live" : connecting ? " is-connecting" : ""}`}
          onClick={onToggleCollab}
          aria-label="Share and collaborate"
          aria-expanded={collabOpen}
          title={live ? `Live collaboration · ${collabPeersCount + 1} in room` : "Share & collaborate"}
        >
          <Share2 size={16} strokeWidth={2.1} />
          <span>{live ? "Live" : "Share"}</span>
          {live ? <i className="floating-share__dot" aria-hidden="true" /> : null}
        </button>
        <button
          type="button"
          className="floating-export"
          onClick={onExport}
          aria-label="Export board"
          title="Export board"
        >
          <Download size={16} strokeWidth={2.1} />
          <span>Export</span>
        </button>
        <button
          type="button"
          className="floating-icon-btn canvas-board-btn"
          onClick={onOpenBoardMenu}
          aria-label="Open board menu"
          title="Board menu"
        >
          <Menu size={18} strokeWidth={2} />
        </button>
      </div>
    </>
  );
}
