import * as THREE from "three";
import { dice, Level } from "../level";

// Caffeine, atom by atom, from PubChem's 3D record (CID 2519). Positions in angstroms.
export const CAFFEINE: [string, number, number, number][] = [["O", 1.5369, 2.045, 0], ["O", -3.0497, 1.0567, 0], ["N", -1.5451, -0.7182, 0], ["N", 1.9519, -0.9177, 0], ["N", -0.7653, 1.5749, 0], ["N", 0.2697, -2.3806, 0], ["C", 0.8035, -0.1792, 0], ["C", -0.21, -1.0983, 0], ["C", 0.6137, 1.2352, 0], ["C", -1.879, 0.6593, 0], ["C", 1.5789, -2.2369, 0], ["C", -2.5961, -1.7282, 0], ["C", 3.3104, -0.4298, 0], ["C", -1.0884, 2.998, 0], ["H", 2.2986, -3.0444, 0], ["H", -2.4913, -2.3499, -0.8948], ["H", -3.591, -1.2759, 0], ["H", -2.4907, -2.3495, 0.8946], ["H", 4.0023, -1.2759, 0], ["H", 3.4626, 0.1719, -0.8991], ["H", 3.4618, 0.1709, 0.9005], ["H", -0.2011, 3.6348, 0], ["H", -1.6904, 3.2184, 0.8881], ["H", -1.6926, 3.2193, -0.8849]];
export const BONDS: [number, number, number][] = [[0, 8, 2], [1, 9, 2], [2, 7, 1], [2, 9, 1], [2, 11, 1], [3, 6, 1], [3, 10, 1], [3, 12, 1], [4, 8, 1], [4, 9, 1], [4, 13, 1], [5, 7, 1], [5, 10, 2], [6, 7, 2], [6, 8, 1], [10, 14, 1], [11, 15, 1], [11, 16, 1], [11, 17, 1], [12, 18, 1], [12, 19, 1], [12, 20, 1], [13, 21, 1], [13, 22, 1], [13, 23, 1]];
const LOOK: Record<string, { r: number; tone: number; wash: string }> = {
  C: { r: 0.44, tone: 0.5, wash: "#cfc8bb" }, N: { r: 0.42, tone: 0.82, wash: "#8fa9e6" }, O: { r: 0.42, tone: 0.82, wash: "#e8917a" }, H: { r: 0.27, tone: 1.05, wash: "#ffffff" },
};

/** Ball and stick, reused at two sizes: a real molecule, and the model kit on the table. */
export function caffeine(L: Level, detail = 40): THREE.Group {
  const g = new THREE.Group(), ball = new THREE.SphereGeometry(1, detail, detail * 0.7), rod = new THREE.CylinderGeometry(1, 1, 1, 14, 1, true);
  const mats = Object.fromEntries(Object.entries(LOOK).map(([k, o]) => [k, L.ink({ tone: o.tone, wash: o.wash, own: true, gap: 4.4 })]));
  for (const [e, x, y, z] of CAFFEINE) L.add(ball, mats[e], [x, y, z], g).scale.setScalar(LOOK[e].r);
  const bond = L.ink({ tone: 0.9, own: true });
  for (const [a, b, order] of BONDS) {
    const p = new THREE.Vector3(...(CAFFEINE[a].slice(1) as [number, number, number])), q = new THREE.Vector3(...(CAFFEINE[b].slice(1) as [number, number, number]));
    const d = q.clone().sub(p), side = new THREE.Vector3(-d.y, d.x, 0).normalize();
    for (let k = 0; k < order; k++) {
      const m = L.add(rod, bond, [0, 0, 0], g), off = order === 2 ? (k ? 0.12 : -0.12) : 0;
      m.position.copy(p).add(q).multiplyScalar(0.5).addScaledVector(side, off);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
      m.scale.set(order === 2 ? 0.065 : 0.095, d.length(), order === 2 ? 0.065 : 0.095);
    }
  }
  return g;
}

export function molecule(): Level & { hero: THREE.Group } {
  const L = new Level([-0.6, 0.8, 0.7], 1.25, 3), hero = caffeine(L);
  L.root.add(hero);
  // The coffee it's dissolved in: water, drifting.
  const roll = dice(7), O = L.ink({ tone: 0.95, wash: "#f3d3c9", own: true }), H = L.ink({ tone: 1.1, own: true }), ball = new THREE.SphereGeometry(1, 20, 14);
  const drops = Array.from({ length: 34 }, () => {
    const w = new THREE.Group(), a = roll() * 6.283, r = 6.5 + roll() * 8;
    L.add(ball, O, [0, 0, 0], w).scale.setScalar(0.34);
    for (const k of [-1, 1]) L.add(ball, H, [k * 0.76 * 0.62, 0.59 * 0.62, 0], w).scale.setScalar(0.2);
    w.position.set(Math.cos(a) * r * 1.2, (roll() - 0.5) * 13, -Math.abs(Math.sin(a)) * r - 2);
    w.rotation.set(roll() * 6, roll() * 6, roll() * 6);
    L.root.add(w);
    return { w, y: w.position.y, k: roll() * 6, s: 0.2 + roll() * 0.4 };
  });
  L.tick = (t) => { for (const d of drops) { d.w.position.y = d.y + Math.sin(t * d.s + d.k) * 0.5; d.w.rotation.z += 0.0015 + d.s * 0.003; } };
  L.contour = 1;
  return Object.assign(L, { hero });
}
