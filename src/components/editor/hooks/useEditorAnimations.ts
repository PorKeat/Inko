"use client";

import type { RefObject } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP);

/** Subtle entrance motion for editor chrome and the onboarding card. */
export function useEditorAnimations(
  ready: boolean,
  showWelcome: boolean,
  rootRef: RefObject<HTMLDivElement | null>,
) {
  // Chrome entrance animation.
  useGSAP(
    () => {
      if (!ready) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
      tl.from(".canvas-menu-btn", { y: -14, opacity: 0, duration: 0.45 })
        .from(".canvas-top-right", { y: -14, opacity: 0, duration: 0.45 }, "-=0.35")
        .from(".tool-dock", { y: -14, opacity: 0, duration: 0.5 }, "-=0.35")
        .from(".corner-controls", { y: 14, opacity: 0, duration: 0.45 }, "-=0.35");
      return () => {
        tl.kill();
      };
    },
    { dependencies: [ready], scope: rootRef, revertOnUpdate: true },
  );

  // Onboarding card entrance.
  useGSAP(
    () => {
      if (!ready || !showWelcome) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
      tl.from(".onboarding__card", { y: 26, opacity: 0, scale: 0.97, duration: 0.55 })
        .from(".onboarding__mark", { y: 10, opacity: 0, duration: 0.4 }, "-=0.25")
        .from(".onboarding__title", { y: 14, opacity: 0, duration: 0.45 }, "-=0.2")
        .from(".onboarding__copy", { y: 12, opacity: 0, duration: 0.4 }, "-=0.25")
        .from(".onboarding__actions", { y: 14, opacity: 0, duration: 0.45 }, "-=0.2")
        .from(".onboarding__tips > *", { y: 8, opacity: 0, duration: 0.35, stagger: 0.05 }, "-=0.15");
      return () => {
        tl.kill();
      };
    },
    { dependencies: [ready, showWelcome], scope: rootRef, revertOnUpdate: true },
  );
}
