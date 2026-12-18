"use client";

import { useRef } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Download,
  Feather,
  Layers,
  MousePointer2,
  PenLine,
  Play,
  ShieldCheck,
  Square,
} from "lucide-react";
import { InkoMark, InkoWordmark } from "@/components/brand/InkoLogo";
import Aurora from "@/components/reactbits/Aurora";
import SplitText from "@/components/reactbits/SplitText";
import SpotlightCard from "@/components/reactbits/SpotlightCard";
import GlareHover from "@/components/reactbits/GlareHover";
import HowItWorks from "./HowItWorks";
import "./landing.css";

gsap.registerPlugin(ScrollTrigger, useGSAP);

function CanvasPreview() {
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
        <section className="hero">
          <div className="hero__aurora" aria-hidden="true">
            <Aurora
              colorStops={["#1268ff", "#35c7ff", "#6a5cff"]}
              amplitude={1.05}
              blend={0.55}
              speed={0.65}
              glow={0.72}
              opacity={0.9}
              height={0.74}
              scale={1.15}
            />
          </div>
          <div className="hero__grain" aria-hidden="true" />

          <div className="hero__grid">
            <div className="hero__copy">
              <div className="hero__pill">
                <span>A calmer way to think visually</span>
              </div>

              <h1 className="hero-title">
                <span className="hero-title__row">
                  <SplitText
                    text="Ideas, drawn"
                    tag="span"
                    className="hero-line"
                    splitType="chars"
                    effect="rise"
                    trigger="load"
                    delay={26}
                    duration={0.95}
                    staggerFrom="center"
                    textAlign="left"
                  />
                </span>
                <span className="hero-title__row hero-title__row--accent">
                  <SplitText
                    text="in ink."
                    tag="span"
                    className="hero-line hero-line--accent"
                    splitType="chars"
                    effect="rise"
                    trigger="load"
                    delay={34}
                    duration={1}
                    staggerFrom="end"
                    textAlign="left"
                  />
                </span>
              </h1>

              <p className="hero__lede">
                Sketch the messy version, connect the dots, and find the next clear step — on
                a whiteboard that feels as easy as paper and stays out of your way.
              </p>

              <div className="hero__actions">
                <GlareHover
                  width="216px"
                  height="54px"
                  background="linear-gradient(135deg, #2490ff 0%, #0f64ee 52%, #0a52dc 100%)"
                  borderColor="rgba(255, 255, 255, 0.2)"
                  borderRadius="15px"
                  glareColor="#d6f2ff"
                  glareOpacity={0.3}
                  glareAngle={-28}
                  glareSize={0.7}
                  variant="sheen"
                  transitionDuration={650}
                  className="glare-cta"
                >
                  <Link href="/app" className="glare-btn">
                    Start sketching
                    <ArrowUpRight size={18} strokeWidth={2.2} />
                  </Link>
                </GlareHover>
                <Link href="/app?sample=1" className="btn btn--ghost">
                  <Play size={16} fill="currentColor" strokeWidth={1.5} />
                  Try a sample board
                </Link>
              </div>

              <ul className="hero__proof">
                <li>
                  <Check size={14} strokeWidth={2.6} /> No sign-up
                </li>
                <li>
                  <Check size={14} strokeWidth={2.6} /> Works offline
                </li>
                <li>
                  <Check size={14} strokeWidth={2.6} /> Private by default
                </li>
              </ul>
            </div>

            <div className="hero__stage">
              <CanvasPreview />
            </div>
          </div>

          <div className="hero__foot">
            <a href="#features" className="hero__scroll">
              <span>See what makes it different</span>
              <ArrowRight size={15} />
            </a>
            <span className="hero__made">
              <Layers size={14} /> Sketch · Flow · Plan · Explain
            </span>
          </div>
        </section>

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
