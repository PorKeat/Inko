import { NextResponse } from "next/server";
import { ensureRoom, registerSubscriber, removeSubscriber } from "@/lib/collab-server";
import { isValidRoomId } from "@/lib/collab-shared";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function cleanClientId(raw: string | null) {
  const cleaned = (raw ?? "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
  return cleaned || `guest-${Math.random().toString(36).slice(2, 10)}`;
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ roomId: string }> },
) {
  const { roomId: rawRoomId } = await params;
  const roomId = rawRoomId.toLowerCase();
  if (!isValidRoomId(roomId)) {
    return NextResponse.json({ error: "Invalid room id" }, { status: 400 });
  }

  const url = new URL(request.url);
  const clientId = cleanClientId(url.searchParams.get("clientId"));
  const name = url.searchParams.get("name");
  const colorIndex = url.searchParams.get("color");
  const title = url.searchParams.get("title");

  let room;
  try {
    room = await ensureRoom(roomId, { title });
  } catch {
    return NextResponse.json({ error: "Could not open room" }, { status: 400 });
  }

  const encoder = new TextEncoder();
  let closed = false;
  let subscription: { subId: string } | null = null;
  let ping: ReturnType<typeof setInterval> | null = null;
  let cleanup = () => {};

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const closeOnce = () => {
        if (closed) return;
        closed = true;
        if (ping) clearInterval(ping);
        request.signal.removeEventListener("abort", onAbort);
        if (subscription) removeSubscriber(room, subscription.subId);
        try {
          controller.close();
        } catch {
          // The client may already have gone away.
        }
      };
      const onAbort = () => closeOnce();
      cleanup = closeOnce;

      const send = (event: string, data: unknown) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        } catch {
          closeOnce();
        }
      };

      try {
        const registered = registerSubscriber(
          room,
          { clientId, name, colorIndex, title },
          send,
        );
        subscription = { subId: registered.subId };
        send("init", registered.snapshot);
      } catch {
        closeOnce();
        return;
      }

      ping = setInterval(() => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(": ping\n\n"));
        } catch {
          closeOnce();
        }
      }, 15000);
      (ping as unknown as { unref?: () => void }).unref?.();

      request.signal.addEventListener("abort", onAbort);
      if (request.signal.aborted) closeOnce();
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
