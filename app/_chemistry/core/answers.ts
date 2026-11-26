// "My calculations" (step 8): the quantities a student can work out about a container, the lesson's formula for each, and
// an answer as it was typed (kept with the bench). No dependencies: the bench reads saved answers with it.

export const QUANTITIES = ["n0", "xmax", "xf", "limiting", "tau", "K", "pKa", "C", "VE", "thalf", "yield"] as const;
export type Quantity = (typeof QUANTITIES)[number];
/** the lesson's formula for each quantity, and its unit */
export const FORMULA: Readonly<Record<Quantity, { f: string; unit: string }>> = {
  n0: { f: "n₀ = C·V  ·  n₀ = m / M", unit: "mol" },
  xmax: { f: "x_max = min(n₀ / a)", unit: "mol" },
  xf: { f: "x_f", unit: "mol" },
  limiting: { f: "n₀ − a·x_max = 0", unit: "" },
  tau: { f: "τ = x_f / x_max", unit: "" },
  K: { f: "K = Qr,éq", unit: "" },
  pKa: { f: "pKa = −log Ka", unit: "" },
  C: { f: "Ca·Va = Cb·VbE", unit: "mol/L" },
  VE: { f: "n(titré) / a = n(titrant) / b", unit: "mL" },
  thalf: { f: "x(t½) = x_f / 2", unit: "s" },
  yield: { f: "r = x_f / x_max × 100", unit: "%" },
};
/** the quantities that need a species */
export const NEEDS_SPECIES: ReadonlySet<Quantity> = new Set(["n0"]);

export interface Answer {
  q: Quantity;
  sp?: string;
  /** as typed */
  v: string;
}
