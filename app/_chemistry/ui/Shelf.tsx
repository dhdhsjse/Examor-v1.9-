"use client";

import { ChevronDown, Package, PanelRightClose, Search } from "lucide-react";
import { memo, useState } from "react";
import { isPlaceable } from "../catalog/glass";
import { isActionTool, runActionTool } from "./actionTools";
import { panels } from "./layout";
import { SHELF_TABS, TAB_GROUPS, groupKey, shelfItems, tabKey, type ShelfGroup, type ShelfItem, type ShelfTab, type Tint } from "../catalog/shelf";
import type { LevelId } from "../core/levels";
import { useI18n } from "../i18n";
import type { StringKey } from "../strings";
import { ADD_EVENT, DRAG_TYPE } from "./Bench";
import { Meta } from "./format";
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

const FOLD_KEY = "examor.chemistry.shelfFolded";
const ALL_GROUPS: readonly ShelfGroup[] = SHELF_TABS.flatMap((t) => TAB_GROUPS[t]);

function loadFolded(): Set<ShelfGroup> {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(FOLD_KEY) ?? "[]");
    return new Set(Array.isArray(v) ? (v.filter((g) => ALL_GROUPS.includes(g)) as ShelfGroup[]) : []);
  } catch {
    return new Set();
  }
}

/** The right panel: the components of the year picked, in tabs and folding groups, with a search across the tabs. Drawn
 *  again only when the year changes (not at every tick of the clock). */
export const Shelf = memo(function Shelf({ level }: { level: LevelId }) {
  const { t, lang } = useI18n();
  const [tab, setTab] = useState<ShelfTab>("glassware");
  const [query, setQuery] = useState("");
  const [folded, setFolded] = useState<Set<ShelfGroup>>(loadFolded);

  const searching = query.trim() !== "";
  const items = shelfItems(level, tab, query, lang);
  const groups = (searching ? ALL_GROUPS : TAB_GROUPS[tab])
    .map((g) => ({ g, list: items.filter((i) => i.group === g) }))
    .filter((x) => x.list.length > 0);

  const toggle = (g: ShelfGroup) => {
    const next = new Set(folded);
    if (next.has(g)) next.delete(g);
    else next.add(g);
    setFolded(next);
    try {
      localStorage.setItem(FOLD_KEY, JSON.stringify([...next]));
    } catch {}
  };

  return (
    <aside
      className="flex min-h-0 w-[300px] shrink-0 flex-col border-s border-(--c-edge) bg-(--c-panel)"
      aria-label={t("shelf.title")}
      data-testid="shelf"
    >
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-(--c-edge) px-4">
        <div className="flex items-center gap-2">
          <Package size={16} className="text-(--c-soft)" />
          <h2 className="text-[15px] font-extrabold">{t("shelf.title")}</h2>
        </div>
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="truncate text-xs font-semibold text-(--c-soft)" data-testid="shelf-level">
            {t(`level.${level}` as StringKey)}
          </span>
          <button
            type="button"
            onClick={() => panels.set({ shelf: false })}
            aria-label={t("panel.hide")}
            title={t("panel.hide")}
            data-testid="hide-shelf"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-(--c-soft) hover:bg-(--c-hover) hover:text-(--c-ink)"
          >
            <PanelRightClose size={16} className="rtl:-scale-x-100" />
          </button>
        </div>
      </div>

      <div className="space-y-3 p-3 pb-2">
        <div className="relative">
          <Search size={16} className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-(--c-soft)" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("shelf.search")}
            aria-label={t("shelf.search")}
            data-testid="shelf-search"
            className="h-10 w-full rounded-full border border-(--c-edge) bg-(--c-paper) pe-3 ps-10 text-[13.5px] font-semibold text-(--c-ink) outline-none placeholder:font-normal placeholder:text-(--c-soft) select-text"
          />
        </div>
        <div
          className="flex rounded-full border border-(--c-edge) bg-(--c-paper) p-1 text-[11px] font-bold"
          role="tablist"
          aria-label={t("shelf.tabs")}
        >
          {SHELF_TABS.map((x) => {
            const on = x === tab && !searching;
            return (
              <button
                key={x}
                type="button"
                role="tab"
                aria-selected={on}
                data-testid={`shelf-tab-${x}`}
                onClick={() => {
                  setTab(x);
                  setQuery("");
                }}
                className={`h-8 min-w-0 flex-auto truncate rounded-full border px-2 ${on ? "border-(--c-edge) bg-(--c-panel) text-(--c-ink) shadow-sm" : "border-transparent text-(--c-soft) hover:text-(--c-ink)"}`}
              >
                {t(tabKey(x))}
              </button>
            );
          })}
        </div>
      </div>

      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto px-3 pb-3" data-testid="shelf-list">
        {groups.length === 0 && <div className="py-8 text-center text-[13px] text-(--c-soft)">{t("shelf.nothing")}</div>}
        {groups.map(({ g, list }) => {
          const open = searching || !folded.has(g);
          const name = t(groupKey(g));
          return (
            <section key={g} className="mb-2" data-testid={`shelf-group-${g}`}>
              <button
                type="button"
                onClick={() => !searching && toggle(g)}
                aria-expanded={open}
                aria-label={t("shelf.fold", { group: name })}
                className="flex h-8 w-full items-center gap-1.5 rounded-lg px-1.5 text-start hover:bg-(--c-hover)"
              >
                <ChevronDown size={14} className={`text-(--c-soft) transition-transform ${open ? "" : "-rotate-90 rtl:rotate-90"}`} />
                <span className="label-caps flex-1 truncate">{name}</span>
                <span className="text-[11px] font-bold text-(--c-soft)">{list.length}</span>
              </button>
              {open && (
                <div className="mt-1 grid grid-cols-2 gap-2">
                  {list.map((it) => (
                    <ShelfCard key={it.id} item={it} />
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </aside>
  );
});

function ShelfCard({ item }: { item: ShelfItem }) {
  const { lang } = useI18n();
  const ok = isPlaceable(item.id);
  // (a tool that is an action here: dragged onto the bench it starts it; clicked, the same with nothing chosen)
  const tool = isActionTool(item.id);
  return (
    <div
      data-testid={`shelf-item-${item.id}`}
      data-placeable={ok || undefined}
      title={item.name[lang]}
      draggable={ok || tool}
      onDragStart={(e) => {
        e.dataTransfer.setData(DRAG_TYPE, item.id);
        e.dataTransfer.effectAllowed = "copy";
      }}
      onDoubleClick={() => (ok || item.id === "electrolyser") && window.dispatchEvent(new CustomEvent(ADD_EVENT, { detail: item.id }))}
      onClick={() => tool && item.id !== "electrolyser" && runActionTool(item.id)}
      className={`flex flex-col items-center gap-2 rounded-2xl border border-(--c-edge) bg-(--c-panel) p-2.5 text-center shadow-[0_2px_0_rgb(47_52_57/0.05)] ${ok || tool ? "cursor-grab transition hover:-translate-y-0.5 hover:border-(--c-line) active:cursor-grabbing" : ""}`}
    >
      <div className={`sticker grid h-12 w-12 place-items-center rounded-2xl border-[1.5px] border-(--c-line) text-(--c-ink) ${TINT[item.tint]}`}>
        <ShelfIconView icon={item.icon} />
      </div>
      <div className="w-full min-w-0">
        <div className="line-clamp-2 text-[12.5px] leading-tight font-extrabold">{item.name[lang]}</div>
        {item.meta && (
          <div className="mt-0.5 truncate text-[11px] font-semibold text-(--c-soft)">
            <Meta text={item.meta} />
          </div>
        )}
      </div>
    </div>
  );
}
