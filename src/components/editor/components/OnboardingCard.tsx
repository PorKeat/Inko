"use client";

import { Check, FolderOpen, MousePointer2, PenLine, Play, Plus } from "lucide-react";
import { InkoMark } from "@/components/brand/InkoLogo";

type OnboardingCardProps = {
  onStartBlank: () => void;
  onLoadSample: () => void;
  onOpenFile: () => void;
};

/** Friendly welcome card shown on a fresh, locally empty board. */
export default function OnboardingCard({
  onStartBlank,
  onLoadSample,
  onOpenFile,
}: OnboardingCardProps) {
  return (
    <div className="onboarding">
      <div className="onboarding__glow" aria-hidden="true" />
      <div className="onboarding__card">
        <div className="onboarding__mark">
          <InkoMark size={64} title="Inko" />
        </div>
        <h1 className="onboarding__title">
          What will you <span>ink</span> today?
        </h1>
        <p className="onboarding__copy">
          Sketch a thought, map a flow, or untangle a plan. Pick a starting point — you can
          change your mind as you go.
        </p>
        <div className="onboarding__actions">
          <button type="button" className="onboarding__primary" onClick={onStartBlank}>
            <Plus size={17} strokeWidth={2.2} />
            Start with a blank canvas
          </button>
          <div className="onboarding__row">
            <button type="button" className="onboarding__secondary" onClick={onLoadSample}>
              <Play size={14} fill="currentColor" strokeWidth={1.6} />
              Explore a sample board
            </button>
            <button type="button" className="onboarding__secondary" onClick={onOpenFile}>
              <FolderOpen size={15} strokeWidth={1.9} />
              Open a file
            </button>
          </div>
        </div>
        <div className="onboarding__tips">
          <span>
            <MousePointer2 size={14} /> Pick a tool
          </span>
          <span>
            <PenLine size={14} /> Draw anywhere
          </span>
          <span>
            <Check size={14} /> Autosaves as you go
          </span>
        </div>
      </div>
    </div>
  );
}
