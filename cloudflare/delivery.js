// Same direction in the form, in the Worker, and in Browser Run.
const BrekayDelivery = (() => {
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
  return { voices, cues, emotion, speakable, inflect };
})();
