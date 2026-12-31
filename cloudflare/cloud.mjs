import { research, material, makeArt } from "./research.mjs";
import { withPage } from "./browser.mjs";
import { program, track, looks, BrekayDelivery, BrekayReal } from "./program.mjs";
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
  if (value.production !== undefined) {
    if (!["research", "story", "library"].includes(value.production)) return null;
    result.production = value.production;
  }
  if (value.weather !== undefined) {
    if (!["real-street", "real-medan"].includes(value.style) || !BrekayReal.weather.includes(value.weather))
      return null;
    result.weather = value.weather;
  }
  if (value.camera !== undefined) {
    if (looks[value.style][2] !== "toon" || !["orbit", "follow", "classic"].includes(value.camera))
      return null;
    result.camera = value.camera;
  }
  if (value.voice !== undefined) {
    if (
      typeof value.voice !== "string" ||
      !(value.voice === "off" || value.voice === "cast" || Object.hasOwn(BrekayDelivery.voices, value.voice))
    )
      return null;
    result.voice = value.voice;
  }
  if (value.register !== undefined) {
    if (!["casual", "formal"].includes(value.register)) return null;
    result.register = value.register;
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
    if (value.fill !== undefined && typeof value.fill !== "boolean") return null;
    result.fill = value.fill ?? value.tight === undefined;
    result.tight = result.fill || value.tight !== false;
    result.voiceMap =
      value.voiceMap ?? (value.register === "casual" ? BrekayDelivery.casualVoices : BrekayDelivery.defaults);
  }
  if (value.script !== undefined) {
    if (
      !Array.isArray(value.script) ||
      (result.fill
        ? !value.script.length || value.script.length > BrekayDelivery.lineLimit(value.seconds)
        : value.script.length !== value.seconds / 5) ||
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
        for (const [key, options] of [
          ["motion", BrekayDelivery.motions],
          ["prop", BrekayDelivery.props],
        ]) {
          if (dir[key] === undefined) continue;
          if (
            looks[value.style][2] !== "toon" ||
            typeof dir[key] !== "string" ||
            !Object.hasOwn(options, dir[key])
          )
            return null;
          result.scenes[i][key] = dir[key];
        }
        if (dir.performer !== undefined) {
          if (looks[value.style][2] !== "toon" || !BrekayDelivery.actors.includes(dir.performer)) return null;
          result.scenes[i].performer = dir.performer;
        }
        if (dir.set !== undefined) {
          if (
            looks[value.style][2] !== "toon" ||
            typeof dir.set !== "string" ||
            !Object.hasOwn(BrekayDelivery.sets, dir.set) ||
            BrekayDelivery.sets[dir.set][0] !== dir.shot
          )
            return null;
          result.scenes[i].set = dir.set;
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

function relaxed(job) {
  return job.register !== "formal" && !/\b(formal|resmi|baku|sopan|wawancara|pidato)\b/i.test(job.topic);
}

function speakingStyle(job) {
  const direction =
    looks[job.style]?.[2] === "toon"
      ? "Buat adegan kartun pendek yang penuh tindakan. Masukkan gerak lewat ucapan alami, seperti “Yuk, jalan ke warung”, “Aku ambil rotinya”, “Nih, buat kamu”. Hindari menceritakan gerak seperti instruksi panggung. Pilih benda sesuai topik, misalnya bola, gelas, roti, kunci, buku, payung atau paket. Ingat siapa yang memegang benda itu. Pertahankan lokasi antarbalasan, pindah saat tokoh benar-benar berpindah. Untuk cerita lucu, tutup dengan kejutan singkat yang menjawab pembuka. "
      : "";
  return (
    direction +
    register(job) +
    (BrekayReal.parts[job.style]
      ? " Video bedah " +
        (job.style === "real-pc" ? "PC" : "laptop") +
        ". Jelaskan fungsi komponen sesuai topik. Jika relevan ikuti urutan " +
        BrekayReal.parts[job.style].join(", ") +
        ". Hindari menyebut susunan sebagai urutan bongkar fisik. "
      : "") +
    (job.weather ? " Jaga suasana " + job.weather + " selama adegan. " : "") +
    (job.production && job.production !== "library"
      ? " Bangun cerita dari pemicu, tindakan, hambatan atau temuan, lalu akibat nyata. Satu perubahan yang bisa digambar tiap adegan. Jangan mengulang masalah atau menyisipkan ajakan di akhir."
      : "")
  );
}

function register(job) {
  if (!relaxed(job))
    return "Gunakan bahasa Indonesia baku, sopan dan lugas. Pertahankan sapaan formal secara konsisten.";
  if (job.voice !== "cast")
    return "Berceritalah seperti sedang ngobrol dengan satu teman. Pakai kalimat lisan yang ringan dan bervariasi. Tunjukkan contoh konkret. Hindari gaya pidato dan jargon.";
  return "Mereka teman dekat. Pakai aku dan kamu. Tulis seperti obrolan lisan. Misalnya: 'Eh, kok sepi?' lalu 'Lah, kamu yang minta tenang.' Sesekali gunakan potongan kalimat, celetukan, atau sambung kalimat teman. Gunakan kata sehari-hari seperti udah, nggak, kok, atau nih secukupnya. Hindari sapaan nama, gaya wawancara, pola tanya jawab terus-menerus dan seruan di tiap baris. Setiap jawaban menyambung detail sebelumnya. Variasikan panjang kalimat.";
}

function dialoguePrompt(job, count) {
  const lead = BrekayDelivery.actors[job.lead ?? 0];
  const other = lead === "Nara" ? "Arga" : "Nara";
  return `Tulis dialog animasi bahasa Indonesia. Dua teman sedang mengalami kejadian di topik pengguna. Mulai saat sesuatu terjadi, tanpa salam atau perkenalan. Tiap balasan harus menanggapi hal spesifik yang baru diucapkan. ${job.fill ? "Tulis hanya potongan yang diminta. Sebut benda dan tindakan spesifik alih-alih kata samar seperti sesuatu atau itu. Setiap baris mengungkap informasi baru. Jangan menyelesaikan cerita sebelum bagian penutup. Hindari reaksi kosong seperti 'Wah, aku senang' atau 'Aku juga'." : "Selesaikan masalah di akhir cerita."}
Tepat ${count} baris. Dua pembicara berbeda per baris. Jaga agar percakapan punya arah, bukan pengulangan reaksi. Tokoh utama ${lead}. Libatkan tokoh lain yang diminta. Pilihan nama hanya ${BrekayDelivery.actors.join(", ")}.
${speakingStyle(job)} Kalau topiknya edukasi, jelaskan penyebab yang benar dengan kata sehari-hari.
Sekitar ${job.fill ? "9–11" : "8–10"} kata pendek per baris, maksimal 55 karakter isi kedua ucapan. Beri tanda baca sesuai intonasi. Tulis bilangan dengan huruf.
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
  return `Tulis percakapan pendek dalam bahasa Indonesia tentang topik pengguna. ${speakingStyle(job)} Langsung mulai dari kejadian, tanpa basa-basi. Tiap balasan menanggapi kalimat sebelumnya. Jangan menyebut nama berulang kali. Tokoh utama ${lead}. Pilihan tokoh lain hanya ${others.join(", ")}. Libatkan tokoh yang diminta.
Tulis persis ${count} baris tanpa judul, nomor, narasi, keterangan, atau tanda kutip. Tiap baris berisi dua ucapan pendek dengan pemisah |. Variasikan ucapan pendek dan panjang, sekitar sembilan kata per baris. ${job.fill ? "Ikuti tahap yang diminta. Jangan mendahului penyelesaian." : "Akhiri cerita dengan jelas di bagian terakhir."}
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
const casual = {
  saya: "aku",
  anda: "kamu",
  bagaimana: "gimana",
  mengapa: "kenapa",
  sudah: "udah",
  sepertinya: "kayaknya",
  tersesat: "nyasar",
  tidak: "nggak",
  seperti: "kayak",
  sebentar: "bentar",
  mari: "yuk",
  memang: "emang",
  begitu: "gitu",
  begini: "gini",
  saja: "aja",
  tetapi: "tapi",
  ingin: "pengen",
  melihat: "lihat",
  mendengar: "denger",
};
const colloquialWords = new RegExp("\\b(" + Object.keys(casual).join("|") + ")\\b", "gi");
function conversational(text) {
  return text
    .replace(/^apakah\s+(?=\p{L})/iu, "")
    .replace(colloquialWords, (word) => casual[word.toLowerCase()])
    .replace(
      /\b(bola|buku|kunci|tas|teman|uang|payung|dompet|sepatu|sepeda|rumah|tangan|ponsel|mata|kaki)\s+(ku|mu|nya)\b/gi,
      "$1$2",
    )
    .replace(/,\s+(aja|dong|deh)(?=[.!?]|$)/gi, " $1")
    .replace(/^\p{L}/u, (letter) => letter.toUpperCase());
}
function directDialogue(scenes, job, count) {
  if (scenes.length !== count || scenes.some((s) => s.text.length > 66 || s.text.split(/\s+/).length > 12))
    return null;
  if (
    !job.fill &&
    !scenes.some((s) => s.turns.some((t) => t.speaker === BrekayDelivery.actors[job.lead ?? 0]))
  )
    return null;
  if (relaxed(job)) {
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
// Build a story from the measured speech, not a fixed number of five-second slots.
// References to the PCM stay in the Browser Run page even when the order changes.
export async function fillStory(job, scenes, manual, write, speak) {
  const fps = BrekayDelivery.fps,
    target = job.seconds * fps;
  const limit = BrekayDelivery.lineLimit(job.seconds);
  const protectedScenes = new Set(manual ? scenes : []);
  const recorded = new Map();
  const measures = () => BrekayDelivery.bounds(scenes);
  async function record(batch) {
    for (const scene of batch) {
      const lengths = await speak(scene, recorded.size);
      if (
        lengths.length !== scene.turns.length ||
        !lengths.every((n) => Number.isInteger(n) && n >= 120 && n <= 4600)
      )
        throw Error("voice");
      recorded.set(scene, recorded.size);
      scene.turns.forEach((turn, j) => (turn.voiceMs = lengths[j]));
      scene.voiceMs = lengths.reduce((a, b) => a + b, 0);
    }
  }
  await record(scenes);
  let closed = manual;
  const script = BrekayDelivery.scriptLine;
  const initial = scenes.map(script);
  const maxBridges = 6 + (manual ? Math.ceil((limit - initial.length) / 6) : 0);
  let bridges = 0;
  for (let pass = 0; pass < Math.ceil(limit / 4) + 10; pass++) {
    const range = measures();
    if (closed && BrekayDelivery.fitTimeline(scenes, job.seconds)) {
      return scenes.map((scene) => recorded.get(scene));
    }
    if (range.low > target) {
      // Only optional AI exchanges may be left out. Keep the opening, the
      // resolution and every line supplied by the editor in their original order.
      let best = -1,
        score = Infinity;
      for (let i = 0; i < scenes.length - 1; i++) {
        if (protectedScenes.has(scenes[i]) || (!manual && i === 0)) continue;
        const row = range.rows[i];
        const delta = target - (range.ideal - row.ideal);
        const fits = range.low - row.low <= target && target <= range.high - row.high;
        const cost = (fits ? 0 : target) + Math.abs(delta) + (i === scenes.length - 2 ? 8 : 0);
        if (cost < score) {
          best = i;
          score = cost;
        }
      }
      if (best < 0) throw Error("overfull");
      scenes.splice(best, 1);
      continue;
    }
    if (scenes.length >= limit || recorded.size >= limit + 4) throw Error("fit");
    const left = (target - range.ideal) / fps;
    const mean = Math.max(2.1, range.ideal / fps / scenes.length);
    const needed = Math.max(1, Math.round(left / mean));
    const ending = !closed && needed <= 6;
    const count = Math.min(
      limit - scenes.length,
      closed || ending ? Math.min(6, needed) : Math.min(6, needed - 3),
    );
    // In a supplied script, develop the middle before its resolution.
    // In a newly written story, add a short bridge only if the ending ran short.
    if (closed && ++bridges > maxBridges) throw Error("fit");
    const index = closed
      ? Math.max(0, scenes.length - Math.max(1, Math.min(3, Math.floor(initial.length / 5))))
      : scenes.length;
    const before = scenes.slice(Math.max(0, index - 4), index).map(script);
    const after = scenes.slice(index, index + 3).map(script);
    const role = closed
      ? "Tulis bagian penghubung yang masuk akal sebelum penutup yang sudah ada. Tambahkan kejadian, petunjuk atau contoh konkret. Jangan menulis ulang penutup."
      : ending
        ? "Tulis penyelesaian yang menjawab konflik awal. Akhiri dengan reaksi yang terasa tuntas."
        : "Lanjutkan aksi dengan perkembangan baru yang relevan. Sisakan penyelesaian untuk bagian berikutnya.";
    const single = closed && count === 1 && left < 2.2;
    const context = [
      role,
      "Alur sudah berjalan sekitar " +
        Math.round(range.ideal / fps) +
        " dari " +
        job.seconds +
        " detik. Gunakan waktu ini untuk mengatur cerita. Jangan menyebut durasinya.",
      "Awal cerita: " + initial.slice(0, 2).join(" / "),
      "Sambung langsung dari: " + before.join(" / "),
      after.length ? "Setelah bagian ini akan muncul: " + after.join(" / ") : "",
      "Pertahankan tokoh, lokasi dan fakta. Jangan memperkenalkan tokoh baru jika tidak diminta. Hindari mengulang ucapan, sapaan atau perkenalan.",
      single
        ? "Cukup satu ucapan singkat dari salah satu tokoh."
        : count === 1 && left < 2.5
          ? "Cukup satu reaksi dan jawaban sangat pendek, sekitar empat kata total."
          : "Buat tiap balasan memajukan cerita.",
    ]
      .filter(Boolean)
      .join("\n");
    const batch = await write(count, "\n" + context, scenes, {
      ending,
      progress: range.ideal / target,
      single,
      bridge: closed,
    });
    if (!batch.length || batch.length > count) throw Error("story");
    scenes.splice(index, 0, ...batch);
    await record(batch);
    if (ending) closed = true;
  }
  throw Error("fit");
}

// Plan the whole arc before starting Browser Run. Keep the solution out of the
// writer's context until measured speech leaves enough room for the final act.
export function storyWriter(ai, job) {
  let plan = [];
  return async (count, context, previous = [], stage = {}) => {
    if (job.seconds >= 60 && !previous.length) {
      const parts = Math.ceil(job.seconds / 20);
      const output = await ai.run("@cf/meta/llama-3.3-70b-instruct-fp8-fast", {
        messages: [
          {
            role: "system",
            content: `Rancang alur animasi Indonesia dalam tepat ${parts} baris berurutan. Tiap baris berisi satu aksi spesifik beserta akibatnya, maksimal dua puluh kata. Sebut lokasi serta benda atau fakta baru yang masuk akal di lokasi itu, pertahankan konteks topik. Mulai dari masalah, lanjutkan dengan tindakan, rintangan dan temuan baru. Khusus edukasi, jelaskan proses selangkah demi selangkah dengan benar. Simpan jawaban, rahasia, hasil atau lelucon penutup hanya di baris terakhir. Gunakan tokoh utama ${BrekayDelivery.actors[job.lead ?? 0]} dan teman sesuai topik. Tanpa dialog, nomor atau judul.`,
          },
          { role: "user", content: job.topic + material(job) },
        ],
        temperature: 0.35,
        max_tokens: 360,
      });
      const outline = output?.choices?.[0]?.message?.content ?? output?.response;
      const rows =
        typeof outline === "string"
          ? outline
              .split("\n")
              .map((s) => s.replace(/^\s*(?:[-*]|\d+[.)])?\s*/, "").trim())
              .filter(Boolean)
          : [];
      if (rows.length === parts && rows.every((row) => row.length <= 240)) plan = rows;
    }
    const lead = BrekayDelivery.actors[job.lead ?? 0];
    const cast = BrekayDelivery.actors.filter(
      (name) => name === lead || new RegExp("\\b" + name + "\\b", "i").test(job.topic),
    );
    let topic = job.topic;
    if (plan.length && !stage.bridge) {
      const part = stage.ending
        ? plan.length - 1
        : previous.length
          ? Math.max(1, Math.min(plan.length - 2, Math.round(stage.progress * plan.length)))
          : 0;
      topic =
        "Situasi awal: " +
        plan[0] +
        "\nPemeran: " +
        cast.join(", ") +
        (cast.length < 2 ? " dan satu teman" : "") +
        ". Bagian yang harus dikembangkan: " +
        plan[part];
      if (stage.ending) topic += "\nTuntaskan sesuai permintaan asli: " + job.topic;
      else if (previous.length) context += "\nWajib terjadi dalam bagian ini: " + plan[part];
      const location = previous.at(-1)?.shot || previous[0]?.shot;
      if (location)
        context += "\nLatar terakhir " + location + ". Gunakan kode itu selama tokoh belum pindah tempat.";
    }
    return writeSection(ai, job, count, context, previous, topic, stage.single);
  };
}

export async function writeScenes(ai, job, write = storyWriter(ai, job)) {
  if (job.fill && job.voice === "cast") {
    const opening = Math.min(6, Math.max(3, Math.floor(job.seconds / 5) - 1));
    return write(
      opening,
      "\nBuka dengan aksi utama sesuai topik saat terjadi, gunakan kata kerja yang konkret. Tunda solusi hingga penutup.",
    );
  }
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
async function writeSection(ai, job, count, context, previous = [], topic = job.topic, single = false) {
  const prompt =
    job.voice === "cast"
      ? dialoguePrompt(job, count)
      : `Kamu sutradara video pendek berbahasa Indonesia. ${speakingStyle(job)} Topik pengguna adalah bahan pembahasan. Tuliskan persis ${count} baris. Format setiap baris adalah latar|jumlah pemeran|emosi|kalimat. Pilih emosi tiap baris sesuai alur cerita dari ${Object.keys(BrekayDelivery.cues).join(", ")}. Gunakan kalimat lisan bahasa Indonesia yang alami dan mudah diucapkan, 8 sampai 11 kata per kalimat, sekitar 45 sampai 64 karakter. Tulis bilangan dengan huruf dan gunakan tanda baca untuk intonasi. Pilih 0 hingga 5 pemeran sesuai aksi, gunakan 0 untuk detail benda, pertahankan tokoh yang sama selama dialog. Jika topik berupa kisah, ceritakan peristiwa dan perubahan tokoh. Kode yang tersedia: ${shots.join(", ")}. Pilih latar yang mengikuti aksi dan suasana cerita. Susun lokasi pembuka, detail proses, kemudian hasilnya. Tampilkan perubahan visual pada tiap adegan. Gunakan kode berbeda jika subjek berubah. Dua kode khusus: optics untuk pembiasan dan scatter untuk hamburan cahaya. Jangan gunakan nomor, judul, markup atau emoji. Untuk topik edukasi, buka dengan pertanyaan spesifik lalu jawab dengan mekanisme yang benar. Hindari pengulangan. Contoh format satu baris:
undersea|0|calm|Ikan kecil berlindung di balik terumbu karang.`;
  for (let attempt = 0; attempt < 2; attempt++) {
    const dialogue = job.voice === "cast";
    const fast = dialogue || !!context || !!job.research || attempt === 1;
    let output;
    try {
      output = await ai.run(fast ? "@cf/meta/llama-3.3-70b-instruct-fp8-fast" : "@cf/openai/gpt-oss-120b", {
        messages: [
          {
            role: "system",
            content: single
              ? `${speakingStyle(job)} Tulis satu ucapan penghubung pendek dalam bahasa Indonesia yang langsung menanggapi ucapan terakhir dan cocok sebelum kalimat selanjutnya. Dua hingga empat kata. Satu pembicara dari ${BrekayDelivery.actors.join(", ")} sesuai konteks. Hanya satu baris dalam format Nama: Ucapan.`
              : dialogue && attempt
                ? scriptPrompt(job, count)
                : prompt,
          },
          {
            role: "user",
            content:
              topic +
              (previous.length ? "" : material(job)) +
              context +
              "\nJumlah baris yang wajib ditulis: " +
              count,
          },
        ],
        temperature: 0.4,
        max_tokens: fast ? 540 : 1800,
      });
    } catch (e) {
      if ((!dialogue && !context) || attempt || /limit|429|exceeded|quota/i.test(e.message)) throw e;
      continue;
    }
    const answer = output?.choices?.[0]?.message?.content ?? output?.response;
    if (typeof answer !== "string") continue;
    if (single) {
      const line = answer
        .trim()
        .replace(/[*#`]/g, "")
        .replace(/^\d+[.)]\s*/, "")
        .split("\n")[0]
        .trim();
      const turns = BrekayDelivery.parseLine(line, 0);
      if (
        !/^[A-Za-z]+: [^:|\n]{1,35}$/.test(line) ||
        !turns ||
        previous.some((s) => s.text === turns[0].text)
      )
        continue;
      return directDialogue([{ turns, text: turns[0].text }], job, 1);
    }
    const rows = answer.split("\n").filter((row) => row.includes("|"));
    if (dialogue) {
      if (job.fill) {
        if (!rows.length) {
          const spoken = answer
            .split("\n")
            .map((s) => s.trim())
            .filter((s) => /^[a-z]+\s*:/i.test(s));
          for (let j = 0; j + 1 < spoken.length; j += 2) rows.push(spoken[j] + " | " + spoken[j + 1]);
        }
        // A malformed row should not force a full six-scene rewrite.
        const keyOf = (text) => text.toLowerCase().replace(/[^\p{L}\d]/gu, "");
        const seen = new Set(previous.map((s) => keyOf(s.text)));
        const repeated = new Set(previous.slice(-12).flatMap((s) => s.turns.map((t) => keyOf(t.text))));
        const fresh = [];
        for (const row of rows) {
          const one = aiDialogue([row], job, 1) || scriptDialogue(row, job, 1);
          if (!one) continue;
          const key = keyOf(one[0].text);
          const phrases = one[0].turns.map((t) => keyOf(t.text));
          if (seen.has(key) || phrases.some((p) => p.length >= 10 && repeated.has(p))) continue;
          seen.add(key);
          for (const phrase of phrases) repeated.add(phrase);
          fresh.push(one[0]);
          if (fresh.length === count) break;
        }
        const hasLead = fresh.some((s) =>
          s.turns.some((t) => t.speaker === BrekayDelivery.actors[job.lead ?? 0]),
        );
        if (
          (previous.length || hasLead) &&
          fresh.length >= (previous.length && attempt ? 1 : Math.ceil(count * 0.6))
        )
          return BrekayDelivery.direct(fresh, job);
        continue;
      }
      const result = aiDialogue(rows, job, count) || scriptDialogue(answer, job, count);
      if (result) return result;
      continue;
    }
    const scenes = rows.map((row) => {
      const [shot, count, ...rest] = row.split("|");
      const cue = rest.length >= 2 ? rest.shift().trim().toLowerCase() : "";
      const line = rest.length ? rest.join(" ") : count;
      const clean = line.replace(/[*#`]/g, "").trim();
      const scene = sceneFor(
        relaxed(job) && job.register === "casual" ? conversational(clean) : clean,
        shot.trim(),
      );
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
      if (jobs.length >= BrekayDelivery.historyLimit)
        return fail("Hapus satu hasil untuk membuat ruang.", 409);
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
    const manual = !!job.scenes;
    if (!job.production) job.production = "research";
    if (job.production === "research") {
      await save("research");
      job.research = await research(env.AI, job);
    }
    if (!job.scenes) await save("story");
    const writer = storyWriter(env.AI, job);
    const scenes = job.scenes || (await writeScenes(env.AI, job, writer));
    job.scenes = scenes;
    const narrate = Boolean(job.voice && job.voice !== "off");
    const dialogue = job.voice === "cast";
    if (narrate && !dialogue)
      for (const scene of scenes) scene.emotion = BrekayDelivery.emotion(scene, job.tone);
    const backgrounds = async (evaluate) => {
      if (BrekayReal.parts[job.style] || job.production === "library" || scenes.every((s) => s.override))
        return;
      await save("art");
      await makeArt(env.AI, job, async (done, total) => {
        job.artProgress = done + "/" + total;
        await save("art");
        if (evaluate) await evaluate("true");
      });
      delete job.artProgress;
    };
    // Fixed scripts are illustrated before launching Chromium to conserve its
    // daily minutes. Timed dialogue only has a final cut after speech fitting.
    if (!job.fill) await backgrounds();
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
                job.fill
                  ? job.voiceMap
                  : dialogue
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
          async function speak(scene, i) {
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
                "," +
                Boolean(job.fill) +
                "," +
                relaxed(job) +
                ").catch(e=>e.message==='length'?'length':'invalid')",
            );
            if (timing === "length") throw Error("length");
            if (!Array.isArray(timing) || timing.length !== turns.length) throw Error("voice");
            return timing.map((row) => row.voiceMs);
          }
          if (job.fill) {
            const write = async (...args) => {
              await save("extending");
              return writer(...args);
            };
            const order = await fillStory(job, scenes, manual, write, speak);
            if ((await evaluate("speech.arrange(" + JSON.stringify(order) + ")")) !== true)
              throw Error("voice");
          } else
            for (const [i, scene] of scenes.entries()) {
              const lengths = await speak(scene, i);
              if (dialogue) BrekayDelivery.setTiming(scene, lengths, job.tight, i === scenes.length - 1);
              else BrekayDelivery.times(lengths);
              scene.voiceMs = lengths.reduce((a, b) => a + b, 0);
            }
          if (dialogue) job.frames = BrekayDelivery.duration(scenes);
          delete job.voiceScene;
          if (job.fill) await backgrounds(evaluate);
          await save("render");
        }
        // Browser Run has no studio cookie. Only send the rendered plates
        // for these scenes and only from our own static asset bundle.
        let plates;
        if (looks[job.style][2] === "toon" && job.camera !== "orbit") {
          const names = await evaluate(
            "BrekayWorld.needed(" +
              JSON.stringify(job.style) +
              ",BrekayWorld.plan(" +
              JSON.stringify(job.topic) +
              "," +
              JSON.stringify(scenes) +
              "))",
          );
          plates = {};
          for (const name of names) {
            const path = "/assets/kis-" + name + ".webp";
            if (files[path]?.[0] !== "image/webp") throw new Error("plate");
            plates[path] = files[path][1];
          }
        }
        const args = [
          {
            scenes,
            plates,
            style: job.style,
            weather: job.weather,
            lettering: job.style.startsWith("real-") ? files["/assets/lilita.woff2"][1] : undefined,
            camera: job.camera,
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
      sources:
        "Sumber belum ditemukan. Perjelas nama objek atau lokasi. Untuk cerita privat, pilih Tanpa riset web.",
      overfull: "Naskah melebihi durasi. Ringkas dialog atau pilih durasi lebih panjang lewat Edit.",
      fit: "Durasi belum bisa dipenuhi dengan jeda pendek. Sesuaikan dialog lewat Edit.",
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
          ({
            research: "riset sumber",
            art: "pembuatan latar AI",
            loadingVoice: "persiapan suara",
            voice: "narasi",
            story: "naskah",
          }[job.status] || job.status) +
          ". Coba lagi nanti.");
    await save("failed");
  }
}
