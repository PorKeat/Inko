"use client";

import { FilePlus2, X } from "lucide-react";

type ConfirmNewModalProps = {
  onClose: () => void;
  onConfirm: () => void;
};

/** Guard shown before clearing a non-empty local board. */
export default function ConfirmNewModal({ onClose, onConfirm }: ConfirmNewModalProps) {
  return (
    <div
      className="inko-overlay inko-overlay--modal"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="inko-modal confirm-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
      >
        <button
          type="button"
          className="modal-close"
          onClick={onClose}
          aria-label="Close"
        >
          <X size={18} />
        </button>
        <div className="confirm-icon" aria-hidden="true">
          <FilePlus2 size={22} strokeWidth={1.8} />
        </div>
        <h2 id="confirm-title">Start a fresh canvas?</h2>
        <p className="modal-copy">
          This clears the board saved in this browser. If you want to keep the current one,
          save a copy or a cloud snapshot first.
        </p>
        <div className="modal-actions">
          <button
            type="button"
            className="inko-button inko-button--ghost"
            onClick={onClose}
            autoFocus
          >
            Keep drawing
          </button>
          <button
            type="button"
            className="inko-button inko-button--primary"
            onClick={onConfirm}
          >
            Start fresh
          </button>
        </div>
      </section>
    </div>
  );
}
