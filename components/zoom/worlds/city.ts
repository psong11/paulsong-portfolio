import earcut from "earcut";
import * as THREE from "three";
import { chain, lines, type LineSet, type Seg } from "../ink";
import { bin, Level } from "../level";

export interface Main { s: string; in: number; lost: number; p: number[] }
interface Data { places: Record<string, { name: string; at: [number, number] }>; gates: { name: string; at: [number, number] }[]; water: number[][]; wood: number[][]; creeks: number[][]; pipes: Main[] }

/** Triangulate a ring so every face looks at the sky. */
function upward(r: number[]) {
  const t = earcut(r);
  for (let i = 0; i < t.length; i += 3) {
    const [a, b, c] = [2 * t[i], 2 * t[i + 1], 2 * t[i + 2]];
    if ((r[b + 1] - r[a + 1]) * (r[c] - r[a]) - (r[b] - r[a]) * (r[c + 1] - r[a + 1]) < 0) [t[i + 1], t[i + 2]] = [t[i + 2], t[i + 1]];
  }
  return t;
}

/** Bentonville in metres: x east, z south, origin on the square. */
export async function city(): Promise<Level & { data: Data; mains: LineSet }> {
  const L = new Level([-0.7, 0.75, 0.5], 1.1);
  const [data, b, s] = await Promise.all([fetch("/world/city.json").then((r) => r.json()) as Promise<Data>, bin("/world/buildings.bin.gz"), bin("/world/streets.bin.gz")]);
  const B = new Int16Array(b), S = new Int16Array(s);

  const flat = (rings: number[][], y: number) => {
    const pos: number[] = [], idx: number[] = [];
    for (const r of rings) { const v = pos.length / 3; for (let i = 0; i < r.length; i += 2) pos.push(r[i], y, r[i + 1]); for (const k of upward(r)) idx.push(v + k); }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    g.setIndex(idx);
    return g;
  };
  const ground = L.add(new THREE.CircleGeometry(160000, 48).rotateX(-Math.PI / 2), L.ink({ tone: 1.06, gap: 5 }));
  ground.castShadow = false;
  const wood = L.add(flat(data.wood, 1), L.ink({ tone: 1, wash: "#dbe6c8", side: THREE.DoubleSide }));
  const water = L.add(flat(data.water, 2), L.ink({ tone: 0.86, wash: "#c3dde1", ink: "#2f6a75", side: THREE.DoubleSide }));
  wood.castShadow = water.castShadow = false;

  const pos: number[] = [], nor: number[] = [], idx: number[] = [];
  const v = (x: number, y: number, z: number, n: number[]) => { pos.push(x, y, z); nor.push(...n); return pos.length / 3 - 1; };
  for (let i = 0; i < B.length; ) {
    const n = B[i++], h = (B[i++] / 10) * 1.9 + 1, ring: number[] = [];
    for (let k = 0; k < 2 * n; k++) ring.push(B[i++]);
    for (let k = 0; k < n; k++) {
      const j = (k + 1) % n, [x0, z0, x1, z1] = [ring[2 * k], ring[2 * k + 1], ring[2 * j], ring[2 * j + 1]];
      const l = Math.hypot(x1 - x0, z1 - z0) || 1, m = [(z1 - z0) / l, 0, -(x1 - x0) / l];
      const a = v(x0, 0, z0, m), c = v(x1, 0, z1, m), d = v(x0, h, z0, m), e = v(x1, h, z1, m);
      idx.push(a, d, c, c, d, e);
    }
    const top = pos.length / 3;
    for (let k = 0; k < n; k++) v(ring[2 * k], h, ring[2 * k + 1], [0, 1, 0]);
    for (const k of upward(ring)) idx.push(top + k);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  L.add(g, L.ink({ tone: 1.12, wash: "#f6ecda", side: THREE.DoubleSide, gap: 3.2 }));

  const roads: Seg[] = [];
  for (let i = 0; i < S.length; ) {
    const n = S[i++], half = S[i++], pts: number[][] = [];
    for (let k = 0; k < n; k++) pts.push([S[i++], 1.5, S[i++]]);
    roads.push(...chain(pts, { w: half > 90 ? 1.5 : 0.8 }));
  }
  const creeks = data.creeks.flatMap((c) => chain(Array.from({ length: c.length / 2 }, (_, k) => [c[2 * k], 2, c[2 * k + 1]])));
  L.root.add(lines(roads, { width: 0.6, color: "#a79a86" }).mesh, lines(creeks, { width: 0.8, color: "#2f6a75" }).mesh);

  // Heavier line, more customers who go cold if that main is shut on a 0°F morning.
  const mains = lines(
    data.pipes.flatMap((p, e) => chain(Array.from({ length: p.p.length / 2 }, (_, k) => [p.p[2 * k], 4, p.p[2 * k + 1]]), { w: 0.7 + Math.min(3.4, Math.sqrt(p.lost) / 16), v: e })),
    { width: 1.5, color: "#c4532a", over: true },
  );
  L.root.add(mains.mesh);
  L.contour = 0.34;
  return Object.assign(L, { data, mains });
}
