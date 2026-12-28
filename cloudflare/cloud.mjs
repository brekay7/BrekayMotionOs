import { withPage } from "./browser.mjs";
import { program, track, looks, BrekayDelivery } from "./program.mjs";
import { files } from "./ui.mjs";

const shots =
  "eye island village volcano canyon sprout desk drop walk storm sunset rainbow optics scatter ice rain moon space undersea sea growth forest mountain sound cell market circuit road flight night city coffee sky".split(
    " ",
  );
const styles = Object.keys(looks);
const chunk = 192 * 1024;
const busy = (j) => !["done", "failed"].includes(j.status);
const reply = (data, status = 200) =>
  Response.json(data, { status, headers: { "cache-control": "no-store" } });
const fail = (error, status) => reply({ error }, status);
const table = (sql) =>
  sql.exec("CREATE TABLE IF NOT EXISTS clips (id TEXT, part INTEGER, data BLOB, PRIMARY KEY(id,part))");

const validTone = (tone) =>
  typeof tone === "string" && (tone === "auto" || Object.hasOwn(BrekayDelivery.cues, tone));
export function parseClip(value) {
  const topic = typeof value?.topic === "string" && value.topic.trim().replace(/\s+/g, " ");
  if (
    !topic ||
    topic.length > 160 ||
    !styles.includes(value.style) ||
    ![15, 30, 60, 90, 120].includes(value.seconds)
  )
    return null;
  const result = { topic, style: value.style, seconds: value.seconds };
  if (value.voice !== undefined) {
    if (
      typeof value.voice !== "string" ||
      !(value.voice === "off" || value.voice === "cast" || Object.hasOwn(BrekayDelivery.voices, value.voice))
    )
      return null;
    result.voice = value.voice;
  }
  if (value.tone !== undefined) {
    if (!validTone(value.tone)) return null;
    result.tone = value.tone;
  }
  if (value.casting !== undefined) {
    if (!["auto", "none", "solo"].includes(value.casting)) return null;
    result.casting = value.casting;
  }
  if (value.lead !== undefined) {
    if (!Number.isInteger(value.lead) || value.lead < 0 || value.lead > 4) return null;
    result.lead = value.lead;
  }
  const dialogue = result.voice === "cast";
  if (dialogue) {
    if (result.casting && result.casting !== "auto") return null;
    if (value.voiceMap !== undefined && !BrekayDelivery.validMap(value.voiceMap)) return null;
    if (value.tight !== undefined && typeof value.tight !== "boolean") return null;
    result.tight = value.tight !== false;
    result.voiceMap = value.voiceMap ?? BrekayDelivery.defaults;
  }
  if (value.script !== undefined) {
    if (
      !Array.isArray(value.script) ||
      value.script.length !== value.seconds / 5 ||
      value.script.some((s) => typeof s !== "string" || !s.trim() || s.length > 95)
    )
      return null;
    result.scenes = value.script.map((line) => sceneFor(line));
    if (dialogue) {
      for (const [i, scene] of result.scenes.entries()) {
        const turns = BrekayDelivery.parseLine(scene.text, i, result.lead);
        if (!turns) return null;
        scene.turns = turns;
      }
    }
    if (value.directions !== undefined) {
      if (!Array.isArray(value.directions) || value.directions.length !== result.scenes.length) return null;
      for (const [i, dir] of value.directions.entries()) {
        if (
          !dir ||
          !(dir.shot === "" || shots.includes(dir.shot)) ||
          !Number.isInteger(dir.people) ||
          dir.people < -1 ||
          dir.people > 5
        )
          return null;
        if (dialogue) {
          if (dir.people >= 0 && dir.people < 2) return null;
          if (dir.replyTone !== undefined) {
            if (!validTone(dir.replyTone)) return null;
            if (dir.replyTone !== "auto") result.scenes[i].replyTone = dir.replyTone;
          }
          if (dir.suggestions !== undefined) {
            if (!Array.isArray(dir.suggestions) || dir.suggestions.length > 2) return null;
            for (const [j, tone] of dir.suggestions.entries()) {
              if (tone == null) continue;
              if (!validTone(tone) || tone === "auto" || !result.scenes[i].turns[j]) return null;
              result.scenes[i].turns[j].suggested = tone;
            }
          }
        }
        if (dir.suggested !== undefined) {
          if (typeof dir.suggested !== "string" || !Object.hasOwn(BrekayDelivery.cues, dir.suggested))
            return null;
          result.scenes[i].suggested = dir.suggested;
        }
        if (dir.tone !== undefined) {
          if (!validTone(dir.tone)) return null;
          if (dir.tone !== "auto") result.scenes[i].tone = dir.tone;
        }
        if (dir.shot) result.scenes[i].override = dir.shot;
        if (dir.people >= 0) result.scenes[i].castCount = dir.people;
      }
    }
  }
  if (dialogue && result.scenes) BrekayDelivery.direct(result.scenes, result);
  return result;
}

function sceneFor(line, shot) {
  const text = line.trim().replace(/\s+/g, " ");
  return shots.includes(shot) ? { text, shot } : { text };
}

function dialoguePrompt(job, count) {
  const lead = BrekayDelivery.actors[job.lead ?? 0];
  const other = lead === "Nara" ? "Arga" : "Nara";
  return `Tulis satu percakapan pendek untuk animasi bahasa Indonesia. Dua teman sedang mengalami kejadian di topik pengguna. Mulai saat sesuatu terjadi, tanpa salam atau perkenalan. Tiap balasan harus menanggapi hal spesifik yang baru diucapkan. Ikuti arahan bagian cerita dan selesaikan masalah di akhir cerita.
Tepat ${count} baris. Dua pembicara berbeda per baris. Tokoh utama ${lead}. Libatkan tokoh lain yang diminta. Pilihan nama hanya ${BrekayDelivery.actors.join(", ")}.
Gunakan aku dan kamu secara konsisten. Seperti obrolan sehari-hari, santai dan ringkas. Sesekali pakai kata seperti kok, nih, udah, nggak, atau yuk saat cocok. Hindari sapaan berulang, menyebut nama tiap kali bicara, gaya pembawa acara, atau berganti ke saya dan Anda. Variasikan ritme, selipkan reaksi singkat di antara kalimat yang lebih panjang. Hindari pola tanya jawab seperti kuis. Kalau topiknya edukasi, jelaskan penyebab yang benar dengan kata sehari-hari.
Sekitar 8–10 kata pendek per baris, maksimal 55 karakter isi kedua ucapan. Beri tanda baca sesuai intonasi. Tulis bilangan dengan huruf.
Format wajib latar|nama|emosi|ucapan|nama|emosi|balasan. Tanpa nomor, judul, narasi, keterangan aksi atau markdown.
Pilih latar sesuai perubahan situasi dari ${shots.join(", ")}.
Pilih emosi tiap tokoh dari ${Object.keys(BrekayDelivery.cues).join(", ")}.
Contoh ritme dan format untuk topik lain
road|${lead}|serious|Aduh, kunciku hilang!|${other}|calm|Coba cek saku kirimu.
road|${lead}|amazed|Lho, kok kamu tahu?|${other}|happy|Tadi bunyinya kedengaran!`;
}
// A simpler second pass uses exactly the same syntax as the script editor.
// Backgrounds and emotional cues can still be inferred from the spoken words.
function scriptPrompt(job, count) {
  const lead = BrekayDelivery.actors[job.lead ?? 0];
  const others = BrekayDelivery.actors.filter((name) => name !== lead);
  const friend =
    others.find((name) => new RegExp("\\b" + name + "\\b", "i").test(job.topic)) ??
    (lead === "Nara" ? "Arga" : "Nara");
  return `Tulis percakapan pendek dalam bahasa Indonesia tentang topik pengguna. Dua teman mengobrol pakai aku dan kamu. Langsung mulai dari kejadian, tanpa basa-basi. Tiap balasan menanggapi kalimat sebelumnya. Hindari bahasa formal dan menyebut nama berulang kali. Tokoh utama ${lead}. Pilihan tokoh lain hanya ${others.join(", ")}. Libatkan tokoh yang diminta.
Tulis persis ${count} baris tanpa judul, nomor, narasi, keterangan, atau tanda kutip. Tiap baris berisi dua ucapan pendek dengan pemisah |. Variasikan ucapan pendek dan panjang, sekitar sembilan kata per baris. Akhiri cerita dengan jelas di bagian terakhir.
Format satu baris
${lead}: Kamu dengar itu? | ${friend}: Iya, suara ombak!`;
}
function scriptDialogue(answer, job, count) {
  const rows = answer
    .split("\n")
    .map((row) =>
      row
        .replace(/[*#`]/g, "")
        .trim()
        .replace(/^\d+[.)]\s*/, ""),
    )
    .filter(Boolean);
  const lines = rows.some((row) => row.includes("|"))
    ? rows.filter((row) => row.includes("|"))
    : rows.filter((row) => row.includes(":"));
  const pairs =
    lines.length === count * 2
      ? Array.from({ length: count }, (_, i) => lines.slice(i * 2, i * 2 + 2).join(" | "))
      : lines;
  if (pairs.length !== count) return null;
  const scenes = [];
  for (const [i, line] of pairs.entries()) {
    const turns = BrekayDelivery.parseLine(line, i, job.lead);
    if (turns?.length !== 2 || turns.some((t) => /[<>:]/.test(t.text) || t.text.length > 40)) return null;
    scenes.push({ turns, text: turns.map((t) => t.text).join(" ") });
  }
  return directDialogue(scenes, job, count);
}
// Keep the conversational register consistent in generated scripts only.
// Manual dialogue and topics asking for a formal register retain their wording.
function conversational(text) {
  const casual = {
    saya: "aku",
    anda: "kamu",
    bagaimana: "gimana",
    mengapa: "kenapa",
    sudah: "udah",
    sepertinya: "kayaknya",
    tersesat: "nyasar",
  };
  return text.replace(/\b(saya|anda|bagaimana|mengapa|sudah|sepertinya|tersesat)\b/gi, (word) => {
    const replacement = casual[word.toLowerCase()];
    return word[0] === word[0].toUpperCase()
      ? replacement[0].toUpperCase() + replacement.slice(1)
      : replacement;
  });
}
function directDialogue(scenes, job, count) {
  if (scenes.length !== count || scenes.some((s) => s.text.length > 66 || s.text.split(/\s+/).length > 12))
    return null;
  if (!scenes.some((s) => s.turns.some((t) => t.speaker === BrekayDelivery.actors[job.lead ?? 0])))
    return null;
  if (!/\b(formal|resmi|baku|sopan|anda|saya|wawancara|pidato)\b/i.test(job.topic)) {
    for (const scene of scenes) for (const turn of scene.turns) turn.text = conversational(turn.text);
  }
  return BrekayDelivery.direct(scenes, job);
}
function aiDialogue(rows, job, count) {
  const scenes = [];
  for (const row of rows) {
    const parts = row
      .replace(/[*#`]/g, "")
      .trim()
      .replace(/^\||\|$/g, "")
      .split("|")
      .map((v) => v.trim());
    // Some models wrap their answer in a Markdown table or omit the background.
    if (/^(latar|shot|background)$/i.test(parts[0]) || parts.every((v) => /^:?-+:?$/.test(v))) continue;
    const shot =
      parts.length === 7
        ? parts
            .shift()
            .replace(/^\d+[.)]\s*/, "")
            .toLowerCase()
        : "";
    if (parts.length !== 6) return null;
    const turns = [];
    for (let j = 0; j < 6; j += 3) {
      const speaker = BrekayDelivery.nameOf(parts[j]);
      const suggested = parts[j + 1].toLowerCase();
      const text = parts[j + 2].replace(/^["“]|["”]$/g, "").trim();
      if (
        !speaker ||
        turns[0]?.speaker === speaker ||
        !/\p{L}/u.test(text) ||
        text.length > 40 ||
        /[:<>]/.test(text)
      )
        return null;
      const turn = { speaker, text };
      if (Object.hasOwn(BrekayDelivery.cues, suggested)) turn.suggested = suggested;
      turns.push(turn);
    }
    const scene = sceneFor(turns.map((t) => t.text).join(" "), shot);
    scenes.push({ ...scene, turns });
  }
  return directDialogue(scenes, job, count);
}
export async function writeScenes(ai, job) {
  // Short sections keep model responses within bounds and let later scenes
  // reference the same people and events without reintroducing the story.
  const count = job.seconds / 5;
  if (count <= 6) return writeSection(ai, job, count, "");
  const scenes = [];
  const sections = count / 6;
  for (let part = 0; part < sections; part++) {
    const previous = scenes.slice(-4).map(BrekayDelivery.scriptLine).join("\n");
    const aim =
      part === 0
        ? "Buka dengan kejadian yang menarik."
        : part === sections - 1
          ? "Selesaikan ceritanya di akhir bagian ini."
          : "Tambahkan kejadian baru yang mengubah situasi.";
    const context =
      "\nIni bagian " +
      (part + 1) +
      " dari " +
      sections +
      " dalam satu cerita. " +
      aim +
      (part < sections - 1 ? " Tunda penyelesaian akhir sampai bagian terakhir." : "") +
      (previous
        ? " Lanjutkan langsung dari percakapan atau kejadian ini tanpa mengulang atau memperkenalkan tokoh kembali.\n" +
          previous
        : "");
    const next = await writeSection(ai, job, 6, context);
    scenes.push(...next);
  }
  return job.voice === "cast" ? BrekayDelivery.direct(scenes, job) : scenes;
}
async function writeSection(ai, job, count, context) {
  const prompt =
    job.voice === "cast"
      ? dialoguePrompt(job, count)
      : `Kamu sutradara video pendek berbahasa Indonesia. Topik pengguna adalah bahan pembahasan. Tuliskan persis ${count} baris. Format setiap baris adalah latar|jumlah pemeran|emosi|kalimat. Pilih emosi tiap baris sesuai alur cerita dari ${Object.keys(BrekayDelivery.cues).join(", ")}. Gunakan kalimat lisan bahasa Indonesia yang alami dan mudah diucapkan, 8 sampai 11 kata per kalimat, sekitar 45 sampai 64 karakter. Tulis bilangan dengan huruf dan gunakan tanda baca untuk intonasi. Pilih 0 hingga 5 pemeran sesuai aksi, gunakan 0 untuk detail benda, pertahankan tokoh yang sama selama dialog. Jika topik berupa kisah, ceritakan peristiwa dan perubahan tokoh. Kode yang tersedia: ${shots.join(", ")}. Pilih latar yang mengikuti aksi dan suasana cerita. Susun lokasi pembuka, detail proses, kemudian hasilnya. Tampilkan perubahan visual pada tiap adegan. Gunakan kode berbeda jika subjek berubah. Dua kode khusus: optics untuk pembiasan dan scatter untuk hamburan cahaya. Jangan gunakan nomor, judul, markup atau emoji. Untuk topik edukasi, buka dengan pertanyaan spesifik lalu jawab dengan mekanisme yang benar. Hindari pengulangan. Contoh format satu baris:
undersea|0|calm|Ikan kecil berlindung di balik terumbu karang.`;
  for (let attempt = 0; attempt < 2; attempt++) {
    const dialogue = job.voice === "cast";
    const fast = dialogue || !!context || attempt === 1;
    let output;
    try {
      output = await ai.run(fast ? "@cf/meta/llama-3.3-70b-instruct-fp8-fast" : "@cf/openai/gpt-oss-120b", {
        messages: [
          { role: "system", content: dialogue && attempt ? scriptPrompt(job, count) : prompt },
          { role: "user", content: job.topic + context + "\nJumlah baris yang wajib ditulis: " + count },
        ],
        temperature: 0.4,
        max_tokens: fast ? 450 : 1800,
      });
    } catch (e) {
      if ((!dialogue && !context) || attempt || /limit|429|exceeded|quota/i.test(e.message)) throw e;
      continue;
    }
    const answer = output?.choices?.[0]?.message?.content ?? output?.response;
    if (typeof answer !== "string") continue;
    const rows = answer.split("\n").filter((row) => row.includes("|"));
    if (dialogue) {
      const result = aiDialogue(rows, job, count) || scriptDialogue(answer, job, count);
      if (result) return result;
      continue;
    }
    const scenes = rows.map((row) => {
      const [shot, count, ...rest] = row.split("|");
      const cue = rest.length >= 2 ? rest.shift().trim().toLowerCase() : "";
      const line = rest.length ? rest.join(" ") : count;
      const scene = sceneFor(line.replace(/[*#`]/g, ""), shot.trim());
      if (Object.hasOwn(BrekayDelivery.cues, cue)) scene.suggested = cue;
      if (rest.length && /^[0-5]$/.test(count.trim())) scene.people = Number(count);
      return scene;
    });
    if (scenes.length === count && scenes.every((s) => s.text.length <= 95 && s.text.split(" ").length >= 3))
      return scenes;
  }
  throw new Error("story");
}

export function byteRange(range, size) {
  if (!range) return [0, size - 1];
  const found = /^bytes=(\d*)-(\d*)$/.exec(range);
  if (!found || (!found[1] && !found[2])) return null;
  const first = found[1] ? Number(found[1]) : Math.max(0, size - Number(found[2]));
  const last = found[2] && found[1] ? Math.min(size - 1, Number(found[2])) : size - 1;
  return first <= last ? [first, last] : null;
}

function media(sql, job, request) {
  const range = request.headers.get("range");
  const span = byteRange(range, job.size);
  if (!span) return new Response(null, { status: 416, headers: { "content-range": "bytes */" + job.size } });
  const [start, end] = span;
  const headers = {
    "content-type": "video/mp4",
    "accept-ranges": "bytes",
    "cache-control": "private, no-store",
    "content-length": String(end - start + 1),
    "x-content-type-options": "nosniff",
  };
  if (range) headers["content-range"] = "bytes " + start + "-" + end + "/" + job.size;
  let body = null;
  if (request.method === "GET") {
    // Keep playback and seeking bounded even if several two-minute results are open.
    let part = Math.floor(start / chunk);
    const bytes = new ReadableStream({
      pull(controller) {
        const row = sql.exec("SELECT data FROM clips WHERE id=? AND part=?", job.id, part).next().value;
        if (!row) throw Error("missing part");
        const from = part * chunk;
        controller.enqueue(new Uint8Array(row.data).subarray(Math.max(0, start - from), end - from + 1));
        if (++part * chunk > end) controller.close();
      },
    });
    if (typeof FixedLengthStream !== "undefined") {
      const stream = new FixedLengthStream(end - start + 1);
      bytes.pipeTo(stream.writable).catch(() => {
        /* Viewer cancelled or seeked. */
      });
      body = stream.readable;
    } else body = bytes;
  }
  return new Response(body, { status: range ? 206 : 200, headers });
}

// This named Studio instance is separate from the live local-renderer relay.
export async function cloudRequest(ctx, request) {
  const { storage } = ctx;
  const { sql } = storage;
  const path = new URL(request.url).pathname;
  if (path === "/api/cloud" && request.method === "GET")
    return reply({ jobs: (await storage.get("jobs")) || [] });
  if (path === "/api/cloud" && request.method === "POST") {
    const data = parseClip(await request.json().catch(() => null));
    if (!data) return fail("Periksa topik, gaya, dan durasi.", 400);
    const job = { voice: "F2", ...data, id: crypto.randomUUID(), created: Date.now(), status: "queued" };
    table(sql);
    return storage.transaction(async (tx) => {
      const jobs = (await tx.get("jobs")) || [];
      if (jobs.some(busy)) return fail("Tunggu render yang sedang berjalan.", 409);
      if (jobs.length >= 5) return fail("Hapus satu hasil untuk membuat ruang.", 409);
      await tx.put("jobs", [job, ...jobs]);
      await tx.setAlarm(Date.now() + 100);
      return reply(job, 202);
    });
  }
  const match = /^\/api\/cloud\/([a-f0-9-]{36})(\/delete|\.mp4)$/.exec(path);
  if (!match) return fail("Tidak tersedia.", 404);
  return ctx.blockConcurrencyWhile(async () => {
    const jobs = (await storage.get("jobs")) || [];
    const job = jobs.find((j) => j.id === match[1]);
    if (!job) return fail("Video tidak ditemukan.", 404);
    if (request.method === "POST" && match[2] === "/delete") {
      if (jobs.some(busy)) return fail("Tunggu hingga render selesai.", 409);
      sql.exec("DELETE FROM clips WHERE id=?", job.id);
      await storage.put(
        "jobs",
        jobs.filter((j) => j.id !== job.id),
      );
      return reply({ deleted: true });
    }
    if (match[2] === ".mp4" && job.status === "done" && ["GET", "HEAD"].includes(request.method))
      return media(sql, job, request);
    return fail("Tidak tersedia.", 404);
  });
}

// Alarms continue after the owner's tab closes. Never spend quota on automatic retries.
export async function runCloud(ctx, env) {
  const { storage } = ctx,
    { sql } = storage;
  const jobs = (await storage.get("jobs")) || [];
  const job = jobs.find(busy);
  if (!job) return;
  const save = async (status) => {
    job.status = status;
    await storage.put("jobs", jobs);
  };
  try {
    if (job.status !== "queued") throw new Error("restart");
    if (!job.scenes) await save("story");
    const scenes = job.scenes || (await writeScenes(env.AI, job));
    job.scenes = scenes;
    const narrate = Boolean(job.voice && job.voice !== "off");
    const dialogue = job.voice === "cast";
    if (narrate && !dialogue)
      for (const scene of scenes) scene.emotion = BrekayDelivery.emotion(scene, job.tone);
    await save(narrate ? "loadingVoice" : "render");
    job.size = await withPage(
      env.BROWSER,
      async (evaluate) => {
        await evaluate(
          "(async()=>{\n" +
            program +
            "\nglobalThis.clip=makeClip;globalThis.speech=BrekaySpeech;return true;})()",
        );
        if (narrate) {
          const ready = await evaluate(
            "speech.prepare(" +
              JSON.stringify(
                dialogue
                  ? [...new Set(scenes.flatMap((scene) => scene.turns.map((t) => t.voice)))]
                  : job.voice,
              ) +
              ").then(()=>true).catch(e=>String(e.message).slice(0,96))",
            75000,
          );
          if (ready !== true) {
            if (/^asset-|^integrity-|fetch|aborted|timeout/i.test(ready)) throw Error("download");
            throw Error("voice");
          }
          for (const [i, scene] of scenes.entries()) {
            job.voiceScene = i + 1;
            await save("voice");
            const turns = scene.turns || [{ text: scene.text, emotion: scene.emotion, voice: job.voice }];
            const args = turns.map((t) => ({
              text: BrekayDelivery.speakable(t.text),
              emotion: t.emotion,
              voice: t.voice,
              speaker: t.speaker,
            }));
            const timing = await evaluate(
              "speech.dialogue(" +
                JSON.stringify(args) +
                ").catch(e=>e.message==='length'?'length':'invalid')",
            );
            if (timing === "length") throw Error("length");
            if (!Array.isArray(timing) || timing.length !== turns.length) throw Error("voice");
            const lengths = timing.map((row) => row.voiceMs);
            if (dialogue) BrekayDelivery.setTiming(scene, lengths, job.tight, i === scenes.length - 1);
            else BrekayDelivery.times(lengths);
            scene.voiceMs = lengths.reduce((a, b) => a + b, 0);
          }
          if (dialogue) job.frames = BrekayDelivery.duration(scenes);
          delete job.voiceScene;
          await save("render");
        }
        const args = [
          {
            scenes,
            style: job.style,
            topic: job.topic,
            casting: job.casting,
            lead: job.lead,
            voice: job.voice,
          },
          files["/assets/jakarta.woff2"][1],
          track,
        ].map((x) => JSON.stringify(x));
        // Encode in chunks so a long export keeps making CDP progress.
        let size = await evaluate("clip(" + args.join(",") + ",true)", 60000);
        const frames = BrekayDelivery.duration(scenes);
        let frame = 0;
        while (Number.isSafeInteger(size) && size < 0) {
          if (-size <= frame || -size >= frames) throw Error("render");
          frame = -size;
          job.renderPercent = Math.floor((frame * 100) / frames);
          await save("render");
          size = await evaluate("renderPart()", 60000);
        }
        delete job.renderPercent;
        if (!Number.isSafeInteger(size) || size < 1024 || size > 40 * 1024 * 1024) throw new Error("size");
        await save("export");
        for (let i = 0; i * chunk < size; i++) {
          const length = Math.min(chunk, size - i * chunk);
          const part = Uint8Array.fromBase64(await evaluate("take(" + i * chunk + "," + length + ")"));
          if (part.length !== length) throw new Error("size");
          sql.exec("INSERT INTO clips VALUES(?,?,?)", job.id, i, part.buffer);
        }
        return size;
      },
      narrate,
    );
    await save("done");
  } catch (e) {
    sql.exec("DELETE FROM clips WHERE id=?", job.id);
    const errors = {
      story: "Naskah AI belum sesuai. Coba ringkas topik atau isi naskah sendiri lewat Edit.",
      download: "Aset suara belum bisa dimuat. Coba lagi nanti atau pilih Tanpa narasi.",
      length: "Ucapan adegan " + job.voiceScene + " terlalu panjang. Ringkas kalimat tersebut lewat Edit.",
      voice: "Suara belum berhasil dibuat. Coba narator lain atau ubah naskah lewat Edit.",
    };
    job.error =
      errors[e.message] ||
      (e.message === "limit" || /429|exceeded|quota/i.test(e.message)
        ? "Batas gratis Cloudflare tercapai. Coba lagi nanti."
        : "Render terhenti pada tahap " +
          ({ loadingVoice: "persiapan suara", voice: "narasi", story: "naskah" }[job.status] || job.status) +
          ". Coba lagi nanti.");
    await save("failed");
  }
}
