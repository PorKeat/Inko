"use client";

import { Maximize2, Minus, Plus, Redo2, Undo2 } from "lucide-react";

type CornerControlsProps = {
  zoomPercent: number;
  onZoom: (factor: number) => void;
  onFit: () => void;
  onUndo: () => void;
  onRedo: () => void;
};

/** Bottom-left glass pill: zoom out / value / in, fit, undo, redo. */
export default function CornerControls({
  zoomPercent,
  onZoom,
  onFit,
  onUndo,
  onRedo,
}: CornerControlsProps) {
  return (
    <div className="corner-controls" role="toolbar" aria-label="Canvas controls">
      <button
        type="button"
        className="zoom-btn"
        onClick={() => onZoom(1 / 1.2)}
        aria-label="Zoom out"
        title="Zoom out"
      >
        <Minus size={15} strokeWidth={2.2} />
      </button>
      <span className="zoom-value" aria-live="polite">
        {zoomPercent}%
      </span>
      <button
        type="button"
        className="zoom-btn"
        onClick={() => onZoom(1.2)}
        aria-label="Zoom in"
        title="Zoom in"
      >
        <Plus size={15} strokeWidth={2.2} />
      </button>
      <span className="zoom-rule" aria-hidden="true" />
      <button
        type="button"
        className="zoom-btn"
        onClick={onFit}
        aria-label="Fit board to screen"
        title="Fit board to screen"
      >
        <Maximize2 size={15} strokeWidth={2} />
      </button>
      <span className="zoom-rule" aria-hidden="true" />
      <button
        type="button"
        className="zoom-btn"
        onClick={onUndo}
        aria-label="Undo"
        title="Undo"
      >
        <Undo2 size={15} strokeWidth={2} />
      </button>
      <button
        type="button"
        className="zoom-btn"
        onClick={onRedo}
        aria-label="Redo"
        title="Redo"
      >
        <Redo2 size={15} strokeWidth={2} />
      </button>
    </div>
  );
}
