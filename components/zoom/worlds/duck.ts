import * as THREE from "three";
import { bin, type Level } from "../level";

interface Body { name: string; parent: number; pos: number[]; quat: number[]; joint: { name: string; axis: number[]; range: number[] } | null; parts: [string, number, number][] }

/** The standing crouch, in radians, from the Open Duck project's own home pose. */
const HOME: Record<string, number> = {
  left_hip_yaw: 0.002, left_hip_roll: 0.053, left_hip_pitch: -0.63, left_knee: 1.368, left_ankle: -0.784,
  right_hip_yaw: -0.003, right_hip_roll: -0.065, right_hip_pitch: 0.635, right_knee: 1.379, right_ankle: -0.796,
  neck_pitch: 0, head_pitch: 0, head_yaw: 0, head_roll: 0, left_antenna: 0, right_antenna: 0,
};

/** Open Duck Mini v2, from its published CAD (Apache-2.0), with all its joints. */
export class Duck {
  readonly group = new THREE.Group();
  /** Where the visitor is pointing: -1 to 1 each way. */
  look = new THREE.Vector2();
  /** The August bug: both hips told to turn the wrong way. */
  backwards = false;
  private wrong = 0;
  private nod = 0;
  private yaw = 0;
  private tip = 0;
  private readonly joints: Record<string, { node: THREE.Object3D; rest: THREE.Quaternion; axis: THREE.Vector3 }> = {};
  private readonly body = new THREE.Group();
  private readonly lean = new THREE.Group();
  private readonly feet: THREE.Object3D[] = [];

  static async load(L: Level) {
    const [bodies, raw] = await Promise.all([fetch("/world/duck.json").then((r) => r.json()) as Promise<Body[]>, bin("/world/duck.bin.gz")]);
    return new Duck(L, bodies, raw);
  }

  private constructor(L: Level, bodies: Body[], raw: ArrayBuffer) {
    const n = raw.byteLength / 9, P = new Int16Array(raw, 0, n * 3), N = new Int8Array(raw, n * 6, n * 3);
    const mats: Record<string, THREE.Material> = {
      shell: L.ink({ tone: 1.02, own: true, gap: 3.8 }), accent: L.ink({ tone: 0.92, wash: "#f2c14b", own: true, gap: 3.8 }), dark: L.ink({ tone: 0.42, wash: "#d9d2c6", own: true, gap: 3.4 }),
    };
    const nodes = bodies.map((b) => {
      const o = new THREE.Group();
      o.position.set(b.pos[0], b.pos[1], b.pos[2]);
      o.quaternion.set(b.quat[1], b.quat[2], b.quat[3], b.quat[0]);
      if (b.joint) this.joints[b.joint.name] = { node: o, rest: o.quaternion.clone(), axis: new THREE.Vector3(...b.joint.axis) };
      for (const [kind, start, count] of b.parts) {
        const g = new THREE.BufferGeometry(), p = new Float32Array(count * 3);
        for (let i = 0; i < count * 3; i++) p[i] = P[start * 3 + i] / 50000;
        g.setAttribute("position", new THREE.BufferAttribute(p, 3));
        g.setAttribute("normal", new THREE.BufferAttribute(N.slice(start * 3, (start + count) * 3), 3, true));
        L.add(g, mats[kind], [0, 0, 0], o);
      }
      return o;
    });
    bodies.forEach((b, i) => (b.parent < 0 ? this.body : nodes[b.parent]).add(nodes[i]));
    for (const i of [7, 20]) this.feet.push(nodes[i]);
    // The robot's own frame is x forward, z up.
    this.body.rotation.x = -Math.PI / 2;
    this.lean.add(this.body);
    this.group.add(this.lean);
    this.pose(0, 1);
  }

  bow() { this.nod = 1; }

  pose(t: number, dt: number) {
    const ease = (k: number) => 1 - Math.exp(-dt * k);
    this.wrong += ((this.backwards ? 1 : 0) - this.wrong) * ease(this.backwards ? 3.2 : 5);
    this.nod += (0 - this.nod) * ease(1.6);
    this.yaw += (this.look.x * 0.95 - this.yaw) * ease(4);
    this.tip += (this.look.y * 0.42 - this.tip) * ease(4);
    const w = this.wrong, bow = Math.sin(Math.min(1, this.nod) * Math.PI) * 0.55;
    // Told to turn the wrong way, a hip pushes hard, travels a couple of degrees, and shakes.
    const shake = w * Math.sin(t * 47) * 0.012, breathe = Math.sin(t * 1.7) * 0.014 * (1 - w);
    const a = { ...HOME };
    a.left_hip_pitch = HOME.left_hip_pitch * (1 - w * 0.93) + shake + breathe;
    a.right_hip_pitch = HOME.right_hip_pitch * (1 - w * 0.93) + shake - breathe;
    a.left_knee += -breathe * 2; a.right_knee += -breathe * 2;
    // Then the rail sags and the brain goes with it: head down, antennas down, tipping back off its feet.
    const dead = w * w * w;
    a.left_ankle -= 0.2 * w; a.right_ankle -= 0.2 * w;
    a.neck_pitch = 0.3 * bow + 0.55 * dead; a.head_pitch = this.tip * (1 - w) - bow - 0.78 * dead + Math.sin(t * 0.9) * 0.015 * (1 - w);
    this.lean.rotation.z = 0.36 * w + shake;
    a.head_yaw = this.yaw * (1 - w); a.head_roll = Math.sin(t * 0.6) * 0.05 + this.yaw * 0.12;
    a.left_antenna = Math.sin(t * 2.1) * 0.12 + this.nod * 0.6 - w * 1.2; a.right_antenna = -Math.sin(t * 2.1 + 0.8) * 0.12 - this.nod * 0.6 + w * 1.2;
    const q = new THREE.Quaternion();
    for (const [name, j] of Object.entries(this.joints)) j.node.quaternion.copy(j.rest).multiply(q.setFromAxisAngle(j.axis, a[name] ?? 0));
    // Keep the soles on the table and let the body fall forward around them.
    this.lean.position.set(0, 0, 0);
    this.group.updateWorldMatrix(true, true);
    const box = new THREE.Box3(), inv = this.group.matrixWorld.clone().invert(), p = new THREE.Vector3();
    let low = Infinity, fx = 0;
    for (const f of this.feet) {
      f.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.boundingBox ?? m.geometry.computeBoundingBox(); box.copy(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld).applyMatrix4(inv); low = Math.min(low, box.min.y); } });
      fx += f.getWorldPosition(p).applyMatrix4(inv).x / 2;
    }
    this.lean.position.set(-fx, -low, 0);
  }
}
