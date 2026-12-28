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
test("all looks produce moving frames without a watermark or scene counter", () => {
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
