// Same direction in the form, in the Worker, and in Browser Run.
const BrekayDelivery = (() => {
  // Map a selected set to its action cue so the actor rig and the weather agree.
  const sets = {
    pagi: ["village", "Kampung pagi"],
    gang: ["walk", "Gang kampung"],
    senja: ["sunset", "Kampung senja"],
    gerimis: ["rain", "Kampung gerimis"],
    malam: ["night", "Kampung malam"],
    rumah: ["desk", "Ruang tamu"],
    kota: ["city", "Jalan kota"],
    warung: ["coffee", "Warung kopi"],
    sore: ["sunset", "Kota senja"],
    hujan: ["rain", "Kota hujan"],
    neon: ["night", "Kota malam"],
  };
  const motions = {
    walk: "Berjalan",
    run: "Berlari",
    retreat: "Mundur",
    take: "Ambil benda",
    carry: "Bawa benda",
    give: "Serahkan",
    put: "Taruh benda",
    drink: "Minum",
    eat: "Makan",
    kick: "Tendang bola",
    read: "Baca buku",
    call: "Telepon",
    umbrella: "Buka payung",
    water: "Siram tanaman",
    search: "Cari benda",
    point: "Tunjuk",
    wave: "Melambai",
    jump: "Melompat",
    react: "Tanggapi teman",
  };
  const props = {
    ball: "Bola",
    cup: "Gelas",
    snack: "Roti",
    apple: "Apel",
    book: "Buku",
    key: "Kunci",
    wallet: "Dompet",
    box: "Paket",
    phone: "Ponsel",
    umbrella: "Payung",
    can: "Penyiram",
  };
  const voices = {
    F2: "Nara",
    M4: "Arga",
    F1: "Laras",
    M1: "Bima",
    F3: "Kirana",
    M2: "Damar",
    F4: "Alya",
    M3: "Raka",
    F5: "Sinta",
    M5: "Surya",
  };
  // Name, speaking rate, pitch contour (semitones), relative loudness.
  const cues = {
    neutral: ["Netral", 1.02, [0, 0, 0, 0, 0], 1],
    curious: ["Penasaran", 1.01, [0, 0.6, 0.1, 0.45, 1.8], 1],
    happy: ["Ceria", 1.045, [0.45, 1.05, 0.3, 0.85, 0.15], 1.03],
    excited: ["Antusias", 1.075, [0.6, 1.55, 0.25, 1.2, 0.4], 1.08],
    amazed: ["Takjub", 0.975, [1.3, 0.85, 0.2, 0.75, 0], 1.02],
    calm: ["Tenang", 0.955, [0, -0.25, 0, -0.25, -0.6], 0.95],
    serious: ["Serius", 0.99, [-0.25, -0.65, -0.15, -0.5, -1], 1],
    sad: ["Sedih", 0.93, [-0.3, -0.65, -1, -0.5, -1.25], 0.91],
  };
  const rules = [
    [/\b(sedih|duka|kehilangan|menangis|sendu|kesepian|berduka|rindu|kecewa|air mata|patah hati)\b/i, "sad"],
    [
      /\b(bahaya|berbahaya|terancam|takut|khawatir|cemas|waspada|risiko|bencana|hindari|jangan|darurat|penting|gempa)\b/i,
      "serious",
    ],
    [/\?$/, "curious"],
    [/\b(wah|wow|ajaib|ternyata|takjub|menakjubkan|luar biasa|terpesona)\b/i, "amazed"],
    [/\b(hore|bersorak|berhasil|menang|ayo|semangat)\b/i, "excited"],
    [/\b(senang|gembira|bahagia|tersenyum|tertawa|selamat|ceria|lega|memeluk)\b/i, "happy"],
    [/\b(tenang|perlahan|santai|lembut|napas|damai|hening|berbisik|tertidur|pelan)\b/i, "calm"],
    [/!$/, "excited"],
  ];
  function emotion(scene, mode = "auto") {
    if (scene.tone && scene.tone !== "auto") return scene.tone;
    if (mode !== "auto") return mode;
    if (
      scene.speaker &&
      /\b(tenang|jangan (khawatir|takut|sedih|panik)|nggak apa-apa|aku di sini|pelan-pelan)\b/i.test(
        scene.text,
      )
    )
      return "calm";
    if (
      scene.speaker &&
      /\b(nyasar|tersesat|takut|awas|bahaya)\b/i.test(scene.text) &&
      !scene.text.endsWith("?")
    )
      return "serious";
    if (scene.speaker && scene.suggested && scene.suggested !== "neutral") return scene.suggested;
    if (scene.speaker) {
      if (/\b(syukurlah|untung|makasih|akhirnya|asik|asyik)\b/i.test(scene.text)) return "happy";
      if (/\b(serius nih|masa sih|hah|astaga|ya ampun)\b/i.test(scene.text)) return "amazed";
      if (/\b(awas|hati-hati|tunggu dulu|tersesat|nyasar)\b/i.test(scene.text)) return "serious";
    }
    return rules.find(([pattern]) => pattern.test(scene.text.trim()))?.[1] || scene.suggested || "neutral";
  }
  function words(n) {
    const a = [
      "nol",
      "satu",
      "dua",
      "tiga",
      "empat",
      "lima",
      "enam",
      "tujuh",
      "delapan",
      "sembilan",
      "sepuluh",
      "sebelas",
    ];
    if (n < 12) return a[n];
    if (n < 20) return a[n - 10] + " belas";
    for (const [base, label] of [
      [1000000, "juta"],
      [1000, "ribu"],
      [100, "ratus"],
      [10, "puluh"],
    ]) {
      if (n < base) continue;
      const top = Math.floor(n / base);
      const head = top === 1 && (base === 1000 || base === 100) ? "se" + label : words(top) + " " + label;
      return head + (n % base ? " " + words(n % base) : "");
    }
  }
  function speakable(text) {
    const clean = text
      .replace(/<[^>]*>/g, " ")
      .replace(/[“”"]/g, "")
      .replace(/[‘’]/g, "'")
      .replace(/[—–:;]/g, ", ")
      .replace(/…/g, "...")
      .replace(/&/g, " dan ")
      .replace(/%/g, " persen ")
      .replace(/\bRp\.?\s*(\d+(?:\.\d{3})*)/g, "$1 rupiah ")
      .replace(/\b(\d{1,3}(?:\.\d{3})+)\b/g, (s) => s.replaceAll(".", ""))
      .replace(/(\d),(\d+)/g, (_, a, b) => a + " koma " + b.split("").join(" "))
      .replace(/\d+/g, (n) =>
        n.length > 9 || n.startsWith("0")
          ? n
              .split("")
              .map((i) => words(+i))
              .join(" ")
          : words(+n),
      )
      .replace(/\bAI\b/g, "ei ai")
      .replace(/[^\p{L}\p{M} .,!?'()-]/gu, " ")
      .replace(/\s+/g, " ")
      .replace(/ +([.!?,])/g, "$1")
      .trim();
    return /[.?!]$/.test(clean) ? clean : clean + ".";
  }
  function inflect(text, tone) {
    // Keep captions unchanged. Give the voice a cue on otherwise plain lines.
    if (tone === "curious") return text.replace(/\.$/, "?");
    if (tone === "amazed" || tone === "excited") return text.replace(/\.$/, "!");
    return text;
  }

  // Let the sentence guide the performance. Punctuation here affects only the
  // TTS input, never the displayed captions or the script saved in the editor.
  function reading(text, emotion, previous, casual = true) {
    const [, speed, shape, level] = cues[emotion];
    let line = inflect(text, emotion);
    if (!casual) return { line, speed, shape, level };
    line = line
      .replace(/\.{2,}\s*(?=\p{L})/gu, ", ")
      .replace(/^(eh|loh|lho|lah|wah|waduh|aduh|nah|iya|oh|kok bisa)\s+(?=\p{L})/iu, "$1, ")
      .replace(/([?!])[!?]+/g, "$1");
    const soft = ["sad", "calm"].includes(emotion);
    const question = line.endsWith("?");
    const response = previous?.text?.endsWith("?");
    const quick = line.split(/\s+/).length <= 3;
    const pickup = /^(eh|loh|lho|lah|hah|wah|waduh|aduh|nah|iya|oh|kok|masa)\b/i.test(line);
    const stress = line.endsWith("!") || emotion === "amazed" || emotion === "excited";
    const lift = question ? 1.65 : stress ? -1.0 : -0.55;
    // A reply picks up the previous thought, while a reflective line gets room.
    const arc = [pickup ? 1.2 : response ? 0.65 : 0, 0.45, -0.38, stress ? 0.74 : 0.25, lift];
    const tempo = soft ? 0.97 : quick ? 0.975 : response ? 1.025 : 1;
    return {
      line,
      speed: speed * tempo,
      shape: shape.map((v, i) => v + arc[i] * (soft ? 0.35 : 1)),
      level: level * (soft ? 0.95 : pickup ? 1.035 : 1),
    };
  }

  // These indices match the built-in illustrated actors, never their position on screen.
  const actors = ["Arga", "Nara", "Damar", "Alya", "Wira"];
  const defaults = ["M4", "F2", "M2", "F4", "M3"];
  const casualVoices = ["M1", "F1", "M2", "F4", "M3"];
  function validMap(map) {
    return (
      Array.isArray(map) &&
      map.length === actors.length &&
      new Set(map).size === map.length &&
      map.every((id) => typeof id === "string" && Object.hasOwn(voices, id))
    );
  }
  function nameOf(value) {
    return actors.find((n) => n.toLowerCase() === value.trim().toLowerCase());
  }
  function parseLine(line, index, lead = 0) {
    const parts = line.split("|");
    if (parts.length > 2) return null;
    const pair = [actors[lead], actors[lead === 0 ? 1 : 0]];
    const turns = [];
    for (const [j, part] of parts.entries()) {
      const match = /^\s*([^:]+):\s*(.*)$/.exec(part);
      const fallback = j ? pair.find((name) => name !== turns[0].speaker) : pair[index % 2];
      const speaker = match ? nameOf(match[1]) : fallback;
      const text = (match ? match[2] : part).trim().replace(/\s+/g, " ");
      if (!speaker || !/\p{L}|\d/u.test(text) || turns[0]?.speaker === speaker) return null;
      turns.push({ speaker, text });
    }
    return turns;
  }
  function scriptLine(scene) {
    return scene.turns?.map((turn) => turn.speaker + ": " + turn.text).join(" | ") || scene.text;
  }
  function direct(scenes, job) {
    const lead = actors[job.lead ?? 0],
      map = job.voiceMap ?? defaults;
    const speakers = [...new Set(scenes.flatMap((scene) => (scene.turns || []).map((t) => t.speaker)))];
    const ensemble = [...new Set([lead, ...speakers, ...actors])];
    for (const [i, scene] of scenes.entries()) {
      if (!scene.turns?.length) continue;
      const here = scene.turns.map((t) => t.speaker);
      const n = Math.min(5, Math.max(2, scene.castCount ?? scene.people ?? 2));
      const needed = new Set(here);
      for (const name of ensemble) if (needed.size < n) needed.add(name);
      scene.players = ensemble.filter((name) => needed.has(name));
      scene.turns.forEach((turn, j) => {
        turn.voice = map[actors.indexOf(turn.speaker)];
        turn.tone = (j ? scene.replyTone : scene.tone) || "auto";
        turn.emotion = emotion(turn, job.tone);
      });
      // Estimate spoken length in the editor. The export replaces this with measured PCM lengths.
      const estimates = scene.turns.map((turn) =>
        Math.min(
          4600,
          Math.max(510, Math.round((speakable(turn.text).length * 54 + 205) / cues[turn.emotion][1])),
        ),
      );
      const scale = Math.min(1, 4420 / estimates.reduce((a, b) => a + b, 0));
      setTiming(
        scene,
        estimates.map((v) => Math.floor(v * scale)),
        job.tight !== false,
        i === scenes.length - 1,
      );
      scene.text = scene.turns.map((t) => t.text).join(" ");
      scene.emotion = scene.turns[0].emotion;
    }
    return scenes;
  }
  // At 24 fps every frame is exactly 2,000 samples at 48 kHz.
  const fps = 24,
    maxFrames = 5 * fps;
  function pause(turns) {
    const [a, b] = turns;
    if (!b) return 0;
    if (["sad", "calm"].includes(a.emotion) || b.emotion === "sad") return 205;
    if (["excited", "amazed"].includes(b.emotion)) return 95;
    if (a.text.endsWith("?")) return 125;
    return b.emotion === "calm" ? 170 : 145;
  }
  function times(lengths, turns) {
    if (lengths.length < 1 || lengths.length > 2) throw Error("length");
    const used = lengths.reduce((a, b) => a + b, 0);
    if (
      !lengths.every((ms) => Number.isInteger(ms) && ms >= 120) ||
      used > (lengths.length === 1 ? 4600 : 4440)
    )
      throw Error("length");
    let start = turns ? 140 : 240;
    const gap = turns ? pause(turns) : Math.max(150, Math.min(360, Math.round((4600 - used) * 0.5)));
    return lengths.map((voiceMs) => {
      const startMs = start;
      start += voiceMs + gap;
      return { startMs, voiceMs };
    });
  }
  function setTiming(scene, lengths, tight = true, last = false) {
    const schedule = times(lengths, scene.turns);
    if (schedule.length !== scene.turns.length) throw Error("length");
    scene.turns.forEach((turn, index) => Object.assign(turn, schedule[index]));
    const final = scene.turns.at(-1);
    const tail = last ? 420 : final.emotion === "sad" ? 225 : final.emotion === "excited" ? 95 : 135;
    scene.frames = tight
      ? Math.min(maxFrames, Math.ceil(((final.startMs + final.voiceMs + tail) * fps) / 1000))
      : maxFrames;
  }
  // Allocate whole video frames, keeping every measured voice sample intact.
  // A cut is the tail of this scene plus the 115 ms lead-in to the next one.
  const leadMs = 115;
  function bounds(scenes) {
    const rows = scenes.map(({ turns }, i) => {
      const last = i === scenes.length - 1;
      const pair = turns.length === 2;
      const spoken = turns.reduce((total, t) => total + t.voiceMs, 0);
      const base = leadMs + spoken;
      const minTail = last ? 240 : 70,
        maxTail = last ? 600 : 245;
      const minGap = pair ? 85 : 0,
        maxGap = pair ? 245 : 0;
      const naturalTail = last ? 400 : turns.at(-1).emotion === "sad" ? 205 : 135;
      const low = Math.ceil(((base + minGap + minTail) * fps) / 1000);
      const high = Math.floor(((base + maxGap + maxTail) * fps) / 1000);
      const ideal = Math.round(((base + pause(turns) + naturalTail) * fps) / 1000);
      return { low, high, ideal, minTail, maxTail, minGap, maxGap, base };
    });
    const sum = (k) => rows.reduce((total, row) => total + row[k], 0);
    return { rows, low: sum("low"), ideal: sum("ideal"), high: sum("high") };
  }
  function fitTimeline(scenes, seconds) {
    const target = seconds * fps;
    const { rows, low, high, ideal } = bounds(scenes);
    if (!rows.length || target < low || target > high) return false;
    const edge = target < ideal ? "low" : "high";
    const available = (target < ideal ? low : high) - ideal;
    // Carry fractional frames across cuts instead of padding the last shot.
    let accumulated = 0,
      assigned = 0;
    for (const [i, row] of rows.entries()) {
      const scene = scenes[i];
      accumulated += row[edge] - row.ideal;
      const cumulative = available ? Math.round((accumulated * (target - ideal)) / available) : 0;
      scene.frames = row.ideal + cumulative - assigned;
      assigned = cumulative;
      const free = (scene.frames * 1000) / fps - row.base;
      const min = Math.max(row.minGap, Math.ceil(free - row.maxTail - 1e-6));
      const max = Math.min(row.maxGap, Math.floor(free - row.minTail + 1e-6));
      const desired = pause(scene.turns) + Math.round(((scene.frames - row.ideal) * 500) / fps);
      const gap = Math.max(min, Math.min(max, desired));
      let start = leadMs;
      for (const turn of scene.turns) {
        turn.startMs = start;
        start += turn.voiceMs + gap;
      }
    }
    return true;
  }
  function lineLimit(seconds) {
    return Math.ceil(seconds / 2) + 4;
  }
  function duration(scenes) {
    return scenes.reduce((total, s) => total + (s.frames || maxFrames), 0);
  }
  function atFrame(scenes, frame) {
    let i = 0;
    while (i < scenes.length - 1 && frame >= (scenes[i].frames || maxFrames)) {
      frame -= scenes[i].frames || maxFrames;
      i++;
    }
    return { i, t: frame / fps };
  }
  return {
    fps,
    historyLimit: 8,
    sets,
    motions,
    props,
    maxFrames,
    bounds,
    fitTimeline,
    lineLimit,
    setTiming,
    duration,
    atFrame,
    voices,
    cues,
    emotion,
    speakable,
    inflect,
    reading,
    actors,
    defaults,
    casualVoices,
    validMap,
    nameOf,
    parseLine,
    scriptLine,
    direct,
    times,
  };
})();
