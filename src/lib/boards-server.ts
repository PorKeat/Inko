import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";

const DATA_DIR = path.join(process.cwd(), ".data", "boards");

export type StoredBoard = {
  id: string;
  title: string;
  elements: unknown[];
  appState: Record<string, unknown>;
  files: Record<string, unknown>;
  savedAt: number;
  updatedAt: number;
  elementCount: number;
};

export type BoardSummary = {
  id: string;
  title: string;
  updatedAt: number;
  elementCount: number;
};

function boardPath(id: string) {
  return path.join(DATA_DIR, `${id}.json`);
}

function isSafeId(id: string) {
  return /^[a-z0-9-]{6,64}$/i.test(id);
}

export async function listBoards(): Promise<BoardSummary[]> {
  try {
    const entries = await fs.readdir(DATA_DIR);
    const boards = await Promise.all(
      entries
        .filter((name) => name.endsWith(".json"))
        .map(async (name) => {
          try {
            const raw = await fs.readFile(path.join(DATA_DIR, name), "utf8");
            const board = JSON.parse(raw) as StoredBoard;
            return {
              id: board.id,
              title: board.title || "Untitled board",
              updatedAt: board.updatedAt ?? board.savedAt ?? 0,
              elementCount: board.elementCount ?? board.elements?.length ?? 0,
            };
          } catch {
            return null;
          }
        }),
    );
    return boards
      .filter((board): board is BoardSummary => board !== null)
      .sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

export async function getBoard(id: string): Promise<StoredBoard | null> {
  if (!isSafeId(id)) return null;
  try {
    const raw = await fs.readFile(boardPath(id), "utf8");
    return JSON.parse(raw) as StoredBoard;
  } catch {
    return null;
  }
}

export async function saveBoard(input: {
  title?: unknown;
  elements?: unknown;
  appState?: unknown;
  files?: unknown;
}): Promise<StoredBoard> {
  if (!Array.isArray(input.elements)) {
    throw new Error("A board needs an elements array");
  }
  if (input.elements.length > 20000) {
    throw new Error("Board is too large for the demo cloud");
  }

  const now = Date.now();
  const id = randomUUID().slice(0, 8);
  const rawTitle = typeof input.title === "string" ? input.title.trim() : "";
  const title = (rawTitle || "Untitled board").slice(0, 100);

  const board: StoredBoard = {
    id,
    title,
    elements: input.elements as unknown[],
    appState:
      input.appState && typeof input.appState === "object"
        ? (input.appState as Record<string, unknown>)
        : {},
    files:
      input.files && typeof input.files === "object"
        ? (input.files as Record<string, unknown>)
        : {},
    savedAt: now,
    updatedAt: now,
    elementCount: input.elements.length,
  };

  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(boardPath(id), JSON.stringify(board), "utf8");
  return board;
}
