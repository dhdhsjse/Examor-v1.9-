import type { CSSProperties, ReactNode } from "react";
import { CLAMP, FLAME, RACK, STAND, specOf, SYRINGE, type Spec } from "../catalog/glass";
import { holesOf } from "../core/gas";
import { innerR, levelAt, liquidShape, marksOf, markY, type Mark } from "../core/vessel";

// The drawings of the bench's components, in mm, with their origin at the middle of their bottom (y up is negative), as in
// the mockup: glass with a light fill, a dark outline, a back rim and a front rim, white gloss, graduations. The classes
// (d-glass, d-line…) give the three looks their colours (chemistry.css); one drawing serves all three.
// Each drawing has a back and a front: what goes into it (a pipette in a beaker, tubes in the rack, the burette in the
// clamp's jaws) is drawn between the two.

export interface Layers {
  back: ReactNode;
  front: ReactNode;
}

const f = (n: number) => Math.round(n * 100) / 100;

/** a kind's marks as ticks: at their heights, long or short, with their text */
const markTicks = (kind: string, keep: (m: Mark) => boolean = () => true) =>
  marksOf(kind)
    .filter(keep)
    .map((m) => ({ y: markY(kind, m), long: m.long, text: m.text }));

/** graduation ticks up a vertical line: at heights `ys` (mm from the bottom), `len` long, from x (to the right) */
function ticks(x: number, ys: { y: number; long?: boolean; text?: string }[], tx = x + 10): ReactNode {
  return (
    <>
      <path className="d-grad" d={ys.map((t) => `M${f(x)} ${f(-t.y)}h${t.long ? 7 : 4.5}`).join("")} />
      {ys
        .filter((t) => t.text)
        .map((t) => (
          <text key={t.y} className="d-gradtxt" x={f(tx)} y={f(-t.y + 2.3)}>
            {t.text}
          </text>
        ))}
    </>
  );
}

function beaker(s: Spec, kind: string): Layers {
  const r = s.w / 2;
  const h = s.h;
  const ry = s.w * 0.07;
  const body = `M${-r} ${-h}V-4Q${-r} 0 ${-r + 4} 0H${r - 4}Q${r} 0 ${r} -4V${-h}`;
  const marks = markTicks(kind);
  const top = marks.length ? marks[marks.length - 1].y : h * 0.8;
  return {
    back: (
      <>
        <path className="d-glass" d={`${body}Z`} />
        <path className="d-line d-rimback" d={`M${-r} ${-h}A${r} ${ry} 0 0 1 ${r} ${-h}`} />
      </>
    ),
    front: (
      <>
        <path className="d-line" d={body} />
        <path className="d-line" d={`M${-r} ${-h}A${r} ${ry} 0 0 0 ${r} ${-h}M${-r} ${-h}q-3 -1 -4.5 -4`} />
        <path className="d-gloss" d={`M${-r + 6} ${-h + 12}V${f(-h * 0.35)}`} />
        {ticks(-r + 5, marks, -r + 14)}
        <text className="d-gradtxt" x={-r + 14} y={f(-top - 4)}>
          mL
        </text>
      </>
    ),
  };
}

function erlenmeyer(s: Spec, kind: string): Layers {
  const r = s.w / 2;
  const h = s.h;
  const nr = (s.shape?.neck ?? 30) / 2;
  const nh = s.shape?.neckH ?? 35;
  const body = `M${-nr} ${-h}V${-(h - nh)}L${-r + 2} -6Q${-r} 0 ${-r + 6} 0H${r - 6}Q${r} 0 ${r - 2} -6L${nr} ${-(h - nh)}V${-h}`;
  const coneTop = h - nh;
  const marks = markTicks(kind);
  const xAt = (y: number) => -innerR(kind, y) + 3;
  return {
    back: (
      <>
        <path className="d-glass" d={`${body}Z`} />
        <path className="d-line d-rimback" d={`M${-nr - 1.5} ${-h}A${nr + 1.5} 1.8 0 0 1 ${nr + 1.5} ${-h}`} />
      </>
    ),
    front: (
      <>
        <path className="d-line" d={body} />
        <path className="d-line" d={`M${-nr - 1.5} ${-h}A${nr + 1.5} 1.8 0 0 0 ${nr + 1.5} ${-h}`} />
        <path className="d-gloss" d={`M${-nr + 3} ${-h + 6}V${-(h - nh) + 2}M${f(-r * 0.55)} ${f(-coneTop * 0.4)}L${f(-r * 0.78)} -10`} />
        {marks.map((m) => (
          <g key={m.y}>{ticks(xAt(m.y), [m], xAt(m.y) + 9)}</g>
        ))}
      </>
    ),
  };
}

function volumetric(s: Spec, kind: string): Layers {
  const R = (s.shape?.bulb ?? 60) / 2;
  const h = s.h;
  const nr = (s.shape?.neck ?? 14) / 2;
  const cy = -R * 0.95;
  const yJoin = cy - Math.sqrt(R * R - nr * nr);
  const xb = R * 0.312;
  const body = `M${-nr} ${-h}V${f(yJoin)}A${R} ${R} 0 0 0 ${f(-xb)} 0H${f(xb)}A${R} ${R} 0 0 0 ${nr} ${f(yJoin)}V${-h}`;
  const mark = -markY(kind, marksOf(kind)[0]);
  return {
    back: (
      <>
        <path className="d-glass" d={`${body}Z`} />
        <path className="d-line d-rimback" d={`M${-nr - 1} ${-h}A${nr + 1} 1.4 0 0 1 ${nr + 1} ${-h}`} />
      </>
    ),
    front: (
      <>
        <path className="d-line" d={body} />
        <path className="d-line" d={`M${-nr - 1} ${-h}A${nr + 1} 1.4 0 0 0 ${nr + 1} ${-h}`} />
        <ellipse className="d-line" cx={0} cy={f(mark)} rx={nr} ry={1.3} />
        <path className="d-gloss" d={`M${f(-R * 0.6)} ${f(cy - R * 0.25)}A${R * 0.7} ${R * 0.7} 0 0 0 ${f(-R * 0.45)} ${f(cy + R * 0.45)}`} />
        <text className="d-gradtxt" x={0} y={f(cy + 3)} textAnchor="middle">
          {s.capacity! >= 1000 ? `${s.capacity! / 1000} L` : `${s.capacity} mL`}
        </text>
      </>
    ),
  };
}

function round(s: Spec, onSurface: boolean): Layers {
  const R = s.shape?.r ?? 42;
  const nr = (s.shape?.neck ?? 28) / 2;
  const h = s.h;
  const cy = -R;
  const yJoin = cy - Math.sqrt(R * R - nr * nr);
  const body = `M${-nr} ${-h}V${f(yJoin)}A${R} ${R} 0 1 0 ${nr} ${f(yJoin)}V${-h}`;
  return {
    back: (
      <>
        {onSurface && <ellipse className="d-cork" cx={0} cy={-2} rx={R * 0.55} ry={4} />}
        <path className="d-glass" d={`${body}Z`} />
        <path className="d-line d-rimback" d={`M${-nr - 1.5} ${-h}A${nr + 1.5} 1.8 0 0 1 ${nr + 1.5} ${-h}`} />
      </>
    ),
    front: (
      <>
        <path className="d-line" d={body} />
        <path className="d-line" d={`M${-nr - 1.5} ${-h}A${nr + 1.5} 1.8 0 0 0 ${nr + 1.5} ${-h}`} />
        <path className="d-gloss" d={`M${f(-R * 0.62)} ${f(cy - R * 0.3)}A${R * 0.72} ${R * 0.72} 0 0 0 ${f(-R * 0.5)} ${f(cy + R * 0.48)}`} />
      </>
    ),
  };
}

function cylinder(s: Spec, kind: string): Layers {
  const d = s.shape?.d ?? 24;
  const r = d / 2;
  const foot = (s.shape?.foot ?? 56) / 2;
  const h = s.h;
  const tube = `M${-r} ${-h}V-8M${r} -8V${-h}`;
  const footPath = `M${-foot} 0L${-foot + 5} -8H${foot - 5}L${foot} 0Z`;
  const marks = markTicks(kind);
  return {
    back: (
      <>
        <path className="d-glass" d={`M${-r} ${-h}V-8H${r}V${-h}Z`} />
        <path className="d-line d-rimback" d={`M${-r} ${-h}A${r} 1.6 0 0 1 ${r} ${-h}`} />
      </>
    ),
    front: (
      <>
        <path className="d-glass" d={footPath} />
        <path className="d-line" d={footPath} />
        <path className="d-line" d={tube} />
        <path className="d-line" d={`M${-r} ${-h}A${r} 1.6 0 0 0 ${r} ${-h}M${-r} ${-h}q-2.5 -0.8 -3.5 -3.5`} />
        <path className="d-gloss" d={`M${-r + 3} ${-h + 10}V-18`} strokeWidth={Math.min(3, r * 0.35)} />
        {ticks(-r + 1.5, marks, r + 2.5)}
      </>
    ),
  };
}

function pipetteVol(s: Spec, kind: string): Layers {
  const L = s.h;
  const br = (s.shape?.bulb ?? 13) / 2;
  const bh = s.shape?.bulbH ?? 65;
  const lb = L * 0.38;
  const half = (side: 1 | -1) => {
    const x = (v: number) => f(side * v);
    return `L${x(2.5)} -12V${f(-(lb - 4))}C${x(2.5)} ${f(-(lb - 1))} ${x(br)} ${f(-(lb + bh * 0.15))} ${x(br)} ${f(-(lb + bh / 2))}C${x(br)} ${f(-(lb + bh * 0.85))} ${x(2.5)} ${f(-(lb + bh + 1))} ${x(2.5)} ${f(-(lb + bh + 4))}V${-L}`;
  };
  // up the left side, across the top, down the right side
  const fill = `M-1 0${half(-1)}H2.5V${f(-(lb + bh + 4))}C2.5 ${f(-(lb + bh + 1))} ${br} ${f(-(lb + bh * 0.85))} ${br} ${f(-(lb + bh / 2))}C${br} ${f(-(lb + bh * 0.15))} 2.5 ${f(-(lb - 1))} 2.5 ${f(-(lb - 4))}V-12L1 0Z`;
  return {
    back: <path className="d-glass" d={fill} />,
    front: (
      <>
        <path className="d-line" d={fill} />
        <path className="d-line" d={`M-4 ${f(-markY(kind, marksOf(kind)[0]))}H4`} />
        <path className="d-gloss" d={`M${f(-br * 0.5)} ${f(-(lb + bh * 0.3))}V${f(-(lb + bh * 0.7))}`} strokeWidth={Math.min(3, br * 0.4)} />
      </>
    ),
  };
}

function pipetteGrad(s: Spec, kind: string): Layers {
  const L = s.h;
  const R = s.w / 2;
  const body = `M-1 0L${-R} -15V${-L}H${R}V-15L1 0Z`;
  const marks = markTicks(kind, (m) => !!m.long).map((m) => ({
    ...m,
    text: m.text && Number(m.text) % 2 === 0 ? m.text : undefined,
  }));
  return {
    back: <path className="d-glass" d={body} />,
    front: (
      <>
        <path className="d-line" d={body} />
        {ticks(-R, marks, R + 1.5)}
      </>
    ),
  };
}

/** a stopcock's key (its barrel's middle at height y): across the stem when shut, along it when held open */
const stopcockKey = (y: number, open: boolean) =>
  open ? (
    <rect className="d-key" x={-3} y={-y - 15} width={6} height={30} rx={3} />
  ) : (
    <rect className="d-key" x={-15} y={-y - 3} width={30} height={6} rx={3} />
  );

function burette(s: Spec, kind: string, open: boolean): Layers {
  const L = s.h;
  const r = (s.shape?.d ?? 12) / 2;
  const top = -L;
  const tubeBottom = -110;
  const tube = `M${-r} ${top}V${tubeBottom}L-3.5 -100M${r} ${top}V${tubeBottom}L3.5 -100`;
  const tip = `M-3.5 -88V-22L-1.3 0H1.3L3.5 -22V-88`;
  const marks = markTicks(kind).map((m) => ({
    ...m,
    long: !!m.text || m.long,
  }));
  return {
    back: (
      <>
        <path className="d-glass" d={`M${-r} ${top}V${tubeBottom}L-3.5 -100H3.5L${r} ${tubeBottom}V${top}Z`} />
        <path className="d-glass" d={`${tip}Z`} />
        <path className="d-line d-rimback" d={`M${-r - 1} ${top}A${r + 1} 1.4 0 0 1 ${r + 1} ${top}`} />
      </>
    ),
    front: (
      <>
        <path className="d-line" d={tube} />
        <path className="d-line" d={tip} />
        <path className="d-line" d={`M${-r - 1} ${top}A${r + 1} 1.4 0 0 0 ${r + 1} ${top}`} />
        {/* the stopcock: its barrel and its key */}
        <rect className="d-glass" x={-5} y={-100} width={10} height={12} rx={2} />
        <rect className="d-line" x={-5} y={-100} width={10} height={12} rx={2} />
        {stopcockKey(94, open)}
        <path className="d-gloss" d={`M${-r + 2.5} ${top + 15}V${tubeBottom - 10}`} strokeWidth={2.2} />
        <path className="d-grad" d={marks.map((t) => `M${-r} ${f(-t.y)}h${t.text ? 7 : t.long ? 5 : 3}`).join("")} />
        {marks
          .filter((t) => t.text)
          .map((t) => (
            <text key={t.y} className="d-gradtxt" x={-r + 7.8} y={f(-t.y + 1.8)} style={{ fontSize: "4.6px" }}>
              {t.text}
            </text>
          ))}
      </>
    ),
  };
}

/** the separating funnel: its glass drawn round its inside (vessel.ts), 1.5 mm thick; the stopcock under the pear, the stem
 *  under it (cut slanting at its tip) */
function sepFunnel(s: Spec, kind: string, open: boolean): Layers {
  const h = s.h;
  const ys: number[] = [];
  for (let y = 106; y < h; y += 3) ys.push(y);
  ys.push(h);
  const xo = (y: number) => f(innerR(kind, y) + 1.5);
  const down = ys
    .slice()
    .reverse()
    .map((y) => `${-xo(y)} ${f(-y)}`);
  const up = ys.map((y) => `${xo(y)} ${f(-y)}`);
  const body = `M${down.join("L")}L${up.join("L")}`;
  const stem = "M-3.5 -93L-2.8 -6L2.6 0L3.5 -93";
  const rn = xo(h);
  const gloss = ys
    .filter((y) => y > 150 && y < 262)
    .map((y) => `${f(-innerR(kind, y) + 5)} ${f(-y)}`)
    .join("L");
  return {
    back: (
      <>
        <path className="d-glass" d={`${body}Z`} />
        <path className="d-glass" d={`${stem}Z`} />
        <path className="d-line d-rimback" d={`M${-rn - 1} ${-h}A${rn + 1} 1.6 0 0 1 ${rn + 1} ${-h}`} />
      </>
    ),
    front: (
      <>
        <path className="d-line" d={body} />
        <path className="d-line" d={stem} />
        <path className="d-line" d={`M${-rn - 1} ${-h}A${rn + 1} 1.6 0 0 0 ${rn + 1} ${-h}`} />
        <rect className="d-glass" x={-6} y={-107} width={12} height={14} rx={2} />
        <rect className="d-line" x={-6} y={-107} width={12} height={14} rx={2} />
        {stopcockKey(100, open)}
        {gloss && <path className="d-gloss" d={`M${gloss}`} strokeWidth={2.4} />}
      </>
    ),
  };
}

function tube(s: Spec): Layers {
  const h = s.h;
  const r = s.w / 2;
  const body = `M${-r} ${-h}V${-r}A${r} ${r} 0 0 0 ${r} ${-r}V${-h}`;
  return {
    back: (
      <>
        <path className="d-glass" d={`${body}Z`} />
        <path className="d-line d-rimback" d={`M${-r - 1} ${-h}A${r + 1} 1.4 0 0 1 ${r + 1} ${-h}`} />
      </>
    ),
    front: (
      <>
        <path className="d-line" d={body} />
        <path className="d-line" d={`M${-r - 1} ${-h}A${r + 1} 1.4 0 0 0 ${r + 1} ${-h}`} />
        <path className="d-gloss" d={`M${-r + 3} ${-h + 10}V${-r - 6}`} strokeWidth={2.4} />
      </>
    ),
  };
}

function rack(s: Spec): Layers {
  const w = s.w / 2;
  const h = s.h;
  return {
    back: (
      <>
        <rect className="d-wood" x={-w} y={-8} width={s.w} height={8} rx={2} />
        <rect className="d-wood" x={-w} y={-h} width={7} height={h} rx={2} />
        <rect className="d-wood" x={w - 7} y={-h} width={7} height={h} rx={2} />
      </>
    ),
    front: (
      <>
        <rect className="d-wood" x={-w} y={-h} width={s.w} height={11} rx={2.5} />
        {RACK.slotXs.map((x) => (
          <ellipse key={x} className="d-hole" cx={x} cy={-h + 5.5} rx={RACK.slotR - 2} ry={2} />
        ))}
      </>
    ),
  };
}

function funnel(s: Spec): Layers {
  const R = s.w / 2;
  const h = s.h;
  const body = `M${-R} ${-h}L-5 -58V-4L-3 0M3 -4V-58L${R} ${-h}`;
  return {
    back: (
      <>
        <path className="d-glass" d={`M${-R} ${-h}L-5 -58V-4L-3 0H3V-58L${R} ${-h}Z`} />
        <path className="d-line d-rimback" d={`M${-R} ${-h}A${R} 4 0 0 1 ${R} ${-h}`} />
      </>
    ),
    front: (
      <>
        <path className="d-line" d={body} />
        <path className="d-line" d={`M-3 0H3V-4M${-R} ${-h}A${R} 4 0 0 0 ${R} ${-h}`} />
        <path className="d-gloss" d={`M${f(-R * 0.6)} ${-h + 10}L-6 -64`} strokeWidth={2.4} />
      </>
    ),
  };
}

function stand(dir: 1 | -1): Layers {
  const x0 = Math.min(dir * STAND.baseFrom, dir * STAND.baseTo);
  return {
    back: (
      <>
        <rect className="d-metaldark" x={x0} y={-STAND.baseH} width={STAND.baseTo - STAND.baseFrom} height={STAND.baseH} rx={4} />
        <rect className="d-metal" x={-STAND.rodR} y={-STAND.rodTop} width={STAND.rodR * 2} height={STAND.rodTop - STAND.baseH + 2} rx={STAND.rodR} />
      </>
    ),
    front: null,
  };
}

/** a clamp, drawn round its boss; the jaws open to `gripR` (what they hold), closed on nothing */
function clamp(dir: 1 | -1, gripR: number | null): Layers {
  const g = (gripR ?? 3) + 1.5;
  const jx = CLAMP.reach;
  const bw = CLAMP.bossW / 2;
  const bh = CLAMP.bossH / 2;
  return {
    back: (
      <g transform={dir === -1 ? "scale(-1 1)" : undefined}>
        <rect className="d-metal" x={bw - 2} y={-3.5} width={jx - bw - 6} height={7} rx={3} />
        <path className="d-metal" d={`M${jx - 10} -3.5H${jx - g - 3}V-16H${jx + g + 3}V-11H${jx - g + 2}V3.5H${jx - 10}Z`} />
        <rect className="d-metaldark" x={-bw} y={-bh} width={CLAMP.bossW} height={CLAMP.bossH} rx={5} />
        <circle className="d-knob" cx={-bw - 4} cy={0} r={4} />
      </g>
    ),
    front: (
      <g transform={dir === -1 ? "scale(-1 1)" : undefined}>
        <rect className="d-rubber" x={jx - g - 6} y={-9} width={2 * g + 12} height={6} rx={3} />
        <rect className="d-rubber" x={jx - g - 6} y={4} width={2 * g + 12} height={6} rx={3} />
      </g>
    ),
  };
}

/** a reagent bottle: glass body, shoulders, neck and screw cap; the stock inside; its label (two lines) */
function bottle(s: Spec, lines: string[], liquid: string | undefined): Layers {
  const w = s.w / 2;
  const body = `M${-w} -6Q${-w} 0 ${-w + 6} 0H${w - 6}Q${w} 0 ${w} -6V-96Q${w} -112 12 -114H-12Q${-w} -112 ${-w} -96Z`;
  const neck = `M-12 -114V-126H12V-114`;
  return {
    back: (
      <>
        <path className="d-glass" d={body} />
        {liquid && (
          <path
            className="d-liq"
            style={{ "--liq": liquid } as CSSProperties}
            d={`M${-w + 2} -6Q${-w + 2} -2 ${-w + 6} -2H${w - 6}Q${w - 2} -2 ${w - 2} -6V-88H${-w + 2}Z`}
          />
        )}
      </>
    ),
    front: (
      <>
        <path className="d-line" d={body} />
        <path className="d-glass" d={`${neck}Z`} />
        <path className="d-line" d={neck} />
        <rect className="d-cap" x={-14} y={-s.h} width={28} height={s.h - 124} rx={3} />
        <rect className="d-labelbg" x={-w + 7} y={-74} width={2 * w - 14} height={40} rx={3} />
        {lines.map((l, i) => (
          <text
            key={i}
            className="d-bottletxt"
            x={0}
            y={-60 + i * 13}
            textAnchor="middle"
            style={{
              fontSize: i === 0 ? "10px" : "6.4px",
              direction: "ltr",
              unicodeBidi: "plaintext",
            }}
          >
            {l}
          </text>
        ))}
        <path className="d-gloss" d={`M${-w + 6} -90V-82M${-w + 6} -28V-14`} />
      </>
    ),
  };
}

/** the wash bottle: a soft plastic bottle, its cap and its bent nozzle */
function washBottle(s: Spec): Layers {
  const w = s.w / 2;
  const body = `M${-w} -8Q${-w} 0 ${-w + 8} 0H${w - 8}Q${w} 0 ${w} -8V-112Q${w} -124 ${w - 12} -126H${-w + 12}Q${-w} -124 ${-w} -112Z`;
  return {
    back: (
      <>
        <path className="d-plastic" d={body} />
        <path
          className="d-liq"
          style={{ "--liq": "rgb(209 230 247)" } as CSSProperties}
          d={`M${-w + 2} -8Q${-w + 2} -2 ${-w + 8} -2H${w - 8}Q${w - 2} -2 ${w - 2} -8V-86H${-w + 2}Z`}
        />
      </>
    ),
    front: (
      <>
        <path className="d-line" d={body} />
        <rect className="d-cap" x={-13} y={-140} width={26} height={14} rx={3} />
        <path className="d-line" d={`M0 -140V-${s.h - 8}Q0 -${s.h} 8 -${s.h}H24L34 -${s.h - 14}`} style={{ strokeWidth: 3 }} />
        <text className="d-bottletxt" x={0} y={-56} textAnchor="middle" style={{ fontSize: "10px" }}>
          H₂O
        </text>
      </>
    ),
  };
}

// ---- Instruments ----

/** a sensor's plug, on its top: where its cable starts (mm above the sensor's top) */
export const PLUG = 9;

function plug(h: number): ReactNode {
  return <rect className="d-plug" x={-5} y={-h - PLUG} width={10} height={PLUG + 1} rx={2.5} />;
}

function condProbe(s: Spec): Layers {
  const h = s.h;
  return {
    back: null,
    front: (
      <>
        {plug(h)}
        <rect className="d-probe-handle" x={-8} y={-h} width={16} height={68} rx={6} />
        <rect className="d-band" x={-8} y={-h + 18} width={16} height={7} />
        <rect className="d-probe-rod" x={-3.5} y={-h + 68} width={7} height={h - 68 - 24} rx={2.5} />
        <rect className="d-probe-tip" x={-8} y={-26} width={16} height={26} rx={5} />
        <path className="d-elec" d="M-3 -19v15M3 -19v15" />
      </>
    ),
  };
}

function phProbe(s: Spec): Layers {
  const h = s.h;
  return {
    back: <path className="d-glass" d={`M-5 ${-h + 22}V-12A7 7 0 1 0 5 -12V${-h + 22}Z`} />,
    front: (
      <>
        {plug(h)}
        <rect className="d-probe-dark" x={-7} y={-h} width={14} height={24} rx={4} />
        <path className="d-line" d={`M-5 ${-h + 24}V-12A7 7 0 1 0 5 -12V${-h + 24}`} />
        <path className="d-line d-thin" d={`M0 ${-h + 24}V-9`} />
        <circle className="d-liq" style={{ "--liq": "#dbe9f3" } as CSSProperties} cx={0} cy={-7} r={4.5} />
      </>
    ),
  };
}

function cell(s: Spec, L: number): Layers {
  const h = s.h;
  const gap = Math.min(12, Math.max(2, L * 5)); // half the distance between the plates, mm (drawn: 1 cm = 10 mm)
  return {
    back: <path className="d-line" d={`M${-gap} ${-h + 14}V-28M${gap} ${-h + 14}V-28`} style={{ strokeWidth: 1.6 }} />,
    front: (
      <>
        {plug(h)}
        <rect className="d-probe-dark" x={-15} y={-h} width={30} height={14} rx={4} />
        <rect className="d-plate" x={-gap - 1.6} y={-30} width={3.2} height={28} rx={0.8} />
        <rect className="d-plate" x={gap - 1.6} y={-30} width={3.2} height={28} rx={0.8} />
      </>
    ),
  };
}

function thermometer(s: Spec, T: number, from = T): Layers {
  const h = s.h;
  const y0 = 25; // -10 °C, mm from the bottom
  const y1 = h - 18; // 110 °C
  const at = (t: number) => y0 + ((y1 - y0) * (t + 10)) / 120;
  const k = (t: number) => ((at(Math.max(-10, Math.min(110, t))) - 8) / (y1 - 8)).toFixed(4);
  const tk = Array.from({ length: 13 }, (_, i) => -10 + i * 10);
  return {
    back: <path className="d-glass" d={`M-4 ${-h + 4}A4 4 0 0 1 4 ${-h + 4}V-10A6 6 0 1 1 -4 -10Z`} />,
    front: (
      <>
        {/* the column drawn full length and scaled to the reading: it glides to a new one (chemistry.css), as a real one
            catches up */}
        <path className="d-column" d={`M0 -8V${-y1}`} style={{ transform: `scaleY(${k(T)})`, "--from": k(from) } as CSSProperties} />
        <circle className="d-bulb" cx={0} cy={-6} r={4.2} />
        <path className="d-line" d={`M-4 ${-h + 4}A4 4 0 0 1 4 ${-h + 4}V-10A6 6 0 1 1 -4 -10Z`} />
        <path className="d-grad" d={tk.map((t) => `M-4 ${-at(t)}h${t % 20 === 0 ? 3.5 : 2.2}`).join("")} />
        {tk
          .filter((t) => t % 20 === 0)
          .map((t) => (
            <text key={t} className="d-gradtxt" x={5.5} y={-at(t) + 1.8} style={{ fontSize: "4.5px" }}>
              {t}
            </text>
          ))}
      </>
    ),
  };
}

/** a port of the data logger, from its axis and bottom (mm) */
export const loggerPort = (port: number) => ({
  dx: -75,
  up: 80 - (port - 1) * 16,
});

function logger(s: Spec, screen: string[]): Layers {
  const w = s.w / 2;
  return {
    back: null,
    front: (
      <>
        <rect className="d-dev d-logger" x={-w} y={-s.h} width={s.w} height={s.h} rx={12} />
        <text className="d-devtxt" x={-w + 18} y={-s.h + 12} style={{ fontSize: "6.5px", letterSpacing: "0.8px" }}>
          DATA LOGGER
        </text>
        <rect className="d-screen" x={-w + 18} y={-s.h + 17} width={s.w - 30} height={58} rx={6} />
        {screen.map((l, i) => (
          <text key={i} className="d-scrtxt" x={-w + 23} y={-s.h + 29 + i * 13} style={{ fontSize: "7.5px" }}>
            {l}
          </text>
        ))}
        {[1, 2, 3, 4].map((port) => {
          const p = loggerPort(port);
          return (
            <g key={port}>
              <circle className="d-port" cx={p.dx} cy={-p.up} r={4.5} />
              <text className="d-devtxt" x={p.dx + 7} y={-p.up + 2.4} style={{ fontSize: "6px" }}>
                {port}
              </text>
            </g>
          );
        })}
        <rect className="d-btn" x={-w + 18} y={-17} width={36} height={10} rx={5} />
        <rect className="d-btn" x={-w + 60} y={-17} width={36} height={10} rx={5} />
      </>
    ),
  };
}

function balance(s: Spec, display: string): Layers {
  return {
    back: null,
    front: (
      <>
        <rect className="d-metal" x={-6} y={-s.h + 4} width={12} height={14} />
        <rect className="d-metal" x={-68} y={-s.h} width={136} height={5} rx={2} />
        <rect className="d-dev" x={-100} y={-40} width={200} height={40} rx={8} />
        <rect className="d-screen" x={-42} y={-32} width={84} height={20} rx={4} />
        <text className="d-scrtxt" x={36} y={-17.5} textAnchor="end" style={{ fontSize: "11px" }}>
          {display}
        </text>
        <rect className="d-btn" x={56} y={-28} width={26} height={12} rx={6} />
        <text className="d-devtxt" x={69} y={-19.8} textAnchor="middle" style={{ fontSize: "5.5px" }}>
          T
        </text>
      </>
    ),
  };
}

function jar(s: Spec, label: string, color: string): Layers {
  const w = s.w / 2;
  const grains = Array.from({ length: 22 }, (_, i) => ({
    x: -w + 6 + ((i * 37) % (2 * w - 12)),
    y: -4 - ((i * 13) % 26),
  }));
  return {
    back: (
      <>
        <rect className="d-glass" x={-w} y={-72} width={s.w} height={72} rx={8} />
        {grains.map((g, i) => (
          <circle key={i} cx={g.x} cy={g.y} r={2.6} style={{ fill: color }} className="d-grain" />
        ))}
      </>
    ),
    front: (
      <>
        <rect className="d-line" x={-w} y={-72} width={s.w} height={72} rx={8} />
        <rect className="d-cap" x={-w + 2} y={-s.h} width={s.w - 4} height={18} rx={4} />
        <rect className="d-labelbg" x={-w + 8} y={-60} width={s.w - 16} height={24} rx={3} />
        <text
          className="d-bottletxt"
          x={0}
          y={-44.5}
          textAnchor="middle"
          style={{
            fontSize: label.length > 7 ? "6.8px" : "9px",
            direction: "ltr",
            unicodeBidi: "plaintext",
          }}
        >
          {label}
        </text>
      </>
    ),
  };
}

/** an indicator's dropper bottle: a small brown bottle, its dropper and rubber bulb */
function dropper(s: Spec, color: string | undefined): Layers {
  const w = s.w / 2;
  const body = `M${-w} -5Q${-w} 0 ${-w + 5} 0H${w - 5}Q${w} 0 ${w} -5V-50Q${w} -58 ${w - 8} -60H${-w + 8}Q${-w} -58 ${-w} -50Z`;
  return {
    back: (
      <>
        <path className="d-amber" d={body} />
        {color && (
          <path
            className="d-liq"
            style={{ "--liq": color } as CSSProperties}
            d={`M${-w + 2} -5Q${-w + 2} -2 ${-w + 5} -2H${w - 5}Q${w - 2} -2 ${w - 2} -5V-34H${-w + 2}Z`}
          />
        )}
      </>
    ),
    front: (
      <>
        <path className="d-line" d={body} />
        <rect className="d-cap" x={-9} y={-70} width={18} height={10} rx={2} />
        <path className="d-bulb-rubber" d={`M-6 -70C-8 -82 -6 ${-s.h} 0 ${-s.h}C6 ${-s.h} 8 -82 6 -70Z`} />
      </>
    ),
  };
}

function boat(s: Spec): Layers {
  const w = s.w / 2;
  const d = `M${-w} ${-s.h}L${-w + 9} 0H${w - 9}L${w} ${-s.h}`;
  return {
    back: <path className="d-plastic" d={`${d}Z`} />,
    front: <path className="d-line" d={d} />,
  };
}

export interface DrawOptions {
  dir: 1 | -1;
  /** the radius the clamp's jaws close on (a clamp), null when they hold nothing */
  gripR?: number | null;
  /** standing on a surface (the round-bottom flask's cork ring) */
  onSurface?: boolean;
  /** the liquid in it: its level (mm from the bottom) and its colour */
  liquid?: { level: number; color: string };
  /** a bottle's label */
  bottleLines?: string[];
  /** the colour of what a bottle holds */
  stock?: string;
  /** grains of solid at the bottom: their colour and how much (g) */
  solids?: { color: string; g: number; dissolving?: boolean }[];
  /** a solid dissolving: streaks of it rising from the floor (its colour); `flash`: dissolved at once (instant mixing), its
   *  grains seen fading on the floor, once */
  dissolving?: { color: string; flash?: boolean; key?: number };
  /** a conductance cell's plate distance, cm */
  cellL?: number;
  /** a thermometer's temperature, °C */
  temp?: number;
  /** a data logger's screen (one line a channel) */
  screen?: string[];
  /** a balance's display */
  display?: string;
  /** a jar's label and its solid's colour */
  jarLabel?: string;
  jarColor?: string;
  /** a hot plate, a water bath or a stirrer: on or off, its set temperature; a burner: lit or not, its air hole open */
  device?: { on: boolean; T?: number; V?: number; air?: boolean };
  /** a tripod over a lit burner: its gauze glowing */
  hot?: boolean;
  /** a burner: the colour its flame takes from a sample held in it (flame tests) */
  flameTint?: string;
  /** a wire loop: the colour of what it took up */
  loopTint?: string;
  /** a glass rod being stirred with (once) */
  stirred?: number;
  /** an ion-migration strip: its coloured spots (from its middle, mm; their half-width; their colour) */
  spots?: { x: number; spread: number; color: string }[];
  /** glassware on a stirrer: its stir bar lies on its floor; the stirrer on, it turns (and the liquid circles) */
  stirBar?: boolean;
  stirring?: boolean;
  /** a stopper: the inner radius of the neck it is in, mm */
  neckR?: number;
  /** the gas syringe: the gas in it, mL; gas coming into it (puffs drift from its nozzle to its piston) */
  syringeML?: number;
  filling?: boolean;
  /** a tube upside down over water: the height of the gas at its (closed) end, mm from that end (drawn turned over) */
  gasPocket?: number;
  /** a strip of pH paper: the colour it took */
  paper?: string;
  /** a wooden splint: burning, glowing or out */
  splint?: "lit" | "glowing" | "out";
  /** a meter's display */
  meterText?: string;
  /** an electrode: what has deposited on it (g by metal) */
  coat?: Record<string, number>;
  /** realistic mixing: what is not mixed in yet, its colour and its share of the liquid */
  plume?: { color: string; share: number };
  /** the distillation set-up: drops running to its outlet and falling from it; a reflux condenser: drops running down it */
  dripping?: boolean;
  /** a burette's or a separating funnel's stopcock held open */
  open?: boolean;
  /** a pipette just emptied: the level it was at (its liquid sinks from there, once), and the how-manieth time */
  draining?: { from: number; n: number };
  /** its liquid warmer (0–1) or colder (−1–0) than the room, away from any heater: what reacted in it warmed or cooled it
   *  (a warm glow along the glass and heat rippling up, or a cool one) */
  warmth?: number;
  /** its liquid cooling down: a warm one's heat rising off its surface */
  cooling?: boolean;
  /** its liquid just turned colour (an indicator): the new colour, and the how-manieth time (a ring of it spreads once) */
  turned?: { color: string; n: number };
  /** a precipitate forming as a gas bubbles through (limewater turning milky): billows of it, in its colour */
  billow?: string;
  /** a thermometer: the reading it showed last (drawn anew, its column moves from there) */
  tempFrom?: number;
  /** a warm liquid's vapour inside the glass: how much (0–1.4, by its temperature, more when boiling), and whether it
   *  cannot get out (closed, under a condenser: much of it condenses on the walls) */
  vapour?: { amount: number; closed: boolean };
  /** a precipitate forming: its colour, and the how-manieth time (a new one replays its flakes falling) */
  forming?: { color: string; n: number };
  /** two layers (layers.ts): the lower one, its top's height (mm) and colour; `liquid` is then the upper one's; which one
   *  is the organic layer (white in the exam look) */
  under?: { level: number; color: string; organic: "top" | "bottom"; cloud?: number };
}

/** grains of solid on the floor of glassware */
function grains(kind: string, solids: DrawOptions["solids"]): ReactNode {
  if (!solids?.length) return null;
  const floor = levelAt(kind, 0.0001);
  const out: ReactNode[] = [];
  let k = 0;
  for (const s of solids) {
    const n = Math.min(40, 3 + Math.round(s.g * 4));
    for (let i = 0; i < n; i++, k++) {
      const y = floor + 1.6 + ((k * 7) % 9) * 0.9;
      const r = Math.max(1, innerR(kind, y) - 2.5);
      const x = -r + (((k * 53) % 100) / 100) * 2 * r;
      out.push(
        <circle
          key={k}
          className={s.dissolving ? "d-grain d-dissolve" : "d-grain"}
          cx={Math.round(x * 10) / 10}
          cy={-Math.round(y * 10) / 10}
          r={1.5}
          style={{ fill: s.color, "--delay": `${(-(k % 7) * 0.23).toFixed(2)}s` } as CSSProperties}
        />,
      );
    }
  }
  return <>{out}</>;
}

/** a pipette emptying: the liquid it held over its new level sinks down to it (once), and what comes out swirls from its
 *  tip */
function drained(kind: string, level: number, d: { from: number; n: number }, color: string): Layers | null {
  const band = liquidShape(kind, d.from, level);
  if (!band || d.from - level < 0.5) return null;
  const st = { "--liq": color } as CSSProperties;
  return {
    back: <path key={d.n} className="d-liq d-drain" style={st} d={band.d} />,
    front: (
      <g key={d.n}>
        {[0, 1].map((k) => (
          <ellipse key={k} className="d-outflow" cx={0} cy={-1} rx={2.2} ry={1.2} style={{ "--delay": `${k * 0.45}s` } as CSSProperties} />
        ))}
      </g>
    ),
  };
}

/** a warm liquid's vapour inside the glass: faint wisps rising from its surface into the space over it (narrowing with the
 *  glass), and drops condensing on the walls over it and sliding back down (many when the vapour cannot get out) */
function vapourInside(kind: string, level: number, v: { amount: number; closed: boolean }): ReactNode {
  const top = specOf(kind).h - 3;
  const space = top - level;
  if (space < 8 || v.amount <= 0) return null;
  const n = Math.max(1, Math.min(5, Math.round(1 + v.amount * 3)));
  const rise = Math.min(space - 6, 30 + v.amount * 25);
  const wisps = Array.from({ length: n }, (_, k) => {
    const y = level + 1.5;
    const w = Math.min(innerR(kind, y), innerR(kind, y + rise)) * 0.55;
    const x = -w + (((k * 47) % 100) / 100) * 2 * w;
    const dur = 1.8 + ((k * 7) % 5) / 4;
    const sway = k % 2 ? 2.5 : -2.5;
    return (
      <path
        key={`w${k}`}
        className="d-steam d-vap"
        d={`M${f(x)} ${f(-y)}c${sway} -4 ${-sway} -8 0 -12`}
        style={
          {
            "--rise": `${f(-rise)}px`,
            "--dur": `${dur}s`,
            "--delay": `${(-((k * 0.53) % dur)).toFixed(2)}s`,
            "--peak": 0.2 + v.amount * 0.25,
          } as CSSProperties
        }
      />
    );
  });
  // drops on the walls: between just over the liquid and as high as the vapour gets
  const nd = v.closed ? Math.min(8, 3 + Math.round(v.amount * 4)) : v.amount > 0.35 ? 2 : 0;
  const drops = Array.from({ length: nd }, (_, k) => {
    const side = k % 2 ? 1 : -1;
    const y1 = level + 4 + (((k * 37) % 100) / 100) * Math.max(2, Math.min(space - 6, 60));
    const y2 = Math.max(level + 1, y1 - 7 - (k % 3) * 3);
    const x1 = side * (innerR(kind, y1) - 1.3);
    const x2 = side * (innerR(kind, y2) - 1.3);
    return runDrop(k + 100, x1, -y1, x2 - x1, y1 - y2, 2.2 + ((k * 3) % 5) * 0.35, k * 0.55, 1.1);
  });
  return (
    <>
      {wisps}
      {drops}
    </>
  );
}

/** a solid dissolving: streaks of the solution it makes rising from the floor and fading (refraction, or its colour); dissolved
 *  at once, its grains seen on the floor, shrinking and fading, once */
function dissolvingSolid(kind: string, level: number, d: { color: string; flash?: boolean; key?: number }): ReactNode {
  const floor = levelAt(kind, 0.0001) + 1.5;
  const depth = level - floor;
  if (depth < 4) return null;
  const r = innerR(kind, floor + 2) - 3;
  const streaks = [0, 1, 2, 3].map((k) => {
    const x = (((k * 41) % 100) / 100 - 0.5) * r * 1.4;
    return (
      <path
        key={`s${k}`}
        className={d.flash ? "d-schlieren d-once" : "d-schlieren"}
        d={`M${f(x)} ${f(-floor - 1)}c2 -3 -2 -6 0 -9s2 -6 0 -9`}
        style={
          {
            "--sol": d.color,
            "--rise": `${f(-Math.min(depth * 0.6, 30))}px`,
            "--dur": `${(1.8 + k * 0.35).toFixed(2)}s`,
            "--delay": `${d.flash ? (k * 0.15).toFixed(2) : (-k * 0.6).toFixed(2)}s`,
          } as CSSProperties
        }
      />
    );
  });
  const ghosts = d.flash
    ? Array.from({ length: 10 }, (_, k) => {
        const x = -r + (((k * 53) % 100) / 100) * 2 * r;
        return (
          <circle
            key={`g${k}`}
            className="d-ghostgrain"
            cx={f(x)}
            cy={f(-floor - 0.5 - (k % 3) * 0.9)}
            r={1.5}
            style={{ fill: d.color } as CSSProperties}
          />
        );
      })
    : null;
  return (
    <g key={d.key}>
      {ghosts}
      {streaks}
    </g>
  );
}

/** a precipitate forming where a gas bubbles in (limewater turning milky): soft clouds of it swelling up from the bottom and
 *  spreading through the liquid, fading as they mix in */
function billows(kind: string, level: number, color: string): ReactNode {
  const floor = levelAt(kind, 0.0001) + 2;
  const depth = level - floor;
  if (depth < 5) return null;
  return (
    <>
      {[0, 1, 2, 3].map((k) => {
        const r = Math.max(2, Math.min(innerR(kind, floor + 2), 14) * (0.35 + (k % 2) * 0.15));
        const x = (((k * 37) % 100) / 100 - 0.5) * innerR(kind, floor + 2) * 0.6;
        return (
          <ellipse
            key={k}
            className="d-billow"
            cx={f(x)}
            cy={f(-floor - r * 0.6)}
            rx={f(r)}
            ry={f(r * 0.7)}
            style={
              {
                "--ppt": color,
                "--up": `${f(-depth * 0.6)}px`,
                "--dur": `${(2.4 + k * 0.35).toFixed(2)}s`,
                "--delay": `${(-k * 0.75).toFixed(2)}s`,
              } as CSSProperties
            }
          />
        );
      })}
    </>
  );
}

/** a precipitate forming: flakes appearing in the upper part of the liquid and drifting down to the floor (twice, then gone:
 *  the grains on the floor and the clouded liquid stay) */
function flakes(kind: string, level: number, forming: { color: string; n: number }): ReactNode {
  const floor = levelAt(kind, 0.0001) + 1.5;
  const depth = level - floor;
  if (depth < 4) return null;
  const rFloor = innerR(kind, floor + 1);
  return (
    <g key={forming.n}>
      {Array.from({ length: 12 }, (_, k) => {
        const y0 = level - 1.5 - (((k * 29) % 45) / 100) * depth;
        const r = Math.max(1, Math.min(innerR(kind, y0), rFloor) - 2.5);
        const x = -r + (((k * 53) % 100) / 100) * 2 * r;
        return (
          <circle
            key={k}
            className="d-flake"
            cx={f(x)}
            cy={f(-y0)}
            r={1 + (k % 3) * 0.4}
            style={
              {
                "--ppt": forming.color,
                "--fall": `${f(y0 - floor)}px`,
                "--dur": `${(1.5 + ((k * 7) % 6) * 0.22).toFixed(2)}s`,
                "--delay": `${((k * 0.17) % 0.9).toFixed(2)}s`,
              } as CSSProperties
            }
          />
        );
      })}
    </g>
  );
}

/** the liquid drawn inside glassware: behind what goes into it, then a light veil in front of it; solids on its floor */
function withLiquid(
  kind: string,
  lay: Layers,
  liquid: DrawOptions["liquid"],
  solids?: DrawOptions["solids"],
  pocket?: number,
  under?: DrawOptions["under"],
): Layers {
  const shape = liquid && liquidShape(kind, liquid.level);
  const gas = pocket !== undefined ? liquidShape(kind, pocket) : null;
  const g = grains(kind, solids);
  if (!liquid || !shape)
    return g
      ? {
          back: (
            <>
              {lay.back}
              {g}
            </>
          ),
          front: lay.front,
        }
      : lay;
  const st = { "--liq": liquid.color } as CSSProperties;
  const y = -Math.round(liquid.level * 100) / 100;
  // two layers: the lower one over the whole, its surface the line between them; the upper one's veil only above it
  const low = under && under.level < liquid.level - 0.3 ? liquidShape(kind, under.level) : null;
  const lowSt = low && ({ "--liq": under!.color } as CSSProperties);
  const band = low ? liquidShape(kind, liquid.level, under!.level) : null;
  return {
    back: (
      <>
        {lay.back}
        <path className={low && under!.organic === "top" ? "d-liq d-org" : "d-liq"} style={st} d={shape.d} />
        {low && (
          <>
            <path className={under!.organic === "bottom" ? "d-liq d-org" : "d-liq"} style={lowSt!} d={low.d} />
            <ellipse
              className="d-liq-top d-interface"
              style={{ ...lowSt!, opacity: 1 - Math.min(1, under!.cloud ?? 0) }}
              cx={0}
              cy={-Math.round(under!.level * 100) / 100}
              rx={low.r}
              ry={Math.min(2.4, low.r * 0.16)}
            />
          </>
        )}
        {pocket !== undefined ? (
          gas && <path className="d-gaspocket" d={gas.d} />
        ) : (
          <ellipse className="d-liq-top" style={st} cx={0} cy={y} rx={shape.r} ry={Math.min(2.4, shape.r * 0.16)} />
        )}
        {/* the solids on the floor: over the liquid (it would hide them), under its front veil (they show through it) */}
        {g}
      </>
    ),
    front: (
      <>
        {low ? (
          <>
            <path className="d-liq-front" style={lowSt!} d={low.d} />
            {band && <path className="d-liq-front" style={st} d={band.d} />}
          </>
        ) : (
          <path className="d-liq-front" style={st} d={shape.d} />
        )}
        {lay.front}
      </>
    ),
  };
}

/** A component's drawing (in its own frame: origin at its bottom's middle, standing up). */
export function drawItem(kind: string, o: DrawOptions): Layers {
  let lay = withLiquid(kind, shapeOf(kind, o), o.liquid, o.solids, o.gasPocket, o.under);
  if (o.draining) {
    const dr = drained(kind, o.liquid?.level ?? 0, o.draining, o.liquid?.color ?? "#cfe6f8");
    if (dr)
      lay = {
        back: (
          <>
            {lay.back}
            {dr.back}
          </>
        ),
        front: (
          <>
            {dr.front}
            {lay.front}
          </>
        ),
      };
  }
  if (o.vapour && o.liquid) {
    const vp = vapourInside(kind, o.liquid.level, o.vapour);
    if (vp)
      lay = {
        back: (
          <>
            {lay.back}
            {vp}
          </>
        ),
        front: lay.front,
      };
  }
  if (o.warmth && o.liquid && o.liquid.level > 3) {
    const shape = liquidShape(kind, o.liquid.level);
    const floor = levelAt(kind, 0.0001);
    const depth = o.liquid.level - floor;
    const warm = o.warmth > 0;
    const amt = Math.min(1, Math.abs(o.warmth));
    if (shape)
      lay = {
        back: lay.back,
        front: (
          <>
            {lay.front}
            <path className={warm ? "d-warmglow" : "d-coldglow"} style={{ "--amt": (0.25 + amt * 0.5).toFixed(2) } as CSSProperties} d={shape.d} />
            {/* cooling down: its heat rising off the surface (within the glass) */}
            {warm &&
              o.cooling &&
              [0, 1, 2].map((k) => {
                const top = specOf(kind).h - 4;
                const y = o.liquid!.level + 1.5;
                if (top - y < 6) return null;
                const r = Math.min(innerR(kind, y), innerR(kind, top)) * 0.55;
                return (
                  <path
                    key={`out${k}`}
                    className="d-heatwave d-heatout"
                    d={`M${f(-r + k * r)} ${f(-y)}c2 -3 -2 -6 0 -9`}
                    style={
                      {
                        "--rise": `${f(-Math.min(top - y - 2, 28))}px`,
                        "--dur": `${(1.6 + k * 0.3).toFixed(1)}s`,
                        "--delay": `${(-k * 0.5).toFixed(1)}s`,
                        "--peak": (0.25 + amt * 0.35).toFixed(2),
                      } as CSSProperties
                    }
                  />
                );
              })}
            {/* cold: dew forming on the outside of the glass, under the liquid's level, some drops trickling down */}
            {!warm &&
              Array.from({ length: Math.round(3 + amt * 7) }, (_, k) => {
                const side = k % 2 ? 1 : -1;
                const y = floor + 3 + (((k * 37) % 100) / 100) * Math.max(2, depth - 5);
                const x = side * (innerR(kind, y) + 2.2);
                const slide = k % 3 === 0;
                return (
                  <circle
                    key={`dew${k}`}
                    className={slide ? "d-dew d-dew-run" : "d-dew"}
                    cx={f(x)}
                    cy={f(-y)}
                    r={0.7 + (k % 3) * 0.25}
                    style={{ "--run": `${f(Math.min(10, y - floor))}px`, "--delay": `${(-k * 0.7).toFixed(1)}s` } as CSSProperties}
                  />
                );
              })}
            {warm &&
              depth > 8 &&
              [0, 1, 2].slice(0, 1 + Math.round(amt * 2)).map((k) => {
                const y = floor + 3;
                const r = Math.min(innerR(kind, y), innerR(kind, floor + depth * 0.7)) * 0.6;
                const x = -r + k * r;
                return (
                  <path
                    key={k}
                    className="d-heatwave"
                    d={`M${f(x)} ${f(-y)}c2 -3 -2 -6 0 -9`}
                    style={
                      {
                        "--rise": `${f(-depth * 0.65)}px`,
                        "--dur": `${(1.8 + k * 0.4).toFixed(1)}s`,
                        "--delay": `${(-k * 0.6).toFixed(1)}s`,
                        "--peak": (0.3 + amt * 0.4).toFixed(2),
                      } as CSSProperties
                    }
                  />
                );
              })}
          </>
        ),
      };
  }
  if (o.turned && o.liquid && o.liquid.level > 2) {
    // a ring of the new colour spreading over the surface (over the liquid's front)
    const top = o.liquid.level;
    const r = innerR(kind, Math.max(1, top - 0.5));
    lay = {
      back: lay.back,
      front: (
        <>
          {lay.front}
          <ellipse
            key={o.turned.n}
            className="d-turn"
            style={{ "--liq": o.turned.color } as CSSProperties}
            cx={0}
            cy={f(-top)}
            rx={f(r * 0.9)}
            ry={f(Math.min(2.4, r * 0.16))}
          />
        </>
      ),
    };
  }
  if (o.dissolving && o.liquid) {
    const ds = dissolvingSolid(kind, o.liquid.level, o.dissolving);
    if (ds)
      lay = {
        back: (
          <>
            {lay.back}
            {ds}
          </>
        ),
        front: lay.front,
      };
  }
  if (o.billow && o.liquid) {
    const bl = billows(kind, o.liquid.level, o.billow);
    if (bl)
      lay = {
        back: (
          <>
            {lay.back}
            {bl}
          </>
        ),
        front: lay.front,
      };
  }
  if (o.forming && o.liquid) {
    const fl = flakes(kind, o.liquid.level, o.forming);
    if (fl)
      lay = {
        back: (
          <>
            {lay.back}
            {fl}
          </>
        ),
        front: lay.front,
      };
  }
  if (o.plume && o.liquid && o.liquid.level > 2) {
    // a cloud near the surface, as wide as the share not mixed in yet (drawn over the liquid's front)
    const top = o.liquid.level;
    const r = innerR(kind, Math.max(1, top - 1));
    const rx = Math.max(4, r * Math.min(0.9, 0.35 + o.plume.share * 6));
    const ry = Math.max(1.6, Math.min(top * 0.45, 3 + o.plume.share * 60));
    const front = lay.front;
    lay = {
      back: lay.back,
      front: (
        <>
          {front}
          <ellipse className="d-plume" style={{ "--liq": o.plume.color } as CSSProperties} cx={r * 0.15} cy={-(top - ry - 0.5)} rx={rx} ry={ry} />
        </>
      ),
    };
  }
  if (!o.stirBar && !o.stirring) return lay;
  // the stir bar on its floor (turning: seen from the side, its length goes as |cos| of its angle); the liquid over it
  // circles (two faint dashed rings going round)
  const y = levelAt(kind, 0.0001) + 2.2;
  const r = Math.min(12, Math.max(4, innerR(kind, y) * 0.45));
  const top = o.liquid?.level ?? 0;
  const rings = o.stirring && top > y + 8 ? [0.35, 0.7].map((k) => y + 4 + (top - y - 6) * k) : [];
  return {
    back: (
      <>
        {lay.back}
        <g transform={`translate(0 ${-y})`}>
          <rect className={o.stirring ? "d-stir spinning" : "d-stir"} x={-r} y={-2.2} width={2 * r} height={4.4} rx={2.2} />
        </g>
        {rings.map((h, k) => {
          const rx = innerR(kind, h) * 0.72;
          return (
            <ellipse
              key={k}
              className="d-swirl"
              cx={0}
              cy={f(-h)}
              rx={f(rx)}
              ry={f(Math.min(3, rx * 0.14))}
              style={{ "--dur": `${0.7 + k * 0.35}s` } as CSSProperties}
            />
          );
        })}
      </>
    ),
    front: lay.front,
  };
}

// ---- What heats, cools and stirs ----

function hotPlate(s: Spec, dev: DrawOptions["device"]): Layers {
  const on = !!dev?.on;
  // how hot it is set (0 at 25 °C, 1 at 275 °C and over): the plate's colour, its glow, its shimmer
  const heat = on ? Math.min(1, Math.max(0, ((dev?.T ?? 60) - 25) / 250)) : 0;
  const mixC = (a: number, b: number) => Math.round(a + (b - a) * Math.pow(heat, 0.7));
  const hotColor = `rgb(${mixC(243, 224)}, ${mixC(179, 69)}, ${mixC(138, 44)})`;
  return {
    back: null,
    front: (
      <>
        <rect className="d-dev" x={-s.w / 2} y={-32} width={s.w} height={32} rx={8} />
        {/* one plate, its colour warming up (or cooling down) over a few seconds when switched (chemistry.css) */}
        <rect
          className={on ? "d-hotplate on" : "d-hotplate"}
          style={{ "--heat": hotColor } as CSSProperties}
          x={-76}
          y={-s.h}
          width={152}
          height={10}
          rx={4}
        />
        {on && (
          <>
            <ellipse className="d-plateglow" cx={0} cy={-s.h} rx={78} ry={5} style={{ "--glow": (0.18 + heat * 0.35).toFixed(2) } as CSSProperties} />
          </>
        )}
        <circle className="d-knob" cx={-58} cy={-16} r={7} />
        <path className="d-knob-mark" d={`M-58 -16L${on ? -53 : -58} ${on ? -21 : -23}`} />
        <rect className="d-screen" x={-30} y={-24} width={48} height={14} rx={3} />
        <text className="d-scrtxt" x={-6} y={-14} textAnchor="middle" style={{ fontSize: "8px" }}>
          {on ? `${Math.round(dev?.T ?? 60)} °C` : "—"}
        </text>
        <circle className={on ? "d-led-hot" : "d-led-off"} cx={60} cy={-16} r={3.5} />
      </>
    ),
  };
}

function stirrer(s: Spec, dev: DrawOptions["device"]): Layers {
  const on = !!dev?.on;
  return {
    back: null,
    front: (
      <>
        <rect className="d-dev" x={-s.w / 2} y={-36} width={s.w} height={36} rx={9} />
        <rect className="d-plate" x={-90} y={-s.h} width={180} height={10} rx={4} />
        <circle className="d-knob" cx={-72} cy={-18} r={7.5} />
        <path className="d-knob-mark" d={`M-72 -18L${on ? -67 : -72} ${on ? -23 : -25}`} />
        <rect className="d-screen" x={-44} y={-26} width={52} height={16} rx={4} />
        <text className="d-scrtxt" x={-18} y={-15} textAnchor="middle" style={{ fontSize: "8px" }}>
          {on ? "400 rpm" : "0 rpm"}
        </text>
        <circle className={on ? "d-led-on" : "d-led-off"} cx={84} cy={-18} r={3.5} />
      </>
    ),
  };
}

function bath(s: Spec, kind: string, dev: DrawOptions["device"]): Layers {
  const w = s.w / 2;
  const ice = kind === "ice-bath";
  const water = -(s.h - 20);
  const cubes = ice ? [-90, -52, -10, 34, 76].map((x, i) => ({ x, y: water + 3 + (i % 2) * 4 })) : [];
  // heating (a water bath that is on): how hot it is set (0 at 25 °C, 1 at 100 °C), its water's warm tint, its heater's coil
  const on = !ice && !!dev?.on;
  const heat = on ? Math.min(1, Math.max(0, ((dev?.T ?? 40) - 25) / 75)) : 0;
  const tint = (a: number, b: number) => Math.round(a + (b - a) * heat * 0.6);
  const warm = `rgb(${tint(207, 246)}, ${tint(230, 214)}, ${tint(248, 198)})`;
  const coilFrom = -w + 14;
  const coilTo = w - 76;
  const coil = `M${coilFrom} -9${Array.from({ length: Math.floor((coilTo - coilFrom) / 8) }, () => "q2 -4 4 0t4 0").join("")}`;
  // hot (from about 60 °C): bubbles rising from the heater, steam over the water (more the hotter)
  const hot = Math.max(0, (heat - 0.4) / 0.6);
  const nb = hot > 0 ? Math.round(2 + hot * 6) : 0;
  return {
    back: (
      <>
        <rect className="d-tank" x={-w} y={-s.h} width={s.w} height={s.h} rx={6} />
        <rect
          className={on ? "d-bathwater on" : "d-bathwater"}
          style={{ "--warm": warm } as CSSProperties}
          x={-w + 4}
          y={water}
          width={s.w - 8}
          height={-water - 4}
          rx={3}
        />
        {!ice && (
          <path
            className={on ? "d-coil on" : "d-coil"}
            style={{ "--glow": (0.5 + heat * 0.5).toFixed(2), strokeDasharray: "none" } as CSSProperties}
            d={coil}
          />
        )}
      </>
    ),
    front: (
      <>
        <rect className="d-bathwater-front" x={-w + 4} y={water} width={s.w - 8} height={-water - 4} rx={3} />
        {Array.from({ length: nb }, (_, k) => {
          const x = coilFrom + 4 + (((k * 41) % 100) / 100) * (coilTo - coilFrom - 8);
          const dur = 1.6 + ((k * 7) % 5) * 0.25;
          return (
            <circle
              key={`b${k}`}
              className="d-bubble"
              cx={f(x)}
              cy={-11}
              r={0.9 + (k % 3) * 0.4}
              style={{ "--rise": `${f(water + 11)}px`, "--dur": `${dur}s`, "--delay": `${(-((k * 0.53) % dur)).toFixed(2)}s` } as CSSProperties}
            />
          );
        })}
        {hot > 0 &&
          [0, 1, 2, 3].map((k) => {
            const dur = 2.2 + k * 0.3;
            return (
              <path
                key={`s${k}`}
                className="d-steam d-vap"
                d={`M${f(-w + 30 + k * ((s.w - 100) / 3))} ${f(water - 1)}c2.5 -4 -2.5 -8 0 -12`}
                style={
                  {
                    "--rise": "-6px",
                    "--dur": `${dur}s`,
                    "--delay": `${(-k * 0.61).toFixed(2)}s`,
                    "--peak": (0.2 + hot * 0.3).toFixed(2),
                  } as CSSProperties
                }
              />
            );
          })}
        {/* the ice bobbing in the water (each out of step), a low cold mist drifting along its surface */}
        {cubes.map((c, i) => (
          <g
            key={i}
            className="d-icebob"
            style={{ "--dur": `${(2.4 + (i % 3) * 0.5).toFixed(1)}s`, "--delay": `${(-i * 0.7).toFixed(1)}s` } as CSSProperties}
          >
            <rect
              className="d-ice"
              x={c.x}
              y={c.y - 9}
              width={16}
              height={13}
              rx={3}
              transform={`rotate(${(i % 3) * 9 - 9} ${c.x + 8} ${c.y - 3})`}
            />
          </g>
        ))}
        {ice &&
          [0, 1, 2, 3].map((k) => (
            <path
              key={`m${k}`}
              className="d-coldmist"
              d={`M${-w + 20 + k * ((s.w - 70) / 3)} ${water - 2}c6 -2 12 1 18 -1`}
              style={
                { "--dx": `${k % 2 ? 14 : -14}px`, "--dur": `${(3 + k * 0.4).toFixed(1)}s`, "--delay": `${(-k * 0.9).toFixed(1)}s` } as CSSProperties
              }
            />
          ))}
        <rect className="d-line" x={-w} y={-s.h} width={s.w} height={s.h} rx={6} />
        {!ice && (
          <>
            <rect className="d-dev" x={w - 64} y={-24} width={58} height={18} rx={4} />
            <text className="d-scrtxt" x={w - 35} y={-12} textAnchor="middle" style={{ fontSize: "8px" }}>
              {dev?.on ? `${Math.round(dev?.T ?? 40)} °C` : "—"}
            </text>
          </>
        )}
      </>
    ),
  };
}

// ---- Gases ----

/** where a stopper's holes are, mm from its axis */
export const stopperHoles = (kind: string, neckR = 10): number[] =>
  holesOf(kind) === 2 ? [-(neckR + 2.5) * 0.42, (neckR + 2.5) * 0.42] : holesOf(kind) === 1 ? [0] : [];

function stopper(s: Spec, kind: string, neckR = 10): Layers {
  const rb = Math.max(4, neckR - 0.5);
  const rt = neckR + 2.5;
  const h = s.h;
  return {
    back: null,
    front: (
      <>
        <path className="d-stopper" d={`M${-rb} 0L${-rt} ${-h}H${rt}L${rb} 0Z`} />
        {stopperHoles(kind, neckR).map((x) => (
          <ellipse key={x} className="d-hole" cx={x} cy={-h} rx={1.8} ry={0.9} />
        ))}
      </>
    ),
  };
}

/** the gas syringe's inlet (its nozzle's end), from its axis */
export const syringeInlet = (s: Spec) => ({ dx: -s.w / 2 + 4, up: SYRINGE.axis });

function syringe(s: Spec, mL: number, filling: boolean): Layers {
  const x0 = -s.w / 2 + 24; // the 0 mark
  const L = SYRINGE.length;
  const y = -SYRINGE.axis;
  const r = 11;
  const at = (v: number) => x0 + (Math.min(SYRINGE.mL, Math.max(0, v)) / SYRINGE.mL) * L;
  const px = at(mL);
  const marks = Array.from({ length: SYRINGE.mL / 5 + 1 }, (_, k) => k * 5);
  return {
    back: (
      <>
        <path className="d-glass" d={`M${x0 - 4} ${y - r}H${x0 + L + 8}V${y + r}H${x0 - 4}Z`} />
        {mL > 0.05 && <rect className="d-gasfill" x={x0} y={y - r + 1.5} width={px - x0} height={2 * r - 3} />}
        {/* gas coming in: puffs from the nozzle drifting to the piston, spreading as they go */}
        {filling &&
          px - x0 > 8 &&
          [0, 1, 2, 3].map((k) => (
            <circle
              key={k}
              className="d-puff"
              cx={x0 + 2}
              cy={f(y + [-1, 4, -4, 1.5][k])}
              r={2.4}
              style={
                {
                  "--go": `${f(px - x0 - 8)}px`,
                  "--dur": `${(1.3 + k * 0.2).toFixed(2)}s`,
                  "--delay": `${(-k * 0.42).toFixed(2)}s`,
                } as CSSProperties
              }
            />
          ))}
      </>
    ),
    front: (
      <>
        <rect className="d-dev" x={x0 + 18} y={y + r} width={16} height={-y - r} rx={2} />
        <rect className="d-dev" x={x0 + L - 26} y={y + r} width={16} height={-y - r} rx={2} />
        <path className="d-line" d={`M${x0 - 4} ${y - r}H${x0 + L + 8}M${x0 - 4} ${y + r}H${x0 + L + 8}M${x0 - 4} ${y - r}V${y + r}`} />
        <path className="d-line" d={`M${x0 - 4} ${y - 2.5}H${-s.w / 2 + 4}V${y + 2.5}H${x0 - 4}`} />
        <path className="d-grad" d={marks.map((v) => `M${f(at(v))} ${y - r}v${v % 10 === 0 ? 6 : 3.5}`).join("")} />
        {marks
          .filter((v) => v % 20 === 0)
          .map((v) => (
            <text key={v} className="d-gradtxt" x={f(at(v))} y={y - r - 2.5} textAnchor="middle">
              {v}
            </text>
          ))}
        <rect className="d-piston" x={px - 1} y={y - r + 1} width={5} height={2 * r - 2} rx={1} />
        <rect className="d-plunger" x={px + 4} y={y - 2} width={L - 4} height={4} />
        <rect className="d-piston" x={px + L} y={y - r - 3} width={5} height={2 * r + 6} rx={2} />
        <path className="d-line" d={`M${x0 + L + 8} ${y - r - 3}V${y + r + 3}`} />
      </>
    ),
  };
}

function trough(s: Spec): Layers {
  const w = s.w / 2;
  const water = -(s.h - 16);
  return {
    back: (
      <>
        <rect className="d-tank" x={-w} y={-s.h} width={s.w} height={s.h} rx={6} />
        <rect className="d-bathwater" x={-w + 4} y={water} width={s.w - 8} height={-water - 4} rx={3} />
      </>
    ),
    front: (
      <>
        <rect className="d-bathwater-front" x={-w + 4} y={water} width={s.w - 8} height={-water - 4} rx={3} />
        <rect className="d-line" x={-w} y={-s.h} width={s.w} height={s.h} rx={6} />
      </>
    ),
  };
}

/** the pressure sensor's inlet (the end of its nozzle), from its axis */
export const pressureInlet = (s: Spec) => ({ dx: -s.w / 2 - 8, up: 30 });

function pressureSensor(s: Spec): Layers {
  const w = s.w / 2;
  return {
    back: null,
    front: (
      <>
        {plug(s.h)}
        <path className="d-line" d={`M${-w - 8} -32.5H${-w}M${-w - 8} -27.5H${-w}`} />
        <rect className="d-probe-dark" x={-w} y={-s.h} width={s.w} height={s.h} rx={7} />
        <rect className="d-screen" x={-w + 7} y={-s.h + 10} width={s.w - 14} height={18} rx={3} />
        <text className="d-scrtxt" x={0} y={-s.h + 23} textAnchor="middle" style={{ fontSize: "10px", fontWeight: 800 }}>
          P
        </text>
      </>
    ),
  };
}

// ---- Tests and organic chemistry ----

function strip(s: Spec, color: string | undefined): Layers {
  const w = s.w / 2;
  return {
    back: null,
    front: (
      <>
        <rect className="d-paper" x={-w} y={-s.h} width={s.w} height={s.h} rx={1} />
        {color && <rect className="d-paper-wet" style={{ fill: color }} x={-w} y={-28} width={s.w} height={28} rx={1} />}
      </>
    ),
  };
}

function splintDrawing(s: Spec, state: DrawOptions["splint"]): Layers {
  const w = s.w / 2;
  return {
    back: null,
    front: (
      <>
        <rect className="d-wood" x={-w} y={-s.h} width={s.w} height={s.h} rx={1.5} />
        {/* burning: a warm halo pulsing, the flame swaying and flickering, its bright core out of step with it */}
        {state === "lit" && <ellipse className="d-halo" cx={0} cy={-17} rx={12} ry={20} />}
        {state === "lit" && <path className="d-flame" d="M0 -2C-7 -10 -6 -22 0 -34C6 -22 7 -10 0 -2Z" />}
        {state === "lit" && <path className="d-flame-in" d="M0 -4C-3 -9 -3 -15 0 -21C3 -15 3 -9 0 -4Z" />}
        {/* glowing: the ember breathing */}
        {state === "glowing" && <circle className="d-glow" cx={0} cy={-2} r={3.6} />}
        {/* just put out: a wisp of smoke rises once */}
        {state === "out" && <path className="d-smoke" d="M0 -6c-3 -6 3 -11 0 -17s3 -11 0 -17" />}
        <rect className={state === "lit" || state === "glowing" ? "d-ember" : "d-char"} x={-w} y={-6} width={s.w} height={6} rx={1.5} />
      </>
    ),
  };
}

/** the Bunsen burner: its base, its tube, the collar over its air hole (open: a dark hole), and when lit its flame: yellow,
 *  tall and wavering with the air hole shut; blue, shorter, with its bright inner cone, with it open */
function burner(s: Spec, dev: DrawOptions["device"], tint?: string): Layers {
  const on = !!dev?.on;
  const air = !!dev?.air;
  const top = -s.h;
  const fh = air ? FLAME.blue.h : FLAME.yellow.h;
  return {
    back: null,
    front: (
      <>
        <rect className="d-burner" x={-40} y={-9} width={12} height={4} rx={1.5} />
        <path className="d-dev" d="M-32 0L-27 -12H27L32 0Z" />
        <rect className="d-burner" x={-7} y={top} width={14} height={s.h - 12} rx={1.5} />
        <rect className="d-burner" x={-9.5} y={-44} width={19} height={13} rx={2} />
        <rect className={air ? "d-airhole open" : "d-airhole"} x={-3} y={-40} width={6} height={5} rx={1} />
        {on && tint && (
          // (a sample in the flame: it takes its colour, wide and bright)
          <path
            className="d-flametint"
            style={{ fill: tint }}
            d={`M-8 ${top}C-17 ${top - 22} -8 ${top - fh * 0.95} 0 ${top - fh * 1.3}C8 ${top - fh * 0.95} 17 ${top - 22} 8 ${top}Z`}
          />
        )}
        {on && !air && (
          <>
            <path
              className="d-flame"
              d={`M-7 ${top}C-14 ${top - 18} -6 ${top - fh * 0.7} 0 ${top - fh}C6 ${top - fh * 0.7} 14 ${top - 18} 7 ${top}Z`}
            />
            <path
              className="d-flame-in"
              d={`M-4 ${top}C-6 ${top - 10} -2 ${top - fh * 0.35} 0 ${top - fh * 0.45}C2 ${top - fh * 0.35} 6 ${top - 10} 4 ${top}Z`}
            />
          </>
        )}
        {on && air && (
          <>
            {/* (a sample in it: its colour takes the flame's place; the inner cone stays) */}
            {!tint && (
              <path
                className="d-bflame"
                d={`M-6.5 ${top}C-10 ${top - 15} -5 ${top - fh * 0.75} 0 ${top - fh}C5 ${top - fh * 0.75} 10 ${top - 15} 6.5 ${top}Z`}
              />
            )}
            <path
              className="d-bflame-in"
              d={`M-4.5 ${top}C-5 ${top - 8} -2 ${top - fh * 0.35} 0 ${top - fh * 0.42}C2 ${top - fh * 0.35} 5 ${top - 8} 4.5 ${top}Z`}
            />
          </>
        )}
      </>
    ),
  };
}

/** the wooden test-tube holder: its wire loop round the tube (where it grips it), its wooden handle out to the side */
function holder(dir: 1 | -1): Layers {
  const h = (x: number) => -dir * x;
  return {
    back: <ellipse className="d-holder-wire" cx={0} cy={-2} rx={10} ry={3} />,
    front: (
      <>
        <path className="d-holder-wire" d={`M${h(-10)} -2A10 3 0 0 0 ${h(10)} -2`} />
        <path className="d-wood" d={`M${h(10)} -6L${h(150)} -9V-1L${h(10)} 2Z`} />
        <rect className="d-holder-clip" x={Math.min(h(18), h(40))} y={-8} width={22} height={9} rx={2} />
      </>
    ),
  };
}

/** the wire loop: a handle, a thin wire, the loop at its end (tinted by what it took up) */
function wireLoop(s: Spec, tint?: string): Layers {
  return {
    back: null,
    front: (
      <>
        <rect className="d-wood" x={-3.5} y={-s.h} width={7} height={60} rx={3} />
        <path className="d-wire" d={`M0 ${-s.h + 60}V-5`} />
        <circle className="d-wire" cx={0} cy={-2.6} r={2.6} style={tint ? { fill: tint } : undefined} />
      </>
    ),
  };
}

/** the glass rod: a thin glass stick (stirred: it sweeps round the container, once) */
function rod(s: Spec, stirred?: number): Layers {
  return {
    back: null,
    front: (
      <g key={stirred} className={stirred ? "d-rod-stir" : undefined}>
        <rect className="d-glass" x={-s.w / 2} y={-s.h} width={s.w} height={s.h} rx={s.w / 2} />
        <rect className="d-line" x={-s.w / 2} y={-s.h} width={s.w} height={s.h} rx={s.w / 2} fill="none" />
        <path className="d-gloss" d={`M-1 ${-s.h + 10}V-12`} strokeWidth={1.2} />
      </g>
    ),
  };
}

/** the ion-migration strip: a glass plate, the wet filter paper on it (seen a little from above), a metal clip at each end
 *  (a, b: wired to the DC supply), the coloured spots where the ions have got to */
function migrationStrip(spots: DrawOptions["spots"]): Layers {
  return {
    back: null,
    front: (
      <>
        <rect className="d-glass" x={-110} y={-6} width={220} height={6} rx={1} />
        <rect className="d-line" x={-110} y={-6} width={220} height={6} rx={1} fill="none" />
        <path className="d-paper d-wetpaper" d="M-100 -6L100 -6L95 -14L-95 -14Z" />
        {(spots ?? []).map((s, k) => (
          <ellipse key={k} className="d-spot" cx={f(s.x)} cy={-10} rx={f(s.spread)} ry={2.6} style={{ fill: s.color }} />
        ))}
        <rect className="d-metal d-clip" x={-108} y={-17} width={9} height={11} rx={1.5} />
        <rect className="d-metal d-clip" x={99} y={-17} width={9} height={11} rx={1.5} />
      </>
    ),
  };
}

/** the tripod: its ring of wire gauze on three legs (the middle one behind), the gauze glowing over a lit burner */
function tripod(s: Spec, hot: boolean): Layers {
  const h = s.h;
  return {
    back: <path className="d-tripod-back" d={`M0 ${-h + 2}L0 -4`} />,
    front: (
      <>
        <path className="d-tripod" d={`M-56 ${-h + 2}L-64 0M56 ${-h + 2}L64 0`} />
        <rect className="d-gauze" x={-62} y={-h - 2} width={124} height={4} rx={1} />
        <path className="d-gauze-mesh" d={`M-58 ${-h}H58`} />
        {hot && <ellipse className="d-gauze-hot" cx={0} cy={-h} rx={22} ry={2.6} />}
      </>
    ),
  };
}

function mantle(s: Spec, dev: DrawOptions["device"]): Layers {
  const w = s.w / 2;
  const on = !!dev?.on;
  // how hot it is set (0 at 25 °C, 1 at 275 °C and over): the bowl warming, its wires glowing
  const heat = on ? Math.min(1, Math.max(0, ((dev?.T ?? 80) - 25) / 250)) : 0;
  const mixC = (a: number, b: number) => Math.round(a + (b - a) * Math.pow(heat, 0.7));
  const bowlHot = `rgb(${mixC(92, 140)}, ${mixC(62, 52)}, ${mixC(52, 30)})`;
  const R = w - 12;
  const H = s.h - 30;
  // the heating wires: two arcs inside the bowl, under where the flask sits
  const wire = (k: number) =>
    `M${f(-R * k)} ${f(-s.h + H * Math.sqrt(1 - k * k) * 0.35)}A${f(R * k)} ${f(H * k)} 0 0 0 ${f(R * k)} ${f(-s.h + H * Math.sqrt(1 - k * k) * 0.35)}`;
  return {
    back: (
      <>
        <path
          className={on ? "d-bowl d-mantle on" : "d-bowl d-mantle"}
          style={{ "--heat": bowlHot } as CSSProperties}
          d={`M${-w + 12} ${-s.h}A${w - 12} ${s.h - 30} 0 0 0 ${w - 12} ${-s.h}Z`}
        />
        {[0.82, 0.62].map((k) => (
          <path key={k} className={on ? "d-coil on" : "d-coil"} style={{ "--glow": (0.55 + heat * 0.45).toFixed(2) } as CSSProperties} d={wire(k)} />
        ))}
      </>
    ),
    front: (
      <>
        <path className="d-dev" d={`M${-w} ${-s.h}H${-w + 12}A${w - 12} ${s.h - 30} 0 0 0 ${w - 12} ${-s.h}H${w}V0H${-w}Z`} />
        <rect className="d-screen" x={-24} y={-22} width={48} height={14} rx={3} />
        <text className="d-scrtxt" x={0} y={-12} textAnchor="middle" style={{ fontSize: "8px" }}>
          {on ? `${Math.round(dev?.T ?? 80)} °C` : "—"}
        </text>
        <circle className={on ? "d-led-hot" : "d-led-off"} cx={w - 16} cy={-15} r={3.5} />
      </>
    ),
  };
}

/** a drop of condensed liquid running down the glass: from (x, y), by (dx, dy), in `dur` s, `delay` s into its cycle */
const runDrop = (key: number, x: number, y: number, dx: number, dy: number, dur: number, delay: number, r = 1.9) => (
  <circle
    key={key}
    className="d-cdrop"
    cx={f(x)}
    cy={f(y)}
    r={r}
    style={{ "--dx": `${f(dx)}px`, "--dy": `${f(dy)}px`, "--dur": `${dur}s`, "--delay": `${-delay}s` } as CSSProperties}
  />
);

function condenser(s: Spec, dripping: boolean): Layers {
  const h = s.h;
  const jw = s.w / 2;
  const top = -h + 40;
  const bottom = -50;
  // the vapour condenses on the cold inner tube: drops form there and run down, back into the flask
  const drops = dripping
    ? [0, 1, 2, 3, 4].map((k) => {
        const y = top + 25 + ((k * 47) % 120);
        return runDrop(k, k % 2 ? 3.3 : -3.3, y, 0, -y + 4, 1.3 + ((k * 3) % 5) * 0.18, k * 0.37);
      })
    : null;
  return {
    back: (
      <>
        <path className="d-glass" d={`M${-jw} ${top}V${bottom}H${jw}V${top}Z`} />
        <rect className="d-coolant" x={-jw + 2} y={top + 2} width={s.w - 4} height={bottom - top - 4} rx={3} />
      </>
    ),
    front: (
      <>
        <path
          className="d-line"
          d={`M${-jw} ${top}V${bottom}M${jw} ${top}V${bottom}M${-jw} ${top}Q0 ${top - 12} ${jw} ${top}M${-jw} ${bottom}Q0 ${bottom + 12} ${jw} ${bottom}`}
        />
        <path className="d-line" d={`M-5 ${-h}V0M5 ${-h}V0`} />
        <path className="d-line" d={`M${jw} ${bottom - 14}h12M${jw} ${bottom - 8}h12M${jw} ${top + 8}h12M${jw} ${top + 14}h12`} />
        <path className="d-gloss" d={`M${-jw + 4} ${top + 10}V${bottom - 10}`} strokeWidth={2.4} />
        {drops}
      </>
    ),
  };
}

// ---- Electricity ----

const METAL_COLOR: Readonly<Record<string, string>> = {
  "zinc-strip": "#9aa4ad",
  "copper-strip": "#c87533",
  "graphite-electrodes": "#3d4044",
  Cu: "#c87533",
  Zn: "#9aa4ad",
  Ag: "#c3c7cc",
  Fe: "#6a6e73",
};

/** where a component's terminals are, from its axis (mm, y up negative) */
export function terminalLocal(kind: string, term: string): { x: number; y: number } {
  const s = specOf(kind);
  switch (s.family) {
    case "electrode":
      return { x: 0, y: -s.h + 6 };
    case "cell":
      return { x: term === "a" ? -11 : 11, y: -s.h + 5 };
    case "meter":
      return { x: term === "+" ? -24 : 24, y: -14 };
    case "supply":
      return { x: term === "+" ? -40 : 40, y: -16 };
    case "migration":
      return { x: term === "a" ? -103.5 : 103.5, y: -17 };
    default:
      return { x: 0, y: -s.h };
  }
}

function electrode(s: Spec, kind: string, coat: DrawOptions["coat"]): Layers {
  const w = s.w / 2;
  const deposits = Object.entries(coat ?? {}).filter(([, g]) => g > 1e-4);
  return {
    back: null,
    front: (
      <>
        <rect x={-w} y={-s.h} width={s.w} height={s.h} rx={1.5} style={{ fill: METAL_COLOR[kind] ?? "#999" }} className="d-metal" />
        {deposits.map(([el, g]) => (
          <rect
            key={el}
            x={-w - 0.8}
            y={-70}
            width={s.w + 1.6}
            height={70}
            rx={2}
            style={{ fill: METAL_COLOR[el] ?? "#999", opacity: Math.min(0.95, 0.25 + g * 8) }}
          />
        ))}
        <circle className="d-term" cx={0} cy={-s.h + 6} r={3.2} />
      </>
    ),
  };
}

function bridge(s: Spec): Layers {
  const L = s.w / 2 - 8;
  const d = `M${-L} 0V${-s.h + 22}A22 22 0 0 1 ${-L + 22} ${-s.h}H${L - 22}A22 22 0 0 1 ${L} ${-s.h + 22}V0`;
  return {
    back: null,
    front: (
      <>
        <path className="d-bridge" d={d} />
        <path className="d-bridge-in" d={d} />
      </>
    ),
  };
}

function meter(s: Spec, kind: string, text: string): Layers {
  const w = s.w / 2;
  return {
    back: null,
    front: (
      <>
        <rect className="d-dev" x={-w} y={-s.h} width={s.w} height={s.h} rx={9} />
        <rect className="d-screen" x={-40} y={-s.h + 10} width={80} height={26} rx={4} />
        <text className="d-scrtxt" x={0} y={-s.h + 28} textAnchor="middle" style={{ fontSize: "13px", fontWeight: 800 }}>
          {text}
        </text>
        <text className="d-devtxt" x={0} y={-22} textAnchor="middle" style={{ fontSize: "11px", fontWeight: 900 }}>
          {kind === "ammeter" ? "A" : "V"}
        </text>
        <circle className="d-term-red" cx={-24} cy={-14} r={5} />
        <circle className="d-term-black" cx={24} cy={-14} r={5} />
        <text className="d-devtxt" x={-24} y={-23} textAnchor="middle" style={{ fontSize: "7px" }}>
          +
        </text>
        <text className="d-devtxt" x={24} y={-23} textAnchor="middle" style={{ fontSize: "6px" }}>
          COM
        </text>
      </>
    ),
  };
}

function supply(s: Spec, kind: string, dev: DrawOptions["device"]): Layers {
  const w = s.w / 2;
  const on = !!dev?.on;
  const ac = kind === "ac-generator";
  return {
    back: null,
    front: (
      <>
        <rect className="d-dev" x={-w} y={-s.h} width={s.w} height={s.h} rx={9} />
        <rect className="d-screen" x={-44} y={-s.h + 10} width={70} height={24} rx={4} />
        <text className="d-scrtxt" x={-9} y={-s.h + 27} textAnchor="middle" style={{ fontSize: "11px", fontWeight: 800 }}>
          {on ? `${ac ? "~ " : ""}${(dev?.V ?? 6).toFixed(1)} V` : "—"}
        </text>
        <circle className="d-knob" cx={52} cy={-s.h + 22} r={9} />
        <circle className={on ? "d-led-on" : "d-led-off"} cx={-62} cy={-s.h + 22} r={3.5} />
        <circle className="d-term-red" cx={-40} cy={-16} r={5.5} />
        <circle className="d-term-black" cx={40} cy={-16} r={5.5} />
        <text className="d-devtxt" x={0} y={-12} textAnchor="middle" style={{ fontSize: "9px", fontWeight: 900 }}>
          {ac ? "~" : "= DC"}
        </text>
      </>
    ),
  };
}

/** the distillation set-up: a still head in the flask's neck, its thermometer's bulb at the vapour outlet, a condenser
 *  slanting down to the outlet (OUTLET in core/evaporation.ts: 255 mm out, at the head's bottom) */
function distillation(temp: number, dripping: boolean): Layers {
  // the condenser's axis, from the side arm to the outlet
  const a = { x: 40, y: -82 };
  const b = { x: 248, y: -14 };
  const L = Math.hypot(b.x - a.x, b.y - a.y);
  const u = { x: (b.x - a.x) / L, y: (b.y - a.y) / L };
  const n = { x: -u.y, y: u.x };
  const band = (half: number, from: { x: number; y: number }, to: { x: number; y: number }) =>
    `M${f(from.x + n.x * half)} ${f(from.y + n.y * half)}L${f(to.x + n.x * half)} ${f(to.y + n.y * half)}L${f(to.x - n.x * half)} ${f(to.y - n.y * half)}L${f(from.x - n.x * half)} ${f(from.y - n.y * half)}Z`;
  const inner = band(3.2, { x: 8, y: -84 }, { x: 255, y: -10 });
  const jacket = band(11, a, b);
  return {
    back: (
      <>
        <path className="d-glass" d={jacket} />
        <path className="d-coolant" d={band(9, a, b)} />
        <path className="d-glass" d="M-8 0V-118H8V0Z" />
      </>
    ),
    front: (
      <>
        <path className="d-line" d="M-8 0V-118M8 0V-118M-8 -118H8" />
        <path className="d-line" d={jacket} fill="none" />
        <path className="d-line" d={inner} fill="none" />
        <path className="d-line" d="M253 -11V2M258 -10V2" />
        {/* hose nozzles */}
        <path
          className="d-line"
          d={`M${f(a.x + 18 * u.x - 11 * n.x)} ${f(a.y + 18 * u.y - 11 * n.y)}l-3 -9M${f(b.x - 18 * u.x + 11 * n.x)} ${f(b.y - 18 * u.y + 11 * n.y)}l3 9`}
        />
        {/* the thermometer: its bulb at the side arm */}
        <rect className="d-glass" x={-2.5} y={-160} width={5} height={78} rx={2.5} />
        <path className="d-line" d="M-2.5 -82V-160H2.5V-82" />
        <circle className="d-liq" style={{ "--liq": "#d94b3d" } as CSSProperties} cx={0} cy={-80} r={3.2} />
        <rect className="d-screen" x={8} y={-170} width={46} height={15} rx={3} />
        <text className="d-scrtxt" x={31} y={-159} textAnchor="middle" style={{ fontSize: "8px" }}>
          {`${temp.toFixed(1)} °C`}
        </text>
        {/* the condensed liquid running down the inner tube (along its lower wall) to the outlet, then dripping */}
        {dripping &&
          [0, 1, 2, 3].map((k) => {
            const tube = { x: 255 - 8, y: -10 + 84 };
            const len = Math.hypot(tube.x, tube.y);
            const ui = { x: tube.x / len, y: tube.y / len };
            const s0 = 25 + k * 30;
            const left = len - s0 - 6;
            return runDrop(k, 8 + s0 * ui.x - ui.y * 1.8, -84 + s0 * ui.y + ui.x * 1.8, left * ui.x, left * ui.y, 1.2 + k * 0.25, k * 0.29, 1.8);
          })}
        {dripping && <circle className="d-drip" cx={255.5} cy={3} r={2.2} />}
      </>
    ),
  };
}

function shapeOf(kind: string, o: DrawOptions): Layers {
  const s = specOf(kind);
  switch (s.family) {
    case "beaker":
      return beaker(s, kind);
    case "erlenmeyer":
      return erlenmeyer(s, kind);
    case "volumetric":
      return volumetric(s, kind);
    case "round":
      return round(s, !!o.onSurface);
    case "cylinder":
      return cylinder(s, kind);
    case "pipetteVol":
      return pipetteVol(s, kind);
    case "pipetteGrad":
      return pipetteGrad(s, kind);
    case "burette":
      return burette(s, kind, !!o.open);
    case "sepFunnel":
      return sepFunnel(s, kind, !!o.open);
    case "burner":
      return burner(s, o.device, o.flameTint);
    case "loop":
      return wireLoop(s, o.loopTint);
    case "holder":
      return holder(o.dir);
    case "migration":
      return migrationStrip(o.spots);
    case "rod":
      return rod(s, o.stirred);
    case "tripod":
      return tripod(s, !!o.hot);
    case "tube":
      return tube(s);
    case "bottle":
      return bottle(s, o.bottleLines ?? [], o.stock);
    case "washBottle":
      return washBottle(s);
    case "probe":
      return s.sensor === "pH" ? phProbe(s) : condProbe(s);
    case "cell":
      return cell(s, o.cellL ?? 1);
    case "thermometer":
      return thermometer(s, o.temp ?? 25, o.tempFrom);
    case "logger":
      return logger(s, o.screen ?? []);
    case "balance":
      return balance(s, o.display ?? "0.00 g");
    case "jar":
      return jar(s, o.jarLabel ?? "", o.jarColor ?? "#eee");
    case "boat":
      return boat(s);
    case "dropper":
      return dropper(s, o.stock);
    case "hotPlate":
      return hotPlate(s, o.device);
    case "stirrer":
      return stirrer(s, o.device);
    case "bath":
      return bath(s, kind, o.device);
    case "stopper":
      return stopper(s, kind, o.neckR);
    case "syringe":
      return syringe(s, o.syringeML ?? 0, !!o.filling);
    case "trough":
      return trough(s);
    case "pressure":
      return pressureSensor(s);
    case "strip":
      return strip(s, o.paper);
    case "splint":
      return splintDrawing(s, o.splint);
    case "mantle":
      return mantle(s, o.device);
    case "condenser":
      return condenser(s, !!o.dripping);
    case "electrode":
      return electrode(s, kind, o.coat);
    case "distill":
      return distillation(o.temp ?? 25, !!o.dripping);
    case "bridge":
      return bridge(s);
    case "meter":
      return meter(s, kind, o.meterText ?? "0.00");
    case "supply":
      return supply(s, kind, o.device);
    case "rack":
      return rack(s);
    case "funnel":
      return funnel(s);
    case "stand":
      return stand(o.dir);
    case "clamp":
      return clamp(o.dir, o.gripR ?? null);
  }
}

/** Where a label's leader line starts on a component (dx from its axis, mm up from its bottom), standing up. */
export function labelAnchor(kind: string): { dx: number; up: number } {
  const s = specOf(kind);
  switch (s.family) {
    case "beaker":
      return { dx: s.w / 2, up: s.h * 0.6 };
    case "erlenmeyer":
      return { dx: s.w * 0.3, up: s.h * 0.42 };
    case "volumetric":
      return { dx: (s.shape?.neck ?? 14) / 2, up: s.h * 0.62 };
    case "round":
      return { dx: (s.shape?.r ?? 42) * 0.95, up: (s.shape?.r ?? 42) * 0.8 };
    case "cylinder":
      return { dx: (s.shape?.d ?? 24) / 2, up: s.h * 0.62 };
    case "pipetteVol":
    case "pipetteGrad":
      return { dx: 3, up: s.h * 0.25 };
    case "burette":
      return { dx: 6, up: s.h * 0.72 };
    case "tube":
      return { dx: s.w / 2, up: s.h * 0.7 };
    case "rack":
      return { dx: s.w / 2, up: s.h * 0.6 };
    case "funnel":
      return { dx: s.w * 0.3, up: s.h * 0.82 };
    case "stand":
      return { dx: STAND.rodR, up: STAND.rodTop * 0.92 };
    case "clamp":
      return { dx: 0, up: CLAMP.bossH / 2 };
    case "bottle":
      return { dx: s.w / 2, up: 100 };
    case "washBottle":
      return { dx: s.w / 2, up: 110 };
    case "probe":
    case "cell":
      return { dx: s.w / 2, up: s.h * 0.8 };
    case "thermometer":
      return { dx: 4, up: s.h * 0.7 };
    case "logger":
      return { dx: s.w / 2, up: s.h * 0.85 };
    case "balance":
      return { dx: 100, up: 30 };
    case "jar":
      return { dx: s.w / 2, up: 70 };
    case "boat":
      return { dx: s.w / 2, up: s.h };
    case "dropper":
      return { dx: s.w / 2, up: 45 };
    case "hotPlate":
    case "stirrer":
      return { dx: s.w / 2, up: 20 };
    case "bath":
    case "trough":
      return { dx: s.w / 2, up: s.h * 0.8 };
    case "stopper":
      return { dx: 10, up: s.h * 0.7 };
    case "syringe":
      return { dx: 40, up: SYRINGE.axis + 11 };
    case "pressure":
      return { dx: s.w / 2, up: s.h * 0.6 };
    case "strip":
    case "splint":
      return { dx: s.w / 2, up: s.h * 0.8 };
    case "mantle":
      return { dx: s.w / 2, up: 30 };
    case "condenser":
      return { dx: s.w / 2, up: s.h * 0.7 };
    case "electrode":
      return { dx: s.w / 2, up: s.h * 0.85 };
    case "distill":
      return { dx: 150, up: 70 };
    case "sepFunnel":
      return { dx: 30, up: 230 };
    case "burner":
      return { dx: 9, up: 70 };
    case "loop":
      return { dx: 4, up: s.h * 0.8 };
    case "holder":
      return { dx: -90, up: 6 };
    case "migration":
      return { dx: 80, up: 12 };
    case "rod":
      return { dx: 3, up: s.h * 0.8 };
    case "tripod":
      return { dx: 60, up: s.h * 0.75 };
    case "bridge":
      return { dx: s.w / 2 - 8, up: s.h * 0.8 };
    case "meter":
    case "supply":
      return { dx: s.w / 2, up: s.h * 0.7 };
  }
}
