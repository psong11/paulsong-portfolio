import * as THREE from "three";
import { chain, HATCH, INK, lines, px } from "../ink";
import { bin, Level } from "../level";

export const R = 6371; // km
export const HOME: [number, number] = [-94.2088, 36.3729]; // Bentonville square
const rad = Math.PI / 180;

const globe = ([lon, lat]: number[]) => new THREE.Vector3(Math.cos(lat * rad) * Math.cos(lon * rad), Math.sin(lat * rad), -Math.cos(lat * rad) * Math.sin(lon * rad));
// This world's origin is Bentonville: x east, y up, z south, just like the town map that waits below it.
const up = globe(HOME), east = new THREE.Vector3(-Math.sin(HOME[0] * rad), 0, -Math.cos(HOME[0] * rad)), south = new THREE.Vector3().crossVectors(east, up);
export const spot = (p: number[], lift = 0): THREE.Vector3 => {
  const g = globe(p).multiplyScalar(R + lift);
  return new THREE.Vector3(g.dot(east), g.dot(up) - R, g.dot(south));
};

export const STOPS: Record<string, [number, number]> = { gilroy: [-121.5683, 37.0058], boston: [-71.1167, 42.377], home: HOME };

export async function earth(): Promise<Level & { near: (wide: number) => void }> {
  const L = new Level([-0.75, 0.75, 0.35], 1.1);
  const load = (u: string) => new THREE.TextureLoader().loadAsync(u).then((t) => {
    t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
    return t;
  });
  const [map, relief, habitat, raw] = await Promise.all([load("/world/coast.webp"), load("/world/relief.webp"), load("/world/habitat.webp"), bin("/world/lines.bin")]);

  const mat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms: { uPx: px, map: { value: map }, relief: { value: relief }, habitat: { value: habitat }, uGeo: { value: new THREE.Matrix3().set(east.x, up.x, south.x, east.y, up.y, south.y, east.z, up.z, south.z) }, // Swing the cutting planes so their bullseye lands out at sea.
      uTurn: { value: new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.9, 0.5, 1.5))) }, uSun: { value: new THREE.Vector3(-0.62, 0.62, 0.48).normalize() }, uInk: { value: new THREE.Color(INK) } },
    vertexShader: "out vec3 vN; out vec3 vV; out float vZ; void main(){ vN = normal; vV = normalMatrix * normal; vec4 p = modelViewMatrix * vec4(position, 1.); vZ = -p.z; gl_Position = projectionMatrix * p; }",
    fragmentShader: /* glsl */ `
      precision highp float; in vec3 vN; in vec3 vV; in float vZ; uniform sampler2D map, relief, habitat; uniform mat3 uGeo, uTurn; uniform vec3 uSun, uInk;
      layout(location = 0) out vec4 o; layout(location = 1) out highp vec4 gInfo;
      ${HATCH}
      void main() {
        vec3 n = normalize(vN), g = uGeo * n;
        float lat = asin(clamp(g.y, -1., 1.)), lon = atan(-g.z, g.x);
        vec2 uv = vec2(lon / 6.2831853 + .5, lat / 3.14159265 + .5);
        // The seam at the date line would otherwise pick the blurriest mip.
        float u2 = fract(uv.x + .5) - .5;
        vec2 dx = vec2(abs(dFdx(uv.x)) < abs(dFdx(u2)) ? dFdx(uv.x) : dFdx(u2), dFdx(uv.y)), dy = vec2(abs(dFdy(uv.x)) < abs(dFdy(u2)) ? dFdy(uv.x) : dFdy(u2), dFdy(uv.y));
        float sea = (textureGrad(map, uv, dx, dy).r - .502) * 102.; // texels from the coast, + at sea
        float perPx = max(length(dx * vec2(4096., 2048.)), length(dy * vec2(4096., 2048.)));
        float land = 1. - smoothstep(-.6, .6, sea / max(perPx, .35));
        float lit = clamp(dot(n, uSun) * 1.05 + .42, 0., 1.);
        float limb = 1. - pow(1. - clamp(normalize(vV).z, 0., 1.), 3.) * .55;
        // Land: relief is the tone. The flat country is bare paper.
        float rel = clamp((textureGrad(relief, uv, dx * 1.8, dy * 1.8).r - .42) * 2.4, 0., 1.);
        float cutL = engrave(uTurn * n * 40., clamp(rel * mix(.62, 1., lit) * limb, 0., 1.), 3.7);
        // Sea: lines that follow the shore and thin out, then a few that follow the parallels.
        float shore = ruled(sea, .5 * exp(-max(sea, 0.) * .11), 4.2);
        float open = ruled(lat * 40., clamp((1. - lit * limb) * .62 - .03, 0., .7), 4.);
        float cutS = max(shore, open);
        float coast = 1. - smoothstep(.6, 1.5, abs(sea) / max(perPx, .02) / uPx);
        float grat = 0.;
        vec2 gr = vec2(lon, lat) * 57.29578 / 15.; vec2 fw = vec2(length(vec2(dx.x, dy.x)) * 24., length(vec2(dx.y, dy.y)) * 12.);
        vec2 gd = abs(fract(gr - .5) - .5) / max(fw * uPx, 1e-6); if (abs(lat) < 1.31) grat = 1. - smoothstep(.2, .9, min(gd.x, gd.y));
        vec3 hab = textureGrad(habitat, uv, dx, dy).rgb;
        vec3 wash = mix(vec3(.915, .95, .945), mix(vec3(1.), hab, .62), land);
        wash *= mix(.86, 1., lit);
        float cut = max(mix(cutS, cutL, land), max(coast, grat * .28 * (1. - land)));
        o = vec4(mix(wash, uInk, cut), 1.);
        gInfo = vec4(normalize(vV).xy * .5 + .5, .5, vZ);
      }`,
  });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(R, 256, 160), mat);
  ball.position.y = -R;
  L.root.add(ball);

  // State lines and rivers, for the fall into Arkansas.
  const D = new Int16Array(raw), states: ReturnType<typeof chain> = [], rivers: typeof states = [];
  for (let i = 0; i < D.length; ) {
    const kind = D[i++], n = D[i++], pts: number[][] = [];
    for (let k = 0; k < n; k++) pts.push(spot([D[i++] / 200, D[i++] / 200], 3).toArray());
    (kind ? rivers : states).push(...chain(pts));
  }
  const border = lines(states, { width: 0, dash: [38, 0], lift: 0.00004 }), river = lines(rivers, { width: 0, color: "#2f6a75", lift: 0.00004 });
  L.root.add(border.mesh, river.mesh);

  // The way here: Gilroy to Cambridge to Bentonville.
  const arc = (a: number[], b: number[], high: number) => {
    const p = globe(a), q = globe(b), w = p.angleTo(q);
    return Array.from({ length: 49 }, (_, i) => {
      const t = i / 48, v = p.clone().multiplyScalar(Math.sin((1 - t) * w) / Math.sin(w)).addScaledVector(q, Math.sin(t * w) / Math.sin(w)).multiplyScalar(R + 12 + high * 4 * t * (1 - t));
      return [v.dot(east), v.dot(up) - R, v.dot(south)];
    });
  };
  const route = lines(chain([...arc(STOPS.gilroy, STOPS.boston, 420), ...arc(STOPS.boston, STOPS.home, 260).slice(1)]), { width: 2.4, color: "#b3532f", lift: 0.0002 });
  L.root.add(route.mesh);
  L.contour = 1;
  // Borders and rivers ink themselves in on the way down; the route bows out.
  const near = (wide: number) => {
    const k = Math.min(1, Math.max(0, (6200 - wide) / 3200));
    border.uniforms.uWidth.value = 0.95 * k; river.uniforms.uWidth.value = 1.1 * k;
    border.mesh.visible = river.mesh.visible = k > 0.02;
    route.uniforms.uWidth.value = 2.4 * Math.min(1, Math.max(0, wide / 2500));
  };
  return Object.assign(L, { near });
}
