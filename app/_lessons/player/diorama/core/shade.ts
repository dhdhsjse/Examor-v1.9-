import * as THREE from "three";

// The light baked into every part: the foot of a wall darker, roofs a touch lighter (a cheap stand-in for ambient occlusion); the
// sun and its shadows come on top. Every part's geometry goes through `shade` (or sets its own colours) and `plain`.

/** every vertex coloured: `top` on faces looking up, the sides shading from `base` (at the foot) to 1 (at the top) */
export function shade(g: THREE.BufferGeometry, base = 0.62, top = 1.06): THREE.BufferGeometry {
  g.computeBoundingBox();
  const bb = g.boundingBox!;
  const h = Math.max(1e-6, bb.max.y - bb.min.y);
  const pos = g.getAttribute("position");
  const nor = g.getAttribute("normal");
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const up = nor.getY(i);
    const k = up > 0.7 ? top : base + (1 - base) * Math.pow((pos.getY(i) - bb.min.y) / h, 0.7);
    col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = k;
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return g;
}

/** keep only what the merged meshes share */
export function plain(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const n = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(n.attributes)) if (k !== "position" && k !== "normal" && k !== "color") n.deleteAttribute(k);
  return n;
}
