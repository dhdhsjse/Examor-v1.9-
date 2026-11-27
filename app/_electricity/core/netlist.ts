// Electricity Lab: the circuit as components and nets (which terminals are one conductor), for the schematic and for
// checking a hand-drawn schematic against the bench.

import { defOf, symbolFor } from "../catalog/parts";
import { SYMBOLS, type SymbolKind } from "../schematic/symbolDefs";
import type { BenchDoc, Drawing } from "./doc";
import { resolveTerminal } from "./geometry";
import { canonical } from "./solver";

export interface Component {
  id: string;
  kind: SymbolKind;
  /** the net of each terminal of the symbol, in the symbol's order */
  nets: string[];
}

class UnionFind {
  parent = new Map<string, string>();
  find(x: string): string {
    let p = this.parent.get(x) ?? x;
    if (p !== x) {
      p = this.find(p);
      this.parent.set(x, p);
    }
    return p;
  }
  union(a: string, b: string) {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) this.parent.set(ra, rb);
  }
}

/** The bench's components with their nets (cables and breadboard strips joined). */
export function benchComponents(doc: Pick<BenchDoc, "parts" | "wires">): Component[] {
  const uf = new UnionFind();
  for (const w of doc.wires) uf.union(canonical(w.a), canonical(w.b));
  // a plain conductor (the Oersted wire, the Laplace rails) is drawn as a wire
  for (const p of doc.parts) {
    const def = defOf(p.kind);
    if (!def?.conductor) continue;
    const ts = (def.sockets ?? []).map((s) => canonical(resolveTerminal(p, s.name)));
    for (let k = 1; k < ts.length; k++) uf.union(ts[0], ts[k]);
  }
  const out: Component[] = [];
  for (const p of doc.parts) {
    const sym = symbolFor(p);
    if (!sym) continue;
    const net = (name: string) => uf.find(canonical(resolveTerminal(p, name)));
    out.push({ id: p.id, kind: sym.kind, nets: sym.terms.map(net) });
  }
  return out;
}

/** The drawing's components with their nets (lines join terminals). */
export function drawnComponents(d: Drawing): Component[] {
  const uf = new UnionFind();
  const end = (sym: string, term: number) => `${sym}#${term}`;
  for (const l of d.lines) uf.union(end(l.a.sym, l.a.term), end(l.b.sym, l.b.term));
  return d.symbols
    .filter((s) => SYMBOLS[s.kind as SymbolKind])
    .map((s) => ({
      id: s.id,
      kind: s.kind as SymbolKind,
      nets: SYMBOLS[s.kind as SymbolKind].terms.map((_, i) => uf.find(end(s.id, i))),
    }));
}

/** Components that take part in a circuit: at least one terminal on a net that another terminal also reaches. */
export function connected(comps: Component[]): Component[] {
  const count = new Map<string, number>();
  for (const c of comps) for (const n of c.nets) count.set(n, (count.get(n) ?? 0) + 1);
  return comps.filter((c) => c.nets.some((n) => (count.get(n) ?? 0) >= 2));
}

/** The components of the circuit: those linked through nets to a connected source (all connected ones when there is
 *  no source). A part lying unused, or joined only to other unpowered parts, is left out. */
export function inCircuit(comps: Component[]): Component[] {
  const linked = connected(comps);
  const sources = linked.filter((c) => c.kind === "battery");
  if (!sources.length) return linked;
  const reached = new Set<string>(sources.map((c) => c.id));
  const nets = new Set<string>(sources.flatMap((c) => c.nets));
  for (let grew = true; grew; ) {
    grew = false;
    for (const c of linked)
      if (!reached.has(c.id) && c.nets.some((n) => nets.has(n))) {
        reached.add(c.id);
        c.nets.forEach((n) => nets.add(n));
        grew = true;
      }
  }
  return linked.filter((c) => reached.has(c.id));
}

/** Same circuit? Same kinds of components joined the same way (polar parts the same way round). */
export function sameCircuit(a0: Component[], b0: Component[]): boolean {
  const a = inCircuit(a0);
  const b = inCircuit(b0);
  if (a.length !== b.length) return false;
  const kinds = (cs: Component[]) =>
    cs
      .map((c) => c.kind)
      .sort()
      .join(",");
  if (kinds(a) !== kinds(b)) return false;
  // the nets that matter: those reached by at least one connected component
  const netsA = new Set(a.flatMap((c) => c.nets));
  const netsB = new Set(b.flatMap((c) => c.nets));
  if (netsA.size !== netsB.size) return false;

  // most constrained first: kinds with fewer members
  const order = [...a].sort((x, y) => a.filter((c) => c.kind === x.kind).length - a.filter((c) => c.kind === y.kind).length);
  const used = new Set<string>();
  const fwd = new Map<string, string>();
  const back = new Map<string, string>();

  const tryMap = (na: string, nb: string, undo: string[]): boolean => {
    const f = fwd.get(na);
    const r = back.get(nb);
    if (f === undefined && r === undefined) {
      fwd.set(na, nb);
      back.set(nb, na);
      undo.push(na);
      return true;
    }
    return f === nb && r === na;
  };
  const rollback = (undo: string[]) => {
    for (const na of undo) {
      back.delete(fwd.get(na)!);
      fwd.delete(na);
    }
  };

  const step = (k: number): boolean => {
    if (k === order.length) return true;
    const ca = order[k];
    for (const cb of b) {
      if (used.has(cb.id) || cb.kind !== ca.kind) continue;
      for (const perm of SYMBOLS[ca.kind].perms) {
        const undo: string[] = [];
        if (perm.every((j, i) => tryMap(ca.nets[i], cb.nets[j], undo))) {
          used.add(cb.id);
          if (step(k + 1)) return true;
          used.delete(cb.id);
        }
        rollback(undo);
      }
    }
    return false;
  };
  return step(0);
}
