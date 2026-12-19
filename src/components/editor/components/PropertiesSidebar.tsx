"use client";

import { FONT_FAMILY } from "@excalidraw/excalidraw";
import { PenLine, X } from "lucide-react";
import {
  ARROWHEAD_OPTIONS,
  ARROW_TYPE_OPTIONS,
  EDGE_OPTIONS,
  FILL_COLORS,
  FILL_STYLE_OPTIONS,
  FONT_FAMILY_OPTIONS,
  FONT_SIZES,
  SLOPPINESS_OPTIONS,
  STROKE_COLORS,
  STROKE_STYLE_OPTIONS,
  STROKE_WIDTHS,
} from "../lib/constants";
import type { ArrowheadValue, StylePatch, StyleState } from "../lib/types";

type PropertiesSidebarProps = {
  styleState: StyleState;
  selectionInfo: { count: number; allLocked: boolean };
  onStyleChange: (patch: StylePatch) => void;
  onClose: () => void;
};

/** Left Properties sidebar — edits the current selection or canvas defaults. */
export default function PropertiesSidebar({
  styleState,
  selectionInfo,
  onStyleChange,
  onClose,
}: PropertiesSidebarProps) {
const renderArrowheadIcon = (value: ArrowheadValue, side: "start" | "end") => {
  const atStart = side === "start";
  return (
    <svg viewBox="0 0 28 16" width="24" height="14" aria-hidden="true">
      <path
        d="M5 8H23"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      {value === "arrow" ? (
        <path
          d={atStart ? "M10.5 4L5.5 8L10.5 12" : "M17.5 4L22.5 8L17.5 12"}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : null}
      {value === "triangle" ? (
        <path
          d={atStart ? "M11 3.4L3.8 8L11 12.6Z" : "M17 3.4L24.2 8L17 12.6Z"}
          fill="currentColor"
          stroke="none"
        />
      ) : null}
      {value === "bar" ? (
        <path
          d={atStart ? "M6 3.6V12.4" : "M22 3.6V12.4"}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
      ) : null}
      {value === "dot" ? (
        <circle cx={atStart ? 6.2 : 21.8} cy="8" r="2.6" fill="currentColor" />
      ) : null}
    </svg>
  );
};

  return (
        <aside className="props-sidebar" id="props-sidebar" aria-label="Properties">
          <div className="props-head">
            <div>
              <strong>Properties</strong>
              <span>
                {selectionInfo.count > 0
                  ? `${selectionInfo.count} ${selectionInfo.count === 1 ? "element" : "elements"} selected`
                  : "Canvas defaults"}
              </span>
            </div>
            <button
              type="button"
              className="props-close"
              onClick={() => onClose()}
              aria-label="Close properties"
            >
              <X size={16} />
            </button>
          </div>
          <div className="props-scroll">
            <section className="prop-section">
              <span className="prop-label">Stroke</span>
              <div className="prop-swatches">
                {STROKE_COLORS.map((color) => (
                  <button
                    key={color.value}
                    type="button"
                    className={`prop-swatch${styleState.stroke.toLowerCase() === color.value.toLowerCase() ? " is-active" : ""}`}
                    style={{ background: color.value }}
                    onClick={() => onStyleChange({ stroke: color.value })}
                    aria-label={color.name}
                    title={color.name}
                    aria-pressed={styleState.stroke.toLowerCase() === color.value.toLowerCase()}
                  />
                ))}
              </div>
            </section>

            <section className="prop-section">
              <span className="prop-label">Background</span>
              <div className="prop-swatches">
                {FILL_COLORS.map((color) => (
                  <button
                    key={color.value}
                    type="button"
                    className={`prop-swatch prop-swatch--fill${styleState.fill.toLowerCase() === color.value.toLowerCase() ? " is-active" : ""}${color.value === "transparent" ? " is-none" : ""}`}
                    style={{ background: color.value === "transparent" ? undefined : color.value }}
                    onClick={() => onStyleChange({ fill: color.value })}
                    aria-label={color.name}
                    title={color.name}
                    aria-pressed={styleState.fill.toLowerCase() === color.value.toLowerCase()}
                  />
                ))}
              </div>
            </section>

            <section className="prop-section">
              <span className="prop-label">Fill</span>
              <div className="prop-options prop-options--compact">
                {FILL_STYLE_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    className={`prop-option${styleState.fillStyle === option.value ? " is-active" : ""}`}
                    onClick={() => onStyleChange({ fillStyle: option.value })}
                    aria-label={option.label}
                    title={option.label}
                    aria-pressed={styleState.fillStyle === option.value}
                  >
                    <span className={`prop-fill-icon prop-fill-icon--${option.value}`} aria-hidden="true" />
                  </button>
                ))}
              </div>
            </section>

            <section className="prop-section">
              <span className="prop-label">Stroke width</span>
              <div className="prop-options prop-options--compact">
                {STROKE_WIDTHS.map((width) => (
                  <button
                    key={width.value}
                    type="button"
                    className={`prop-option${Number(styleState.strokeWidth) === width.value ? " is-active" : ""}`}
                    onClick={() => onStyleChange({ strokeWidth: width.value })}
                    aria-label={`${width.label} stroke width`}
                    title={`${width.label} line`}
                    aria-pressed={Number(styleState.strokeWidth) === width.value}
                  >
                    <span className={`prop-line prop-line--${width.short.toLowerCase()}`} aria-hidden="true" />
                  </button>
                ))}
              </div>
            </section>

            <section className="prop-section">
              <span className="prop-label">Stroke style</span>
              <div className="prop-options prop-options--compact">
                {STROKE_STYLE_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    className={`prop-option${styleState.strokeStyle === option.value ? " is-active" : ""}`}
                    onClick={() => onStyleChange({ strokeStyle: option.value })}
                    aria-label={option.label}
                    title={option.label}
                    aria-pressed={styleState.strokeStyle === option.value}
                  >
                    <span className={`prop-stroke-icon prop-stroke-icon--${option.value}`} aria-hidden="true" />
                  </button>
                ))}
              </div>
            </section>

            <section className="prop-section">
              <span className="prop-label">Sloppiness</span>
              <div className="prop-options prop-options--compact">
                {SLOPPINESS_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    className={`prop-option${Number(styleState.roughness) === option.value ? " is-active" : ""}`}
                    onClick={() => onStyleChange({ roughness: option.value })}
                    aria-label={option.label}
                    title={option.label}
                    aria-pressed={Number(styleState.roughness) === option.value}
                  >
                    <svg viewBox="0 0 28 16" width="24" height="14" aria-hidden="true">
                      <path
                        d={
                          option.value === 0
                            ? "M3 9c4-1 8-1 12 0s7 1 10-1"
                            : option.value === 1
                              ? "M3 9c3-3 5 2 8-1s5-2 8 0 4 0 6-2"
                              : "M3 10c3-4 5 3 8-1s4-4 8-1 4 1 6-2"
                        }
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                      />
                    </svg>
                  </button>
                ))}
              </div>
            </section>

            <section className="prop-section">
              <span className="prop-label">Edges</span>
              <div className="prop-options prop-options--compact">
                {EDGE_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    className={`prop-option${styleState.edges === option.value ? " is-active" : ""}`}
                    onClick={() => onStyleChange({ edges: option.value })}
                    aria-label={option.label}
                    title={option.label}
                    aria-pressed={styleState.edges === option.value}
                  >
                    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                      <rect
                        x="4"
                        y="4"
                        width="16"
                        height="16"
                        rx={option.value === "round" ? 6 : 1.5}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                      />
                    </svg>
                  </button>
                ))}
              </div>
            </section>

            <section className="prop-section">
              <span className="prop-label">Arrow type</span>
              <div className="prop-options prop-options--compact">
                {ARROW_TYPE_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    className={`prop-option${styleState.arrowType === option.value ? " is-active" : ""}`}
                    onClick={() => onStyleChange({ arrowType: option.value })}
                    aria-label={option.label}
                    title={option.label}
                    aria-pressed={styleState.arrowType === option.value}
                  >
                    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                      <path
                        d={
                          option.value === "sharp"
                            ? "M5 19L19 5M11 5h8v8"
                            : option.value === "round"
                              ? "M5 19c0-8 6-14 14-14M12 5h7v7"
                              : "M5 19h7V9h7M15 6l4 3-4 3"
                        }
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </button>
                ))}
              </div>
            </section>

            <section className="prop-section">
              <span className="prop-label">Arrowheads</span>
              <div className="prop-arrowhead-row">
                <span className="prop-sublabel">Start</span>
                <div
                  className="prop-options prop-options--arrowheads"
                  role="group"
                  aria-label="Start arrowhead"
                >
                  {ARROWHEAD_OPTIONS.map((option) => (
                    <button
                      key={`start-${option.label}`}
                      type="button"
                      className={`prop-option prop-option--arrowhead${styleState.startArrowhead === option.value ? " is-active" : ""}`}
                      onClick={() => onStyleChange({ startArrowhead: option.value })}
                      aria-label={`${option.label} start arrowhead`}
                      title={`Start: ${option.label}`}
                      aria-pressed={styleState.startArrowhead === option.value}
                    >
                      {renderArrowheadIcon(option.value, "start")}
                    </button>
                  ))}
                </div>
              </div>
              <div className="prop-arrowhead-row">
                <span className="prop-sublabel">End</span>
                <div
                  className="prop-options prop-options--arrowheads"
                  role="group"
                  aria-label="End arrowhead"
                >
                  {ARROWHEAD_OPTIONS.map((option) => (
                    <button
                      key={`end-${option.label}`}
                      type="button"
                      className={`prop-option prop-option--arrowhead${styleState.endArrowhead === option.value ? " is-active" : ""}`}
                      onClick={() => onStyleChange({ endArrowhead: option.value })}
                      aria-label={`${option.label} end arrowhead`}
                      title={`End: ${option.label}`}
                      aria-pressed={styleState.endArrowhead === option.value}
                    >
                      {renderArrowheadIcon(option.value, "end")}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            <section className="prop-section">
              <span className="prop-label">Font family</span>
              <div className="prop-options">
                {FONT_FAMILY_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    className={`prop-option prop-option--font${Number(styleState.fontFamily) === option.value ? " is-active" : ""}`}
                    onClick={() => onStyleChange({ fontFamily: option.value })}
                    aria-label={option.label}
                    title={option.label}
                    aria-pressed={Number(styleState.fontFamily) === option.value}
                  >
                    {option.value === FONT_FAMILY.Excalifont ? (
                      <PenLine size={16} strokeWidth={1.9} />
                    ) : option.value === FONT_FAMILY.Helvetica ? (
                      <span className="prop-font-glyph">A</span>
                    ) : (
                      <span className="prop-font-glyph prop-font-glyph--code">&lt;/&gt;</span>
                    )}
                  </button>
                ))}
              </div>
            </section>

            <section className="prop-section">
              <span className="prop-label">Font size</span>
              <div className="prop-options prop-options--compact">
                {FONT_SIZES.map((size) => (
                  <button
                    key={size.value}
                    type="button"
                    className={`prop-option prop-option--text${Number(styleState.fontSize) === size.value ? " is-active" : ""}`}
                    onClick={() => onStyleChange({ fontSize: size.value })}
                    aria-label={size.label}
                    title={size.label}
                    aria-pressed={Number(styleState.fontSize) === size.value}
                  >
                    {size.short}
                  </button>
                ))}
              </div>
            </section>
          </div>
        </aside>
  );
}
