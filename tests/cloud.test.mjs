// Run after python cloudflare/build.py. No requests to Cloudflare or AI.
import "../motionos/web/actors.js";
import { createCanvas } from "@napi-rs/canvas";
import "../motionos/web/looks.js";
import "../motionos/web/world.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { byteRange, parseClip, cloudRequest, runCloud, writeScenes } from "../.qa/cloudflare/cloud.mjs";

const input = { topic: "  Mengapa ada awan?  ", style: "print", seconds: 15 };
test("accept only supported cloud settings, without provider data", () => {
  assert.deepEqual(parseClip({ ...input, token: "ignore", scenes: [{}] }), {
    topic: input.topic.trim(),
    style: "print",
    seconds: 15,
  });
  for (const invalid of [
    { topic: "  " },
    { topic: "x".repeat(161) },
    { seconds: 20 },
    { style: "__proto__" },
    { script: ["a"] },
    { script: ["a", "b", ""] },
    { script: ["a", "b", "x".repeat(96)] },
  ])
    assert.equal(parseClip({ ...input, ...invalid }), null);
  const job = parseClip({ ...input, script: ["Pelangi", "Sinar matahari", "Tetes air"] });
  assert.deepEqual(
    BrekayWorld.plan(job.topic, job.scenes).map((s) => s.shot),
    ["rainbow", "sky", "drop"],
  );
});
test("MP4 range parsing supports seeking and suffixes", () => {
  assert.deepEqual(byteRange(null, 100), [0, 99]);
  assert.deepEqual(byteRange("bytes=35-", 100), [35, 99]);
  assert.deepEqual(byteRange("bytes=80-150", 100), [80, 99]);
  assert.deepEqual(byteRange("bytes=-12", 100), [88, 99]);
  for (const r of ["bytes=100-", "bytes=-0", "bytes=60-4", "bytes=1-2,5-8", "bytes=-"])
    assert.equal(byteRange(r, 100), null);
});
test("one job at a time, no automatic rerender on interruption", async () => {
  let jobs = [],
    alarm,
    calls = 0;
  const storage = {
    sql: { exec: () => [] },
    transaction: (cb) => cb(storage),
    get: () => structuredClone(jobs),
    put: (key, value) => {
      jobs = structuredClone(value);
    },
    setAlarm: (value) => {
      alarm = value;
    },
  };
  const ctx = { storage };
  const post = () =>
    cloudRequest(
      ctx,
      new Request("https://local/api/cloud", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    );
  assert.equal((await post()).status, 202);
  assert.ok(alarm);
  assert.equal((await post()).status, 409);
  jobs[0].status = "render";
  await runCloud(ctx, {
    AI: {
      run() {
        calls++;
      },
    },
  });
  assert.equal(calls, 0);
  assert.equal(jobs[0].status, "failed");
  jobs = Array(5).fill(jobs[0]);
  assert.equal((await post()).status, 409);
});

const scenes = [
  "Nara berjalan sendirian menuju desa.",
  "Dua sahabat bertemu saat hujan turun.",
  "Mereka bertiga menunjuk pelangi di langit.",
  "Tetes air membelokkan cahaya.",
  "Empat anak bersorak di pantai.",
  "Lima teman melambai saat senja.",
].map((text) => ({ text }));
test("scene changes and cast follow Indonesian story cues", () => {
  const story = BrekayWorld.plan("Petualangan Nara di desa", scenes);
  assert.deepEqual(
    story.map((s) => s.shot),
    ["village", "rain", "rainbow", "drop", "sea", "sunset"],
  );
  const plan = BrekayCast.plan(story);
  assert.deepEqual(
    plan.map((s) => s.amount),
    [1, 2, 3, 0, 4, 5],
  );
  assert.deepEqual(
    plan.map((s) => s.action),
    ["walk", "rain", "point", "point", "cheer", "wave"],
  );
  assert.ok(BrekayCast.plan(story, "none").every((s) => s.amount === 0));
  assert.ok(BrekayCast.plan(story, "solo").every((s) => s.amount === 1));
  const closeups = BrekayWorld.plan("Hujan", Array(6).fill({ text: "Saat hujan turun." }));
  assert.ok(closeups.every((s, i) => !i || s.shot !== closeups[i - 1].shot));
});
test("manual staging wins over keywords and AI, with validated bounds", () => {
  const data = {
    ...input,
    casting: "auto",
    lead: 1,
    script: scenes.slice(0, 3).map((s) => s.text),
    directions: [
      { shot: "sky", people: 3 },
      { shot: "", people: 0 },
      { shot: "forest", people: -1 },
    ],
  };
  const job = parseClip(data);
  const story = BrekayWorld.plan(job.topic, job.scenes);
  assert.deepEqual(
    story.map((s) => s.shot),
    ["sky", "rain", "forest"],
  );
  assert.deepEqual(
    BrekayCast.plan(story).map((s) => s.amount),
    [3, 0, 3],
  );
  for (const broken of [
    { casting: "crowd" },
    { lead: 5 },
    { directions: [] },
    ...[
      { shot: "foo", people: 1 },
      { shot: "", people: 6 },
      { shot: "", people: -2 },
      { shot: "", people: 1.5 },
    ].map((d) => ({ directions: Array(3).fill(d) })),
  ])
    assert.equal(parseClip({ ...data, ...broken }), null);
  assert.deepEqual(
    BrekayCast.plan([
      { text: "Mereka bertiga." },
      { text: "Cahaya.", people: 0 },
      { text: "Mereka pulang." },
    ]).map((s) => s.amount),
    [3, 0, 3],
  );
});
test("the speaker takes turns, movement is time-dependent and groups stay separated", () => {
  const cast = BrekayCast;
  const talk = cast.plan([{ text: "Nara dan Alya mengobrol." }]);
  assert.deepEqual(talk[0].order, ["Nara", "Alya"]);
  assert.equal(cast.pose(talk, 0, 1, 0, cast.actors[1]).speaker, true);
  assert.equal(cast.pose(talk, 0, 3, 0, cast.actors[1]).speaker, false);
  const walk = cast.plan([{ text: "Dia berjalan sendiri." }]);
  assert.ok(cast.pose(walk, 0, 3, 0, cast.actors[0]).x > cast.pose(walk, 0, 1, 0, cast.actors[0]).x);
  for (let n = 2; n <= 5; n++) {
    const shot = cast.plan([{ text: "Mereka melambai.", castCount: n }]);
    const positions = Array.from({ length: n }, (_, j) => cast.pose(shot, 0, 2, j, cast.actors[j])).sort(
      (a, b) => a.x - b.x,
    );
    assert.ok(
      positions.every((p, j) => p.x > 0 && p.x < 720 && (!j || p.x - positions[j - 1].x > p.scale * 320)),
    );
  }
});
test("all looks produce original moving frames, with no upper Brekay label", () => {
  const canvas = createCanvas(108, 192);
  const ctx = canvas.getContext("2d");
  const labels = [];
  const text = ctx.fillText.bind(ctx);
  ctx.fillText = (value, ...args) => {
    labels.push(value);
    text(value, ...args);
  };
  const styles = Object.keys(BrekayLooks);
  assert.equal(styles.length, 53);
  const story = BrekayWorld.plan("Petualangan", scenes);
  const cast = { plan: BrekayCast.plan(story), lead: BrekayCast.actors[1] };
  const seen = new Set();
  for (const [i, id] of styles.entries()) {
    const draw = (t) => {
      ctx.setTransform(0.15, 0, 0, 0.15, 0, 0);
      BrekayWorld.draw(ctx, id, story, 2, t, "full", cast);
      return canvas.toBuffer("image/png").toString("base64");
    };
    const frame = draw(1.2);
    assert.notEqual(draw(3), frame, id);
    seen.add(frame);
  }
  assert.equal(seen.size, styles.length);
  assert.ok(labels.every((s) => !/brekay/i.test(s)));
  for (const shot of BrekayWorld.shots) {
    const scene = { ...story[0], shot };
    BrekayWorld.draw(ctx, "orbit", [scene], 0, 2.4, "bg");
  }
});

import { BrekayDelivery as delivery } from "../.qa/cloudflare/program.mjs";
import { files } from "../.qa/cloudflare/ui.mjs";

test("narration accepts only bundled Indonesian voices and known emotions", () => {
  assert.equal(Object.keys(delivery.voices).length, 10);
  for (const voice of Object.keys(delivery.voices)) {
    assert.equal(parseClip({ ...input, voice }).voice, voice);
    const [mime, preview] = files["/samples/" + voice + ".mp3"];
    assert.equal(mime, "audio/mpeg");
    assert.ok(preview.length > 1000);
  }
  assert.equal(parseClip({ ...input, voice: "off" }).voice, "off");
  for (const invalid of [
    { voice: "__proto__" },
    { voice: "https://example.com" },
    { voice: ["F1"] },
    { tone: 0 },
    { tone: "constructor" },
    { tone: "sad!" },
  ])
    assert.equal(parseClip({ ...input, ...invalid }), null);
  const script = ["Tiba-tiba hujan turun.", "Dia merasa sedih.", "Apakah hujan akan reda?"];
  const directions = ["serious", "auto", "calm"].map((tone) => ({ tone, people: -1, shot: "" }));
  const job = parseClip({ ...input, voice: "M4", tone: "happy", script, directions });
  assert.deepEqual(
    job.scenes.map((s) => delivery.emotion(s, job.tone)),
    ["serious", "happy", "calm"],
  );
  directions[0].tone = "made-up";
  assert.equal(parseClip({ ...input, script, directions }), null);
});
test("automatic performance, pronunciation and punctuation preserve the captions", () => {
  const lines = [
    "Pohon itu tinggi.",
    "Di mana dia?",
    "Mereka tertawa.",
    "Hore, kita berhasil!",
    "Wah, indah sekali!",
    "Perlahan, dia tertidur.",
    "Hindari daerah berbahaya!",
    "Ia kehilangan rumahnya.",
  ];
  assert.deepEqual(
    lines.map((text) => delivery.emotion({ text })),
    ["neutral", "curious", "happy", "excited", "amazed", "calm", "serious", "sad"],
  );
  assert.equal(delivery.speakable("Naik 12,5%."), "Naik dua belas koma lima persen.");
  assert.equal(delivery.speakable("Modal Rp20.000."), "Modal dua puluh ribu rupiah.");
  assert.equal(delivery.speakable("<id>Selamat pagi</id>"), "Selamat pagi.");
  assert.equal(delivery.inflect("Kita sampai.", "excited"), "Kita sampai!");
  assert.equal(delivery.inflect("Kita sampai?", "happy"), "Kita sampai?");
});
test("AI story cues guide delivery without speaking direction tags", async () => {
  const ai = {
    run: async () => ({
      response:
        "rain|1|sad|Air mulai turun dari langit.\nroad|2|calm|Dua teman pulang ke rumah.\nsky|2|unknown|Apakah matahari sudah kembali?",
    }),
  };
  const scenes = await writeScenes(ai, input);
  assert.deepEqual(
    scenes.map((s) => delivery.emotion(s)),
    ["sad", "calm", "curious"],
  );
  assert.deepEqual(
    scenes.map((s) => s.people),
    [1, 2, 2],
  );
  assert.ok(scenes.every((s) => !s.text.includes("|")));
});
