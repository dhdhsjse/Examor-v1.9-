// The map's drawing, on the graphics card (WebGL 2). One canvas, kept for the whole lesson and moved from one map scene to the next,
// so the pictures it holds (the painted world, its tiles) are sent to the card once. Everything is drawn in the map's own units
// (core/geo.ts `project`) through the camera: a centre and a scale, onto the 1600 × 900 stage; screen sizes (a border's width, a dot,
// a label) are in stage units, so they stay the same size on screen whatever the zoom.
//
// Why not SVG: an SVG map is drawn again in full, by the browser, on every frame the camera moves (every tile, every outline, every
// label), which a laptop's graphics could not keep up with. Here a frame only re-runs a few small programs over what the card
// already holds.
//
// How things are drawn:
// - pictures (the world, its tiles): squares with the picture on them;
// - filled shapes (regions, land, seas): with the stencil, as SVG fills them (any outline, with holes or crossings): each outline's
//   triangles from its first point count how many times each pixel is wound round, then a box over the shape colours the pixels
//   wound round at least once;
// - lines (borders, rivers, routes): each segment a box, coloured by its distance to the segment (round ends and joins, smooth
//   edges); the stencil lets each pixel of a line be coloured once, so a see-through line does not darken where segments meet;
// - dots and rings: a box each, coloured by the distance to the centre;
// - text: drawn once into a picture by the browser (so Arabic is joined and laid out right to left as it should be), then a square.
// Colours are premultiplied (colour × alpha), as the canvas is.

import type { Camera } from "../core/types";
import { project, scaleOf, VIEW_H, VIEW_W } from "../core/geo";

export type RGBA = readonly [number, number, number, number];

/** "#rgb", "#rrggbb" or "rgba(r, g, b, a)" as 0–1 channels (not premultiplied) */
export function rgba(css: string, alpha = 1): RGBA {
  const m = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/.exec(css);
  if (m) return [+m[1] / 255, +m[2] / 255, +m[3] / 255, (m[4] === undefined ? 1 : +m[4]) * alpha];
  let h = css.replace("#", "");
  if (h.length === 3) h = h.replace(/./g, (c) => c + c);
  const n = parseInt(h, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, alpha];
}

/** the view of one frame: what the camera looks at (map units) and how much it enlarges */
interface View {
  cx: number;
  cy: number;
  scale: number;
}

const VS_HEAD = `#version 300 es
precision highp float;
uniform vec2 uCenter;   // what the camera looks at (map units)
uniform float uScale;   // stage units a map unit
const vec2 STAGE = vec2(${VIEW_W}.0, ${VIEW_H}.0);
vec2 toStage(vec2 m) { return (m - uCenter) * uScale + STAGE * 0.5; }
vec4 clipOf(vec2 s) { return vec4(s.x / STAGE.x * 2.0 - 1.0, 1.0 - s.y / STAGE.y * 2.0, 0.0, 1.0); }
`;
const FS_HEAD = `#version 300 es
precision highp float;
out vec4 outColor;
`;

// an ink stain (a region spreading): inside when the distance from the start is under the radius, which wobbles with the angle; its
// lobes drift as it spreads (t). The same shape as the stain the SVG map drew, now worked out for each pixel.
const INK = `
uniform vec4 uInk;      // centre (map units), radius (map units, < 0: no stain), t
uniform vec2 uInkSeed;  // seed, smoothing (map units: about a pixel)
float ink(vec2 m) {
  if (uInk.z < 0.0) return 1.0;
  vec2 d = m - uInk.xy;
  float a = atan(d.y, d.x);
  float s = uInkSeed.x, t = uInk.w;
  float k = 1.0 + 0.2 * sin(3.0 * a + s + t * 2.1) + 0.11 * sin(7.0 * a - s * 1.7 - t * 3.3) + 0.05 * sin(13.0 * a + s * 2.3 + t * 5.0);
  return clamp((uInk.z * k - length(d)) / uInkSeed.y + 0.5, 0.0, 1.0);
}
`;

const PROGRAMS = {
  // a picture over a box of the map
  image: {
    vs: `${VS_HEAD}
in vec2 aCorner;
uniform vec4 uRect;   // x, y, width, height (map units)
out vec2 vUV;
void main() { vUV = aCorner; gl_Position = clipOf(toStage(uRect.xy + aCorner * uRect.zw)); }`,
    fs: `${FS_HEAD}
in vec2 vUV;
uniform sampler2D uTex;
uniform float uAlpha;
void main() { outColor = texture(uTex, vUV) * uAlpha; }`,
  },
  // a picture over the whole stage (the terrain drawn aside, put on the screen)
  screen: {
    vs: `#version 300 es
in vec2 aCorner;
out vec2 vUV;
void main() { vUV = vec2(aCorner.x, 1.0 - aCorner.y); gl_Position = vec4(aCorner * 2.0 - 1.0, 0.0, 1.0); }`,
    fs: `${FS_HEAD}
in vec2 vUV;
uniform sampler2D uTex;
uniform float uAlpha;
void main() { outColor = texture(uTex, vec2(vUV.x, 1.0 - vUV.y)) * uAlpha; }`,
  },
  // an outline's triangles from its first point, into the stencil only
  wind: {
    vs: `${VS_HEAD}
in vec2 aPos;
void main() { gl_Position = clipOf(toStage(aPos)); }`,
    fs: `${FS_HEAD}
void main() { outColor = vec4(0.0); }`,
  },
  // the colour of a filled shape, over its box (where the stencil says it is): plain, hatched, spreading like ink; on a painted map
  // it tints the terrain ("color" blending: the terrain's light and shade, the region's hue)
  fill: {
    vs: `${VS_HEAD}
in vec2 aCorner;
uniform vec4 uRect;
out vec2 vMap;
void main() { vMap = uRect.xy + aCorner * uRect.zw; gl_Position = clipOf(toStage(vMap)); }`,
    fs: `${FS_HEAD}
${INK}
in vec2 vMap;
uniform vec4 uColor;      // not premultiplied
uniform float uAlpha;
uniform vec2 uHatch;      // stripe period (map units, 0: none), on/off share
uniform sampler2D uBack;  // the terrain under it (when tinting)
uniform vec3 uTint;       // tint (1/0), the canvas size in pixels
float lum(vec3 c) { return dot(c, vec3(0.3, 0.59, 0.11)); }
vec3 setLum(vec3 c, float l) {
  c += l - lum(c);
  float L = lum(c), n = min(min(c.r, c.g), c.b), x = max(max(c.r, c.g), c.b);
  if (n < 0.0) c = L + (c - L) * L / (L - n);
  if (x > 1.0) c = L + (c - L) * (1.0 - L) / (x - L);
  return c;
}
void main() {
  float a = uColor.a * uAlpha * ink(vMap);
  if (uHatch.x > 0.0) {
    // stripes at 45°, as the SVG pattern was: the stripe over most of its colour, faint between
    float p = fract((vMap.x + vMap.y) * 0.70710678 / uHatch.x);
    float w = fwidth((vMap.x + vMap.y) * 0.70710678 / uHatch.x);
    float on = smoothstep(uHatch.y + w, uHatch.y - w, p) * smoothstep(-w, w, p);
    a *= mix(0.2, 0.85, on);
  }
  vec3 c = uColor.rgb;
  if (uTint.x > 0.5) {
    vec4 b = texture(uBack, gl_FragCoord.xy / uTint.yz);
    if (b.a > 0.0) c = setLum(uColor.rgb, lum(b.rgb / b.a));
  }
  if (a <= 0.0) discard;
  outColor = vec4(c * a, a);
}`,
  },
  // a line's segments (one box each, drawn many at once): coloured by the distance to the segment
  stroke: {
    vs: `${VS_HEAD}
in vec2 aCorner;           // -1..1 across the box
in vec4 aSeg;              // the segment's ends (map units)
in vec2 aLen;              // the line's length up to the segment, the segment's length (map units)
uniform float uPx;         // pixels a stage unit
uniform float uHalf;       // half the width (pixels)
uniform float uWant;       // how much of the line is drawn (map units)
out vec2 vPx;
flat out vec4 vEnds;       // the segment's ends (pixels)
out vec2 vMap;
void main() {
  if (aLen.x >= uWant) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec2 b = aSeg.zw;
  if (aLen.x + aLen.y > uWant && aLen.y > 0.0) b = mix(aSeg.xy, aSeg.zw, (uWant - aLen.x) / aLen.y);
  vec2 A = toStage(aSeg.xy) * uPx, B = toStage(b) * uPx;
  vec2 d = B - A;
  float l = length(d);
  vec2 dir = l > 0.0001 ? d / l : vec2(1.0, 0.0);
  vec2 n = vec2(-dir.y, dir.x);
  float e = uHalf + 1.5;
  vec2 p = (aCorner.x < 0.0 ? A - dir * e : B + dir * e) + n * aCorner.y * e;
  vPx = p;
  vEnds = vec4(A, B);
  vMap = (p / uPx - STAGE * 0.5) / uScale + uCenter;
  gl_Position = clipOf(p / uPx);
}`,
    fs: `${FS_HEAD}
${INK}
in vec2 vPx;
flat in vec4 vEnds;
in vec2 vMap;
uniform vec4 uColor;
uniform float uAlpha;
uniform float uHalf;
void main() {
  vec2 pa = vPx - vEnds.xy, ba = vEnds.zw - vEnds.xy;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
  float d = length(pa - ba * h);
  float a = clamp(uHalf - d + 0.5, 0.0, 1.0) * uColor.a * uAlpha * ink(vMap);
  if (a <= 0.003) discard;
  outColor = vec4(uColor.rgb * a, a);
}`,
  },
  // a dot or a ring at a place, sized on screen (stage units); soft: a glow fading out (a flash)
  circle: {
    vs: `${VS_HEAD}
in vec2 aCorner;
uniform vec2 uAt;          // the place (map units)
uniform vec2 uOffset;      // moved by (stage units)
uniform float uExtent;     // half the box (stage units)
uniform float uPx;
out vec2 vPx;
flat out vec2 vC;
void main() {
  vec2 c = toStage(uAt) + uOffset;
  vec2 p = c + (aCorner * 2.0 - 1.0) * uExtent;
  vPx = p * uPx;
  vC = c * uPx;
  gl_Position = clipOf(p);
}`,
    fs: `${FS_HEAD}
in vec2 vPx;
flat in vec2 vC;
uniform float uR;          // radius (pixels)
uniform float uLine;       // the ring's width (pixels; 0: none)
uniform vec4 uFill;        // not premultiplied
uniform vec4 uRing;
uniform float uAlpha;
uniform float uSoft;       // 1: a soft glow instead of an edge
void main() {
  float d = length(vPx - vC);
  float fill = uSoft > 0.5 ? smoothstep(uR, uR * 0.35, d) : clamp(uR - d + 0.5, 0.0, 1.0);
  float ring = uLine > 0.0 ? clamp(uLine * 0.5 - abs(d - uR) + 0.5, 0.0, 1.0) : 0.0;
  vec4 f = vec4(uFill.rgb, 1.0) * uFill.a * fill;
  vec4 r = vec4(uRing.rgb, 1.0) * uRing.a * ring;
  vec4 c = r + f * (1.0 - r.a);
  if (c.a <= 0.003) discard;
  outColor = c * uAlpha;
}`,
  },
  // a small shape in stage units (an arrowhead, a pointer's stem) at a place, turned and stretched
  shape: {
    vs: `${VS_HEAD}
in vec2 aPos;
uniform vec2 uAt;
uniform vec2 uOffset;
uniform float uTurn;
uniform vec2 uStretch;
void main() {
  vec2 p = aPos * uStretch;
  float c = cos(uTurn), s = sin(uTurn);
  gl_Position = clipOf(toStage(uAt) + uOffset + vec2(c * p.x - s * p.y, s * p.x + c * p.y));
}`,
    fs: `${FS_HEAD}
uniform vec4 uColor;
uniform float uAlpha;
void main() { float a = uColor.a * uAlpha; outColor = vec4(uColor.rgb * a, a); }`,
  },
  // a label's picture, at a place, turned; sized in stage units (screen) or map units (printed on the map)
  text: {
    vs: `${VS_HEAD}
in vec2 aCorner;
uniform vec2 uAt;
uniform vec2 uOffset;
uniform vec2 uSize;        // stage units
uniform vec2 uAnchor;      // the point of the picture that sits on the place (0–1)
uniform float uTurn;
out vec2 vUV;
void main() {
  vUV = aCorner;
  vec2 p = (aCorner - uAnchor) * uSize;
  float c = cos(uTurn), s = sin(uTurn);
  gl_Position = clipOf(toStage(uAt) + uOffset + vec2(c * p.x - s * p.y, s * p.x + c * p.y));
}`,
    fs: `${FS_HEAD}
in vec2 vUV;
uniform sampler2D uTex;
uniform float uAlpha;
void main() { outColor = texture(uTex, vUV) * uAlpha; }`,
  },
} as const;
type ProgramName = keyof typeof PROGRAMS;

interface Prog {
  p: WebGLProgram;
  u: Record<string, WebGLUniformLocation | null>;
  a: Record<string, number>;
}

/** a filled shape: its outlines' triangles (from each outline's first point) and its box */
export interface FillGeo {
  buf: WebGLBuffer;
  count: number;
  box: [number, number, number, number];
}
/** a line's segments, with the length up to each */
export interface StrokeGeo {
  vao: WebGLVertexArrayObject;
  buf: WebGLBuffer;
  count: number;
  length: number;
}
/** a picture on the card */
export interface Tex {
  tex: WebGLTexture;
  w: number;
  h: number;
  /** when it arrived (ms), to fade it in */
  at: number;
  /** never let go to make room (the whole world: it is under everything, and fills wherever a tile is missing) */
  keep?: boolean;
}

const QUAD = new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]);
const BOX = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
/** pictures of the painted world kept on the card at most (each tile is about 2 MB there) */
const MAX_PICTURES = 80;

export class MapGL {
  readonly canvas: HTMLCanvasElement;
  readonly gl: WebGL2RenderingContext;
  private progs = {} as Record<ProgramName, Prog>;
  private quad: WebGLBuffer;
  private quadVao: WebGLVertexArrayObject;
  private boxBuf: WebGLBuffer;
  private wind: WebGLVertexArrayObject;
  private shapeVao: WebGLVertexArrayObject;
  private shapeBuf: WebGLBuffer;
  private pictures = new Map<string, Tex | "loading">();
  private memos = new WeakMap<object, Map<string, unknown>>();
  private uploads: { url: string; img: HTMLImageElement; mip: boolean }[] = [];
  private back: { fb: WebGLFramebuffer; tex: WebGLTexture; w: number; h: number } | null = null;
  private view: View = { cx: 0, cy: 0, scale: 1 };
  /** pixels a stage unit */
  px = 1;
  lost = false;
  /** called when something it was waiting for (a picture) has arrived and the map should be drawn again */
  onChange: () => void = () => {};

  constructor() {
    this.canvas = document.createElement("canvas");
    this.canvas.className = "ls-map-canvas";
    const gl = this.canvas.getContext("webgl2", { antialias: true, stencil: true, premultipliedAlpha: true, alpha: true });
    if (!gl) throw new Error("WebGL 2 is not available");
    this.gl = gl;
    this.canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      this.lost = true;
    });
    for (const [name, src] of Object.entries(PROGRAMS)) this.progs[name as ProgramName] = this.compile(src.vs, src.fs);
    this.quad = this.buffer(QUAD);
    this.boxBuf = this.buffer(BOX);
    this.quadVao = gl.createVertexArray()!;
    gl.bindVertexArray(this.quadVao);
    this.attr(this.quad, 0, 2);
    this.wind = gl.createVertexArray()!;
    this.shapeVao = gl.createVertexArray()!;
    this.shapeBuf = gl.createBuffer()!;
    gl.bindVertexArray(null);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  private compile(vs: string, fs: string): Prog {
    const gl = this.gl;
    const shader = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
      return s;
    };
    const p = gl.createProgram()!;
    gl.attachShader(p, shader(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fs));
    // the box's corner is always attribute 0, so one vertex array serves every program that draws boxes
    gl.bindAttribLocation(p, 0, vs.includes("aCorner") ? "aCorner" : "aPos");
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p) ?? "program");
    const u: Prog["u"] = {};
    const a: Prog["a"] = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const info = gl.getActiveUniform(p, i)!;
      u[info.name] = gl.getUniformLocation(p, info.name);
    }
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES); i++) {
      const info = gl.getActiveAttrib(p, i)!;
      a[info.name] = gl.getAttribLocation(p, info.name);
    }
    return { p, u, a };
  }

  private buffer(data: Float32Array) {
    const gl = this.gl;
    const b = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    return b;
  }

  private attr(buf: WebGLBuffer, loc: number, size: number, stride = 0, offset = 0, divisor = 0) {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, offset);
    gl.vertexAttribDivisor(loc, divisor);
  }

  /** the program, in use, with the frame's view set */
  private use(name: ProgramName) {
    const gl = this.gl;
    const pr = this.progs[name];
    gl.useProgram(pr.p);
    if (pr.u.uCenter) gl.uniform2f(pr.u.uCenter, this.view.cx, this.view.cy);
    if (pr.u.uScale) gl.uniform1f(pr.u.uScale, this.view.scale);
    if (pr.u.uPx) gl.uniform1f(pr.u.uPx, this.px);
    return pr.u;
  }

  // ---- the canvas and the frame ----

  /** sizes the canvas's pixels: the stage's size on screen times `sharp` (more pixels when the picture is enlarged after, leaning) */
  resize(cssWidth: number, sharp: number) {
    const dpr = typeof devicePixelRatio === "number" ? devicePixelRatio : 1;
    // at most about 4K's worth of pixels (a big screen, leaning): beyond that, the frame costs more than it shows
    const k = Math.min(dpr * sharp, Math.sqrt(8.3e6 / (cssWidth * cssWidth * (VIEW_H / VIEW_W))));
    const w = Math.max(16, Math.round(cssWidth * k));
    const h = Math.round((w * VIEW_H) / VIEW_W);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.px = w / VIEW_W;
  }

  /** starts a frame for this camera: clears it, and sends waiting pictures to the card (a few a frame) */
  begin(c: Camera) {
    const gl = this.gl;
    const [cx, cy] = project(c.center);
    this.view = { cx, cy, scale: scaleOf(c) };
    // waiting pictures go to the card a few milliseconds' worth a frame (each is a few ms), so a burst never holds a frame up long
    const t0 = performance.now();
    while (this.uploads.length && performance.now() - t0 < 6) this.upload(this.uploads.shift()!);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clearStencil(0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
  }

  /** whether pictures are still waiting to be sent to the card (the map is drawn again until they are) */
  get busy() {
    return this.uploads.length > 0;
  }

  /** draws the terrain aside (to tint it with the regions after), then puts it on the screen; `draw` draws the terrain */
  terrain(draw: () => void, alpha: number) {
    const gl = this.gl;
    const { width: w, height: h } = this.canvas;
    if (!this.back || this.back.w !== w || this.back.h !== h) {
      if (this.back) {
        gl.deleteFramebuffer(this.back.fb);
        gl.deleteTexture(this.back.tex);
      }
      const tex = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      const fb = gl.createFramebuffer()!;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      this.back = { fb, tex, w, h };
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.back.fb);
    gl.clear(gl.COLOR_BUFFER_BIT);
    draw();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const u = this.use("screen");
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.back.tex);
    gl.uniform1i(u.uTex, 0);
    gl.uniform1f(u.uAlpha, alpha);
    gl.bindVertexArray(this.quadVao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  // ---- pictures ----

  /** a picture of the map, once it is on the card (else it is fetched, and `onChange` is called when it is there); `mip`: it is often
   * drawn smaller than it is (the whole world), so it keeps smaller copies to stay smooth */
  picture(url: string, mip = false): Tex | null {
    const had = this.pictures.get(url);
    if (had && had !== "loading") {
      // the most recently used last, so the oldest are let go first
      this.pictures.delete(url);
      this.pictures.set(url, had);
      return had;
    }
    if (!had) this.fetch(url, mip);
    return null;
  }

  /** whether a picture is on the card, ready to draw */
  has(url: string) {
    const p = this.pictures.get(url);
    return !!p && p !== "loading";
  }

  /** fetches pictures ahead of time (decoded off the main thread), so they are ready when the camera gets there */
  prefetch(urls: readonly string[]) {
    for (const u of urls) if (!this.pictures.has(u)) this.fetch(u, false);
  }

  private fetch(url: string, mip: boolean) {
    this.pictures.set(url, "loading");
    const img = new Image();
    img.src = url;
    img
      .decode()
      // the whole world (drawn smaller than it is) goes to the card at once: it is what shows under everything else, so a map is
      // never drawn without it; tiles wait their turn, a few a frame
      .then(() => (mip && !this.lost ? this.upload({ url, img, mip }) : this.uploads.push({ url, img, mip })))
      .catch(() => this.pictures.delete(url))
      .finally(() => this.onChange());
  }

  private upload({ url, img, mip }: { url: string; img: HTMLImageElement; mip: boolean }) {
    if (this.pictures.get(url) !== "loading") return;
    const gl = this.gl;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    if (mip) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.pictures.set(url, { tex, w: img.naturalWidth, h: img.naturalHeight, at: performance.now(), keep: mip });
    // too many on the card: the least recently drawn go (they are fetched again if needed)
    let over = [...this.pictures.values()].filter((p) => p !== "loading").length - MAX_PICTURES;
    for (const [k, p] of this.pictures) {
      if (over <= 0) break;
      if (p === "loading" || p.keep || k === url) continue;
      gl.deleteTexture(p.tex);
      this.pictures.delete(k);
      over--;
    }
  }

  /** a picture drawn over a box of the map: [west x, north y, width, height] in map units */
  image(t: Tex, box: readonly [number, number, number, number], alpha: number) {
    const gl = this.gl;
    const u = this.use("image");
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, t.tex);
    gl.uniform1i(u.uTex, 0);
    gl.uniform4f(u.uRect, box[0], box[1], box[2], box[3]);
    gl.uniform1f(u.uAlpha, alpha);
    gl.bindVertexArray(this.quadVao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  /** a picture made here (a label), sent to the card */
  texture(source: TexImageSource, w: number, h: number): Tex {
    const gl = this.gl;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return { tex, w, h, at: 0 };
  }

  drop(t: Tex) {
    this.gl.deleteTexture(t.tex);
  }

  // ---- shapes ----

  /** made once for `owner` (a lesson's map) on this canvas, then reused by every scene of the lesson (a region's outline…) */
  memo<T>(owner: object, key: string, make: () => T): T {
    let m = this.memos.get(owner);
    if (!m) this.memos.set(owner, (m = new Map()));
    if (!m.has(key)) m.set(key, make());
    return m.get(key) as T;
  }

  /** a filled shape's geometry, from its outlines (map units) */
  fillGeo(rings: readonly (readonly [number, number][])[]): FillGeo {
    const tri: number[] = [];
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const r of rings) {
      for (const [x, y] of r) {
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
      }
      for (let i = 1; i + 1 < r.length; i++) tri.push(r[0][0], r[0][1], r[i][0], r[i][1], r[i + 1][0], r[i + 1][1]);
    }
    return { buf: this.buffer(new Float32Array(tri)), count: tri.length / 2, box: [x0, y0, x1 - x0, y1 - y0] };
  }

  /** a line's geometry, from its paths (map units); `closed`: each path goes back to its start */
  strokeGeo(paths: readonly (readonly [number, number][])[], closed: boolean): StrokeGeo {
    const gl = this.gl;
    const data: number[] = [];
    let length = 0;
    for (const p of paths) {
      const n = closed ? p.length : p.length - 1;
      for (let i = 0; i < n; i++) {
        const a = p[i];
        const b = p[(i + 1) % p.length];
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        data.push(a[0], a[1], b[0], b[1], length, l);
        length += l;
      }
    }
    const buf = this.buffer(new Float32Array(data));
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    const pr = this.progs.stroke;
    this.attr(this.boxBuf, 0, 2);
    this.attr(buf, pr.a.aSeg, 4, 24, 0, 1);
    this.attr(buf, pr.a.aLen, 2, 24, 16, 1);
    gl.bindVertexArray(null);
    return { vao, buf, count: data.length / 6, length };
  }

  dropGeo(g: FillGeo | StrokeGeo) {
    this.gl.deleteBuffer(g.buf);
    if ("vao" in g) this.gl.deleteVertexArray(g.vao);
  }

  /** a filled shape: plain, or `hatch`ed (stripe period, map units), spreading as an ink stain (`ink`), tinting the terrain (`tint`) */
  fill(g: FillGeo, color: RGBA, alpha: number, o: { hatch?: number; ink?: InkState; tint?: boolean } = {}) {
    const gl = this.gl;
    if (alpha <= 0 || (o.ink && o.ink.r <= 0)) return;
    // 1. how many times each pixel is wound round, into the stencil (as SVG's "nonzero"); from a clear stencil, as the colour pass
    // leaves it set where it draws nothing (outside the ink)
    gl.clear(gl.STENCIL_BUFFER_BIT);
    gl.enable(gl.STENCIL_TEST);
    gl.colorMask(false, false, false, false);
    gl.stencilFunc(gl.ALWAYS, 0, 0xff);
    gl.stencilOpSeparate(gl.FRONT, gl.KEEP, gl.KEEP, gl.INCR_WRAP);
    gl.stencilOpSeparate(gl.BACK, gl.KEEP, gl.KEEP, gl.DECR_WRAP);
    this.use("wind");
    gl.bindVertexArray(this.wind);
    this.attr(g.buf, 0, 2);
    gl.drawArrays(gl.TRIANGLES, 0, g.count);
    // 2. the colour where it is wound round
    gl.colorMask(true, true, true, true);
    gl.stencilFunc(gl.NOTEQUAL, 0, 0xff);
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
    const u = this.use("fill");
    gl.uniform4f(u.uRect, g.box[0], g.box[1], g.box[2], g.box[3]);
    gl.uniform4f(u.uColor, color[0], color[1], color[2], color[3]);
    gl.uniform1f(u.uAlpha, alpha);
    gl.uniform2f(u.uHatch, o.hatch ?? 0, 0.45);
    this.inkUniforms(u, o.ink);
    gl.uniform3f(u.uTint, o.tint && this.back ? 1 : 0, this.canvas.width, this.canvas.height);
    if (o.tint && this.back) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.back.tex);
      gl.uniform1i(u.uBack, 0);
    }
    gl.bindVertexArray(this.quadVao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disable(gl.STENCIL_TEST);
  }

  /** a line `width` stage units wide (on screen), each pixel coloured once; `upTo`: only so much of it (map units) */
  stroke(g: StrokeGeo, color: RGBA, width: number, alpha: number, o: { upTo?: number; ink?: InkState } = {}) {
    const gl = this.gl;
    if (alpha <= 0 || width <= 0 || (o.ink && o.ink.r <= 0)) return;
    gl.clear(gl.STENCIL_BUFFER_BIT);
    gl.enable(gl.STENCIL_TEST);
    gl.stencilFunc(gl.EQUAL, 0, 0xff);
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
    const u = this.use("stroke");
    gl.uniform4f(u.uColor, color[0], color[1], color[2], color[3]);
    gl.uniform1f(u.uAlpha, alpha);
    gl.uniform1f(u.uHalf, (width * this.px) / 2);
    gl.uniform1f(u.uWant, o.upTo ?? 1e9);
    this.inkUniforms(u, o.ink);
    gl.bindVertexArray(g.vao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, g.count);
    gl.disable(gl.STENCIL_TEST);
  }

  private inkUniforms(u: Prog["u"], ink?: InkState) {
    const gl = this.gl;
    if (!ink || ink.r >= 1e8) gl.uniform4f(u.uInk, 0, 0, -1, 0);
    else gl.uniform4f(u.uInk, ink.cx, ink.cy, ink.r, ink.t);
    gl.uniform2f(u.uInkSeed, ink?.seed ?? 0, 1.2 / (this.view.scale * this.px));
  }

  /** a dot (`fill`) and/or ring (`ring`, `line` wide) of radius `r` (stage units) at a place, moved by `offset` (stage units) */
  circle(at: readonly [number, number], r: number, o: { fill?: RGBA; ring?: RGBA; line?: number; alpha?: number; soft?: boolean; offset?: readonly [number, number] }) {
    const gl = this.gl;
    const alpha = o.alpha ?? 1;
    if (alpha <= 0 || r <= 0) return;
    const u = this.use("circle");
    gl.uniform2f(u.uAt, at[0], at[1]);
    gl.uniform2f(u.uOffset, o.offset?.[0] ?? 0, o.offset?.[1] ?? 0);
    gl.uniform1f(u.uExtent, r + (o.line ?? 0) + 2);
    gl.uniform1f(u.uR, r * this.px);
    gl.uniform1f(u.uLine, (o.line ?? 0) * this.px);
    const f = o.fill ?? [0, 0, 0, 0];
    const g = o.ring ?? [0, 0, 0, 0];
    gl.uniform4f(u.uFill, f[0], f[1], f[2], f[3]);
    gl.uniform4f(u.uRing, g[0], g[1], g[2], g[3]);
    gl.uniform1f(u.uAlpha, alpha);
    gl.uniform1f(u.uSoft, o.soft ? 1 : 0);
    gl.bindVertexArray(this.quadVao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  /** a small shape (triangles, stage units) at a place: turned by `turn` (radians), stretched */
  shape(tris: Float32Array, at: readonly [number, number], color: RGBA, o: { turn?: number; stretch?: readonly [number, number]; offset?: readonly [number, number]; alpha?: number }) {
    const gl = this.gl;
    const alpha = o.alpha ?? 1;
    if (alpha <= 0) return;
    const u = this.use("shape");
    gl.uniform2f(u.uAt, at[0], at[1]);
    gl.uniform2f(u.uOffset, o.offset?.[0] ?? 0, o.offset?.[1] ?? 0);
    gl.uniform1f(u.uTurn, o.turn ?? 0);
    gl.uniform2f(u.uStretch, o.stretch?.[0] ?? 1, o.stretch?.[1] ?? 1);
    gl.uniform4f(u.uColor, color[0], color[1], color[2], color[3]);
    gl.uniform1f(u.uAlpha, alpha);
    gl.bindVertexArray(this.shapeVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.shapeBuf);
    gl.bufferData(gl.ARRAY_BUFFER, tris, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, tris.length / 2);
  }

  /** a label's picture at a place: `size` and `offset` in stage units, `anchor` the point of the picture on the place (0–1) */
  text(t: Tex, at: readonly [number, number], size: readonly [number, number], anchor: readonly [number, number], o: { offset?: readonly [number, number]; turn?: number; alpha?: number }) {
    const gl = this.gl;
    const alpha = o.alpha ?? 1;
    if (alpha <= 0) return;
    const u = this.use("text");
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, t.tex);
    gl.uniform1i(u.uTex, 0);
    gl.uniform2f(u.uAt, at[0], at[1]);
    gl.uniform2f(u.uOffset, o.offset?.[0] ?? 0, o.offset?.[1] ?? 0);
    gl.uniform2f(u.uSize, size[0], size[1]);
    gl.uniform2f(u.uAnchor, anchor[0], anchor[1]);
    gl.uniform1f(u.uTurn, o.turn ?? 0);
    gl.uniform1f(u.uAlpha, alpha);
    gl.bindVertexArray(this.quadVao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}

/** an ink stain at this moment: its centre (map units), radius (map units), how far it has spread (t), its own seed */
export interface InkState {
  cx: number;
  cy: number;
  r: number;
  t: number;
  seed: number;
}

let shared: MapGL | null = null;
/** the lesson's map canvas (one for the page, kept between map scenes); null where WebGL 2 is not available */
export function mapGL(): MapGL | null {
  if (shared && shared.lost) shared = null;
  if (!shared) {
    try {
      shared = new MapGL();
    } catch (e) {
      console.warn("lesson map:", e);
      return null;
    }
  }
  return shared;
}
