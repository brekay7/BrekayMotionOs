// Optional local verification against the installed Stickman Video Director.
// The downloaded plan is data only. Never use executable paths from it.
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const [file, clip] = process.argv.slice(2);
if (!file || !clip) throw Error("Gunakan node animation/verify-director.mjs storyboard.json video.mp4");
const board = JSON.parse(readFileSync(file, "utf8"));
assert.equal(board.skill, "directing-stickman-videos");
assert.equal(board.revision, "a51dfdf12ddbdf48eae3a9bed0aaaccbf0b2bb88");
assert.match(board.destination, /^[AB](?:[1-9]|10)$/);
assert.equal(board.ratio, "9:16");
assert.equal(board.fps, 24);
const cwd = fileURLToPath(new URL("../.agents/skills/directing-stickman-videos/", import.meta.url));
const { default: staging } = await import(
  "../.agents/skills/directing-stickman-videos/scripts/b-staging.cjs"
);
const depth = staging.depth(board);
assert.deepEqual(depth, board.continuity);
if (board.destination.startsWith("B")) {
  const guide = JSON.parse(
    execFileSync(
      process.execPath,
      ["scripts/autopilot.mjs", "style-check", "--style", board.destination, "--ratio", board.ratio],
      { cwd, encoding: "utf8" },
    ),
  );
  assert.equal(guide.style, board.destination);
  assert.equal(guide.ratio, board.ratio);
  assert.ok(guide.checks.source_policy);
}
const media = JSON.parse(
  execFileSync(
    "ffprobe",
    [
      "-v",
      "error",
      "-protocol_whitelist",
      "file",
      "-f",
      "mov",
      "-show_streams",
      "-of",
      "json",
      resolve(clip),
    ],
    { encoding: "utf8" },
  ),
);
const video = media.streams.find((s) => s.codec_type === "video");
assert.ok(video && media.streams.some((s) => s.codec_type === "audio"));
assert.equal(video.width * 16, video.height * 9);
assert.equal(video.avg_frame_rate, board.fps + "/1");
assert.equal(Number(video.nb_frames), Math.round(board.seconds * board.fps));
let end = 0,
  lines = 0,
  contacts = 0;
for (const shot of board.shots) {
  const [from, to] = shot.time;
  assert.ok(from === end && to > from && Number.isFinite(to), "Cek sambungan waktu pada adegan " + shot.id);
  if (shot.source) assert.ok(board.sources?.[shot.source - 1]?.url, "Referensi visual tidak tersedia");
  for (const turn of shot.voice) {
    const [start, stop] = turn.time;
    assert.ok(start >= end && stop > start && stop <= to, "Cek giliran suara pada adegan " + shot.id);
    end = stop;
    lines++;
  }
  for (const event of shot.events) {
    const [a, b] = event.time;
    assert.ok(from <= a && a < b && b <= to);
    if (event.contact !== undefined) {
      assert.ok(a <= event.contact && event.contact <= b);
      contacts++;
    }
  }
  end = to;
}
assert.equal(end, board.seconds);
console.log(JSON.stringify({ profile: board.destination, seconds: end, lines, contacts, depth }, null, 2));
