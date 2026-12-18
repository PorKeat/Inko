import type { Metadata } from "next";
import EditorShell from "@/components/editor/EditorShell";

export const metadata: Metadata = {
  title: "Canvas",
  description: "The Inko whiteboard — simple tools, autosave, and a calmer canvas.",
};

export default async function CanvasPage({
  searchParams,
}: {
  searchParams: Promise<{ sample?: string }>;
}) {
  const params = await searchParams;
  return <EditorShell autoSample={params?.sample === "1"} />;
}
