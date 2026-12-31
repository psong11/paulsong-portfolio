import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { chain, lines, type LineSet } from "../ink";
import { dice, Level } from "../level";

const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z);
const merge = (g: THREE.BufferGeometry[]) => mergeGeometries(g.map((x) => { const y = x.index ? x.toNonIndexed() : x; y.deleteAttribute("uv"); return y; }))!;

/** The work table where the sensor node sits. Everything after this is on a table. */
export const BENCH = new THREE.Vector3(0, 0.74, 0);

/** A small farm, drawn from photos of one: hoop houses, metal beds, a folding table in the sun. */
export function farm(): Level & { signal: LineSet } {
  const L = new Level([-0.8, 0.62, 0.45], 1.1, 2), roll = dice(3);
  const white = L.ink({ tone: 1.04 }), pale = L.ink({ tone: 0.9 }), dark = L.ink({ tone: 0.4, wash: "#d8d0c4" }), green = L.ink({ tone: 0.84, wash: "#a9c48b", side: THREE.DoubleSide }), soil = L.ink({ tone: 0.62, wash: "#d6bfa0" });
  L.add(new THREE.CircleGeometry(420, 64).rotateX(-Math.PI / 2), L.ink({ tone: 1.04, wash: "#f3f3e2", gap: 6 })).castShadow = false;

  // Hoop houses: ribs, a skin of plastic, and rows inside.
  const hoop = (x: number, z: number, w: number, len: number, n: number) => {
    const ribs: THREE.BufferGeometry[] = [];
    for (let i = 0; i <= n; i++) {
      const pts = Array.from({ length: 19 }, (_, k) => { const a = (k / 18) * Math.PI; return new THREE.Vector3(Math.cos(a) * w * 0.5, Math.sin(a) ** 0.72 * w * 0.44, -len / 2 + (i / n) * len); });
      ribs.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 36, 0.035, 6));
    }
    ribs.push(box(0.06, 0.06, len, 0, w * 0.44 - 0.05, 0));
    L.add(merge(ribs), pale, [x, 0, z]);
    const skin = new THREE.CylinderGeometry(w * 0.5, w * 0.5, len, 40, 1, true, -Math.PI * 0.31, Math.PI * 0.62).rotateX(-Math.PI / 2).scale(1, 0.88, 1);
    L.add(skin, L.ink({ tone: 1, wash: "#eef4f2", side: THREE.DoubleSide, gap: 5 }), [x, 0.05, z]);
    for (const k of [-1, 0, 1]) row(x + k * w * 0.27, z, len * 0.92, 0.42);
  };
  const tuft = new THREE.ConeGeometry(0.2, 0.42, 6, 1).translate(0, 0.21, 0);
  const row = (x: number, z: number, len: number, size: number) => {
    L.add(box(0.75, 0.12, len, x, 0, z), soil);
    const n = Math.floor(len / 0.42), m = new THREE.InstancedMesh(tuft, green, n), o = new THREE.Object3D();
    for (let i = 0; i < n; i++) { o.position.set(x + (roll() - 0.5) * 0.2, 0.1, z - len / 2 + (i + 0.5) * (len / n)); o.rotation.set((roll() - 0.5) * 0.4, roll() * 6, (roll() - 0.5) * 0.4); o.scale.setScalar(size * (1.4 + roll())); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }
    m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
    L.root.add(m);
  };
  hoop(-4.6, -17, 6.6, 24, 12); hoop(6.2, -18, 6.6, 24, 12);
  for (let i = 0; i < 6; i++) row(-10.5 - i * 1.5, -16, 22, 0.6);
  for (let i = 0; i < 5; i++) row(12 + i * 1.5, -17, 22, 0.55);

  // Raised metal beds.
  const bed = (x: number, z: number) => {
    const s = new THREE.CapsuleGeometry(0.62, 1.5, 4, 28).rotateZ(Math.PI / 2), g = new THREE.Shape();
    s.dispose();
    g.absarc(0.75, 0, 0.6, -Math.PI / 2, Math.PI / 2, false); g.absarc(-0.75, 0, 0.6, Math.PI / 2, Math.PI * 1.5, false);
    L.add(new THREE.ExtrudeGeometry(g, { depth: 0.72, bevelEnabled: false, curveSegments: 20 }).rotateX(-Math.PI / 2), L.ink({ tone: 0.86, wash: "#eedcb0" }), [x, 0, z]);
    for (let i = 0; i < 12; i++) { const m = L.add(tuft, green, [x + (roll() - 0.5) * 1.9, 0.68, z + (roll() - 0.5) * 0.7]); m.scale.setScalar(0.7 + roll() * 0.6); m.rotation.y = roll() * 6; }
  };
  bed(-3.9, 1.7); bed(3.6, -1.4); bed(5.2, 1.5);

  // Trees along the back.
  const crown = new THREE.IcosahedronGeometry(1, 3), p = crown.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + 0.16 * Math.sin(v.x * 5 + v.y * 4) * Math.sin(v.z * 5 + v.y * 3); p.setXYZ(i, v.x * k, v.y * k, v.z * k); }
  crown.computeVertexNormals();
  const tree = L.ink({ tone: 0.98, wash: "#c3d3a9", gap: 5 }), trunk = L.ink({ tone: 0.5, wash: "#c0a888" });
  for (let i = 0; i < 46; i++) {
    const a = -2.75 + (i / 45) * 2.36, r = 74 + roll() * 30, x = Math.cos(a) * r, z = Math.sin(a) * r, s = 3.4 + roll() * 3;
    L.add(crown, tree, [x, s * 1.5, z]).scale.set(s, s * (1 + roll() * 0.4), s);
    L.add(new THREE.CylinderGeometry(0.25, 0.32, s * 1.2, 8).translate(0, s * 0.6, 0), trunk, [x, 0, z]);
  }

  // The folding table, and the node reporting in.
  L.add(box(1.83, 0.05, 0.76, 0, 0.69, 0), white);
  L.add(merge([-0.78, 0.78].flatMap((x) => [box(0.035, 0.7, 0.035, x, 0, -0.3), box(0.035, 0.7, 0.035, x, 0, 0.3), box(0.035, 0.035, 0.6, x, 0.2, 0)])), dark);
  const panel = new THREE.Group(); panel.position.set(-0.12, 0.745, -0.1); panel.rotation.set(-0.7, 0.35, 0, "YXZ"); L.root.add(panel);
  L.add(box(0.52, 0.36, 0.02), pale, [0, 0, 0], panel);
  L.add(box(0.49, 0.33, 0.004, 0, 0.015, 0.011), L.ink({ tone: 0.42, wash: "#b9c8d8" }), [0, 0, 0], panel);
  L.add(merge([...[1, 2, 3, 4, 5, 6, 7].map((i) => box(0.003, 0.33, 0.002, -0.245 + i * 0.0612, 0.015, 0.014)), ...[1, 2, 3].map((i) => box(0.49, 0.003, 0.002, 0, 0.015 + i * 0.0825, 0.014))]), white, [0, 0, 0], panel);
  L.add(box(0.16, 0.06, 0.11, 0.32, 0.74, 0.1), L.ink({ tone: 0.75, wash: "#7fa6d8" }));
  L.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.1, 0.76, 0.0], [0.18, 0.75, 0.12], [0.24, 0.77, 0.11]].map((q) => new THREE.Vector3(...q))), 16, 0.006, 6), dark);
  // Its word going out: "I'm alive."
  const arcs = [0.35, 0.62, 0.9, 1.2, 1.5].flatMap((r, k) => chain(Array.from({ length: 25 }, (_, i) => { const a = (i / 24 - 0.5) * 1.15 + Math.PI / 2; return [0.32 + Math.cos(a) * r, 0.82 + Math.sin(a) * r, 0.1]; }), { v: k }));
  const signal = lines(arcs, { width: 1.9, color: "#3f63b5" });
  L.root.add(signal.mesh);
  L.tick = (t) => { const k = (t * 0.7) % 1; signal.uniforms.uDraw.value = 1e9; signal.uniforms.uWidth.value = 1.2 + Math.sin(k * Math.PI) * 1.4; };
  return Object.assign(L, { signal });
}
