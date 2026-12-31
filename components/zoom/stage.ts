import * as THREE from "three";
import { press, px } from "./ink";
import type { Level } from "./level";
import { city, type Main } from "./worlds/city";
import { earth, R, spot, STOPS as TOWNS } from "./worlds/earth";
import { BENCH, farm } from "./worlds/farm";
import { molecule } from "./worlds/molecule";
import { AT, table } from "./worlds/table";

type World = "earth" | "city" | "farm" | "table" | "molecule";
interface View { world: World; at: THREE.Vector3; wide: number; az: number; tilt: number; tall?: number; over?: number }
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// Each world sits inside the one before it: where, and how many of the outer world's units make one of its own.
// The last step is squeezed. At its true ratio you'd cross fifty million empty widths to reach the coffee's molecules.
const INSIDE: Record<Exclude<World, "earth">, { of: World; at: THREE.Vector3; unit: number }> = {
  city: { of: "earth", at: V(0, 0, 0), unit: 0.001 },
  farm: { of: "city", at: V(-3350, 0, 1250), unit: 1 },
  table: { of: "farm", at: BENCH, unit: 1 },
  molecule: { of: "table", at: AT.mug.clone().add(V(0, 0.079, 0)), unit: 0.0000125 },
};

/** One view per chapter, in reading order. `tall` widens the shot on phones and `over` looks down more steeply, to fill the height. */
export const VIEWS: View[] = [
  { world: "earth", at: V(300, -R * 0.93, -250), wide: 12900, az: -14, tilt: 60 },
  { world: "earth", at: V(0, -R * 0.93, 0), wide: 10800, az: 14, tilt: 56 },
  { world: "city", at: V(500, 0, 1100), wide: 5600, az: -24, tilt: 42 },
  { world: "farm", at: V(1.1, 2.3, -1.5), wide: 13, az: -19, tilt: 10 },
  { world: "table", at: AT.duck.clone().add(V(0, 0.235, 0)), wide: 0.6, az: -4, tilt: 13 },
  { world: "table", at: AT.plants.clone().add(V(-0.05, 0.22, 0.04)), wide: 0.68, az: 10, tilt: 27 },
  { world: "table", at: AT.forms.clone().add(V(0.05, 0.01, 0)), wide: 0.42, az: 8, tilt: 58 },
  { world: "table", at: AT.knit.clone().add(V(0.012, 0.008, -0.018)), wide: 0.225, az: 5, tilt: 54, tall: 0.96 },
  { world: "table", at: AT.voice.clone().add(V(0.02, 0.03, 0.01)), wide: 0.33, az: 6, tilt: 36 },
  { world: "table", at: AT.book.clone().add(V(0.09, 0.024, -0.012)), wide: 0.15, az: 9, tilt: 68 },
  { world: "molecule", at: V(0, 0.2, 0), wide: 10, az: 0, tilt: 8 },
  { world: "table", at: V(0.04, 0.12, 0.02), wide: 1.8, az: 0, tilt: 33, tall: 1.62, over: 52 },
];

const MOLECULE = VIEWS.findIndex((v) => v.world === "molecule");

/** The dive into the coffee starts by looking at the cup. */
const CUP: View = { world: "table", at: AT.mug.clone().add(V(0, 0.07, 0)), wide: 0.2, az: 4, tilt: 38 };
const CUP_AT = 0.4;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const step = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export interface Tag { el: HTMLElement; world: World; at: THREE.Vector3; chapter: number }

export class Stage {
  readonly worlds: Partial<{ earth: Awaited<ReturnType<typeof earth>>; city: Awaited<ReturnType<typeof city>>; farm: ReturnType<typeof farm>; table: Awaited<ReturnType<typeof table>>; molecule: ReturnType<typeof molecule> }> = {};
  /** Where the reader is, in chapters. Fractions are on the way. */
  goal = 0;
  /** Share of the screen the current text covers, for phones. */
  text = 0.45;
  /** Where the text column starts on a wide screen, in px. */
  inset = 75;
  get height() { return this.h; }
  private sheet = 0.45;
  private fit = 1.12;
  still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  tags: Tag[] = [];
  onMain: (m: Main | null, x: number, y: number) => void = () => {};
  onReady: (w: World) => void = () => {};

  private now = 0;
  private readonly gl: THREE.WebGLRenderer;
  private readonly cam = new THREE.PerspectiveCamera(22, 1, 0.1, 400);
  private readonly plates: THREE.WebGLRenderTarget[];
  private readonly print = press();
  private readonly flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly pointer = new THREE.Vector2(0, 0);
  private inside = false;
  private spin = 0; private spinGoal = 0; private drag = 0;
  private w = 0; private h = 0; private dpr = 1; private slow = 0; private last = 0; private frame = 0; private t = 0;
  private seen = true; private dead = false; private stale = 3;
  private readonly off: (() => void)[] = [];

  constructor(private readonly host: HTMLElement, canvas: HTMLCanvasElement) {
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
    this.gl.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = THREE.BasicShadowMap; // softened in ink.ts; comparison samplers put everything in shade on iOS
    this.gl.shadowMap.autoUpdate = false;
    this.plates = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { count: 2, samples: 4, type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }));
    this.dpr = Math.min(devicePixelRatio, innerWidth < 800 ? 1.6 : 1.75);

    const on = <K extends keyof WindowEventMap>(k: K, f: (e: WindowEventMap[K]) => void) => { addEventListener(k, f, { passive: true }); this.off.push(() => removeEventListener(k, f)); };
    on("resize", () => this.size());
    on("pointermove", (e) => {
      const r = this.host.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * 2 - 1;
      this.pointer.set(x, -(((e.clientY - r.top) / r.height) * 2 - 1));
      this.inside = e.pointerType === "mouse" && (e.target as HTMLElement | null)?.closest?.("[data-card]") == null;
    });
    // Drag to turn the globe or the molecule. Touch keeps scrolling the page unless the drag is sideways.
    const down = (e: PointerEvent) => {
      const c = Math.round(this.now);
      if (![0, 1, MOLECULE].includes(c)) return;
      let x = e.clientX;
      const move = (m: PointerEvent) => { const d = (m.clientX - x) * 0.35; x = m.clientX; this.spinGoal -= d; this.drag = d; };
      const up = () => { host.releasePointerCapture?.(e.pointerId); host.removeEventListener("pointermove", move); host.classList.remove("turning"); };
      host.classList.add("turning");
      host.setPointerCapture(e.pointerId);
      host.addEventListener("pointermove", move);
      host.addEventListener("pointerup", up, { once: true });
      host.addEventListener("pointercancel", up, { once: true });
    };
    host.addEventListener("pointerdown", down);
    this.off.push(() => host.removeEventListener("pointerdown", down));
    const io = new IntersectionObserver(([e]) => { this.seen = e.isIntersecting; if (this.seen) this.wake(); });
    io.observe(host);
    this.off.push(() => io.disconnect());
    this.size();
  }

  async load(fonts: { hand: string; hebrew: string; serif: string }) {
    const put = async <K extends World>(k: K, make: () => Promise<NonNullable<Stage["worlds"][K]>> | NonNullable<Stage["worlds"][K]>) => {
      const L = await make();
      if (this.dead) return;
      this.worlds[k] = L as Stage["worlds"][K];
      // Compile against the plate's own format, or the first frame of each world stutters.
      this.gl.setRenderTarget(this.plates[0]);
      await this.gl.compileAsync((L as Level).scene, this.cam);
      this.gl.setRenderTarget(null);
      this.stale = 3;
      this.onReady(k);
      this.wake();
    };
    await put("earth", () => earth());
    await Promise.all([put("city", city), put("table", () => table(fonts))]);
    await put("farm", farm);
    await put("molecule", molecule);
  }

  /** On phones, fit the first globe into the gap between the name and the line under it (px from the top). */
  gap(top: number, bottom: number) {
    const d = Math.min(this.w * 0.89, Math.max(120, bottom - top)), mid = (top + bottom) / 2;
    this.fit = (this.w * 0.995) / d;
    this.text = 1 - (2 * (mid - d * 0.07)) / this.h;
  }

  /** Land on a chapter at once, for reduced motion and first load. */
  jump() { this.now = this.goal; this.sheet = this.text; this.stale = 3; }
  /** Re-dye the knitting. */
  dye(strip: Uint8Array) { this.worlds.table?.knit.dye(strip, this.still); this.stale = 3; this.wake(); }
  wake() { if (!this.frame && !this.dead) { this.last = performance.now(); this.frame = requestAnimationFrame(this.loop); } }

  dispose() {
    this.dead = true;
    cancelAnimationFrame(this.frame);
    this.off.forEach((f) => f());
    for (const L of Object.values(this.worlds)) (L as Level).scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (Array.isArray(m.material) ? m.material : m.material ? [m.material] : []).forEach((x) => x.dispose()); });
    this.plates.forEach((p) => p.dispose());
    this.gl.dispose();
  }

  private size() {
    this.w = this.host.clientWidth; this.h = this.host.clientHeight;
    this.gl.setPixelRatio(this.dpr);
    this.gl.setSize(this.w, this.h, false);
    const W = Math.round(this.w * this.dpr), H = Math.round(this.h * this.dpr);
    this.plates.forEach((p) => p.setSize(W, H));
    this.print.uniforms.uRes.value.set(W, H);
    px.value = this.dpr;
    this.stale = 3;
  }

  private loop = (ms: number) => {
    this.frame = 0;
    if (this.dead || !this.seen) return;
    const gap = ms - this.last, dt = Math.min(0.05, gap / 1000);
    this.last = ms;
    this.t += dt;
    // If the machine can't keep up, print at a lower resolution instead of stuttering.
    this.slow = gap > 26 && gap < 200 ? this.slow + 1 : Math.max(0, this.slow - 0.5);
    if (this.slow > 45 && this.dpr > 1) { this.dpr = Math.max(1, this.dpr - 0.35); this.slow = 0; this.size(); }
    this.draw(dt);
    this.frame = requestAnimationFrame(this.loop);
  };

  private aim(v: View): View { return this.w < this.h ? { ...v, wide: v.wide * (v === VIEWS[0] ? this.fit : v.tall ?? 1.12), tilt: v.over ?? v.tilt } : v; }

  /** Camera and focus for a fractional chapter, in the units of the outer of the two worlds. */
  private path(p: number) {
    const i = Math.min(VIEWS.length - 2, Math.max(0, Math.floor(p)));
    let raw = Math.min(1, Math.max(0, p - i)), from = VIEWS[i], to = VIEWS[i + 1];
    if (to.world === "molecule") { if (raw < CUP_AT) { to = CUP; raw /= CUP_AT; } else { from = CUP; raw = (raw - CUP_AT) / (1 - CUP_AT); } }
    const a = this.aim(from), b = this.aim(to), t = step(0, 1, raw);
    const same = a.world === b.world;
    // Which of the two contains the other? The trip back out of the coffee runs the other way.
    const down = same || (b.world !== "earth" && INSIDE[b.world].of === a.world);
    const [o, n] = down ? [a, b] : [b, a], q = down ? t : 1 - t;
    const nest = same ? { at: V(0, 0, 0), unit: 1 } : INSIDE[n.world as Exclude<World, "earth">];
    const end = n.at.clone().multiplyScalar(nest.unit).add(nest.at), endWide = n.wide * nest.unit;
    const wide = Math.exp(lerp(Math.log(o.wide), Math.log(endWide), q));
    // Zooming toward a point: the point holds still in the frame while the world grows around it.
    const zoom = Math.abs(Math.log(o.wide / endWide));
    const k = lerp(q, (o.wide - wide) / (o.wide - endWide || 1), Math.min(1, zoom / 1.6));
    const at = o.at.clone().lerp(end, Number.isFinite(k) ? k : q);
    // Between things on the same table, lift back a little instead of dragging across it.
    const lift = same && i > 1 ? 1 + Math.sin(q * Math.PI) * 0.45 : 1;
    // Coffee is dark all the way down, so that change waits until the molecules are big enough to see.
    const [o0, o1, i0, i1] = n.world === "molecule" ? [0.72, 0.93, 0.7, 0.9] : [0.5, 0.78, 0.4, 0.68];
    const outer = same ? 1 : 1 - step(o0, o1, q), inner = same ? 0 : step(i0, i1, q);
    return { outer: { world: o.world, at, wide: wide * lift, ink: outer }, inner: same ? null : { world: n.world, at: at.clone().sub(nest.at).divideScalar(nest.unit), wide: wide / nest.unit, ink: inner }, az: lerp(a.az, b.az, t), tilt: lerp(a.tilt, b.tilt, t) + (o.world === "earth" && !same ? Math.sin(q * Math.PI) * 26 : 0), raw, i };
  }

  private draw(dt: number) {
    const before = this.now;
    this.now = this.still ? Math.round(this.goal) : this.now + (this.goal - this.now) * (1 - Math.exp(-dt * 5.2));
    if (Math.abs(this.goal - this.now) < 0.0002) this.now = this.goal;
    const s = this.path(this.now), chapter = Math.round(this.now), moving = Math.abs(this.now - before) > 1e-6 || Math.abs(this.text - this.sheet) > 0.001;
    const wideScreen = this.w >= 860, u = this.print.uniforms;

    // Hands-on state decays as you leave.
    const turnable = chapter === MOLECULE || chapter < 2;
    if (!turnable) this.spinGoal *= 1 - Math.min(1, dt * 4);
    else if (!this.host.classList.contains("turning")) { this.drag *= 0.94; this.spinGoal -= this.drag; }
    this.spin += (this.spinGoal - this.spin) * (1 - Math.exp(-dt * 9));
    const near = Math.max(0, 1 - Math.abs(this.now - chapter) * 3);

    // Text owns the left of a wide screen and the bottom of a tall one; the last chapter gets the whole width.
    const last = VIEWS.length - 1, open = step(last - 0.6, last, this.now);
    // Between chapters there is nothing to read, so the picture takes the whole sheet.
    const bloom = Math.max(open, step(0.1, 0.34, Math.abs(this.now - chapter)));
    this.sheet += (this.text - this.sheet) * (1 - Math.exp(-dt * 4));
    const text0 = (this.inset + 410) / this.w;
    const inL = wideScreen ? lerp(chapter === 0 ? 0.42 + (0.8 * Math.max(0, this.inset - 75)) / this.w : Math.min(0.46, text0 + 0.02), 0, open) : 0, inB = wideScreen ? lerp(0, 0.2, open) : lerp(Math.min(0.62, this.sheet), 0.26, open);
    u.uWide.value = wideScreen ? 1 : 0;
    u.uEdge.value = wideScreen && this.now > 0.5 ? 1 - open : 0;
    const text = text0;
    u.uClear.value.set(wideScreen ? lerp(chapter === 0 ? 0.05 : text - 0.02, -0.4, bloom) : lerp(this.sheet - 0.02, bloom > open ? -0.3 : 0.12, bloom), wideScreen ? lerp(chapter === 0 ? 0.12 : text + 0.15, -0.2, bloom) : lerp(this.sheet + 0.09, bloom > open ? -0.1 : 0.24, bloom));

    const cam = this.cam, aspect = this.w / this.h, half = Math.tan((cam.fov * Math.PI) / 360);
    const dist = 5 / half / Math.min(1 - inB, aspect * (1 - inL));
    const earthy = s.outer.world === "earth" ? s.outer.ink : 0;
    const drift = this.still ? 0 : Math.sin(this.t * 0.17) * 1.4;
    const az = (s.az + drift + (chapter === MOLECULE ? 0 : this.spin * (chapter < 2 ? 1 : 0) * Math.max(near, earthy > 0.99 ? 1 : 0))) * (Math.PI / 180), tilt = (s.tilt + (this.still ? 0 : this.pointer.y * -1.2)) * (Math.PI / 180);
    cam.aspect = aspect;
    cam.position.set(-Math.sin(az) * Math.cos(tilt) * dist, Math.sin(tilt) * dist, Math.cos(az) * Math.cos(tilt) * dist);
    cam.lookAt(0, 0, 0);
    cam.near = dist * 0.12; cam.far = dist * 14;
    cam.setViewOffset(this.w, this.h, (-inL * this.w) / 2, (inB * this.h) / 2, this.w, this.h);
    cam.updateProjectionMatrix(); cam.updateMatrixWorld();

    const { table: tb, molecule: ml, earth: er, city: ct } = this.worlds;
    if (tb) { const a = chapter === 4 || chapter === last; tb.duck.look.set(a && this.inside ? this.pointer.x * 1.2 - (chapter === 4 ? 0.45 : -0.1) : 0, a && this.inside ? this.pointer.y * 0.8 : 0); }
    if (ml) ml.hero.rotation.set(-0.22 + (this.still ? 0 : Math.sin(this.t * 0.4) * 0.05), 0.25 + (this.still ? 0 : Math.sin(this.t * 0.24) * 0.5) - this.spin * 0.02, 0.08);
    if (er) er.near(s.outer.world === "earth" ? s.outer.wide : 1e9);

    let used = 0;
    for (const v of [s.outer, s.inner]) {
      const L = v && (this.worlds[v.world] as Level | undefined);
      if (!v || !L || v.ink < 0.004) continue;
      L.place(v.at, v.wide);
      if (!this.still || this.stale) L.tick(this.t, dt);
      this.gl.shadowMap.needsUpdate = moving || this.stale > 0 || v.world === "table" || v.world === "molecule" || used > 0;
      this.gl.setRenderTarget(this.plates[used]);
      this.gl.clear();
      this.gl.render(L.scene, cam);
      const plate = this.plates[used];
      if (used === 0) { u.tA.value = plate.textures[0]; u.iA.value = plate.textures[1]; u.kA.value = v.ink; u.eA.value = L.contour * (1 - 0.3 * open); }
      else { u.tB.value = plate.textures[0]; u.iB.value = plate.textures[1]; u.kB.value = v.ink; u.eB.value = L.contour; }
      used++;
    }
    if (used < 2) u.kB.value = 0;
    if (!used) u.kA.value = 0;
    this.gl.setRenderTarget(null);
    this.gl.render(this.print.scene, this.flat);
    if (used) this.stale = Math.max(0, this.stale - 1);

    if (ct) this.pick(ct, near > 0.4 && chapter === 2);
    this.place(chapter, near);
  }

  private hot = -1;
  private pick(ct: NonNullable<Stage["worlds"]["city"]>, on: boolean) {
    let best = -1;
    if (on && this.inside) {
      const ray = new THREE.Raycaster();
      ray.setFromCamera(this.pointer, this.cam);
      const hit = ray.ray.intersectPlane(new THREE.Plane(V(0, 1, 0), -ct.root.position.y), V(0, 0, 0));
      if (hit) {
        const k = ct.root.scale.x, x = (hit.x - ct.root.position.x) / k, z = (hit.z - ct.root.position.z) / k;
        let d2 = 130 ** 2;
        ct.data.pipes.forEach(({ p }, e) => {
          for (let i = 0; i + 3 < p.length; i += 2) {
            const ax = p[i], az = p[i + 1], bx = p[i + 2] - ax, bz = p[i + 3] - az;
            const t = Math.min(1, Math.max(0, ((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz || 1))), dx = ax + bx * t - x, dz = az + bz * t - z, d = dx * dx + dz * dz;
            if (d < d2) { d2 = d; best = e; }
          }
        });
      }
    }
    ct.mains.uniforms.uHot.value.set("#241d16");
    ct.mains.uniforms.uPick.value = best;
    if (best !== this.hot || best >= 0) { this.hot = best; this.onMain(best < 0 ? null : ct.data.pipes[best], ((this.pointer.x + 1) / 2) * this.w, ((1 - this.pointer.y) / 2) * this.h); }
  }

  private place(chapter: number, near: number) {
    const p = V(0, 0, 0);
    for (const g of this.tags) {
      const L = this.worlds[g.world] as Level | undefined, on = !!L && g.chapter === chapter && near > 0.5;
      g.el.dataset.on = on ? "1" : "0";
      if (!on || !L) continue;
      p.copy(g.at).applyMatrix4(L.root.matrixWorld);
      if (g.world === "earth") { // hide towns on the far side
        const n = g.at.clone().add(V(0, R, 0)).normalize(), eye = this.cam.position.clone().normalize();
        if (n.dot(eye) < 0.12) g.el.dataset.on = "0";
      }
      p.project(this.cam);
      const gx = ((p.x + 1) / 2) * this.w, name = g.el.firstElementChild as HTMLElement | null;
      g.el.style.transform = `translate(${gx.toFixed(1)}px, ${(((1 - p.y) / 2) * this.h).toFixed(1)}px)`;
      // Near an edge, the name slides along its pin to stay on the sheet.
      if (name && this.w < 860) {
        const w = name.offsetWidth, left = g.el.classList.contains("left") ? gx - w - 12 : gx + 6;
        name.style.position = "relative";
        name.style.left = `${(Math.max(6, Math.min(this.w - w - 6, left)) - left).toFixed(1)}px`;
      }
    }
  }
}

export const TOWN = { gilroy: spot(TOWNS.gilroy, 20), boston: spot(TOWNS.boston, 20), home: spot(TOWNS.home, 20) };
export { AT };
export type { Main };
