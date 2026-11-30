import * as THREE from "three";

// The glowing layer over a relief (the map's data: a border, a route, something happening at a place). Only it glows: it is brighter
// than anything on the ground (not tone-mapped down), so the picture's bloom picks it up.
//   - a line drawn along a path, from its start (`reveal` 0 → 1), a bright head running at its tip; always ~`px` pixels wide whatever
//     the camera's height (its width is computed on the screen, per vertex), so it reads from high up and stays fine close in. A
//     glow alone washed out to pale pink on the bright desert: the line is a bright core on a dark casing, the way charts print a
//     cased line
//   - rings spreading on the ground from a point (a pulse).
// Both are made when the model is prepared (so their shaders are compiled with the rest, never mid-flight) and only change uniforms.

const LINE_VERT = /* glsl */ `
  attribute vec3 aDir;
  attribute float aSide, aS;
  uniform vec2 uRes;
  uniform float uPx;
  varying float vSide, vS;
  #include <common>
  void main() {
    vSide = aSide;
    vS = aS;
    vec4 a = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    vec4 b = projectionMatrix * modelViewMatrix * vec4(position + aDir, 1.0);
    vec2 d = b.xy / b.w - a.xy / a.w;
    d = normalize(d * uRes + 1e-6);
    vec2 n = vec2(-d.y, d.x);
    a.xy += n * aSide * uPx / uRes * 2.0 * a.w;
    gl_Position = a;
  }`;
const LINE_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uReveal, uLength, uAlpha;
  varying float vSide, vS;
  void main() {
    if (vS > uReveal || uAlpha <= 0.0) discard;
    float x = abs(vSide);
    float core = 1.0 - smoothstep(0.3, 0.46, x);
    float casing = 1.0 - smoothstep(0.7, 1.0, x);
    // the head: brighter over the last stretch drawn, while it is being drawn
    float head = uReveal < 1.0 ? exp(-(uReveal - vS) * uLength / 40.0) : 0.0;
    vec3 hot = uColor * 1.9 + vec3(1.0, 0.9, 0.75) * (0.25 + head * 1.8);
    vec3 c = mix(vec3(0.06, 0.03, 0.02), hot, core);
    gl_FragColor = vec4(c, max(core, casing * 0.6) * uAlpha);
  }`;

export class GlowLine {
  readonly mesh: THREE.Mesh;
  private u: { uRes: { value: THREE.Vector2 }; uPx: { value: number }; uColor: { value: THREE.Color }; uReveal: { value: number }; uLength: { value: number }; uAlpha: { value: number } };

  /** `points`: the line on the ground (already lifted a little over it); `px`: its half-width on the screen */
  constructor(points: THREE.Vector3[], px = 4.5) {
    const n = points.length;
    const pos = new Float32Array(n * 2 * 3);
    const dir = new Float32Array(n * 2 * 3);
    const side = new Float32Array(n * 2);
    const s = new Float32Array(n * 2);
    let len = 0;
    const along = [0];
    for (let i = 1; i < n; i++) along.push((len += points[i].distanceTo(points[i - 1])));
    const d = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      d.subVectors(points[Math.min(n - 1, i + 1)], points[Math.max(0, i - 1)]).normalize();
      for (let k = 0; k < 2; k++) {
        const j = i * 2 + k;
        pos.set([points[i].x, points[i].y, points[i].z], j * 3);
        dir.set([d.x, d.y, d.z], j * 3);
        side[j] = k ? 1 : -1;
        s[j] = along[i] / Math.max(len, 1e-6);
      }
    }
    const idx: number[] = [];
    for (let i = 0; i < n - 1; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aDir", new THREE.BufferAttribute(dir, 3));
    g.setAttribute("aSide", new THREE.BufferAttribute(side, 1));
    g.setAttribute("aS", new THREE.BufferAttribute(s, 1));
    g.setIndex(idx);
    this.u = {
      uRes: { value: new THREE.Vector2(1600, 900) },
      uPx: { value: px },
      uColor: { value: new THREE.Color("#ffa53a") },
      uReveal: { value: 0 },
      uLength: { value: len },
      uAlpha: { value: 1 },
    };
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        uniforms: this.u,
        vertexShader: LINE_VERT,
        fragmentShader: LINE_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide, // its side vector can turn over along the line
        toneMapped: false,
        fog: false,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    this.mesh.name = "glow";
  }

  set(reveal: number, color: THREE.ColorRepresentation, alpha: number, res: THREE.Vector2) {
    this.u.uReveal.value = reveal;
    this.u.uColor.value.set(color);
    this.u.uAlpha.value = alpha;
    this.u.uRes.value.copy(res);
  }
}

const RING_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uPhase[3];
  varying vec2 vUv;
  void main() {
    float r = length(vUv - 0.5) * 2.0;
    float a = 0.0;
    for (int i = 0; i < 3; i++) {
      float p = uPhase[i];
      if (p <= 0.0 || p >= 1.0) continue;
      float w = 0.035 + 0.05 * p;
      a += (1.0 - smoothstep(0.0, w, abs(r - p))) * (1.0 - p) * (1.0 - p);
      a += (1.0 - smoothstep(0.0, 0.25, r)) * max(0.0, 0.5 - p) * 0.6; // the flash at the centre, as it starts
    }
    if (a <= 0.003) discard;
    gl_FragColor = vec4(uColor * a * 1.6, 1.0);
  }`;

/** rings spreading on the ground from a point: up to three at once (a pulse of `count` rings) */
export class GlowRing {
  readonly mesh: THREE.Mesh;
  private u: { uColor: { value: THREE.Color }; uPhase: { value: number[] } };

  constructor() {
    this.u = { uColor: { value: new THREE.Color("#ffa53a") }, uPhase: { value: [0, 0, 0] } };
    const g = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        uniforms: this.u,
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: RING_FRAG,
        transparent: true,
        depthWrite: false,
        depthTest: false, // on the ground, which is not flat: drawn over it
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        fog: false,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    this.mesh.name = "glow";
  }

  /** at `at` (a point on the ground), `radius` wide, its rings at these phases (0–1; outside: not drawn) */
  set(at: THREE.Vector3, radius: number, phases: readonly number[], color: THREE.ColorRepresentation) {
    this.mesh.position.copy(at);
    this.mesh.scale.setScalar(radius);
    for (let i = 0; i < 3; i++) this.u.uPhase.value[i] = phases[i] ?? 0;
    this.u.uColor.value.set(color);
  }
}
