// Knits the piece on the table with Madeja's own loom, and copies the dyes the card offers.
//   node scripts/world/knit.mjs [path to madeja]
// Writes public/world/knit.bin (yarn paths, one run of points per row) and content/dyes.json.
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const home = resolve(process.argv[2] ?? "../madeja"), pattern = process.argv[3] ?? "Three-strand braid all over, no edge";
const { createServer } = await import(pathToFileURL(createRequire(`${home}/package.json`).resolve("vite")).href);
const vite = await createServer({ root: home, server: { middlewareMode: true, watch: null }, appType: "custom", logLevel: "error" });
const { parse } = await vite.ssrLoadModule("/src/knit/parse.ts"), { knit, CP } = await vite.ssrLoadModule("/src/knit/loom.ts");
const { design, missed } = parse(pattern);
const k = knit("swatch", design, 20); // Rios: 20 stitches to 4 inches
await vite.close();

// The last row is still on the needle, so leave out the bound-off edge.
const n = k.info.length / 4, off = (n - k.stitches) / 2;
const at = Array.from({ length: n - off }, (_, i) => k.info[i * 4]).sort((a, b) => a - b);
const rows = [];
for (const b of at) { const r = rows.at(-1); if (r && r.at(-1) + CP === b) r.push(b); else rows.push([b]); }
// Madeja lets a swatch buckle in the air. This one lies on a table, so take that out (garments.ts, "swatch").
const W = 26 * (101.6 / 20), L = W * 1.12;
const buckle = (x, y) => { const u = x / (W / 2), v = y / (L / 2); return 3.2 * Math.sin(x * 0.045 + 0.6) * Math.cos(y * 0.035) + 3.5 * u ** 4 * Math.sign(v + 0.3) * 0.6 - 3 * v ** 4; };
const out = [rows.length, ...rows.map((r) => r.length * CP)];
for (const r of rows) for (const b of r) for (let j = 0; j < CP; j++) {
  const [x, y, z] = k.points.subarray((b + j) * 4, (b + j) * 4 + 3).map((v) => v * 100); // to millimeters
  out.push(...[x, y, z - buckle(x, y)].map((v) => Math.round(v * 100)));
}
writeFileSync("public/world/knit.bin", Buffer.from(Int16Array.from(out).buffer));

const rios = JSON.parse(readFileSync(`${home}/src/data/colors/rios.json`, "utf8"));
const dyes = ["Ivy", "Aguas", "Lavanda", "Living Coral", "Sunset", "Fascinacion"].map((name) => ({ name, strip: rios.find((c) => c.n === name).d }));
writeFileSync("content/dyes.json", JSON.stringify(dyes, null, 1) + "\n");
console.log({ design: JSON.stringify(design), missed, rows: rows.length, stitches: k.stitches, size: k.size, bytes: out.length * 2 });
