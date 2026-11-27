// The one link from the lab to exam making (step 12, agreed with the user): "Save to library" puts a picture in the exam
// editor's library ("My images"). Its list is written where the exam app keeps it — the same file in the desktop app's
// data (library/my-items.json), the same IndexedDB in a browser — with the same shape of item. Nothing of exam making is
// imported: what is needed is copied here. The exam editor, for its part, takes in what was added when its window comes
// back to the front.

const isDesktop = () => typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
const FILE = "library/my-items.json";
const DB = "examBuilder";
const STORE = "files";

/** an item of the exam editor's library: a picture (its PNG as a data URL, and its width / height) */
export interface ExamImage {
  id: string;
  name: string;
  kind: "image";
  subjects: string[];
  cycles: string[];
  src: string;
  ratio: number;
}

// ---- Browser: the exam app's IndexedDB ----

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    // its current version (the exam app upgrades it as it needs); a new one gets the store it reads
    const req = indexedDB.open(DB);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet(): Promise<unknown> {
  const db = await openDb();
  try {
    if (!db.objectStoreNames.contains(STORE)) return null;
    return await new Promise((resolve, reject) => {
      const r = db.transaction(STORE, "readonly").objectStore(STORE).get(FILE);
      r.onsuccess = () => resolve(r.result ?? null);
      r.onerror = () => reject(r.error);
    });
  } finally {
    db.close();
  }
}

async function idbPut(value: unknown): Promise<void> {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(value, FILE);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error ?? new Error("Storage full"));
    });
  } finally {
    db.close();
  }
}

// ---- Desktop: the exam app's file (written beside itself then put in place, the one before kept as .bak) ----

async function fileGet(): Promise<unknown> {
  const { readFile, exists, BaseDirectory } = await import("@tauri-apps/plugin-fs");
  const baseDir = BaseDirectory.AppData;
  for (const p of [FILE, `${FILE}.bak`]) {
    try {
      if (!(await exists(p, { baseDir }))) continue;
      return JSON.parse(new TextDecoder().decode(await readFile(p, { baseDir })));
    } catch {
      // (the copy before it)
    }
  }
  return null;
}

async function filePut(value: unknown): Promise<void> {
  const { writeFile, rename, exists, mkdir, BaseDirectory } = await import("@tauri-apps/plugin-fs");
  const baseDir = BaseDirectory.AppData;
  const both = { oldPathBaseDir: baseDir, newPathBaseDir: baseDir };
  await mkdir("library", { baseDir, recursive: true });
  await writeFile(`${FILE}.tmp`, new TextEncoder().encode(JSON.stringify(value)), { baseDir });
  if (await exists(FILE, { baseDir })) await rename(FILE, `${FILE}.bak`, both);
  await rename(`${FILE}.tmp`, FILE, both);
}

/** Puts the picture in the exam editor's library; one with the same id (the same lab and channel) is replaced. */
export async function saveToExamLibrary(item: ExamImage): Promise<"added" | "updated" | "failed"> {
  try {
    const raw = isDesktop() ? await fileGet() : await idbGet();
    const list = Array.isArray(raw) ? (raw as { id?: unknown }[]) : [];
    const had = list.some((a) => a?.id === item.id);
    const next = had ? list.map((a) => (a?.id === item.id ? item : a)) : [item, ...list];
    if (isDesktop()) await filePut(next);
    else await idbPut(next);
    return had ? "updated" : "added";
  } catch {
    return "failed";
  }
}
