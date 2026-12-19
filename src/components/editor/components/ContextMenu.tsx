"use client";

import { useState, type ReactNode, type RefObject } from "react";
import {
  ArrowDown,
  ArrowUp,
  ChevronRight,
  ChevronsDown,
  ChevronsUp,
  ClipboardPaste,
  Copy,
  CopyPlus,
  Download,
  Frame,
  Group,
  ImageDown,
  Layers,
  Lock,
  Maximize2,
  MousePointer2,
  PaintBucket,
  Palette,
  PenLine,
  Scissors,
  Trash2,
  Type,
  Ungroup,
  Unlock,
} from "lucide-react";
import type { ContextCommand, ContextMenuState } from "../lib/types";

type ContextMenuProps = {
  menu: ContextMenuState;
  menuRef: RefObject<HTMLDivElement | null>;
  hasStyleClipboard: boolean;
  onCommand: (command: ContextCommand) => void;
  modKey: string;
  altKey: string;
  shiftKey: string;
};

/** Floating right-click menu with a separate Arrange flyout panel. */
export default function ContextMenu({
  menu,
  menuRef,
  hasStyleClipboard,
  onCommand,
  modKey,
  altKey,
  shiftKey,
}: ContextMenuProps) {
  const [arrangeOpen, setArrangeOpen] = useState(false);

  // Arrange opens as a separate flyout panel to the side (flips left / falls back inline if cramped).
  const ctxViewportWidth = typeof window !== "undefined" ? window.innerWidth : 1440;
  const ctxMenuWidth = ctxViewportWidth <= 520 ? 262 : 278;
  const ctxSubmenuWidth = 216;
  const ctxSubmenuPlacement: "right" | "left" | "inline" =
    menu.x + ctxMenuWidth + 6 + ctxSubmenuWidth <= ctxViewportWidth - 8
      ? "right"
      : menu.x - 6 - ctxSubmenuWidth >= 8
        ? "left"
        : "inline";

  const ctxItem = ({
    command,
    icon,
    label,
    shortcut,
    disabled,
    danger,
  }: {
    command: ContextCommand;
    icon: ReactNode;
    label: string;
    shortcut?: string;
    disabled?: boolean;
    danger?: boolean;
  }) => (
    <button
      type="button"
      role="menuitem"
      className={`inko-ctx__item${danger ? " is-danger" : ""}`}
      disabled={disabled}
      data-ctx-action={command}
      onClick={() => onCommand(command)}
    >
      <span className="inko-ctx__icon" aria-hidden="true">
        {icon}
      </span>
      <span className="inko-ctx__label">{label}</span>
      {shortcut ? <kbd className="inko-ctx__shortcut">{shortcut}</kbd> : null}
    </button>
  );

  return (
        <div
          ref={menuRef}
          className="inko-ctx"
          role="menu"
          aria-label={menu.hasSelection ? "Selection actions" : "Canvas actions"}
          data-testid="inko-context-menu"
          style={{ left: menu.x, top: menu.y }}
          onContextMenu={(event) => event.preventDefault()}
        >
          {menu.hasSelection ? (
            <>
              {ctxItem({
                command: "cut",
                icon: <Scissors size={15} strokeWidth={1.9} />,
                label: "Cut",
                shortcut: `${modKey}X`,
              })}
              {ctxItem({
                command: "copy",
                icon: <Copy size={15} strokeWidth={1.9} />,
                label: "Copy",
                shortcut: `${modKey}C`,
              })}
              {ctxItem({
                command: "paste",
                icon: <ClipboardPaste size={15} strokeWidth={1.9} />,
                label: "Paste",
                shortcut: `${modKey}V`,
              })}

              <div className="inko-ctx__sep" role="separator" />
              {ctxItem({
                command: "wrap-frame",
                icon: <Frame size={15} strokeWidth={1.9} />,
                label: "Wrap selection in frame",
              })}

              <div className="inko-ctx__sep" role="separator" />
              {ctxItem({
                command: "copy-png",
                icon: <ImageDown size={15} strokeWidth={1.9} />,
                label: "Copy to clipboard as PNG",
              })}
              {ctxItem({
                command: "copy-svg",
                icon: <PenLine size={15} strokeWidth={1.9} />,
                label: "Copy to clipboard as SVG",
              })}
              {ctxItem({
                command: "copy-text",
                icon: <Type size={15} strokeWidth={1.9} />,
                label: "Copy to clipboard as text",
                disabled: !menu.hasText,
              })}

              <div className="inko-ctx__sep" role="separator" />
              {ctxItem({
                command: "copy-styles",
                icon: <Palette size={15} strokeWidth={1.9} />,
                label: "Copy styles",
                shortcut: `${altKey}${modKey}C`,
              })}
              {ctxItem({
                command: "paste-styles",
                icon: <PaintBucket size={15} strokeWidth={1.9} />,
                label: "Paste styles",
                shortcut: `${altKey}${modKey}V`,
                disabled: !hasStyleClipboard,
              })}

              <div className="inko-ctx__sep" role="separator" />
              {ctxItem({
                command: "group",
                icon: <Group size={15} strokeWidth={1.9} />,
                label: "Group selection",
                shortcut: `${modKey}G`,
                disabled: !menu.canGroup,
              })}
              {ctxItem({
                command: "ungroup",
                icon: <Ungroup size={15} strokeWidth={1.9} />,
                label: "Ungroup selection",
                shortcut: `${shiftKey}${modKey}G`,
                disabled: !menu.canUngroup,
              })}

              <div className="inko-ctx__sep" role="separator" />
              <div
                className={`inko-ctx__sub${arrangeOpen ? " is-open" : ""}`}
                onPointerEnter={() => setArrangeOpen(true)}
              >
                <button
                  type="button"
                  role="menuitem"
                  className="inko-ctx__item"
                  aria-haspopup="menu"
                  aria-expanded={arrangeOpen}
                  onClick={() => setArrangeOpen(true)}
                >
                  <span className="inko-ctx__icon" aria-hidden="true">
                    <Layers size={15} strokeWidth={1.9} />
                  </span>
                  <span className="inko-ctx__label">Arrange</span>
                  <ChevronRight
                    size={14}
                    className={`inko-ctx__chevron${arrangeOpen ? " is-open" : ""}`}
                  />
                </button>
                {arrangeOpen ? (
                  <div
                    className={`inko-ctx__submenu${ctxSubmenuPlacement === "left" ? " is-left" : ctxSubmenuPlacement === "inline" ? " is-inline" : ""}`}
                    role="menu"
                    aria-label="Arrange"
                  >
                    {ctxItem({
                      command: "bring-front",
                      icon: <ChevronsUp size={15} strokeWidth={1.9} />,
                      label: "Bring to front",
                      shortcut: `${altKey}${modKey}]`,
                    })}
                    {ctxItem({
                      command: "bring-forward",
                      icon: <ArrowUp size={15} strokeWidth={1.9} />,
                      label: "Bring forward",
                      shortcut: `${modKey}]`,
                    })}
                    {ctxItem({
                      command: "send-backward",
                      icon: <ArrowDown size={15} strokeWidth={1.9} />,
                      label: "Send backward",
                      shortcut: `${modKey}[`,
                    })}
                    {ctxItem({
                      command: "send-back",
                      icon: <ChevronsDown size={15} strokeWidth={1.9} />,
                      label: "Send to back",
                      shortcut: `${altKey}${modKey}[`,
                    })}
                  </div>
                ) : null}
              </div>

              <div className="inko-ctx__sep" role="separator" />
              {ctxItem({
                command: "duplicate",
                icon: <CopyPlus size={15} strokeWidth={1.9} />,
                label: "Duplicate",
                shortcut: `${modKey}D`,
              })}
              {ctxItem({
                command: "lock",
                icon: menu.allLocked ? (
                  <Unlock size={15} strokeWidth={1.9} />
                ) : (
                  <Lock size={15} strokeWidth={1.9} />
                ),
                label: menu.allLocked ? "Unlock" : "Lock",
                shortcut: `${shiftKey}${modKey}L`,
              })}

              <div className="inko-ctx__sep" role="separator" />
              {ctxItem({
                command: "delete",
                icon: <Trash2 size={15} strokeWidth={1.9} />,
                label: "Delete",
                shortcut: "Del",
                danger: true,
              })}
            </>
          ) : (
            <>
              {ctxItem({
                command: "paste",
                icon: <ClipboardPaste size={15} strokeWidth={1.9} />,
                label: "Paste",
                shortcut: `${modKey}V`,
              })}

              <div className="inko-ctx__sep" role="separator" />
              {ctxItem({
                command: "select-all",
                icon: <MousePointer2 size={15} strokeWidth={1.9} />,
                label: "Select all",
                shortcut: `${modKey}A`,
              })}
              {ctxItem({
                command: "fit",
                icon: <Maximize2 size={15} strokeWidth={1.9} />,
                label: "Fit board to screen",
                shortcut: `${shiftKey}1`,
              })}

              <div className="inko-ctx__sep" role="separator" />
              {ctxItem({
                command: "export",
                icon: <Download size={15} strokeWidth={1.9} />,
                label: "Export board…",
              })}
            </>
          )}
        </div>
  );
}
