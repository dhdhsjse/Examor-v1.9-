import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Sim } from "../engine";
import { placeTool } from "../edit";
import { blankExperiment } from "../presets";
import { ConditionsPane, type PanelApi } from "../Properties";
import type { Element, Experiment } from "../types";

// The conditions of the workbench follow what is on the scene: nothing that can move, nothing to set; an object, the
// experiment's g, air and bounces, its own m and v₀, the friction of the surfaces under it; a spring, its k and l₀; an
// applied force, its F and direction; in space, the planet's M and no air.

const api = (exp: Experiment): PanelApi => ({ live: () => {}, setup: () => {}, display: () => {}, cur: (_t, _p, b) => b, remove: () => {}, openWindow: () => {}, running: false, sim: new Sim(exp), frame: 0, selection: [], select: () => {} });
const render = (exp: Experiment) => renderToStaticMarkup(<ConditionsPane exp={exp} api={api(exp)} bare />);
const put = (e: Experiment, tool: string, x: number, y: number, sel: string | null = null) => {
  const r = placeTool(e, tool, { x, y }, sel, 0.01);
  return { e: r.exp, id: r.select?.[0] ?? "" };
};

describe("the conditions in the workbench", () => {
  it("an empty bench: what to do first, no g, no air", () => {
    const html = render(blankExperiment("bench"));
    expect(html).toContain('data-testid="conditions-empty"');
    expect(html).not.toContain("Gravity g");
    expect(html).not.toContain("Air resistance");
  });

  it("a block on the bench: g, the air, the bounces; its m and v₀; the friction of the bench", () => {
    const { e } = put(blankExperiment("bench"), "body:block", 0, 0.031);
    const html = render(e);
    for (const s of ["Gravity g", "Air resistance", "Bounces", "Object (S)", "Mass m", "Initial speed v₀", "Lab bench", "Friction μ (sliding)"]) expect(html).toContain(s);
    // no spring, no force, no liquid: none of their sections
    for (const s of ["Stiffness k", "Applied force", "Liquid density ρ"]) expect(html).not.toContain(s);
    // v₀ = 0: no direction to set yet
    expect(html).not.toContain("Direction of v₀");
  });

  it("a spring and a pushed object: k and l₀, F and its direction (on which object)", () => {
    const first = put(blankExperiment("bench"), "body:block", 0, 0.031);
    const id = first.id;
    let e = put(first.e, "force", 0, 0.031, id).e;
    const sp: Element = { id: "K", kind: "spring", a: { ox: -0.3, oy: 0.031 }, b: { id, ox: 0, oy: 0 }, k: 20, l0: 0.2 };
    e = { ...e, elements: [...e.elements, sp] };
    const html = render(e);
    for (const s of ["Spring", "Stiffness k", "Natural length l₀", "Applied force", "F (S)", "Value", "Direction"]) expect(html).toContain(s);
  });

  it("a moving cart: its rolling friction; an object with f given in N: its f", () => {
    let { e, id } = put(blankExperiment("bench"), "body:cart", 0, 0.035);
    e = { ...e, elements: e.elements.map((x) => (x.id === id ? { ...x, v0: 1 } : x)) };
    let html = render(e);
    expect(html).toContain("Rolling friction μr");
    expect(html).toContain("Direction of v₀");
    ({ e, id } = put(blankExperiment("bench"), "body:block", 0, 0.031));
    e = { ...e, elements: e.elements.map((x) => (x.id === id ? { ...x, frictionN: 0.5 } : x)) };
    html = render(e);
    expect(html).toContain("Friction f");
  });

  it("in space: the planet's M, no air, no friction", () => {
    const e0 = blankExperiment("space");
    const { e } = put(e0, "body:ball", 0, 7e6);
    const html = render(e);
    expect(html).toContain("Earth");
    expect(html).toContain("Mass M");
    expect(html).not.toContain("Air resistance");
    expect(html).not.toContain("Friction μ");
  });
});
