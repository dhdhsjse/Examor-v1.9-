"use client";

import { Copy, Lock, LockOpen, MousePointer2, PanelLeftClose, SlidersHorizontal, Trash2 } from "lucide-react";
import { panels } from "./layout";
import { useState, type ReactNode } from "react";
import { STAND, specOf } from "../catalog/glass";
import { SHELF, type Tint } from "../catalog/shelf";
import type { Item } from "../core/bench";
import type { Cable } from "../core/instruments";
import type { LabSnapshot } from "../core/store";
import { actions } from "../core/useLab";
import { useI18n, type T } from "../i18n";
import { Meta } from "./format";
import { ContentsSections } from "./ContentsPanel";
import { InstrumentSections } from "./InstrumentPanel";
import { AnalysisSections } from "./AnalysisPanel";
import { isInverted } from "../core/bench";
import { holdsLiquid } from "../core/vessel";
import { labelOf } from "./Scene";
import { ShelfIconView } from "./shelfIcons";

const TINT: Record<Tint, string> = {
  blue: "bg-(--c-blue)",
  green: "bg-(--c-green)",
  yellow: "bg-(--c-yellow)",
  pink: "bg-(--c-pink)",
  orange: "bg-(--c-orange)",
  purple: "bg-(--c-purple)",
  grey: "bg-(--c-grey)",
  cyan: "bg-(--c-cyan)",
};

/** The left panel: what is selected on the bench, to read and change. */
export function Properties({ snap }: { snap: LabSnapshot }) {
  const { t } = useI18n();
  const items = snap.bench.items;
  const sel = snap.selection.map((id) => items.find((i) => i.id === id)).filter((i): i is Item => !!i);
  const one = sel.length === 1 ? sel[0] : null;
  const anyUnlocked = sel.some((i) => !i.locked);

  return (
    <aside
      className="flex min-h-0 w-[300px] shrink-0 flex-col border-e border-(--c-edge) bg-(--c-panel)"
      aria-label={t("props.title")}
      data-testid="properties"
    >
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-(--c-edge) px-4">
        <div className="flex items-center gap-2">
          <SlidersHorizontal size={16} className="text-(--c-soft)" />
          <h2 className="text-[15px] font-extrabold">{t("props.title")}</h2>
        </div>
        <div className="flex items-center gap-1.5">
          {sel.length > 0 && (
            <span className="rounded-full bg-(--c-blue) px-2.5 py-0.5 text-[11px] font-bold text-(--c-accent-ink)">
              {t("props.selected", { n: sel.length })}
            </span>
          )}
          <button
            type="button"
            onClick={() => panels.set({ props: false })}
            aria-label={t("panel.hide")}
            title={t("panel.hide")}
            data-testid="hide-props"
            className="grid h-8 w-8 place-items-center rounded-full text-(--c-soft) hover:bg-(--c-hover) hover:text-(--c-ink)"
          >
            <PanelLeftClose size={16} className="rtl:-scale-x-100" />
          </button>
        </div>
      </div>

      {sel.length === 0 && (
        <div className="flex flex-1 flex-col items-center justify-center p-8 text-center" data-testid="props-empty">
          <div className="mb-3 grid h-14 w-14 place-items-center rounded-2xl border border-(--c-edge) bg-(--c-paper) text-(--c-soft)">
            <MousePointer2 size={24} />
          </div>
          <div className="text-[15px] font-extrabold">{t("props.nothing")}</div>
        </div>
      )}

      {one && <One item={one} items={items} inside={snap.bench.inside} cables={snap.bench.cables} />}

      {sel.length > 1 && (
        <div className="flex-1 p-4" data-testid="props-many">
          <div className="flex flex-wrap gap-1.5">
            {sel.map((i) => (
              <span key={i.id} className="flex items-center gap-1 rounded-full border border-(--c-edge) bg-(--c-paper) px-2.5 py-1 text-xs font-bold">
                {i.locked && <Lock size={12} />}
                <ItemName item={i} />
              </span>
            ))}
          </div>
          <button
            type="button"
            onClick={() =>
              actions.setLocked(
                sel.map((i) => i.id),
                anyUnlocked,
              )
            }
            className="mt-4 flex h-9 w-full items-center justify-center gap-1.5 rounded-full border border-(--c-edge) text-xs font-bold hover:bg-(--c-hover)"
            data-testid="lock-all"
          >
            {anyUnlocked ? <Lock size={15} /> : <LockOpen size={15} />}
            {anyUnlocked ? t("props.lockAll") : t("props.unlockAll")}
          </button>
        </div>
      )}

      {sel.length === 0 ? null : <div className="flex-1" />}
      <div className="flex shrink-0 gap-2 border-t border-(--c-edge) p-3">
        <FooterButton
          icon={<Copy size={16} />}
          label={t("action.duplicate")}
          testid="duplicate"
          disabled={!sel.length}
          onClick={actions.duplicateSelected}
        />
        <FooterButton
          icon={<Trash2 size={16} />}
          label={t("action.delete")}
          testid="delete"
          danger
          disabled={!anyUnlocked}
          onClick={actions.deleteSelected}
        />
      </div>
    </aside>
  );
}

function ItemName({ item }: { item: Item }) {
  const { t, lang } = useI18n();
  return <>{labelOf(item.kind, lang, t)}</>;
}

/** one component selected: what it is, where it is, its lock, and what can be set on it */
function One({ item, items, inside, cables }: { item: Item; items: Item[]; inside: boolean; cables: Cable[] }) {
  const { t, lang } = useI18n();
  const shelf = SHELF.find((s) => s.id === item.kind);
  const spec = specOf(item.kind);
  return (
    <div className="thin-scroll min-h-0 overflow-y-auto" data-testid="props-one">
      <div className="flex items-center gap-3 border-b border-(--c-edge) p-4">
        {shelf && (
          <div className={`sticker grid h-12 w-12 shrink-0 place-items-center rounded-2xl border-[1.5px] border-(--c-line) ${TINT[shelf.tint]}`}>
            <ShelfIconView icon={shelf.icon} />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="text-[15px] leading-tight font-extrabold">
            {item.kind === "stand" ? t("label.stand") : (shelf?.name[lang] ?? item.kind)}
          </div>
          {shelf?.meta && (
            <div className="mt-0.5 text-xs font-semibold text-(--c-soft)">
              <Meta text={shelf.meta} />
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => actions.setLocked([item.id], !item.locked)}
          aria-pressed={!!item.locked}
          aria-label={item.locked ? t("props.unlock") : t("props.lock")}
          title={item.locked ? t("props.unlock") : t("props.lock")}
          data-testid="lock"
          className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${item.locked ? "bg-(--c-blue) text-(--c-accent-ink)" : "text-(--c-soft) hover:bg-(--c-hover) hover:text-(--c-ink)"}`}
        >
          {item.locked ? <Lock size={16} /> : <LockOpen size={16} />}
        </button>
      </div>

      <Section title={t("place.title")}>
        <div className="rounded-2xl border border-(--c-edge) bg-(--c-paper) px-3 py-2.5 text-[13.5px] font-bold" data-testid="place">
          {placeText(item, items, t, lang)}
        </div>
        {item.locked && <div className="mt-2 text-xs font-semibold text-(--c-accent-ink)">{t("props.locked")}</div>}
      </Section>

      <InstrumentSections item={item} items={items} cables={cables} />
      <ContentsSections item={item} items={items} inside={inside} />
      {holdsLiquid(item.kind) && item.content && !isInverted(items, item) && <AnalysisSections item={item} items={items} inside={inside} />}

      {spec.capacity && (
        <Section title={t("props.capacity")}>
          <div className="text-[15px] font-extrabold">
            <Meta text={spec.capacity >= 1000 ? `${spec.capacity / 1000} L` : `${spec.capacity} mL`} />
          </div>
        </Section>
      )}

      {item.kind === "stand" && (
        <Section title={t("props.facing")}>
          <div
            className="flex rounded-full border border-(--c-edge) bg-(--c-paper) p-1 text-xs font-bold"
            role="group"
            aria-label={t("props.facing")}
          >
            {([false, true] as const).map((flip) => (
              <button
                key={String(flip)}
                type="button"
                disabled={item.locked}
                aria-pressed={!!item.flip === flip}
                onClick={() => actions.setFlip(item.id, flip)}
                data-testid={`facing-${flip ? "left" : "right"}`}
                className={`h-8 flex-1 rounded-full disabled:opacity-50 ${!!item.flip === flip ? "border border-(--c-edge) bg-(--c-panel) text-(--c-ink) shadow-sm" : "text-(--c-soft) enabled:hover:text-(--c-ink)"}`}
              >
                {flip ? t("facing.left") : t("facing.right")}
              </button>
            ))}
          </div>
        </Section>
      )}

      {item.rel.t === "mounted" && <ClampHeight item={item} h={item.rel.h} />}
    </div>
  );
}

/** the clamp's height on the rod, typed in mm (sent once it is a number; kept on the rod) */
function ClampHeight({ item, h }: { item: Item; h: number }) {
  const { t } = useI18n();
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? String(Math.round(h));
  return (
    <Section title={t("props.height")}>
      <div className="flex items-center gap-2">
        <input
          type="number"
          inputMode="numeric"
          min={STAND.clampMin}
          max={STAND.clampMax}
          step={5}
          value={shown}
          disabled={item.locked}
          aria-label={t("props.height")}
          data-testid="clamp-height"
          onChange={(e) => {
            setDraft(e.target.value);
            const v = Number(e.target.value);
            if (e.target.value.trim() !== "" && Number.isFinite(v)) actions.setClampHeight(item.id, v);
          }}
          onBlur={() => setDraft(null)}
          dir="ltr"
          className="h-9 w-28 rounded-full border border-(--c-edge) bg-(--c-paper) px-3 text-end text-sm font-bold text-(--c-ink) outline-none select-text disabled:opacity-50"
        />
        <span className="text-xs font-semibold text-(--c-soft)" dir="ltr">
          mm
        </span>
      </div>
    </Section>
  );
}

function placeText(item: Item, items: Item[], t: T, lang: ReturnType<typeof useI18n>["lang"]): string {
  const r = item.rel;
  switch (r.t) {
    case "table":
      return t("place.table");
    case "lying":
      return t("place.lying");
    case "on": {
      const target = items.find((i) => i.id === r.target);
      if (!target || target.kind === "stand") return t("place.base");
      return t("place.on", { name: labelOf(target.kind, lang, t) });
    }
    case "mounted":
      return t("place.mounted");
    case "held":
      return items.find((i) => i.id === r.clamp)?.kind === "tongs" ? t("place.inHolder") : t("place.held");
    case "hand":
      return t("place.hand");
    case "slot":
      return t("place.slot");
    case "in": {
      const target = items.find((i) => i.id === r.target);
      return t("place.in", {
        name: target ? labelOf(target.kind, lang, t) : "",
      });
    }
  }
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-b border-(--c-edge) p-4">
      <h3 className="label-caps mb-2.5">{title}</h3>
      {children}
    </section>
  );
}

function FooterButton({
  icon,
  label,
  testid,
  danger,
  disabled,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  testid: string;
  danger?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      data-testid={testid}
      className={`flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full border border-(--c-edge) text-xs font-bold disabled:opacity-40 ${danger ? "enabled:hover:bg-(--c-pink) enabled:hover:text-(--c-red-ink)" : "enabled:hover:bg-(--c-hover)"}`}
    >
      {icon}
      {label}
    </button>
  );
}
