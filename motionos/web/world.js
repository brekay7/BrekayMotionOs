// Shared by the dashboard, the offline frame compositor, and Browser Run.
// Every drawing is a function of story time. Seeking produces the same frame.
globalThis.BrekayWorld = (() => {
  const looks = globalThis.BrekayLooks;
  const { sin, cos, PI, pow, min, max } = Math,
    TAU = PI * 2;
  const clamp = (x) => min(1, max(0, x)),
    smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
  const noise = (n) => {
    const v = sin(n * 93.71 + 19.5) * 14732.71;
    return v - Math.floor(v);
  };
  const mix = (a, b, f) =>
    "#" +
    [1, 3, 5]
      .map((j) =>
        Math.round(parseInt(a.slice(j, j + 2), 16) * (1 - f) + parseInt(b.slice(j, j + 2), 16) * f)
          .toString(16)
          .padStart(2, "0"),
      )
      .join("");
  const cues = [
    ["eye", /\bmata(?:mu| kita)?\b|retina|kornea|pupil/],
    ["island", /kalimantan|borneo|pulau|kepulauan|benua|geografi|peta|nusantara/],
    ["village", /kerajaan|desa|abad|sejarah|suku|budaya|peradaban|kampung|perdagangan|penduduk/],
    ["volcano", /letusan|meletus|gunung (?:api|berapi)|vulkanik|lempeng|tektonik|lava|magma/],
    ["canyon", /gua|tebing|bebatuan|batu kapur|lembah/],
    ["sprout", /biji|benih|berkecambah/],
    ["desk", /belajar|membaca|menulis|buku|catatan|pendidikan/],
    ["drop", /tetes(?:an)? air|embun|menguap/],

    ["storm", /petir|kilat|badai|guntur|halilintar/],
    ["sunset", /senja|terbenam|jingga|langit sore|matahari tenggelam/],
    ["rainbow", /pelangi/],
    ["optics", /spektrum|prisma|pembiasan|membelok|dibelokkan|memantul di dalam|dispersi/],
    ["scatter", /hambur|menyebar|tersebar|gelombang (?:cahaya|lebih)|atmosfer|jalur.{1,20}panjang/],
    ["ice", /es batu|membeku|mencair|gletser|salju/],
    ["rain", /hujan|gerimis|mendung|tetes/],
    ["moon", /bulan|sabit|purnama/],
    ["space", /planet|orbit|galaksi|angkasa|bintang|gravitasi|tata surya|roket|bumi/],
    ["undersea", /\bikan\b|terumbu|menyelam|hiu|ubur|\bpaus\b|dasar laut|\bkarang\b|samudra/],
    ["sea", /laut|ombak|pantai|danau|gelombang air|kapal|sungai|perahu/],
    ["growth", /tumbuh|daun|akar|biji|benih|bunga|tanam|fotosintesis|klorofil/],
    ["forest", /hutan|pohon|alam liar|satwa|burung|kebun|taman/],
    ["mountain", /gunung|bukit|pendaki|lembah|desa|sawah|mendaki/],
    ["sound", /suara|bunyi|gema|musik|telinga|dengar|getaran/],
    ["cell", /molekul|atom|partikel|bakteri|mikro|\bsel\b|virus|otak|saraf|tubuh|darah|kesehatan/],
    ["market", /uang|bank|rupiah|investasi|harga|pasar|bisnis|saham|keuangan|inflasi|ekonomi|menabung/],
    [
      "circuit",
      /komputer|internet|teknologi|digital|jaringan|data|mesin|aplikasi|robot|kecerdasan|\bai\b|kode/,
    ],
    ["road", /mobil|kendaraan|motor|jalan raya|kereta|transportasi|bus |balap/],
    ["flight", /pesawat|terbang|bandara|udara panas/],
    ["night", /malam|gelap|tidur|lampu/],
    ["city", /kota|gedung|kantor|kerja|rumah|jakarta|sekolah/],
    ["coffee", /kopi|warung|kedai|minum|\bteh(?:nya)?\b|cangkir|dapur|makan|masak|sarapan/],
    ["walk", /perjalanan|berjalan|perasaan|bahagia|sedih|sendiri|manusia/],
    ["sky", /langit|matahari|\bawan(?:nya)?\b|udara|cerah|siang|cahaya|pagi/],
  ];
  const classify = (s) => cues.find(([, re]) => re.test(s.toLowerCase()))?.[0];
  const shots = cues.map((x) => x[0]);
  const sequences = {
    sunset: ["sunset", "scatter", "sunset"],
    rainbow: ["rain", "rainbow", "optics", "scatter", "sky", "rainbow"],
    storm: ["rain", "storm", "sound"],
    sky: ["sky", "optics", "scatter", "cell", "scatter", "sky"],
    growth: ["forest", "growth", "sky", "growth", "cell", "forest"],
    moon: ["moon", "space", "moon"],
    sea: ["sea", "undersea", "sea"],
    market: ["city", "market", "market"],
    circuit: ["city", "circuit", "circuit"],
    rain: ["sky", "rain", "rainbow"],
    city: ["city", "road", "night"],
  };
  const reverseShots = {
    storm: ["rain", "night", "sound"],
    rain: ["drop", "storm", "forest"],
    rainbow: ["drop", "optics", "rain"],
    sunset: ["scatter", "sea", "eye"],
    sky: ["flight", "scatter", "mountain"],
    flight: ["sky", "mountain", "city"],
    drop: ["rain", "optics", "growth"],
    optics: ["drop", "scatter", "eye"],
    scatter: ["cell", "eye", "sky"],
    forest: ["growth", "village", "mountain"],
    mountain: ["canyon", "forest", "village"],
    canyon: ["mountain", "village", "forest"],
    growth: ["sprout", "forest", "cell"],
    sprout: ["growth", "forest", "drop"],
    village: ["sea", "island", "forest"],
    island: ["village", "forest", "sea"],
    volcano: ["mountain", "island", "sea"],
    cell: ["eye", "walk", "growth"],
    eye: ["walk", "sky", "optics"],
    sound: ["walk", "city", "canyon"],
    space: ["moon", "night", "sky"],
    moon: ["space", "night", "sky"],
    night: ["moon", "city", "walk"],
    road: ["city", "night", "walk"],
    city: ["road", "walk", "night"],
    walk: ["city", "desk", "village"],
    sea: ["undersea", "island", "village"],
    ice: ["sea", "mountain", "drop"],
    undersea: ["sea", "island", "drop"],
    desk: ["coffee", "walk", "city"],
    coffee: ["desk", "city", "walk"],
    market: ["city", "desk", "circuit"],
    circuit: ["desk", "city", "market"],
  };
  // Independently rendered photographs of the 3D sets. Camera, weather, actors
  // and subtitles are composited at frame time, including during random seeks.
  const plates = new Map(),
    pending = new Map();
  const plateFor = {
    village: "pagi",
    walk: "gang",
    sunset: "senja",
    desk: "rumah",
    city: "kota",
    road: "kota",
    coffee: "warung",
    market: "warung",
    storm: "hujan",
    rain: "hujan",
    sky: "pagi",
    night: "malam",
    moon: "malam",
    rainbow: "gang",
  };
  const specific = new Set(
    "island volcano canyon sprout eye drop optics scatter ice space undersea sea growth mountain forest cell circuit flight".split(
      " ",
    ),
  );
  function location(scene, previous) {
    const { shot, override, text } = scene;
    if (override) return scene.set || plateFor[override] || null;
    if (shot === "rain" || shot === "storm")
      return ["pagi", "gang", "gerimis", "malam"].includes(previous) ? "gerimis" : "hujan";
    if (shot === "sunset") return "senja";
    if (shot === "night" || shot === "moon")
      return /kota|jalan raya|toko/i.test(text) || ["kota", "warung", "neon"].includes(previous)
        ? "neon"
        : "malam";
    if (/\b(di rumah|ruang tamu|di kamar|di dapur|masuk rumah|di dalam rumah)\b/i.test(text)) return "rumah";
    if (/\b(warung|gerobak|kedai|ngopi)\b/i.test(text)) return "warung";
    if (specific.has(shot)) return null;
    if (shot === "sound" || (scene.turns && !classify(text) && previous && shot === scene.lastShot))
      return previous || "pagi";
    return plateFor[shot] || previous || "pagi";
  }
  function plateName(style, scene) {
    if (looks[style]?.[2] !== "toon" || style.startsWith("real-")) return null;
    let name = scene.plate === undefined ? plateFor[scene.shot] : scene.plate;
    if (scene.override) return name;
    if (style === "kis-kota") {
      if (name === "malam") return "neon";
      if (name === "senja") return "sore";
      if (name === "gerimis") return "hujan";
      if (!["hujan", "warung", "neon"].includes(name)) return "kota";
    }
    if (style === "kis-kampung") {
      if (name === "neon") return "malam";
      if (name === "hujan") return "gerimis";
      if (!["gerimis", "malam", "senja", "gang"].includes(name)) return "pagi";
    }
    return name;
  }
  function needed(style, scenes) {
    return [
      ...new Set(
        scenes
          .filter((s) => !s.art)
          .map((s) => plateName(style, s))
          .filter(Boolean),
      ),
    ];
  }
  async function fetchImage(path) {
    const image = new Image();
    image.src = path;
    await image.decode();
    return image;
  }
  async function prepare(style, scenes, read = fetchImage) {
    await Promise.all(
      needed(style, scenes).map((name) => {
        if (plates.has(name)) return;
        if (!pending.has(name)) {
          const promise = read("/assets/kis-" + name + ".webp")
            .then((image) => plates.set(name, image))
            .finally(() => pending.delete(name));
          pending.set(name, promise);
        }
        return pending.get(name);
      }),
    );
  }
  // Keep complete short phrases on screen. Estimate each word's share of the
  // measured voice window using length and punctuation, with a brief lead-in.
  function popCaption(c, scene, t, duration, skin) {
    const turn = scene.turns?.length ? BrekayCast.turnAt(scene, t) : null;
    const words = (turn?.text || scene.text).trim().toUpperCase().split(/\s+/);
    if (!words[0]) return;
    const seconds = (turn?.voiceMs || scene.voiceMs) / 1000 || duration;
    const weights = words.map((w) => 2 + min(10, w.length) + (/[,.!?]$/.test(w) ? 2 : 0));
    const total = weights.reduce((a, b) => a + b, 0);
    const now = (turn?.elapsed ?? t) + 0.035;
    const cursor = clamp(now / seconds) * total;
    let first = 0,
      begin = 0;
    while (first < words.length - 1 && begin + weights[first] < cursor) begin += weights[first++];
    // Balance the final two groups so the last caption never flashes a lone word.
    const tail = words.length % 4 === 1 && words.length > 4 ? words.length - 5 : words.length;
    const group = first < tail ? Math.floor(first / 4) * 4 : first < tail + 3 ? tail : tail + 3;
    const phrase = words.slice(group, group + (group === tail ? 3 : 4));
    let split = phrase.length;
    if (phrase.length === 2 && phrase.join(" ").length > 13) split = 1;
    if (phrase.length >= 3) split = phrase.length === 3 && phrase[0].length > phrase[2].length ? 1 : 2;
    if (skin === "real") {
      // Keep the lower third clear of the performers and their feet.
      c.save();
      c.font = "50px Lilita, Jakarta, sans-serif";
      c.textAlign = "center";
      c.lineJoin = "round";
      c.lineWidth = 11;
      c.strokeStyle = "#100918";
      const label = phrase.join(" ");
      const rows =
        c.measureText(label).width <= 674
          ? [label]
          : [phrase.slice(0, split).join(" "), phrase.slice(split).join(" ")].filter(Boolean);
      rows.forEach((line, n) => {
        const y = 1107 + n * 58;
        c.fillStyle = n ? "#ffdd74" : "#fffdfa";
        c.strokeText(line, 360, y + 3, 620);
        c.strokeText(line, 360, y, 620);
        c.fillText(line, 360, y, 620);
      });
      c.restore();
      return;
    }
    const rows = [phrase.slice(0, split), phrase.slice(split)].filter((row) => row.length);
    c.save();
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.lineJoin = "round";
    c.font = "800 69px Jakarta, sans-serif";
    const width = max(...rows.map((r) => c.measureText(r.join(" ")).width));
    const zoom = min(1, 595 / max(1, width));
    c.translate(360, 1018);
    c.scale(zoom, zoom);
    let index = group;
    rows.forEach((row, n) => {
      const widths = row.map((word) => c.measureText(word).width);
      const span = widths.reduce((a, b) => a + b) + 22 * (row.length - 1);
      let x = -span / 2;
      row.forEach((word, j) => {
        c.save();
        c.translate(x + widths[j] / 2, (n - (rows.length - 1) / 2) * 79);
        const active = index++ === first;
        const pop = active ? 1 + 0.065 * sin(PI * clamp((now - (begin * seconds) / total) / 0.18)) : 1;
        c.scale(pop, pop);
        c.strokeStyle = skin === "stick-board" ? "#fefefc" : "#170f21";
        c.lineWidth = 14;
        c.strokeText(word, 0, 5);
        c.strokeText(word, 0, 0);
        c.fillStyle =
          skin === "stick-board" ? (active ? "#bf3825" : "#211b28") : active ? "#ffdb35" : "#fffdf4";
        c.fillText(word, 0, 0);
        c.restore();
        x += widths[j] + 22;
      });
    });
    c.restore();
  }
  function drawPlate(c, image, name, scene, i, t, T, u, track, camera, skin) {
    if (scene.art && track) scene = { ...scene, art: BrekayArt.scenery(scene.art, track) };
    const wet = name === "hujan" || name === "gerimis";
    const dark = ["neon", "malam"].includes(name);
    const travel = i % 2 ? 1 - smooth(u) : smooth(u);
    const walking = track?.beats.some(({ move }) => move === "walk" || move === "run");
    const follow = camera === "follow";
    const push = follow && walking ? 0.15 * smooth(u) : i % 3 === 1 ? 0.13 : 0;
    const attention = follow && track ? BrekayToon.state(track, t) : null;
    const actor = attention?.poses[attention.beat.who];
    const amount = follow ? sin(PI * clamp(u)) ** 2 : 0;
    const pan = actor ? (360 - actor.x) * 0.18 * amount : 0;
    const zoom = 1.085 + travel * 0.09 + push + 0.13 * amount;
    const slide = (travel - 0.5) * 52;
    c.save();
    if (scene.art && camera !== "orbit") {
      BrekayArt.draw(c, scene, i, T, u, null, null, skin);
    } else if (camera !== "orbit") {
      c.translate(360 + slide + pan, 800 + sin(T * 1.6) * 4);
      c.scale(zoom, zoom);
      c.drawImage(image, -360, -800, 720, 1280);
    }
    c.restore();
    c.save();
    if (scene.shot === "rainbow") {
      c.globalAlpha = 0.57;
      c.lineWidth = 13;
      ["#fc6759", "#ffb345", "#ffe447", "#73d765", "#47bdff", "#996de9"].forEach((color, j) => {
        c.strokeStyle = color;
        c.beginPath();
        c.arc(360 + slide, 599, 454 - 12 * j, PI, 2 * PI);
        c.stroke();
      });
    }
    c.globalAlpha = 1;
    if (track)
      BrekayToon.draw(c, track, t, {
        push,
        dark,
        wet,
        set: name,
        camera,
        pan,
        amount,
        skin,
        backdrop: scene.art ? (cam) => BrekayArt.draw(c, scene, i, T, u, null, cam, skin) : null,
      });
    else if (camera === "orbit" && scene.art) BrekayArt.draw(c, scene, i, T, u, null, null, skin);
    if (wet) {
      c.strokeStyle = "#deeeff83";
      c.lineWidth = 2;
      c.beginPath();
      for (let j = 0; j < 150; j++) {
        const y = ((noise(j + 84) * 1340 + T * (750 + 840 * noise(j))) % 1340) - 36;
        const x = (noise(j + 1) * 980 - y * 0.15 + 980) % 980;
        const length = 12 + noise(j + 8) * 27;
        c.moveTo(x, y);
        c.lineTo(x - length * 0.15, y + length);
      }
      c.stroke();
      if (scene.shot === "storm") {
        c.fillStyle = "rgba(237,247,255," + 0.36 * max(0, 1 - Math.abs(t - 0.54) * 10) + ")";
        c.fillRect(0, 0, 720, 1280);
      }
    } else {
      // Foreground motes move faster than the camera. The ground remains fixed.
      c.fillStyle = dark ? "#ffda77" : "#fff5ce";
      for (let j = 0; j < 31; j++) {
        c.globalAlpha = (dark ? 0.45 : 0.22) * (1 + sin(T * 2 + j * 4));
        c.beginPath();
        c.arc(
          ((noise(j + 51) * 860 + 2 * slide + 32 * T + 860) % 860) - 70,
          1100 - ((noise(j) * 1150 + T * 38) % 1150),
          1 + noise(j + 4) * 4,
          0,
          TAU,
        );
        c.fill();
      }
    }
    c.globalAlpha = 1;
    if (skin === "stick-board") return;
    const shade = c.createLinearGradient(0, 880, 0, 1280);
    shade.addColorStop(0, "#1b102500");
    shade.addColorStop(1, "#150d2480");
    c.fillStyle = shade;
    c.fillRect(0, 880, 720, 400);
    c.restore();
  }
  function plan(topic, scenes) {
    const key = classify(topic) || classify(scenes.map((x) => x.text).join(" ")) || "";
    const seq = sequences[key] || [key];
    const seed = [...topic].reduce((x, c) => (x * 31 + c.codePointAt(0)) % 10007, 0);
    const previous = [];
    let elapsedFrames = 0,
      plate;
    return scenes.map((s, i) => {
      const direct = classify(s.text);
      let shot = direct || (shots.includes(s.shot) ? s.shot : seq[i % seq.length]);
      if (!shot) shot = ["walk", "desk", "city", "night", "coffee", "walk"][i % 6];
      if (key === "island" && !direct && !s.shot)
        shot = ["island", "volcano", "forest", "village", "sea", "island"][i % 6];
      if (key === "sunset" && ["sky", "optics", "sunset", "scatter"].includes(shot))
        shot = i === 0 || i === scenes.length - 1 ? "sunset" : "scatter";
      if (
        !direct &&
        !s.shot &&
        key === "rainbow" &&
        /tetes|warna|air|cahaya/.test(s.text.toLowerCase()) &&
        !/pelangi/i.test(s.text)
      )
        shot = i === 1 && scenes.length > 3 ? "rain" : "optics";
      if (!direct && !s.shot && key === "rainbow" && i === scenes.length - 1) shot = "rainbow";
      if (key === "moon" && ["sky", "scatter"].includes(shot)) shot = "space";
      if (shot === previous.at(-1)) {
        const options = [s.shot, seq[i % seq.length], ...(reverseShots[shot] || []), key].filter(
          (x) => shots.includes(x) && x !== shot,
        );
        shot =
          options.find((x) => !previous.includes(x)) ||
          options.find((x) => x !== previous.at(-2)) ||
          options[0] ||
          shot;
      }
      // Dialogue often continues in the same place. Do not cut to an unrelated
      // diagram just because the next response does not name a location.
      if (s.turns?.length) {
        const last = previous.at(-1);
        const update = /\b(reda|cerah)\b/i.test(s.text) && ["rain", "storm"].includes(last) ? "sky" : direct;
        const place = update === "sound" && key !== "sound" && last ? null : update;
        // Ignore a stray AI location code in the middle of a conversation.
        // A spoken change of place or an explicit editor override still wins.
        const hint = shots.includes(s.shot) && s.shot;
        const supported =
          hint &&
          (!last ||
            last === hint ||
            cues.find(([id]) => id === hint)[1].test((topic + " " + s.text).toLowerCase()));
        shot = supported ? hint : hint && last ? last : place || last || key || "village";
      }
      if (shots.includes(s.override)) shot = s.override;
      previous.push(shot);
      const change = /turun|menurun|jatuh|berkurang|merosot|tenggelam/i.test(s.text) ? -1 : 1;
      const startFrame = elapsedFrames;
      elapsedFrames += s.frames || 120;
      plate = location({ ...s, shot, lastShot: previous.at(-2) }, plate);
      return { ...s, shot, topic, seed, key, change, startFrame, plate };
    });
  }
  function draw(c, style, scenes, i, t, mode = "full", cast = null) {
    const scene = scenes[i],
      { shot, seed, change, key } = scene;
    const [, , kind, b, m, l, a, font, transition] = looks[style];
    const base = "#" + b,
      mid = "#" + m,
      light = "#" + l,
      accent = "#" + a,
      white = "#fffaf0";
    const duration = scene.frames ? scene.frames / 24 : 5;
    const u = t / duration,
      T = (scene.startFrame ?? 120 * i) / 24 + t,
      n = scenes.length,
      progress = (i + u) / n;
    const track = kind === "toon" && cast ? BrekayToon.direct(scenes, cast)[i] : null;
    const skin = style.startsWith("stick-") ? style : null;
    const art = scene.art;
    if (style.startsWith("real-")) {
      BrekayReal.draw(c, style, scenes, i, t, cast, track);
      if (mode === "full") popCaption(c, scene, t, duration, "real");
      return;
    }
    if (kind === "toon") {
      const name = plateName(style, scene);
      if (art) {
        drawPlate(c, null, name, scene, i, t, T, u, track, cast?.camera, skin);
        if (skin === "stick-crt") for (let n = 0; n < 1280; n += 5) box(0, n, 720, 2, "#03172544");
        if (mode === "full") popCaption(c, scene, t, duration, skin);
        return;
      }
      if (!scene.art && (plates.has(name) || (cast?.camera === "orbit" && name))) {
        drawPlate(c, plates.get(name), name, scene, i, t, T, u, track, cast?.camera, skin);
        if (skin === "stick-crt") for (let n = 0; n < 1280; n += 5) box(0, n, 720, 2, "#03172544");
        if (mode === "full") popCaption(c, scene, t, duration, skin);
        return;
      }
    }
    const isSky = [
      "sky",
      "sunset",
      "mountain",
      "rain",
      "storm",
      "rainbow",
      "sea",
      "ice",
      "flight",
      "forest",
      "growth",
      "night",
      "road",
      "city",
    ].includes(shot);
    const compact = mode === "bg",
      Y = compact ? 650 : 464;
    function box(x, y, w, h, color, r = 0) {
      c.fillStyle = color;
      if (r) {
        c.beginPath();
        c.roundRect(x, y, w, h, r);
        c.fill();
      } else c.fillRect(x, y, w, h);
    }
    function circle(x, y, r, color) {
      c.fillStyle = color;
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.fill();
    }
    function oval(x, y, w, h, color, rot = 0) {
      c.fillStyle = color;
      c.beginPath();
      c.ellipse(x, y, w, h, rot, 0, TAU);
      c.fill();
    }
    function line(x, y, X, Y, col, width = 2) {
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(X, Y);
      c.lineWidth = width;
      c.strokeStyle = col;
      c.stroke();
    }
    function path(points, col, width = 0, close = true) {
      c.beginPath();
      c.moveTo(...points[0]);
      for (let j = 1; j < points.length; j++) c.lineTo(...points[j]);
      if (close) c.closePath();
      if (width) {
        c.lineWidth = width;
        c.strokeStyle = col;
        c.stroke();
      } else {
        c.fillStyle = col;
        c.fill();
      }
    }
    function arc(x, y, r, col, w = 2, start = 0, end = TAU) {
      c.beginPath();
      c.arc(x, y, r, start, end);
      c.lineWidth = w;
      c.strokeStyle = col;
      c.stroke();
    }
    function gradient(y1, y2, ...cols) {
      const g = c.createLinearGradient(0, y1, 0, y2);
      cols.forEach((s, j) => g.addColorStop(j / (cols.length - 1), s));
      return g;
    }
    function glow(x, y, r, color) {
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color + "93");
      g.addColorStop(1, color + "00");
      box(x - r, y - r, r * 2, r * 2, g);
    }
    function at(x, y, angle, scale, action) {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.scale(scale, scale);
      action();
      c.restore();
    }
    function label(s, x, y, size, col = white, align = "center", face = "Jakarta, sans-serif", limit = 610) {
      c.fillStyle = col;
      c.textAlign = align;
      c.font = "800 " + size + "px " + face;
      c.fillText(s, x, y, limit);
    }
    const stars = (count) => {
      for (let j = 0; j < count; j++) {
        const x = ((noise(j + seed) * 980 + T * ((j % 6) + 1)) % 980) - 120,
          y = 1000 * noise(j + 123) - 240;
        c.globalAlpha = 0.46 + 0.37 * sin(T * 2 + j);
        circle(x, y, 1 + (j % 4) * 0.52, white);
        if (j % 14 === 0) {
          line(x - 6, y, x + 6, y, white);
          line(x, y - 6, x, y + 6, white);
        }
      }
      c.globalAlpha = 1;
    };
    function birds() {
      for (let j = 0; j < 6; j++) {
        const x = ((T * 68 + j * 37 + seed) % 1050) - 130,
          y = Y - 210 + sin(j * 4 + u * 3) * 28 + 11 * j,
          dy = 8 * sin(6 * T + j);
        path(
          [
            [x - 12, y + dy],
            [x, y + 2],
            [x + 12, y + dy],
          ],
          base,
          3,
          false,
        );
      }
    }
    function cloud(x, y, k, col) {
      at(x, y, 0, k, () => {
        c.fillStyle = col;
        c.beginPath();
        c.moveTo(-105, 29);
        c.bezierCurveTo(-147, 25, -138, -7, -98, -8);
        c.bezierCurveTo(-89, -41, -60, -54, -27, -42);
        c.bezierCurveTo(10, -109, 79, -78, 80, -24);
        c.bezierCurveTo(128, -27, 147, 18, 111, 29);
        c.closePath();
        c.fill();
      });
    }
    function hills(j, level, col) {
      let arr = [[-200, 1580]];
      const d = T * (j + 1) * 5 + seed;
      for (let x = -200; x <= 920; x += 16)
        arr.push([
          x,
          level +
            sin((x + d) * 0.009 + j * 7) * 45 +
            cos((x + d) * 0.023) * 14 +
            sin((x + d) * 0.004 + j * 5) * 59,
        ]);
      arr.push([920, 1580]);
      path(arr, col);
    }

    function tree(x, y, h, col) {
      const sway = sin(T * 1.9 + x) * h * 0.045;
      line(x, y, x + sway, y - h * 0.78, col, h * 0.065);
      for (let j = 0; j < 3; j++) {
        const k = h * (0.3 - j * 0.043),
          b = y - h * (0.17 + 0.2 * j);
        path(
          [
            [x - k, b],
            [x + sway, b - h * 0.45],
            [x + k, b],
          ],
          col,
        );
      }
    }
    function skyline() {
      for (let layer = 0; layer < 3; layer++) {
        const step = 68 + 28 * layer,
          drift = T * (4 + layer * 6);
        for (let j = -4; j < 19; j++) {
          const x = j * step - (drift % step),
            h = 70 + noise(j + seed + layer * 16 + Math.floor(drift / step)) * 270;
          const y = Y + 130 + layer * 64 - h,
            w = step - 5;
          const body = mix(base, mid, 0.64 - 0.25 * layer);
          box(x, y, w, 720, body, 3);
          if (j % 3 === 0) {
            line(x + w * 0.48, y - 42, x + w * 0.48, y, body, 5);
            circle(x + w * 0.48, y - 42, 4, accent);
          }
          for (let k = 0; k < 5; k++)
            for (let f = 0; f < min(8, h / 25); f++) {
              if (noise(f * 16 + j * k + layer + 6) > 0.55)
                box(
                  x + 9 + (k * (w - 12)) / 5,
                  y + 13 + f * 24,
                  6,
                  11,
                  noise(j + f) > 0.5 ? accent + "d9" : light + "a4",
                );
            }
        }
      }
      box(-140, Y + 205, 1000, 560, base);
      for (let j = 0; j < 15; j++) {
        const x = (j * 80 - T * 160) % 1200;
        line(x, Y + 292, x + 33, Y + 292, white + "a0", 5);
      }
      for (let j = 0; j < 4; j++) {
        const x = ((T * 130 + 350 * j) % 1480) - 270;
        at(x, Y + 240 + (j % 2) * 67, 0, 0.77 + 0.19 * (j % 2), () => {
          const co = j % 2 ? accent : light;
          box(-74, -20, 148, 38, co, 10);
          path(
            [
              [-52, -20],
              [-32, -44],
              [17, -44],
              [48, -20],
            ],
            co,
          );
          path(
            [
              [-39, -22],
              [-26, -38],
              [13, -38],
              [33, -22],
            ],
            base,
          );
          for (let a of [-43, 43]) {
            circle(a, 16, 16, "#0a0b19");
            circle(a, 16, 7, white);
          }
          if (shot === "night")
            path(
              [
                [72, -12],
                [224, -35],
                [240, 33],
                [72, 0],
              ],
              "#ffe49e66",
            );
        });
      }
    }
    function sky() {
      const dusk = shot === "sunset",
        wet = ["storm", "rain"].includes(shot),
        night = shot === "night";
      const v = dusk ? 0.35 * u + 0.65 * progress : u;
      const top = night
        ? base
        : wet
          ? mix(base, mid, 0.34)
          : dusk
            ? mix(mid, base, 0.86 * v)
            : mix(mid, "#147bd5", 0.32);
      const horizon = night
        ? mid
        : wet
          ? mix(mid, light, 0.44)
          : dusk
            ? mix("#ffcc76", "#ff4c42", v)
            : mix(light, "#ffe499", 0.47);
      box(
        -200,
        -350,
        1120,
        2050,
        gradient(-65, Y + 244, top, dusk ? mix("#ef9277", "#9e4673", v) : mix(top, horizon, 0.45), horizon),
      );
      if (night || (dusk && v > 0.55)) stars(48);
      const sx = 412 + 110 * cos(seed + T * 0.14),
        sy = Y - (dusk ? 200 : 145) + (dusk ? 315 * v : sin(T * 0.32) * 34);
      if (!wet) {
        glow(sx, sy, 264, night ? light : "#ffb450");
        circle(sx, sy, night ? 65 : dusk ? 103 : 76, night ? "#fff5d2" : "#fff3b9");
        if (night) circle(sx + 23, sy - 16, 56, top);
      }
      if (shot === "rainbow") {
        const end = PI + PI * (0.18 + 0.82 * smooth(u * 1.95));
        for (let j = 0; j < 7; j++)
          arc(
            348,
            Y + 184,
            329 - j * 18,
            ["#ff4f46", "#ff9227", "#ffdb53", "#70df81", "#44c9ff", "#5654d9", "#ab6ed1"][j],
            18,
            PI,
            end,
          );
      }
      for (let j = 0; j < 8; j++) {
        const x = ((j * 193 + T * (10 + j * 2) + seed) % 1510) - 370;
        const y = Y - 380 + noise(44 + j) * 252;
        c.save();
        c.globalAlpha = wet ? 0.87 : 0.42;
        cloud(x, y, 0.46 + noise(j * 73) * (wet ? 1.25 : 0.73), wet ? mix(mid, base, j / 11) : white);
        c.restore();
      }
      if (shot === "storm") {
        const k = T % 2.15;
        if (k < 0.36) {
          c.globalAlpha = 1 - k / 0.36;
          const bolt = [
            [365, Y - 233],
            [322, Y - 105],
            [377, Y - 110],
            [312, Y + 16],
            [355, Y - 5],
            [263, Y + 140],
          ];
          path(bolt, light + "77", 30, false);
          path(bolt, white, 7, false);
          c.globalAlpha = 1;
        }
      }
      if (shot === "flight")
        at(82 + u * 580, Y - 32 - u * 200, -0.25, 0.75 + u * 0.6, () => {
          line(-245, 0, -15, 0, white + "66", 7);
          path(
            [
              [-65, -5],
              [-88, -42],
              [-59, -40],
              [-24, -8],
              [76, -8],
              [108, 3],
              [56, 14],
              [-58, 14],
            ],
            white,
          );
          path(
            [
              [17, 0],
              [-36, 47],
              [-57, 44],
              [-10, 0],
            ],
            accent,
          );
          for (let j = 0; j < 5; j++) circle(-17 + j * 16, 0, 3, base);
        });
      if (["city", "road", "night"].includes(shot)) {
        skyline();
        return;
      }
      for (let j = 0; j < 3; j++) hills(j, Y + 68 + 58 * j, mix(mid, base, 0.24 + j * 0.32));
      if (["sea", "ice", "sunset", "rainbow", "sky"].includes(shot)) {
        const yy = Y + 129;
        box(-170, yy, 1070, 980, gradient(yy, yy + 340, mix(horizon, mid, 0.6), base));
        for (let j = 0; j < 66; j++) {
          const d = noise(j + 43),
            x = ((noise(j + 36) * 1024 + T * 8) % 1024) - 134,
            y = yy + 8 + d * 293 + sin(j + 3 * T) * 5;
          line(x, y, x + 14 + 52 * d, y, light + "6b", 1 + d * 3);
        }
        for (let j = 0; j < 20; j++) {
          const dx = sin(T * 2 + j * 0.97) * 29,
            w = 28 + noise(j) * 57;
          line(sx + dx - w, yy + j * 10 + 6, sx + dx + w, yy + j * 10 + 6, horizon + "bb", 4);
        }
        if (shot === "ice") {
          const x = 350 + sin(T * 0.55) * 50,
            y = yy + 77 + sin(T * 1.7) * 10;
          path(
            [
              [x - 184, y],
              [x - 92, y - 159],
              [x - 30, y - 107],
              [x + 61, y - 194],
              [x + 187, y],
            ],
            "#f5fcff",
          );
          path(
            [
              [x + 61, y - 194],
              [x + 49, y],
              [x + 187, y],
            ],
            light,
          );
          path(
            [
              [x - 184, y],
              [x - 53, y + 166],
              [x + 70, y + 133],
              [x + 187, y],
            ],
            light + "aa",
          );
        } else if (shot === "sea" || dusk) {
          at(
            60 + ((seed + T * 21) % 610),
            yy + 22 + sin(T * 2) * 5,
            sin(T * 1.7) * 0.06,
            shot === "sea" ? 0.92 : 0.58,
            () => {
              path(
                [
                  [-86, 0],
                  [75, 0],
                  [45, 26],
                  [-58, 26],
                ],
                base,
              );
              line(-3, 0, -3, -152, base, 4);
              path(
                [
                  [4, -136],
                  [69, -9],
                  [4, -9],
                ],
                white,
              );
              path(
                [
                  [-10, -117],
                  [-71, -9],
                  [-10, -9],
                ],
                accent,
              );
            },
          );
        }
      } else {
        for (let j = 0; j < 27; j++)
          tree(
            ((j * 64 - T * 18 + 1800) % 1400) - 260,
            Y + 237 + noise(j) * 94,
            64 + noise(71 + j) * 180,
            base,
          );
        if (shot === "growth") {
          const f = smooth(u * 0.8 + 0.18 * (i % 3) + 0.15),
            ground = Y + 212;
          box(-180, ground, 1080, 840, base);
          const end = ground - 370 * f;
          for (let j = 0; j < 18; j++) {
            const x = 360 + sin(j * 0.7 + T) * 22;
            line(360, ground, x + (j - 9) * 12, ground + 64 + 32 * noise(j), accent + "8a", 3);
          }
          line(360, ground, 360, end, "#93df7b", 14);
          for (let j = 0; j < 6; j++) {
            const sign = j % 2 ? 1 : -1,
              len = (0.6 + 0.4 * sin(j * 0.2 + 2)) * smooth(2 * f - j * 0.17);
            at(360, ground - (49 + j * 43) * f, sign * (-0.5 + 0.12 * cos(T * 1.8 + j)), len + 0.01, () => {
              oval(sign * 59, 0, 74, 29, j % 2 ? "#8fdd70" : "#48ac69");
              line(0, 0, sign * 118, 0, base + "6c", 2);
            });
          }
          at(360, end, T * 0.28, 0.02 + smooth((f - 0.5) * 2), () => {
            for (let j = 0; j < 9; j++) {
              c.rotate(TAU / 9);
              oval(49, 0, 33, 17, accent);
            }
            circle(0, 0, 31, "#ffe256");
          });
        }
      }
      if (wet) {
        for (let j = 0; j < 145; j++) {
          let y = ((noise(j) * 1440 + T * (505 + (j % 3) * 145)) % 1440) - 240,
            x = noise(j + 93) * 1000 - 90 - y * 0.15;
          line(x, y, x - 4, y + 19 + (j % 12), white + "72", 1 + (j % 2));
        }
      } else if (!["flight", "growth"].includes(shot)) birds();
    }
    function aquarium() {
      box(-200, -350, 1120, 2050, gradient(0, Y + 460, light, mid, base));
      for (let j = 0; j < 7; j++) {
        const x = j * 136;
        path(
          [
            [x, -50],
            [x + 78, -50],
            [x - 144 + 30 * sin(T + j), Y + 250],
            [x - 302, Y + 250],
          ],
          white + "13",
        );
      }
      for (let j = 0; j < 24; j++) {
        const x = j * 48 - 134,
          b = Y + 400,
          h = 146 + 142 * noise(j);
        for (let k = 0; k < 6; k++) {
          const xx = x + sin(k * 0.63 + T + j) * 22,
            yy = b - (h * k) / 6;
          line(
            xx,
            yy,
            x + sin((k + 1) * 0.63 + T + j) * 22,
            b - (h * (k + 1)) / 6,
            mix(base, light, 0.28),
            8,
          );
          oval(xx + (k % 2 ? 14 : -14), yy, 27, 9, mid, k % 2 ? -0.8 : 0.8);
        }
      }
      for (let j = 0; j < 27; j++)
        arc(
          noise(j + 401) * 960 - 100,
          Y + 370 - ((T * 62 + noise(j + 22) * 980) % 980),
          3 + (j % 10),
          white + "84",
          1.7,
        );
      for (let j = 0; j < 13; j++) {
        let x = ((T * (36 + (j % 4) * 17) + noise(j) * 1230) % 1230) - 200,
          y = Y - 239 + noise(11 + j) * 449 + 13 * sin(T * 2 + j);
        const f = j % 2 ? accent : light;
        at(x, y, 0.12 * cos(T * 2 + j), 0.38 + 0.51 * noise(3 + j), () => {
          path(
            [
              [-36, 0],
              [-80, 27 + 8 * sin(6 * T)],
              [-80, -27 + 8 * sin(6 * T)],
            ],
            f,
          );
          oval(0, 0, 54, 28, f);
          circle(28, -5, 7, base);
          arc(-19, 0, 23, white + "99", 5, -1.25, 1.25);
        });
      }
      hills(1, Y + 380, base);
    }
    function orbit() {
      stars(92);
      glow(385, Y, 356, mid);
      const r = shot === "moon" ? 166 : 79;
      const x = shot === "moon" ? 360 : 210,
        y = Y - 39;
      for (let j = 0; j < 3; j++) arc(x, y, r + 39 + j * 42, light + "4b", 2);
      if (shot === "moon") {
        glow(x, y, r * 1.37, light);
        circle(x, y, r, "#f5ebd6");
        for (let j = 0; j < 29; j++) {
          const d = noise(j + 1) * 130;
          circle(x + cos(j * 2.4) * d, y + sin(j * 2.4) * d, 5 + noise(j + 7) * 17, "#6a637436");
        }
        c.save();
        c.beginPath();
        c.arc(x, y, r, 0, TAU);
        c.clip();
        circle(x + 2.1 * r * (1 - 2 * progress), y, r * 1.03, base + "ea");
        c.restore();
      } else {
        glow(x, y, 174, accent);
        circle(x, y, r, accent);
        for (let j = 0; j < 3; j++) {
          const angle = T * (0.55 - 0.115 * j) + j * 2 - 1;
          let xx = x + (160 + 77 * j) * cos(angle),
            yy = y + (144 + 77 * j) * sin(angle);
          circle(xx, yy, 24 + j * 9, j === 1 ? light : accent);
          circle(xx - 9, yy - 8, 15 + j * 8, white + "64");
          if (j === 1) {
            const a = T * 2;
            circle(xx + 57 * cos(a), yy + 57 * sin(a), 10, white);
          }
        }
      }
      for (let j = 0; j < 3; j++) {
        const x = ((T * 126 + j * 578) % 1680) - 300;
        line(x, Y - 350 + x * 0.24, x + 100, Y - 326 + x * 0.24, light + "74", 3);
      }
      hills(2, Y + 340, mix(base, mid, 0.5));
      hills(3, Y + 395, base);
    }
    function lens() {
      stars(32);
      const x = 350,
        y = Y - 50;
      if (shot === "optics") {
        const colors = ["#ff5852", "#ff9747", "#ffd64b", "#4fd49c", "#5ac6ff", "#8372ff", "#d57cfd"];
        glow(x, y, 238, light);
        path(
          [
            [x - 142, y + 115],
            [x + 129, y + 115],
            [x, y - 144],
          ],
          light + "52",
        );
        path(
          [
            [x - 142, y + 115],
            [x + 129, y + 115],
            [x, y - 144],
          ],
          white,
          4,
        );
        const yy = y + 22 + sin(T) * 25;
        line(-96, yy + 94, x - 83, yy, white, 11);
        colors.forEach((color, j) => {
          const ey = yy - 55 + 18 * j;
          line(x - 83, yy, x + 72, ey, color, 6);
          line(x + 72, ey, 875, y + (j - 3) * 117 + 22 * sin(T), color, 14);
          const f = (T * 1.1 + j * 0.11) % 1;
          circle(x + 72 + (875 - x - 72) * f, ey + (y + (j - 3) * 117 + 22 * sin(T) - ey) * f, 6, white);
        });
      } else if (shot === "scatter") {
        const sx = 79,
          sy = y - 170;
        glow(sx, sy, 168, "#ffc864");
        circle(sx, sy, 57, "#ffcf68");
        for (let j = 0; j < 44; j++) {
          const xx = 120 + noise(j + seed) * 570,
            yy = y - 190 + noise(j + 94) * 412;
          circle(xx + sin(T + j) * 13, yy + cos(T + j) * 13, 4 + (j % 7), light + "72");
        }
        for (let j = 0; j < 6; j++) {
          const dx = 201 + j * 72,
            dy = sy + (dx - sx) * 0.62;
          const phase = (T * 0.84 + j * 0.21) % 1;
          const ray = (j % 2 ? -1 : 1) * (148 + 53 * noise(j));
          line(dx, dy, dx + 64, dy + ray, "#54adff", 3);
          circle(dx + 64 * phase, dy + ray * phase, 8, "#81caff");
        }
        for (let k = -1; k <= 1; k++) {
          line(sx, sy + k * 11, 791, sy + 441 + k * 11, k === 0 ? white : "#ff9750", 5);
          let f = (T * 0.7 + k * 0.24 + 1) % 1;
          circle(sx + 712 * f, sy + 441 * f + k * 11, 7, accent);
        }
        hills(1, Y + 325, mid);
        hills(2, Y + 380, base);
      } else if (shot === "sound") {
        for (let j = 0; j < 5; j++) {
          const f = (j / 5 + 0.44 * T) % 1;
          arc(110, y, 25 + f * 528, light + "80", 3, -0.67, 0.67);
        }
        box(74, y - 55, 56, 110, accent, 13);
        path(
          [
            [120, y - 53],
            [223, y - 128],
            [223, y + 128],
            [120, y + 53],
          ],
          accent,
        );
        for (let j = 0; j < 43; j++) {
          let v = sin(T * 5 + j * 0.58) * 46 * cos(T - j * 0.34);
          line(263 + j * 9, y - v, 263 + j * 9, y + v, white, 4);
        }
      } else {
        for (let j = 0; j < 24; j++) {
          const a = j * 2.4 + T * 0.25,
            r = 254 + noise(6 + j) * 294;
          circle(x + r * cos(a), y + r * sin(a), 4 + (j % 11), light + "79");
        }
        if (/bakteri|virus|sel|tubuh|darah|otak/.test(scene.text.toLowerCase())) {
          for (let j = 0; j < 7; j++) {
            const r = j === 0 ? 0 : 240 + sin(T + j) * 30,
              xx = x + r * cos((j * TAU) / 6 + 0.19 * T),
              yy = y + r * sin((j * TAU) / 6 + 0.19 * T),
              R = j === 0 ? 115 : 49;
            circle(xx, yy, R, light + "55");
            arc(xx, yy, R, light, 3);
            circle(xx + 10 * sin(T + j), yy + 6 * cos(T), R * 0.44, accent);
            for (let k = 0; k < 6; k++)
              circle(xx + R * 0.75 * cos(k + T), yy + R * 0.75 * sin(k + T), 4, white);
          }
        } else {
          for (let j = 0; j < 3; j++)
            at(x, y, (TAU * j) / 3 + T * 0.3, 1, () => {
              c.beginPath();
              c.ellipse(0, 0, 234, 82, 0, 0, TAU);
              c.strokeStyle = light;
              c.lineWidth = 4;
              c.stroke();
              circle(234 * cos(T * 1.75), 82 * sin(T * 1.75), 18, accent);
            });
          glow(x, y, 126, light);
          circle(x, y, 49, light);
          circle(x - 18, y - 15, 17, white);
        }
      }
    }
    function detail() {
      const y = Y - 46;
      glow(360, y, 365, mid);
      if (shot === "eye") {
        at(360, y, 0, 1, () => {
          c.scale(1, 1 - 0.94 * Math.max(0, cos(2.15 * T)) ** 68);
          c.beginPath();
          c.moveTo(-275, 0);
          c.quadraticCurveTo(0, -322, 275, 0);
          c.quadraticCurveTo(0, 322, -275, 0);
          c.fillStyle = white;
          c.fill();
          const x = 56 * sin(T * 1.17);
          circle(x, 0, 133, light);
          for (let j = 0; j < 36; j++) {
            const a = (TAU * j) / 36;
            line(x + 56 * cos(a), 56 * sin(a), x + 120 * cos(a), 120 * sin(a), mid + "ac", 7);
          }
          circle(x, 0, 68 + 12 * cos(T * 2), base);
          circle(x - 34, -30, 22, white);
          circle(x + 37, 33, 8, white);
        });
        for (let j = 0; j < 9; j++) {
          let f = (T * 0.67 + j * 0.13) % 1;
          circle(320 * f, y + (j - 4) * 54 * (1 - f), 7, accent);
        }
      } else if (shot === "drop") {
        const yy = y + 62 * sin(T * 0.95);
        for (let j = 0; j < 20; j++)
          circle(30 + noise(j) * 670, (noise(j + 97) * 910 + T * 91) % 910, 4 + noise(j) * 19, light + "65");
        at(360, yy, sin(T) * 0.06, 1, () => {
          c.beginPath();
          c.moveTo(0, -247);
          c.bezierCurveTo(-56, -134, -164, -73, -164, 28);
          c.bezierCurveTo(-164, 242, 164, 242, 164, 28);
          c.bezierCurveTo(164, -73, 56, -134, 0, -247);
          c.fillStyle = gradient(-240, 190, light + "48", mid, light);
          c.fill();
          c.lineWidth = 5;
          c.strokeStyle = white;
          c.stroke();
          oval(-88, -20, 22, 53, white + "c4", 0.4);
          arc(0, 38, 114, white + "9c", 11, 0.22, 1.37);
          if (key === "rainbow" || /bias|cahaya/.test(scene.text.toLowerCase())) {
            line(-500, -110, -125, -52, white, 9);
            line(-125, -52, 131, -8, white, 7);
            for (let j = 0; j < 5; j++) {
              const col = ["#ff7054", "#ffe547", "#91eb8b", "#51b3ff", "#df91f7"][j];
              line(131, -8, -107, 87 + j * 6, col, 4);
              line(-107, 87 + j * 6, -469, 135 + j * 62, col, 6);
            }
          }
        });
      } else if (shot === "island") {
        for (let j = 0; j < 14; j++) {
          let s = [];
          for (let x = -125; x < 904; x += 13) s.push([x, y - 340 + j * 60 + 12 * sin(x * 0.02 + T + j)]);
          path(s, light + "40", 1.7, false);
        }
        const borneo = /kalimantan|borneo/i.test(scene.text + " " + scene.key + " " + scene.topic);
        const coast = borneo
          ? [
              [99, -247],
              [146, -194],
              [177, -201],
              [204, -158],
              [259, -126],
              [213, -113],
              [188, -90],
              [122, -96],
              [131, -27],
              [163, 15],
              [198, 56],
              [153, 75],
              [132, 137],
              [95, 220],
              [56, 196],
              [14, 170],
              [-43, 184],
              [-116, 171],
              [-142, 134],
              [-205, 111],
              [-241, 35],
              [-205, -15],
              [-145, -8],
              [-108, -58],
              [-50, -88],
              [9, -165],
            ]
          : Array.from({ length: 40 }, (_, j) => {
              const a = (TAU * j) / 40;
              return [cos(a) * (233 + 56 * noise(j)), sin(a) * (144 + 39 * noise(j + 34)) + 68 * cos(a)];
            });
        at(360, y, -0.05 + 0.1 * u, 0.94 + 0.15 * u, () => {
          path(coast, light + "66", 38);
          path(coast, light, 8);
          path(coast, "#438c76");
          for (let j = 0; j < 13; j++) {
            const x = noise(j + 71) * 183 - 91;
            tree(x, 72 + 53 * sin(j * 9), 50 + noise(j) * 49, "#a0d98d");
          }
          path(
            [
              [15, -75],
              [-24, -31],
              [-66, -46],
              [-123, -11],
              [-200, 29],
            ],
            light,
            6,
            false,
          );
          const f = smooth(u * 1.5);
          for (let j = 0; j < 18 * f; j++) circle(-148 + j * 15, 86 - j * 12 - 38 * sin(j * 0.15), 4, white);
          const x = -148 + 270 * f,
            h = 86 - 216 * f - 38 * sin(f * 2.7);
          circle(x, h, 11, accent);
          arc(x, h, 17 + 10 * sin(T * 3), white);
        });
      } else if (shot === "desk") {
        box(-120, y + 188, 960, 780, base);
        box(117, y - 202, 486, 322, light, 24);
        box(133, y - 186, 454, 290, base, 13);
        box(326, y + 105, 68, 69, mid);
        box(243, y + 171, 234, 18, light, 8);
        for (let j = 0; j < 7; j++)
          box(
            165,
            y - 137 + j * 32,
            (132 + noise(j) * 189) * smooth((t - j * 0.21) * 2.8),
            11,
            j % 2 ? light : accent,
            5,
          );
        at(185 + 334 * smooth(u), y + 59 * sin(T), -0.18, 1, () =>
          path(
            [
              [0, 0],
              [12, 48],
              [21, 30],
              [44, 28],
            ],
            white,
          ),
        );
      } else if (shot === "sprout") {
        box(-220, y + 37, 1200, 820, mix(base, "#a35e31", 0.49));
        for (let j = 0; j < 120; j++)
          circle(noise(j) * 762, noise(j + 432) * 595 + y + 43, noise(j + 76) * 5, accent + "54");
        oval(360, y + 52, 50, 29, accent, -0.23);
        for (let j = 0; j < 6; j++)
          line(
            360,
            y + 57,
            360 + (j - 2.5) * 57 * smooth(u * 2),
            y + 68 + 145 * smooth(u * 1.6) * noise(j + 3),
            white,
            5,
          );
        const h = 248 * smooth(u * 1.4);
        line(360, y + 48, 360, y + 48 - h, "#65d495", 13);
        for (let j of [-1, 1])
          at(360, y + 48 - h, j * (-0.5 + 0.07 * sin(T * 2)), 0.01 + smooth(u * 1.9 - 0.47), () =>
            oval(j * 74, 0, 82, 37, "#8fdb73"),
          );
      }
    }
    function village() {
      const y = Y + 52;
      box(-200, -250, 1200, 1980, gradient(0, y, mid, light));
      glow(505, y - 216, 190, accent);
      circle(505, y - 216, 69, "#fff6c9");
      for (let j = 0; j < 5; j++)
        cloud(((seed + j * 287 + T * 15) % 1310) - 320, y - 358 + 44 * j, 0.64, white + "c0");
      hills(1, y + 45, mid);
      if (shot === "volcano") {
        path(
          [
            [-42, y + 95],
            [283, y - 201],
            [430, y - 201],
            [781, y + 96],
          ],
          base,
        );
        for (let j = 0; j < 6; j++) {
          const f = smooth(u * 1.4),
            x = 292 + j * 24;
          line(x, y - 201, x + (j - 2) * 76 * f, y - 201 + 264 * f, accent, 10);
        }
        for (let j = 0; j < 35; j++) {
          const f = (u + j * 0.137) % 1;
          circle(355 + (noise(j) - 0.5) * 238 * f, y - 200 - 290 * f, 8 + 46 * f, base + "85");
        }
      } else if (shot === "canyon") {
        for (let k of [-1, 1])
          for (let j = 0; j < 5; j++) {
            let x = 360 + k * (157 + 39 * j + sin(j + T * 0.3) * 31);
            box(k === 1 ? x : x - 420, y - 290 + cos(j) * 109, 420, 811, mix(mid, base, (j + 1) * 0.19), 28);
          }
      } else {
        for (let j = 0; j < 14; j++) tree(j * 72 - 100, y + 113, 134 + 74 * noise(j), base);
        for (let j = 0; j < 4; j++)
          at(j * 218 - 12, y + 44 + 23 * sin(j), 0, 1, () => {
            box(-71, -60, 150, 153, mix(mid, base, 0.46));
            path(
              [
                [-106, -60],
                [-43, -94],
                [6, -171],
                [63, -88],
                [109, -60],
              ],
              base,
            );
            box(-41, -27, 33, 35, accent);
            box(12, -28, 46, 122, base);
          });
      }
      box(-200, y + 116, 1110, 820, base);
      if (!cast && mode !== "bg" && shot === "walk")
        at(137 + u * 456, y - 77, 0, 1, () => {
          for (let sign of [-1, 1]) {
            const phase = sign * sin(T * 7),
              x = phase * 37;
            line(0, 111, x * 0.52 + 8, 150, mid, 18);
            line(x * 0.52 + 8, 150, x, 190 - max(0, sign * cos(T * 7)) * 16, mid, 16);
            line(0, 60, -x * 1.24, 112, accent, 15);
          }
          box(-24, 39, 48, 83, accent, 18);
          circle(0, 19, 26, "#ffbc82");
          arc(0, 18, 24, base, 14, 2.63, 5.65);
          circle(12, 18, 3, base);
        });
      birds();
    }
    function desk() {
      if (shot === "coffee") {
        glow(320, Y, 307, accent);
        box(-180, Y + 130, 1080, 680, mid);
        oval(360, Y + 168, 240, 36, base + "80");
        arc(499, Y - 22, 74, white, 27);
        box(187, Y - 101, 329, 252, white, 84);
        oval(351, Y - 92, 157, 49, white);
        oval(351, Y - 92, 143, 39, "#693622");
        for (let j = 0; j < 3; j++) {
          let ps = [];
          for (let a = 0; a < 22; a++)
            ps.push([278 + j * 56 + 18 * sin(0.4 * a + T * 2 + j), Y - 119 - a * 9]);
          path(ps, white + "ae", 6, false);
        }
      } else if (shot === "market") {
        for (let j = 0; j < 9; j++) {
          const h =
            (60 + 36 * (change > 0 ? j : 8 - j) + noise(j) * 95) * (0.7 + 0.3 * smooth(2 * u - j * 0.09));
          box(76 + j * 65, Y + 171 - h, 42, h, j % 3 ? light : accent, 9);
        }
        const pos = 395 + 22 * sin(T * 2);
        glow(385, pos, 142, accent);
        at(388, pos, -0.24, 1, () => {
          circle(0, 0, 97, accent);
          arc(0, 0, 82, base, 5);
          label("Rp", 0, 17, 59, base);
        });
      } else {
        for (let j = 0; j < 14; j++)
          at(360, Y - 48, (TAU * j) / 14, 1, () => {
            const r = 162 + noise(j) * 173;
            line(0, 0, r, 0, light + "97", 4);
            line(r, 0, r + 46, 54, light + "97", 4);
            circle(r + 46, 54, 8, light);
            circle(r * ((T * 0.6 + j * 0.24) % 1), 0, 6, accent);
          });
        at(360, Y - 48, 0.07 * sin(T), 1, () => {
          box(-110, -110, 220, 220, base, 36);
          box(-93, -93, 186, 186, mid, 25);
          for (let x = -2; x <= 2; x++)
            for (let y = -2; y <= 2; y++) circle(x * 31, y * 31, 5 + 4 * sin(T * 3 + x + y), accent);
        });
      }
    }
    c.save();
    c.lineCap = "round";
    c.lineJoin = "round";
    box(0, 0, 720, 1280, base);
    const zoom = art ? 1 : 1.02 + 0.07 * (i % 2 ? 1 - u : u) + (i % 3 === 1 ? 0.107 : 0);
    const pan = art ? 0 : (i % 2 ? -1 : 1) * (u - 0.5) * 56;
    c.save();
    c.translate(360 + pan, Y);
    c.scale(zoom, zoom);
    c.translate(-360, -Y);
    box(-200, -310, 1120, 2000, gradient(-100, Y + 507, base, mix(base, mid, 0.68), base));
    if (art) BrekayArt.draw(c, scene, i, T, u, looks[style], null);
    else if (isSky) sky();
    else if (shot === "undersea") aquarium();
    else if (shot === "space" || shot === "moon") orbit();
    else if (["market", "circuit", "coffee"].includes(shot)) desk();
    else if (["island", "eye", "drop", "desk", "sprout"].includes(shot)) detail();
    else if (["volcano", "village", "walk", "canyon"].includes(shot)) village();
    else lens();
    c.restore();
    box(0, 0, 720, compact ? 609 : 235, gradient(0, compact ? 609 : 235, base + "ea", base + "00"));
    box(
      0,
      compact ? 900 : 656,
      720,
      compact ? 380 : 624,
      gradient(compact ? 900 : 656, compact ? 1255 : 984, base + "00", base + "fd"),
    );
    // Different compositions direct the stage, motion, typography and transitions.
    if (kind === "cinema") {
      box(0, 0, 720, 59, base);
      box(0, 1200, 720, 80, base);
    }
    if (["grid", "map", "terminal", "market"].includes(kind)) {
      for (let x = -62 + ((T * 7) % 62); x < 720; x += 62) line(x, 0, x, 1280, white + "24", 1);
      for (let y = 0; y < 1280; y += 62) line(0, y, 720, y, white + "24", 1);
      if (kind === "map") {
        let ps = [];
        for (let j = 0; j <= min(100, Math.round(u * 136)); j++)
          ps.push([48 + j * 6, Y + 185 - 3 * j + 74 * sin(j * 0.09)]);
        path(ps, accent, 5, false);
        const [x, y] = ps.at(-1);
        circle(x, y, 12, accent);
        arc(x, y, 19 + 9 * sin(T * 4), white);
      } else if (kind === "terminal") {
        for (let j = 0; j < 4; j++)
          label(
            (seed + 13 * j + Math.floor(t * 6)).toString(2),
            41,
            143 + j * 24,
            17,
            light,
            "left",
            "monospace",
          );
      }
    }
    if (kind === "film" || kind === "engrave" || kind === "evidence") {
      for (let y = 0; y < 1280; y += kind === "engrave" ? 7 : 5)
        line(0, y, 720, y + (kind === "engrave" ? 26 : 0), base + "35", 1);
      if (kind === "film")
        for (let j = 0; j < 18; j++)
          for (let x of [11, 690]) box(x, j * 78 - ((T * 36) % 78), 19, 34, white + "93", 5);
      if (kind === "evidence") {
        line(47, 278, 640, 629, accent, 3);
        line(640, 629, 181, 716, accent, 3);
        circle(640, 629, 9, accent);
      }
    }
    if (["journal", "lux", "paper", "cutout", "stage", "brutal"].includes(kind)) {
      const thick = kind === "brutal" || kind === "stage" ? 14 : kind === "paper" ? 23 : 4;
      const col = kind === "lux" ? accent : white;
      for (let x of [24, 696]) line(x, 38, x, 1228, col, thick);
      for (let y of [38, 1228]) line(24, y, 696, y, col, thick);
      if (kind === "cutout" || kind === "paper")
        for (let k of [0, 1])
          at(k ? 634 : 77, 106, (k ? 0.64 : -0.64) + 0.04 * sin(T), 1, () =>
            box(-71, -19, 142, 38, accent + "b3"),
          );
    }
    if (kind === "scope" || kind === "news" || kind === "timeline") {
      for (let x of [57, 663])
        for (let y of [Y - 267, Y + 246]) {
          line(x, y, x + (x === 57 ? 35 : -35), y, white + "b8", 4);
          line(x, y, x, y + (y < Y ? 35 : -35), white + "b8", 4);
        }
      if (kind === "scope") arc(360, Y, 246, white + "80", 2, T * 0.66, T * 0.66 + 1.68);
      if (kind === "timeline")
        for (let j = 0; j < 46; j++)
          line(
            62 + j * 13,
            1101,
            62 + j * 13,
            1101 + (j % 5 ? 9 : 22),
            j / 46 < progress ? accent : white,
            2,
          );
    }
    if (kind === "wave" || kind === "spectrum") {
      for (let j = 0; j < 66; j++) {
        const h = 7 + 20 * pow(0.5 + 0.5 * sin(j * 0.51 + T * 5), 2) + 13 * sin(j * 0.23 + T) ** 2;
        box(64 + j * 9, 732 - h, 5, h * (kind === "wave" ? 2 : 1), j / 66 < u ? accent : light, 2);
      }
    }
    if (kind === "bloom" || kind === "bubbles" || kind === "trails" || kind === "flow" || kind === "stage") {
      for (let j = 0; j < 12; j++) {
        const x = (j % 2 ? 709 : 12) + 38 * cos(T + j),
          y = 150 + j * 82 + 33 * sin(T * 0.91 + j);
        if (kind === "bloom") glow(x, y, 136, j % 2 ? accent : light);
        else if (kind === "bubbles" || kind === "stage") circle(x, y, 13 + j * 1.8, j % 3 ? light : accent);
        else
          for (let z = 0; z < 10; z++)
            circle(x + z * (j % 2 ? 4 : -4), y + z * 5, 5 - z * 0.4, j % 3 ? accent : light);
      }
    }
    if (kind === "tiles" || kind === "prism") {
      for (let j = 0; j < 6; j++)
        at(j % 2 ? 655 : 68, 202 + j * 98 + 25 * sin(j + T), T * 0.4 + j, 0.65 + 0.15 * cos(T + j), () => {
          if (kind === "prism") {
            path(
              [
                [-46, 0],
                [0, -55],
                [44, 0],
                [0, 52],
              ],
              accent,
            );
            path(
              [
                [0, -55],
                [44, 0],
                [0, 18],
              ],
              white,
            );
            path(
              [
                [0, 18],
                [44, 0],
                [0, 52],
              ],
              mid,
            );
          } else box(-36, -36, 72, 72, j % 3 ? light : accent, 12);
        });
    }
    const turn = scene.turns ? BrekayCast.turnAt(scene, t) : null;
    const caption = turn?.text || scene.text;
    if (["poster", "type", "news"].includes(kind)) {
      const txt = caption
        .split(/\s+/)
        .sort((s, q) => q.length - s.length)[0]
        .replace(/[.,?!]/g, "");
      at(348 + 13 * sin(T), 191, kind === "poster" ? -0.08 : 0, 1, () => {
        if (kind === "news") box(-299, -51, 300, 66, accent);
        label(
          txt.toUpperCase(),
          kind === "news" ? -281 : 0,
          0,
          kind === "news" ? 43 : 82,
          kind === "news" ? base : white,
          kind === "news" ? "left" : "center",
          "sans-serif",
          kind === "news" ? 260 : 606,
        );
      });
    }
    if (track) BrekayToon.draw(c, track, t, { skin });
    else if (cast) BrekayCast.render(c, cast.plan, i, t, cast.lead, compact);
    if (compact || mode === "cover") {
      c.restore();
      return;
    }
    if (kind === "toon") {
      c.restore();
      if (mode === "full") popCaption(c, scene, t, duration, skin);
      return;
    }
    const face = font === "serif" ? "Georgia, serif" : font === "mono" ? "monospace" : "Jakarta, sans-serif";
    const left = ["news", "journal", "terminal", "brutal", "type", "timeline", "market", "poster"].includes(
      kind,
    );
    const text = font === "bold" ? caption.toUpperCase() : caption;
    const words = text.trim().split(/\s+/);
    let size = font === "serif" ? 72 : 64,
      lines;
    for (; size >= 28; size -= 2) {
      c.font = "800 " + size + "px " + face;
      lines = [""];
      for (const word of words) {
        const next = (lines.at(-1) + " " + word).trim();
        if (c.measureText(next).width > 586 && lines.at(-1)) lines.push(word);
        else lines[lines.length - 1] = next;
      }
      if (lines.length * size < (turn ? 220 : 274)) break;
    }
    const step = size * 1.14,
      top = 945 - (lines.length - 1) * step * 0.5;
    let offset = 0;
    lines.forEach((s, j) => {
      const v = turn ? clamp((turn.elapsed + 0.07 - j * 0.023) * 6) : clamp((t - 0.08 * j) * 2.85),
        f = 1 - (1 - v) ** 4;
      c.save();
      c.globalAlpha = f;
      c.translate(left ? 67 : 360, top + j * step + (1 - f) * 49);
      if (transition === "bounce") {
        let k = 1 - 0.35 * Math.exp(-v * 5) * cos(v * 9);
        c.scale(k, k);
      }
      if (transition === "slide" || transition === "pan") c.translate((f - 1) * 118, 0);
      if (kind === "poster") c.rotate(-0.044);
      const mark =
        j === lines.length - 1 && ["paper", "journal", "news", "brutal", "cutout", "bubbles"].includes(kind);
      const w = min(c.measureText(s).width, 586);
      if (mark)
        box(
          (left ? 0 : -w / 2) - 11,
          -size * 0.88,
          (w + 22) * f,
          size * 1.12,
          accent,
          kind === "bubbles" ? 40 : 3,
        );
      if (kind === "karaoke" || kind === "type") {
        let x = left ? 0 : -w / 2;
        for (let word of s.split(" ")) {
          const current =
            Math.floor((turn ? clamp((turn.elapsed * 1000) / turn.voiceMs) : u) * words.length) === offset;
          label(word, x, current ? -6 : 0, size, current ? accent : white, "left", face, 586);
          x += c.measureText(word + " ").width;
          offset++;
        }
      } else
        label(
          s,
          0,
          0,
          size,
          mark ? base : j === lines.length - 1 ? accent : white,
          left ? "left" : "center",
          face,
          586,
        );
      c.restore();
    });
    const wipe = turn ? 0.105 : 0.34;
    const edge =
      i && t < wipe ? 1 - t / wipe : i < n - 1 && t > duration - wipe ? 1 - (duration - t) / wipe : 0;
    // A new line in the same conversation should not flash a full-screen wipe.
    const neighbor = scenes[t < wipe ? i - 1 : i + 1];
    const continuous = turn && neighbor?.turns?.length && neighbor.shot === shot;
    if (edge > 0 && !continuous && transition !== "cut") {
      const f = smooth(edge);
      if (transition === "iris" || transition === "bounce") circle(360, Y, 925 * f, accent);
      else if (transition === "split") {
        box(0, 0, 360 * f, 1280, accent);
        box(720 - 360 * f, 0, 360 * f, 1280, accent);
      } else if (transition === "dissolve" || transition === "pan") {
        c.globalAlpha = f;
        box(0, 0, 720, 1280, base);
      } else if (transition === "page") box(0, t < wipe ? -1280 * (1 - f) : 1280 * (1 - f), 720, 1281, white);
      else box(t < wipe ? -720 * (1 - f) : 720 * (1 - f), 0, 721, 1280, accent);
    }
    c.restore();
  }
  return { looks, draw, plan, shots, plateName, prepare, needed };
})();
