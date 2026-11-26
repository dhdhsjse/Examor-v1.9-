import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Sim } from "../engine";
import { connectClick, placeTool, type ConnectState } from "../edit";
import { blankExperiment } from "../presets";
import Properties, { type PanelApi } from "../Properties";
import type { Body, Experiment, Pulley } from "../types";

// The object's panel lists its vectors: every force acting on it now (two ropes: T₁ and T₂), its velocity and its
// acceleration, with their size and direction; each one opens its own panel.

const tol = 0.01;
const put = (e: Experiment, tool: string, x: number, y: number) => {
  const r = placeTool(e, tool, { x, y }, null, tol);
  return { e: r.exp, id: r.select![0] };
};

function panel(exp: Experiment, id: string) {
  const sim = new Sim(exp);
  sim.runTo(0.01);
  const api: PanelApi = { live: () => {}, setup: () => {}, display: () => {}, cur: (_t, _p, b) => b, remove: () => {}, openWindow: () => {}, running: false, sim, frame: 0, selection: [id], select: () => {} };
  return renderToStaticMarkup(<Properties exp={exp} sel={exp.elements.find((e) => e.id === id)!} api={api} boxed />);
}

describe("the list of an object's vectors", () => {
  it("a block on the table pulled by two ropes: P, R, f, T₁, T₂, v and a, with their sizes", () => {
    let e: Experiment = { ...blankExperiment("bench"), air: { on: false, model: "linear", k: 0 } };
    const r = put(e, "body:block", 0, 0.031);
    e = r.e;
    const block = r.id;
    // two pulleys at the two edges of the bench (−0.9 and 0.9), a mass hanging from each
    const tie = (x: number, m: number) => {
      let s = put(e, "pulley", x, 0);
      e = s.e;
      const pu = s.id;
      const P = e.elements.find((q) => q.id === pu) as Pulley;
      s = put(e, "body:mass", P.x + Math.sign(x) * P.r, -0.2);
      e = { ...s.e, elements: s.e.elements.map((q) => (q.id === s.id ? { ...(q as Body), mass: m } : q)) };
      let st: ConnectState | null = { kind: "rope" };
      for (const id of [block, pu, s.id]) {
        const c = connectClick(e, st!, { x: 0, y: 0 }, id);
        e = c.exp;
        st = c.state;
      }
    };
    tie(0.92, 0.3);
    tie(-0.92, 0.1);
    const html = panel(e, block);
    expect(html).toContain("Its vectors");
    const list = /data-testid="object-vectors">([\s\S]*?)<\/ul>/.exec(html)![1];
    const names = [...list.matchAll(/italic text-ink" dir="ltr">([^<]+)</g)].map((m) => m[1]);
    expect(names).toEqual(expect.arrayContaining(["P", "R", "f", "T₁", "T₂", "v", "a"]));
    // the weight: m·g straight down
    const m = e.elements.find((q): q is Body => q.id === block)!.mass;
    expect(list).toContain(`${+(m * e.g).toPrecision(4)} N · -90°`);
  });

  it("a ball at rest on the ground: its weight and the reaction, v = 0 and a = 0", () => {
    const r = put({ ...blankExperiment("bench"), air: { on: false, model: "linear", k: 0 } }, "body:ball", 0, 0.021);
    const list = /data-testid="object-vectors">([\s\S]*?)<\/ul>/.exec(panel(r.e, r.id))![1];
    const names = [...list.matchAll(/italic text-ink" dir="ltr">([^<]+)</g)].map((m) => m[1]);
    expect(names).toEqual(["P", "R", "v", "a"]);
    expect(list).toContain("0 m/s<");
  });

  it("editable: an eye on every row, a force that acts later listed (not now), a button to add a force", () => {
    const r = put({ ...blankExperiment("bench"), air: { on: false, model: "linear", k: 0 } }, "body:block", 0, 0.031);
    const later = { id: "FL", kind: "force" as const, body: r.id, label: "F", F: 2, angle: 0, from: 1, until: 2 };
    const exp = { ...r.e, elements: [...r.e.elements, later] };
    const html = panel(exp, r.id);
    const list = /data-testid="object-vectors">([\s\S]*?)<\/ul>/.exec(html)![1];
    // P, R, the push F (not acting at the start), v and a: one eye each
    expect((list.match(/aria-pressed=/g) ?? []).length).toBe(5);
    expect(list).toMatch(/>F<[\s\S]*not now/);
    expect(html).toContain("Add a force");
  });
});

describe("the vector panel (the same fields as the list)", () => {
  const vecPanel = (exp: Experiment, vec: string) => {
    const sim = new Sim(exp);
    sim.runTo(0.01);
    const api: PanelApi = { live: () => {}, setup: () => {}, display: () => {}, cur: (_t, _p, b) => b, remove: () => {}, openWindow: () => {}, running: false, sim, frame: 0, selection: [vec], select: () => {} };
    return renderToStaticMarkup(<Properties exp={exp} sel={null} vec={vec} api={api} boxed />);
  };
  it("the weight: m and g; the velocity: v₀ and its direction; a back button to the object", () => {
    const r = put({ ...blankExperiment("bench"), air: { on: false, model: "linear", k: 0 } }, "body:block", 0, 0.031);
    let html = vecPanel(r.e, `vec:${r.id}:weight:1`);
    expect(html).toContain("Mass m");
    expect(html).toContain("Gravity g");
    expect(html).toContain("Back to the object");
    html = vecPanel(r.e, `vec:${r.id}:velocity:1`);
    expect(html).toContain("Initial speed v₀");
  });
});

describe("the way back to the workbench", () => {
  const render = (exp: Experiment, sel: string | null, vec: string | null, boxed: boolean) => {
    const sim = new Sim(exp);
    const api: PanelApi = { live: () => {}, setup: () => {}, display: () => {}, cur: (_t, _p, b) => b, remove: () => {}, openWindow: () => {}, running: false, sim, frame: 0, selection: sel ? [sel] : vec ? [vec] : [], select: () => {} };
    return renderToStaticMarkup(<Properties exp={exp} sel={sel ? exp.elements.find((e) => e.id === sel)! : null} vec={vec} api={api} boxed={boxed} start={!boxed} />);
  };
  it("on every panel opened: an object, a vector, a surface; none on the workbench itself", () => {
    const r = put({ ...blankExperiment("bench"), air: { on: false, model: "linear", k: 0 } }, "body:block", 0, 0.031);
    const floor = r.e.elements.find((e) => e.kind === "floor")!.id;
    for (const [sel, vec] of [[r.id, null], [null, `vec:${r.id}:weight:1`], [floor, null]] as const) {
      const html = render(r.e, sel, vec, true);
      expect(html).toContain('data-testid="back-to-workbench"');
      expect(html).toMatch(/back-to-workbench"[\s\S]*?Workbench<\/button>/);
    }
    // in the side panel of a study: back to the experiment
    expect(render(r.e, r.id, null, false)).toMatch(/back-to-workbench"[\s\S]*?Back to the experiment<\/button>/);
    expect(render(r.e, null, null, false)).not.toContain("back-to-workbench");
  });
});
