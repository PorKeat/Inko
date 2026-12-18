import { NextResponse } from "next/server";
import { listBoards, saveBoard } from "@/lib/boards-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const boards = await listBoards();
  return NextResponse.json({ boards });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const board = await saveBoard({
      title: body.title,
      elements: body.elements,
      appState: body.appState,
      files: body.files,
    });
    return NextResponse.json(
      {
        board: {
          id: board.id,
          title: board.title,
          updatedAt: board.updatedAt,
          elementCount: board.elementCount,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not save board" },
      { status: 400 },
    );
  }
}
