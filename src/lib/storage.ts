const DB_NAME = "inko-canvas";
const DB_VERSION = 1;
const STORE_NAME = "boards";
const CURRENT_KEY = "current";
const FALLBACK_KEY = "inko.current-board.v1";

export type PersistedBoard = {
  schema: 1;
  title?: string;
  elements: unknown[];
  appState: Record<string, unknown>;
  files: Record<string, unknown>;
  savedAt: number;
  source?: "local" | "cloud";
};

/** AppState fields that are meaningful to restore, minus transient editor UI. */
const APP_STATE_KEYS = [
  "theme",
  "viewBackgroundColor",
  "gridSize",
  "gridStep",
  "gridModeEnabled",
  "zenModeEnabled",
  "objectsSnapModeEnabled",
  "currentItemType",
  "currentItemStrokeColor",
  "currentItemBackgroundColor",
  "currentItemFillStyle",
  "currentItemStrokeWidth",
  "currentItemStrokeStyle",
  "currentItemRoughness",
  "currentItemOpacity",
  "currentItemFontFamily",
  "currentItemFontSize",
  "currentItemTextAlign",
  "currentItemStartArrowhead",
  "currentItemEndArrowhead",
  "currentItemRoundness",
  "scrollX",
  "scrollY",
  "zoom",
  "name",
] as const;

export type SaveStatus = "idle" | "saving" | "saved" | "error";

export function pickPersistableAppState(appState: Record<string, unknown>) {
  const picked: Record<string, unknown> = {};
  for (const key of APP_STATE_KEYS) {
    if (appState[key] !== undefined) picked[key] = appState[key];
  }
  return picked;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is not available"));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open local database"));
  });
}

let dbPromise: Promise<IDBDatabase> | null = null;
function getDb() {
  if (!dbPromise) dbPromise = openDatabase();
  return dbPromise;
}

export async function loadBoard(): Promise<PersistedBoard | null> {
  try {
    const db = await getDb();
    const board = await new Promise<PersistedBoard | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(CURRENT_KEY);
      req.onsuccess = () => resolve((req.result as PersistedBoard | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
    if (board && board.schema === 1 && Array.isArray(board.elements)) return board;
  } catch {
    // Fall through to localStorage.
  }

  try {
    const raw = localStorage.getItem(FALLBACK_KEY);
    if (!raw) return null;
    const board = JSON.parse(raw) as PersistedBoard;
    if (board && board.schema === 1 && Array.isArray(board.elements)) return board;
  } catch {
    // A corrupt autosave should never block opening the editor.
  }
  return null;
}

export async function saveBoard(board: PersistedBoard): Promise<void> {
  try {
    const db = await getDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(board, CURRENT_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
    return;
  } catch {
    // Fall through to localStorage for browsers where IndexedDB is blocked.
  }

  try {
    localStorage.setItem(FALLBACK_KEY, JSON.stringify(board));
  } catch (error) {
    throw new Error("Local storage is full or unavailable", { cause: error });
  }
}

export async function clearBoard(): Promise<void> {
  try {
    const db = await getDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(CURRENT_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore and still attempt the fallback cleanup.
  }
  try {
    localStorage.removeItem(FALLBACK_KEY);
  } catch {
    // Nothing else to clear.
  }
}
