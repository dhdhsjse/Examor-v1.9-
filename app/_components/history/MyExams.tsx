"use client";

import { Copy, FileText, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { copyExam, deleteExam, listExams, renameExam, type ExamInfo } from "@/app/_lib/myExams";
import { useUi } from "@/app/_lib/uiLang";

interface Props {
  currentId: string | undefined;
  flush: () => Promise<boolean>; // writes what is not written yet: the list then shows the exam as it is now
  onOpen: (id: string) => void;
  onRenameCurrent: (title: string) => void;
  onNew: () => void;
  onClose: () => void;
}

const DEFAULT_TITLE = "Untitled exam";
// (capitals and accents don't count in a search, nor the short vowels of Arabic)
const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

// Every exam kept on this computer, the one changed last first. A click opens it.
export default function MyExams({ currentId, flush, onOpen, onRenameCurrent, onNew, onClose }: Props) {
  const { t, lang } = useUi();
  const [exams, setExams] = useState<ExamInfo[] | null>(null);
  const [query, setQuery] = useState("");
  const [renaming, setRenaming] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const cancelled = useRef(false); // (Esc while renaming: the field going away must not keep what was typed)

  const reload = useCallback(
    () =>
      listExams()
        .then(setExams)
        .catch((e) => setError(String(e))),
    [],
  );
  useEffect(() => {
    void flush().finally(reload);
  }, [flush, reload]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (renaming) {
        cancelled.current = true;
        setRenaming(null);
      } else if (deleting) setDeleting(null);
      else onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [renaming, deleting, onClose]);

  const shown = useMemo(() => {
    const q = fold(query.trim());
    return (exams ?? []).filter((e) => !q || fold(`${e.title} ${e.preview}`).includes(q));
  }, [exams, query]);

  const locale = lang === "ar" ? "ar-MA" : lang === "fr" ? "fr-FR" : "en-GB";
  const when = (time: number) => new Date(time).toLocaleString(locale, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const titleOf = (e: ExamInfo) => (!e.title.trim() || e.title === DEFAULT_TITLE ? t(DEFAULT_TITLE) : e.title);

  const startRenaming = (e: ExamInfo) => {
    cancelled.current = false;
    setDeleting(null);
    setRenaming(e.id);
  };

  const rename = async (e: ExamInfo, typed: string) => {
    if (cancelled.current) return;
    setRenaming(null);
    const title = typed.trim();
    if (!title || title === titleOf(e)) return;
    setExams((list) => list && list.map((x) => (x.id === e.id ? { ...x, title } : x)));
    try {
      if (e.id === currentId) onRenameCurrent(title);
      else await renameExam(e.id, title);
    } catch (err) {
      setError(String(err));
      void reload();
    }
  };

  const duplicate = async (e: ExamInfo) => {
    try {
      await copyExam(e.id, t("{title} (copy)", { title: titleOf(e) }));
      await reload();
    } catch (err) {
      setError(String(err));
    }
  };

  const remove = async (e: ExamInfo) => {
    setDeleting(null);
    try {
      await deleteExam(e.id, t("Before deleting “{title}”", { title: titleOf(e) }));
      await reload();
    } catch (err) {
      setError(String(err));
    }
  };

  const iconButton = "grid size-7 place-items-center rounded-md text-muted hover:bg-line/60";

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-6 backdrop-blur-sm" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={t("My exams")} data-testid="my-exams" className="flex h-[min(640px,100%)] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-line px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-ink">{t("My exams")}</h2>
            <p className="text-xs text-muted">{t("Every exam you work on is kept here, on this computer. Click one to open it.")}</p>
          </div>
          <button onClick={onClose} className="grid size-8 place-items-center rounded-md text-muted hover:bg-subtle hover:text-ink" title={t("Close (Esc)")}>
            ✕
          </button>
        </div>

        <div className="flex gap-2 border-b border-line p-3">
          <div className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-md border border-line bg-subtle px-2 focus-within:border-indigo-300 focus-within:bg-white">
            <Search className="size-3.5 shrink-0 text-faint" aria-hidden />
            <input
              autoFocus
              value={query}
              dir="auto"
              data-testid="my-exams-search"
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("Search your exams…")}
              aria-label={t("Search your exams…")}
              className="h-full min-w-0 flex-1 bg-transparent text-xs text-ink outline-none"
            />
          </div>
          <button onClick={onNew} data-testid="my-exams-new" className="flex h-8 shrink-0 items-center gap-1.5 rounded-md bg-accent px-3 text-xs font-semibold text-white hover:bg-accent-strong">
            <Plus className="size-3.5" aria-hidden />
            {t("New exam…")}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2">
          {error && <p className="p-3 text-xs text-red-700">{error}</p>}
          {!exams && !error && <p className="p-3 text-xs text-muted">{t("Loading…")}</p>}
          {exams?.length === 0 && (
          <div className="ui-panel-in flex flex-col items-center gap-3 p-8 text-center">
            <span className="relative grid size-12 place-items-center">
              <span aria-hidden className="ui-empty-glow absolute inset-0 rounded-full bg-accent-soft" />
              <span className="ui-empty-art relative grid size-10 place-items-center rounded-[12px] bg-surface text-accent-strong shadow-[var(--ui-card)]"><FileText size={18} strokeWidth={1.6} aria-hidden /></span>
            </span>
            <p className="max-w-64 text-xs leading-relaxed text-faint">{t("No exams yet. An exam appears here as soon as you change it.")}</p>
          </div>
          )}
          {!!exams?.length && !shown.length && <p className="p-8 text-center text-xs text-faint">{t("No exam matches your search.")}</p>}
          <ul className="ui-items">
            {shown.map((e) => {
              const current = e.id === currentId;
              return (
                <li key={e.id} data-testid="my-exam" data-exam={e.id} className="group flex items-center gap-1 rounded-[10px] pe-2 transition-colors hover:bg-subtle">
                  {renaming === e.id ? (
                    <div className="min-w-0 flex-1 px-3 py-2.5">
                      <input
                        autoFocus
                        defaultValue={titleOf(e)}
                        dir="auto"
                        data-testid="my-exam-rename-field"
                        aria-label={t("Exam name")}
                        onFocus={(ev) => ev.target.select()}
                        onBlur={(ev) => void rename(e, ev.target.value)}
                        onKeyDown={(ev) => ev.key === "Enter" && ev.currentTarget.blur()}
                        className="h-8 w-full rounded-md border border-indigo-300 bg-white px-2 text-sm font-semibold text-ink outline-none"
                      />
                    </div>
                  ) : (
                    <button onClick={() => onOpen(e.id)} data-testid="my-exam-open" className="min-w-0 flex-1 px-3 py-2.5 text-start">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-sm font-semibold text-ink" dir="auto">
                          {titleOf(e)}
                        </span>
                        {current && <span className="shrink-0 rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-semibold text-accent">{t("Open now")}</span>}
                      </span>
                      {e.preview && (
                        <span className="block w-fit max-w-full truncate text-xs text-muted" dir="auto">
                          {e.preview}
                        </span>
                      )}
                      <span className="block w-fit max-w-full text-[11px] text-faint">
                        {t("{q} q. · {p} pts · {n} p.", { q: e.questions, p: e.points, n: e.pages })} · {when(e.time)}
                      </span>
                    </button>
                  )}
                  {deleting === e.id ? (
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="text-xs text-ink">{t("Delete this exam? A copy stays in Version history.")}</span>
                      <button onClick={() => void remove(e)} data-testid="my-exam-delete-yes" className="rounded-md bg-red-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-700">
                        {t("Delete")}
                      </button>
                      <button onClick={() => setDeleting(null)} className="rounded-md px-2 py-1 text-xs font-medium text-muted hover:bg-line/60 hover:text-ink">
                        {t("Cancel")}
                      </button>
                    </div>
                  ) : (
                    renaming !== e.id && (
                      <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                        <button onClick={() => startRenaming(e)} data-testid="my-exam-rename" className={`${iconButton} hover:text-ink`} title={t("Rename")} aria-label={t("Rename")}>
                          <Pencil className="size-3.5" aria-hidden />
                        </button>
                        <button onClick={() => void duplicate(e)} data-testid="my-exam-duplicate" className={`${iconButton} hover:text-ink`} title={t("Duplicate")} aria-label={t("Duplicate")}>
                          <Copy className="size-3.5" aria-hidden />
                        </button>
                        {!current && (
                          <button onClick={() => setDeleting(e.id)} data-testid="my-exam-delete" className={`${iconButton} hover:text-red-700`} title={t("Delete")} aria-label={t("Delete")}>
                            <Trash2 className="size-3.5" aria-hidden />
                          </button>
                        )}
                      </div>
                    )
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}
