"use client";

import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Layers,
  Play,
} from "lucide-react";
import Aurora from "@/components/reactbits/Aurora";
import SplitText from "@/components/reactbits/SplitText";
import GlareHover from "@/components/reactbits/GlareHover";
import CanvasPreview from "./CanvasPreview";

/** Hero headline, CTAs, proof points and live canvas preview. */
export default function HeroSection() {
  return (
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
  );
}
