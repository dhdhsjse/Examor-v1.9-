"use client";
// The lesson's two windows at the side. The pH window: the medium's pH (the lesson's, or set by hand), an amino acid's
// formula at that pH, its charge and form, where its pHi is on the pH scale, and the table of pHi. The electrophoresis
// window: the buffer's pH, the sample in each of the four wells, run, and which way each one goes.

import { Play, RotateCcw } from "lucide-react";
import { clock } from "../../core/clock";
import type { Tx } from "../../core/lesson";
import { tx, useLang } from "../../i18n";
import {
  type AaKey,
  AA_KEYS,
  AA_PH,
  chargeAt,
  chargeOf,
  FORM_TX,
  formAt,
  HB,
  isHb,
  lanesAt,
  pHi,
  pHiOf,
  phAt,
  phStore,
  protonated,
  type Sample,
  SAMPLES,
  samplesOf,
  type SpotKey,
  SHOWN,
  usePhNow,
  usePhState,
  useRunKey,
} from "./ph";
import { KIND_COLOR } from "./seq";
import { T_GEL, T_HBGEL } from "./timing";

type Lang = "en" | "fr" | "ar";
const W = {
  phTitle: { en: "pH and charge", fr: "pH et charge", ar: "الـ pH والشحنة" },
  gelTitle: { en: "Electrophoresis", fr: "Électrophorèse", ar: "الهجرة الكهربائية" },
  medium: { en: "pH of the medium", fr: "pH du milieu", ar: "pH الوسط" },
  buffer: { en: "pH of the buffer", fr: "pH du tampon", ar: "pH المحلول المنظم" },
  lessons: { en: "Lesson's pH", fr: "pH de la leçon", ar: "pH الدرس" },
  charge: { en: "Charge", fr: "Charge", ar: "الشحنة" },
  aa: { en: "Amino acid", fr: "Acide aminé", ar: "الحمض الأميني" },
  kind: { en: "Class", fr: "Classe", ar: "الصنف" },
  atPh: { en: "Charge at pH", fr: "Charge à pH", ar: "الشحنة عند pH" },
  lane: { en: "Well", fr: "Puits", ar: "الحفرة" },
  mix: { en: "Mixture (Glu + Gly + Lys)", fr: "Mélange (Glu + Gly + Lys)", ar: "مزيج (Glu + Gly + Lys)" },
  none: { en: "Nothing", fr: "Rien", ar: "لا شيء" },
  healthy: { en: "Healthy person (HbA)", fr: "Personne saine (HbA)", ar: "شخص سليم (HbA)" },
  sick: { en: "Sick person (HbS)", fr: "Personne malade (HbS)", ar: "شخص مريض (HbS)" },
  carrier: { en: "Carrier (HbA + HbS)", fr: "Porteur sain (HbA + HbS)", ar: "شخص حامل (HbA + HbS)" },
  run: { en: "Run", fr: "Lancer", ar: "تشغيل" },
  goes: { en: "Moves toward", fr: "Migre vers", ar: "يهاجر نحو" },
  cathode: { en: "the cathode (−)", fr: "la cathode (−)", ar: "المهبط (−)" },
  anode: { en: "the anode (+)", fr: "l'anode (+)", ar: "المصعد (+)" },
  stays: { en: "stays at the deposit", fr: "reste au dépôt", ar: "يبقى في موضع الوضع" },
  sample: { en: "Sample", fr: "Échantillon", ar: "العينة" },
  pHi: { en: "pHi", fr: "pHi", ar: "pHi" },
} satisfies Record<string, Tx>;
const KIND_TX: Record<"neutral" | "acidic" | "basic", Tx> = {
  neutral: { en: "neutral", fr: "neutre", ar: "متعادل" },
  acidic: { en: "acidic", fr: "acide", ar: "حمضي" },
  basic: { en: "basic", fr: "basique", ar: "قاعدي" },
};
export const PH_TITLE = W.phTitle;
export const GEL_TITLE = W.gelTitle;

const PLUS = "#bf5af2";
const MINUS = "#ff453a";
const signed = (q: number) => (q > 0 ? `+${q}` : q < 0 ? `−${-q}` : "0");
const qColor = (q: number) => (q > 0 ? PLUS : q < 0 ? MINUS : "#30d158");

/** the pH slider: set by hand, or back to the lesson's */
function PhSlider({ label }: { label: Tx }) {
  const lang = useLang();
  const ph = usePhNow();
  const { manual: byHand } = usePhState();
  const manual = byHand[useRunKey()];
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2 text-[12px]">
        <span className="flex-1 font-medium text-(--b-ink-2)" dir="auto">
          {tx(label, lang)}
        </span>
        {manual !== null && (
          <button
            type="button"
            onClick={() => phStore.setPh(clock.get().t, null)}
            className="flex items-center gap-1 rounded-full px-2 py-0.5 text-[11.5px] text-[#4da3ff] hover:bg-(--b-hover)"
            data-testid="bio-ph-auto"
          >
            <RotateCcw size={11} strokeWidth={2.4} />
            {tx(W.lessons, lang)}
          </button>
        )}
        <span className="min-w-[3ch] text-end text-[15px] font-bold tabular-nums" dir="ltr">
          {ph.toFixed(1)}
        </span>
      </div>
      <input
        type="range"
        min={1}
        max={14}
        step={0.1}
        value={ph}
        onChange={(e) => phStore.setPh(clock.get().t, Number(e.target.value))}
        className="w-full accent-[#4da3ff]"
        dir="ltr"
        aria-label={tx(label, lang)}
        data-testid="bio-ph-slider"
      />
    </div>
  );
}

/** the side chain written out, at this pH */
function sideText(aa: AaKey, prot: boolean): string {
  switch (aa) {
    case "Gly":
      return "H";
    case "Ala":
      return "CH₃";
    case "Val":
      return "CH–(CH₃)₂";
    case "Ser":
      return "CH₂–OH";
    case "Glu":
      return `(CH₂)₂–${prot ? "COOH" : "COO⁻"}`;
    case "Lys":
      return `(CH₂)₄–${prot ? "NH₃⁺" : "NH₂"}`;
    default:
      return "R";
  }
}

/** the structural formula at this pH, as written in the course */
function Formula({ aa, ph }: { aa: AaKey; ph: number }) {
  const p = protonated(aa, ph);
  const amine = p.anh2 ? "H₃N⁺" : "H₂N";
  const acid = p.acooh ? "COOH" : "COO⁻";
  const side = sideText(aa, p.side);
  const sideQ = (aa === "Glu" && !p.side) || (aa === "Lys" && p.side);
  return (
    <svg viewBox="0 0 320 128" className="w-full" direction="ltr" role="img" aria-label={`${amine}–CH(R)–${acid}`}>
      <g fontSize="17" fontWeight="700" fontFamily="'Segoe UI', system-ui, sans-serif" fill="var(--b-ink, #f5f5f7)">
        <line x1="160" y1="30" x2="160" y2="48" stroke="#8e8e93" strokeWidth="2" />
        <line x1="160" y1="74" x2="160" y2="92" stroke="#8e8e93" strokeWidth="2" />
        <line x1="128" y1="61" x2="148" y2="61" stroke="#8e8e93" strokeWidth="2" />
        <line x1="172" y1="61" x2="192" y2="61" stroke="#8e8e93" strokeWidth="2" />
        <text x="160" y="24" textAnchor="middle">
          H
        </text>
        <text x="160" y="67" textAnchor="middle">
          C
        </text>
        <text x="124" y="67" textAnchor="end" fill={p.anh2 ? PLUS : "#5e9cff"}>
          {amine}
        </text>
        <text x="196" y="67" textAnchor="start" fill={p.acooh ? "#ff9f8a" : MINUS}>
          {acid}
        </text>
        <text x="160" y="114" textAnchor="middle" fill={sideQ ? (aa === "Lys" ? PLUS : MINUS) : "#30d158"}>
          {side}
        </text>
      </g>
    </svg>
  );
}

/** the pH scale: the pH now, the pHi, cation below it and anion above */
function PhScale({ ph, phi }: { ph: number; phi: number }) {
  const lang = useLang();
  const pct = (x: number) => `${((x - 1) / 13) * 100}%`;
  return (
    <div className="relative mt-1 mb-5 h-3" dir="ltr">
      <div className="absolute inset-0 rounded-full" style={{ background: "linear-gradient(90deg,#ff3b30,#ff9f0a,#ffd60a,#30d158,#64d2ff,#5e5ce6,#bf5af2)" }} />
      <div className="absolute top-[-3px] h-[18px] w-[3px] -translate-x-1/2 rounded bg-white" style={{ left: pct(phi) }} />
      <div className="absolute top-4 -translate-x-1/2 text-[10.5px] font-semibold whitespace-nowrap" style={{ left: pct(phi) }}>
        pHi {phi.toFixed(2)}
      </div>
      <div className="absolute top-[-9px] -translate-x-1/2 text-[11px] leading-none text-white" style={{ left: pct(ph) }}>
        ▼
      </div>
      <div className="absolute top-4 left-0 text-[10.5px] text-[#bf5af2]" dir="auto">
        {tx(FORM_TX.cation, lang)}
      </div>
      <div className="absolute top-4 right-0 text-[10.5px] text-[#ff453a]" dir="auto">
        {tx(FORM_TX.anion, lang)}
      </div>
    </div>
  );
}

export function PhPanel() {
  const lang = useLang();
  const ph = usePhNow();
  const { aa } = usePhState();
  const q = chargeAt(aa, ph);
  const form = formAt(aa, ph);
  return (
    <div className="flex flex-col gap-2.5 px-3 pb-3" data-testid="bio-ph">
      <PhSlider label={W.medium} />
      <div className="flex flex-wrap gap-1" role="radiogroup" aria-label={tx(W.aa, lang)}>
        {SHOWN.map((k) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={aa === k}
            onClick={() => phStore.set({ aa: k })}
            className={`rounded-full px-2.5 py-1 text-[12px] font-semibold ${aa === k ? "bg-[#0a84ff] text-white" : "bg-(--b-hover) text-(--b-ink-2) hover:text-(--b-ink)"}`}
            data-testid={`bio-ph-aa-${k}`}
          >
            {k}
          </button>
        ))}
      </div>
      <Formula aa={aa} ph={ph} />
      <div className="flex items-baseline justify-between text-[13px]">
        <span className="font-semibold" dir="auto" style={{ color: qColor(q) }} data-testid="bio-ph-form">
          {tx(FORM_TX[form], lang)}
        </span>
        <span className="text-(--b-ink-2)" dir="auto">
          {tx(W.charge, lang)}{" "}
          <b className="tabular-nums" style={{ color: qColor(q) }} dir="ltr">
            {signed(q)}
          </b>
        </span>
      </div>
      <PhScale ph={ph} phi={pHi(aa)} />
      <table className="w-full border-collapse text-[11.5px]">
        <thead>
          <tr className="text-(--b-soft)">
            <th className="py-1 text-start font-semibold" dir="auto">
              {tx(W.aa, lang)}
            </th>
            <th className="px-1 py-1 text-start font-semibold" dir="auto">
              {tx(W.kind, lang)}
            </th>
            <th className="px-1 py-1 text-center font-semibold">pHi</th>
            <th className="px-1 py-1 text-center font-semibold" dir="auto">
              {tx(W.charge, lang)}
            </th>
          </tr>
        </thead>
        <tbody>
          {AA_KEYS.map((k) => {
            const qk = chargeAt(k, ph);
            const pick = SHOWN.includes(k);
            return (
              <tr
                key={k}
                className={`border-t border-(--b-sep) ${aa === k ? "bg-(--b-hover)" : ""} ${pick ? "cursor-pointer" : ""}`}
                onClick={pick ? () => phStore.set({ aa: k }) : undefined}
              >
                <td className="py-1 pe-1 font-medium" dir="auto">
                  {tx(AA_PH[k].name, lang)} <span className="text-(--b-soft)">({k})</span>
                </td>
                <td className="px-1 py-1" dir="auto" style={{ color: KIND_COLOR[AA_PH[k].kind] }}>
                  {tx(KIND_TX[AA_PH[k].kind], lang)}
                </td>
                <td className="px-1 py-1 text-center tabular-nums">{pHi(k).toFixed(2)}</td>
                <td className="px-1 py-1 text-center font-semibold tabular-nums" style={{ color: qColor(qk) }} dir="ltr">
                  {signed(qk)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** the pHi table for an exam: the charge at three pH (blank: left for the students) */
export function phOut(lang: Lang, blank: boolean) {
  const at = [2, 6, 11];
  const head = [tx(W.aa, lang), tx(W.kind, lang), "pHi", ...at.map((p) => `${tx(W.atPh, lang)} ${p}`)];
  const rows = AA_KEYS.map((k) => [
    `${tx(AA_PH[k].name, lang)} (${k})`,
    tx(KIND_TX[AA_PH[k].kind], lang),
    pHi(k).toFixed(2),
    ...at.map((p) => (blank ? "" : signed(chargeAt(k, p)))),
  ]);
  return { id: "bio-phi", name: tx(W.phTitle, lang), cells: [head, ...rows] };
}

function sampleName(s: Sample, lang: Lang): string {
  if (s === "mix") return tx(W.mix, lang);
  if (s === "none") return tx(W.none, lang);
  if (s === "HbA") return tx(W.healthy, lang);
  if (s === "HbS") return tx(W.sick, lang);
  if (s === "HbAS") return tx(W.carrier, lang);
  return `${tx(AA_PH[s].name, lang)} (${s})`;
}
const spotName = (k: SpotKey, lang: Lang) => `${tx(isHb(k) ? HB[k].name : AA_PH[k].name, lang)} (${k})`;
/** the charge as shown: a number for an amino acid, a sign for a hemoglobin */
const chargeText = (k: SpotKey, q: number) => (isHb(k) ? (q > 0 ? "+" : q < 0 ? "−" : "0") : signed(q));
const towardOf = (q: number) => (q > 0 ? W.cathode : q < 0 ? W.anode : W.stays);

export function GelPanel() {
  const lang = useLang();
  const ph = usePhNow();
  const { lanes: all } = usePhState();
  const run = useRunKey();
  const lanes = all[run];
  const shown = [...new Set(lanes.flatMap((s) => samplesOf(s)))];
  return (
    <div className="flex flex-col gap-2.5 px-3 pb-3" data-testid="bio-gel">
      <PhSlider label={W.buffer} />
      <div className="flex flex-col gap-1.5">
        {lanes.map((s, i) => (
          <label key={i} className="flex items-center gap-2 text-[12px]">
            <span className="w-14 shrink-0 text-(--b-ink-2)" dir="auto">
              {tx(W.lane, lang)} {i + 1}
            </span>
            <select
              value={s}
              onChange={(e) => phStore.setLane(clock.get().t, i, e.target.value as Sample)}
              className="min-w-0 flex-1 rounded-lg border border-(--b-sep) bg-(--b-field) px-2 py-1 text-[12px] text-(--b-ink)"
              data-testid={`bio-gel-lane-${i}`}
            >
              {SAMPLES[run].map((o) => (
                <option key={o} value={o}>
                  {sampleName(o, lang)}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <button
        type="button"
        onClick={() => {
          clock.seek(run === "hb" ? T_HBGEL : T_GEL);
          clock.play();
        }}
        className="flex h-8 items-center justify-center gap-1.5 rounded-full bg-[#0a84ff] text-[13px] font-semibold text-white hover:bg-[#0077ed]"
        data-testid="bio-gel-run"
      >
        <Play size={13} strokeWidth={2.6} />
        {tx(W.run, lang)}
      </button>
      <table className="w-full border-collapse text-[11.5px]">
        <thead>
          <tr className="text-(--b-soft)">
            <th className="py-1 text-start font-semibold" dir="auto">
              {tx(W.sample, lang)}
            </th>
            <th className="px-1 py-1 text-center font-semibold">pHi</th>
            <th className="px-1 py-1 text-center font-semibold" dir="auto">
              {tx(W.charge, lang)}
            </th>
            <th className="px-1 py-1 text-start font-semibold" dir="auto">
              {tx(W.goes, lang)}
            </th>
          </tr>
        </thead>
        <tbody>
          {shown.map((k) => {
            const q = chargeOf(k, ph);
            return (
              <tr key={k} className="border-t border-(--b-sep)">
                <td className="py-1 pe-1 font-medium">{k}</td>
                <td className="px-1 py-1 text-center tabular-nums">{pHiOf(k).toFixed(2)}</td>
                <td className="px-1 py-1 text-center font-semibold tabular-nums" style={{ color: qColor(q) }} dir="ltr">
                  {chargeText(k, q)}
                </td>
                <td className="px-1 py-1" dir="auto" style={{ color: qColor(q) }}>
                  {tx(towardOf(q), lang)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** the bench's results for an exam: at the buffer's pH now (blank: the charge and the way left for the students) */
export function gelOut(lang: Lang, blank: boolean) {
  const t = clock.get().t;
  const ph = Math.round(phAt(t) * 10) / 10;
  const shown = [...new Set(lanesAt(t).flatMap((s) => samplesOf(s)))];
  const head = [tx(W.sample, lang), "pHi", `${tx(W.atPh, lang)} ${ph}`, tx(W.goes, lang)];
  const rows = shown.map((k) => {
    const q = chargeOf(k, ph);
    return [spotName(k, lang), pHiOf(k).toFixed(2), blank ? "" : chargeText(k, q), blank ? "" : tx(towardOf(q), lang)];
  });
  return { id: "bio-gel", name: `${tx(W.gelTitle, lang)} — pH ${ph}`, cells: [head, ...rows] };
}

