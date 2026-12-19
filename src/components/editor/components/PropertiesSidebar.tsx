"use client";

import type { ReactNode } from "react";
import { FONT_FAMILY } from "@excalidraw/excalidraw";
import { MousePointer2, PenLine, X } from "lucide-react";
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
import {
  resolvePropertyContext,
  type SectionKey,
} from "../lib/property-sections";
import type {
  ArrowheadValue,
  SelectionInfo,
  StylePatch,
  StyleState,
} from "../lib/types";

type PropertiesSidebarProps = {
  styleState: StyleState;
  selectionInfo: SelectionInfo;
  onStyleChange: (patch: StylePatch) => void;
  onClose: () => void;
};

function renderArrowheadIcon(value: ArrowheadValue, side: "start" | "end") {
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
}

function PropSection({
  id,
  label,
  children,
}: {
  id: SectionKey;
  label: string;
  children: ReactNode;
}) {
  return (
    <section className="prop-section" data-prop-section={id}>
      <span className="prop-label">{label}</span>
      {children}
    </section>
  );
}

/** Left Properties sidebar — shows only controls for the selected element type. */
export default function PropertiesSidebar({
  styleState,
  selectionInfo,
  onStyleChange,
  onClose,
}: PropertiesSidebarProps) {
  const { kind, sections, isCanvas } = resolvePropertyContext(selectionInfo);
  const show = (key: SectionKey) => sections.includes(key);
  const isText = selectionInfo.types.length === 1 && selectionInfo.types[0] === "text";

  return (
    <aside className="props-sidebar" id="props-sidebar" aria-label="Properties">
      <div className="props-head">
        <div>
          <div className="props-head__title">
            <strong>Properties</strong>
            <em className="props-kind" data-kind={kind}>
              {kind}
            </em>
          </div>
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
        {isCanvas ? (
          <div className="props-hint">
            <MousePointer2 size={14} strokeWidth={1.9} />
            <p>Select an element to edit it. These defaults apply to new shapes.</p>
          </div>
        ) : sections.length === 0 ? (
          <div className="props-hint">
            <MousePointer2 size={14} strokeWidth={1.9} />
            <p>These elements don&apos;t share editable properties. Select one type to style it.</p>
          </div>
        ) : null}

        {show("stroke") ? (
          <PropSection id="stroke" label={isText ? "Text color" : "Stroke"}>
            <div className="prop-swatches">
              {STROKE_COLORS.map((color) => {
                const active =
                  styleState.stroke.toLowerCase() === color.value.toLowerCase();
                return (
                  <button
                    key={color.value}
                    type="button"
                    className={`prop-swatch${active ? " is-active" : ""}`}
                    style={{ background: color.value }}
                    onClick={() => onStyleChange({ stroke: color.value })}
                    aria-label={color.name}
                    title={color.name}
                    aria-pressed={active}
                  />
                );
              })}
            </div>
          </PropSection>
        ) : null}

        {show("background") ? (
          <PropSection id="background" label="Background">
            <div className="prop-swatches">
              {FILL_COLORS.map((color) => {
                const active =
                  styleState.fill.toLowerCase() === color.value.toLowerCase();
                return (
                  <button
                    key={color.value}
                    type="button"
                    className={`prop-swatch prop-swatch--fill${active ? " is-active" : ""}${color.value === "transparent" ? " is-none" : ""}`}
                    style={{
                      background:
                        color.value === "transparent" ? undefined : color.value,
                    }}
                    onClick={() => onStyleChange({ fill: color.value })}
                    aria-label={color.name}
                    title={color.name}
                    aria-pressed={active}
                  />
                );
              })}
            </div>
          </PropSection>
        ) : null}

        {show("fill") ? (
          <PropSection id="fill" label="Fill style">
            <div className="prop-options">
              {FILL_STYLE_OPTIONS.map((option) => {
                const active = styleState.fillStyle === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    className={`prop-option${active ? " is-active" : ""}`}
                    onClick={() => onStyleChange({ fillStyle: option.value })}
                    aria-label={option.label}
                    title={option.label}
                    aria-pressed={active}
                  >
                    <span
                      className={`prop-fill-icon prop-fill-icon--${option.value}`}
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>
          </PropSection>
        ) : null}

        {show("strokeWidth") ? (
          <PropSection id="strokeWidth" label="Stroke width">
            <div className="prop-options">
              {STROKE_WIDTHS.map((width) => {
                const active = Number(styleState.strokeWidth) === width.value;
                return (
                  <button
                    key={width.value}
                    type="button"
                    className={`prop-option${active ? " is-active" : ""}`}
                    onClick={() => onStyleChange({ strokeWidth: width.value })}
                    aria-label={`${width.label} stroke width`}
                    title={`${width.label} line`}
                    aria-pressed={active}
                  >
                    <span
                      className={`prop-line prop-line--${width.short.toLowerCase()}`}
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>
          </PropSection>
        ) : null}

        {show("strokeStyle") ? (
          <PropSection id="strokeStyle" label="Stroke style">
            <div className="prop-options">
              {STROKE_STYLE_OPTIONS.map((option) => {
                const active = styleState.strokeStyle === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    className={`prop-option${active ? " is-active" : ""}`}
                    onClick={() => onStyleChange({ strokeStyle: option.value })}
                    aria-label={option.label}
                    title={option.label}
                    aria-pressed={active}
                  >
                    <span
                      className={`prop-stroke-icon prop-stroke-icon--${option.value}`}
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>
          </PropSection>
        ) : null}

        {show("roughness") ? (
          <PropSection id="roughness" label="Sloppiness">
            <div className="prop-options">
              {SLOPPINESS_OPTIONS.map((option) => {
                const active = Number(styleState.roughness) === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    className={`prop-option${active ? " is-active" : ""}`}
                    onClick={() => onStyleChange({ roughness: option.value })}
                    aria-label={option.label}
                    title={option.label}
                    aria-pressed={active}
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
                );
              })}
            </div>
          </PropSection>
        ) : null}

        {show("edges") ? (
          <PropSection id="edges" label="Edges">
            <div className="prop-options">
              {EDGE_OPTIONS.map((option) => {
                const active = styleState.edges === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    className={`prop-option${active ? " is-active" : ""}`}
                    onClick={() => onStyleChange({ edges: option.value })}
                    aria-label={option.label}
                    title={option.label}
                    aria-pressed={active}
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
                );
              })}
            </div>
          </PropSection>
        ) : null}

        {show("arrowType") ? (
          <PropSection id="arrowType" label="Arrow type">
            <div className="prop-options">
              {ARROW_TYPE_OPTIONS.map((option) => {
                const active = styleState.arrowType === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    className={`prop-option${active ? " is-active" : ""}`}
                    onClick={() => onStyleChange({ arrowType: option.value })}
                    aria-label={option.label}
                    title={option.label}
                    aria-pressed={active}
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
                );
              })}
            </div>
          </PropSection>
        ) : null}

        {show("arrowheads") ? (
          <PropSection id="arrowheads" label="Arrowheads">
            <div className="prop-arrowhead-row">
              <span className="prop-sublabel">Start</span>
              <div
                className="prop-options prop-options--arrowheads"
                role="group"
                aria-label="Start arrowhead"
              >
                {ARROWHEAD_OPTIONS.map((option) => {
                  const active = styleState.startArrowhead === option.value;
                  return (
                    <button
                      key={`start-${option.label}`}
                      type="button"
                      className={`prop-option prop-option--arrowhead${active ? " is-active" : ""}`}
                      onClick={() => onStyleChange({ startArrowhead: option.value })}
                      aria-label={`${option.label} start arrowhead`}
                      title={`Start: ${option.label}`}
                      aria-pressed={active}
                    >
                      {renderArrowheadIcon(option.value, "start")}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="prop-arrowhead-row">
              <span className="prop-sublabel">End</span>
              <div
                className="prop-options prop-options--arrowheads"
                role="group"
                aria-label="End arrowhead"
              >
                {ARROWHEAD_OPTIONS.map((option) => {
                  const active = styleState.endArrowhead === option.value;
                  return (
                    <button
                      key={`end-${option.label}`}
                      type="button"
                      className={`prop-option prop-option--arrowhead${active ? " is-active" : ""}`}
                      onClick={() => onStyleChange({ endArrowhead: option.value })}
                      aria-label={`${option.label} end arrowhead`}
                      title={`End: ${option.label}`}
                      aria-pressed={active}
                    >
                      {renderArrowheadIcon(option.value, "end")}
                    </button>
                  );
                })}
              </div>
            </div>
          </PropSection>
        ) : null}

        {show("fontFamily") ? (
          <PropSection id="fontFamily" label="Font family">
            <div className="prop-options">
              {FONT_FAMILY_OPTIONS.map((option) => {
                const active = Number(styleState.fontFamily) === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    className={`prop-option prop-option--font${active ? " is-active" : ""}`}
                    onClick={() => onStyleChange({ fontFamily: option.value })}
                    aria-label={option.label}
                    title={option.label}
                    aria-pressed={active}
                  >
                    {option.value === FONT_FAMILY.Excalifont ? (
                      <PenLine size={16} strokeWidth={1.9} />
                    ) : option.value === FONT_FAMILY.Helvetica ? (
                      <span className="prop-font-glyph">A</span>
                    ) : (
                      <span className="prop-font-glyph prop-font-glyph--code">&lt;/&gt;</span>
                    )}
                  </button>
                );
              })}
            </div>
          </PropSection>
        ) : null}

        {show("fontSize") ? (
          <PropSection id="fontSize" label="Font size">
            <div className="prop-options">
              {FONT_SIZES.map((size) => {
                const active = Number(styleState.fontSize) === size.value;
                return (
                  <button
                    key={size.value}
                    type="button"
                    className={`prop-option prop-option--text${active ? " is-active" : ""}`}
                    onClick={() => onStyleChange({ fontSize: size.value })}
                    aria-label={size.label}
                    title={size.label}
                    aria-pressed={active}
                  >
                    {size.short}
                  </button>
                );
              })}
            </div>
          </PropSection>
        ) : null}
      </div>
    </aside>
  );
}
