"use client";

import { X } from "lucide-react";
import { InkoMark, InkoWordmark } from "@/components/brand/InkoLogo";

type AboutModalProps = {
  onClose: () => void;
};

/** About sheet with brand story, shortcuts and legal notices. */
export default function AboutModal({ onClose }: AboutModalProps) {
  return (
        <div
          className="inko-overlay inko-overlay--modal"
          onClick={(event) => {
            if (event.target === event.currentTarget) onClose();
          }}
        >
          <section className="inko-modal about-modal" role="dialog" aria-modal="true" aria-labelledby="about-title">
            <button type="button" className="modal-close" onClick={() => onClose()} aria-label="Close">
              <X size={18} />
            </button>
            <div className="about-brand">
              <InkoMark size={58} title="Inko" />
              <div>
                <InkoWordmark />
                <p>Inko 0.2 · Next.js + ReactBits + GSAP</p>
              </div>
            </div>
            <h2 id="about-title">Ideas, drawn in ink.</h2>
            <p className="modal-copy">
              Inko is a quiet place to sketch, connect, and refine ideas. Everything autosaves
              in this browser — no account, no noise, and a simple cloud snapshot when you want
              to move between browsers.
            </p>
            <div className="shortcut-grid">
              <div>
                <kbd>Double-click</kbd>
                <span>Edit any shape or text</span>
              </div>
              <div>
                <kbd>Space + drag</kbd>
                <span>Pan around the canvas</span>
              </div>
              <div>
                <kbd>Right-click</kbd>
                <span>Copy, style, arrange, lock, or delete</span>
              </div>
              <div>
                <kbd>⌘ / Ctrl + S</kbd>
                <span>Save a board file to your device</span>
              </div>
              <div>
                <kbd>⌘ / Ctrl + O</kbd>
                <span>Open a board from your device</span>
              </div>
              <div>
                <kbd>⌘ / Ctrl + Shift + E</kbd>
                <span>Open the export sheet</span>
              </div>
            </div>
            <div className="about-legal">
              <p>
                Canvas engine based on Excalidraw (MIT). Motion and UI components adapted from
                ReactBits, animated with GSAP. Excalifont is licensed under SIL OFL 1.1. See{" "}
                <a href="/third-party-notices.txt" target="_blank" rel="noreferrer">
                  third-party notices
                </a>
                .
              </p>
              <p>Inko is an independent product and is not affiliated with Excalidraw.</p>
            </div>
            <button type="button" className="inko-button inko-button--primary" onClick={() => onClose()} autoFocus>
              Back to the canvas
            </button>
          </section>
        </div>
  );
}
