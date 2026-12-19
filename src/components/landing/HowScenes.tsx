"use client";

import {
  Check,
  CheckCircle2,
  Cloud,
  Download,
  FileJson,
  ImageDown,
  MousePointer2,
  PenLine,
  Play,
  Plus,
  Square,
  Type,
} from "lucide-react";
import { InkoMark } from "@/components/brand/InkoLogo";

/** The three animated mock scenes shown inside the How It Works preview stage. */
export default function HowScenes({ active }: { active: number }) {
  return (
        <div className="hiw-screen">
          {/* Step 1 — blank page */}
          <div
            className={`hiw-scene hiw-scene--blank${active === 0 ? " is-active" : ""}`}
            data-step="0"
            aria-hidden={active !== 0}
          >
            <span className="s0-chip s0-chip--a s0-reveal s0-float">
              <Check size={12} /> No setup, no template picker
            </span>
            <span className="s0-chip s0-chip--b s0-reveal s0-float">
              <Cloud size={12} /> Autosaves as you go
            </span>

            <div className="s0-card">
              <div className="s0-reveal">
                <InkoMark size={40} title="Inko" />
              </div>
              <span className="s0-badge s0-reveal">
                <PenLine size={11} /> Blank canvas
              </span>
              <strong className="s0-title s0-reveal">
                What will you <em>ink</em> today?
              </strong>
              <span className="s0-typing s0-reveal">
                Start with a single line
                <i className="s0-caret" aria-hidden="true" />
              </span>
              <span className="s0-buttons s0-reveal">
                <span className="s0-btn s0-btn--primary">
                  <Plus size={13} /> Start with a blank canvas
                </span>
                <span className="s0-btn">
                  <Play size={13} /> Explore a sample board
                </span>
              </span>
            </div>

            <span className="s0-hint s0-reveal s0-float">
              <MousePointer2 size={13} /> Pick a tool below — draw anywhere
            </span>
          </div>

          {/* Step 2 — make a mark */}
          <div
            className={`hiw-scene hiw-scene--make${active === 1 ? " is-active" : ""}`}
            data-step="1"
            aria-hidden={active !== 1}
          >
            <span className="s1-doc s1-pop">
              <PenLine size={12} /> Launch plan · v2
            </span>

            <div className="s1-node s1-node--blue s1-pop">
              <small>01 · Gather</small>
              <strong>Collect the messy ideas</strong>
              <span className="s1-selection" aria-hidden="true">
                <i />
                <i />
                <i />
                <i />
              </span>
            </div>

            <svg className="s1-arrow" viewBox="0 0 120 54" fill="none" aria-hidden="true">
              <path className="s1-path" d="M4 36C28 10 66 7 108 28" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" pathLength={150} />
              <path className="s1-path" d="M92 29L110 29L100 14" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" pathLength={150} />
            </svg>

            <div className="s1-node s1-node--violet s1-pop">
              <small>02 · Connect</small>
              <strong>Find the thread</strong>
            </div>

            <div className="s1-sticky s1-pop">
              <strong>Keep it simple.</strong>
              <small>— the whole brief</small>
            </div>

            <div className="s1-node s1-node--green s1-pop">
              <small>03 · Choose</small>
              <strong>One clear next step</strong>
            </div>

            <div className="s1-style s1-pop" aria-hidden="true">
              <span>Coral</span>
              <i className="is-coral" />
              <i className="is-blue" />
              <i className="is-amber" />
              <i className="is-violet" />
              <Check size={11} />
            </div>

            <div className="s1-cursor" aria-hidden="true">
              <MousePointer2 size={13} />
              <span>You</span>
            </div>

            <div className="s1-dock s1-pop" aria-hidden="true">
              <span className="is-active">
                <MousePointer2 size={12} /> Select
              </span>
              <span>
                <Square size={12} /> Shape
              </span>
              <span>
                <PenLine size={12} /> Draw
              </span>
              <span>
                <Type size={12} /> Text
              </span>
            </div>
          </div>

          {/* Step 3 — save and keep */}
          <div
            className={`hiw-scene hiw-scene--keep${active === 2 ? " is-active" : ""}`}
            data-step="2"
            aria-hidden={active !== 2}
          >
            <div className="s2-board">
              <div className="s2-board__bar">
                <span className="s2-board__dots" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
                <small>Launch plan</small>
                <span className="s2-saved">
                  <i /> Saved
                </span>
              </div>
              <div className="s2-board__canvas">
                <span className="s2-mini s2-mini--blue">Ideas</span>
                <svg viewBox="0 0 44 18" fill="none" aria-hidden="true">
                  <path d="M2 10C12 3 26 4 38 10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                  <path d="M32 11L39 10L35 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span className="s2-mini s2-mini--violet">Thread</span>
                <span className="s2-mini s2-mini--green">Next step</span>
              </div>
            </div>

            <div className="s2-export">
              <div className="s2-export__head">
                <strong>Take it with you</strong>
                <small>2 elements</small>
              </div>
              <div className="s2-row is-done">
                <span className="s2-row__icon s2-row__icon--blue">
                  <ImageDown size={15} />
                </span>
                <span className="s2-row__text">
                  <strong>PNG image</strong>
                  <small>Sharp 2× for slides &amp; docs</small>
                </span>
                <Check size={15} className="s2-row__state" />
              </div>
              <div className="s2-row">
                <span className="s2-row__icon s2-row__icon--violet">
                  <PenLine size={15} />
                </span>
                <span className="s2-row__text">
                  <strong>SVG vector</strong>
                  <small>Crisp at any size</small>
                </span>
                <Download size={14} className="s2-row__dl" />
              </div>
              <div className="s2-row">
                <span className="s2-row__icon s2-row__icon--green">
                  <FileJson size={15} />
                </span>
                <span className="s2-row__text">
                  <strong>Board file</strong>
                  <small>Reopen in Inko anytime</small>
                </span>
                <Download size={14} className="s2-row__dl" />
              </div>
            </div>

            <span className="s2-chip s2-chip--a s2-floater">
              <Cloud size={12} /> Cloud snapshot ready
            </span>
            <span className="s2-chip s2-chip--b s2-floater">
              <Download size={12} /> PNG · SVG · Excalidraw
            </span>

            <div className="s2-toast">
              <CheckCircle2 size={14} />
              PNG image saved to your downloads
            </div>
          </div>
        </div>
  );
}
