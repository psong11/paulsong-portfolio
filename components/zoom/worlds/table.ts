import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { chain, lines, type LineSet } from "../ink";
import { dice, Level } from "../level";
import { Duck } from "./duck";
import { knitting } from "./knit";
import { caffeine } from "./molecule";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z);
const can = (r0: number, r1: number, h: number, x = 0, y = 0, z = 0, n = 40) => new THREE.CylinderGeometry(r1, r0, h, n).translate(x, y + h / 2, z);
const tube = (pts: [number, number, number][], r: number, n = 40) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), n, r, 8);
const merge = (g: THREE.BufferGeometry[]) => mergeGeometries(g.map((x) => { const y = x.index ? x.toNonIndexed() : x; y.deleteAttribute("uv"); return y; }));

/** Where each thing sits, in metres from the middle of the table. */
export const AT = {
  duck: V(-0.22, 0, 0.02), plants: V(0.38, 0, -0.2), forms: V(0.14, 0, 0.32), voice: V(-0.72, 0, 0.3), book: V(0.62, 0, 0.24), mug: V(0.39, 0, 0.36),
  globe: V(-0.84, 0, -0.22), map: V(-0.6, 0, 0.03), node: V(0.9, 0, -0.2), kit: V(-0.09, 0, 0.4), eye: V(0.09, 0, 0.06), phone: V(0.67, 0, -0.06), knit: V(-0.4, 0, 0.35),
};

function print(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const c = cv.getContext("2d")!;
  c.fillStyle = "#fff"; c.fillRect(0, 0, w, h);
  c.fillStyle = c.strokeStyle = "#241d16";
  draw(c);
  const t = new THREE.CanvasTexture(cv);
  t.anisotropy = 16;
  return t;
}

/** A made-up form. No real camper's details appear anywhere on this site. */
const formPage = (hand: string, serif: string) => print(1024, 1320, (c) => {
  c.font = `600 50px ${serif}`; c.fillText("Ozark Natural Science Center", 90, 130);
  c.font = `italic 34px ${serif}`; c.fillText("Camp registration", 90, 184);
  c.lineWidth = 3; c.strokeRect(50, 50, 924, 1220);
  const rows: [string, string][] = [["Camper’s name", "Morgan Chisolm"], ["Date of birth", "2/07/03"], ["Address", "123 Maple Way"], ["City, state", "Bentonville, AR"], ["Session", "Summer"], ["Favorite thing outside", "salamanders!!"]];
  rows.forEach(([k, v], i) => {
    const y = 320 + i * 158;
    c.font = `30px ${serif}`; c.fillText(k, 90, y - 44);
    c.lineWidth = 2; c.beginPath(); c.moveTo(90, y + 30); c.lineTo(934, y + 30); c.stroke();
    c.save(); c.fillStyle = "#23408f"; c.font = `78px ${hand}`; c.translate(110, y + 16); c.rotate(-0.015 + (i % 3) * 0.008); c.fillText(v, 0, 0); c.restore();
  });
});

// Genesis 1, from the Westminster Leningrad Codex. The third verse is where the camera is headed.
const RIGHT = ["בְּרֵאשִׁית בָּרָא אֱלֹהִים אֵת הַשָּׁמַיִם וְאֵת הָאָרֶץ׃", "וְהָאָרֶץ הָיְתָה תֹהוּ וָבֹהוּ וְחֹשֶׁךְ עַל־פְּנֵי תְהוֹם וְרוּחַ אֱלֹהִים מְרַחֶפֶת עַל־פְּנֵי הַמָּיִם׃", "וַיֹּאמֶר אֱלֹהִים יְהִי אוֹר וַיְהִי־אוֹר׃", "וַיַּרְא אֱלֹהִים אֶת־הָאוֹר כִּי־טוֹב וַיַּבְדֵּל אֱלֹהִים בֵּין הָאוֹר וּבֵין הַחֹשֶׁךְ׃", "וַיִּקְרָא אֱלֹהִים ׀ לָאוֹר יוֹם וְלַחֹשֶׁךְ קָרָא לָיְלָה וַיְהִי־עֶרֶב וַיְהִי־בֹקֶר יוֹם אֶחָד׃"];
const LEFT = ["וַיֹּאמֶר אֱלֹהִים יְהִי רָקִיעַ בְּתוֹךְ הַמָּיִם וִיהִי מַבְדִּיל בֵּין מַיִם לָמָיִם׃", "וַיַּעַשׂ אֱלֹהִים אֶת־הָרָקִיעַ וַיַּבְדֵּל בֵּין הַמַּיִם אֲשֶׁר מִתַּחַת לָרָקִיעַ וּבֵין הַמַּיִם אֲשֶׁר מֵעַל לָרָקִיעַ ו͏ַיְהִי־כֵן׃", "וַיִּקְרָא אֱלֹהִים לָרָקִיעַ שָׁמָיִם וַיְהִי־עֶרֶב וַיְהִי־בֹקֶר יוֹם שֵׁנִי׃", "וַיֹּאמֶר אֱלֹהִים יִקָּווּ הַמַּיִם מִתַּחַת הַשָּׁמַיִם אֶל־מָקוֹם אֶחָד וְתֵרָאֶה הַיַּבָּשָׁה וַיְהִי־כֵן׃", "וַיִּקְרָא אֱלֹהִים ׀ לַיַּבָּשָׁה אֶרֶץ וּלְמִקְוֵה הַמַּיִם קָרָא יַמִּים וַיַּרְא אֱלֹהִים כִּי־טוֹב׃"];
const page = (hebrew: string, verses: string[], scale: number) => print(Math.round(1024 * scale), Math.round(1400 * scale), (c) => {
  c.scale(scale, scale);
  c.direction = "rtl"; c.textAlign = "right"; c.font = `58px ${hebrew}`;
  let y = 140;
  verses.forEach((v, k) => {
    let row = "";
    const rows: string[] = [];
    for (const w of v.split(" ")) { if (c.measureText(`${row} ${w}`).width > 830) { rows.push(row); row = w; } else row = row ? `${row} ${w}` : w; }
    rows.push(row);
    rows.forEach((r, i) => {
      if (y > 1340) return;
      if (verses === RIGHT && k === 2 && i === 0) { const w = c.measureText(r.split(" ")[0]).width; c.save(); c.fillStyle = "#f4d98f"; c.fillRect(930 - w - 8, y - 58, w + 16, 82); c.restore(); }
      c.fillText(r, 930, y); y += 92;
    });
    y += 16;
  });
});

export async function table(fonts: { hand: string; hebrew: string; serif: string }): Promise<Level & { duck: Duck; voice: LineSet; knit: Awaited<ReturnType<typeof knitting>>; props: Record<string, THREE.Object3D> }> {
  const L = new Level([-0.45, 1, 0.42], 1.2, 2.4), roll = dice(11);
  await Promise.all([document.fonts.load(`40px ${fonts.hand}`, "Morgan"), document.fonts.load(`40px ${fonts.hebrew}`, RIGHT[2]), document.fonts.load(`40px ${fonts.serif}`, "Ozark")]).catch(() => {});
  const [duck, knit, habitat, town] = await Promise.all([
    Duck.load(L),
    knitting(L),
    new THREE.TextureLoader().loadAsync("/world/habitat.webp"),
    fetch("/world/city.json").then((r) => r.json()).then((d: { pipes: { lost: number; p: number[] }[] }) => print(1184, 904, (c) => {
      c.translate(620, 420); c.scale(0.078, 0.078); c.strokeStyle = "#c4532a"; c.lineCap = "round";
      for (const { lost, p } of d.pipes) { c.lineWidth = 22 + Math.sqrt(lost) * 1.6; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); }
    })),
  ]);
  const props: Record<string, THREE.Object3D> = {};
  const group = (k: keyof typeof AT, turn = 0) => { const g = new THREE.Group(); g.position.copy(AT[k]); g.rotation.y = turn; L.root.add(g); props[k] = g; return g; };

  const white = L.ink({ tone: 1.04 }), pale = L.ink({ tone: 0.92 }), mid = L.ink({ tone: 0.7 }), dark = L.ink({ tone: 0.34, wash: "#d8d0c4", gap: 3.6 }), black = L.ink({ tone: 0.16, wash: "#bdb4a6", gap: 3.2 });
  const glass = L.ink({ tone: 0.5, wash: "#c9d3dc", gap: 3.4 }), clay = L.ink({ tone: 0.86, wash: "#e2a888" });

  // Table: five boards.
  const wood = L.ink({ tone: 0.97, wash: "#f3e6cf", gap: 5.4 });
  for (let i = 0; i < 5; i++) L.add(box(2.3, 0.035, 0.2095, 0, -0.035, -0.42 + i * 0.21), wood).castShadow = false;
  for (const [x, z] of [[-1.05, -0.45], [1.05, -0.45], [-1.05, 0.45], [1.05, 0.45]]) L.add(box(0.06, 0.7, 0.06, x, -0.74, z), pale);

  const d = group("duck", -Math.PI / 2 + 0.42);
  d.add(duck.group);

  // wy2z: a tomato and two zinnias, a pump line, and the Jetson's eye on them.
  const P = group("plants"), leaf = (() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0); s.bezierCurveTo(0.42, 0.1, 0.5, 0.5, 0, 1); s.bezierCurveTo(-0.5, 0.5, -0.42, 0.1, 0, 0);
    const g = new THREE.ShapeGeometry(s, 10), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, -0.35 * p.getY(i) ** 2 + 0.5 * p.getX(i) ** 2);
    g.computeVertexNormals();
    return g;
  })();
  const green = L.ink({ tone: 1.02, wash: "#b4cf93", side: THREE.DoubleSide, gap: 3.8 }), stem = L.ink({ tone: 0.7, wash: "#8fae74" }), soil = L.ink({ tone: 0.3, wash: "#a88f74" });
  const leaves: { m: THREE.Mesh; x: number; k: number }[] = [];
  const sprig = (at: THREE.Vector3, yaw: number, pitch: number, len: number) => {
    const m = L.add(leaf, green, [at.x, at.y, at.z], P);
    m.rotation.set(pitch, yaw, 0, "YXZ"); m.scale.setScalar(len);
    leaves.push({ m, x: pitch, k: roll() * 6 });
  };
  const pot = (x: number, z: number, r: number, h: number, m: THREE.Material) => { L.add(merge([can(r * 0.78, r, h, x, 0, z), can(r * 1.06, r * 1.06, h * 0.14, x, h * 0.88, z)]), m, [0, 0, 0], P); L.add(can(r * 0.96, r * 0.96, 0.004, x, h * 1.02, z), soil, [0, 0, 0], P); };
  pot(0, 0, 0.078, 0.13, black);
  const vine: [number, number, number][] = [[0, 0.13, 0], [0.012, 0.22, 0.008], [-0.01, 0.31, -0.004], [0.014, 0.4, 0.01], [0.004, 0.47, 0]];
  L.add(tube(vine, 0.0042), stem, [0, 0, 0], P);
  L.add(can(0.0025, 0.0025, 0.4, 0.02, 0.12, -0.012, 8), pale, [0, 0, 0], P);
  const curve = new THREE.CatmullRomCurve3(vine.map((p) => V(...p)));
  for (let i = 0; i < 13; i++) {
    const at = curve.getPoint(0.24 + i * 0.062), yaw = i * 2.4, reach = 0.085 - i * 0.003, dir = V(Math.sin(yaw), 0.25, Math.cos(yaw)), tip = at.clone().addScaledVector(dir, reach);
    L.add(tube([[at.x, at.y, at.z], [at.x + dir.x * reach * 0.5, at.y + reach * 0.3, at.z + dir.z * reach * 0.5], [tip.x, tip.y, tip.z]], 0.0017, 10), stem, [0, 0, 0], P);
    sprig(tip, yaw, 1.05, 0.078);
    for (const s of [-1, 1]) { sprig(at.clone().addScaledVector(dir, reach * 0.8), yaw + s * 1.0, 1.1, 0.062); sprig(at.clone().addScaledVector(dir, reach * 0.45), yaw + s * 1.25, 1.15, 0.048); }
  }
  const petal = L.ink({ tone: 0.95, wash: "#ea9a86", side: THREE.DoubleSide }), heart = L.ink({ tone: 0.6, wash: "#e8bd4a" });
  for (const [x, z, h] of [[-0.15, 0.07, 0.2], [0.15, 0.08, 0.16]]) {
    pot(x, z, 0.05, 0.08, clay);
    L.add(tube([[x, 0.08, z], [x + 0.008, h * 0.7, z], [x, h + 0.02, z + 0.006]], 0.0028, 14), stem, [0, 0, 0], P);
    for (let i = 0; i < 6; i++) sprig(V(x + 0.004, 0.1 + i * h * 0.1, z), i * 1.6, 1.0, 0.05);
    for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 12; i++) { const m = L.add(leaf, petal, [x, h + 0.022 + ring * 0.004, z + 0.006], P); m.rotation.set(1.42 - ring * 0.3, (i + ring * 0.5) * 0.5236, 0, "YXZ"); m.scale.set(0.022, 0.034 - ring * 0.009, 0.03); }
    L.add(new THREE.SphereGeometry(0.008, 16, 10), heart, [x, h + 0.028, z + 0.006], P);
  }
  L.add(tube([[-0.02, 0.15, 0.03], [-0.04, 0.17, 0.09], [-0.09, 0.03, 0.15], [-0.2, 0.006, 0.12], [-0.27, 0.006, 0.02]], 0.0032), pale, [0, 0, 0], P);
  const eye = group("eye", 2.3);
  L.add(merge([box(0.1, 0.018, 0.08, 0, 0.0, -0.07), box(0.09, 0.022, 0.07, 0, 0.018, -0.07)]), dark, [0, 0, 0], eye);
  for (const a of [0.3, 2.4, 4.5]) L.add(tube([[0, 0.12, 0], [Math.sin(a) * 0.045, 0, Math.cos(a) * 0.045]], 0.003, 4), dark, [0, 0, 0], eye);
  L.add(box(0.036, 0.036, 0.012, 0, 0.12, 0), pale, [0, 0, 0], eye);
  L.add(can(0.011, 0.011, 0.016, 0, 0, 0).rotateX(Math.PI / 2), black, [0, 0.138, 0.004], eye);
  L.add(tube([[0, 0.12, -0.005], [0.01, 0.09, -0.05], [0, 0.04, -0.06]], 0.004, 16), pale, [0, 0, 0], eye);

  group("knit", 0.07).add(knit.group);

  // ONSC: a stack of paper, and the phone reading it.
  const F = group("forms", 0.1);
  for (let i = 0; i < 9; i++) { const s = L.add(box(0.216, 0.0018, 0.279), white, [(roll() - 0.5) * 0.008, i * 0.002, (roll() - 0.5) * 0.008], F); s.rotation.y = (roll() - 0.5) * 0.07; }
  const top = L.add(new THREE.PlaneGeometry(0.216, 0.279).rotateX(-Math.PI / 2), L.ink({ tone: 1.08, map: formPage(fonts.hand, fonts.serif) }), [0, 0.0202, 0], F);
  top.castShadow = false;
  const ph = new THREE.Group(); ph.position.set(0.155, 0.004, 0.06); ph.rotation.y = -0.2; F.add(ph);
  L.add(box(0.072, 0.008, 0.147), dark, [0, 0, 0], ph);
  L.add(box(0.066, 0.001, 0.14), white, [0, 0.008, 0], ph);
  L.add(merge([0, 1, 2, 3].map((i) => box(i === 3 ? 0.03 : 0.05, 0.0006, 0.005, i === 3 ? -0.01 : 0, 0.009, -0.045 + i * 0.022))), mid, [0, 0, 0], ph);
  L.add(box(0.05, 0.0008, 0.014, 0, 0.009, 0.05), L.ink({ tone: 0.95, wash: "#8fbf8a" }), [0, 0, 0], ph);

  // Vayomer: Pi 5, breadboard, microphone, speaker.
  const Y = group("voice", 0.35);
  L.add(box(0.085, 0.0016, 0.056, 0, 0.004, 0), L.ink({ tone: 0.72, wash: "#9cc3a0" }), [-0.075, 0, -0.03], Y);
  L.add(merge([box(0.016, 0.014, 0.018, 0.034, 0.006, -0.016), box(0.016, 0.016, 0.014, 0.034, 0.006, 0.006), box(0.014, 0.014, 0.018, 0.034, 0.006, 0.022), box(0.018, 0.003, 0.018, -0.006, 0.006, 0)]), pale, [-0.075, 0, -0.03], Y);
  L.add(box(0.052, 0.009, 0.005, 0, 0.006, 0), black, [-0.085, 0, -0.054], Y);
  L.add(box(0.165, 0.009, 0.055), white, [0.02, 0, 0.05], Y);
  L.add(merge(Array.from({ length: 56 }, (_, i) => box(0.0018, 0.0006, 0.0018, -0.07 + (i % 28) * 0.0052, 0.009, i < 28 ? 0.012 : -0.012))), dark, [0.02, 0, 0.05], Y);
  L.add(can(0.007, 0.007, 0.004, 0, 0, 0), L.ink({ tone: 0.7, wash: "#e2bf62" }), [-0.03, 0.013, 0.05], Y);
  L.add(box(0.02, 0.004, 0.014), dark, [0.05, 0.009, 0.05], Y);
  const spk = new THREE.Group(); spk.position.set(0.075, 0, -0.045); spk.rotation.y = -0.2; Y.add(spk);
  L.add(box(0.062, 0.07, 0.03), pale, [0, 0, 0], spk);
  L.add(new THREE.LatheGeometry([[0.004, 0.0], [0.012, 0.001], [0.022, 0.007], [0.026, 0.009], [0.028, 0.006]].map((p) => new THREE.Vector2(...(p as [number, number]))), 40).rotateX(Math.PI / 2), dark, [0, 0.036, 0.0145], spk);
  const wire = (a: [number, number, number], b: [number, number, number], h: number, c: string) => L.add(tube([a, [(a[0] * 2 + b[0]) / 3, h, (a[2] * 2 + b[2]) / 3], [(a[0] + b[0] * 2) / 3, h * 0.9, (a[2] + b[2] * 2) / 3], b], 0.0011, 24), L.ink({ tone: 0.8, wash: c }), [0, 0, 0], Y);
  ["#c94f3d", "#3d3a36", "#d9a52e", "#4b7fb0", "#5f9a63"].forEach((c, i) => wire([-0.1 + i * 0.008, 0.016, -0.054], [-0.045 + i * 0.012, 0.01, 0.038], 0.05 + i * 0.006, c));
  wire([0.05, 0.013, 0.045], [0.11, 0.012, -0.05], 0.05, "#c94f3d"); wire([0.056, 0.013, 0.05], [0.112, 0.02, -0.055], 0.045, "#3d3a36");
  // What it says, leaving the speaker.
  const rings = [0.045, 0.07, 0.095, 0.12, 0.145].flatMap((r, k) => chain(Array.from({ length: 25 }, (_, i) => { const a = (i / 24 - 0.5) * 1.5; return [Math.sin(a) * r, 0.036, Math.cos(a) * r]; }), { v: k, w: 1 - k * 0.12 }));
  const voice = lines(rings, { width: 1.7, color: "#7a5c9e" });
  spk.add(voice.mesh);

  // Ezra: the book, open at the beginning.
  const K = group("book", -0.16), leafy = (dir: 1 | -1) => {
    const g = new THREE.PlaneGeometry(0.15, 0.205, 24, 1).rotateX(-Math.PI / 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) + 0.075; p.setX(i, dir * x); p.setY(i, 0.012 + 0.012 * Math.sin(Math.min(1, x / 0.05) * Math.PI * 0.5) - 0.006 * (x / 0.15) ** 2); }
    if (dir < 0) { const uv = g.attributes.uv, ix = g.index!; for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i)); for (let i = 0; i < ix.count; i += 3) { const q = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, q); } }
    g.computeVertexNormals();
    return g;
  };
  const sharp = innerWidth < 800 ? 1.6 : 2.6;
  L.add(leafy(1), L.ink({ tone: 1.1, map: page(fonts.hebrew, RIGHT, sharp), side: THREE.DoubleSide }), [0, 0, 0], K);
  L.add(leafy(-1), L.ink({ tone: 1.1, map: page(fonts.hebrew, LEFT, 1), side: THREE.DoubleSide }), [0, 0, 0], K);
  L.add(merge([box(0.158, 0.004, 0.217, 0.08), box(0.158, 0.004, 0.217, -0.08)]), L.ink({ tone: 0.5, wash: "#c3a37c" }), [0, 0, 0], K);
  L.add(merge([box(0.148, 0.012, 0.203, 0.075, 0.004), box(0.148, 0.012, 0.203, -0.075, 0.004)]), pale, [0, 0, 0], K);
  L.add(box(0.007, 0.0008, 0.24), L.ink({ tone: 0.9, wash: "#b3532f" }), [0.004, 0.0235, 0.03], K);

  // Coffee, and what's in it.
  const M = group("mug", 0.7);
  L.add(new THREE.LatheGeometry([[0, 0.003], [0.034, 0.003], [0.037, 0.008], [0.039, 0.09], [0.0355, 0.09], [0.0345, 0.012], [0, 0.012]].map((p) => new THREE.Vector2(p[0], p[1])), 64), L.ink({ tone: 1.04, side: THREE.DoubleSide }), [0, 0, 0], M);
  L.add(new THREE.TorusGeometry(0.022, 0.0048, 14, 40, Math.PI * 1.12).rotateZ(-Math.PI * 0.56), white, [0.038, 0.047, 0], M);
  const coffee = L.add(new THREE.CircleGeometry(0.0352, 64).rotateX(-Math.PI / 2), L.ink({ tone: 0.22, wash: "#a9835d", gap: 3.6 }), [0, 0.079, 0], M);
  coffee.castShadow = false;
  const steam = lines([0, 1, 2].flatMap((k) => chain(Array.from({ length: 30 }, (_, i) => { const y = i / 29; return [(k - 1) * 0.013 + Math.sin(y * 7 + k * 2) * 0.006 * y, 0.1 + y * 0.085, Math.cos(y * 5 + k) * 0.005 * y]; }), { w: 1 - k * 0.15 })), { width: 1.1, color: "#8b7f6d", dash: [0.05, 0.02] });
  M.add(steam.mesh);

  // The rest of the wall: globe, town map, sensor node, model kit, phone.
  const G = group("globe");
  L.add(new THREE.LatheGeometry([[0, 0], [0.06, 0], [0.06, 0.008], [0.016, 0.018], [0.009, 0.05], [0, 0.05]].map((p) => new THREE.Vector2(p[0], p[1])), 40), L.ink({ tone: 0.55, wash: "#c3a37c" }), [0, 0, 0], G);
  L.add(new THREE.TorusGeometry(0.106, 0.004, 10, 60, Math.PI * 1.05).rotateZ(-Math.PI * 0.62), L.ink({ tone: 0.6, wash: "#d9b65f" }), [0, 0.148, 0], G);
  const ball = L.add(new THREE.SphereGeometry(0.095, 64, 40), L.ink({ tone: 1.22, own: true, map: habitat }), [0, 0.148, 0], G);
  ball.rotation.order = "ZXY"; ball.rotation.z = -0.41;
  const T = group("map", 0.14);
  L.add(box(0.3, 0.001, 0.23), white, [0, 0, 0], T);
  L.add(new THREE.PlaneGeometry(0.296, 0.226).rotateX(-Math.PI / 2), L.ink({ tone: 1.1, map: town }), [0, 0.0016, 0], T).castShadow = false;
  const N = group("node", -0.35);
  L.add(box(0.12, 0.045, 0.085), L.ink({ tone: 0.75, wash: "#7fa6d8" }), [0.02, 0, 0.09], N);
  L.add(can(0.009, 0.009, 0.026, 0, 0, 0, 12).rotateX(Math.PI / 2), pale, [-0.01, 0.022, 0.138], N); L.add(can(0.009, 0.009, 0.026, 0, 0, 0, 12).rotateX(Math.PI / 2), pale, [0.05, 0.022, 0.138], N);
  const pan = new THREE.Group(); pan.rotation.x = -0.62; pan.position.set(0, 0.012, 0.02); N.add(pan);
  L.add(box(0.24, 0.19, 0.012), pale, [0, 0, 0], pan);
  L.add(box(0.224, 0.174, 0.002, 0, 0.008, 0.007), glass, [0, 0, 0], pan);
  L.add(merge([...[1, 2, 3, 4, 5].map((i) => box(0.0014, 0.174, 0.001, -0.112 + i * 0.0373, 0.008, 0.0088)), ...[1, 2, 3].map((i) => box(0.224, 0.0014, 0.001, 0, 0.008 + i * 0.0435, 0.0088))]), white, [0, 0, 0], pan);
  const C = group("kit", 0.3), kit = caffeine(L, 20);
  kit.scale.setScalar(0.0125); kit.rotation.set(-1.05, 0, 0.2); kit.position.y = 0.036; C.add(kit);
  const X = group("phone", -0.3);
  const sl = new THREE.Group(); sl.rotation.x = -0.35; sl.position.z = 0.02; X.add(sl);
  L.add(box(0.072, 0.147, 0.008), dark, [0, 0, 0], sl); L.add(box(0.066, 0.14, 0.001, 0, 0.0035, 0.0045), white, [0, 0, 0], sl);
  const lf = L.add(leaf, green, [0, 0.055, 0.007], sl); lf.scale.set(0.045, 0.055, 0.004);
  L.add(merge([box(0.03, 0.004, 0.0006, -0.01, 0.034, 0.0055), box(0.045, 0.003, 0.0006, 0, 0.026, 0.0055), box(0.04, 0.003, 0.0006, -0.002, 0.019, 0.0055)]), mid, [0, 0, 0], sl);
  L.add(box(0.05, 0.01, 0.05), pale, [0, 0, 0.012], X);

  L.tick = (t, dt) => {
    duck.pose(t, dt);
    knit.tick(dt);
    for (const q of leaves) q.m.rotation.x = q.x + Math.sin(t * 0.8 + q.k) * 0.035;
    voice.uniforms.uPick.value = -1;
    const beat = 0.5 + 0.5 * Math.sin(t * 5.3) * Math.sin(t * 1.7);
    voice.mesh.scale.setScalar(1 + beat * 0.12);
    voice.uniforms.uWidth.value = 1 + beat * 1.3;
    steam.uniforms.uTime.value = t;
    ball.rotation.y = t * 0.15;
  };
  return Object.assign(L, { duck, voice, knit, props });
}
