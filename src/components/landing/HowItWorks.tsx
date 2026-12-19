"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ArrowUpRight } from "lucide-react";
import SplitText from "@/components/reactbits/SplitText";
import HowScenes from "./HowScenes";
import { STEPS } from "./how-steps";
import "./styles/how-shell.css";
import "./styles/how-scenes.css";
import "./styles/how-scene-keep.css";
import "./styles/how-responsive.css";

gsap.registerPlugin(useGSAP);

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

          <HowScenes active={active} />

          <div className="hiw-progress" aria-hidden="true">
            <span className="hiw-progress__fill" ref={progressRef} />
          </div>
        </div>
      </div>
    </section>
  );
}
