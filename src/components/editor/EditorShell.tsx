"use client";

import dynamic from "next/dynamic";
import BootScreen from "./BootScreen";

// Excalidraw touches window/canvas on import, so the editor only loads in the browser.
const InkoEditor = dynamic(() => import("./InkoEditor"), {
  ssr: false,
  loading: () => <BootScreen />,
});

export default function EditorShell({ autoSample = false }: { autoSample?: boolean }) {
  return <InkoEditor autoSample={autoSample} />;
}
