// Removes GPS coordinates from the photos in public/ without re-encoding them:
// only the location block in each file's metadata is blanked and unlinked.
//   node scripts/strip-gps.mjs           clean every photo
//   node scripts/strip-gps.mjs --check   just report, and fail if any has a location
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

const check = process.argv.includes("--check"), SIZE = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8];
const files = readdirSync("public", { recursive: true }).map((f) => `public/${f}`).filter((f) => /\.(jpe?g|png|webp)$/i.test(f));
let found = 0;

/** Every EXIF block in the file, including those of embedded previews. */
function* blocks(b) {
  for (let i = b.indexOf("Exif\0\0", 0, "latin1"); i >= 0; i = b.indexOf("Exif\0\0", i + 6, "latin1")) yield i + 6;
  if (b.toString("latin1", 1, 4) === "PNG") { const i = b.indexOf("eXIf", 0, "latin1"); if (i >= 0) yield i + 4; }
}

function clean(b, t) {
  const order = b.toString("latin1", t, t + 2);
  if (order !== "II" && order !== "MM") return 0;
  const le = order === "II", u16 = (o) => (le ? b.readUInt16LE(o) : b.readUInt16BE(o)), u32 = (o) => (le ? b.readUInt32LE(o) : b.readUInt32BE(o));
  if (u16(t + 2) !== 42) return 0;
  const ifd = t + u32(t + 4), n = u16(ifd);
  for (let k = 0; k < n; k++) {
    const e = ifd + 2 + k * 12;
    if (u16(e) !== 0x8825) continue;
    const gps = t + u32(e + 8), m = u16(gps);
    for (let j = 0; j < m; j++) { const q = gps + 2 + j * 12, len = (SIZE[u16(q + 2)] ?? 1) * u32(q + 4); if (len > 4) b.fill(0, t + u32(q + 8), t + u32(q + 8) + len); }
    b.fill(0, gps, gps + 2 + m * 12 + 4);
    const end = ifd + 2 + n * 12 + 4; // the entries, then the offset of the next directory
    b.copyWithin(e, e + 12, end); b.fill(0, end - 12, end);
    if (le) b.writeUInt16LE(n - 1, ifd); else b.writeUInt16BE(n - 1, ifd);
    return 1;
  }
  return 0;
}

for (const f of files) {
  const b = readFileSync(f), size = b.length;
  let hits = 0;
  for (const t of blocks(b)) hits += clean(b, t);
  const other = /GPSL(atitude|ongitude)/.test(b.toString("latin1"));
  if (other) { console.log(`${f}: has a location in XMP or text, not handled here`); process.exitCode = 1; }
  if (!hits) continue;
  found++;
  if (b.length !== size) throw new Error(f);
  if (check) { console.log(f); process.exitCode = 1; }
  else if (f.endsWith(".png")) throw new Error(`${f}: PNG checksums aren't handled`);
  else writeFileSync(f, b);
}
console.log(`${files.length} images, ${found} ${check ? "with" : "cleaned of"} a location`);
