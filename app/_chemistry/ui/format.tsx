import { Fragment, type ReactNode } from "react";

// Numbers and formulas as the student reads them (only at the UI boundary). Formulas and numbers always read left to right,
// also in the Arabic layout.

/** A number with a fixed count of decimals, a true minus sign, and 0 for a value that rounds to zero (not −0.000). */
export function fixed(value: number, decimals: number): string {
  if (!Number.isFinite(value)) return "—";
  const r = Math.abs(value) < 0.5 * 10 ** -decimals ? 0 : value;
  return r.toFixed(decimals).replace("-", "−");
}

/** The decimals that show one step of `step` (1 → 0, 0.5 → 1, 0.01 → 2) */
export const decimalsOf = (step: number) => Math.max(0, Math.ceil(-Math.log10(step) - 1e-9));

/** One species: "H3O+" → H₃O⁺, "Cu2+" → Cu²⁺, "SO4 2-" → SO₄²⁻, "R-Cl" as it is, "CuSO4·5H2O" (the 5 is a coefficient). */
export function Formula({ f }: { f: string }): ReactNode {
  // the charge: a sign at the very end, with its number ("Cu2+", or "SO4 2-" written with a space); a "-" inside is a bond (R-Cl)
  const m = /^(.+?)\s(\d*[+-])$/.exec(f) ?? /^(.*?[A-Za-z)\]])(\d*[+-])$/.exec(f);
  const body = m ? m[1] : f;
  const charge = m ? m[2] : "";
  // digits right after an element or a bracket are subscripts; other digits (coefficients) stay as they are
  const parts: ReactNode[] = [];
  const re = /(\d+)/g;
  let last = 0;
  for (let r = re.exec(body); r; r = re.exec(body)) {
    if (r.index > last) parts.push(<Fragment key={`t${last}`}>{body.slice(last, r.index)}</Fragment>);
    const before = body[r.index - 1];
    parts.push(before && /[A-Za-z)\]]/.test(before) ? <sub key={`s${r.index}`}>{r[1]}</sub> : <Fragment key={`d${r.index}`}>{r[1]}</Fragment>);
    last = r.index + r[1].length;
  }
  if (last < body.length) parts.push(<Fragment key={`t${last}`}>{body.slice(last)}</Fragment>);
  return (
    <span dir="ltr" className="whitespace-nowrap">
      {parts}
      {charge && <sup>{charge.replace("-", "−")}</sup>}
    </span>
  );
}

/** A formula, or species joined by " + " ("H3O+ + Cl-", "2Na+ + S2O3 2-") */
const FORMULA_LIKE = /^\d*[A-Z(][A-Za-z0-9()·,+\- ]*$/;

/** A shelf item's detail: formulas drawn as formulas, anything else (a size, a range) as written. */
export function Meta({ text }: { text: string }): ReactNode {
  if (!FORMULA_LIKE.test(text)) return <span dir="ltr">{text}</span>;
  const terms = text.split(" + ");
  return (
    <span dir="ltr" className="whitespace-nowrap">
      {terms.map((term, i) => (
        <Fragment key={i}>
          {i > 0 && " + "}
          <Formula f={term} />
        </Fragment>
      ))}
    </span>
  );
}

/** An equation as the lesson writes it: "MnO4- + 5 Fe2+ + 8 H3O+ → Mn2+ + 5 Fe3+ + 12 H2O", its species drawn as formulas
 *  (a charge written with a space, "SO4 2-", stays with its species). */
export function Equation({ eq }: { eq: string }): ReactNode {
  const arrow = eq.includes(" ⇌ ") ? " ⇌ " : " → ";
  const sides = eq.split(arrow);
  const side = (str: string, k: number) =>
    str.split(" + ").map((term, i) => {
      const m = /^(\d+) (.+)$/.exec(term);
      return (
        <Fragment key={`${k}-${i}`}>
          {i > 0 && " + "}
          {m && `${m[1]} `}
          <Formula f={m ? m[2] : term} />
        </Fragment>
      );
    });
  return (
    <span dir="ltr" className="whitespace-nowrap">
      {side(sides[0], 0)}
      {sides[1] !== undefined && (
        <>
          {arrow}
          {side(sides[1], 1)}
        </>
      )}
    </span>
  );
}
