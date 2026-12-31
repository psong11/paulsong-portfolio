import * as THREE from "three";
import { ink, type InkOptions } from "./ink";

/** One world at one size. Its root is scaled so whatever we're looking at is always ten units wide. */
export class Level {
  readonly scene = new THREE.Scene();
  readonly root = new THREE.Group();
  readonly sun = new THREE.DirectionalLight(0xffffff, 2.5);
  readonly uRoot = { value: new THREE.Vector4(0, 0, 0, 1) };
  /** How strongly contours are cut. Dense worlds want less. */
  contour = 0.92;
  tick: (t: number, dt: number) => void = () => {};

  constructor(sun: [number, number, number] = [-0.6, 0.9, 0.55], fill = 1.15, soft = 1.6) {
    this.scene.background = new THREE.Color("#ffffff");
    this.scene.add(this.root, new THREE.HemisphereLight(0xffffff, 0x9a9a9a, fill), this.sun, this.sun.target);
    this.sun.position.set(...sun).multiplyScalar(26);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.radius = soft;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.02;
    const c = this.sun.shadow.camera;
    c.left = c.bottom = -11; c.right = c.top = 11; c.near = 1; c.far = 70;
  }

  ink(o: InkOptions = {}) {
    const m = ink(o);
    m.userData.root = this.uRoot;
    return m;
  }

  add(geo: THREE.BufferGeometry, mat: THREE.Material, at: [number, number, number] = [0, 0, 0], parent: THREE.Object3D = this.root) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(...at);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  /** Put `focus` (this world's units) at the origin with `wide` units filling the frame. */
  place(focus: THREE.Vector3, wide: number) {
    const s = 10 / wide;
    this.root.scale.setScalar(s);
    this.root.position.copy(focus).multiplyScalar(-s);
    this.uRoot.value.set(this.root.position.x, this.root.position.y, this.root.position.z, 1 / s);
  }
}

export async function bin(url: string): Promise<ArrayBuffer> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url} answered ${r.status}`);
  const b = await r.arrayBuffer(), h = new Uint8Array(b, 0, 2);
  // Some hosts already unzip .gz on the way out.
  if (h[0] !== 0x1f || h[1] !== 0x8b) return b;
  return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
}

/** Small steady randomness, so the scene is the same scene every visit. */
export function dice(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
