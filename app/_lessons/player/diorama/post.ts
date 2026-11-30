import * as THREE from "three";

// The finish over the picture, so the city reads as a model on a museum table (the tilt-shift miniature look): the scene is drawn
// into a picture with depth, then
//   0. the clouds, drawn at half size into their own picture (they are soft, and were the dearest thing to draw in full), laid over
//      the scene after the occlusion (which no longer darkens them),
//   1. ambient occlusion: soft dark where things meet (half resolution, from the depth only),
//   2. the tilt-shift blur: a band across the picture stays sharp, above and below it melts (the lens's own depth blur mixed with a
//      band on the screen; computed at half resolution; what is far never blurs over a sharp thing in front of it),
//   3. bloom: a soft glow round the brightest things (glints on the water, the gilding, the sky by the sun),
//   4. the edges smoothed (FXAA: the scene is not multisampled, which cost ~20 ms a frame on a modest laptop; PERFORMANCE.md, rule 1),
//   5. the grade: neutral tone mapping, more saturation ("freshly painted"), soft contrast, warm highlights and clean blue shadows,
//      a vignette.
// Each step can be turned off by the speed watch (engine.ts). Everything is drawn with one full-screen triangle per step.

export interface PostOptions {
  ao: boolean;
  dof: boolean;
  bloom: boolean;
}

/** the band: where it is (0 bottom, 1 top), its half-height, how strong the blur is outside it (share of the picture's height) */
export interface Lens {
  center: number;
  half: number;
  amount: number;
  /** the distance in focus (metres) */
  focus: number;
}

const tri = () => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  return g;
};
const VERT = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const DEPTH = /* glsl */ `
  #include <packing>
  uniform sampler2D tDepth;
  uniform float uNear, uFar;
  float viewZ(vec2 uv) { return -perspectiveDepthToViewZ(textureLod(tDepth, uv, 0.0).x, uNear, uFar); }
`;

export class Post {
  private scene: THREE.WebGLRenderTarget;
  private aoRT: THREE.WebGLRenderTarget;
  private pre: THREE.WebGLRenderTarget;
  private clouds: THREE.WebGLRenderTarget;
  private half: THREE.WebGLRenderTarget;
  private bloomA: THREE.WebGLRenderTarget;
  private bloomB: THREE.WebGLRenderTarget;
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private quad = new THREE.Mesh(tri());
  private aoMat: THREE.ShaderMaterial;
  private cocMat: THREE.ShaderMaterial;
  private dofMat: THREE.ShaderMaterial;
  private brightMat: THREE.ShaderMaterial;
  private blurMat: THREE.ShaderMaterial;
  private finalMat: THREE.ShaderMaterial;
  private size = new THREE.Vector2(1, 1);

  constructor() {
    const rt = (type: THREE.TextureDataType = THREE.HalfFloatType) =>
      new THREE.WebGLRenderTarget(1, 1, { type, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
    // never multisampled (rule 1): the edges are smoothed in the final pass
    this.scene = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
    this.scene.depthTexture = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
    this.aoRT = rt(THREE.UnsignedByteType);
    this.pre = rt();
    this.clouds = rt();
    this.half = rt();
    this.bloomA = rt();
    this.bloomB = rt();
    this.quad.frustumCulled = false;

    const lens = {
      uBand: { value: new THREE.Vector3(0.5, 0.12, 0.018) },
      uFocus: { value: 1000 },
      uNear: { value: 1 },
      uFar: { value: 1000 },
    };
    // the blur of a point (a share of the picture's height): the band's, mixed with the lens's own (from its distance)
    const COC = /* glsl */ `
      uniform vec3 uBand;
      uniform float uFocus;
      float coc(vec2 uv, float z) {
        float dy = abs(uv.y - uBand.x);
        float band = uBand.z * pow(max(0.0, dy - uBand.y) / 0.5, 1.2);
        float phys = uBand.z * 1.6 * abs(1.0 - uFocus / max(z, 1.0));
        return min(mix(band, phys, 0.45), uBand.z * 1.4);
      }`;

    this.aoMat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      uniforms: { tDepth: { value: this.scene.depthTexture }, uRes: { value: new THREE.Vector2() }, uTan: { value: new THREE.Vector2() }, uRadius: { value: 6 }, ...lens },
      fragmentShader: /* glsl */ `
        ${DEPTH}
        uniform vec2 uRes, uTan;
        uniform float uRadius;
        varying vec2 vUv;
        vec3 viewPos(vec2 uv) { float z = viewZ(uv); return vec3((uv * 2.0 - 1.0) * uTan * z, -z); }
        float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main() {
          float d = texture2D(tDepth, vUv).x;
          if (d >= 1.0) { gl_FragColor = vec4(1.0); return; }
          vec3 p = viewPos(vUv);
          vec3 n = normalize(cross(dFdx(p), dFdy(p)));
          // the radius in pixels of a sphere of uRadius metres here
          float rpx = min(uRadius * uRes.y / (2.0 * uTan.y * -p.z), 48.0);
          if (rpx < 1.0) { gl_FragColor = vec4(1.0); return; }
          float sum = 0.0;
          float rot = hash(gl_FragCoord.xy) * 6.2832;
          const int N = 8;
          for (int i = 0; i < N; i++) {
            float f = (float(i) + 0.5) / float(N);
            float a = rot + float(i) * 2.39996;
            vec2 o = vec2(cos(a), sin(a)) * f * rpx / uRes;
            vec3 v = viewPos(vUv + o) - p;
            float vv = dot(v, v);
            sum += max(0.0, dot(v, n) - 0.02 * -p.z) / (vv + 0.05 * uRadius * uRadius) * smoothstep(uRadius * uRadius * 4.0, uRadius * uRadius, vv);
          }
          float ao = clamp(1.0 - 1.6 * uRadius * sum / float(N), 0.0, 1.0);
          gl_FragColor = vec4(vec3(ao), 1.0);
        }`,
    });

    // the blur in two steps: first each point's colour (with its occlusion) and distance, at half size; then the blur gathers those at
    // quarter size. On a modest laptop every read of a full-size picture costs ~1 ms (the memory is the limit, not the sums), so
    // the gathering reads only the small picture. (Gathering from the full pictures cost ~8 ms a frame.)
    this.cocMat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      uniforms: { tColor: { value: this.scene.texture }, tDepth: { value: this.scene.depthTexture }, tAO: { value: this.aoRT.texture }, tCloud: { value: this.clouds.texture }, uAO: { value: 1 }, uRes: { value: new THREE.Vector2() }, ...lens },
      fragmentShader: /* glsl */ `
        ${DEPTH}
        ${COC}
        uniform sampler2D tColor, tAO, tCloud;
        uniform float uAO;
        uniform vec2 uRes;
        varying vec2 vUv;
        void main() {
          vec3 c = textureLod(tColor, vUv, 0.0).rgb * mix(1.0, textureLod(tAO, vUv, 0.0).r, uAO);
          vec4 cl = textureLod(tCloud, vUv, 0.0);
          c = c * (1.0 - cl.a) + cl.rgb;
          gl_FragColor = vec4(c, viewZ(vUv));
        }`,
    });
    this.dofMat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      uniforms: { tPre: { value: this.pre.texture }, uRes: { value: new THREE.Vector2() }, ...lens },
      fragmentShader: /* glsl */ `
        ${COC}
        uniform sampler2D tPre;
        uniform vec2 uRes;
        varying vec2 vUv;
        void main() {
          vec4 c0 = textureLod(tPre, vUv, 0.0);
          float zc = c0.a;
          float cc = coc(vUv, zc) * uRes.y; // in pixels of the half picture
          // sharp here: the final pass does not use this point (it mixes the blur in from 0.8 pixels of the full picture)
          if (cc < 0.4) { gl_FragColor = vec4(c0.rgb, 1.0); return; }
          vec3 acc = c0.rgb;
          float wsum = 1.0;
          const int N = 12; // at quarter size, and blurred: more would not show
          float maxR = uBand.z * 1.4 * uRes.y;
          for (int i = 0; i < N; i++) {
            float f = sqrt((float(i) + 0.5) / float(N));
            float a = float(i) * 2.39996;
            float r = f * maxR;
            vec2 uv = vUv + vec2(cos(a), sin(a)) * r / uRes;
            vec4 s = textureLod(tPre, uv, 0.0);
            // a sample counts where its blur reaches here; one behind a sharper point only as far as that point's own blur (the
            // distances are half floats: "behind" leaves a margin)
            float w = smoothstep(r - 1.0, r + 1.0, coc(uv, s.a) * uRes.y);
            if (r + 1.0 > cc && s.a > zc * 1.003 + 1.0) w *= smoothstep(r - 1.0, r + 1.0, cc);
            acc += s.rgb * w;
            wsum += w;
          }
          gl_FragColor = vec4(acc / wsum, 1.0);
        }`,
    });

    this.brightMat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      // from the half-size picture (its colour), not the full one: a quarter of the memory read
      uniforms: { tColor: { value: this.pre.texture }, uTexel: { value: new THREE.Vector2() } },
      fragmentShader: /* glsl */ `
        uniform sampler2D tColor;
        uniform vec2 uTexel;
        varying vec2 vUv;
        void main() {
          // four reads between texels: each averages four of them, so the 4 × 4 half-size points round this one are all read
          vec3 c = texture2D(tColor, vUv + vec2(-1.0, -1.0) * uTexel).rgb + texture2D(tColor, vUv + vec2(1.0, -1.0) * uTexel).rgb;
          c += texture2D(tColor, vUv + vec2(-1.0, 1.0) * uTexel).rgb + texture2D(tColor, vUv + vec2(1.0, 1.0) * uTexel).rgb;
          c *= 0.25;
          float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
          gl_FragColor = vec4(c * smoothstep(0.95, 1.6, l), 1.0);
        }`,
    });
    this.blurMat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      uniforms: { tColor: { value: null }, uDir: { value: new THREE.Vector2() } },
      fragmentShader: /* glsl */ `
        uniform sampler2D tColor;
        uniform vec2 uDir;
        varying vec2 vUv;
        void main() {
          vec3 c = texture2D(tColor, vUv).rgb * 0.227;
          c += (texture2D(tColor, vUv + uDir * 1.385).rgb + texture2D(tColor, vUv - uDir * 1.385).rgb) * 0.316;
          c += (texture2D(tColor, vUv + uDir * 3.231).rgb + texture2D(tColor, vUv - uDir * 3.231).rgb) * 0.070;
          gl_FragColor = vec4(c, 1.0);
        }`,
    });

    this.finalMat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      uniforms: {
        tColor: { value: this.scene.texture },
        tDepth: { value: this.scene.depthTexture },
        tHalf: { value: this.half.texture },
        tAO: { value: this.aoRT.texture },
        tBloom: { value: this.bloomA.texture },
        tCloud: { value: this.clouds.texture },
        uAO: { value: 1 },
        uDof: { value: 1 },
        uBloom: { value: 1 },
        uExposure: { value: 0.92 },
        uRes: { value: new THREE.Vector2() },
        ...lens,
      },
      fragmentShader: /* glsl */ `
        ${DEPTH}
        ${COC}
        uniform sampler2D tColor, tHalf, tAO, tBloom, tCloud;
        uniform float uAO, uDof, uBloom, uExposure;
        uniform vec2 uRes;
        varying vec2 vUv;
        // Khronos PBR Neutral: keeps the paint's hues, only rolls the highlights off
        vec3 neutral(vec3 c) {
          float x = min(c.r, min(c.g, c.b));
          float off = x < 0.08 ? x - 6.25 * x * x : 0.04;
          c -= off;
          float peak = max(c.r, max(c.g, c.b));
          const float s = 0.76;
          if (peak < s) return c;
          const float d = 1.0 - s;
          float np = 1.0 - d * d / (peak + d - s);
          c *= np / peak;
          float g = 1.0 - 1.0 / (0.15 * (peak - np) + 1.0);
          return mix(c, vec3(np), g);
        }
        // FXAA (the simple form): along an edge, the picture is read a little to each side of it and blended. The brightness that
        // finds the edges is taken from the picture rolled off (c / (1 + c)), as it is not tone mapped yet
        float luma(vec3 c) { return dot(c / (1.0 + c), vec3(0.299, 0.587, 0.114)); }
        vec3 fxaa(vec2 uv, vec2 px) {
          vec3 m = texture2D(tColor, uv).rgb;
          float lnw = luma(texture2D(tColor, uv + vec2(-px.x, -px.y)).rgb);
          float lne = luma(texture2D(tColor, uv + vec2(px.x, -px.y)).rgb);
          float lsw = luma(texture2D(tColor, uv + vec2(-px.x, px.y)).rgb);
          float lse = luma(texture2D(tColor, uv + vec2(px.x, px.y)).rgb);
          float lm = luma(m);
          float lo = min(lm, min(min(lnw, lne), min(lsw, lse)));
          float hi = max(lm, max(max(lnw, lne), max(lsw, lse)));
          if (hi - lo < max(0.0312, hi * 0.125)) return m; // no edge here
          vec2 dir = vec2(-((lnw + lne) - (lsw + lse)), (lnw + lsw) - (lne + lse));
          float reduce = max((lnw + lne + lsw + lse) * 0.03125, 1.0 / 128.0);
          dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + reduce), -8.0, 8.0) * px;
          vec3 a = 0.5 * (texture2D(tColor, uv - dir / 6.0).rgb + texture2D(tColor, uv + dir / 6.0).rgb);
          vec3 b = 0.5 * a + 0.25 * (texture2D(tColor, uv - dir * 0.5).rgb + texture2D(tColor, uv + dir * 0.5).rgb);
          float lb = luma(b);
          return lb < lo || lb > hi ? a : b;
        }
        vec3 srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
        void main() {
          vec2 t = 1.0 / uRes;
          // how much of the blurred picture shows here (from the blur in pixels of the full picture)
          float blur = uDof > 0.5 ? smoothstep(0.8, 3.0, coc(vUv, viewZ(vUv)) * uRes.y) : 0.0;
          vec3 c;
          if (blur > 0.999) c = texture2D(tHalf, vUv).rgb; // only the blur shows: the sharp picture is not read at all
          else {
            // soft occlusion: the half-size picture read between its texels, twice
            float ao = (texture2D(tAO, vUv + t).r + texture2D(tAO, vUv - t).r) * 0.5;
            c = fxaa(vUv, t) * mix(1.0, ao, uAO);
            vec4 cl = texture2D(tCloud, vUv);
            c = c * (1.0 - cl.a) + cl.rgb;
            if (blur > 0.0) c = mix(c, texture2D(tHalf, vUv).rgb, blur);
          }
          c += texture2D(tBloom, vUv).rgb * 0.35 * uBloom;
          c = neutral(c * uExposure);
          // the grade: freshly painted (more saturated), soft contrast, warm lights and clean blue shadows
          float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
          c = mix(vec3(l), c, 1.1);
          c = mix(c, c * c * (3.0 - 2.0 * c), 0.22);
          c += vec3(0.02, 0.008, -0.012) * smoothstep(0.5, 1.0, l) + vec3(-0.014, 0.0, 0.026) * (1.0 - smoothstep(0.0, 0.4, l));
          // the vignette
          vec2 q = vUv - 0.5;
          c *= 1.0 - 0.32 * smoothstep(0.25, 0.75, dot(q, q) * 2.2);
          c = srgb(clamp(c, 0.0, 1.0));
          c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
  }

  setSize(w: number, h: number) {
    w = Math.max(2, Math.round(w));
    h = Math.max(2, Math.round(h));
    this.size.set(w, h);
    this.scene.setSize(w, h);
    const hw = Math.ceil(w / 2);
    const hh = Math.ceil(h / 2);
    const qw = Math.ceil(w / 4);
    const qh = Math.ceil(h / 4);
    this.aoRT.setSize(hw, hh);
    this.pre.setSize(hw, hh);
    this.clouds.setSize(hw, hh);
    // the blur gathered at quarter size (from the half-size points): it is blurred anyway, and four times fewer points to gather
    this.half.setSize(qw, qh);
    this.bloomA.setSize(qw, qh);
    this.bloomB.setSize(qw, qh);
    this.aoMat.uniforms.uRes.value.set(hw, hh);
    this.cocMat.uniforms.uRes.value.set(hw, hh);
    this.dofMat.uniforms.uRes.value.set(hw, hh);
    this.brightMat.uniforms.uTexel.value.set(1 / hw, 1 / hh);
    this.finalMat.uniforms.uRes.value.set(w, h);
  }

  /** one step: a triangle over the whole target (which is not cleared first: every pixel is drawn anyway) */
  private pass(r: THREE.WebGLRenderer, mat: THREE.Material, target: THREE.WebGLRenderTarget | null) {
    this.quad.material = mat;
    r.setRenderTarget(target);
    const clear = r.autoClear;
    r.autoClear = false;
    r.render(this.quad, this.cam);
    r.autoClear = clear;
  }

  /** compile every step's shader, and what `scene` gives (the scene's own), without blocking the page (a first use mid-scene would
   * stall a frame). Each is compiled for the picture it draws into: three makes a different shader for the screen and for a
   * picture, so one compiled for the wrong one would be compiled again, blocking, on first use. */
  compileAsync(r: THREE.WebGLRenderer, scene: () => Promise<unknown>[]) {
    const was = r.getRenderTarget();
    const quad = (m: THREE.Material) => {
      const q = new THREE.Mesh(this.quad.geometry, m);
      q.frustumCulled = false;
      return r.compileAsync(q, this.cam);
    };
    r.setRenderTarget(this.scene);
    const jobs = [...scene(), ...[this.aoMat, this.cocMat, this.dofMat, this.brightMat, this.blurMat].map(quad)];
    r.setRenderTarget(null);
    jobs.push(quad(this.finalMat));
    r.setRenderTarget(was);
    return Promise.all(jobs);
  }

  /** a frame: `scene`, then `clouds` over it at half size (a mesh whose material reads `tDepth`, `uNear`, `uFar`, `uRes` to hide
   * behind the scene), then the finish */
  render(r: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, lens: Lens, o: PostOptions, clouds?: THREE.Mesh) {
    // the lens, for every step
    for (const m of [this.aoMat, this.cocMat, this.dofMat, this.finalMat]) {
      m.uniforms.uNear.value = camera.near;
      m.uniforms.uFar.value = camera.far;
      m.uniforms.uFocus.value = lens.focus;
      m.uniforms.uBand.value.set(lens.center, lens.half, lens.amount);
    }
    const tanY = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    this.aoMat.uniforms.uTan.value.set(tanY * camera.aspect, tanY);
    this.aoMat.uniforms.uRadius.value = THREE.MathUtils.clamp(lens.focus * 0.008, 2.5, 14);

    r.setRenderTarget(this.scene);
    const clearColor = r.autoClearColor;
    r.autoClearColor = false; // the sky covers every pixel left (engine.ts): only the depth is cleared
    r.render(scene, camera);
    r.autoClearColor = clearColor;
    r.setRenderTarget(this.clouds);
    r.getClearColor(clearWas);
    const alpha = r.getClearAlpha();
    r.setClearColor(0x000000, 0);
    r.clear(true, false, false);
    r.setClearColor(clearWas, alpha);
    if (clouds) {
      const u = (clouds.material as THREE.ShaderMaterial).uniforms;
      u.tDepth.value = this.scene.depthTexture;
      u.uNear.value = camera.near;
      u.uFar.value = camera.far;
      u.uRes.value.set(this.clouds.width, this.clouds.height);
      const auto = r.autoClear;
      r.autoClear = false;
      r.render(clouds, camera);
      r.autoClear = auto;
    }
    if (o.ao) this.pass(r, this.aoMat, this.aoRT);
    this.cocMat.uniforms.uAO.value = this.finalMat.uniforms.uAO.value = o.ao ? 1 : 0;
    if (o.dof || o.bloom) this.pass(r, this.cocMat, this.pre); // the half-size picture, which the blur and bloom start from
    if (o.dof) this.pass(r, this.dofMat, this.half);
    this.finalMat.uniforms.uDof.value = o.dof ? 1 : 0;
    if (o.bloom) {
      this.pass(r, this.brightMat, this.bloomA);
      const [qw, qh] = [this.bloomA.width, this.bloomA.height];
      this.blurMat.uniforms.tColor.value = this.bloomA.texture;
      this.blurMat.uniforms.uDir.value.set(1 / qw, 0);
      this.pass(r, this.blurMat, this.bloomB);
      this.blurMat.uniforms.tColor.value = this.bloomB.texture;
      this.blurMat.uniforms.uDir.value.set(0, 1 / qh);
      this.pass(r, this.blurMat, this.bloomA);
    }
    this.finalMat.uniforms.uBloom.value = o.bloom ? 1 : 0;
    this.pass(r, this.finalMat, null);
  }
}

const clearWas = new THREE.Color();

/** Shadows of clouds sweeping over the model: every lit material darkens its sunlight under a drifting pattern of soft blobs */
export const cloudShade = { time: { value: 0 }, map: { value: null as THREE.Texture | null } };

/** the clouds' shadow pattern (made once): materials that are not lit (a relief's baked picture) read it themselves */
export function cloudShadeMap() {
  const N = 256;
  const c = document.createElement("canvas");
  c.width = c.height = N;
  const g = c.getContext("2d")!;
  g.fillStyle = "#000";
  g.fillRect(0, 0, N, N);
  let s = 5;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 26; i++) {
    const x = rnd() * N;
    const y = rnd() * N;
    const r = 14 + rnd() * 34;
    // drawn nine times over, so the pattern tiles without seams
    for (const dx of [-N, 0, N])
      for (const dy of [-N, 0, N]) {
        const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
        gr.addColorStop(0, "rgba(255,255,255,0.9)");
        gr.addColorStop(1, "rgba(255,255,255,0)");
        g.fillStyle = gr;
        g.beginPath();
        g.arc(x + dx, y + dy, r, 0, Math.PI * 2);
        g.fill();
      }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** give a lit material the clouds' shadows (once) */
export function withCloudShade(m: THREE.Material) {
  if (!(m instanceof THREE.MeshLambertMaterial || m instanceof THREE.MeshPhongMaterial) || m.userData.cloudShade) return;
  m.userData.cloudShade = true;
  cloudShade.map.value ??= cloudShadeMap();
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uCsTime = cloudShade.time;
    sh.uniforms.uCsMap = cloudShade.map;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vCsWorld;")
      .replace(
        "#include <project_vertex>",
        `#include <project_vertex>
        vec4 csw = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          csw = instanceMatrix * csw;
        #endif
        vCsWorld = (modelMatrix * csw).xz;`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vCsWorld;\nuniform float uCsTime;\nuniform sampler2D uCsMap;")
      .replace(
        "#include <lights_fragment_end>",
        `#include <lights_fragment_end>
        float csv = texture2D(uCsMap, vCsWorld / 2200.0 + vec2(uCsTime * 0.0042, uCsTime * 0.0016)).r;
        float cs = 1.0 - 0.5 * smoothstep(0.35, 0.75, csv);
        reflectedLight.directDiffuse *= cs;
        reflectedLight.directSpecular *= cs;`,
      );
  };
  m.needsUpdate = true;
}
