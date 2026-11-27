"use client";

import { FlaskConical, History, Library, Trash2, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { equipmentOf, readyBenches } from "../catalog/ready";
import { listLabs, listVersions, readLab, readVersion, removeLab, type LabEntry, type VersionEntry } from "../core/library";
import type { LabSnapshot } from "../core/store";
import { useI18n } from "../i18n";
import type { StringKey } from "../strings";
import { openReady, openSaved } from "./fileActions";
import { ui, useUi } from "./uiState";

// The File menu's windows (step 10): My labs (every lab kept in the app), the ready benches of the year (equipment or
// assembled), the versions of the open lab.

export function FileDialogs({ snap, onOpened }: { snap: LabSnapshot; onOpened: () => void }) {
  const d = useUi().dialog;
  const close = () => ui.set({ dialog: null });
  if (d === "labs") return <LabsDialog snap={snap} onClose={close} onOpened={onOpened} />;
  if (d === "ready") return <ReadyDialog snap={snap} onClose={close} onOpened={onOpened} />;
  if (d === "versions") return <VersionsDialog snap={snap} onClose={close} onOpened={onOpened} />;
  return null;
}

function Shell({
  title,
  icon,
  onClose,
  children,
  testid,
}: {
  title: string;
  icon: ReactNode;
  onClose: () => void;
  children: ReactNode;
  testid: string;
}) {
  const { t } = useI18n();
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/25 p-6" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        data-testid={testid}
        className="flex max-h-[80vh] w-[560px] max-w-full flex-col overflow-hidden rounded-3xl border border-(--c-edge) bg-(--c-panel) shadow-(--c-shadow-lg)"
      >
        <div className="flex h-14 shrink-0 items-center gap-3 border-b border-(--c-edge) px-5">
          <span className="grid h-8 w-8 place-items-center rounded-full border-[1.5px] border-(--c-line) bg-(--c-blue)">{icon}</span>
          <h2 className="flex-1 text-[15px] font-extrabold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("dialog.close")}
            title={t("dialog.close")}
            data-testid="dialog-close"
            className="grid h-9 w-9 place-items-center rounded-full text-(--c-soft) hover:bg-(--c-hover) hover:text-(--c-ink)"
          >
            <X size={16} />
          </button>
        </div>
        <div className="thin-scroll min-h-0 flex-1 overflow-y-auto p-3">{children}</div>
      </div>
    </div>
  );
}

const when = (iso: string, lang: string) => {
  try {
    return new Date(iso).toLocaleString(lang === "ar" ? "ar-DZ" : lang, { dateStyle: "medium", timeStyle: "short" });
  } catch {
    return iso;
  }
};

function LabsDialog({ snap, onClose, onOpened }: { snap: LabSnapshot; onClose: () => void; onOpened: () => void }) {
  const { t, lang } = useI18n();
  const [labs, setLabs] = useState<LabEntry[] | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    void listLabs().then((l) => live && setLabs(l));
    return () => {
      live = false;
    };
  }, []);
  const current = snap.bench.labId;
  return (
    <Shell title={t("file.myLabs")} icon={<Library size={16} />} onClose={onClose} testid="labs-dialog">
      {labs && !labs.length && <div className="py-10 text-center text-[13px] font-semibold text-(--c-soft)">{t("labs.empty")}</div>}
      <ul className="space-y-1.5">
        {labs?.map((l) => (
          <li key={l.labId} className="flex items-center gap-3 rounded-2xl border border-(--c-edge) px-4 py-2.5" data-testid="lab">
            <div className="min-w-0 flex-1">
              <div className="truncate text-[14px] font-extrabold">{l.title || t("labs.untitled")}</div>
              <div className="text-[12px] font-semibold text-(--c-soft)">
                {t(`level.${l.level}` as StringKey)} · {t("labs.items", { n: l.items })} · {when(l.savedAt, lang)}
              </div>
            </div>
            {l.labId === current ? (
              <span className="rounded-full bg-(--c-green) px-3 py-1 text-xs font-bold text-(--c-green-ink)">{t("labs.current")}</span>
            ) : (
              <>
                <button
                  type="button"
                  onClick={async () => {
                    const lab = await readLab(l.labId);
                    if (!lab) return;
                    await openSaved(lab);
                    onOpened();
                  }}
                  data-testid="lab-open"
                  className="h-8 rounded-full bg-(--c-blue) px-4 text-xs font-extrabold hover:brightness-95"
                >
                  {t("labs.open")}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (confirm !== l.labId) return setConfirm(l.labId);
                    await removeLab(l.labId);
                    setLabs(await listLabs());
                    setConfirm(null);
                  }}
                  aria-label={t("labs.delete")}
                  title={t("labs.delete")}
                  data-testid="lab-delete"
                  className={`flex h-8 items-center gap-1 rounded-full px-2.5 text-xs font-bold ${confirm === l.labId ? "bg-(--c-pink) text-(--c-red-ink)" : "text-(--c-soft) hover:bg-(--c-hover)"}`}
                >
                  <Trash2 size={14} />
                  {confirm === l.labId && t("labs.confirm")}
                </button>
              </>
            )}
          </li>
        ))}
      </ul>
    </Shell>
  );
}

function ReadyDialog({ snap, onClose, onOpened }: { snap: LabSnapshot; onClose: () => void; onOpened: () => void }) {
  const { t, lang } = useI18n();
  const list = readyBenches(snap.bench.level);
  return (
    <Shell title={t("file.ready")} icon={<FlaskConical size={16} />} onClose={onClose} testid="ready-dialog">
      <div className="mb-2 px-1 text-[12px] font-bold text-(--c-soft)">{t(`level.${snap.bench.level}` as StringKey)}</div>
      {!list.length && <div className="py-10 text-center text-[13px] font-semibold text-(--c-soft)">{t("ready.none")}</div>}
      <ul className="space-y-1.5">
        {list.map((r) => (
          <li key={r.id} className="flex items-center gap-2 rounded-2xl border border-(--c-edge) px-4 py-2.5" data-testid={`ready-${r.id}`}>
            <div className="min-w-0 flex-1 text-[14px] font-extrabold">{r.name[lang]}</div>
            <button
              type="button"
              onClick={async () => {
                await openReady(equipmentOf(r), r.name[lang]);
                onOpened();
              }}
              data-testid="ready-equipment"
              className="h-8 whitespace-nowrap rounded-full border border-(--c-edge) px-3 text-xs font-bold hover:bg-(--c-hover)"
            >
              {t("ready.equipment")}
            </button>
            <button
              type="button"
              onClick={async () => {
                await openReady(r, r.name[lang]);
                onOpened();
              }}
              data-testid="ready-assembled"
              className="h-8 whitespace-nowrap rounded-full bg-(--c-blue) px-3 text-xs font-extrabold hover:brightness-95"
            >
              {t("ready.assembled")}
            </button>
          </li>
        ))}
      </ul>
    </Shell>
  );
}

function VersionsDialog({ snap, onClose, onOpened }: { snap: LabSnapshot; onClose: () => void; onOpened: () => void }) {
  const { t, lang } = useI18n();
  const id = snap.bench.labId;
  const [list, setList] = useState<VersionEntry[] | null>(null);
  useEffect(() => {
    let live = true;
    void listVersions(id).then((l) => live && setList(l));
    return () => {
      live = false;
    };
  }, [id]);
  return (
    <Shell title={t("file.versions")} icon={<History size={16} />} onClose={onClose} testid="versions-dialog">
      {list && !list.length && <div className="py-10 text-center text-[13px] font-semibold text-(--c-soft)">{t("versions.empty")}</div>}
      <ul className="space-y-1.5">
        {list?.map((v) => (
          <li key={v.stamp} className="flex items-center gap-3 rounded-2xl border border-(--c-edge) px-4 py-2.5" data-testid="version">
            <div className="min-w-0 flex-1">
              <div className="text-[14px] font-extrabold">{when(v.savedAt, lang)}</div>
              <div className="text-[12px] font-semibold text-(--c-soft)">
                {t(v.why === "save" ? "versions.save" : "versions.replaced")} · {v.title || t("labs.untitled")} · {t("labs.items", { n: v.items })}
              </div>
            </div>
            <button
              type="button"
              onClick={async () => {
                const lab = await readVersion(id, v.stamp);
                if (!lab) return;
                await openSaved(lab);
                onOpened();
              }}
              data-testid="version-restore"
              className="h-8 rounded-full bg-(--c-blue) px-4 text-xs font-extrabold hover:brightness-95"
            >
              {t("versions.restore")}
            </button>
          </li>
        ))}
      </ul>
    </Shell>
  );
}
