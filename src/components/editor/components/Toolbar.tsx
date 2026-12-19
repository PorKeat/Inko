"use client";

import type { ReactNode } from "react";
import {
  ArrowUpRight,
  Circle,
  Diamond,
  Eraser,
  Hand,
  Image as ImageIcon,
  Lock,
  MousePointer2,
  PenLine,
  Slash,
  Square,
  Type,
  Unlock,
} from "lucide-react";
import type { ToolType } from "../lib/types";

type ToolbarProps = {
  activeTool: ToolType;
  selectionInfo: { count: number; allLocked: boolean };
  onActivateTool: (type: ToolType) => void;
  onLockCommand: () => void;
  onPickImage: () => void;
};

/** Top-center floating toolbar: lock toggle + 11 drawing tools. */
export default function Toolbar({
  activeTool,
  selectionInfo,
  onActivateTool,
  onLockCommand,
  onPickImage,
}: ToolbarProps) {
  const renderToolButton = (
    type: ToolType,
    label: string,
    icon: ReactNode,
    active: boolean,
    onClick?: () => void,
  ) => (
    <button
      type="button"
      className={`tool-btn${active ? " is-active" : ""}`}
      onClick={onClick ?? (() => onActivateTool(type))}
      aria-pressed={active}
      aria-label={label}
      title={label}
    >
      {icon}
      <span className="tool-btn__label">{label}</span>
    </button>
  );

  return (
        <div className="tool-dock" role="toolbar" aria-label="Drawing tools">
            <button
              type="button"
              className={`tool-btn tool-btn--lock${selectionInfo.count > 0 && selectionInfo.allLocked ? " is-active" : ""}`}
              onClick={() => onLockCommand()}
              disabled={selectionInfo.count === 0}
              aria-pressed={selectionInfo.count > 0 && selectionInfo.allLocked}
              aria-label={selectionInfo.count > 0 && selectionInfo.allLocked ? "Unlock selection" : "Lock selection"}
              title={
                selectionInfo.count === 0
                  ? "Select an element to lock"
                  : selectionInfo.allLocked
                    ? "Unlock selection"
                    : "Lock selection"
              }
            >
              {selectionInfo.count > 0 && selectionInfo.allLocked ? (
                <Unlock size={17} strokeWidth={1.9} />
              ) : (
                <Lock size={17} strokeWidth={1.9} />
              )}
            </button>
            {renderToolButton("hand", "Pan", <Hand size={18} strokeWidth={1.9} />, activeTool === "hand")}
            {renderToolButton("selection", "Select", <MousePointer2 size={18} strokeWidth={2} />, activeTool === "selection")}
            {renderToolButton("rectangle", "Rectangle", <Square size={18} strokeWidth={1.9} />, activeTool === "rectangle")}
            {renderToolButton("diamond", "Diamond", <Diamond size={18} strokeWidth={1.9} />, activeTool === "diamond")}
            {renderToolButton("ellipse", "Ellipse", <Circle size={18} strokeWidth={1.9} />, activeTool === "ellipse")}
            {renderToolButton("arrow", "Arrow", <ArrowUpRight size={18} strokeWidth={2} />, activeTool === "arrow")}
            {renderToolButton("line", "Line", <Slash size={18} strokeWidth={2} />, activeTool === "line")}
            {renderToolButton("freedraw", "Draw", <PenLine size={18} strokeWidth={1.9} />, activeTool === "freedraw")}
            {renderToolButton("text", "Text", <Type size={18} strokeWidth={2} />, activeTool === "text")}
            {renderToolButton(
              "selection",
              "Image",
              <ImageIcon size={18} strokeWidth={1.9} />,
              false,
              () => onPickImage(),
            )}
            {renderToolButton("eraser", "Erase", <Eraser size={18} strokeWidth={1.9} />, activeTool === "eraser")}
          </div>
  );
}
