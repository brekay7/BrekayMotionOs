// Offline bridge for the separately installed Realism Cartoon skill.
// Input is a JSON cue sheet and optional local MP4/WAV, never executable scene code.
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join, resolve, extname } from "node:path";
import { fileURLToPath } from "node:url";
import "../motionos/web/realism.js";

const [file, ...args] = process.argv.slice(2);
if (!file)
  throw Error("Gunakan node animation/realism.mjs arahan.json [suara.wav atau hasil.mp4] [--pratinjau]");
const audio = args.find((a) => !a.startsWith("--"));
const root = fileURLToPath(new URL("../", import.meta.url));
const cue = JSON.parse(readFileSync(file, "utf8"));
const templates = new Map([
  ["real-street", "presenter"],
  ["real-pc", "bedah_pc"],
  ["real-laptop", "bedah_laptop"],
  ["real-medan", "teaser"],
]);
const name = templates.get(cue.sourceLook);
if (
  !name ||
  !Number.isFinite(cue.seconds) ||
  cue.seconds <= 0 ||
  cue.seconds > 120 ||
  !Array.isArray(cue.shots) ||
  !cue.shots.length ||
  cue.shots.length > 70
)
  throw Error("Gunakan arahan Realism Cartoon dari Render Cloud.");
let end = 0;
for (const s of cue.shots) {
  if (
    s.time?.[0] !== end ||
    !Number.isFinite(s.time[1]) ||
    s.time[1] <= end ||
    !Array.isArray(s.voice) ||
    !Array.isArray(s.cast) ||
    !Array.isArray(s.events) ||
    s.cast.length > 5 ||
    s.voice.length > 2 ||
    s.voice.some((v) => typeof v.text !== "string" || v.text.length > 200 || !v.time?.every(Number.isFinite))
  )
    throw Error("Periksa waktu, aktor dan ucapan.");
  if (s.weather && !BrekayReal.weather.includes(s.weather)) throw Error("Cuaca tidak dikenal.");
  end = s.time[1];
}
if (end !== cue.seconds) throw Error("Durasi berbeda dari jumlah adegan.");
const street = name === "presenter";
const base = join(root, ".agents/skills/realism-cartoon", street ? "template" : "template-bedah-dan-kota");
if (
  !existsSync(join(base, "node_modules/three/build/three.module.js")) ||
  !existsSync(join(base, "node_modules/puppeteer-core"))
)
  throw Error("Pasang skill Realism Cartoon dan dependensi template. Lihat cloudflare/README.md.");
if (audio && ![".mp4", ".wav"].includes(extname(audio).toLowerCase()))
  throw Error("Gunakan audio WAV atau MP4 lokal.");
const out = join(root, ".qa/realism");
mkdirSync(out, { recursive: true });
const cwd = mkdtempSync(join(out, "studio-"));
for (const item of [
  "render.mjs",
  "index.html",
  "inti.js",
  "font.ttf",
  "LISENSI-FONT.txt",
  "dunia.js",
  "karakter.js",
  "node_modules",
  "package.json",
  ...(street ? ["cuaca.js"] : ["adegan", "aset.js", "aset"]),
])
  cpSync(join(base, item), join(cwd, item), { recursive: true });
mkdirSync(join(cwd, "adegan"), { recursive: true });
let levels = [];
if (audio) {
  mkdirSync(join(cwd, "audio"));
  const wav = join(cwd, "audio/brekay.wav");
  const source = resolve(audio);
  execFileSync("ffmpeg", [
    "-v",
    "error",
    "-protocol_whitelist",
    "file",
    "-f",
    extname(audio).toLowerCase() === ".mp4" ? "mov" : "wav",
    "-i",
    source,
    "-vn",
    "-t",
    String(cue.seconds),
    "-ar",
    "48000",
    "-ac",
    "1",
    wav,
  ]);
  const samples = execFileSync("ffmpeg", ["-v", "error", "-i", wav, "-ar", "30000", "-f", "s16le", "-"], {
    maxBuffer: 8000000,
  });
  for (let b = 0; b < samples.length; b += 2000) {
    let total = 0;
    for (let i = b; i < Math.min(samples.length, b + 2000); i += 2)
      total += (samples.readInt16LE(i) / 32768) ** 2;
    levels.push(Math.min(1, Math.round(Math.sqrt(total / 1000) * 10 * 10) / 10));
  }
}
writeFileSync(
  join(cwd, "adegan/timeline.js"),
  "export const plan=" + JSON.stringify(cue) + ",levels=" + JSON.stringify(levels) + ";\n",
);
if (street) cpSync(join(root, "animation/realism-scene.js"), join(cwd, "adegan/brekay.js"));
else
  writeFileSync(
    join(cwd, "adegan/brekay.js"),
    `
import * as original from "./${name}.js";
import {plan} from "./timeline.js";
export const durasi=plan.seconds, muat=original.muat, ao=original.ao, suasanaAwal=original.suasanaAwal, subtitleY=original.subtitleY;
export const subtitle=plan.shots.flatMap(shot=>shot.voice.map(v=>[...v.time,v.text]));
export function bangun(E){const draw=original.bangun(E);return t=>draw(t*original.durasi/durasi)}
`,
  );
const mode = args.includes("--pratinjau")
  ? ["--pratinjau"]
  : ["--cek", String(Math.floor(cue.seconds * 15)), "--s", "0.35"];
console.log(cwd);
execFileSync(process.execPath, ["render.mjs", "brekay", ...mode], { cwd, stdio: "inherit" });
