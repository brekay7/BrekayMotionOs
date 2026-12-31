// Run after python cloudflare/build.py. No requests to Cloudflare or AI.
import "../motionos/web/actors.js";
import "../motionos/web/art.js";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import "../motionos/web/looks.js";
import "../motionos/web/orbit.js";
import "../motionos/web/toon.js";
import "../motionos/web/realism.js";
import "../motionos/web/world.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  byteRange,
  parseClip,
  cloudRequest,
  runCloud,
  writeScenes,
  fillStory,
  storyWriter,
} from "../.qa/cloudflare/cloud.mjs";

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
  jobs = Array(8).fill(jobs[0]);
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
test("all looks produce moving frames without a watermark, scene counter or progress strip", () => {
  const canvas = createCanvas(108, 192);
  const ctx = canvas.getContext("2d");
  const rect = ctx.roundRect.bind(ctx);
  ctx.roundRect = (x, y, w, h, ...args) => {
    assert.ok(!(y === 1145 && h === 5 && w > 0), "scene progress drawn under captions");
    rect(x, y, w, h, ...args);
  };
  const labels = [];
  const text = ctx.fillText.bind(ctx);
  ctx.fillText = (value, ...args) => {
    labels.push(value);
    text(value, ...args);
  };
  const styles = Object.keys(BrekayLooks);
  assert.equal(styles.length, 64);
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
  assert.ok(labels.every((s) => !/^\d+\s*\/\s*\d+$/.test(s)));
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

const exchange = {
  ...input,
  voice: "cast",
  lead: 1,
  casting: "auto",
  tone: "auto",
  script: [
    "Nara: Hujan lagi? | Arga: Tenang, pasti reda.",
    "Arga: Ada pelangi! | Nara: Wah, indah!",
    "Wira: Ayo, kita pulang! | Damar: Tunggu Alya!",
  ],
  directions: [
    { shot: "rain", people: 2, tone: "sad", replyTone: "calm" },
    { shot: "rainbow", people: -1 },
    { shot: "road", people: 5 },
  ],
};
test("character voices stay distinct across turns, scene changes and script edits", () => {
  assert.deepEqual(
    delivery.actors,
    BrekayCast.actors.map((a) => a.name),
  );
  const voiceMap = ["F4", "M1", "M2", "F1", "F5"];
  const job = parseClip({ ...exchange, voiceMap });
  assert.deepEqual(job.scenes.map(delivery.scriptLine), exchange.script);
  assert.deepEqual(
    job.scenes.map((s) => s.turns.map((t) => t.voice)),
    [
      ["M1", "F4"],
      ["F4", "M1"],
      ["F5", "M2"],
    ],
  );
  assert.deepEqual(
    job.scenes[0].turns.map((t) => t.emotion),
    ["sad", "calm"],
  );
  assert.equal(job.scenes[0].text, "Hujan lagi? Tenang, pasti reda.");
  assert.deepEqual(
    job.scenes.map((s) => s.players.length),
    [2, 2, 5],
  );
  assert.deepEqual(job.scenes[0].players, job.scenes[1].players);
  assert.equal(new Set(job.scenes[2].players).size, 5);
  assert.deepEqual(
    delivery.parseLine("Apa itu? | Hujan.", 0, 3).map((t) => t.speaker),
    ["Alya", "Arga"],
  );
  assert.equal(delivery.parseLine("Ayo pulang!", 1, 1)[0].speaker, "Arga");
  assert.equal(delivery.parseLine("aLYa: Hai!", 0)[0].speaker, "Alya");
});
test("cast rejects missing, duplicate and external voices or invalid dialogue directions", () => {
  for (const broken of [
    { voiceMap: [] },
    { voiceMap: ["F1", "F1", "F2", "M1", "M2"] },
    { voiceMap: ["F1", "F3", "F2", "M1", "unknown"] },
    { casting: "solo" },
    { casting: "none" },
    ...["Nara: Halo | Nara: Halo", "Arga: | Nara: Ya", "Asing: Halo", "A | B | C"].map((line) => ({
      script: Array(3).fill(line),
    })),
    ...[{ people: 1 }, { replyTone: "none" }, { suggestions: ["constructor"] }].map((values) => ({
      directions: Array(3).fill({ people: 2, shot: "", ...values }),
    })),
  ])
    assert.equal(parseClip({ ...exchange, ...broken }), null);
});
test("audio windows drive captions, expressions and only the current speaker's mouth", () => {
  const job = parseClip(exchange);
  const timing = delivery.times([1430, 2000]);
  const scene = job.scenes[0];
  scene.turns.forEach((t, i) => Object.assign(t, timing[i]));
  const plan = BrekayCast.plan(BrekayWorld.plan(job.topic, job.scenes));
  const poses = (t) =>
    plan[0].players.map((name, i) =>
      BrekayCast.pose(
        plan,
        0,
        t,
        i,
        BrekayCast.actors.find((a) => a.name === name),
      ),
    );
  for (const [t, expected] of [
    [0.13, [false, false]],
    [1, [true, false]],
    [1.8, [false, false]],
    [2.2, [false, true]],
    [4.9, [false, false]],
  ])
    assert.deepEqual(
      poses(t).map((p) => p.speaker),
      expected,
    );
  assert.equal(BrekayCast.turnAt(scene, 2.2).speaker, "Arga");
  assert.ok(poses(1)[0].face.smile < 0);
  assert.equal(poses(2.2)[1].face.mood, "calm");
  assert.notEqual(poses(1)[1].face.mood, poses(2.2)[1].face.mood);
  for (const lengths of [[], [0], [4601], [2200, 2300], [400, 500, 600]])
    assert.throws(() => delivery.times(lengths), /length/);
});
test("AI dialogue uses context, keeps the lead, and can be edited without reading stage directions", async () => {
  let calls = 0;
  const ai = {
    run: async () => ({
      response:
        ++calls === 1
          ? "invalid"
          : "rain|Nara|sad|Hujan lagi?|Arga|calm|Sebentar lagi reda.\nsky|Arga|excited|Lihat ke langit!|Nara|amazed|Ada pelangi!\nsea|Nara|curious|Ke pantai, yuk?|Alya|happy|Aku ikut.",
    }),
  };
  const job = parseClip({ ...input, voice: "cast", lead: 1 });
  const scenes = await writeScenes(ai, job);
  assert.equal(calls, 2);
  assert.deepEqual(
    scenes.map((s) => s.turns.map((t) => t.emotion)),
    [
      ["sad", "calm"],
      ["excited", "amazed"],
      ["curious", "happy"],
    ],
  );
  assert.ok(scenes.every((s) => !/[|:]/.test(s.text) && s.turns.every((t) => s.players.includes(t.speaker))));
  const edited = parseClip({
    ...job,
    script: scenes.map(delivery.scriptLine),
    directions: scenes.map((s) => ({
      shot: s.shot,
      people: -1,
      suggestions: s.turns.map((t) => t.suggested),
    })),
  });
  assert.deepEqual(
    edited.scenes.map((s) => s.turns),
    scenes.map((s) => s.turns),
  );
});

test("dialogue tolerates table formatting and missing shots but respects AI quota failures", async () => {
  const job = parseClip({ ...input, voice: "cast", lead: 1 });
  let calls = 0;
  const ai = {
    run: async () => {
      if (++calls === 1) throw new Error("unavailable");
      return {
        response: [
          "|latar|nama|emosi|ucapan|nama|emosi|jawaban|",
          "|---|---|---|---|---|---|---|",
          "| 1. Mountain | Nara | sad | Aku takut! | Arga | calm | Aku di sini. |",
          "| Arga | serious | Kita cari jalan lain. | Nara | curious | Ke mana? |",
          "| desa | Damar | excited | Kalian di sana? | Nara | happy | Iya, kami di sini! |",
        ].join("\n"),
      };
    },
  };
  const result = await writeScenes(ai, job);
  assert.equal(result.length, 3);
  assert.equal(result[0].shot, "mountain");
  assert.equal(result[2].shot, undefined);
  assert.equal(result[2].turns[0].voice, "M2");
  calls = 0;
  await assert.rejects(
    writeScenes(
      {
        run: async () => {
          calls++;
          throw new Error("quota 429");
        },
      },
      job,
    ),
    /quota/,
  );
  assert.equal(calls, 1);
});

test("a short script can recover from invalid AI direction tags on the free model", async () => {
  const job = parseClip({ ...input, voice: "cast", lead: 1 });
  let calls = 0;
  const ai = {
    run: async (model, request) => {
      if (++calls === 1) return { response: "bad|directions" };
      assert.match(request.messages[0].content, /Nara: Kamu dengar/);
      return {
        response:
          "1. Nara: Aku takut! | Arga: Tenang, Nara.\n2. Damar: Kalian di mana? | Nara: Di sini!\n3. Nara: Kita berhasil! | Damar: Ayo, pulang.",
      };
    },
  };
  const result = await writeScenes(ai, job);
  assert.equal(calls, 2);
  assert.deepEqual(
    result[0].turns.map((t) => t.emotion),
    ["serious", "calm"],
  );
  assert.equal(result[1].turns[0].voice, "M2");
  assert.equal(result[2].turns[0].emotion, "excited");
});

test("dialogue cues follow the measured audio and provide short, expressive gaps", () => {
  const job = parseClip(exchange);
  assert.equal(job.tight, true);
  assert.equal(parseClip({ ...exchange, tight: "true" }), null);
  const [sad, bright] = job.scenes;
  delivery.setTiming(sad, [1180, 1450]);
  delivery.setTiming(bright, [1180, 1450]);
  const gap = (scene) => scene.turns[1].startMs - scene.turns[0].startMs - scene.turns[0].voiceMs;
  assert.equal(gap(sad), 205);
  assert.equal(gap(bright), 95);
  assert.ok(sad.frames > bright.frames);
  const finish = sad.turns[1].startMs + sad.turns[1].voiceMs;
  const cut = (sad.frames * 1000) / 24;
  assert.ok(cut > finish && cut - finish < 200);
  assert.deepEqual(delivery.atFrame(job.scenes, sad.frames), { i: 1, t: 0 });
  assert.equal(delivery.atFrame(job.scenes, sad.frames - 1).i, 0);
  assert.ok(delivery.duration(job.scenes) < 360);
  delivery.setTiming(sad, [2340, 2100], true, true);
  assert.ok(sad.turns[1].startMs + 2100 <= (sad.frames / 24) * 1000);
  const exact = parseClip({ ...exchange, tight: false });
  assert.equal(delivery.duration(exact.scenes), 360);
  assert.equal(delivery.emotion({ speaker: "Nara", text: "Jangan takut, aku di sini." }), "calm");
  assert.equal(delivery.emotion({ speaker: "Damar", text: "Ya ampun!" }), "amazed");
});
test("speakers accent their gestures and listeners track the active character", () => {
  const job = parseClip(exchange);
  const plan = BrekayCast.plan(job.scenes);
  const s = plan[2];
  const actor = (j) => BrekayCast.actors.find((a) => a.name === s.players[j]);
  const lead = s.players.indexOf(s.turns[0].speaker);
  const listener = s.players.indexOf(s.turns[1].speaker);
  const pose = (j, t) => BrekayCast.pose(plan, 2, t, j, actor(j));
  assert.ok(pose(lead, 0.36).face.motion.attack > pose(lead, 0.16).face.motion.attack);
  assert.ok(pose(listener, 0.68).face.motion.nod !== pose(listener, 0.15).face.motion.nod);
  assert.ok(pose(listener, 0.54).face.motion.glance > 0.95);
  s.mouth = new Float32Array(120);
  const calm = pose(lead, 0.42).gesture;
  s.mouth.fill(0.85);
  assert.ok(pose(lead, 0.42).gesture > calm);
  for (let j = 0; j < s.amount; j++)
    for (let t = 0; t < 4.8; t += 0.1) {
      const p = pose(j, t);
      for (const value of [p.x, p.y, p.bob, p.gesture, p.jump, ...Object.values(p.face.motion)])
        assert.ok(Number.isFinite(value));
    }
});
test("a two-minute script has 24 editable scenes, 48 turns and bounded writing batches", async () => {
  for (const seconds of [15, 30, 60, 90, 120]) {
    const job = parseClip({
      ...input,
      seconds,
      voice: "cast",
      tight: false,
      script: Array(seconds / 5).fill("Nara: Yuk, berangkat! | Arga: Ayo!"),
    });
    assert.equal(job.scenes.length, seconds / 5);
    assert.equal(delivery.duration(job.scenes), seconds * 24);
  }
  for (const seconds of [0, 119, 121, 180]) assert.equal(parseClip({ ...input, seconds }), null);
  let calls = 0;
  const ai = {
    run: async (model, { messages }) => {
      if (calls) assert.ok(messages[1].content.includes("Pos " + calls));
      calls++;
      return {
        response: Array(6)
          .fill("forest|Arga|curious|Kita di mana?|Nara|happy|Pos " + calls + ", sebentar lagi!")
          .join("\n"),
      };
    },
  };
  const scenes = await writeScenes(ai, parseClip({ ...input, voice: "cast", seconds: 120, tight: false }));
  assert.equal(calls, 4);
  assert.equal(scenes.flatMap((s) => s.turns).length, 48);
  assert.equal(delivery.duration(scenes), 2880);
  assert.equal(delivery.atFrame(scenes, 2879).i, 23);
  assert.ok(scenes.every((s) => s.turns[0].voice === "M4"));
});
test("Cloud MP4 streaming supports ranges across chunks and seeking to the final frame", async () => {
  const id = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
  const chunk = 192 * 1024;
  const data = Uint8Array.from({ length: chunk * 3 + 47 }, (_, i) => i % 197);
  const ctx = {
    blockConcurrencyWhile: (fn) => fn(),
    storage: {
      get: () => [{ status: "done", id, size: data.length }],
      sql: {
        exec: (query, key, part) => [{ data: data.slice(part * chunk, (part + 1) * chunk).buffer }].values(),
      },
    },
  };
  for (const [range, first, end] of [
    [null, 0, data.length],
    ["bytes=196600-196616", 196600, 196617],
    ["bytes=-58", data.length - 58, data.length],
  ]) {
    const req = new Request("https://local/api/cloud/" + id + ".mp4", { headers: range ? { range } : {} });
    const response = await cloudRequest(ctx, req);
    assert.equal(response.status, range ? 206 : 200);
    assert.equal(+response.headers.get("content-length"), end - first);
    assert.deepEqual(new Uint8Array(await response.arrayBuffer()), data.slice(first, end));
  }
});

test("casual AI dialogue keeps the setting and respects formal and manual scripts", async () => {
  const lines = [
    "Arga: Sepertinya kita tersesat! | Nara: Tenang, saya tahu jalan.",
    "Arga: Bagaimana kalau hujan? | Nara: Kita neduh dulu.",
    "Nara: Sudah reda. | Arga: Ayo!",
  ];
  const job = parseClip({ ...input, voice: "cast", topic: "Perjalanan di hutan" });
  const ai = { run: async () => ({ response: lines.join("\n") }) };
  const scenes = await writeScenes(ai, job);
  assert.equal(scenes[0].text, "Kayaknya kita nyasar! Tenang, aku tahu jalan.");
  assert.equal(scenes[0].turns[0].emotion, "serious");
  assert.deepEqual(
    (await writeScenes(ai, { ...job, topic: "Percakapan formal" })).map(delivery.scriptLine),
    lines,
  );
  assert.deepEqual(parseClip({ ...job, script: lines }).scenes.map(delivery.scriptLine), lines);
  const script = [
    "Arga: Ada pelangi! | Nara: Mana?",
    "Nara: Oh, iya! | Arga: Bagus, kan?",
    "Arga: Ayo pulang! | Nara: Yuk!",
  ];
  const short = parseClip({ ...job, script });
  assert.deepEqual(
    BrekayWorld.plan("Pelangi", short.scenes).map((scene) => scene.shot),
    ["rainbow", "rainbow", "rainbow"],
  );
});

test("full dialogue defaults to adaptive length and legacy pacing stays available", () => {
  const clip = { ...input, voice: "cast", seconds: 120 };
  assert.equal(parseClip(clip).fill, true);
  for (const tight of [false, true]) assert.equal(parseClip({ ...clip, tight }).fill, false);
  assert.equal(parseClip({ ...clip, fill: "true" }), null);
  assert.equal(parseClip({ ...clip, script: [] }), null);
  const script = Array(64).fill("Nara: Dengar! | Arga: Apa?");
  assert.equal(parseClip({ ...clip, script }).scenes.length, 64);
  assert.equal(parseClip({ ...clip, script: [...script, script[0]] }), null);
  assert.equal(parseClip({ ...clip, script, tight: true }), null);
});

function draft(job, n) {
  return delivery.direct(
    Array.from({ length: n }, () => ({
      turns: delivery.parseLine("Nara: Kamu di mana? | Arga: Di sini!", 0),
    })),
    job,
  );
}

function checkPacing(job, scenes) {
  assert.equal(delivery.duration(scenes), job.seconds * 24);
  let cursor = 0,
    last = 0;
  for (const scene of scenes) {
    assert.ok(Number.isInteger(scene.frames));
    for (const [j, t] of scene.turns.entries()) {
      const gap = cursor + t.startMs - last;
      assert.ok(gap >= (j || !last ? 85 : 185) - 1e-6 && gap <= (j ? 245 : 360) + 1e-6, String(gap));
      last = cursor + t.startMs + t.voiceMs;
    }
    cursor += (scene.frames * 1000) / 24;
    assert.ok(last < cursor);
  }
  assert.ok(cursor - last <= 600.001 && cursor - last >= 239.999);
}

test("the same two minutes fit more exchanges with faster voices and keep short pauses", async () => {
  const job = parseClip({ ...input, seconds: 120, voice: "cast" });
  const sizes = [];
  for (const times of [
    [950, 1200],
    [1610, 1950],
  ]) {
    const scenes = draft(job, 6);
    const recorded = [];
    const ending = [];
    const order = await fillStory(
      job,
      scenes,
      false,
      async (n, context, previous, stage) => {
        assert.ok(context.includes(delivery.scriptLine(previous.at(-1))));
        assert.ok(n > 0 && n <= 6);
        const more = draft(job, n);
        if (stage.ending) ending.push(more.at(-1));
        return more;
      },
      async (s, i) => {
        assert.equal(i, recorded.length);
        recorded.push(s);
        return times;
      },
    );
    checkPacing(job, scenes);
    assert.equal(ending.length, 1);
    assert.equal(scenes.at(-1), ending[0]);
    assert.equal(order.length, scenes.length);
    for (const [i, s] of scenes.entries()) {
      assert.equal(recorded[order[i]], s);
      assert.deepEqual(
        s.turns.map((t) => t.voiceMs),
        times,
      );
    }
    sizes.push(scenes.length);
  }
  assert.ok(sizes[0] > sizes[1] && sizes[1] > 24);
});

test("manual lines survive inserted dialogue, including the original ending and voice order", async () => {
  const script = [
    "Nara: Lho, itu apa? | Arga: Sini, lihat!",
    "Arga: Di balik awan? | Nara: Iya!",
    "Nara: Eh, pelangi! | Arga: Cantik sekali!",
  ];
  const job = parseClip({ ...input, seconds: 120, voice: "cast", script });
  const original = job.scenes.slice();
  const order = await fillStory(
    job,
    job.scenes,
    true,
    async (n, context, previous, stage) => {
      assert.ok(stage.bridge);
      assert.ok(context.includes(script.at(-1)));
      return draft(job, n);
    },
    async () => [1320, 1030],
  );
  checkPacing(job, job.scenes);
  assert.deepEqual(job.scenes.filter((s) => original.includes(s)).map(delivery.scriptLine), script);
  assert.equal(order.at(-1), 2);
  assert.equal(job.scenes.at(-1), original.at(-1));
  assert.equal(new Set(order).size, order.length);
  const long = draft(job, 41);
  await assert.rejects(
    fillStory(job, long, true, assert.fail, async () => [1800, 1700]),
    /overfull/,
  );
  assert.equal(long.length, 41);
});

test("the writer keeps the resolution for the final act and filters duplicated exchanges", async () => {
  const job = parseClip({
    ...input,
    voice: "cast",
    seconds: 120,
    topic: "Ada bunyi di hutan. Ternyata panci!",
  });
  const requests = [];
  const ai = {
    run: async (model, { messages }) => {
      requests.push(messages[1].content);
      if (requests.length === 1)
        return { response: "Suara misterius\nDengar\nSusuri\nSelidiki\nKembali\nTernyata panci!" };
      const line = "Arga: Dengar itu? | Nara: Di pohon!";
      return {
        response:
          requests.length === 2
            ? [
                line,
                line,
                "Arga: Mana? | Nara: Di kiri.",
                "Arga: Ke sana? | Nara: Yuk!",
                "Arga: Tunggu! | Nara: Kenapa?",
                "Arga: Ada apa? | Nara: Dahan patah!",
              ].join("\n")
            : line + "\nNara: Lho, panci kita! | Arga: Pantas!",
      };
    },
  };
  const write = storyWriter(ai, job);
  const opening = await writeScenes(ai, job, write);
  assert.equal(opening.length, 5);
  assert.ok(!requests[1].includes("panci"));
  const closing = await write(1, "", opening, { ending: true });
  assert.ok(requests.at(-1).includes("Ternyata panci!"));
  assert.equal(closing[0].text, "Lho, panci kita! Pantas!");
});

test("one short reaction fills a small gap without splitting dialogue or stretching speech", async () => {
  const job = parseClip({
    ...input,
    voice: "cast",
    script: [
      "Nara: Apa itu? | Arga: Senter!",
      "Arga: Dengar! | Nara: Suara apa?",
      "Nara: Panci kita! | Arga: Pantas!",
    ],
  });
  const writer = storyWriter({ run: async () => ({ response: "Arga: Coba lihat!" }) }, job);
  const order = await fillStory(job, job.scenes, true, writer, async (s) =>
    s.turns.length === 1 ? [1000] : [2100, 2000],
  );
  checkPacing(job, job.scenes);
  assert.deepEqual(order, [0, 1, 3, 2]);
  assert.equal(job.scenes[2].turns.length, 1);
});

test("same-location dialogue stays visible across variable scene boundaries", () => {
  const job = parseClip({ ...input, voice: "cast" });
  const scenes = draft(job, 3);
  scenes.forEach((s, i) => {
    s.shot = "forest";
    s.frames = [55, 77, 60][i];
  });
  const shots = BrekayWorld.plan("Di hutan", scenes);
  const cast = { plan: BrekayCast.plan(shots), lead: BrekayCast.actors[0] };
  assert.deepEqual(
    shots.map((s) => s.startFrame),
    [0, 55, 132],
  );
  assert.deepEqual(
    cast.plan.map((s) => s.startFrame),
    [0, 55, 132],
  );
  const ctx = createCanvas(720, 1280).getContext("2d");
  BrekayWorld.draw(ctx, "bm-cinema", shots, 1, 0, "full", cast);
  const pixels = ctx.getImageData(0, 0, 720, 690).data;
  const colors = new Set(new Uint32Array(pixels.buffer));
  assert.ok(colors.size > 100);
});

test("dialogue captions show spoken words without name badges in every style", () => {
  const job = parseClip({ ...input, voice: "cast", script: ["Nara: Dengar! | Arga: Sebentar!"] });
  const shots = BrekayWorld.plan(job.topic, job.scenes);
  const cast = { plan: BrekayCast.plan(shots), lead: BrekayCast.actors[0] };
  const ctx = createCanvas(108, 192).getContext("2d");
  ctx.scale(0.15, 0.15);
  const labels = [];
  ctx.fillText = (text) => labels.push(text.toLowerCase());
  for (const style of Object.keys(BrekayLooks)) {
    for (const turn of shots[0].turns) {
      labels.length = 0;
      BrekayWorld.draw(ctx, style, shots, 0, turn.startMs / 1000 + 0.25, "full", cast);
      assert.ok(labels.includes(turn.text.toLowerCase()), style);
      assert.doesNotMatch(labels.join(" "), /\b(nara|arga)\b/i, style);
    }
  }
  assert.equal(delivery.scriptLine(job.scenes[0]), "Nara: Dengar! | Arga: Sebentar!");
});

test("casual and formal readings keep script text, speaker assignments and expressive pacing separate", async () => {
  const lines = [
    "Nara: Apakah kamu mendengar itu? | Arga: Tidak, sebentar.",
    "Nara: Sepertinya hujan. | Arga: Sudah reda.",
    "Nara: Mari pulang. | Arga: Baik.",
  ];
  const base = { ...input, voice: "cast", register: "casual" };
  const casual = parseClip(base);
  const formal = parseClip({ ...base, register: "formal" });
  assert.equal(parseClip({ ...base, register: 1 }), null);
  assert.deepEqual(casual.voiceMap, ["M1", "F1", "M2", "F4", "M3"]);
  const ai = { run: async (model, body) => ({ response: lines.join("\n") }) };
  const result = await writeScenes(ai, casual);
  assert.equal(result[0].text, "Kamu denger itu? Nggak, bentar.");
  assert.deepEqual((await writeScenes(ai, formal)).map(delivery.scriptLine), lines);
  assert.deepEqual(parseClip({ ...base, script: lines }).scenes.map(delivery.scriptLine), lines);
  const take = delivery.reading("Eh tunggu... kok bisa?", "curious", null);
  assert.equal(take.line, "Eh, tunggu, kok bisa?");
  const standard = delivery.reading("Eh tunggu... kok bisa?", "curious", null, false);
  assert.equal(standard.line, "Eh tunggu... kok bisa?");
  assert.ok(take.shape.at(-1) > standard.shape.at(-1));
  const reply = delivery.reading("Aku juga denger dari sini.", "happy", { text: "Ada suara?" });
  assert.ok(reply.speed > delivery.reading("Aku juga denger dari sini.", "happy").speed);
  assert.ok(delivery.reading("Tenang aja.", "calm").speed < reply.speed);
});
test("AI continuations filter repeated turns even when the answer changes", async () => {
  const job = parseClip({ ...input, voice: "cast", lead: 1, register: "casual" });
  const previous = draft(job, 1);
  const ai = {
    run: async () => ({
      response:
        "Nara: Kamu di mana! | Arga: Dekat pohon.\nNara: Aku lihat sentermu. | Arga: Ikuti cahayanya!",
    }),
  };
  const next = await storyWriter(ai, job)(1, "", previous);
  assert.equal(next[0].turns[0].text, "Aku lihat sentermu.");
});
test("location stays grounded across dialogue but can change on a spoken cue or manual override", () => {
  const shots = ["forest", "undersea", "undersea", "forest"].map((shot, i) => ({
    shot,
    text: i === 2 ? "Yuk, kita menyelam!" : "Denger, nggak?",
    turns: [{ speaker: "Arga" }],
  }));
  shots[3].override = "night";
  assert.deepEqual(
    BrekayWorld.plan("Di hutan", shots).map((s) => s.shot),
    ["forest", "forest", "undersea", "night"],
  );
});

test("Kisalora only loads requested rendered sets and keeps camera, captions and weather seekable", async () => {
  const directions = Object.entries(delivery.sets).map(([set, [shot]]) => ({ shot, set, people: 2 }));
  const request = {
    ...input,
    style: "kis-story",
    voice: "cast",
    seconds: 60,
    script: directions.map(() => "Nara: Eh, mau gorengan, nggak? | Arga: Mau, dong!"),
    directions,
  };
  const job = parseClip(request);
  const scenes = BrekayWorld.plan(job.topic, job.scenes);
  assert.deepEqual(BrekayWorld.needed(job.style, scenes), Object.keys(delivery.sets));
  assert.deepEqual(BrekayWorld.needed("orbit", scenes), []);
  assert.equal(parseClip({ ...request, style: "orbit" }), null);
  for (const set of ["../secret", "constructor", ["pagi"], "neon"]) {
    const invalid = [{ ...directions[0], set }, ...directions.slice(1)];
    assert.equal(parseClip({ ...request, directions: invalid }), null);
  }
  const loaded = [];
  const read = async (path) => {
    const [mime, b64, zipped] = files[path];
    assert.equal(mime, "image/webp");
    assert.equal(zipped, false);
    const image = await loadImage(Buffer.from(b64, "base64"));
    assert.equal(image.width, 720);
    assert.equal(image.height, 1280);
    loaded.push(path);
    return image;
  };
  await BrekayWorld.prepare(job.style, [scenes[0], scenes[0]], read);
  assert.deepEqual(loaded, ["/assets/kis-pagi.webp"]);
  await BrekayWorld.prepare(job.style, scenes, read);
  assert.equal(loaded.length, 11);
  const canvas = createCanvas(108, 192);
  const ctx = canvas.getContext("2d");
  const cast = { plan: BrekayCast.plan(scenes) };
  const caption = [];
  const fill = ctx.fillText.bind(ctx);
  ctx.fillText = (value, ...args) => {
    caption.push([value, ctx.fillStyle]);
    fill(value, ...args);
  };
  ctx.scale(0.15, 0.15);
  function frame(i, t) {
    caption.length = 0;
    BrekayWorld.draw(ctx, job.style, scenes, i, t, "full", cast);
    assert.equal(caption.filter(([, color]) => color === "#ffdb35").length, 1);
    assert.doesNotMatch(caption.map(([word]) => word).join(" "), /NARA|ARGA|BREKAY/);
    return canvas.toBuffer("image/png").toString("base64");
  }
  const stills = scenes.map((_, i) => frame(i, 0.25));
  assert.equal(new Set(stills).size, 11);
  assert.notEqual(frame(3, 1.15), stills[3]);
  assert.equal(frame(3, 0.25), stills[3]);
  assert.equal(caption.map(([word]) => word).join(" "), "EH, MAU GORENGAN, NGGAK?");
  frame(3, scenes[3].turns[1].startMs / 1000 + 0.1);
  assert.equal(caption.map(([word]) => word).join(" "), "MAU, DONG!");
});

test("Kisalora follows weather, preserves explicit shots and keeps specialist illustrations", () => {
  const story = BrekayWorld.plan("Kampung", [
    { text: "Di kampung itu." },
    { text: "Hujan mulai turun." },
    { text: "Akhirnya senja!" },
    { text: "Kita pulang.", override: "desk" },
    { text: "Galaksi.", override: "space" },
  ]);
  assert.deepEqual(BrekayWorld.needed("kis-story", story), ["pagi", "gerimis", "senja", "rumah"]);
  assert.deepEqual(BrekayWorld.needed("kis-kota", story), ["kota", "hujan", "sore", "rumah"]);
  assert.deepEqual(BrekayWorld.needed("kis-kampung", story), ["pagi", "gerimis", "senja", "rumah"]);
});

test("Kisalora stages action in order and keeps the item with the receiver when seeking", () => {
  const script = [
    "Nara: Yuk, jalan! | Arga: Aku ikut.",
    "Nara: Aku ambil tehnya. | Arga: Boleh.",
    "Nara: Nih, buat kamu. | Arga: Makasih!",
    "Nara: Coba kamu minum. | Arga: Segar!",
    "Nara: Asin, ya? | Arga: Ada bawangnya!",
    "Arga: Aku taruh di meja. | Nara: Oke.",
  ];
  const job = parseClip({ ...input, style: "kis-story", camera: "orbit", voice: "cast", lead: 1, script });
  const scenes = BrekayWorld.plan("Dua teman di warung", job.scenes);
  const cast = { plan: BrekayCast.plan(scenes), lead: BrekayCast.actors[1] };
  const tracks = BrekayToon.direct(scenes, cast);
  assert.deepEqual(
    tracks.map((s) => s.beats[0].move),
    ["walk", "take", "give", "drink", "react", "put"],
  );
  const at = (i, u) => BrekayToon.state(tracks[i], (u * scenes[i].frames) / 24);
  assert.ok(at(0, 0.9).poses[0].y - at(0, 0.05).poses[0].y > 120);
  assert.ok(at(0, 0.35).poses[0].footfall > 0.7);
  assert.ok(at(1, 0.52).poses[0].crouch > 0);
  assert.ok(at(1, 0.1).prop.pos[1] > at(1, 0.98).prop.pos[1]);
  assert.deepEqual(
    at(2, 0.51).poses.map((a) => a.reach),
    [1, 1],
  );
  const transfer = at(2, 0.51).prop;
  assert.equal(at(3, 0.5).poses[1].sip, 1);
  assert.deepEqual(at(4, 0.3).beat.before, { name: "Arga", item: "cup" });
  assert.equal(at(5, 0.99).beat.after, null);
  assert.deepEqual(at(2, 0.51).prop, transfer);
  const samples = new Float32Array(48000 * 20);
  BrekayToon.foley(samples, tracks, 48000);
  assert.ok(samples.some((v) => v !== 0));
  assert.ok(samples.every((v) => Number.isFinite(v) && Math.abs(v) < 0.5));
});

test("Kisalora scene controls validate motion, performer, prop and camera", () => {
  const dir = { shot: "village", people: 2, motion: "take", prop: "key", performer: "Nara" };
  const request = {
    ...input,
    style: "kis-kota",
    camera: "follow",
    voice: "cast",
    script: ["Arga: Lihat! | Nara: Oh."],
    directions: [dir],
  };
  assert.equal(parseClip({ ...request, camera: "freeform" }), null);
  assert.equal(parseClip({ ...request, style: "orbit" }), null);
  for (const key of ["performer", "motion", "prop"])
    for (const bad of ["constructor", "__proto__", ["take"], null, 0])
      assert.equal(parseClip({ ...request, directions: [{ ...dir, [key]: bad }] }), null);
  const job = parseClip(request);
  const scenes = BrekayWorld.plan(job.topic, job.scenes);
  const [track] = BrekayToon.direct(scenes, { plan: BrekayCast.plan(scenes) });
  assert.equal(track.beats[0].move, "take");
  assert.equal(track.beats[0].item, "key");
  assert.equal(track.people[track.beats[0].who].name, "Nara");
});

function cameraTracks(cuts) {
  const scenes = BrekayWorld.plan(
    "Dua teman",
    cuts.map((cut) => ({
      text: "Oh, begitu.",
      override: "walk",
      castCount: 2,
      frames: 120,
      ...cut,
    })),
  );
  return BrekayToon.direct(scenes, { camera: "orbit", plan: BrekayCast.plan(scenes) });
}

function cameraAt(track, frame) {
  return BrekayCamera.lens(BrekayToon.state(track, frame / 24, { camera: "orbit" }));
}

test("Kisalora holds the view during dialogue, including fallback entrances and a change of set", () => {
  const tracks = cameraTracks([
    {},
    { text: "Iya, enak banget.", override: "coffee" },
    { text: "Jangan berlari!" },
    { motion: "react", text: "Lari ke kiri!" },
    { text: "Di mana?" },
    { text: "Lihat!" },
    { text: "Lari!", castCount: 0 },
  ]);
  const reference = cameraAt(tracks[0], 0).project(382, 0, -705);
  for (const track of tracks) {
    for (const f of [0, 30, 60, 90, 120]) {
      const cam = cameraAt(track, f);
      assert.equal(cam.angle, 0);
      assert.deepEqual(cam.project(382, 0, -705), reference);
    }
  }
});

test("Kisalora uses short directional arcs, holds the last view, and skips very short beats", () => {
  const [walk, idle, repeat, kick, quick, point] = cameraTracks([
    { text: "Kita berjalan ke kiri." },
    { motion: "react" },
    { text: "Jalan ke kiri." },
    { motion: "kick", text: "Ke kanan!" },
    { motion: "run", frames: 16 },
    { text: "Lihat ke kiri!" },
  ]);
  const end = cameraAt(walk, 120).angle;
  assert.ok(end > 0);
  assert.equal(cameraAt(walk, 0).angle, 0);
  assert.equal(cameraAt(walk, 6).angle, 0);
  assert.ok(cameraAt(walk, 60).angle > 0 && cameraAt(walk, 60).angle < end);
  for (const t of [idle, repeat]) for (const f of [120, 80, 20, 0]) assert.equal(cameraAt(t, f).angle, end);
  assert.equal(cameraAt(kick, 53).angle, end);
  const afterKick = cameraAt(kick, 120).angle;
  assert.ok(afterKick < end);
  assert.equal(cameraAt(quick, 16).angle, afterKick);
  assert.ok(cameraAt(point, 120).angle > afterKick);
});

test("Kisalora does not turn before the line that cues a move", () => {
  const [track] = cameraTracks([
    {
      text: "Siap? Lari ke kanan!",
      turns: [
        { speaker: "Arga", text: "Siap?", startMs: 0, voiceMs: 1800 },
        { speaker: "Nara", text: "Lari ke kanan!", startMs: 2300, voiceMs: 1600 },
      ],
    },
  ]);
  assert.equal(cameraAt(track, 54).angle, 0);
  assert.ok(cameraAt(track, 98).angle < 0);
});

test("Kisalora limits angular speed and displacement over two minutes, including cuts and seeking", () => {
  const tracks = cameraTracks(
    Array.from({ length: 24 }, (_, i) => ({
      motion: ["run", "give", "walk", "react"][i % 4],
      text: i % 3 === 0 ? "Ke kiri!" : "Ke kanan!",
    })),
  );
  const degrees = (t, f) => (cameraAt(t, f).angle * 180) / Math.PI;
  const last = degrees(tracks.at(-1), 119);
  let previous = 0;
  for (const track of tracks) {
    const initial = previous;
    for (let f = 0; f <= 120; f++) {
      const current = degrees(track, f);
      assert.ok(Math.abs(current) <= 14.001 && Math.abs(current - initial) <= 14.001);
      assert.ok(Math.abs(current - previous) * 24 <= 10.501);
      previous = current;
    }
  }
  assert.equal(degrees(tracks.at(-1), 119), last);
});

test("Kisalora projects near and far objects and draws without image fetches", () => {
  const [track] = cameraTracks([{ motion: "run" }]);
  const { project } = cameraAt(track, 90);
  assert.ok(project(0, 0, 300)[2] > project(0, 0, -300)[2]);
  const canvas = createCanvas(108, 192),
    c = canvas.getContext("2d");
  c.scale(0.15, 0.15);
  const seen = new Set();
  for (const [motion] of Object.entries(delivery.motions)) {
    const scenes = BrekayWorld.plan("Dua teman", [
      { text: "Dua teman di sini.", override: "village", motion, castCount: 2 },
    ]);
    const cast = { camera: "orbit", plan: BrekayCast.plan(scenes) };
    const render = (t) => {
      BrekayWorld.draw(c, "kis-story", scenes, 0, t, "full", cast);
      return canvas.toBuffer("image/png").toString("base64");
    };
    const still = render(0.65);
    assert.notEqual(still, render(2.53));
    assert.equal(still, render(0.65));
    seen.add(still);
  }
  assert.ok(seen.size > 9);
});

import { research, makeArt } from "../.qa/cloudflare/research.mjs";
import "../cloudflare/director.js";
globalThis.BrekayDelivery = delivery;
const answer = (response) => ({ run: async () => ({ response }) });

test("research sends only terms to Wikipedia and supplies evidence to script and art", async () => {
  const urls = [];
  const topic = "Apa yang membuat aurora berwarna? Cerita rahasia Arga.";
  const job = parseClip({ ...input, topic, production: "research" });
  const extract =
    "Partikel yang tiba di atmosfer membuat oksigen memancarkan cahaya hijau saat menerima energi.";
  job.research = await research(answer("Aurora|Aurora\nhttps://example.org|Test"), job, async (url, init) => {
    const target = new URL(url);
    urls.push(target.hostname);
    assert.equal(target.searchParams.get("gsrsearch"), "Aurora");
    assert.equal(init.redirect, "manual");
    if (target.hostname.startsWith("id.")) return new Response("", { status: 503 });
    return Response.json({ query: { pages: [{ title: "Aurora", pageid: 123, ns: 0, extract }] } });
  });
  assert.deepEqual(urls, ["id.wikipedia.org", "en.wikipedia.org"]);
  assert.equal(job.research.sources[0].url, "https://en.wikipedia.org/?curid=123");
  const seen = [];
  const ai = {
    run: async (_, opts) => {
      seen.push(opts.messages[1].content);
      return {
        response:
          seen.length === 1
            ? "sky|0|curious|Kok langit bisa menyala?\nsky|0|calm|Partikel bertemu oksigen di udara.\nsky|0|happy|Cahaya hijaunya pun terlihat."
            : "1|1|highlands|mountain|moon|pine|wide|night|Cahaya terlihat|Langit gelap|Langit terang\n2|99|oops|invalid|invalid|x|bogus|x|Perubahan|Awal|Akhir",
      };
    },
  };
  job.scenes = await writeScenes(ai, job);
  job.scenes[1].override = "rain";
  await makeArt(ai, job);
  assert.equal(seen.length, 2);
  assert.ok(seen.every((p) => p.includes(extract)));
  assert.equal(job.scenes[0].art.source, 1);
  assert.equal(job.scenes[1].art, undefined);
  assert.equal(job.scenes[2].art.source, 0);
  assert.ok(BrekayArt.pieces.includes(job.scenes[2].art.hero));
  assert.equal(parseClip({ ...input, production: "external" }), null);
});

test("unavailable research is explicit, and archived sources keep their revision and context", async () => {
  const offline = async () => {
    throw Error("offline");
  };
  await assert.rejects(research(answer(""), { topic: "Zzxxtt" }, offline), /sources/);
  const { sources } = await research(answer("Bola|Ball"), { topic: "Bermain bola di sawah" }, offline);
  assert.ok(sources.some((s) => s.title === "Sepak bola"));
  assert.ok(sources.every((s) => s.archived && s.title !== "Bola" && /oldid=\d+$/.test(s.url)));
});

test("revisited sets cycle angles without switching stories and props belong to their actor", () => {
  const rows = Array.from({ length: 10 }, () => ({ text: "Nara menendang bola di sawah." }));
  const plan = rows.map(() => ({
    place: "valley",
    hero: "ball",
    left: "rice",
    right: "house",
    view: "close",
    light: "day",
  }));
  const draft = BrekayArt.draft("Nara dan Arga", rows, plan);
  for (let i = 0; i <= 5; i++) assert.equal(new Set(draft.slice(i, i + 5).map((s) => s.art.view)).size, 5);
  const art = draft[0].art;
  const cleared = BrekayArt.scenery(art, { people: [{}], beats: [{ item: "ball" }] });
  assert.deepEqual([cleared.hero, cleared.left, cleared.right], ["rice", "house", "tree"]);
  assert.equal(art.hero, "ball");
  assert.equal(BrekayArt.scenery(art, { people: [] }), art);
});

test("all story looks consume new layered backgrounds, including without a cast", () => {
  const canvas = createCanvas(108, 192),
    ctx = canvas.getContext("2d");
  ctx.scale(0.15, 0.15);
  const story = BrekayWorld.plan(
    "Menyelam",
    BrekayArt.draft(
      "Menyelam",
      [{ text: "Ikan dan karang" }],
      [{ place: "reef", hero: "fish", left: "coral", right: "shell", light: "day", view: "wide" }],
    ),
  );
  const cast = { plan: BrekayCast.plan(story, "none") };
  for (const id of Object.keys(BrekayLooks)) {
    // The Medan tour and component views have a dedicated set.
    if (id === "real-medan" || BrekayReal.parts[id]) continue;
    const draw = (hero) => {
      story[0].art.hero = hero;
      BrekayWorld.draw(ctx, id, story, 0, 3, "full", cast);
      return canvas.toBuffer("image/png").toString("base64");
    };
    const a = draw("fish");
    assert.notEqual(draw("whale"), a, id);
    assert.equal(draw("fish"), a, id);
  }
});

test("director exports 20 distinct shot briefs with source, beat and frame timing", () => {
  const topic = "Arga dan Nara bermain bola";
  const job = {
    topic,
    style: "stick-story",
    camera: "orbit",
    voice: "cast",
    research: { sources: [{ title: "Sepak bola" }] },
    scenes: BrekayArt.draft(
      topic,
      [
        {
          text: "Aku tendang bola!",
          frames: 72,
          motion: "kick",
          prop: "ball",
          turns: [
            {
              speaker: "Nara",
              voice: "F1",
              startMs: 150,
              voiceMs: 900,
              text: "Aku tendang bola!",
              emotion: "excited",
            },
          ],
          players: ["Nara", "Arga"],
        },
        { text: "Arga ambil bola.", frames: 96 },
      ],
      [{ place: "valley", hero: "ball", source: 1 }],
    ),
  };
  const guides = Object.keys(BrekayDirector.profiles).map((k) => BrekayDirector.plan(job, k));
  assert.equal(new Set(guides.map((g) => g.shots[0].direction)).size, 20);
  const plan = guides[0];
  assert.equal(plan.seconds, 7);
  assert.deepEqual(plan.shots[1].time, [3, 7]);
  assert.match(BrekayDirector.subtitles(plan), /00:00:00,150 --> 00:00:01,050\nAku tendang bola!/);
  const narration = BrekayDirector.plan(
    { topic, style: "bm-cinema", casting: "none", voice: "F1", scenes: [{ text: "Bola!", voiceMs: 1610 }] },
    "A4",
  );
  assert.deepEqual(narration.shots[0].voice[0].time, [0.24, 1.85]);
  assert.equal(plan.shots[0].source, 1);
  assert.equal(plan.shots[0].events[0].contact, 1.5);
  assert.equal(plan.shots[0].voice[0].speaker, "Nara");
  assert.deepEqual(plan.shots[0].voice[0].time, [0.15, 1.05]);
  assert.ok(!plan.shots[0].layers.includes("ball"));
  assert.throws(() => BrekayDirector.plan(job, "__proto__"));
});

test("visual action directs silent movement, keeps the prop in play and respects the editor", () => {
  const topic = "Nara dan Arga bermain bola di sawah.";
  const scenes = BrekayWorld.plan(topic, [
    { text: "Kita kejar?", art: { after: "Nara menendang bola" }, players: ["Arga", "Nara"] },
    {
      text: "Eh, di sebelah sana.",
      art: { after: "Nara dan Arga mengejar bola" },
      players: ["Arga", "Nara"],
    },
    { text: "Aku dapat bolaku!", art: { after: "Arga senang" }, players: ["Arga", "Nara"] },
    { text: "Pelan, ya.", motion: "give", art: { after: "Nara menendang bola" }, players: ["Arga", "Nara"] },
  ]);
  const tracks = BrekayToon.direct(scenes, { plan: BrekayCast.plan(scenes), camera: "orbit" });
  const [kick, run, take, give] = tracks.map((t) => t.beats[0]);
  assert.equal(kick.move, "kick");
  assert.equal(kick.who, 1);
  assert.equal(run.move, "run");
  assert.equal(BrekayToon.state(tracks[1], 1).prop.item, "ball");
  assert.equal(take.move, "take");
  assert.equal(give.move, "give");
  assert.equal(give.before.name, "Arga");
  assert.equal(give.after.name, "Nara");
});

test("a retreat moves just the addressed listener and holds the camera", () => {
  const scene = BrekayWorld.plan("Nara dan Arga", [
    {
      text: "Kok kamu mundur?",
      players: ["Nara", "Arga"],
      turns: [{ speaker: "Nara", text: "Kok kamu mundur?", voiceMs: 920, startMs: 115 }],
    },
  ]);
  const [track] = BrekayToon.direct(scene, { plan: BrekayCast.plan(scene), camera: "orbit" });
  const at = (t) => BrekayToon.state(track, t).poses;
  assert.equal(track.beats[0].move, "retreat");
  assert.equal(track.beats[0].camera.delta, 0);
  assert.equal(at(0)[0].x, at(4)[0].x);
  assert.ok(at(4)[1].x > at(0)[1].x && at(4)[1].y < at(0)[1].y);
});

test("Realism Cartoon validates weather and follows continuity without loading Kisalora plates", () => {
  const clip = { ...input, style: "real-street" };
  assert.equal(BrekayReal.weather.length, 9);
  for (const weather of BrekayReal.weather) {
    assert.equal(parseClip({ ...clip, weather }).weather, weather);
    assert.equal(parseClip({ ...input, weather }), null);
    assert.equal(parseClip({ ...clip, style: "real-laptop", weather }), null);
  }
  assert.equal(parseClip({ ...clip, weather: "__proto__" }), null);
  const story = BrekayWorld.plan(
    "Hujan sore",
    [
      "Sore ini kita ke kota.",
      "Wah, mulai gerimis.",
      "Kejar angkotnya!",
      "Hujannya deras.",
      "Hujan sudah reda.",
    ].map((text) => ({ text })),
  );
  assert.deepEqual(
    story.map((s, i) => BrekayReal.atmosphere(story, i)),
    ["sore", "gerimis", "gerimis", "hujan", "mendung"],
  );
  assert.equal(BrekayReal.atmosphere(story, 2, "kabut"), "kabut");
  assert.deepEqual(BrekayWorld.needed("real-medan", story), []);
  const cast = { plan: BrekayCast.plan(story, "solo"), camera: "follow" };
  const canvas = createCanvas(108, 192),
    ctx = canvas.getContext("2d");
  ctx.scale(0.15, 0.15);
  const draw = (weather) => {
    BrekayWorld.draw(ctx, "real-street", story, 0, 1.3, "full", { ...cast, weather });
    return canvas.toBuffer("image/png").toString("base64");
  };
  const frames = BrekayReal.weather.map(draw);
  assert.equal(new Set(frames).size, 9);
  assert.equal(draw("hujan"), frames[6]);
});

test("device inspections remain on one timeline, focus hardware and close before looping", () => {
  const scenes = BrekayWorld.plan("Komputer", [
    { text: "Mulai!", frames: 74 },
    { text: "Kipas mendinginkan mesin.", frames: 181 },
    { text: "Selesai", frames: 105 },
  ]);
  for (const style of ["real-laptop", "real-pc"]) {
    const at = (i, t) => BrekayReal.inspection(style, scenes, i, t);
    assert.equal(at(0, 0).labels.length, 7);
    assert.ok(at(0, 0).expansion.every((v) => v === 0));
    assert.deepEqual(at(0, 74 / 24).expansion, at(1, 0).expansion);
    const middle = at(1, 4);
    assert.equal(middle.focus, style === "real-laptop" ? 2 : 0);
    assert.ok(middle.expansion.every((v) => v === 1));
    assert.ok(at(2, 105 / 24).expansion.every((v) => v === 0));
    const plan = BrekayDirector.realism({ topic: "Komputer", style, scenes });
    assert.equal(plan.seconds, 15);
    assert.deepEqual(plan.components, middle.labels);
    assert.deepEqual(plan.shots[0].cast, []);
  }
});

test("native cue export retains speech and weather, with deterministic rain and component effects", () => {
  const job = {
    style: "real-street",
    topic: "Nara di jalan",
    scenes: [{ text: "Nara lari!", voiceMs: 1200 }],
    weather: "badai",
    voice: "F1",
  };
  const plan = BrekayDirector.realism(job);
  assert.equal(plan.shots[0].weather, "badai");
  assert.deepEqual(plan.shots[0].voice[0].time, [0.24, 1.44]);
  const render = (style, weather) => {
    const pcm = new Float32Array(40000);
    BrekayReal.effects(pcm, 8000, { style, weather, scenes: BrekayWorld.plan(job.topic, job.scenes) });
    return pcm;
  };
  const rain = render("real-street", "hujan");
  assert.ok(rain.some((x) => x !== 0));
  assert.deepEqual(rain, render("real-street", "hujan"));
  assert.ok(render("real-medan", "sore").every((x) => !x));
  assert.ok(render("real-pc").some((x) => x !== 0));
  assert.ok(render("kis-story", "hujan").every((x) => !x));
});

test("Realism keeps cached depth planes stable across seeks and drops thumbnail buffers", () => {
  const scenes = BrekayWorld.plan("Nara jalan ke kedai", [
    { text: "Kita jalan.", motion: "walk", frames: 85 },
    { text: "Aku buka payung di kedai.", motion: "umbrella", frames: 111 },
  ]);
  const cast = { plan: BrekayCast.plan(scenes, "solo"), camera: "follow", weather: "hujan" };
  const ctx = createCanvas(144, 256).getContext("2d");
  ctx.scale(0.2, 0.2);
  const render = (i, t) => {
    BrekayWorld.draw(ctx, "real-street", scenes, i, t, "cover", cast);
    return ctx.canvas.toBuffer("image/png").toString("base64");
  };
  const rain = render(1, 2);
  assert.notEqual(render(0, 0.24), rain);
  assert.equal(render(1, 2), rain);
  assert.ok(BrekayReal.release(ctx));
  assert.equal(BrekayReal.release(ctx), false);
  assert.equal(render(1, 2), rain);
  assert.equal(files["/assets/lilita.woff2"][0], "font/woff2");
  assert.equal(Buffer.from(files["/assets/lilita.woff2"][1], "base64").toString("ascii", 0, 4), "wOF2");
});

test("device focus follows each speaker within one shot, and the host can be hidden", () => {
  const shots = BrekayWorld.plan("Laptop", [
    {
      text: "Coba lihat kipas. Ini RAM.",
      frames: 120,
      turns: [
        { speaker: "Nara", text: "Coba lihat kipas.", startMs: 100, voiceMs: 2140 },
        { speaker: "Arga", text: "Ini RAM.", startMs: 2500, voiceMs: 1920 },
      ],
    },
  ]);
  assert.equal(BrekayReal.inspection("real-laptop", shots, 0, 2).focus, 2);
  assert.equal(BrekayReal.inspection("real-laptop", shots, 0, 2.9).focus, 4);
  assert.equal(BrekayReal.inspection("real-pc", shots, 0, 2).focus, 0);
  assert.equal(BrekayReal.inspection("real-pc", shots, 0, 2.9).focus, 2);
  const ctx = createCanvas(720, 1280).getContext("2d");
  const frame = (mode) => {
    BrekayWorld.draw(ctx, "real-laptop", shots, 0, 2, "cover", { plan: BrekayCast.plan(shots, mode) });
    return ctx.canvas.toBuffer("image/png").toString("base64");
  };
  const hidden = frame("none");
  assert.notEqual(frame("solo"), hidden);
  assert.equal(frame("none"), hidden);
});

test("card actors handle five performers, object exchanges and every camera mode", () => {
  const scenes = BrekayWorld.plan("Lima teman di kota", [
    { text: "Aku kasih kamu buku.", castCount: 5, motion: "give", prop: "book" },
    { text: "Yuk, kita lari!", castCount: 5, motion: "run" },
  ]);
  const ctx = createCanvas(108, 192).getContext("2d");
  ctx.scale(0.15, 0.15);
  for (const camera of ["classic", "follow", "orbit"]) {
    const cast = { plan: BrekayCast.plan(scenes), camera, weather: "malam" };
    assert.equal(cast.plan[0].amount, 5);
    for (let i = 0; i < scenes.length; i++) {
      BrekayWorld.draw(ctx, "real-medan", scenes, i, 2.5, "full", cast);
      assert.equal(ctx.getTransform().a.toFixed(2), "0.15");
    }
  }
});

test("device layers never pass through one another during assembly or a two-minute loop", () => {
  const scenes = BrekayWorld.plan("Komputer", [{ text: "Bedah perangkat", frames: 2880 }]);
  for (const style of ["real-laptop", "real-pc"]) {
    for (let f = 0; f <= 2880; f++) {
      const { heights } = BrekayReal.inspection(style, scenes, 0, f / 24);
      assert.ok(
        heights.every((h, i) => i === 0 || h > heights[i - 1]),
        style + " at " + f,
      );
    }
  }
  const dialogue = BrekayWorld.plan("Laptop", [
    {
      text: "Kipas, ya? Iya.",
      turns: [
        { speaker: "Nara", text: "Kipas, ya?", startMs: 115, voiceMs: 900 },
        { speaker: "Arga", text: "Iya.", startMs: 1200, voiceMs: 1500 },
      ],
    },
  ]);
  assert.equal(BrekayReal.inspection("real-laptop", dialogue, 0, 2.6).focus, 2);
});
