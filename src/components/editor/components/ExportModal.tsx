"use client";

import { FileJson, ImageDown, Loader2, PenLine, X } from "lucide-react";
import { DEFAULT_TITLE } from "../lib/constants";
import type { ExportFormat } from "../lib/types";

type ExportModalProps = {
  title: string;
  elementCount: number;
  exporting: ExportFormat | null;
  onExport: (format: ExportFormat) => void;
  onClose: () => void;
};

/** Inko's export sheet for PNG (2×), SVG, or an .excalidraw board file. */
export default function ExportModal({
  title,
  elementCount,
  exporting,
  onExport,
  onClose,
}: ExportModalProps) {
  return (
        <div
          className="inko-overlay inko-overlay--modal"
          onClick={(event) => {
            if (event.target === event.currentTarget) onClose();
          }}
        >
          <section className="inko-modal export-modal" role="dialog" aria-modal="true" aria-labelledby="export-title">
            <div className="modal-head">
              <div>
                <span className="modal-kicker">Take it with you</span>
                <h2 id="export-title">Export “{title.trim() || DEFAULT_TITLE}”</h2>
              </div>
              <button type="button" className="icon-btn" onClick={() => onClose()} aria-label="Close export">
                <X size={18} />
              </button>
            </div>
            <p className="modal-copy">
              {elementCount > 0
                ? `${elementCount} ${elementCount === 1 ? "element" : "elements"} on this canvas. Pick the format that fits where it's going.`
                : "This canvas is empty. Draw a little something first."}
            </p>
            <div className="export-grid">
              <button type="button" className="export-tile" disabled={elementCount === 0 || exporting !== null} onClick={() => void onExport("png")}>
                <span className="export-tile__icon export-tile__icon--blue">
                  {exporting === "png" ? <Loader2 size={20} className="spin" /> : <ImageDown size={20} />}
                </span>
                <strong>PNG image</strong>
                <small>Sharp 2× image for slides, docs, and chat.</small>
                <span className="export-tile__cta">Download PNG</span>
              </button>
              <button type="button" className="export-tile" disabled={elementCount === 0 || exporting !== null} onClick={() => void onExport("svg")}>
                <span className="export-tile__icon export-tile__icon--violet">
                  {exporting === "svg" ? <Loader2 size={20} className="spin" /> : <PenLine size={20} />}
                </span>
                <strong>SVG vector</strong>
                <small>Scalable artwork that stays crisp at any size.</small>
                <span className="export-tile__cta">Download SVG</span>
              </button>
              <button type="button" className="export-tile" disabled={elementCount === 0 || exporting !== null} onClick={() => void onExport("json")}>
                <span className="export-tile__icon export-tile__icon--green">
                  {exporting === "json" ? <Loader2 size={20} className="spin" /> : <FileJson size={20} />}
                </span>
                <strong>Board file</strong>
                <small>A portable .excalidraw file to reopen in Inko.</small>
                <span className="export-tile__cta">Download board file</span>
              </button>
            </div>
          </section>
        </div>
  );
}
