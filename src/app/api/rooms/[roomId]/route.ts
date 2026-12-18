import { NextResponse } from "next/server";
import {
  ensureRoom,
  mergeElements,
  roomSnapshot,
  updatePresence,
} from "@/lib/collab-server";
import { isValidRoomId } from "@/lib/collab-shared";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ roomId: string }> },
) {
  const { roomId: rawRoomId } = await params;
  const roomId = rawRoomId.toLowerCase();
  if (!isValidRoomId(roomId)) {
    return NextResponse.json({ error: "Invalid room id" }, { status: 400 });
  }
  const room = await ensureRoom(roomId);
  return NextResponse.json({ room: roomSnapshot(room) });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ roomId: string }> },
) {
  const { roomId: rawRoomId } = await params;
  const roomId = rawRoomId.toLowerCase();
  if (!isValidRoomId(roomId)) {
    return NextResponse.json({ error: "Invalid room id" }, { status: 400 });
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const room = await ensureRoom(roomId, { title: body.title });

    if (body.type === "presence") {
      const ok = updatePresence(room, {
        clientId: body.clientId,
        pointer: body.pointer,
        button: body.button,
        selectedElementIds: body.selectedElementIds,
        name: body.name,
        colorIndex: body.colorIndex,
      });
      return NextResponse.json({ ok });
    }

    if (body.type === "elements") {
      const result = mergeElements(room, {
        clientId: body.clientId,
        elements: body.elements,
        files: body.files,
        title: body.title,
      });
      return NextResponse.json({ ok: true, ...result });
    }

    return NextResponse.json({ error: "Unknown collaboration message" }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Collaboration request failed" },
      { status: 400 },
    );
  }
}
