import * as THREE from "three";

/** water: ripples, the sky in it, the sun's glints, a lighter edge. Animated by `uTime` (the scene's own time, so it scrubs too) */
export function waterMaterial(sun: THREE.Vector3) {
  return new THREE.ShaderMaterial({
    fog: true,
    side: THREE.DoubleSide, // a strip faces up or down depending on which way its line runs
    // drawn over the ground, which is itself pulled forward (over the far ground under it)
    polygonOffset: true,
    polygonOffsetFactor: -6,
    polygonOffsetUnits: -6,
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uTime: { value: 0 },
        uSun: { value: sun.clone().normalize() },
        uDeep: { value: new THREE.Color("#3b6168") },
        uShallow: { value: new THREE.Color("#678a80") },
        uSky: { value: new THREE.Color("#b7c6c0") },
        uBank: { value: new THREE.Color("#8a7a58") },
      },
    ]),
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      varying vec2 vUv;
      varying vec3 vWorld;
      void main() {
        vUv = uv;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        vec4 mvPosition = viewMatrix * w;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform float uTime;
      uniform vec3 uSun, uDeep, uShallow, uSky, uBank;
      varying vec2 vUv;
      varying vec3 vWorld;
      float wave(vec2 p, vec2 d, float f, float s) { return sin(dot(p, d) * f + uTime * s); }
      void main() {
        vec2 p = vWorld.xz;
        // seen from far, the small ripples and the glints would flicker (finer than a pixel): they fade with distance
        float far = smoothstep(500.0, 2600.0, length(cameraPosition - vWorld));
        // ripples: a few crossing waves, their slopes bend the normal
        vec2 g = vec2(0.0);
        g += vec2(0.8, 0.6) * cos(dot(p, vec2(0.8, 0.6)) * 0.09 + uTime * 1.1) * 0.5;
        g += vec2(-0.5, 0.9) * cos(dot(p, vec2(-0.5, 0.9)) * 0.15 + uTime * 1.7) * 0.35;
        g += vec2(0.95, -0.3) * cos(dot(p, vec2(0.95, -0.3)) * 0.31 + uTime * 2.3) * 0.2 * (1.0 - far);
        g += vec2(0.2, 1.0) * cos(dot(p, vec2(0.2, 1.0)) * 0.6 + uTime * 3.1) * 0.12 * (1.0 - far);
        vec3 n = normalize(vec3(-g.x * 0.25, 1.0, -g.y * 0.25));
        vec3 v = normalize(cameraPosition - vWorld);
        float fres = pow(1.0 - max(dot(n, v), 0.0), 3.0);
        float edge = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x);
        vec3 col = mix(uShallow, uDeep, edge);
        col = mix(col, uSky, fres * 0.45 + 0.06);
        vec3 h = normalize(uSun + v);
        float spec = pow(max(dot(n, h), 0.0), 180.0) * 1.4 * (1.0 - far * 0.85);
        col += vec3(1.0, 0.92, 0.75) * spec;
        // the muddy margin where it meets the bank
        col = mix(uBank, col, smoothstep(0.0, 0.05, vUv.x) * smoothstep(1.0, 0.95, vUv.x));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}
