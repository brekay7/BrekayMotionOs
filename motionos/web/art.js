// Original layered scenery. The director can name layers and change the
// composition, never send code, paths, image URLs or custom drawing commands.
globalThis.BrekayArt = (() => {
  const settings = "coast ocean reef highlands valley forest city village interior studio space".split(" ");
  const pieces =
    "stupa temple arch wall mosque monas pagoda house tower skyline bridge train windmill rocket planet moon satellite mountain volcano island palm pine tree bamboo rice flower cloud rain rainbow wave boat lighthouse fish turtle coral jelly whale shell books board window lamp clock stall cup bread computer phone bulb gear chart atom heart water book ball box key coin".split(
      " ",
    );
  const lights = "dawn day sunset night storm".split(" ");
  const views = "wide close side high low".split(" ");
  const cues = [
    ["stupa", "highlands", /borobudur|stupa/],
    ["temple", "highlands", /candi|prambanan|kuil/],
    ["monas", "city", /monas|monumen nasional/],
    ["mosque", "village", /masjid|azan|salat/],
    ["pagoda", "highlands", /pagoda|vihara/],
    ["rice", "valley", /padi|sawah|terasering/],
    ["volcano", "highlands", /letusan|meletus|vulkan|gunung (api|berapi)|merapi|lava/],
    ["mountain", "highlands", /gunung|pendaki|bukit|puncak/],
    ["coral", "reef", /terumbu|karang|menyelam|bawah laut/],
    ["turtle", "reef", /penyu|kura-kura/],
    ["whale", "ocean", /paus/],
    ["fish", "reef", /ikan|badut/],
    ["jelly", "reef", /ubur/],
    ["boat", "ocean", /kapal|perahu|nelayan|layar/],
    ["island", "coast", /pulau|raja ampat/],
    ["palm", "coast", /pantai|kelapa/],
    ["wave", "ocean", /laut|ombak|samudra/],
    ["pine", "forest", /pinus|cemara/],
    ["tree", "forest", /hutan|pohon|rimba/],
    ["flower", "valley", /bunga|tumbuhan|tanam|kebun/],
    ["train", "city", /kereta|stasiun/],
    ["bridge", "city", /jembatan/],
    ["skyline", "city", /kota|gedung|jakarta/],
    ["house", "village", /desa|kampung|rumah/],
    ["stall", "village", /warung|jual|pasar|gerobak|bakso/],
    ["cup", "interior", /teh|kopi|cangkir/],
    ["books", "interior", /perpustakaan|sekolah|belajar/],
    ["book", "studio", /buku/],
    ["phone", "studio", /ponsel|telepon|\bhp\b/],
    ["computer", "interior", /komputer|laptop/],
    ["coin", "studio", /uang|rupiah|tabung|ekonomi/],
    ["moon", "space", /bulan|sabit/],
    ["rocket", "space", /roket/],
    ["planet", "space", /antariksa|planet|bumi|galaksi|angkasa/],
    ["rainbow", "valley", /pelangi/],
    ["rain", "valley", /hujan|gerimis/],
    ["cloud", "valley", /awan|langit/],
    ["ball", "valley", /bola/],
    ["key", "interior", /kunci/],
    ["water", "studio", /tetes|air/],
    ["atom", "studio", /sains|atom|ilmu/],
  ];
  const defaults = {
    coast: ["island", "boat", "palm"],
    ocean: ["boat", "island", "wave"],
    reef: ["fish", "coral", "shell"],
    highlands: ["mountain", "pine", "tree"],
    valley: ["rice", "house", "tree"],
    forest: ["tree", "pine", "bamboo"],
    city: ["skyline", "tower", "house"],
    village: ["house", "tree", "stall"],
    interior: ["window", "books", "lamp"],
    studio: ["bulb", "gear", "book"],
    space: ["planet", "moon", "satellite"],
  };
  function draft(topic, scenes, proposals = []) {
    let last,
      previous,
      visits = new Map();
    const seen = new Map();
    const find = (text) => cues.find((row) => row[2].test(text.toLowerCase()));
    const root = find(topic);
    for (const [i, s] of scenes.entries()) {
      if (s.override) {
        last = null;
        previous = null;
        continue;
      }
      if (s.art) {
        last = s.art.place;
        previous = s.art;
        continue;
      }
      const input = proposals[i] || {};
      const clue = find(s.text);
      const place = settings.includes(input.place) ? input.place : clue?.[1] || last || root?.[1] || "studio";
      const count = visits.get(place) || 0;
      visits.set(place, count + 1);
      const items = defaults[place];
      const fallback =
        clue?.[1] === place
          ? clue[0]
          : last === place && previous
            ? previous.hero
            : root?.[1] === place
              ? root[0]
              : items[0];
      const hero =
        /stupa/i.test(s.text) && place === "highlands"
          ? "stupa"
          : pieces.includes(input.hero)
            ? input.hero
            : fallback;
      const sides = [
        ...new Set([input.left, input.right, ...items].filter((k) => pieces.includes(k) && k !== hero)),
      ];
      if (/borobudur/i.test(topic) && place === "highlands") {
        for (let n = 0; n < 2; n++)
          if (["pagoda", "mosque", "tower", "monas"].includes(sides[n])) sides[n] = n ? "mountain" : "tree";
      }
      let view = views.includes(input.view) ? input.view : views[count % views.length];
      const light = lights.includes(input.light)
        ? input.light
        : /malam/i.test(s.text)
          ? "night"
          : /senja|sore/i.test(s.text)
            ? "sunset"
            : /hujan|badai/i.test(s.text)
              ? "storm"
              : last === place
                ? previous?.light
                : "day";
      // Keep the setting intact. Reuse the least recent setup only after
      // exhausting the other views of these same landmarks in this light.
      const key = [place, hero, ...sides.slice(0, 2), light].join("/");
      const rank = (v) =>
        previous?.place === place && previous.view === v ? Infinity : (seen.get(key + "/" + v) ?? -1);
      view = views.reduce((best, v) => (rank(v) < rank(best) ? v : best), view);
      seen.set(key + "/" + view, i);
      const hash = [topic, s.text, i, hero, input.title]
        .join("|")
        .split("")
        .reduce((a, ch) => (Math.imul(a, 31) + ch.charCodeAt(0)) >>> 0, 19);
      s.art = {
        place,
        hero,
        left: sides[0],
        right: sides[1],
        view,
        light,
        seed: hash % 16381,
        title: input.title || s.text.slice(0, 55),
        source: input.source || 0,
        before: input.before,
        after: input.after,
        desc: input.desc || s.text,
      };
      last = place;
      previous = s.art;
    }
    return scenes;
  }

  // The action layer owns animated props. A ball that travels from one
  // character to the other must never also float in the background.
  function scenery(art, track) {
    if (!art || !track?.people.length) return art;
    const props = new Set(track.beats.flatMap((b) => [b.item, b.before?.item, b.after?.item]));
    if (props.has("snack")) props.add("bread");
    const slots = ["hero", "left", "right"];
    if (!slots.some((key) => props.has(art[key]))) return art;
    const choices = [
      ...new Set([...slots.map((key) => art[key]), ...defaults[art.place], "window", "lamp"]),
    ].filter((name) => !props.has(name));
    return { ...art, hero: choices[0], left: choices[1], right: choices[2] };
  }

  function draw(c, scene, i, t, u, look, cam, skin) {
    const a = scene.art;
    const { place, view, light, hero } = a;
    const { sin, cos, PI } = Math,
      tau = 2 * PI;
    const noise = (n) => {
      const x = sin(n * 91.23 + a.seed * 17.7) * 43254;
      return x - Math.floor(x);
    };
    const ease = (v) => {
      const k = Math.min(1, Math.max(0, v));
      return k * k * (3 - 2 * k);
    };
    const progress = ease((u - 0.13) / 0.58);
    const night = light === "night" || place === "space",
      reef = place === "reef",
      indoor = place === "interior";
    const sky = reef
      ? ["#0aaebe", "#07547d", "#10274f"]
      : night
        ? ["#141540", "#454983", "#f69988"]
        : light === "dawn"
          ? ["#8377b5", "#ffb173", "#ffedb4"]
          : light === "sunset"
            ? ["#42366b", "#f37658", "#ffd390"]
            : light === "storm"
              ? ["#2b4261", "#7797a3", "#afc1be"]
              : ["#439eda", "#8cd6ee", "#ffebc6"];
    const ink = night ? "#18132d" : "#25354a",
      leaf = night ? "#24535a" : "#187e65",
      mint = night ? "#45978b" : "#84c64e",
      gold = "#ffb932",
      ivory = "#fff1cc",
      red = "#de5643";
    const style = look?.[2],
      tone = look ? "#" + look[3] : ink,
      accent = look ? "#" + look[6] : gold;
    const lineArt = skin === "stick-board";
    let pen = false;
    const strokes = [];
    function trace(points) {
      const { a, b, c: y, d, e, f } = c.getTransform();
      const path = points.map(([x, v]) => [a * x + y * v + e, b * x + d * v + f]);
      strokes.push(path);
    }
    function write() {
      const len = (q, p) => Math.hypot(q[0] - p[0], q[1] - p[1]);
      let total = 0;
      for (const path of strokes) for (let j = 1; j < path.length; j++) total += len(path[j - 1], path[j]);
      let remaining = total * ease(u / 0.81);
      const scale = Math.abs(c.getTransform().a);
      c.save();
      c.resetTransform();
      let tip;
      for (const path of strokes) {
        const out = [path[0]];
        for (let j = 1; j < path.length; j++) {
          const p = path[j - 1],
            q = path[j],
            length = len(q, p);
          const z = Math.min(1, remaining / (length || 1));
          tip = [p[0] + (q[0] - p[0]) * z, p[1] + (q[1] - p[1]) * z];
          out.push(tip);
          remaining -= length;
          if (remaining <= 0) break;
        }
        poly(null, out, "#211c24", scale * 4);
        if (remaining <= 0) break;
      }
      if (tip && u < 0.81) {
        c.translate(...tip);
        c.scale(scale, scale);
        c.rotate(-0.88);
        poly(
          "#ffc348",
          [
            [0, 0],
            [13, -20],
            [13, -101],
            [-13, -101],
            [-13, -20],
          ],
          ink,
          3,
        );
        box(-13, -102, 26, 17, red, 5);
        poly(ink, [
          [0, 0],
          [6, -11],
          [-6, -11],
        ]);
      }
      c.restore();
    }
    const gradient = (y, h, ...colors) => {
      const g = c.createLinearGradient(0, y, 0, y + h);
      colors.forEach((v, j) => g.addColorStop(j / (colors.length - 1), v));
      return g;
    };
    const fill = (f, stroke, w = 2) => {
      if (f) {
        c.fillStyle = f;
        c.fill();
      }
      if (stroke) {
        c.strokeStyle = stroke;
        c.lineWidth = w;
        c.stroke();
      }
    };
    const box = (x, y, w, h, f, r = 0) => {
      if (pen)
        return trace([
          [x, y],
          [x + w, y],
          [x + w, y + h],
          [x, y + h],
          [x, y],
        ]);
      c.beginPath();
      c.roundRect(x, y, w, h, r);
      fill(f);
    };
    const oval = (x, y, rx, ry, f, stroke, w) => {
      if (pen)
        return trace(
          Array.from({ length: 29 }, (_, j) => [x + rx * cos((j * tau) / 28), y + ry * sin((j * tau) / 28)]),
        );
      c.beginPath();
      c.ellipse(x, y, rx, ry, 0, 0, tau);
      fill(f, stroke, w);
    };
    const poly = (f, pts, stroke, w) => {
      if (pen) return trace(f ? [...pts, pts[0]] : pts);
      c.beginPath();
      c.moveTo(...pts[0]);
      for (const p of pts.slice(1)) c.lineTo(...p);
      if (f) c.closePath();
      fill(f, stroke, w);
    };
    const line = (s, w, ...pts) => poly(null, pts, s, w);
    const at = (x, y, s, fn, r = 0) => {
      c.save();
      c.translate(x, y);
      c.rotate(r);
      c.scale(s, s);
      fn();
      c.restore();
    };
    const stone = ["#4a4956", "#7c706b", "#a38a77", "#d7b58a", "#f3d8a1"];
    const square = /kotak|persegi|bujur sangkar|teras (?:ter)?atas/i.test(scene.text);
    const compare = square && /ketupat/i.test(scene.text);
    const stupa = (open = true) => {
      const [dark, , base, edge, glint] = stone;
      box(-100, -28, 200, 28, dark, 6);
      box(-92, -42, 184, 19, edge, 5);
      poly(
        base,
        [
          [-79, -42],
          [-67, -116],
          [-43, -152],
          [-24, -161],
          [24, -161],
          [43, -152],
          [67, -116],
          [79, -42],
        ],
        dark,
        4,
      );
      poly("#34283e51", [
        [24, -161],
        [43, -152],
        [67, -116],
        [79, -42],
        [15, -42],
      ]);
      if (open)
        for (let row = 0; row < 4; row++)
          for (let k = 0; k < 6 - row; k++) {
            const x = (k - (5 - row) * 0.5) * 21,
              y = -59 - row * 24;
            if (square && (!compare || (u > 0.45 && k >= 2))) {
              box(x - 6.8, y - 7, 13.6, 14, dark, 1);
              line(glint, 2, [x - 7, y + 7], [x + 7, y + 7]);
              continue;
            }
            poly(dark, [
              [x - 7, y],
              [x, y - 10],
              [x + 7, y],
              [x, y + 10],
            ]);
            line(glint, 2, [x - 6, y + 1], [x, y + 10], [x + 6, y + 1]);
          }
      for (let k = 0; k < 3; k++) box(-36 + k * 7, -170 - k * 10, 72 - k * 14, 11, k === 1 ? dark : edge, 2);
      poly(
        base,
        [
          [-16, -190],
          [-6, -252],
          [6, -252],
          [16, -190],
        ],
        dark,
        3,
      );
      line(edge, 4, [-12, -191], [-3, -250]);
    };
    function piece(id, x, y, k, j = 0) {
      const phase = t * 1.1 + j;
      at(x, y, k, () => {
        switch (id) {
          case "stupa":
            stupa();
            break;
          case "temple":
            for (let q = 0; q < 5; q++) {
              const v = 178 - q * 23;
              box(-v, -q * 27 - 30, v * 2, 32, stone[1], 3);
              box(-v, -q * 27 - 30, v * 2, 6, stone[3], 3);
              for (let b = -v + 3; b < v; b += 24) box(b, -q * 27 - 22, 18, 15, stone[0], 2);
            }
            for (const d of [-1, 1]) at(83 * d, -86, 0.39, stupa);
            at(0, -135, 0.59, () => stupa(false));
            for (let q = 0; q < 13; q++)
              box(-37 + q, -q * 10 - 10, 74 - 2 * q, 10, q % 2 ? stone[2] : stone[3]);
            break;
          case "wall":
          case "arch":
            for (let q = 0; q < 7; q++)
              for (let r = -3; r < 3; r++)
                box(r * 50 + (q % 2) * 12, -(q + 1) * 28, 49, 27, stone[1 + ((q + r + 3) % 3)], 3);
            if (id === "arch") {
              oval(0, -104, 56, 62, ink);
              box(-56, -104, 112, 104, ink);
            } else
              for (let q = -2; q <= 2; q++) {
                oval(55 * q, -112, 21, 31, stone[0]);
                oval(55 * q, -117, 15, 22, stone[3]);
              }
            break;
          case "monas":
            box(-73, -30, 146, 30, ink);
            poly(ivory, [
              [-66, -29],
              [-21, -63],
              [-11, -269],
              [11, -269],
              [21, -63],
              [66, -29],
            ]);
            box(-29, -277, 58, 16, ivory);
            poly(gold, [
              [-13, -281],
              [-16, -305],
              [0, -337],
              [4, -312],
              [15, -318],
              [14, -281],
            ]);
            break;
          case "mosque":
          case "pagoda":
          case "house":
          case "tower":
          case "skyline":
            for (let q = id === "skyline" ? -2 : 0; q <= (id === "skyline" ? 2 : 0); q++) {
              const tall = id === "tower" || id === "skyline",
                w = tall ? 75 : 190,
                h = tall ? 120 + 160 * noise(q + j * 22) : 130;
              at(q * 74, 0, 1, () => {
                box(-w / 2, -h, w, h, tall ? "#466983" : "#f2bd7b");
                box(w * 0.29, -h, w * 0.21, h, "#25203c44");
                if (id === "mosque") {
                  oval(0, -136, 82, 72, "#168876");
                  line(gold, 5, [0, -230], [0, -199]);
                  box(-99, -145, 198, 22, ivory);
                } else if (!tall) {
                  for (let r = 0; r < (id === "pagoda" ? 3 : 1); r++) {
                    const m = 120 - r * 19;
                    poly(
                      red,
                      [
                        [-m, -h - r * 55],
                        [0, -h - 88 - r * 55],
                        [m, -h - r * 55],
                      ],
                      ink,
                      5,
                    );
                  }
                }
                for (let z = -h + 17; z < -25; z += 34)
                  for (let b = -w / 2 + 12; b < w / 2 - 8; b += 27)
                    box(b, z, 15, 21, night ? gold : "#233958", 3);
                if (!tall) box(-24, -77, 48, 77, "#704735", 5);
              });
            }
            break;
          case "bridge":
          case "train":
            for (let n = -2; n <= 2; n++) {
              box(n * 114 - 9, -63, 18, 63, ink);
              box(n * 114 - 58, -78, 116, 19, ink);
            }
            if (id === "train")
              at(-160 + progress * 290, -80, 1, () => {
                for (let n = -1; n <= 1; n++) {
                  box(n * 113 - 55, -68, 110, 60, ivory, 12);
                  box(n * 113 - 55, -27, 110, 12, red);
                  for (let b = -1; b <= 1; b++) box(n * 113 + 29 * b - 11, -59, 23, 22, ink, 5);
                  for (const d of [-1, 1]) oval(n * 113 + d * 32, -6, 9, 9, ink);
                }
              });
            else
              for (const d of [-1, 1]) {
                box(d * 128 - 8, -183, 16, 119, red);
                line(red, 5, [d * 266, -78], [d * 128, -186], [0, -78]);
              }
            break;
          case "windmill":
            poly(ivory, [
              [-35, 0],
              [-18, -163],
              [18, -163],
              [35, 0],
            ]);
            for (let q = 0; q < 4; q++)
              at(
                0,
                -159,
                1,
                () => {
                  box(0, -110, 14, 110, ink);
                  box(-15, -107, 29, 78, ivory);
                },
                t * 0.5 + (q * PI) / 2,
              );
            oval(0, -159, 13, 13, red);
            break;
          case "palm":
          case "tree":
          case "pine":
          case "bamboo":
          case "flower":
            line(id === "flower" ? leaf : "#705039", 14, [0, 0], [3, -119], [-11, -207]);
            if (id === "palm" || id === "flower") {
              for (let r = 0; r < 9; r++)
                at(
                  -10,
                  -187,
                  1,
                  () => {
                    if (id === "flower") oval(36, 0, 37, 21, r % 2 ? red : "#ff9176");
                    else
                      poly(r % 2 ? leaf : mint, [
                        [0, 0],
                        [37, -24],
                        [75, -20],
                        [122, 32],
                        [77, 8],
                        [67, -2],
                        [63, 7],
                        [25, 2],
                      ]);
                  },
                  r * 0.7 + sin(t + r) * 0.057,
                );
              oval(-10, -187, 21, 21, gold);
            } else if (id === "pine") {
              for (let n = 0; n < 4; n++) {
                const w = 93 - n * 15;
                poly(n % 2 ? leaf : "#356657", [
                  [-w, -38 - n * 52],
                  [0, -173 - n * 41],
                  [w, -38 - n * 52],
                ]);
              }
            } else if (id === "bamboo") {
              for (let q = -2; q <= 2; q++)
                at(
                  25 * q,
                  0,
                  1,
                  () => {
                    for (let m = 0; m < 6; m++) {
                      box(-7, -52 * (m + 1), 14, 50, leaf);
                      oval(m % 2 ? 19 : -19, -52 * m, 22, 7, mint);
                    }
                  },
                  q * 0.14 + sin(phase) * 0.04,
                );
            } else
              for (let r = 0; r < 18; r++) {
                const xx = 140 * noise(r + j) - 70,
                  yy = -120 - noise(r + 35) * 93;
                oval(xx + sin(t + r) * 4, yy, 43, 45, r < 10 ? leaf : mint);
                oval(xx + sin(t + r) * 4 - 11, yy - 15, 17, 10, "#ffffff25");
              }
            break;
          case "mountain":
          case "volcano":
          case "island":
            poly(id === "island" ? leaf : "#566886", [
              [-198, 0],
              [-99, -105],
              [-41, -218],
              [21, -217],
              [116, -91],
              [203, 0],
            ]);
            poly(id === "island" ? mint : "#8694ae", [
              [-198, 0],
              [-99, -105],
              [-41, -218],
              [-10, -218],
              [-35, -121],
            ]);
            if (id === "volcano") {
              poly("#ff6f3b", [
                [-43, -218],
                [23, -218],
                [56, -132],
                [14, -184],
                [-28, -115],
                [-21, -188],
                [-66, -157],
              ]);
              for (let r = 0; r < 8; r++) {
                const z = (phase * 0.26 + r / 8) % 1;
                oval(sin(z * 8) * 16, -219 - 133 * z, 17 + 31 * z, 16 + 18 * z, "#e8c8ae82");
              }
            }
            if (id === "island")
              for (let r = 0; r < 25; r++) {
                const z = noise(r) * 285 - 145;
                oval(z, -170 + Math.abs(z), 29, 39, r % 3 ? leaf : mint);
              }
            break;
          case "rice":
            for (let n = 4; n >= 0; n--) {
              const y = -24 * n,
                x = 69 * sin(n + 1),
                width = 237 - n * 21;
              const edge = [];
              for (let j = -8; j <= 8; j++) edge.push([x + (width * j) / 8, y - 10 * sin(j * 0.52 + n)]);
              poly(leaf, [...edge, [x + width, y + 22], [x - width, y + 22]]);
              poly(n % 2 ? "#a0d39c" : "#d3de76", [...edge, [x + width, y - 22], [x - width, y - 22]]);
              line("#e0d567", 5, ...edge);
              for (let j = 1; j < 16; j++) {
                const [px, py] = edge[j];
                const sway = 5 * sin(phase * 1.8 + j * 0.38);
                line("#497d3c", 3, [px - 6, py - 10], [px, py], [px + sway, py - 17]);
                line("#ffc34f", 3, [px + sway, py - 17], [px + sway + 6, py - 13]);
              }
            }
            break;
          case "boat":
          case "lighthouse":
          case "wave":
            at(
              0,
              6 * sin(phase),
              1,
              () => {
                if (id === "boat") {
                  poly("#82442f", [
                    [-115, -56],
                    [115, -56],
                    [77, -9],
                    [-71, -9],
                  ]);
                  box(-102, -55, 205, 10, red);
                  line(ink, 7, [0, -223], [0, -52]);
                  poly(ivory, [
                    [-7, -215],
                    [-95, -73],
                    [-7, -73],
                  ]);
                  poly(gold, [
                    [7, -177],
                    [7, -73],
                    [92, -73],
                  ]);
                }
                if (id === "lighthouse") {
                  for (let r = 0; r < 5; r++)
                    box(-38 + r * 3, -(r + 1) * 39, 76 - r * 6, 40, r % 2 ? red : ivory);
                  box(-30, -232, 60, 35, gold);
                  poly(red, [
                    [-45, -231],
                    [0, -275],
                    [45, -231],
                  ]);
                  poly("#fffaab70", [
                    [0, -214],
                    [230, -224 + sin(t) * 36],
                    [230, -167 + sin(t) * 36],
                  ]);
                }
                for (let r = -3; r <= 3; r++)
                  line("#ddffffbb", 5, [r * 47 + sin(t) * 14, -r * 3], [r * 47 + 30 + sin(t) * 14, -r * 3]);
              },
              id === "boat" ? sin(phase) * 0.08 : 0,
            );
            break;
          case "fish":
          case "turtle":
          case "whale":
            at(
              (progress - 0.5) * 83,
              sin(phase * 1.8) * 14 - 75,
              1,
              () => {
                if (id === "turtle") {
                  oval(81, 0, 39, 28, mint);
                  for (const q of [-1, 1])
                    at(-6, q * 36, 1, () => oval(-30, 0, 63, 17, mint), q * (0.49 + sin(t * 3) * 0.35));
                  oval(-12, 0, 86, 52, leaf, ivory, 4);
                  for (let n = -1; n <= 1; n++) oval(n * 40 - 9, 0, 18, 30, "#96ac55", ink, 3);
                } else {
                  const col = id === "whale" ? "#41659a" : "#ff7137";
                  poly(
                    col,
                    [
                      [-51, 0],
                      [-138, -51 + sin(t * 7) * 14],
                      [-124, 4],
                      [-138, 50 + sin(t * 7) * 14],
                    ],
                    ink,
                    5,
                  );
                  oval(0, 0, 101, 58, col, ink, 5);
                  oval(21, 28, 72, 23, id === "whale" ? "#a1dce4" : "#ffc45b");
                  if (id === "fish")
                    for (const q of [-1, 1]) {
                      const z = q * 37;
                      line(ink, 24, [z, -46], [z - 10, 0], [z, 46]);
                      line(ivory, 16, [z, -46], [z - 10, 0], [z, 46]);
                    }
                  oval(-24, 10, 25, 16, col, ink, 4);
                }
                oval(69, -10, 11, 12, ink, ivory, 3);
                oval(72, -13, 3, 3, "#ffffff");
                line(ink, 3, [76, 12], [87, 16], [96, 10]);
              },
              sin(t * 2) * 0.06,
            );
            break;
          case "coral":
            for (let r = -3; r <= 3; r++) {
              const d = r * 30,
                f = -142 + 45 * noise(r);
              line(r % 2 ? red : "#ff8c73", 17, [0, 0], [d * 0.85, -74], [d + 5 * sin(t + r), f]);
              line("#ffb68d", 10, [d * 0.88, -81], [d + 23, -100], [d + 24, -130]);
            }
            break;
          case "jelly":
            for (let r = -3; r <= 3; r++)
              line(
                "#ffb3d7",
                5,
                [r * 18, -159],
                [r * 17 + 15 * sin(phase), -73],
                [r * 14 - 17 * sin(phase), -14],
              );
            oval(0, -161, 76, 54, "#f695cd");
            oval(-22, -184, 29, 11, "#fff2e9");
            break;
          case "shell":
            for (let r = -3; r <= 3; r++)
              at(0, 0, 1, () => oval(0, -65, 18, 65, r % 2 ? ivory : "#ffbc99"), r * 0.31);
            break;
          case "planet":
          case "moon":
          case "ball":
          case "coin":
          case "clock":
            at(
              0,
              -103,
              1,
              () => {
                const col = id === "planet" ? "#40b9e6" : id === "coin" ? gold : ivory;
                oval(0, 0, 96, 96, col, ink, 5);
                if (id === "planet") {
                  for (let n = 0; n < 7; n++) {
                    const z = cos(n * 3.4 + t * 0.32);
                    oval(z * 54, n * 18 - 56, 28, 18, mint);
                  }
                  oval(0, 0, 142, 33, null, "#ffcf80", 10);
                }
                if (id === "moon") {
                  for (let n = 0; n < 16; n++) {
                    const r = noise(n) * 16 + 3;
                    oval(67 * cos(n * 4) * noise(n + 4), 67 * sin(n * 4) * noise(n + 12), r, r, "#bba58777");
                  }
                }
                if (id === "coin") {
                  oval(0, 0, 74, 74, null, "#ffe181", 8);
                  poly("#ffeab1", [
                    [0, -51],
                    [15, -15],
                    [54, 0],
                    [18, 13],
                    [0, 56],
                    [-17, 14],
                    [-47, 0],
                    [-14, -13],
                  ]);
                }
                if (id === "ball")
                  for (let n = 0; n < 6; n++)
                    oval(
                      sin(t + n * 1.257) * (n === 5 ? 0 : 73),
                      cos(t + n * 1.257) * (n === 5 ? 0 : 73),
                      18,
                      19,
                      ink,
                    );
                if (id === "clock") {
                  for (let n = 0; n < 12; n++)
                    oval(cos((n * PI) / 6) * 82, sin((n * PI) / 6) * 82, 4, 4, ink);
                  line(ink, 8, [-43, -12], [0, 0], [68 * sin(t * 1.5), -68 * cos(t * 1.5)]);
                }
              },
              id === "planet" ? -0.28 : 0,
            );
            break;
          case "rocket":
          case "satellite":
            at(
              0,
              -progress * 65,
              1,
              () => {
                if (id === "satellite")
                  for (const side of [-1, 1]) {
                    box(side * 99 - 58, -175, 116, 99, "#29649b");
                    for (let r = 0; r < 5; r++) box(side * 99 - 48 + r * 24, -175, 3, 99, ivory);
                  }
                else {
                  poly(red, [
                    [-71, -5],
                    [-55, -77],
                    [0, -125],
                    [55, -77],
                    [71, -5],
                    [0, -42],
                  ]);
                  oval(0, -3, 17, 32 + 8 * sin(t * 22), gold);
                }
                box(-43, -224, 86, 187, ivory, 40);
                poly(red, [
                  [-42, -194],
                  [0, -262],
                  [42, -194],
                ]);
                oval(0, -140, 24, 24, "#368dae", ink, 6);
              },
              0.45,
            );
            break;
          case "window":
          case "board":
          case "books":
          case "computer":
          case "phone":
          case "book":
            if (id === "book") {
              for (const d of [-1, 1]) {
                const w = 50 + progress * 65;
                poly(
                  ivory,
                  [
                    [0, -149],
                    [d * w, -179],
                    [d * w, -28],
                    [0, 0],
                  ],
                  ink,
                  5,
                );
                for (let r = 0; r < 5; r++)
                  line("#bd9c83", 4, [d * 17, -109 + 17 * r], [d * (w - 12), -128 + 17 * r]);
              }
            } else if (id === "books") {
              box(-147, -247, 294, 247, "#945841", 7);
              for (let r = 0; r < 3; r++)
                for (let n = 0; n < 12; n++) {
                  const h = 36 + 32 * noise(n + r * 23);
                  box(
                    n * 22 - 131,
                    -13 - r * 79 - h,
                    20,
                    h,
                    [red, ivory, gold, "#35a197", "#355e80"][(n + 2 * r) % 5],
                    3,
                  );
                  box(n * 22 - 129, -29 - r * 79, 16, 4, "#ffffff8f");
                }
            } else {
              const w = id === "phone" ? 62 : 150;
              box(-w, -220, w * 2, 198, ink, 15);
              box(
                10 - w,
                -208,
                w * 2 - 20,
                168,
                id === "window" ? "#88dbea" : id === "board" ? leaf : "#427498",
                7,
              );
              if (id === "window") {
                oval(69, -163, 29, 29, ivory);
                box(-5, -215, 10, 177, ivory);
                box(-145, -117, 290, 9, ivory);
              } else
                for (let r = 0; r < 4; r++)
                  box(
                    -w + 25,
                    -179 + 31 * r,
                    (w * 2 - 50) * ease(u * 3 - r * 0.31),
                    8,
                    r === 1 ? gold : ivory,
                    4,
                  );
              if (id === "computer") {
                box(-31, -34, 62, 31, ink);
                box(-87, -8, 174, 12, ink, 4);
              }
            }
            break;
          case "stall":
            box(-144, -95, 288, 95, "#17917f", 5);
            box(-154, -111, 308, 25, gold, 4);
            for (let d of [-1, 1]) box(d * 129 - 6, -234, 12, 154, "#935634");
            for (let q = 0; q < 10; q++) box(-161 + q * 32, -249, 33, 57, q % 2 ? ivory : red, 8);
            for (let q = -3; q <= 3; q++) {
              box(q * 32 - 13, -154, 25, 45, ivory, 5);
              box(q * 32 - 14, -161, 28, 12, q % 2 ? red : gold, 4);
            }
            break;
          case "bread":
            box(-107, -92, 214, 92, "#d78b47", 42);
            for (let r = -1; r <= 1; r++) line("#ffda8a", 13, [r * 45 + 18, -83], [r * 45 - 5, -44]);
            break;
          case "cup":
            oval(83, -82, 49, 42, null, ivory, 14);
            box(-91, -146, 182, 136, ivory, 33);
            oval(0, -140, 90, 24, "#704333", ivory, 9);
            for (let n = -1; n <= 1; n++)
              line("#ffebd499", 8, [44 * n, -174], [44 * n + sin(phase) * 13, -210], [44 * n, -244]);
            break;
          case "box":
            box(-102, -157, 204, 157, "#e5a46a", 5);
            box(-20, -157, 40, 157, "#fee7af");
            box(-110, -174 - 48 * progress, 220, 36, "#be7147", 7);
            break;
          case "key":
            oval(-64, -80, 49, 49, null, gold, 22);
            line(gold, 23, [-13, -80], [104, -80], [104, -53]);
            line(gold, 19, [66, -80], [66, -53]);
            break;
          case "rainbow":
            for (let r = 0; r < 6; r++) {
              c.beginPath();
              c.arc(0, -29, 161 - 14 * r, PI, PI * 2);
              fill(null, ["#e84c53", "#f98d3a", "#ffdf67", "#62cc79", "#47b6ee", "#8757b3"][r], 15);
            }
            break;
          case "cloud":
          case "rain":
            for (let r = -2; r <= 2; r++) oval(r * 44, -163 + 8 * r * r, 54, 44, ivory);
            if (id === "rain")
              for (let r = 0; r < 21; r++) {
                const h = -88 + ((r * 42 + t * 95) % 107);
                line("#7cdfef", 5, [r * 11 - 110, h], [r * 11 - 116, h + 22]);
              }
            break;
          case "water":
            poly("#79dafa", [
              [0, -238],
              [64, -98],
              [-64, -98],
            ]);
            oval(0, -73, 68, 68, "#79dafa");
            oval(-30, -80, 13, 24, "#cdffff");
            break;
          case "lamp":
          case "bulb":
            if (id === "bulb") {
              oval(0, -130, 86, 86, "#ffe778");
              box(-35, -69, 70, 52, ink, 11);
              line(red, 5, [-21, -134], [0, -62], [21, -134]);
            } else {
              box(-9, -175, 18, 166, ink);
              box(-60, -14, 120, 14, ink, 7);
              poly(gold, [
                [-77, -116],
                [-36, -209],
                [36, -209],
                [77, -116],
              ]);
            }
            for (let n = 0; n < 7; n++)
              at(0, -136, 1, () => line("#ffdc79", 7, [0, -102], [0, -103 - 27 * progress]), (n - 3) * 0.64);
            break;
          case "gear":
            at(
              0,
              -108,
              1,
              () => {
                for (let r = 0; r < 9; r++)
                  at(0, 0, 1, () => box(-18, -101, 36, 54, accent, 5), (r * tau) / 9);
                oval(0, 0, 76, 76, accent);
                oval(0, 0, 32, 32, ink);
              },
              t * 0.63,
            );
            break;
          case "chart":
            for (let r = 0; r < 5; r++) {
              const h = (r + 1) * 40 * ease(u * 2 - r * 0.17);
              box(-118 + 47 * r, -h, 39, h, r === 4 ? gold : "#73e4df", 4);
            }
            break;
          case "heart":
            oval(-46, -137, 58, 58, red);
            oval(46, -137, 58, 58, red);
            poly(red, [
              [-93, -103],
              [93, -103],
              [0, -4],
            ]);
            break;
          case "atom":
            for (let r = 0; r < 3; r++)
              at(
                0,
                -114,
                1,
                () => {
                  oval(0, 0, 137, 44, null, ivory, 5);
                  oval(137 * cos(phase * 2), 44 * sin(phase * 2), 12, 12, gold);
                },
                (r * PI) / 3,
              );
            oval(0, -114, 33, 33, red);
            break;
        }
      });
    }
    const focus = { wide: 1, close: 1.65, side: 1.28, high: 0.91, low: 1.37 }[view] || 1;
    const shift = cam
      ? cam.S * 330 - cam.aimX * 0.33
      : (ease(u) - 0.5) * (view === "side" ? 91 : 30) * (i % 2 ? -1 : 1);
    const y0 = look ? 566 : 481;
    const dx = view === "side" ? (i % 2 ? -119 : 119) : view === "wide" ? noise(15) * 104 - 52 : 0;
    c.save();
    c.lineJoin = "round";
    c.lineCap = "round";
    box(0, 0, 720, 1280, gradient(0, 812, ...sky));
    if (!indoor) {
      if (night)
        for (let q = 0; q < 95; q++)
          oval(noise(q) * 720, noise(82 + q) * 680, 1 + noise(q) * 2, 1.9, "#fff8c9cc");
      if (!reef && place !== "space") {
        const x = 118 + noise(2) * 493 + shift * 0.11;
        oval(x, 215, 90, 90, "#fff3b32e");
        oval(x, 215, 64, 64, ivory);
        for (let r = 0; r < 6; r++)
          piece(
            "cloud",
            noise(r) * 920 - 133 + sin(t * 0.17 + r) * 34 + shift * 0.29,
            244 + noise(r + 8) * 132,
            0.24 + noise(r) * 0.44,
            r,
          );
      }
      if (place !== "space") {
        for (let r = 0; r < 3; r++) {
          const pts = [[-150, 1300]];
          for (let x = -160; x < 901; x += 24)
            pts.push([
              x + shift * 0.22,
              y0 - 161 + r * 86 + sin(x / 181 + r * 2 + a.seed) * 60 + 32 * noise(x + r),
            ]);
          poly(reef ? ["#147598", "#0a6185", "#14496d"][r] : ["#789fa2", "#4b8780", "#3a7263"][r], [
            ...pts,
            [870, 1300],
          ]);
        }
        if (["coast", "ocean", "reef"].includes(place)) {
          if (!reef) {
            box(0, y0 - 15, 720, 870, gradient(y0, 610, "#36b0bd", "#13698c", ink));
            for (let q = 0; q < 90; q++)
              box(
                noise(q) * 800 - 50 + sin(t + q) * 20,
                y0 + noise(q + 22) * 482,
                11 + noise(q + 6) * 72,
                3,
                "#dfffff67",
                2,
              );
            if (place === "coast")
              poly("#f7ca80", [
                [0, 1300],
                [0, y0 + 255],
                [202, y0 + 184],
                [632, y0 + 245],
                [720, y0 + 226],
                [720, 1300],
              ]);
          } else {
            for (let q = 0; q < 6; q++) {
              const x = q * 176 - 180 + sin(t * 0.34 + q) * 43;
              poly("#cbffff15", [
                [x, 0],
                [x + 64, 0],
                [x + 312, 872],
                [x + 163, 872],
              ]);
            }
            for (let q = 0; q < 55; q++) {
              const r = 2 + noise(q + 5) * 7;
              oval(
                720 * noise(q) + sin(t * 1.2 + q) * 11,
                1150 - ((noise(q + 92) * 1150 + t * 47) % 1150),
                r,
                r,
                null,
                "#bbf9ff84",
                2,
              );
            }
          }
        } else {
          const urban = place === "city" || place === "village";
          box(
            0,
            y0 + 48,
            720,
            830,
            gradient(y0, 750, urban ? "#d49a6a" : "#8fbd57", urban ? "#7f6068" : leaf, ink),
          );
          poly(urban ? "#a5796d" : "#c0b26e", [
            [302 + shift, y0 + 48],
            [419 + shift, y0 + 48],
            [933, 1210],
            [-230, 1210],
          ]);
          for (let q = 0; q < 65; q++)
            box(noise(q) * 750, noise(q + 9) * 596 + y0 + 55, 4 + noise(q + 6) * 32, 4, "#fff3cf50", 3);
        }
      }
    } else {
      box(0, 0, 720, 1280, gradient(0, 760, night ? "#32415a" : "#e19560", night ? "#28263f" : "#ffdfaa"));
      for (let n = -2; n < 19; n++) box(n * 54 + shift * 0.22, 0, 4, 650, "#6b352722");
      box(0, 646, 720, 634, "#8a5145");
      box(0, 646, 720, 21, "#4d3334");
      for (let n = -6; n <= 6; n++) line("#df9d6880", 5, [360 + n * 83, 665], [360 + n * 316, 1290]);
    }
    if (place === "studio" || lineArt)
      box(0, 0, 720, 1280, lineArt ? "#fefefc" : gradient(0, 1220, tone, "#364864", tone));
    if (look && !lineArt) {
      box(0, 0, 720, 1280, tone + "63");
      box(0, 0, 720, 882, gradient(0, 882, accent + "1a", tone + "00"));
    }
    const baseScale = look ? 1.46 : 1.17;
    const level = y0 + (view === "high" ? -9 : 0);
    const before = 1 - ease((u - 0.06) / 0.28);
    const move = cam ? 0 : before;
    const wide = view === "wide" || view === "high";
    const side = wide ? 119 : 29;
    if (!lineArt) {
      piece(a.left, side + shift * 0.5 - 46 * move, level + 51, wide ? 0.84 : 1.04, 3);
      piece(a.right, 720 - side + shift * 0.7 + 66 * move, level + 86, wide ? 0.77 : 1.13, 8);
    }
    const center = 360 + dx + shift * 0.78;
    const size = focus * baseScale * (1 - 0.13 * move);
    const ground = level + 59 + (view === "close" ? 50 : 0);
    if (!reef && place !== "space" && !lineArt) oval(center, ground, 135 * size, 18 * size, "#121a392b");
    if (lineArt) {
      pen = true;
      piece(hero, 360 + dx, ground, Math.min(size, 1.38), 1);
      piece(a.left, 110, ground + 72, 0.52, 3);
      piece(a.right, 612, ground + 72, 0.52, 8);
      pen = false;
      write();
      c.restore();
      return;
    } else piece(hero, center, ground, size, 1);
    if (reef)
      for (let q = 0; q < 7; q++)
        piece(
          q % 3 ? "coral" : "shell",
          q * 130 - 31 + shift * 1.2,
          925 + noise(q + 12) * 120,
          0.46 + noise(q) * 0.86,
          q,
        );
    if (place === "forest" || place === "valley")
      for (const d of [-1, 1]) piece("bamboo", 360 + 384 * d + shift * 1.3, 975, 1.56);
    if (light === "storm" && scene.plate !== "hujan" && scene.plate !== "gerimis")
      for (let q = 0; q < 95; q++) {
        const y = (t * 709 + noise(q) * 1300) % 1300,
          x = noise(q * 67) * 740;
        line("#d7eff991", 2, [x, y], [x - 6, y + 33]);
      }
    if (skin === "stick-crt" || skin === "stick-noir") {
      const crt = skin === "stick-crt";
      c.globalCompositeOperation = "color";
      box(0, 0, 720, 1280, crt ? "#27634e" : "#d17c24");
      c.globalCompositeOperation = "source-over";
      box(0, 0, 720, 1280, crt ? "#00121bc2" : "#170b1c90");
      const haze = c.createRadialGradient(center, level - 105, 0, center, level - 105, 510);
      haze.addColorStop(0, crt ? "#6deed635" : "#ffac3545");
      haze.addColorStop(1, "#01020e8c");
      box(0, 0, 720, 1280, haze);
    }
    if (night && !lineArt) box(0, 0, 720, 1280, "#13103731");
    c.restore();
  }
  return { settings, pieces, lights, views, draft, scenery, draw };
})();
