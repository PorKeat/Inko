"use client";

import { Check, Link2, Loader2, LogOut, Users, Wifi, WifiOff, X } from "lucide-react";
import { colorFromIndex, type CollabClientPresence } from "@/lib/collab-shared";
import type { CollabStatus } from "../lib/types";

type SharePanelProps = {
  status: CollabStatus;
  room: string | null;
  peers: CollabClientPresence[];
  name: string;
  colorIndex: number;
  joinCode: string;
  linkCopied: boolean;
  onJoinCodeChange: (value: string) => void;
  onSubmitJoinCode: () => void;
  onStartSession: () => void;
  onCopyLink: () => void;
  onLeave: () => void;
  onNameChange: (value: string) => void;
  onClose: () => void;
};

/** Share & live-collaboration popover (invite link, room code, participants). */
export default function SharePanel({
  status,
  room,
  peers,
  name,
  colorIndex,
  joinCode,
  linkCopied,
  onJoinCodeChange,
  onSubmitJoinCode,
  onStartSession,
  onCopyLink,
  onLeave,
  onNameChange,
  onClose,
}: SharePanelProps) {
  const shareLink =
    room && typeof window !== "undefined"
      ? `${window.location.origin}/app?room=${room}`
      : "";
  const ownColor = colorFromIndex(colorIndex);
  const ownName = name.trim() || "Guest";

  return (
    <>
      <div
        className="share-popover-backdrop"
        aria-hidden="true"
        onClick={onClose}
      />
            <section className="share-popover" role="dialog" aria-label="Share and collaborate">
              <div className="share-head">
                <div>
                  <span className="share-kicker">
                    <Users size={13} /> Live collaboration
                  </span>
                  <h2>
                    {room
                      ? status === "connected"
                        ? "You're live"
                        : status === "error"
                          ? "Connection lost"
                          : "Connecting…"
                      : "Work on this board together"}
                  </h2>
                </div>
                <button
                  type="button"
                  className="share-close"
                  onClick={() => onClose()}
                  aria-label="Close share panel"
                >
                  <X size={17} />
                </button>
              </div>

              {!room ? (
                <>
                  <p className="share-copy">
                    Start a live room and share the link. Everyone in the room sees edits and
                    cursors in real time — no account needed.
                  </p>
                  <label className="share-field">
                    <span>Your display name</span>
                    <input
                      value={name}
                      onChange={(event) => onNameChange(event.target.value)}
                      maxLength={28}
                      placeholder="Guest"
                      aria-label="Display name"
                      spellCheck={false}
                    />
                  </label>
                  <button
                    type="button"
                    className="share-primary"
                    onClick={() => onStartSession()}
                  >
                    <Wifi size={16} /> Start live session
                  </button>
                  <div className="share-divider">
                    <span>or join with a room code</span>
                  </div>
                  <div className="share-join">
                    <input
                      value={joinCode}
                      onChange={(event) => onJoinCodeChange(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          onSubmitJoinCode();
                        }
                      }}
                      placeholder="inko-xxxxxxxx"
                      aria-label="Room code"
                      spellCheck={false}
                    />
                    <button type="button" onClick={onSubmitJoinCode}>
                      Join
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className={`share-status is-${status}`} role="status" aria-live="polite">
                    {status === "connected" ? (
                      <Wifi size={15} />
                    ) : status === "error" ? (
                      <WifiOff size={15} />
                    ) : (
                      <Loader2 size={15} className="spin" />
                    )}
                    <div>
                      <strong>
                        {status === "connected"
                          ? "Live now"
                          : status === "connecting"
                            ? "Connecting to room…"
                            : status === "reconnecting"
                              ? "Reconnecting…"
                              : status === "error"
                                ? "Connection lost"
                                : "Not connected"}
                      </strong>
                      <small>
                        {status === "connected"
                          ? `${peers.length + 1} ${peers.length === 0 ? "person" : "people"} in room`
                          : `Room ${room}`}
                      </small>
                    </div>
                  </div>
                  <label className="share-field">
                    <span>Invite link</span>
                    <div className="share-link-row">
                      <input
                        readOnly
                        value={shareLink}
                        aria-label="Invite link"
                        onFocus={(event) => event.currentTarget.select()}
                      />
                      <button
                        type="button"
                        onClick={() => void onCopyLink()}
                        aria-label="Copy invite link"
                      >
                        {linkCopied ? <Check size={15} /> : <Link2 size={15} />}
                        {linkCopied ? "Copied" : "Copy link"}
                      </button>
                    </div>
                  </label>
                  <label className="share-field">
                    <span>Shown to collaborators</span>
                    <input
                      value={name}
                      onChange={(event) => onNameChange(event.target.value)}
                      maxLength={28}
                      placeholder="Guest"
                      aria-label="Display name"
                      spellCheck={false}
                    />
                  </label>
                  <div className="share-people">
                    <div className="share-people__row">
                      <span
                        className="share-avatar"
                        style={{
                          background: ownColor.background,
                          borderColor: ownColor.stroke,
                          color: ownColor.stroke,
                        }}
                      >
                        {ownName.slice(0, 1).toUpperCase()}
                      </span>
                      <div>
                        <strong>
                          {ownName} <em>you</em>
                        </strong>
                        <small>Editing now</small>
                      </div>
                    </div>
                    {peers.map((peer) => (
                      <div className="share-people__row" key={peer.id}>
                        <span
                          className="share-avatar"
                          style={{
                            background: peer.color.background,
                            borderColor: peer.color.stroke,
                            color: peer.color.stroke,
                          }}
                        >
                          {(peer.name || "G").slice(0, 1).toUpperCase()}
                        </span>
                        <div>
                          <strong>{peer.name}</strong>
                          <small>{peer.pointer ? "Moving around" : "Viewing"}</small>
                        </div>
                      </div>
                    ))}
                    {peers.length === 0 ? (
                      <p className="share-empty">
                        Share the invite link to bring someone into this room.
                      </p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    className="share-leave"
                    onClick={() => onLeave()}
                  >
                    <LogOut size={15} /> Leave live session
                  </button>
                </>
              )}
            </section>
    </>
  );
}
