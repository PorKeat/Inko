"use client";

import { useRef } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { ArrowUpRight, Feather, PenLine, ShieldCheck } from "lucide-react";
import { InkoMark, InkoWordmark } from "@/components/brand/InkoLogo";
import SplitText from "@/components/reactbits/SplitText";
import SpotlightCard from "@/components/reactbits/SpotlightCard";
import GlareHover from "@/components/reactbits/GlareHover";
import HowItWorks from "./HowItWorks";
import HeroSection from "./HeroSection";
import "./styles/landing-base-nav.css";
import "./styles/landing-hero.css";
import "./styles/landing-preview.css";
import "./styles/landing-sections.css";
import "./styles/landing-responsive.css";

gsap.registerPlugin(ScrollTrigger, useGSAP);

export default function LandingPage() {
  const rootRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduced) return;

      // One orchestrated entrance for the hero copy beneath the SplitText headline.
      const intro = gsap.timeline({ defaults: { ease: "power3.out" } });
      intro
        .from(".hero__pill", { y: 16, opacity: 0, duration: 0.6 }, 0.15)
        .from(".hero__lede", { y: 20, opacity: 0, duration: 0.7 }, 0.35)
        .from(".hero__actions", { y: 20, opacity: 0, duration: 0.7 }, 0.48)
        .from(".hero__proof li", { y: 12, opacity: 0, duration: 0.5, stagger: 0.08 }, 0.62)
        .from(".preview", { y: 40, opacity: 0, rotate: 1.5, duration: 1, ease: "power4.out" }, 0.25);

      // Gentle continuous float on the mock canvas pieces.
      gsap.to(".pv-sticky", {
        y: -9,
        rotate: -3.5,
        duration: 3.4,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
      });
      gsap.to(".pv-cursor--one", {
        y: 9,
        x: -5,
        duration: 2.8,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
      });
      gsap.to(".pv-cursor--two", {
        y: -8,
        x: 6,
        duration: 3.2,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
      });
      gsap.to(".preview__chip--offline", {
        y: -7,
        duration: 3,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
      });
      gsap.to(".preview__chip--export", {
        y: 7,
        duration: 3.6,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
      });

      // Subtle pointer parallax on the hero stage.
      const stage = rootRef.current?.querySelector<HTMLElement>(".hero__stage");
      if (stage) {
        const boardX = gsap.quickTo(".preview__board", "x", { duration: 0.9, ease: "power3.out" });
        const boardY = gsap.quickTo(".preview__board", "y", { duration: 0.9, ease: "power3.out" });
        const chipX = gsap.quickTo(".preview__chip--offline", "x", { duration: 1.1, ease: "power3.out" });
        const chipY = gsap.quickTo(".preview__chip--export", "x", { duration: 1.1, ease: "power3.out" });
        const onMove = (event: PointerEvent) => {
          const rect = stage.getBoundingClientRect();
          const px = (event.clientX - rect.left) / rect.width - 0.5;
          const py = (event.clientY - rect.top) / rect.height - 0.5;
          boardX(px * 16);
          boardY(py * 12);
          chipX(px * 28);
          chipY(px * 22);
        };
        stage.addEventListener("pointermove", onMove);
        return () => {
          stage.removeEventListener("pointermove", onMove);
          intro.kill();
        };
      }
      return () => intro.kill();
    },
    { scope: rootRef },
  );

  useGSAP(
    () => {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduced) return;

      gsap.from(".feature-card", {
        y: 42,
        opacity: 0,
        duration: 0.85,
        stagger: 0.12,
        ease: "power3.out",
        scrollTrigger: { trigger: ".features__grid", start: "top 82%", once: true },
      });

      gsap.from(".cta-band__inner > *", {
        y: 26,
        opacity: 0,
        duration: 0.8,
        stagger: 0.12,
        ease: "power3.out",
        scrollTrigger: { trigger: ".cta-band", start: "top 80%", once: true },
      });
    },
    { scope: rootRef },
  );

  return (
    <div className="landing" ref={rootRef}>
      <header className="site-nav">
        <Link href="/" className="site-nav__brand" aria-label="Inko home">
          <InkoMark size={38} title="Inko" />
          <InkoWordmark />
        </Link>
        <nav className="site-nav__links" aria-label="Primary">
          <a href="#features">Why Inko</a>
          <a href="#how">How it works</a>
        </nav>
        <Link href="/app" className="site-nav__cta">
          Open canvas
          <ArrowUpRight size={15} strokeWidth={2.2} />
        </Link>
      </header>

      <main>
        <HeroSection />

        <section id="features" className="section features">
          <div className="section__head">
            <span className="section__kicker">Less tool. More thought.</span>
            <h2 className="section__title">
              Everything you need to think out loud.
              <br />
              Nothing you don&apos;t.
            </h2>
            <p className="section__lede">
              Inko keeps the canvas generous and the controls friendly — so a quick diagram never
              turns into a software project.
            </p>
          </div>

          <div className="features__grid">
            <SpotlightCard
              className="feature-card"
              spotlightColor="rgba(56, 189, 255, 0.28)"
              theme="dark"
              intensity={0.9}
              spotlightSize={320}
            >
              <div className="feature-card__icon feature-card__icon--blue">
                <Feather size={20} />
              </div>
              <h3>Start before you&apos;re ready</h3>
              <p>
                A blank canvas, a sample board, or a file from your device. No setup wizard, no
                empty dashboard staring back at you.
              </p>
            </SpotlightCard>

            <SpotlightCard
              className="feature-card"
              spotlightColor="rgba(106, 92, 255, 0.28)"
              theme="dark"
              intensity={0.9}
              spotlightSize={320}
            >
              <div className="feature-card__icon feature-card__icon--violet">
                <PenLine size={20} />
              </div>
              <h3>Tools that stay out of the way</h3>
              <p>
                One friendly dock for shapes, arrows, ink, words and images. Pick a colour, drag,
                undo. That&apos;s the whole learning curve.
              </p>
            </SpotlightCard>

            <SpotlightCard
              className="feature-card"
              spotlightColor="rgba(53, 199, 255, 0.24)"
              theme="dark"
              intensity={0.9}
              spotlightSize={320}
            >
              <div className="feature-card__icon feature-card__icon--cyan">
                <ShieldCheck size={20} />
              </div>
              <h3>Your thinking stays yours</h3>
              <p>
                Boards autosave in your browser as you draw. No account required, nothing uploaded
                behind your back, and a clean export whenever you want it.
              </p>
            </SpotlightCard>
          </div>
        </section>

        <HowItWorks />

        <section className="quote">
          <div className="quote__inner">
            <span className="quote__mark" aria-hidden="true">
              &ldquo;
            </span>
            <SplitText
              text="A whiteboard should feel like thinking out loud — not operating a cockpit."
              tag="p"
              className="quote__text"
              splitType="words"
              effect="blur"
              trigger="view"
              delay={36}
              duration={0.8}
              textAlign="center"
            />
            <span className="quote__by">The Inko design principle</span>
          </div>
        </section>

        <section className="cta-band">
          <div className="cta-band__inner">
            <InkoMark size={58} />
            <h2>Your next idea is one line away.</h2>
            <p>Open the canvas and make your first mark. It takes about four seconds.</p>
            <GlareHover
              width="258px"
              height="54px"
              background="#ffffff"
              borderColor="rgba(255, 255, 255, 0.8)"
              borderRadius="15px"
              glareColor="#9fd4ff"
              glareOpacity={0.45}
              glareAngle={-30}
              glareSize={0.8}
              variant="sheen"
              transitionDuration={650}
              className="glare-cta glare-cta--light"
            >
              <Link href="/app" className="glare-btn glare-btn--light">
                Open the Inko canvas
                <ArrowUpRight size={18} strokeWidth={2.2} />
              </Link>
            </GlareHover>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="site-footer__brand">
          <InkoMark size={28} />
          <InkoWordmark />
        </div>
        <p>Ideas, drawn in ink. Made for the beautifully unfinished.</p>
        <div className="site-footer__links">
          <Link href="/app">Canvas</Link>
          <a href="#features">Why Inko</a>
          <a href="/third-party-notices.txt" target="_blank" rel="noreferrer">
            Credits
          </a>
        </div>
      </footer>
    </div>
  );
}
