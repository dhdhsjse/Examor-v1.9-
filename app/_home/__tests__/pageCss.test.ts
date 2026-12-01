import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Home, the Labs hub and the Video lessons switch without reloading the page (Next.js navigation), so the CSS of a page already
// visited stays loaded on the next one. That is safe only while each page's CSS styles nothing but its own classes: a rule like
// `body {…}`, `button {…}` or `.title {…}` in one of these files would also change the other two pages. These checks keep it so.
// (The exam editor and the labs open with a full page load: their CSS never meets these files.)

const ROOT = join(__dirname, "../..");

// Each file and the class prefixes it owns (a class's prefix: its name up to the first "-" or "_", e.g. "hub" for .hub-card).
// A new prefix goes here only when it is really this page's own and no other page uses it.
const FILES: Record<string, { group: string; prefixes: string[] }> = {
  "_home/home.css": { group: "home + Labs hub", prefixes: ["home", "hub", "hb", "lang", "lab", "ll", "ex", "start", "win"] },
  "_home/labArt.css": { group: "home + Labs hub", prefixes: ["la", "hub"] },
  "_lessons/courses.css": { group: "Video lessons", prefixes: ["cr", "ca"] },
  "_lessons/lessons.css": { group: "Video lessons", prefixes: ["ls"] },
};

const read = (file: string) => readFileSync(join(ROOT, file), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

// The selectors of a stylesheet's style rules (inside @media and the like too; @keyframes steps are not selectors).
function selectors(css: string): string[] {
  const out: string[] = [];
  const stack: ("style" | "group" | "keyframes" | "other")[] = [];
  let start = 0;
  for (let i = 0; i < css.length; i++) {
    const c = css[i];
    if (c === "{") {
      const prelude = css.slice(start, i).trim();
      const inside = stack.at(-1);
      if (inside === "keyframes" || inside === "style") stack.push("other");
      else if (/^@(media|supports|container|layer)\b/.test(prelude)) stack.push("group");
      else if (/^@(-\w+-)?keyframes\b/.test(prelude)) stack.push("keyframes");
      else if (prelude.startsWith("@")) stack.push("other");
      else {
        stack.push("style");
        out.push(...splitTopLevel(prelude));
      }
      start = i + 1;
    } else if (c === "}") {
      stack.pop();
      start = i + 1;
    } else if (c === ";") start = i + 1;
  }
  return out;
}

// "a, :is(b, c) d" -> ["a", ":is(b, c) d"]: commas inside brackets are not list separators.
function splitTopLevel(list: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let from = 0;
  for (let i = 0; i < list.length; i++) {
    if (list[i] === "(" || list[i] === "[") depth++;
    else if (list[i] === ")" || list[i] === "]") depth--;
    else if (list[i] === "," && depth === 0) {
      parts.push(list.slice(from, i).trim());
      from = i + 1;
    }
  }
  parts.push(list.slice(from).trim());
  return parts.filter(Boolean);
}

const classesOf = (selector: string) => [...selector.replace(/\[[^\]]*\]/g, "").matchAll(/\.(-?[a-zA-Z][\w-]*)/g)].map((m) => m[1]);
const prefixOf = (cls: string) => cls.split(/[-_]/)[0];

describe("CSS of the pages that switch without reloading", () => {
  it("styles only each page's own classes (nothing page-wide)", () => {
    const bad: string[] = [];
    for (const [file, { prefixes }] of Object.entries(FILES)) {
      for (const sel of selectors(read(file))) {
        const scoped = classesOf(sel).some((c) => prefixes.includes(prefixOf(c)));
        if (!scoped) bad.push(`${file}: "${sel}" — every rule must include one of this page's classes (${prefixes.map((p) => "." + p + "-…").join(", ")})`);
      }
    }
    expect(bad).toEqual([]);
  });

  it("uses no class outside its own prefixes", () => {
    const bad: string[] = [];
    for (const [file, { prefixes }] of Object.entries(FILES)) {
      for (const sel of selectors(read(file)))
        for (const c of classesOf(sel)) if (!prefixes.includes(prefixOf(c))) bad.push(`${file}: .${c} in "${sel}"`);
    }
    expect(bad).toEqual([]);
  });

  it("gives the pages separate class prefixes", () => {
    const owner = new Map<string, string>();
    const bad: string[] = [];
    for (const { group, prefixes } of Object.values(FILES))
      for (const p of prefixes) {
        const o = owner.get(p);
        if (o && o !== group) bad.push(`.${p}-… is used by both "${o}" and "${group}"`);
        owner.set(p, group);
      }
    expect(bad).toEqual([]);
  });

  it("names every animation once (animation names are page-wide too)", () => {
    const seen = new Map<string, string>();
    const bad: string[] = [];
    for (const file of [...Object.keys(FILES), "globals.css"])
      for (const m of read(file).matchAll(/@(?:-\w+-)?keyframes\s+([\w-]+)/g)) {
        const o = seen.get(m[1]);
        if (o) bad.push(`@keyframes ${m[1]} is in both ${o} and ${file}`);
        seen.set(m[1], file);
      }
    expect(bad).toEqual([]);
  });

  it("reads the stylesheets (the checks above see their rules)", () => {
    for (const file of Object.keys(FILES)) expect(selectors(read(file)).length).toBeGreaterThan(10);
    expect(selectors(".a, :is(.b, .c) d {x:1} @media (x) { .e {y:2} } @keyframes k { 0% {o:0} to {o:1} }")).toEqual([".a", ":is(.b, .c) d", ".e"]);
  });
});
