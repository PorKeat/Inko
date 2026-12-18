"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import {
  ArrowUpRight,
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
import SplitText from "@/components/reactbits/SplitText";
import "./how-it-works.css";

gsap.registerPlugin(useGSAP);

const STEPS = [
  {
    index: "01",
    title: "Open a blank page",
    copy: "No setup, no account, no template picker. Just a soft canvas and a single blinking cursor of possibility.",
    tag: "Zero setup",
  },
  {
    index: "02",
    title: "Pick a tool, make a mark",
    copy: "Shapes, arrows, ink and words live in one friendly dock. Choose a colour, drag, and let the idea spill out.",
    tag: "One simple dock",
  },
  {
    index: "03",
    title: "Save it, share it, keep it",
    copy: "Everything saves in your browser as you go. Export a crisp PNG, SVG, or take the file anywhere.",
    tag: "Always yours",
  },
];

export default function HowItWorks() {
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLSpanElement>(null);
  const progressTweenRef = useRef<gsap.core.Tween | null>(null);
  const pausedRef = useRef(false);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [active, setActive] = useState(0);
  const [inView, setInView] = useState(false);

  // Only auto-advance while the showcase is actually on screen.
  useEffect(() => {
    const node = rootRef.current;
    if (!node) return;
    if (typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setInView(entry.isIntersecting);
      },
      { threshold: 0.2 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const startProgress = useCallback(() => {
    const bar = progressRef.current;
    progressTweenRef.current?.kill();
    if (!bar) return;
    gsap.set(bar, { scaleX: 0 });
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      gsap.set(bar, { scaleX: 1 });
      return;
    }
    progressTweenRef.current = gsap.to(bar, {
      scaleX: 1,
      duration: 5.8,
      ease: "none",
      onComplete: () => setActive((previous) => (previous + 1) % STEPS.length),
    });
    if (pausedRef.current) progressTweenRef.current.pause();
  }, []);

  useEffect(() => {
    if (!inView) {
      progressTweenRef.current?.kill();
      if (progressRef.current) gsap.set(progressRef.current, { scaleX: 0 });
      return;
    }
    startProgress();
    return () => {
      progressTweenRef.current?.kill();
    };
  }, [active, inView, startProgress]);

  const pause = useCallback(() => {
    pausedRef.current = true;
    progressTweenRef.current?.pause();
  }, []);

  const resume = useCallback(() => {
    pausedRef.current = false;
    progressTweenRef.current?.resume();
  }, []);

  const selectStep = useCallback((index: number) => {
    setActive(index);
  }, []);

  const handleTabKeys = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let next = index;
    if (event.key === "ArrowDown" || event.key === "ArrowRight") {
      next = (index + 1) % STEPS.length;
    } else if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
      next = (index - 1 + STEPS.length) % STEPS.length;
    } else if (event.key === "Home") {
      next = 0;
    } else if (event.key === "End") {
      next = STEPS.length - 1;
    } else {
      return;
    }
    event.preventDefault();
    selectStep(next);
    tabRefs.current[next]?.focus();
  };

  // Scene choreography: each step gets its own short, purposeful GSAP timeline.
  useGSAP(
    () => {
      if (!stageRef.current) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

      const scene = stageRef.current.querySelector<HTMLElement>(
        `.hiw-scene[data-step="${active}"]`,
      );
      if (!scene) return;
      const q = gsap.utils.selector(scene);

      if (active === 0) {
        gsap.from(q(".s0-reveal"), {
          y: 16,
          opacity: 0,
          duration: 0.55,
          stagger: 0.08,
          ease: "power3.out",
        });
        gsap.to(q(".s0-card"), {
          y: -5,
          duration: 3.6,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
        });
        gsap.to(q(".s0-caret"), {
          opacity: 0,
          duration: 0.55,
          repeat: -1,
          yoyo: true,
          ease: "steps(1)",
        });
        gsap.to(q(".s0-float"), {
          y: -7,
          duration: 3.1,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
          stagger: 0.5,
        });
      } else if (active === 1) {
        const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
        tl.from(q(".s1-pop"), {
          y: 16,
          opacity: 0,
          scale: 0.88,
          duration: 0.5,
          stagger: 0.09,
          ease: "back.out(1.5)",
        })
          .fromTo(
            q(".s1-path"),
            { strokeDasharray: 150, strokeDashoffset: 150 },
            { strokeDashoffset: 0, duration: 0.55, ease: "power2.out" },
            "-=0.32",
          )
          .from(
            q(".s1-cursor"),
            { x: -56, y: 48, opacity: 0, duration: 0.55, ease: "power2.out" },
            "-=0.18",
          )
          .from(
            q(".s1-style"),
            { y: 10, opacity: 0, scale: 0.92, duration: 0.4 },
            "-=0.15",
          )
          .from(
            q(".s1-dock"),
            { y: 26, opacity: 0, duration: 0.5 },
            "-=0.28",
          )
          .to(
            q(".s1-sticky"),
            { y: -6, rotate: -2, duration: 3.2, repeat: -1, yoyo: true, ease: "sine.inOut" },
            ">-0.1",
          );
      } else {
        const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
        tl.from(q(".s2-board"), { y: 18, opacity: 0, rotate: -1.5, duration: 0.55 })
          .from(
            q(".s2-export"),
            { x: 28, y: 14, opacity: 0, duration: 0.55 },
            "-=0.32",
          )
          .from(
            q(".s2-row"),
            { x: 14, opacity: 0, duration: 0.34, stagger: 0.09 },
            "-=0.22",
          )
          .from(
            q(".s2-toast"),
            { y: 16, opacity: 0, scale: 0.95, duration: 0.42, ease: "back.out(1.6)" },
            "-=0.08",
          )
          .from(
            q(".s2-chip"),
            { y: 10, opacity: 0, duration: 0.4, stagger: 0.08 },
            "-=0.28",
          )
          .to(
            q(".s2-floater"),
            { y: -6, duration: 3.3, repeat: -1, yoyo: true, ease: "sine.inOut" },
            ">-0.1",
          );
      }
    },
    { dependencies: [active], scope: rootRef, revertOnUpdate: true },
  );

  return (
    <section
      id="how"
      className="how-v2"
      ref={rootRef}
      aria-labelledby="how-title"
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") pause();
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse") resume();
      }}
      onFocusCapture={pause}
      onBlurCapture={resume}
    >
      <div className="how-v2__aura" aria-hidden="true" />
      <div className="how-v2__grid" aria-hidden="true" />

      <div className="how-v2__head">
        <span className="section__kicker">A shorter path to clarity</span>
        <SplitText
          text="From blank page to clear idea."
          tag="h2"
          className="how-v2__title"
          splitType="words"
          effect="rise"
          trigger="view"
          delay={44}
          duration={0.85}
          staggerFrom="center"
          textAlign="center"
        />
        <p className="how-v2__lede">
          Three small moves, zero ceremony. Hover a step and watch how little it takes to go
          from &ldquo;I have an idea&rdquo; to something you can point at.
        </p>
      </div>

      <div className="how-showcase">
        <div
          className="hiw-steps"
          role="tablist"
          aria-label="How Inko works"
          aria-orientation="vertical"
        >
          {STEPS.map((step, index) => {
            const selected = active === index;
            return (
              <button
                key={step.index}
                ref={(node) => {
                  tabRefs.current[index] = node;
                }}
                type="button"
                role="tab"
                id={`hiw-tab-${index}`}
                aria-selected={selected}
                aria-controls="hiw-panel"
                tabIndex={selected ? 0 : -1}
                className={`hiw-step${selected ? " is-active" : ""}`}
                onClick={() => selectStep(index)}
                onKeyDown={(event) => handleTabKeys(event, index)}
              >
                <span className="hiw-step__number">{step.index}</span>
                <span className="hiw-step__content">
                  <span className="hiw-step__topline">
                    <strong>{step.title}</strong>
                    <span className="hiw-step__tag">{step.tag}</span>
                  </span>
                  <span className="hiw-step__copy">{step.copy}</span>
                </span>
                <span className="hiw-step__arrow" aria-hidden="true">
                  <ArrowUpRight size={16} strokeWidth={2.2} />
                </span>
              </button>
            );
          })}
        </div>

        <div
          className="hiw-stage"
          id="hiw-panel"
          role="tabpanel"
          aria-labelledby={`hiw-tab-${active}`}
          ref={stageRef}
        >
          <div className="hiw-stage__bar">
            <span className="hiw-dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span className="hiw-stage__name">inko canvas · live preview</span>
            <span className="hiw-stage__badge">
              Step {active + 1} of {STEPS.length}
            </span>
          </div>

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

          <div className="hiw-progress" aria-hidden="true">
            <span className="hiw-progress__fill" ref={progressRef} />
          </div>
        </div>
      </div>
    </section>
  );
}
