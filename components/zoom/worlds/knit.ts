import * as THREE from "three";
import dyes from "@/content/dyes.json";
import { bin, type Level } from "../level";

// A piece of a cable scarf, still on the needle. Every stitch follows the yarn path
// Madeja's loom worked out for it (scripts/world/knit.mjs), and the colors are
// Madeja's samples of the real yarn, so this is the project itself, printed small.

export const strip = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** One trip round the skein, in metres. The dye repeats once each time. */
const ROUND = 1.4, PLIES = 4, TURN = 0.0085, R = 0.0013;

/** Round yarn along each path. u runs along the dye and v across the plies, so the twist shows. */
function yarn(paths: THREE.Vector3[][], radius: number, cuts: number, sides: number) {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
  let run = 0;
  const t = V(0, 0, 0), n = V(0, 1, 0), b = V(0, 0, 0), d = V(0, 0, 0), p = V(0, 0, 0), a = V(0, 0, 0), z = V(0, 0, 0);
  const on = (q: THREE.Vector3[], i: number, f: number, o: THREE.Vector3) => {
    const c = (k: number) => q[Math.min(q.length - 1, Math.max(0, k))], f2 = f * f, f3 = f2 * f;
    return o.set(0, 0, 0).addScaledVector(c(i - 1), (-f3 + 2 * f2 - f) / 2).addScaledVector(c(i), (3 * f3 - 5 * f2 + 2) / 2).addScaledVector(c(i + 1), (-3 * f3 + 4 * f2 + f) / 2).addScaledVector(c(i + 2), (f3 - f2) / 2);
  };
  for (const q of paths) {
    const steps = (q.length - 1) * cuts, first = pos.length / 3;
    for (let k = 0; k <= steps; k++) {
      const i = Math.min(q.length - 2, Math.floor(k / cuts)), f = k / cuts - i;
      on(q, i, f, p);
      if (k) run += p.distanceTo(z);
      z.copy(p);
      on(q, i, Math.min(1, f + 0.05), a); on(q, i, Math.max(0, f - 0.05), d);
      t.subVectors(a, d).normalize();
      // Carry the frame along so the twist is the yarn's own, not the curve's.
      n.addScaledVector(t, -n.dot(t));
      if (n.lengthSq() < 1e-6) n.set(0.3, 1, 0.2).addScaledVector(t, -t.dot(V(0.3, 1, 0.2)));
      n.normalize(); b.crossVectors(t, n);
      const w = radius * (k === 0 || k === steps ? 0.35 : 1);
      for (let s = 0; s <= sides; s++) {
        const th = (s / sides) * Math.PI * 2, c = Math.cos(th), e = Math.sin(th);
        d.set(0, 0, 0).addScaledVector(n, c).addScaledVector(b, e);
        pos.push(p.x + d.x * w, p.y + d.y * w, p.z + d.z * w); nor.push(d.x, d.y, d.z);
        uv.push(run / ROUND + 0.035 * Math.sin(run * 2.31), (s / sides) * PLIES + run / TURN);
        if (k < steps && s < sides) { const o = first + k * (sides + 1) + s, u = o + sides + 1; idx.push(o, o + 1, u, o + 1, u + 1, u); }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** The dyed strand as a picture: the colorway one way, the shade between plies the other. */
class Dye {
  static readonly H = 16;
  readonly map = new THREE.DataTexture(new Uint8Array(128 * Dye.H * 4).fill(255), 128, Dye.H, THREE.RGBAFormat);
  private from: Uint8Array; private to: Uint8Array; private k = 1;
  constructor(s: Uint8Array) {
    this.from = this.to = s;
    Object.assign(this.map, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 8 });
    this.paint();
  }
  set(s: Uint8Array, now: boolean) { this.from = this.now(); this.to = s; this.k = now ? 1 : 0; this.paint(); }
  tick(dt: number) { if (this.k < 1) { this.k = Math.min(1, this.k + dt / 0.7); this.paint(); } }
  /** The new color soaks in along the strand instead of switching. */
  private now() { return this.to.map((v, i) => { const f = Math.min(1, Math.max(0, this.k * 1.6 - (0.6 * Math.floor(i / 3)) / 127)); return Math.round(this.from[i] + (v - this.from[i]) * f); }); }
  private paint() {
    const c = this.now(), out = this.map.image.data as Uint8Array;
    for (let y = 0; y < Dye.H; y++) {
      const edge = Math.abs((y + 0.5) / Dye.H - 0.5) * 2, shade = 1.1 - 0.62 * edge ** 5;
      for (let x = 0; x < 128; x++) for (let d = 0; d < 3; d++) out[(y * 128 + x) * 4 + d] = Math.min(255, (c[x * 3 + d] * 0.86 + 34) * shade);
    }
    this.map.needsUpdate = true;
  }
}

export async function knitting(L: Level) {
  const data = new Int16Array(await bin("/world/knit.bin")), phone = innerWidth < 800;
  const group = new THREE.Group(), dye = new Dye(strip(dyes[0].strip));
  const wool = L.ink({ tone: 1.12, map: dye.map, gap: 3.6, fine: R * 2 });

  const rows: THREE.Vector3[][] = [];
  let o = 1 + data[0], low = 1e9, top = 0;
  for (let r = 0; r < data[0]; r++) {
    const row: THREE.Vector3[] = [];
    for (let i = 0; i < data[1 + r]; i++, o += 3) { row.push(V(data[o], data[o + 2], -data[o + 1]).multiplyScalar(1e-5)); low = Math.min(low, row[i].y); top = Math.max(top, -row[i].z); }
    rows.push(row);
  }
  // Lay it down: flat at the cast-on, propped a little where the needle holds it.
  const prop = (z: number) => 0.0035 * THREE.MathUtils.smoothstep(-z, 0, top);
  for (const p of rows.flat()) p.y += R - low + prop(p.z) + 0.0016 * (1 + Math.sin(p.x * 60 + p.z * 38)) * THREE.MathUtils.smoothstep(p.z, -0.03, 0.07);
  L.add(yarn(rows, R, phone ? 1 : 2, phone ? 5 : 7), wool, [0, 0, 0], group);

  // Bamboo needles: one holding the last row, one waiting.
  const bamboo = L.ink({ tone: 1, wash: "#e3c48d", gap: 3.4 }), needle = (len: number) => {
    const g = new THREE.Group();
    L.add(new THREE.CylinderGeometry(0.0024, 0.0024, len, 14), bamboo, [0, 0, 0], g);
    L.add(new THREE.ConeGeometry(0.0024, 0.012, 14), bamboo, [0, len / 2 + 0.006, 0], g);
    L.add(new THREE.SphereGeometry(0.0062, 18, 12), bamboo, [0, -len / 2, 0], g);
    group.add(g);
    return g;
  };
  const held = needle(0.235), y = R - low + prop(-top);
  held.rotation.z = Math.PI / 2; held.position.set(0.034, y, -top + 0.0036);
  const spare = needle(0.235);
  spare.rotation.set(0, 0.1, Math.PI / 2 - 0.016, "YXZ"); spare.position.set(0.05, 0.0045, 0.093);

  // The rest of the skein (madeja, in Spanish), twisted up the way Malabrigo sells it.
  const LONG = 0.2, hank: THREE.Vector3[][] = [];
  for (const side of [0, Math.PI]) for (let s = 0; s < 13; s++) hank.push(Array.from({ length: 34 }, (_, i) => {
    const f = i / 33, a = side + f * Math.PI * 2.6, q = (s / 13) * Math.PI * 2 + f * 5, full = 0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, Math.max(0, f * 1.04 - 0.02))) ** 0.45;
    const r = 0.0135 * full, m = 0.0125 * full;
    return V((f - 0.5) * LONG, 0.026 + Math.cos(a) * r + Math.cos(q) * m, Math.sin(a) * r + Math.sin(q) * m);
  }));
  const skein = L.add(yarn(hank, 0.0019, 1, phone ? 5 : 7), wool, [-0.02, 0, -0.128], group);
  skein.rotation.y = 0.2;
  // And the strand that joins them.
  L.add(yarn([[V(-0.064, y, -top + 0.004), V(-0.074, 0.006, -top - 0.002), V(-0.092, R, -0.07), V(-0.108, R, -0.09), V(-0.124, 0.004, -0.106), V(-0.116, 0.016, -0.112), V(-0.1, 0.022, -0.112)]], R, 10, phone ? 5 : 8), wool, [0, 0, 0], group);

  return { group, dye: (s: Uint8Array, now: boolean) => dye.set(s, now), tick: (dt: number) => dye.tick(dt) };
}
