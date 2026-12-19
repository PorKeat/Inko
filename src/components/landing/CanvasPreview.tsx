"use client";

import { Download, MousePointer2, PenLine, ShieldCheck, Square } from "lucide-react";

/** Mock canvas preview used in the landing hero. */
export default function CanvasPreview() {
  return (
    <div className="preview" aria-hidden="true">
      <div className="preview__halo" />
      <div className="preview__board">
        <div className="preview__topbar">
          <div className="preview__dots">
            <span />
            <span />
            <span />
          </div>
          <span className="preview__doc">Launch plan · v1</span>
          <div className="preview__avatars">
            <span>M</span>
            <span>J</span>
          </div>
        </div>

        <div className="preview__canvas">
          <div className="pv-node pv-node--blue">
            <span className="pv-node__tag">01 · Gather</span>
            Collect the messy ideas
          </div>

          <svg className="pv-arrow pv-arrow--one" viewBox="0 0 80 58" fill="none" aria-hidden="true">
            <defs>
              <marker
                id="pvArrowOne"
                viewBox="0 0 14 14"
                refX="10.6"
                refY="7"
                markerWidth="13"
                markerHeight="13"
                orient="auto"
                markerUnits="userSpaceOnUse"
              >
                <path
                  d="M3 2.3L10.6 7L3 11.7"
                  fill="none"
                  stroke="#1d6bff"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </marker>
            </defs>
            <path
              d="M4 11C25 9 46 18 69 41"
              stroke="#1d6bff"
              strokeWidth="2.4"
              strokeLinecap="round"
              markerEnd="url(#pvArrowOne)"
            />
          </svg>

          <div className="pv-node pv-node--cyan">
            <span className="pv-node__tag">02 · Shape</span>
            Find the thread that connects
          </div>

          <svg className="pv-arrow pv-arrow--two" viewBox="0 0 120 44" fill="none" aria-hidden="true">
            <defs>
              <marker
                id="pvArrowTwo"
                viewBox="0 0 14 14"
                refX="10.6"
                refY="7"
                markerWidth="13"
                markerHeight="13"
                orient="auto"
                markerUnits="userSpaceOnUse"
              >
                <path
                  d="M3 2.3L10.6 7L3 11.7"
                  fill="none"
                  stroke="#2f7df0"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </marker>
            </defs>
            <path
              d="M113 8C84 8 47 12 11 29"
              stroke="#2f7df0"
              strokeWidth="2.4"
              strokeLinecap="round"
              markerEnd="url(#pvArrowTwo)"
            />
          </svg>

          <div className="pv-node pv-node--green">
            <span className="pv-node__tag">03 · Ship</span>
            One clear next step
          </div>

          <div className="pv-sticky">
            <span>Keep it simple.</span>
            <small>— the whole brief</small>
          </div>

          <div className="pv-cursor pv-cursor--one">
            <MousePointer2 size={14} />
            <span>Maya</span>
          </div>
          <div className="pv-cursor pv-cursor--two">
            <MousePointer2 size={14} />
            <span>You</span>
          </div>
        </div>

        <div className="preview__dock">
          <span className="is-active">
            <MousePointer2 size={14} /> Select
          </span>
          <span>
            <PenLine size={14} /> Draw
          </span>
          <span>
            <Square size={13} /> Shape
          </span>
          <span className="preview__swatches">
            <i />
            <i />
            <i />
            <i />
          </span>
        </div>
      </div>

      <div className="preview__chip preview__chip--offline">
        <ShieldCheck size={15} />
        Saved locally
      </div>
      <div className="preview__chip preview__chip--export">
        <Download size={15} />
        PNG · SVG · JSON
      </div>
    </div>
  );
}
