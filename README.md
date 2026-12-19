# Inko

**Ideas, drawn in ink.** A calmer, easier whiteboard with its own personality — built on Next.js, React Bits, GSAP, and the open-source Excalidraw canvas engine.

Inko now has two surfaces:

- `/` — a modern landing page (React Bits **Aurora** hero, **SplitText** headline, **SpotlightCard** features, **GlareHover** CTAs, GSAP scroll motion) with an interactive **"From blank page to clear idea"** showcase: selectable/auto-advancing steps, a live preview stage, and GSAP-choreographed mini scenes.
- `/app` — the whiteboard itself, with **none of Excalidraw's default chrome**. Inko uses a compact top toolbar (Lock, Pan, Select, Rectangle, Diamond, Ellipse, Arrow, Line, Draw, Text, Image, Erase), a top-left button that opens the Properties sidebar, a top-right Share / Export / board-menu cluster, a bottom-left zoom + history pill, and an onboarding card on fresh boards.

## Highlights

- **Toolbar + Properties sidebar**
  - Top-center floating toolbar with 12 tools: Lock selection, Pan, Select, Rectangle, Diamond, Ellipse, Arrow, Line, Draw, Text, Image, Erase. On mobile the same 12 buttons fit edge to edge at the bottom without scrolling.
  - Top-left button toggles the Properties sidebar. It adapts to what you select, showing a type badge and only relevant controls: shapes get Stroke, Background, Fill style (hachure, cross-hatch, solid), Stroke width, Stroke style (solid, dashed, dotted), Sloppiness (Architect, Artist, Cartoonist) and Edges (sharp, round); arrows get stroke controls plus Arrow type (sharp, round, elbow) and Arrowheads (start/end: none, arrow, triangle, bar, dot); lines and free-draw get stroke controls; text gets text color, Font family (hand-drawn, normal, code) and Font size (S / M / L / XL). Mixed selections show only shared controls, containers with bound labels also expose text controls, and with nothing selected the sidebar shows defaults for new shapes.
  - Flexible arrow/line point editing: selecting a single arrow or line opens the multi-point editor automatically. Drag any vertex to reshape it, drag any segment midpoint to add a new point, or drag the body to move the whole shape. Arrowheads can be placed on both ends independently, and arrow types (sharp / round / elbow) keep point editing ready.
  - With nothing selected the same controls set defaults for the next shape you draw.
  - Font changes re-measure standalone and bound text so it wraps and centers cleanly.
  - Top-right board menu (hamburger) keeps board title, save state, Export board, New canvas, Open file, Save a copy, cloud snapshots, theme, paper, and About. The corner cluster keeps zoom / fit / undo / redo.
- **Live collaboration (real-time)**
  - Click **Share** → **Start live session** to open a live room. Copy the invite link or share the room code; anyone who opens `/app?room=<id>` (or enters the code in Share) joins automatically.
  - Edits sync both ways in real time using Excalidraw's `reconcileElements` merge rules with tombstone-safe version merging. Presence includes named, coloured remote cursors, selection outlines, and a participant list.
  - The Share button switches to a green **Live** state with the room count. **Leave live session** disconnects cleanly, clears remote cursors, and restores the local board.
  - Transport: Server-Sent Events (`/api/rooms/[roomId]/stream`) plus JSON POST sync/presence (`/api/rooms/[roomId]`). The demo hub lives in memory (`src/lib/collab-server.ts`) with best-effort room snapshots in `.data/rooms/` so it works out of the box behind `next dev` / `next start` in a single Node process.
- **Right-click context menu**
  - Custom Inko menu replaces the engine's menu: Cut, Copy, Paste, Wrap selection in frame, Copy as PNG / SVG / text, Copy & Paste styles, Group / Ungroup, Arrange flyout (front / forward / backward / back as a separate side panel that flips left near the viewport edge), Duplicate, Lock / Unlock, and Delete.
  - Right-click with nothing selected opens a compact canvas menu: Paste, Select all, Fit board to screen, Export board.
  - Menus stay inside the viewport, work in light and dark themes, and leave native text menus intact inside inputs and the canvas text editor.
- **Local-first autosave**
  - IndexedDB with localStorage fallback, debounced saves, restore on reload, title persistence.
- **Better export sheet**
  - PNG (2×), SVG, or a portable `.excalidraw` board file — downloaded from Inko's own modal with progress and toasts.
  - `⌘/Ctrl+S` saves a board file; `⌘/Ctrl+Shift+E` opens export; `⌘/Ctrl+O` opens a board; `?` opens About.
- **Next.js backend included**
  - `/api/boards` (`GET` list, `POST` snapshot) and `/api/boards/[id]` (`GET`).
  - Board menu → **Save to cloud** / **Cloud boards** → open snapshots from the server.
  - `/api/rooms/[roomId]` (`GET` snapshot, `POST` elements/presence) and `/api/rooms/[roomId]/stream` (SSE live room stream).
  - Demo storage: JSON files in `.data/boards/` and `.data/rooms/` (gitignored). Swap `src/lib/boards-server.ts` / `src/lib/collab-server.ts` for a database and a shared pub/sub transport before exposing multi-instance production collaboration.
- **PWA + offline shell**
  - Hand-written `public/sw.js` precaches `/`, `/app`, hashed Next chunks, icons, and runtime fonts.
  - Manifest, generated icons, and offline reload verified by tests.
- **Dark mode + paper colours**
  - Light/dark theme and six canvas paper tints, persisted with the board.

## Tech stack

| Layer | Choice |
| --- | --- |
| App framework | Next.js 16 (App Router, Turbopack) + React 19 + TypeScript |
| Canvas engine | `@excalidraw/excalidraw` 0.18.1 (MIT) — engine only; Inko hides all default UI |
| Motion & UI | GSAP + `@gsap/react`, React Bits components (TS + plain CSS variants) |
| Styling | Hand-written CSS with custom properties, no Tailwind or UI kit |
| Type | Bricolage Grotesque Variable, Manrope Variable, self-hosted Excalifont |
| Icons | Lucide React |
| Local data | IndexedDB + localStorage fallback |
| Server data | Next.js Route Handlers writing JSON to `.data/boards/`; SSE room hub + `.data/rooms/` snapshots |
| Offline | Custom service worker (`public/sw.js`) |
| Testing | Playwright end-to-end suite (`scripts/e2e.mjs` runner + `scripts/e2e/*.mjs` flows) |
| Package manager | pnpm 11 (lockfile committed) |

## Run it

```bash
pnpm install          # deps; run `pnpm sync:fonts` if install scripts are disabled
pnpm dev              # http://127.0.0.1:3000
pnpm build            # production build
pnpm start            # serve production on http://127.0.0.1:3000
```

`pnpm-workspace.yaml` sets `minimumReleaseAge: 0` because pnpm 11 otherwise delays freshly published transitive packages found in the lockfile.

## Verify it

Run the e2e suite against a **production** server (the offline/service-worker test uses the production worker):

```bash
pnpm build
pnpm start            # terminal 1
pnpm test:e2e         # terminal 2
```

The suite covers:

- Landing page: Aurora, SplitText, SpotlightCard, GSAP sections, interactive three-step showcase (tabs swap GSAP preview scenes), CTA links, no external requests.
- Desktop editor: custom chrome hides Excalidraw UI; blank canvas; 12-tool toolbar; Properties sidebar swatches; draw; undo/redo; title rename; autosave + reload; PNG/SVG/JSON export; cloud save + reopen; dark theme/paper persistence; new-canvas guard; local file import; About sheet.
- Properties flow: contextual sidebar type badge and sections (arrow, shape, text), stroke/fill/fill-style/width/stroke-style/sloppiness/edges/arrow-type/font-family/font-size edits, elbow arrow points, text re-measurement, toolbar lock/unlock, Escape closes the sidebar.
- Linear editing flow: arrows and lines open in the flexible multi-point editor; repeated midpoint drags add points; vertex drag moves one point; body drag moves the whole shape; start/end arrowheads (including heads on both ends); sharp/round/elbow switches keep editing ready.
- Context menu: right-click selection, viewport clamping, cut/copy/paste (including bound labels), duplicate, delete, copy/paste styles, group/ungroup, Arrange submenu, lock/unlock, wrap in frame, copy as PNG/SVG/text to the system clipboard, and the empty-canvas menu.
- Collaboration: Share panel, copy invite link to clipboard, auto-join via `/app?room=…`, named presence + remote cursors, two-way scene sync, live sidebar styling propagation, join-by-code third participant, and leave cleanup.
- Export/import round-trip: text-heavy sample board PNG (valid header + dimensions), SVG (fonts + text), `.excalidraw` save a copy, onboarding import, `.inko` sidebar import, rejected invalid file, and re-export via `⌘/Ctrl+S`.
- Mobile (iPhone 13 viewport): landing overflow, onboarding clearances, 12-tool bottom toolbar fit, Properties sidebar bounds, sample board, board drawer bounds.
- Offline: service worker installs, reloads with no network, restores the board with local fonts.

Set `BASE_URL` to test another origin (default `http://127.0.0.1:3000`). Use `PLAYWRIGHT_CHROMIUM_EXECUTABLE` if Playwright's bundled browser lives elsewhere.

## Project map

```
src/
  app/
    layout.tsx             Metadata, fonts, global CSS, Excalidraw asset path, PWA registration
    page.tsx               Landing route
    globals.css            Shared brand tokens + Excalifont preload
    app/page.tsx           Canvas route (reads ?sample=1)
    api/boards/route.ts    GET list / POST snapshot
    api/boards/[id]/route.ts
    api/rooms/[roomId]/route.ts          GET snapshot / POST elements + presence + title
    api/rooms/[roomId]/stream/route.ts   SSE live stream (init, elements, presence, cursor, title)
  components/
    brand/InkoLogo.tsx     Inko mark, wordmark, lockup
    landing/
      LandingPage.tsx      Landing composition, GSAP scroll motion, features/quote/CTA/footer
      HeroSection.tsx      Hero copy, CTAs, proof points
      CanvasPreview.tsx    Mock hero canvas preview
      HowItWorks.tsx       Interactive three-step showcase (tabs, GSAP choreography)
      HowScenes.tsx        Animated mock scenes rendered in the preview stage
      how-steps.ts         Showcase step copy
      styles/              Landing + How It Works CSS split by section (imported in cascade order)
    editor/
      EditorShell.tsx      next/dynamic(ssr:false) boundary
      InkoEditor.tsx       Editor composition: state wiring + JSX
      BootScreen.tsx
      components/          Toolbar, TopActions, PropertiesSidebar, SharePanel, ContextMenu,
                           BoardDrawer, ExportModal, AboutModal, ConfirmNewModal,
                           OnboardingCard, CornerControls
      hooks/               useCollab (+ identity/stream hooks), useSceneChange, useEditorIO,
                           useBoardPersistence, useBoardSession, useContextMenu,
                           useGlobalShortcuts, useEditorAnimations, useToast
      lib/                 types, constants, element-actions, style-actions, context-actions,
                           property-sections, text-measure, collab-client, editor-utils
      styles/              Editor CSS split by section (imported in cascade order from InkoEditor.tsx)
    reactbits/             Aurora, SplitText, SpotlightCard, GlareHover (adapted from React Bits)
    PwaRegister.tsx        Registers /sw.js in production
  lib/
    storage.ts             IndexedDB/localStorage board persistence
    sample.ts              Editable sample flow board
    boards-server.ts       Demo server-side JSON board store
    collab-shared.ts       Shared collaboration types, palette, room-id helpers
    collab-server.ts       In-memory SSE room hub + element/presence merge + disk snapshots
public/
  sw.js                    Offline service worker
  manifest.webmanifest     PWA manifest (start_url: /app)
  inko-mark.svg, icons/    Brand mark + generated icons
  excalidraw-assets/fonts  Self-hosted canvas fonts
  third-party-notices.txt  Credits and licenses
  licenses/                Full React Bits license text
scripts/
  e2e.mjs                  Playwright E2E runner (supports E2E_ONLY=flow1,flow2)
  e2e/helpers.mjs          Shared browser assertions, console filters, waits
  e2e/*.mjs                Per-flow suites: landing, desktop, properties, linear-editing,
                           context-menu, export-import, collab, mobile, offline
  chromium.mjs             Chromium launcher helper
  sync-fonts.mjs           Copies Excalidraw fonts into public/
  make-icons.mjs           Renders icons from inko-mark.svg
```

## Custom editor notes

- Excalidraw's top bar, bottom bar, mobile side containers, welcome screen, library browser, and help launcher are hidden with CSS. Only the canvas, the in-canvas text editor, and native canvas interactions remain from upstream.
- Excalidraw still renders the scene and handles hit-testing, shapes, text editing, export utilities, image embedding, and history. Inko supplies all visible chrome, the Properties sidebar, and shortcuts around it.
- Undo/redo buttons dispatch the engine's keyboard undo/redo action to the focused canvas. Zoom uses `updateScene`; fit uses `scrollToContent`.
- Live collaboration keeps the Excalidraw engine in its normal single-user mode and layers SSE presence + element sync on top: local changes are diffed against server-known versions, POSTed, merged on the server, and reconciled on every client with `reconcileElements`. Remote cursors and selection outlines are rendered through Excalidraw's `appState.collaborators` map (`isCollaborating` + `onPointerUpdate`).
- Excalidraw CSS is imported in `InkoEditor.tsx` before the split editor style chunks in `src/components/editor/styles/`; the import order preserves the original cascade. Landing and showcase CSS chunks are similarly imported in order from `LandingPage.tsx` / `HowItWorks.tsx`. Brand colours for selection handles and stray dialogs are set through CSS variables scoped to the editor root.

## Branding & legal

- The Inko mark (`src/components/brand/InkoLogo.tsx`, `public/inko-mark.svg`) is a vector re-creation of the supplied blue ribbon + fountain-pen-nib logo. Swap in your original vector source if you have it.
- Excalidraw is MIT-licensed; its copyright and permission notice are in `public/third-party-notices.txt` and linked from the in-app About sheet.
- React Bits components are used under the MIT + Commons Clause license; the full text is in `public/licenses/reactbits-license.txt`.
- Inko is an independent product and is not affiliated with Excalidraw, React Bits, GSAP, or Vercel.
- Run a trademark search for "Inko" in your target markets and software class before launch.

## Not in this build yet

- Accounts, permissions, and multi-tenant storage. The demo cloud + collaboration APIs are unauthenticated and anyone with a room code can edit the room; do not expose them as a public multi-user service as-is.
- Multi-instance collaboration fan-out. The live room hub runs in one Node process; for serverless/multi-replica deployments swap `src/lib/collab-server.ts` for Redis Pub/Sub or a hosted realtime service.
- Comments, follow-user mode, and per-room access control.
- A production database/object store, rate limiting, and file upload validation beyond basic size checks.
- `pnpm audit` currently reports transitive advisories inside Excalidraw's Mermaid/KaTeX dependencies; review and override those before exposing untrusted import flows at scale.
