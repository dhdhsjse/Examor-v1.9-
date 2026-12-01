"use client";
// The DNA calculations window: the % of one base, the number of base pairs, or the length — type one, the rest follows
// (the course's rules written under the results). The double helix is drawn with this make-up while the window is open.

import { useState, type ReactNode } from "react";
import type { Tx } from "../../core/lesson";
import { tx, useLang } from "../../i18n";
import { BASE_COLOR } from "../proteins/bubble";
import { type B, calc, derive, MAX_DRAWN, PAIR_NM, pctOk, useCalc } from "./calc";

const W = {
  title: { en: "DNA calculations", fr: "Calculs sur l'ADN", ar: "حسابات على الـADN" },
  base: { en: "% of a base", fr: "% d'une base", ar: "% قاعدة" },
  pairs: { en: "Base pairs (N)", fr: "Paires de bases (N)", ar: "أزواج القواعد (N)" },
  length: { en: "Length (L)", fr: "Longueur (L)", ar: "الطول (L)" },
  nucleotides: { en: "Nucleotides", fr: "Nucléotides", ar: "النكليوتيدات" },
  each: { en: "Of each base", fr: "De chaque base", ar: "عدد كل قاعدة" },
  hbonds: { en: "Hydrogen bonds", fr: "Liaisons hydrogène", ar: "الروابط الهيدروجينية" },
  turns: { en: "Turns", fr: "Tours", ar: "اللفات" },
  drawn: { en: "drawn: the first {n} pairs", fr: "dessinées : les {n} premières paires", ar: "المرسومة: أول {n} زوجا" },
} satisfies Record<string, Tx>;

export const CALC_TITLE = W.title;

const fmt = (x: number, d = 2) => Number(x.toFixed(d)).toString();

export function CalcPanel() {
  const lang = useLang();
  const c = useCalc();
  const d = derive(c);
  const w = (k: keyof typeof W) => tx(W[k], lang);
  return (
    <div className="flex flex-col gap-2.5 px-3 pb-3 text-[12.5px]" data-testid="bio-calc">
      {/* what is typed */}
      <div className="flex flex-col divide-y divide-(--b-sep) overflow-hidden rounded-xl bg-(--b-group)">
        <Row label={w("base")}>
          <div className="flex items-center gap-1">
            <div className="flex rounded-md bg-(--b-field) p-0.5" dir="ltr">
              {(["A", "T", "G", "C"] as B[]).map((b) => (
                <button
                  key={b}
                  type="button"
                  aria-pressed={c.base === b}
                  onClick={() => calc.set({ base: b })}
                  className={`h-6 w-6 rounded font-bold ${c.base === b ? "bg-(--b-hover)" : ""}`}
                  style={{ color: BASE_COLOR[b] }}
                  data-testid={`bio-calc-base-${b}`}
                >
                  {b}
                </button>
              ))}
            </div>
            <NumberField
              value={c.pct}
              ok={pctOk}
              onValue={(v) => calc.set({ pct: v })}
              unit="%"
              digits={2}
              testid="bio-calc-pct"
            />
          </div>
        </Row>
        <Row label={w("pairs")}>
          <NumberField value={c.pairs} ok={(v) => Number.isInteger(v) && v >= 1 && v <= 1e12} onValue={(v) => calc.set({ pairs: v })} digits={0} testid="bio-calc-pairs" />
        </Row>
        <Row label={w("length")}>
          <NumberField
            value={d.length}
            ok={(v) => v > 0 && v <= 1e11}
            onValue={(v) => calc.set({ pairs: Math.max(1, Math.round(v / PAIR_NM)) })}
            unit="nm"
            digits={2}
            testid="bio-calc-length"
          />
        </Row>
      </div>

      {/* what follows */}
      <div className="flex flex-col divide-y divide-(--b-sep) overflow-hidden rounded-xl bg-(--b-group)" data-testid="bio-calc-results">
        <Row label="%">
          <span className="flex gap-2 font-semibold tabular-nums" dir="ltr">
            {(["A", "T", "G", "C"] as B[]).map((b) => (
              <span key={b}>
                <span style={{ color: BASE_COLOR[b] }}>{b}</span> {fmt(d.pct[b])}
              </span>
            ))}
          </span>
        </Row>
        <Row label={w("nucleotides")}>
          <span className="font-semibold tabular-nums">{d.nucleotides.toLocaleString()}</span>
        </Row>
        <Row label={w("each")}>
          <span className="flex gap-2 font-semibold tabular-nums" dir="ltr">
            {(["A", "T", "G", "C"] as B[]).map((b) => (
              <span key={b}>
                <span style={{ color: BASE_COLOR[b] }}>{b}</span> {d.count[b].toLocaleString()}
              </span>
            ))}
          </span>
        </Row>
        <Row label={w("hbonds")}>
          <span className="font-semibold tabular-nums">{d.hbonds.toLocaleString()}</span>
        </Row>
        <Row label={w("turns")}>
          <span className="font-semibold tabular-nums">{fmt(d.turns)}</span>
        </Row>
      </div>

      {/* the rules */}
      <ul className="flex flex-col gap-0.5 font-mono text-[11.5px] text-(--b-ink-2)" dir="ltr">
        <li>A = T , G = C</li>
        <li>%A + %G = %T + %C = 50 %</li>
        <li>(A + G) / (T + C) = 1</li>
        <li>L = N × 0.34 nm</li>
        <li>nucleotides = 2 N</li>
        <li>H = 2 n(A–T) + 3 n(G–C)</li>
        <li>turns = N / 10</li>
      </ul>
      {c.pairs > MAX_DRAWN && (
        <p className="text-[11.5px] text-(--b-soft)" dir="auto">
          {w("drawn").replace("{n}", String(MAX_DRAWN))}
        </p>
      )}
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-9 items-center justify-between gap-3 px-3 py-1.5">
      <span className="shrink-0 text-(--b-soft)" dir="auto">
        {label}
      </span>
      {children}
    </div>
  );
}

/** a number typed in: kept as typed while it is being written, taken when it makes a good value; red when it does not */
function NumberField({
  value,
  ok,
  onValue,
  unit,
  digits,
  testid,
}: {
  value: number;
  ok: (v: number) => boolean;
  onValue: (v: number) => void;
  unit?: string;
  digits: number;
  testid: string;
}) {
  const shown = fmt(value, digits);
  const [text, setText] = useState<string | null>(null);
  const v = text === null ? value : Number(text.replace(",", "."));
  const bad = text !== null && (text.trim() === "" || !ok(v));
  return (
    <span className="flex items-center gap-1" dir="ltr">
      <input
        inputMode="decimal"
        value={text ?? shown}
        onChange={(e) => {
          const s = e.target.value;
          setText(s);
          const n = Number(s.replace(",", "."));
          if (s.trim() !== "" && ok(n)) onValue(n);
        }}
        onBlur={() => setText(null)}
        className={`h-7 w-[92px] rounded-md bg-(--b-field) px-2 text-end font-semibold tabular-nums outline-none focus:ring-2 ${bad ? "text-[#ff453a] ring-2 ring-[#ff453a]/70" : "focus:ring-(--b-accent)"}`}
        data-testid={testid}
      />
      {unit && <span className="w-6 text-(--b-soft)">{unit}</span>}
    </span>
  );
}
