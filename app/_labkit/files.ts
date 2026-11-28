// Where a lab keeps its own data (the bench being worked on, its saved benches, versions), as named JSON files. Shared by the labs
// (each gets its own folder and database, so they never read or overwrite each other's) and kept apart from exam making
// (app/_lib/appStore.ts does the same for the exam editor; nothing is imported from it):
// - desktop app: real files in %APPDATA%\com.examor.app\<folder>\ (written beside themselves, then put in place, the copy before
//   kept as ".bak": a crash or a power cut while writing never leaves a broken file);
// - plain browser (development): the lab's own IndexedDB database.

export const isDesktop = () => typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

const KV = "files";

// ---- Desktop: files ----

const fs = () => import("@tauri-apps/plugin-fs");
const made = new Set<string>();

async function ensureDir(path: string) {
  const dir = path.slice(0, path.lastIndexOf("/"));
  if (!dir || made.has(dir)) return;
  const { mkdir, BaseDirectory } = await fs();
  await mkdir(dir, { baseDir: BaseDirectory.AppData, recursive: true });
  made.add(dir);
}

/** A JSON file of the app's data, or its ".bak" copy when it is broken; null when there is neither. */
export async function readFileJson<T>(path: string): Promise<T | null> {
  const { readFile, exists, BaseDirectory } = await fs();
  const baseDir = BaseDirectory.AppData;
  for (const p of [path, `${path}.bak`]) {
    try {
      if (!(await exists(p, { baseDir }))) continue;
      return JSON.parse(new TextDecoder().decode(await readFile(p, { baseDir }))) as T;
    } catch {
      // (a broken file: the copy before it)
    }
  }
  return null;
}

/** Writes a JSON file of the app's data beside itself, then puts it in place; `backup` keeps the one before as ".bak". */
export async function writeFileJson(path: string, value: unknown, backup: boolean) {
  const { writeFile, rename, exists, BaseDirectory } = await fs();
  const baseDir = BaseDirectory.AppData;
  const both = { oldPathBaseDir: baseDir, newPathBaseDir: baseDir };
  await ensureDir(path);
  await writeFile(`${path}.tmp`, new TextEncoder().encode(JSON.stringify(value)), { baseDir });
  if (backup && (await exists(path, { baseDir }))) await rename(path, `${path}.bak`, both);
  await rename(`${path}.tmp`, path, both);
}

async function removeFile(path: string) {
  const { remove, exists, BaseDirectory } = await fs();
  const baseDir = BaseDirectory.AppData;
  for (const p of [path, `${path}.bak`]) if (await exists(p, { baseDir })) await remove(p, { baseDir });
}

// ---- One lab's files ----

/** The files of one lab: everything under `folder` of the app's data (desktop), or in the database `dbName` (browser). */
export function labStore(folder: string, dbName: string) {
  function openDb(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(dbName, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(KV)) req.result.createObjectStore(KV);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function idb<T>(mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
    const db = await openDb();
    try {
      return await new Promise<T | undefined>((resolve, reject) => {
        const tx = db.transaction(KV, mode);
        const req = work(tx.objectStore(KV));
        tx.oncomplete = () => resolve(req ? req.result : undefined);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error ?? new Error("Storage full"));
      });
    } finally {
      db.close();
    }
  }

  /** "autosave/bench.json" → "<folder>/autosave/bench.json" (no way out of the lab's folder) */
  function pathOf(name: string): string {
    const clean = name
      .replace(/\\/g, "/")
      .split("/")
      .filter((p) => p && p !== "." && p !== "..")
      .join("/");
    if (!clean) throw new Error("A file needs a name");
    return `${folder}/${clean}`;
  }

  /** The file's content, or null when there is none (or it can't be read). */
  async function readJson<T>(name: string): Promise<T | null> {
    try {
      const path = pathOf(name);
      if (isDesktop()) return await readFileJson<T>(path);
      return ((await idb<T>("readonly", (s) => s.get(path) as IDBRequest<T>)) ?? null) as T | null;
    } catch {
      return null;
    }
  }

  /** Writes it, or throws (disk full, no right to write…). `backup`: keep the copy before as ".bak" (desktop). */
  async function writeJson(name: string, value: unknown, { backup = true } = {}): Promise<void> {
    const path = pathOf(name);
    if (isDesktop()) return writeFileJson(path, value, backup);
    await idb("readwrite", (s) => s.put(value, path));
  }

  async function removeJson(name: string): Promise<void> {
    const path = pathOf(name);
    if (isDesktop()) return removeFile(path);
    await idb("readwrite", (s) => s.delete(path));
  }

  return { pathOf, readJson, writeJson, removeJson };
}
