import * as THREE from "three";

// Everything in the zoom is printed, not rendered: tone becomes ruled lines, the
// way a copperplate engraver would cut it. The lines are planes sliced through
// the object, so they stay put on a surface as the camera moves, and they split
// in two each time the view closes in by half, so they are never too coarse or
// too fine at any size from a planet to an atom.

// Every color here is a printed color, so three.js must not re-interpret any of them.
THREE.ColorManagement.enabled = false;

// Shadows by hand: four plain depth reads, blended. Works where hardware comparison doesn't.
{
  const chunk = THREE.ShaderChunk.shadowmap_pars_fragment;
  const at = chunk.indexOf("float depth = textureLod( shadowMap, shadowCoord.xy, 0.0 ).r;", chunk.indexOf("#else // SHADOWMAP_TYPE_BASIC")), stop = chunk.indexOf("#endif", at) + 6;
  if (at > 0) THREE.ShaderChunk.shadowmap_pars_fragment = chunk.slice(0, at) + `
    vec2 st = shadowCoord.xy * shadowMapSize - .5, sf = fract(st), s0 = (floor(st) + .5) / shadowMapSize, s1 = s0 + 1. / shadowMapSize;
    vec4 lit = step(vec4(shadowCoord.z), vec4(textureLod(shadowMap, s0, 0.).r, textureLod(shadowMap, vec2(s1.x, s0.y), 0.).r, textureLod(shadowMap, vec2(s0.x, s1.y), 0.).r, textureLod(shadowMap, s1, 0.).r));
    shadow = mix(mix(lit.x, lit.y, sf.x), mix(lit.z, lit.w, sf.x), sf.y);` + chunk.slice(stop);
}

export const INK = "#241d16";
export const PAPER = "#faf7f0";

export const px = { value: 1 }; // device pixels per CSS pixel

export const HATCH = /* glsl */ `
  uniform float uPx;
  float ruled(float s, float dark, float gap) {
    float g = max(length(vec2(dFdx(s), dFdy(s))), 1e-12);
    float lod = log2(1.0 / (g * gap * uPx));
    float l0 = floor(lod), f = lod - l0;
    float k = exp2(l0), aa = g * k;
    float d0 = abs(fract(s * k - .5) - .5), d1 = .5 - d0;
    float w0 = dark * (1. - .5 * f) * .5, w1 = dark * .25 * f;
    float a = clamp((w0 - d0) / aa + .5, 0., 1.) * min(1., w0 / aa * 2.);
    float b = clamp((w1 - d1) / aa + .5, 0., 1.) * min(1., w1 / aa * 2.);
    return max(a, b);
  }
  // Highlights stay bare paper; shade gets one family of lines, shadow gets two.
  float engrave(vec3 p, float light, float gap) {
    float d = 1. - light;
    float one = ruled(dot(p, vec3(.42, .8, .43)), clamp((d - .1) * .82, 0., .78), gap);
    float two = d > .5 ? ruled(dot(p, vec3(-.63, .52, .58)), clamp((d - .52) * 1.15, 0., .62), gap * 1.12) : 0.;
    return max(one, two);
  }
`;

export interface InkOptions {
  /** 1 is white plaster, 0 is black iron. */
  tone?: number;
  /** A flat wash of color under the lines, like a hand-tinted plate. */
  wash?: string;
  /** Color of the lines themselves. */
  ink?: string;
  /** Line spacing in CSS pixels. */
  gap?: number;
  /** Rule lines in the object's own space, for things that move. */
  own?: boolean;
  side?: THREE.Side;
  map?: THREE.Texture;
  /** Width of the finest detail, in the world's own units. Too small to cut, it prints as tone instead of a tangle of lines. */
  fine?: number;
}

let ids = 1;

/** A Lambert material whose shading is cut into lines. Shadows and instancing still work. */
export function ink(o: InkOptions = {}): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff, side: o.side ?? THREE.FrontSide, ...(o.map && { map: o.map }) });
  const u = {
    uPx: px,
    uTone: { value: o.tone ?? 0.92 },
    uWash: { value: new THREE.Color(o.wash ?? "#ffffff") },
    uInk: { value: new THREE.Color(o.ink ?? INK) },
    uGap: { value: o.gap ?? 4.2 },
    uFine: { value: o.fine ?? 0 },
    uId: { value: ((ids++ * 0.61803) % 1) * 0.9 + 0.05 },
  };
  m.userData.u = u;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, { uRoot: (m.userData.root as object) ?? { value: new THREE.Vector4(0, 0, 0, 1) } });
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vInk; varying vec3 vNv; varying float vZ; uniform vec4 uRoot;")
      .replace("#include <project_vertex>", `#include <project_vertex>
        vec4 inkP = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          inkP = instanceMatrix * inkP;
        #endif
        ${o.own ? "vInk = inkP.xyz;" : "vInk = ((modelMatrix * inkP).xyz - uRoot.xyz) * uRoot.w;"}
        vNv = transformedNormal; vZ = -mvPosition.z;`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>
        layout(location = 1) out highp vec4 gInfo;
        varying vec3 vInk; varying vec3 vNv; varying float vZ;
        uniform float uTone, uGap, uId, uFine; uniform vec3 uWash, uInk;
        ${HATCH}`)
      .replace("#include <map_fragment>", o.map ? "vec4 plate = texture2D(map, vMapUv);" : "")
      .replace("#include <opaque_fragment>", `
        float L = clamp(dot(outgoingLight, vec3(.333)), 0., 1.) * uTone;
        float cut = engrave(vInk, L, uGap);
        vec3 wash = uWash * mix(.9, 1., L);
        ${o.map ? "wash *= plate.rgb; cut *= .8;" : ""}
        vec3 nv = normalize(vNv) * (gl_FrontFacing ? 1. : -1.);
        if (uFine > 0.) {
          float seen = smoothstep(2.5, 8., uFine / max(length(fwidth(vInk)), 1e-9) / uPx);
          wash *= mix(mix(.5, 1.08, L), 1., seen); cut *= mix(.25, 1., seen); nv.xy *= seen;
        }
        gl_FragColor = vec4(mix(wash, uInk, cut), 1.);
        gInfo = vec4(nv.xy * .5 + .5, uId, vZ);`)
      .replace("#include <tonemapping_fragment>", "").replace("#include <colorspace_fragment>", "");
  };
  m.customProgramCacheKey = () => `ink${o.own ? 1 : 0}${o.map ? 1 : 0}`;
  return m;
}

/** Ink lines of constant width on screen: rivers, routes, gas mains, molecule bonds. */
export interface LineSet {
  mesh: THREE.Mesh;
  uniforms: Record<string, THREE.IUniform>;
}
export interface Seg { a: number[]; b: number[]; w?: number; s?: number; v?: number }
export function lines(segs: Seg[], o: { color?: string; width?: number; dash?: [number, number]; over?: boolean; lift?: number } = {}): LineSet {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const A = new Float32Array(segs.length * 3), B = new Float32Array(segs.length * 3), C = new Float32Array(segs.length * 3);
  segs.forEach((q, i) => { A.set(q.a, i * 3); B.set(q.b, i * 3); C.set([q.w ?? 1, q.s ?? 0, q.v ?? 0], i * 3); });
  g.setAttribute("aA", new THREE.InstancedBufferAttribute(A, 3));
  g.setAttribute("aB", new THREE.InstancedBufferAttribute(B, 3));
  g.setAttribute("aC", new THREE.InstancedBufferAttribute(C, 3));
  g.instanceCount = segs.length;
  const uniforms = {
    uPx: px, uColor: { value: new THREE.Color(o.color ?? INK) }, uHot: { value: new THREE.Color("#b3532f") },
    uWidth: { value: o.width ?? 1.2 }, uRes: { value: new THREE.Vector2(1, 1) }, uTime: { value: 0 },
    uDash: { value: new THREE.Vector2(...(o.dash ?? [0, 0])) }, uDraw: { value: 1e9 }, uPick: { value: -1 }, uLift: { value: o.lift ?? 0 },
  };
  const mat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms, depthTest: !o.over, depthWrite: !o.over, side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      in vec3 aA, aB, aC; uniform vec2 uRes; uniform float uPx, uWidth, uLift; out float vS; flat out float vV;
      void main() {
        vec4 a = projectionMatrix * modelViewMatrix * vec4(aA, 1.), b = projectionMatrix * modelViewMatrix * vec4(aB, 1.);
        vec2 pa = a.xy / a.w * uRes, pb = b.xy / b.w * uRes, d = pb - pa;
        float len = length(d); d = len > 1e-4 ? d / len : vec2(1., 0.);
        float w = uWidth * aC.x * uPx;
        vec4 p = mix(a, b, position.x);
        vec2 off = (vec2(-d.y, d.x) * position.y + d * (position.x * 2. - 1.) * .5) * w;
        p.xy += off / uRes * p.w; p.z -= uLift * p.w;
        vS = aC.y + distance(aA, aB) * position.x; vV = aC.z;
        gl_Position = p;
      }`,
    fragmentShader: /* glsl */ `
      precision highp float; in float vS; flat in float vV; uniform vec3 uColor, uHot; uniform float uTime, uDraw, uPick; uniform vec2 uDash;
      layout(location = 0) out vec4 c; layout(location = 1) out highp vec4 gInfo;
      void main() {
        if (vS > uDraw) discard;
        if (uDash.x > 0. && fract((vS - uTime * uDash.y) / uDash.x) > .6) discard;
        c = vec4(abs(vV - uPick) < .5 ? uHot : uColor, 1.); gInfo = vec4(.5, .5, -20., 0.); // tells the press to leave this line alone
      }`,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = o.over ? 5 : 1;
  mesh.onBeforeRender = (r) => { r.getDrawingBufferSize(uniforms.uRes.value); };
  return { mesh, uniforms };
}

export const chain = (pts: number[][], extra: Partial<Seg> = {}): Seg[] => {
  let s = 0;
  return pts.slice(1).map((b, i) => {
    const a = pts[i], seg = { ...extra, a, b, s };
    s += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    return seg;
  });
};

/** Pulls the final print: up to two plates multiplied onto the paper, with contour lines cut around every edge. */
export function press() {
  const uniforms = {
    tA: { value: null as THREE.Texture | null }, iA: { value: null as THREE.Texture | null }, tB: { value: null as THREE.Texture | null }, iB: { value: null as THREE.Texture | null },
    kA: { value: 1 }, kB: { value: 0 }, eA: { value: 1 }, eB: { value: 1 }, uRes: { value: new THREE.Vector2() }, uPx: px,
    uPaper: { value: new THREE.Color(PAPER) }, uInk: { value: new THREE.Color(INK) }, uClear: { value: new THREE.Vector2() }, uEdge: { value: 0 }, uWide: { value: 1 },
  };
  const mat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms, depthTest: false, depthWrite: false,
    vertexShader: "out vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }",
    fragmentShader: /* glsl */ `
      precision highp float; in vec2 vUv; out vec4 o;
      uniform sampler2D tA, iA, tB, iB; uniform float kA, kB, eA, eB, uPx, uWide, uEdge; uniform vec2 uRes, uClear; uniform vec3 uPaper, uInk;
      float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
      float edge(sampler2D t, vec2 uv, float r) {
        vec2 e = r / uRes; vec4 c = texture(t, uv);
        if (c.b < 0.) return 0.;
        float m = 0.;
        for (int i = 0; i < 2; i++) {
          vec2 d = i == 0 ? vec2(e.x, 0.) : vec2(0., e.y);
          vec4 a = texture(t, uv + d), b = texture(t, uv - d);
          if (a.b < 0. || b.b < 0.) continue;
          float z = min(c.a, min(a.a, b.a));
          m = max(m, smoothstep(.006, .02, abs(a.a + b.a - 2. * c.a) / z));
          m = max(m, smoothstep(.16, .42, length(a.rg - b.rg)));
          m = max(m, step(.01, abs(a.b - c.b) + abs(b.b - c.b)) * .85);
        }
        return m;
      }
      void main() {
        // A hair of wander, so contours look cut by hand.
        vec2 q = gl_FragCoord.xy / uPx, w = (vec2(noise(q * .045), noise(q * .045 + 40.)) - .5) * 1.6 * uPx / uRes;
        float keep = uWide > .5 ? smoothstep(uClear.x, uClear.y, vUv.x) : smoothstep(uClear.x, uClear.y, vUv.y);
        // A bare margin for the ruler.
        keep *= mix(1., smoothstep(24., 132., (uRes.x - gl_FragCoord.x) / uPx), uEdge);
        float worn = .9 + .1 * noise(q * .7);
        vec3 a = texture(tA, vUv).rgb; a = mix(a, uInk, edge(iA, vUv + w, .8 * uPx) * eA);
        vec3 ink = mix(vec3(1.), a, kA * keep * worn);
        if (kB > .001) { vec3 b = texture(tB, vUv).rgb; b = mix(b, uInk, edge(iB, vUv + w, .8 * uPx) * eB); ink *= mix(vec3(1.), b, kB * keep * worn); }
        o = vec4(uPaper * ink, 1.);
      }`,
  });
  const scene = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  quad.frustumCulled = false;
  scene.add(quad);
  return { scene, uniforms };
}
