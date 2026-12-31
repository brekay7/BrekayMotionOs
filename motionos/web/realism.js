// Brekay's lightweight renderer. The installed Three.js skill is separate and
// is not bundled with the web app. All shapes here use our 720 x 1280 stage.
globalThis.BrekayReal = (() => {
  const { sin, cos, PI, min, max, abs } = Math,
    tau = PI * 2;
  const clamp = (n) => max(0, min(1, n));
  const ease = (n) => ((n = clamp(n)), n * n * (3 - 2 * n));
  const frac = (x) => x - Math.floor(x);
  const noise = (n) => frac(sin(n * 75.764 + 4.12) * 62568.57);
  // zenith, horizon, silhouette, pavement, light, rain count, mist
  const sky = {
    pagi: ["#7daeca", "#ffe5c1", "#606a86", "#775965", "#ffe1a4", 0, 0.21],
    siang: ["#328ad4", "#ecfafa", "#48638c", "#68576c", "#fff4dc", 0, 0.11],
    sore: ["#953d52", "#ff8742", "#732832", "#7c3838", "#ffb24c", 0, 0.18],
    malam: ["#050428", "#283586", "#11113c", "#291936", "#ffaf4b", 0, 0.07],
    mendung: ["#374354", "#bac8d4", "#353852", "#353444", "#c0dcff", 0, 0.23],
    gerimis: ["#314266", "#b49da5", "#2e2743", "#282036", "#ffb565", 58, 0.18],
    hujan: ["#0b0b39", "#423675", "#10104a", "#392445", "#ffb051", 190, 0.15],
    badai: ["#05071b", "#4d597d", "#10112b", "#090b1b", "#ffac58", 300, 0.22],
    kabut: ["#607287", "#d5d5d4", "#3c425e", "#3e495d", "#ffd4a3", 0, 0.61],
  };
  const weather = Object.keys(sky);
  const moods = [
    ["badai", /badai|petir|kilat|halilintar/i],
    ["gerimis", /gerimis|rintik/i],
    ["kabut", /kabut/i],
    ["hujan", /hujan|deras|guyur/i],
    ["mendung", /mendung|awan gelap/i],
    ["malam", /malam|tengah malam|gelap gulita/i],
    ["pagi", /pagi|fajar|subuh|mentari terbit/i],
    ["sore", /sore|senja|terbenam|magri?b/i],
    ["siang", /siang|terik|cerah/i],
  ];
  function readMood(text) {
    if (/hujan(?:nya)? (?:sudah |udah |mulai )?(?:reda|berhenti)|nggak hujan|tak lagi hujan/i.test(text))
      return "mendung";
    return moods.find(([, re]) => re.test(text))?.[0];
  }
  function atmosphere(scenes, i, setting) {
    if (weather.includes(setting)) return setting;
    for (let j = i; j >= 0; j--) {
      const s = scenes[j];
      const chosen = { senja: "sore", neon: "malam" }[s.set] || (weather.includes(s.set) ? s.set : null);
      const mood = chosen || readMood(s.text);
      if (mood) return mood;
    }
    const a = scenes[i].art;
    return (
      readMood(scenes[0].topic) ||
      { storm: "hujan", day: "siang", sunset: "sore", night: "malam", dawn: "pagi" }[a?.light] ||
      "sore"
    );
  }
  function paint(c) {
    const rect = (x, y, w, h, f, r = 0) => {
      c.fillStyle = f;
      if (!r) c.fillRect(x, y, w, h);
      else {
        c.beginPath();
        c.roundRect(x, y, w, h, r);
        c.fill();
      }
    };
    function oval(x, y, w, h, f) {
      c.beginPath();
      c.ellipse(x, y, w, h, 0, 0, tau);
      c.fillStyle = f;
      c.fill();
    }
    function path(points, f, l, w = 1) {
      c.beginPath();
      c.moveTo(...points[0]);
      for (let k = 1; k < points.length; k++) c.lineTo(...points[k]);
      if (f) {
        c.closePath();
        c.fillStyle = f;
        c.fill();
      }
      if (l) {
        c.strokeStyle = l;
        c.lineWidth = w;
        c.stroke();
      }
    }
    const line = (f, w, ...pts) => path(pts, null, f, w);
    function gradient(y, h, ...colors) {
      const g = c.createLinearGradient(0, y, 0, y + h);
      colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
      return g;
    }
    function glow(x, y, r, col, alpha = 0.62) {
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, col);
      g.addColorStop(0.23, col + "78");
      g.addColorStop(1, col + "00");
      c.save();
      c.globalAlpha *= alpha;
      c.globalCompositeOperation = "screen";
      rect(x - r, y - r, 2 * r, 2 * r, g);
      c.restore();
    }
    return { rect, oval, path, line, gradient, glow };
  }
  // Cache only the current palette's scenery. Allocate matching canvases on
  // Chromium and the native Node compositor, never for individual particles.
  const buffers = new WeakMap();
  function layer(ctx, id, w, h, key, build) {
    let pool = buffers.get(ctx);
    if (!pool) buffers.set(ctx, (pool = new Map()));
    let slot = pool.get(id);
    if (!slot) {
      const img =
        typeof document !== "undefined" ? document.createElement("canvas") : new ctx.canvas.constructor(w, h);
      img.width = w;
      img.height = h;
      slot = { img, c: img.getContext("2d") };
      pool.set(id, slot);
    }
    if (build && slot.key !== key) {
      slot.c.clearRect(0, 0, w, h);
      slot.c.save();
      build(slot.c);
      slot.c.restore();
      slot.key = key;
    }
    return slot;
  }
  function skyline(c, w, palette, medan) {
    const { rect, oval, glow, gradient } = paint(c);
    const [top, edge, dark, , , rain] = palette;
    rect(0, 0, w, 735, gradient(0, 613, top, edge));
    const night = rain || palette === sky.malam;
    if (!rain && ![sky.kabut, sky.mendung].includes(palette)) {
      const y = palette === sky.siang ? 105 : palette === sky.malam ? 192 : 320;
      glow(680, y, 323, "#ffcf86");
      oval(680, y, night ? 37 : 60, night ? 37 : 60, "#fff3ca");
    }
    for (let j = 0; j < 100; j++) {
      const x = noise(j + 7) * w,
        y = noise(j * 2) * 290;
      if (night && !rain) oval(x, y, 1.3, 1.3, "#e9d8b47c");
      else oval(x, y + 45, 35 + noise(j + 5) * 125, noise(j) * 43 + 6, rain ? "#09102213" : "#fffcef14");
    }
    for (let k = 0; k < 2; k++)
      for (let x = -15; x < w; ) {
        const j = x + 98 * k,
          width = 45 + Math.ceil(noise(j) * 120);
        const roof = medan ? 360 + noise(j + 19) * 193 : -87 + k * 81 + noise(j + 19) * 319;
        rect(x, roof, width, 714 - roof, dark + (k ? "db" : "82"));
        rect(x, roof, width * 0.15, 714 - roof, "#07183635");
        rect(x + width * 0.35, roof - 20, width * 0.46, 21, dark + "95");
        if (noise(j * 4) < 0.33) {
          rect(x + 11, roof - 40, 2, 40, dark);
          oval(x + 12, roof - 41, 3, 3, "#fa7771");
        }
        for (let a = x + 13; a < x + width - 12; a += 18)
          for (let y = roof + 12; y < 603; y += 23) {
            const v = noise(a + y * 5);
            if (v < 0.25) continue;
            rect(
              a,
              y,
              11,
              12,
              night ? (v < 0.43 ? "#ffb093cf" : v < 0.67 ? "#bbecffcc" : "#848cf52b") : "#d8f9ff58",
              2,
            );
          }
        x += width + 1;
      }
    rect(0, 200, w, 523, gradient(200, 530, edge + "00", edge + "75"));
  }
  function blocks(c, medan, palette) {
    const { rect, oval, line, glow, path, gradient } = paint(c);
    const [top, , dark, , lit, rain] = palette;
    const evening = rain || palette === sky.malam || palette === sky.sore;
    const shade = evening ? "#251a2b" : "#61404a";
    const glass = evening ? "#ffb646" : "#c1f0ee";
    const arch = (x, y, w, h, f) => {
      rect(x, y, w, h, f);
      oval(x + w / 2, y, w / 2, w / 2, f);
    };
    function window(x, y, w, h, light) {
      rect(x - 6, y - 7, w + 12, h + 13, shade, 2);
      rect(x, y, w, h, gradient(y, h, light ? "#ff9933" : "#62849c", light ? "#fffac6" : "#243348"));
      rect(x + w * 0.55, y, 4, h, shade);
      rect(x, y + h * 0.34, w, 4, shade);
      rect(x - 7, y + h, w + 14, 5, "#e6b589");
      if (light) glow(x + w / 2, y + h / 2, w * 1.8, lit, 0.4);
    }
    for (let k = 0; k < 9; k++) {
      const x = k * 304 - 84,
        y = 311 + noise(k + 89) * 118;
      const facade = ["#bb674f", "#d6b48b", "#408083", "#b66a58"][k % 4];
      rect(x, y, 301, 697 - y, gradient(y, 390, facade, shade));
      rect(x, y, 301, 25, "#302437a3");
      for (let row = 0; row < 2; row++)
        for (let col = 0; col < 4; col++)
          window(x + 23 + col * 70, y + 47 + row * 101, 44, 65, evening && noise(k + col * 3 + row) > 0.44);
      rect(x - 7, y - 15, 310, 14, shade);
      rect(x - 9, y - 5, 313, 6, "#ffe4a570");
      for (let n = 0; n < 3; n++) window(x + 20 + n * 94, 561, 72, 117, n === 1 || evening);
      rect(x - 9, 518, 314, 21, shade);
      rect(x - 14, 525, 320, 4, "#ffd39692");
    }
    if (medan) {
      // A colonnade, octagonal clock tower and palms make an original square.
      const x = 1150;
      for (let j = -1; j <= 1; j += 2) {
        const a = x + j * 289 - 212;
        rect(a, 420, 424, 281, "#d9b980");
        path(
          [
            [a - 18, 420],
            [a + 38, 330],
            [a + 370, 330],
            [a + 449, 420],
          ],
          "#77393b",
        );
        rect(a - 12, 418, 446, 19, "#f4d7ab");
        for (let n = 0; n < 6; n++) {
          arch(a + 13 + n * 69, 500, 48, 57, shade);
          arch(a + 13 + n * 69, 613, 49, 77, shade);
          arch(a + 18 + n * 69, 617, 39, 73, glass);
        }
        rect(a - 9, 546, 444, 17, "#fff0c9");
      }
      rect(x - 116, 335, 232, 361, "#efdbb6");
      path(
        [
          [x - 116, 335],
          [x - 85, 293],
          [x + 85, 293],
          [x + 116, 335],
        ],
        "#d69d71",
      );
      rect(x - 79, 249, 158, 92, "#d8b38a");
      oval(x, 250, 83, 61, "#475059");
      for (let j = -2; j <= 2; j++) line("#c5975b", 4, [x, 190], [x + j * 36, 250]);
      rect(x - 8, 157, 16, 34, "#845842");
      oval(x, 152, 11, 11, "#f4c76b");
      rect(x - 93, 249, 186, 14, "#352c3c");
      for (let n = -2; n <= 2; n++) arch(x + 31 * n - 9, 291, 18, 38, shade);
      for (let j of [-110, -81, 68, 99]) rect(x + j, 356, 13, 328, "#c78f65");
      for (let y of [341, 495, 682]) rect(x - 126, y, 252, 16, "#fff0c8");
      oval(x, 425, 53, 53, shade);
      oval(x, 425, 46, 46, "#fff5cd");
      line("#553440", 6, [x - 25, 406], [x, 425], [x + 23, 398]);
      arch(x - 53, 587, 106, 102, shade);
      arch(x - 44, 590, 88, 99, glass);
      rect(x - 3, 568, 7, 121, shade);
      glow(x, 637, 155, lit, 0.65);
    }
    rect(0, 0, 2650, 705, top + (evening ? "61" : "1a"));
    rect(0, 679, 2650, 32, dark);
    if (!medan) {
      for (let i = 0; i < 9; i++) {
        rect(i * 338, 373, 27, 306, dark);
        rect(i * 338 + 10, 371, 5, 309, "#ffffff23");
      }
      rect(0, 358, 2650, 34, dark);
      rect(0, 374, 2650, 3, "#efb39b");
    }
  }
  function foliage(c, x, y, s, seed) {
    const { oval, line, path } = paint(c);
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    line("#281c29", 19, [0, 0], [12, -147], [-6, -290]);
    for (let j = -1; j <= 1; j++) line("#443029", 11, [10, -161], [59 * j, -246], [120 * j, -312]);
    for (let j = 0; j < 305; j++) {
      const d = noise(j + seed) * 152,
        a = j * 2.4;
      oval(
        cos(a) * d,
        -321 + sin(a) * d * 0.79,
        7 + noise(j) * 23,
        7 + noise(j + 300) * 13,
        ["#162831", "#334c44", "#42644b", "#6b8051", "#a1ae62"][Math.floor(noise(j + 76) * 5)],
      );
    }
    path(
      [
        [-29, 0],
        [29, 0],
        [50, -68],
        [-50, -68],
      ],
      "#573737",
    );
    c.restore();
  }
  function kiosk(c, x, y, s, palette) {
    const { rect, oval, path, line, glow, gradient } = paint(c);
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    const wood = "#54242b";
    rect(-207, -312, 414, 312, wood, 5);
    rect(-193, -302, 386, 198, gradient(-302, 198, "#44232a", "#f59341"));
    for (let j = -3; j <= 3; j++) rect(j * 59 - 10, -286, 6, 183, wood);
    for (let row = 0; row < 2; row++) {
      const y = -187 + row * 70;
      for (let j = 0; j < 14; j++) {
        const a = -174 + j * 25,
          h = 24 + noise(j + row) * 30;
        rect(a, y - h, 18, h, ["#caf0df", "#ac353c", "#f9d751", "#56798c"][j % 4], 4);
        rect(a + 5, y - h - 11, 8, 13, "#eddfab", 2);
        rect(a + 1, y - h * 0.66, 16, 9, "#fff5cd", 1);
      }
      rect(-185, y, 370, 9, wood);
      rect(-185, y, 370, 3, "#ffd681");
    }
    for (let n = 0; n < 7; n++) rect(-203, -111 + 15 * n, 407, 13, n % 2 ? "#b54826" : "#883327", 2);
    rect(-226, -118, 452, 15, "#412330", 3);
    rect(-226, -120, 452, 4, "#ffce89");
    for (let j = 0; j < 14; j++) {
      const a = j * 33 - 231,
        b = j * 29 - 203,
        col = j % 2 ? "#ffe4ae" : "#ba3034";
      path(
        [
          [b, -413],
          [b + 30, -413],
          [a + 34, -324],
          [a, -324],
        ],
        col,
      );
      rect(a, -325, 33, 31, col, 10);
      rect(a, -324, 33, 6, "#48152733");
    }
    for (let j = -1; j <= 1; j += 2) {
      line(wood, 4, [j * 144, -307], [j * 144, -270]);
      oval(j * 144, -264, 12, 13, "#fffbcb");
      glow(j * 144, -264, 152, "#ff9c29", 1);
      glow(j * 144, -264, 47, "#fff790", 1);
    }
    rect(-98, -100, 196, 73, "#1e4243", 6);
    rect(-95, -97, 190, 4, "#ebc57e");
    c.font = "800 34px Jakarta,sans-serif";
    c.textAlign = "center";
    c.fillStyle = "#ffeabd";
    c.fillText("KOPI", 0, -50);
    glow(40, -152, 250, palette[4], 0.39);
    c.restore();
  }
  function transit(c, x, y, medan, T) {
    const { rect, oval, glow } = paint(c);
    c.save();
    c.translate(x, y);
    if (medan) {
      rect(-141, -105, 255, 103, "#067a8a", 17);
      rect(54, -80, 95, 78, "#08657c", 18);
      rect(-141, -54, 283, 19, "#efb844");
      rect(-137, -106, 242, 9, "#fbf5dc", 4);
      for (let j = -3; j < 3; j++) rect(j * 38 - 15, -91, 32, 36, "#2b2537", 6);
      for (let j of [-85, 87]) {
        oval(j, -6, 23, 23, "#141327");
        oval(j, -6, 13, 13, "#8ea3ad");
        oval(j + 6 * cos(T * 18), -6 + 6 * sin(T * 18), 3, 3, "#283443");
      }
      glow(144, -39, 55, "#ffe894");
      glow(-137, -33, 56, "#ff4c25");
    } else {
      for (let n = 0; n < 3; n++) {
        const a = n * 363;
        rect(a, -71, 359, 69, "#a0b2bc", 13);
        rect(a, -58, 359, 34, "#302746");
        for (let j = 0; j < 11; j++) rect(a + j * 31 + 11, -52, 23, 20, j % 3 ? "#ffdb94" : "#ffeece", 3);
        rect(a, -21, 358, 8, "#bd3645");
        rect(a, -11, 357, 3, "#feab6d");
      }
      glow(2, -32, 103, "#ff895d");
      glow(1085, -32, 107, "#ffc54e");
    }
    c.restore();
  }
  function lamp(c, x, y, s, color) {
    const { rect, oval, glow } = paint(c);
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    rect(-16, -98, 32, 95, "#241a2b", 9);
    rect(-7, -412, 14, 407, "#221930", 6);
    rect(-4, -382, 3, 352, "#956347");
    rect(-29, -420, 58, 9, "#191423", 3);
    rect(-24, -478, 48, 61, "#fff4cf", 7);
    rect(-3, -478, 6, 61, "#6d4130");
    rect(-36, -483, 72, 11, "#241c30", 5);
    oval(0, -485, 26, 12, "#241c30");
    glow(0, -447, 168, color, 0.75);
    glow(0, -447, 73, "#ffda84", 0.93);
    c.restore();
  }
  // Pre-focus scenery once per palette instead of filtering a full HD
  // composite on every frame. The vehicle, actors and rain still move freely.
  function focusPlane(g, radius) {
    g.save();
    g.globalCompositeOperation = "copy";
    g.filter = "blur(" + radius + "px)";
    g.drawImage(g.canvas, 0, 0);
    g.restore();
  }
  function lineside(g, medan) {
    const { rect, oval } = paint(g);
    const x = medan ? 828 : 1070;
    rect(x - 10, 78, 20, 615, "#140e24");
    rect(x - 7, 78, 4, 595, "#875644");
    for (const y of [114, 174]) {
      rect(x - 74, y, 148, 10, "#231326");
      for (let j = -2; j <= 2; j++) {
        const a = x + j * 33;
        rect(a - 5, y - 20, 10, 20, "#130e24");
        oval(a, y - 17, 7, 5, "#8d7f84");
      }
      for (let i = -1; i <= 1; i++) {
        g.strokeStyle = "#050822ac";
        g.lineWidth = 2.8;
        g.beginPath();
        g.moveTo(x - 945, y + i * 16 - 69);
        g.quadraticCurveTo(x - 537, y + 58 + i * 30, x + 33 * i, y - 18);
        g.quadraticCurveTo(x + 439, y + 64 + i * 36, x + 976, y - 104);
        g.stroke();
      }
    }
  }
  function flowers(g, seed) {
    const { oval, line } = paint(g);
    for (let j = 0; j < 75; j++) {
      const x = 120 + noise(j + seed) * 190,
        y = 32 + noise(j * 3 + seed) * 137 + 0.0018 * (x - 186) ** 2;
      line("#233721", 5, [180, 238], [x, y]);
      for (let k = 0; k < 4; k++) {
        const dx = (k % 2 ? 1 : -1) * 14;
        g.fillStyle = ["#0f291f", "#31542e", "#537833", "#718640"][(j + k) % 4];
        g.beginPath();
        g.ellipse(x + dx, y + 14 + k * 19, 26, 9, dx * 0.04, 0, tau);
        g.fill();
      }
      const r = 7 + noise(3 * j) * 6;
      for (let k = 0; k < 5; k++)
        oval(
          x + cos((k * tau) / 5) * r,
          y + r * sin((k * tau) / 5),
          r * 0.83,
          r * 0.79,
          ["#ef9bba", "#e34358", "#ae5595", "#eea74b"][j % 4],
        );
      oval(x, y, 3.4, 3.4, "#ffdd79");
    }
  }
  function nearField(c, mood, dx, dz, T) {
    const pot = layer(c, "flowers", 400, 272, "flowers", (g) => {
      flowers(g, 123);
      focusPlane(g, 1.5);
    });
    c.save();
    c.globalAlpha = mood === "kabut" ? 0.61 : 0.94;
    for (const side of [-1, 1]) {
      c.save();
      c.translate(360 + side * (411 + dz * 120) + dx * 0.14, 826 + sin(T * 1.8 + side) * 3);
      c.scale(-side * 0.78, 0.8);
      c.drawImage(pot.img, -160, 0);
      c.restore();
    }
    c.restore();
  }
  // Distance is integrated over scripted steps, independent of render order.
  // Each joint of the brickwork is projected from its own depth.
  function travel(tracks, i, t) {
    let distance = 0;
    for (let a = 0; a <= i; a++) {
      const span = (tracks[a].scene.frames || 120) / 24;
      const local = a === i ? t : span;
      for (const b of tracks[a].beats) {
        if (!["walk", "run"].includes(b.move)) continue;
        const phase = ease((local / span - b.from) / (b.until - b.from));
        distance += phase * (b.until - b.from) * span * (b.move === "run" ? 4.7 : 2.6);
      }
    }
    return distance;
  }
  function street(c, main, medan, mood, scene, i, T, u, distance, dx, dz) {
    const palette = sky[mood];
    const [top, edge, dark, floor, lit, rain, haze] = palette;
    const { rect, oval, glow, gradient, line } = paint(c);
    const wet = !!rain || mood === "kabut" || mood === "malam" || mood === "sore";
    const text = (scene.text + " " + (scene.streetContext || "")).toLowerCase();
    const cafe =
      scene.glimpse ||
      /kopi|kedai|warkop|warung|makan|bakso/.test(text) ||
      scene.plate === "warung" ||
      scene.set === "warung" ||
      (!scene.streetContext && scene.art?.hero === "stall");
    const focus = medan
      ? /taman|pohon/.test(scene.text)
        ? -303
        : /toko|pasar|ruko/.test(scene.text)
          ? 344
          : 0
      : 0;
    const frame = scene.art?.view;
    const lens = 1 + dz + (frame === "close" ? 0.18 : frame === "high" ? -0.045 : frame === "low" ? 0.08 : 0);
    const eye = frame === "high" ? 476 : frame === "low" ? 582 : 532;
    const center =
      360 + dx + focus + (scene.glimpse ? 138 - 74 * ease(u) : frame === "side" ? -62 : i % 2 ? -25 : 24);
    // For camera travel use a different magnification per depth plane.
    function plane(depth, paintLayer) {
      const k = depth / (depth - (lens - 1) * 3.2);
      c.save();
      c.translate(360 + ((center - 360) * 6) / depth, eye);
      c.scale(k, k);
      c.translate(-360, -eye);
      paintLayer();
      c.restore();
    }
    const key = mood + medan;
    const far = layer(main, "sky", 1780, 760, key, (g) => {
      skyline(g, 1780, palette, medan);
      focusPlane(g, 5);
    });
    const row = layer(main, "shops", 2640, 714, key, (g) => {
      blocks(g, medan, palette);
      lineside(g, medan);
      focusPlane(g, 3.8);
    });
    rect(0, 0, 720, 1280, top);
    plane(24, () => c.drawImage(far.img, -518, -20));
    plane(11, () => {
      c.drawImage(row.img, -790, -21);
      if (!medan) {
        const train = layer(main, "train", 1232, 183, "lit", (g) => {
          transit(g, 70, 119, false, 0);
          focusPlane(g, 3.1);
        });
        c.drawImage(train.img, 880 - frac(T / 12 + 0.1) * 2320, 218);
      } else transit(c, -240 + frac(T / 10 + 0.14) * 1250, 664, true, T);
      rect(
        -290,
        0,
        1250,
        682,
        mood === "kabut"
          ? edge + "aa"
          : rain || mood === "malam"
            ? "#0e044749"
            : mood === "sore"
              ? "#fa470037"
              : edge + "21",
      );
    });
    if (haze > 0.4) rect(0, 120, 720, 564, gradient(120, 560, edge + "11", edge + "9a"));
    // Perspective brick joints converge at eye height. The road and the
    // buildings share a vanishing point as the camera follows the actor.
    const split = 670;
    rect(0, split, 720, 625, gradient(split, 610, dark, floor, top));
    const offset = distance % 2;
    for (let n = -2; n < 35; n++) {
      const y = eye + (split - eye) * Math.pow(1.091, n + offset);
      if (y < split - 14) continue;
      if (y > 1290) break;
      const h = (y - eye) * 0.091,
        scale = (y - eye) / (split - eye);
      line("#06071593", 2, [0, y], [720, y]);
      line("#ffddbc24", 1, [0, y + 2], [720, y + 2]);
      for (let k = -10; k < 11; k++) {
        const unit = (k + (n % 2) * 0.5) * 64 + dx * 0.23;
        const x = 360 + unit * scale;
        if (x < -270 || x > 890) continue;
        const next = x + 0.091 * (x - 360);
        line("#040414a8", 1.4, [x, y], [next, y + h]);
        if (noise(k + 103 * (n - 2 * Math.floor(distance / 2))) > 0.61)
          rect(x + 3, y + 3, 62 * scale, h - 4, "#ffcb9e0d", 4);
      }
    }
    const set = layer(main, "plaza", 1900, 760, key + cafe, (g) => {
      foliage(g, 499, 688, 0.89, 31);
      foliage(g, 1362, 702, 1.08, 81);
      if (cafe) kiosk(g, 1075, 711, 0.74, palette);
      else if (!medan) {
        foliage(g, 1231, 711, 0.87, 421);
        const { rect, line } = paint(g);
        rect(645, 477, 202, 15, "#345052", 4);
        rect(650, 492, 190, 12, "#ffb958", 3);
        for (const x of [660, 821]) rect(x, 498, 10, 200, "#213343");
        for (let n = 0; n < 3; n++) rect(648, 603 + 16 * n, 191, 14, "#c27845", 3);
        for (let x of [669, 807]) line("#1b2639", 9, [x, 645], [x, 698]);
      }
      if (medan) foliage(g, 1604, 717, 1.25, 16);
      for (const [x, s] of [
        [692, 1.15],
        [1250, 0.7],
        [1470, 1.1],
        [336, 1.23],
      ])
        lamp(g, x, 714, s, lit);
      if (streetLight(mood)) {
        const { glow } = paint(g);
        glow(692, 200, 235, "#ff9f47", 0.64);
        if (cafe) glow(960, 508, 170, "#ff7417", 0.67);
      }
      focusPlane(g, 2.15);
    });
    plane(6, () => c.drawImage(set.img, -590, 0));
    if (wet) {
      const mirror = layer(main, "wet", 360, 357);
      const m = mirror.c;
      m.save();
      m.setTransform(0.5, 0, 0, -0.5, 0, 357);
      m.drawImage(c.canvas, 0, 0);
      m.restore();
      c.save();
      c.globalAlpha = mood === "kabut" ? 0.15 : rain ? 0.67 : 0.39;
      for (let y = 0; y < 568; y += 4) {
        const x = sin(y * 0.29 + T * 3) * 2 + sin(y * 1.55 + T * 4) * 1.5;
        c.drawImage(mirror.img, 0, y * 0.5, 360, 2, x - 8, 713 + y, 736, 4);
      }
      c.restore();
      for (let j = 0; j < (rain ? 52 : 0); j++) {
        const x = 720 * noise(j),
          y = 725 + 530 * noise(j + 306);
        const q = frac(T * 1.6 + noise(j + 14));
        c.globalAlpha = (1 - q) * 0.37;
        c.strokeStyle = "#d2e8ff";
        c.lineWidth = 1.7;
        c.beginPath();
        c.ellipse(x, y, 4 + q * 30, 1 + q * 8, 0, 0, tau);
        c.stroke();
      }
      c.globalAlpha = 1;
    }
    if (mood === "sore" || mood === "pagi") glow(173 + dx * 0.41, 350, 501, lit, 0.61);
    if (streetLight(mood)) {
      for (const n of [0, 1, 2]) {
        const x = [95, 449, 625][n] + (center - 360) * 0.82;
        c.save();
        c.translate(x, 907);
        c.scale(0.26, 1);
        glow(0, 0, 348, n === 1 ? "#ff511b" : "#ffb749", n === 1 ? 0.36 : 0.53);
        c.restore();
      }
    }
    if (!rain && !medan) glow(518 + dx, 490, 205, "#ff9e54", 0.35);
    if (haze > 0.4) rect(0, 0, 720, 1200, gradient(0, 1030, edge + "1a", edge + "9a", edge + "0a"));
    for (let j = 0; j < 84; j++) {
      const x = noise(j * 41) * 750,
        y = noise(j + 18) * 540;
      if (y > 375) continue;
      oval(x, y, 1.7 + noise(j) * 5, 1.7 + noise(j) * 5, j % 3 ? "#fff7ce28" : "#ffc76d2e");
    }
  }
  function rainFx(c, weather, T, flash) {
    const [, , , , , count] = sky[weather];
    const { rect, line, glow } = paint(c);
    if (!count) return;
    if (flash) {
      const f = frac((T + 3.9) / 5.2);
      const burst = max(0, 1 - abs(f - 0.147) * 47) + 0.4 * max(0, 1 - abs(f - 0.191) * 65);
      if (burst > 0.01) {
        c.save();
        c.globalAlpha = burst * 0.69;
        rect(0, 0, 720, 1280, "#d3e1ff9e");
        line("#e7f4ff", 4, [110, 0], [189, 91], [150, 107], [248, 204], [218, 219], [291, 334]);
        glow(211, 133, 463, "#a6cfff");
        c.restore();
      }
      return;
    }
    c.save();
    for (let n = 0; n < 3; n++) {
      c.beginPath();
      const length = (n + 1) * (weather === "gerimis" ? 7 : 16);
      for (let k = 0; k < count; k += n + 2) {
        const y = frac(noise(k + n * 66) + (0.85 + 0.57 * n) * T) * 1400 - 82;
        const x = frac(noise(k * 31 + n) - 0.00019 * y + sin(k) * 0.007 * T) * 779 - 22;
        c.moveTo(x, y);
        c.lineTo(x - length * 0.23, y + length);
      }
      c.strokeStyle = ["#daefff49", "#bcdfff6a", "#ffe8dc54"][n];
      c.lineWidth = 0.8 + 0.57 * n;
      c.stroke();
    }
    c.restore();
  }
  // Articulated card layers share the world rig, including its hand and foot
  // targets. The warm rim always faces the key, even when the actor turns.
  const wardrobe = {
    Nara: ["#e62617", "#78090f", "#541513"],
    Arga: ["#204f9f", "#0a1e55", "#281016"],
    Alya: ["#fa972b", "#9a3017", "#861833"],
    Damar: ["#0d9d84", "#054442", "#29141a"],
    Wira: ["#993979", "#451546", "#361526"],
  };
  function card(g, v, out, solveArm, solveKnee) {
    const { c, oval, curve, line, at, grad } = g;
    const { person, dir, shoulder, hipY, stride, head, t } = v;
    const [shirt, shadow, hair] = wardrobe[person.name];
    const ink = "#1e080e",
      dark = "#120813",
      long = person.name === "Nara",
      wrap = person.name === "Alya";
    const studio = out.stage.light;
    const warm = ["sore", "hujan", "gerimis", "malam", "badai"].includes(studio);
    const edge = warm ? "#ffaf69" : "#ffe3b0";
    const cuts = (x, y, r, a, b) => {
      const glow = c.createRadialGradient(x - dir * r * 0.49, y - r * 0.63, 1, x, y, 1.21 * r);
      glow.addColorStop(0, a);
      glow.addColorStop(0.66, a);
      glow.addColorStop(1, b);
      return glow;
    };
    function canopy() {
      const k = v.open ?? 1;
      if (k < 0.01) return;
      const hand = [-104, shoulder + 46],
        tip = [-9, head[1] - 354];
      const a = 0.11 + 0.89 * ease(k);
      line("#311b32", 8, hand, tip);
      line("#d8c4bf", 3.6, hand, tip);
      const width = out.poses.length > 2 ? 146 : 201;
      at(...tip, 0.025 * sin(t * 2), a, 1, () => {
        // Project a tilted polygonal cone. Each panel has its own normal.
        const join = (j) => [width * cos((j * tau) / 12), 89 + 12 * sin((j * tau) / 12)];
        for (let j = 6; j < 12; j++) curve([[0, 0], join(j), join(j + 1)], "#100f2e", "#0c0c2e", 2);
        for (let j = 0; j < 6; j++) {
          const swatch =
            person.name === "Nara"
              ? ["#771727", "#ac1733", "#da2f2c", "#b32036", "#941838", "#660c2f"]
              : ["#101868", "#0b3294", "#0741b6", "#035bce", "#1367df", "#2584db"];
          const color = grad(0, 96, swatch[dir > 0 ? 5 - j : j], "#0a10438a");
          curve([[0, 0], join(j), join(j + 1)], swatch[dir > 0 ? 5 - j : j], "#16245c", 1.5);
          curve([[0, 0], join(j), join(j + 1)], color, null, 0);
        }
        line("#acd4ff", 1.7, [0, 0], join(dir > 0 ? 6 : 0));
        oval(0, 0, 4.3, 6, ink);
      });
    }
    function leg(sign) {
      const cycle = frac(v.phase / tau + (sign > 0 ? 0.5 : 0));
      const planted = (cycle < 0.5 ? 0.25 - cycle : -0.25 + 0.5 * ease(2 * cycle - 1)) * v.footfall;
      const lift = max(0, -sin(tau * cycle)) * v.footfall,
        kick = sign > 0 ? v.kick : 0;
      const x = sign * 39 + max(-19, min(19, (planted * v.stepX) / v.s)) * dir + 91 * kick;
      const y = -18 - lift * 40 - abs(kick) * 47 + (planted * v.stepY) / v.s;
      const hip = [sign * 37, hipY - 2],
        ankle = [x, y],
        knee = solveKnee(hip, ankle, 58, -sign);
      knee[0] = (hip[0] + x) * 0.42 + 0.16 * knee[0] + v.crouch * 16;
      const segments = [hip, knee, ankle];
      line(ink, 48, ...segments);
      line("#19111e", 38, ...segments);
      line("#382033", 7, ...segments.map(([x, y]) => [x - 13 * dir, y]));
      line(edge + "9c", 2.5, ...segments.map(([x, y]) => [x - 21 * dir, y]));
      at(x, y, 0.17 * sign * stride - 0.34 * kick, sign, 1, () => {
        curve(
          [
            [-21, 12],
            [-23, -8, -17, -15],
            [9, -15],
            [39, -12, 43, -4, 41, 13],
            [35, 18, -17, 18, -21, 12],
          ],
          grad(-13, 29, "#251422", dark),
          ink,
          5,
        );
        line("#ab715a", 2, [-18, 15], [36, 15]);
      });
    }
    function sleeve(sign) {
      const { origin, elbow, hand } = solveArm(v, sign, out);
      if (sign < 0 && v.rain) {
        hand[0] = -104;
        hand[1] = shoulder + 46;
        elbow[0] = -97;
        elbow[1] = shoulder + 83;
      }
      if (
        sign > 0 &&
        !v.target &&
        out.beat.move !== "wave" &&
        out.beat.move !== "point" &&
        v.speaking &&
        !out.traveling
      ) {
        // A presenter keeps the speaking hand close to the chest.
        hand[0] -= 48;
        hand[1] += 14;
        elbow[0] = 99 + v.lean;
        elbow[1] = shoulder + 80;
      }
      v.hands[sign > 0 ? 1 : 0] = hand;
      const shape = [origin, [...elbow, ...hand]];
      line(ink, 49, ...shape);
      line(grad(shoulder, 136, shirt, shadow), 39, ...shape);
      if (sign * dir < 0)
        line(
          edge + "ad",
          3,
          [origin[0] - 16 * dir, origin[1]],
          [elbow[0] - 21 * dir, elbow[1], hand[0] - 14 * dir, hand[1]],
        );
      oval(...hand, 20, 21, cuts(...hand, 21, person.skin, "#763023"), ink, 5);
      if (sign > 0 && v.active && out.beat.move === "point" && !v.target) {
        const finger = [hand[0] + 30, hand[1] - 8];
        line(ink, 18, hand, finger);
        line(person.skin, 9, hand, finger);
      }
    }
    function headLayer() {
      const mood = v.live ? v.mood : "calm",
        smile = mood === "happy" || mood === "excited";
      const down = mood === "sad",
        wonder = mood === "amazed",
        query = mood === "curious";
      const X = (out.poses.length > 1 ? 6 : 0) + 2 * sin(t * 1.72 + v.j),
        Y = v.lookDown * 14;
      const talk = v.speaking && !v.sip ? clamp(v.voice) : 0;
      const blink = frac((t + v.j * 1.36 + 0.45) / 3.46) > 0.958;
      const skin = cuts(0, 3, 104, person.skin, warm ? "#a5442b" : "#a65036");
      const cut = cuts(0, 0, 115, hair, "#190710");
      const border = warm ? "#ffb57a" : "#ffe7ad";
      if (wrap || long) {
        oval(-3 * dir, 3, 115, 123, border);
        oval(0, 5, 114, 121, cut, ink, 5);
      }
      if (!wrap) for (const a of [-1, 1]) oval(a * 96, 8, 17, 23, skin, ink, 5);
      oval(-3 * dir, -1, 104, 106, border);
      oval(0, 0, 102, 104, skin, ink, 5);
      if (wrap) {
        curve(
          [
            [-106, 26],
            [-131, -139, 108, -155, 107, 19],
            [84, -4, 36, -41, 0, -63],
            [-45, -29, -73, -17, -106, 26],
          ],
          cut,
          ink,
          5,
        );
      } else if (person.hair === "curls") {
        for (let n = 0; n < 12; n++) {
          const a = PI * (1 + n / 11);
          const x = 93 * cos(a),
            y = 85 * sin(a) - 13;
          oval(x, y, 22, 23, cuts(x, y, 22, "#582b22", hair), ink, 3);
          line("#fac79786", 2, [x - 14, y - 5], [x - 7, y - 22, x + 9, y - 13]);
        }
      } else {
        curve(
          [
            [-103, 6],
            [-115, -70, -64, -111, 1, -111],
            [69, -111, 112, -68, 103, 8],
            [96, -20, 89, -37, 80, -44],
            [26, -54, -35, -48, -83, -40],
            [-93, -35, -99, -18, -103, 6],
          ],
          grad(-114, 87, long ? "#893528" : "#5c291d", hair),
          ink,
          5,
        );
        line(border + "ce", 3, [-dir * 101, -26], [-dir * 82, -105, -dir * 19, -108]);
        if (person.hair === "crop")
          curve(
            [
              [61, -46],
              [22, -25, -46, -11, -84, -36],
              [-61, -62, 27, -64, 61, -46],
            ],
            hair,
            ink,
            3,
          );
      }
      if (v.rear) {
        oval(0, -2, 99, 102, cut);
        return;
      }
      at(X, Y, 0, 1, 1, () => {
        for (let sign of [-1, 1]) {
          const x = sign * 34;
          oval(x * 1.55, 29, 16, 7, "#f54a432f");
          const raised = query && sign > 0;
          const brow = -30 - (wonder ? 8 : raised ? 10 : 0) + v.nod * 3;
          const skew = down ? 7 : mood === "serious" ? -6 : 0;
          line(ink, 5, [x - sign * 17, brow - skew], [x, brow - 4, x + sign * 17, brow + skew]);
          if (person.name === "Arga") oval(x, 4, 26, 27, "#4d2c3d21", ink, 6);
          if (blink || (smile && (!v.speaking || mood === "excited")))
            line(ink, 6, [x - 12, 8], [x, -9, x + 12, 8]);
          else oval(x, 5, wonder ? 9 : 7, wonder ? 13 : 10, ink);
        }
        if (person.name === "Arga") line(ink, 5, [-8, 3], [0, 0, 8, 3]);
        if (talk > 0.09 || wonder) {
          const w = wonder ? 12 : 17 + talk * 7,
            h = 5 + (smile ? 18 : 13) * talk + (wonder ? 4 : 0);
          oval(0, 51, w, h, "#3b0912", ink, 4);
          if (talk > 0.47) oval(0, 51 + h * 0.48, w * 0.67, h * 0.31, "#ce4646");
        } else if (down || mood === "serious") line(ink, 6, [-18, 56], [0, down ? 34 : 49, 18, 56]);
        else line(ink, 6, [-21, 47], [-9, 63, 10, 63, 21, 47]);
      });
      if (warm) oval(0, 0, 99, 102, "#74090a2b");
    }
    at(v.x, v.y, 0, v.dir * v.s, v.s, () => {
      oval(0, 1, 117, 14, "#19082547");
      oval(0, 1, 87, 7, "#13091982");
      if (v.rain) canopy();
      leg(-1);
      leg(1);
      sleeve(-1);
      const bod = c.createLinearGradient(-101 * dir, 0, 101 * dir, 0);
      bod.addColorStop(0, edge);
      bod.addColorStop(0.08, shirt);
      bod.addColorStop(0.52, shirt);
      bod.addColorStop(1, shadow);
      curve(
        [
          [-83, hipY + 4],
          [-83, shoulder + 48, v.lean - 65, shoulder - 25, v.lean - 21, shoulder - 25],
          [v.lean + 32, shoulder - 25],
          [v.lean + 75, shoulder - 18, 83, shoulder + 33, 84, hipY + 4],
        ],
        bod,
        ink,
        6,
      );
      if (person.name === "Damar" || person.name === "Wira") {
        curve(
          [
            [-29 + v.lean, shoulder],
            [-26, hipY],
            [28, hipY],
            [32 + v.lean, shoulder],
          ],
          "#191627",
          ink,
          3,
        );
        line("#ffc04a", 4, [-28 + v.lean, shoulder], [0, hipY - 15], [32 + v.lean, shoulder]);
      }
      sleeve(1);
      at(...head, 0.026 * sin(t * 2.4 + v.j) + 0.085 * v.nod + 0.12 * v.lookDown, 1, 1, headLayer);
    });
  }
  // A dolly moves with the walkers. Preserve the original rig for exchanges,
  // where both hands and the prop already share the same world coordinates.
  function compose(out) {
    if (!out.traveling || out.stage.camera === "classic") return;
    const n = out.poses.length;
    const retreat = 1 - out.depth;
    for (const v of out.poses) {
      const old = v.s;
      const delta = (n === 1 ? 318 : n === 2 ? 110 : 52) * -retreat + (n === 1 ? 159 : 26);
      const offset = (v.x - 360 - delta) / (1 - 0.12 * retreat);
      v.x = 360 + offset * (1 - 0.045 * retreat) + 0.13 * delta;
      v.y = 892 - 24 * retreat;
      v.s = (old * (1 - 0.077 * retreat)) / (1 - 0.37 * retreat);
      v.stepX *= 0.16;
      v.stepY *= 0.16;
    }
  }
  function streetLight(mood) {
    return ["hujan", "badai", "malam", "gerimis", "sore"].includes(mood);
  }
  // A clipped copy of the actual feet, reflected about their contact plane.
  // Quieter reflections on the dry paving. Wind distorts each strip on water.
  function reflection(c, image, y, t, wet) {
    c.save();
    const height = min(1280 - y, wet ? 390 : 150);
    for (let j = 0; j < height; j += 12) {
      const dx = wet ? (sin(t * 4 + j * 0.7) + sin(t * 3 - j * 0.11)) * (0.42 + j * 0.006) : 0;
      c.globalAlpha = (wet ? 0.55 : 0.13) * (1 - (0.93 * j) / height);
      c.save();
      c.translate(dx, 2 * y);
      c.scale(1, -1);
      c.drawImage(image, 0, y - j - 12, 720, 12, 0, y - j - 12, 720, 12);
      c.restore();
    }
    c.restore();
  }
  function castLayer(c, track, t, T, cam, mood, follow, u, foreign, explicitUmbrella) {
    const wet = !!sky[mood][5] && !foreign;
    const people = layer(c, "performers", 720, 1280);
    const stage = people.c;
    const n = track.people.length;
    const multi = n > 2;
    const push =
      (n === 1 ? 1.047 : multi ? 1 : 1.04) + (cam === "follow" && !multi ? 0.022 * sin(PI * u) ** 2 : 0);
    const baseline = multi ? 922 : 989;
    let contact = baseline;
    stage.clearRect(0, 0, 720, 1280);
    stage.save();
    stage.translate(360 + follow, baseline);
    stage.scale(push, push);
    stage.translate(-360, -892);
    BrekayToon.draw(stage, track, t, {
      camera: cam,
      backdrop: () => {},
      pan: 0,
      amount: 0,
      push: 0,
      card,
      layout: compose,
      light: mood,
      wet: wet && !explicitUmbrella,
      set: track.beats.some((b) => b.table && ["put", "take"].includes(b.move)) ? track.scene.plate : null,
      onStage(out) {
        contact = Math.round(baseline + (max(...out.poses.map((v) => v.y)) - 892) * push);
        // Anchor opening to the line that actually mentions the umbrella.
        for (const v of out.poses) {
          if (out.beat.move === "umbrella" && v.j === out.beat.who) {
            const at = (out.beat.line?.startMs ?? 0) / 1000;
            v.open = ease((t - at + 0.05) / 0.28);
          } else if (v.rain) v.open = 1;
        }
      },
    });
    stage.restore();
    if (streetLight(mood)) {
      stage.save();
      stage.globalCompositeOperation = "source-atop";
      const gel = stage.createLinearGradient(0, 0, 720, 0);
      gel.addColorStop(0, "#fe630315");
      gel.addColorStop(0.39, mood === "sore" ? "#fc471221" : "#58122313");
      gel.addColorStop(0.8, wet ? "#1d032d53" : "#2e073031");
      gel.addColorStop(1, "#2a155932");
      stage.fillStyle = gel;
      stage.fillRect(0, 0, 720, 1280);
      stage.restore();
    }
    // Composite in unscaled stage coordinates for thumbnails and exports.
    if (!foreign && contact > 445 && contact < 1150)
      reflection(c, people.img, contact, T, wet || mood === "malam");
    c.drawImage(people.img, 0, 0);
  }
  function city(c, style, scenes, i, t, cast, track) {
    const s = scenes[i],
      u = t / ((s.frames || 120) / 24),
      T = (s.startFrame ?? i * 120) / 24 + t;
    const mood = atmosphere(scenes, i, cast?.weather);
    const [top] = sky[mood];
    const state = track ? BrekayToon.state(track, t, { layout: compose, camera: cast?.camera }) : null;
    const cam = cast?.camera || "follow",
      angle = cam === "orbit" && state ? BrekayCamera.lens(state) : null;
    // Ease the attention of the camera across a change of speaker.
    let follow = 0;
    if (cam === "follow" && state?.poses.length) {
      const target = (turn) =>
        state.poses.find((v) => v.person.name === turn?.speaker)?.x ?? state.poses[0].x;
      let aim = target(s.turns?.[0]);
      for (const turn of s.turns?.slice(1) || []) {
        const blend = ease((t - turn.startMs / 1000 + 0.21) / 0.48);
        aim += (target(turn) - aim) * blend;
      }
      follow = (360 - aim) * (state.poses.length > 2 ? 0.02 : 0.089) * sin(u * PI) ** 2;
    }
    const dx = angle ? angle.S * 456 - angle.aimX * 0.4 : follow + (i % 2 ? -1 : 1) * (ease(u) - 0.5) * 70;
    const dz =
      cam === "classic" ? 0.026 * ease(u) : state?.traveling ? (ease(u) - 0.5) * 0.23 : 0.019 * sin(T * 0.92);
    const bg = layer(c, "background", 720, 1280).c;
    const foreign =
      s.art &&
      !["city", "studio"].includes(s.art.place) &&
      style !== "real-medan" &&
      !/warung|warkop|trotoar|halte|stasiun|kedai|ruko|toko/i.test(s.text + " " + s.topic);
    if (foreign) {
      const art = BrekayArt.scenery(s.art, track);
      const light = { malam: "night", sore: "sunset", pagi: "dawn", siang: "day" }[mood] || "day";
      BrekayArt.draw(bg, { ...s, art: { ...art, light } }, i, T, u, null, angle);
      paint(bg).rect(0, 0, 720, 1280, top + "52");
    } else {
      const visited = scenes
        .slice(0, i + 1)
        .map((s) => s.text)
        .join(" ");
      const streetContext = (scenes.length === 1 ? s.topic + " " : "") + visited;
      // Reveal the destination as it enters the story, not on every block.
      const approaching =
        /kedai|warkop|warung|kopi/i.test(s.topic) && !/kedai|warkop|warung|kopi/i.test(visited);
      const glimpse = approaching && scenes[i + 1] && /kedai|warkop|warung|kopi/i.test(scenes[i + 1].text);
      const distance = track && cam !== "classic" ? travel(BrekayToon.direct(scenes, cast), i, t) : 0;
      street(
        bg,
        c,
        style === "real-medan",
        mood,
        { ...s, streetContext, glimpse },
        i,
        T,
        u,
        distance,
        dx,
        dz,
      );
    }
    const { rect, oval, gradient, glow } = paint(c);
    c.save();
    c.drawImage(bg.canvas, 0, 0);
    if (!foreign) {
      nearField(c, mood, dx, dz, T);
      rainFx(c, mood, T, false);
    }
    if (track?.people.length) {
      const explicitUmbrella = scenes.some((v) => v.motion === "umbrella" || /payung/i.test(v.text));
      castLayer(c, track, t, T, cam, mood, follow, u, foreign, explicitUmbrella);
    }
    if (!foreign && mood === "badai") rainFx(c, mood, T, true);
    for (let j = 0; j < 11; j++) {
      const x = (j % 2 ? 1 : -1) * (331 + noise(j + 13) * 78) + 360 + dx * 0.32;
      const y = 785 + noise(j + 24) * 267 + 6 * sin(T + j);
      glow(x, y, 27 + noise(j) * 31, j % 2 ? "#f4995a" : "#e98fc1", 0.35);
      oval(x, y, 6, 6, "#ffbe7a55");
    }
    const vignette = c.createRadialGradient(360, 605, 267, 360, 608, 885);
    vignette.addColorStop(0, "#08061900");
    vignette.addColorStop(1, "#080619b5");
    rect(0, 0, 720, 1280, vignette);
    rect(0, 1010, 720, 270, gradient(1010, 270, "#07061800", "#0c051161"));
    c.restore();
  }
  const parts = {
    "real-laptop": ["Layar", "Keyboard", "Pendingin", "Papan utama", "RAM & SSD", "Baterai", "Penutup bawah"],
    "real-pc": ["Kipas", "Prosesor", "RAM", "Kartu grafis", "Papan utama", "Catu daya", "Casing"],
  };
  // The animation uses one clock across dialogue cuts. Keep the body closed
  // at both ends of the disassembly period and separate each part in order.
  function inspection(style, scenes, i, t) {
    const last = scenes.at(-1);
    const length = ((last.startFrame || 0) + (last.frames || 120)) / 24;
    const T = (scenes[i].startFrame || 0) / 24 + t;
    const p = clamp(T / length);
    const labels = parts[style],
      laptop = style === "real-laptop";
    const scene = scenes[i];
    const turn = scene.turns?.length ? BrekayCast.turnAt(scene, t) : null;
    const words = (turn?.text || scene.text).toLowerCase();
    const ids = laptop
      ? [
          /layar|panel|monitor/,
          /tombol|keyboard|ketik/,
          /panas|kipas|pendingin/,
          /motherboard|papan utama|prosesor/,
          /ram\b|memori|ssd|penyimpanan/,
          /baterai|daya/,
          /casing|penutup|bodi/,
        ]
      : [
          /kipas|pendingin/,
          /prosesor|cpu/,
          /ram\b|memori/,
          /gpu|grafis|vga/,
          /motherboard|papan utama/,
          /listrik|daya|psu/,
          /casing|rangka/,
        ];
    let spoken = ids.findIndex((re) => re.test(words));
    // Keep an answer on the part named in the question, even when the
    // reply is just "Iya". Never look ahead to a later speaker.
    if (turn && spoken < 0) {
      for (const prev of scene.turns) {
        if (prev.startMs >= turn.startMs) break;
        const part = ids.findIndex((re) => re.test(prev.text.toLowerCase()));
        if (part >= 0) spoken = part;
      }
    }
    const focus = spoken < 0 ? min(6, Math.floor(clamp((p - 0.19) / 0.64) * 7)) : spoken;
    const expansion = labels.map((_, n) => {
      const [begin, end] = mechanism(n);
      return ease((p - begin) / 0.142) * (1 - ease((p - end) / 0.115));
    });
    // Animate the gaps, never independent absolute heights. The lid must
    // stay above the keyboard throughout the return, even in a long export.
    const heights = Array(7);
    heights[3] = (laptop ? 65 : 6) * (1 - expansion[3]);
    for (const n of [2, 1, 0, 4, 5, 6]) {
      const sign = n < 3 ? -1 : 1;
      const closed = laptop ? (n === 0 ? 16 : 2.8) : 47;
      const q = (expansion[n] + expansion[n - sign]) / 2;
      heights[n] = heights[n - sign] + sign * (closed + (108 - closed) * q);
    }
    return { p, T, labels, focus, expansion, heights, laptop };
  }
  function mechanism(n) {
    return [0.086 + n * 0.011, 0.757 + (6 - n) * 0.009];
  }
  function presenters(c, scenes, i, t, cast) {
    const row = cast?.plan?.[i];
    if (!row?.amount) return;
    // Reserve the corners for the host, or the current pair of speakers.
    const lineup = BrekayToon.direct(scenes, cast)[i].people;
    const ids = new Set(row.turns?.map((turn) => turn.speaker));
    const people = ids.size ? lineup.filter((actor) => ids.has(actor.name)).slice(0, 2) : lineup.slice(0, 1);
    if (!people.length) return;
    const turn = row.turns?.length ? BrekayCast.turnAt(row, t) : null;
    const active = max(
      0,
      people.findIndex((v) => v.name === turn?.speaker),
    );
    const host = {
      people,
      row,
      scene: scenes[i],
      beats: [{ from: 0, until: 1, move: "point", who: active, to: 0 }],
    };
    BrekayToon.draw(c, host, t, {
      card,
      light: "studio",
      layout({ poses }) {
        for (const v of poses) {
          v.s = 0.33;
          v.x = v.j ? 639 : 81;
          v.y = 1016;
          v.dir = v.j ? -1 : 1;
        }
      },
    });
  }
  function product(c, style, scenes, i, t, cast) {
    const { p, T, labels, focus, expansion, heights, laptop } = inspection(style, scenes, i, t);
    const { rect, path, line, oval, glow, gradient } = paint(c);
    const accent = laptop ? "#63edff" : "#a798ff",
      body = "#35415a",
      rim = "#a6c4db";
    const spread = expansion[3];
    const yaw = (laptop ? -0.29 : 0.39) + sin(p * tau) * 0.2;
    const zoom = (laptop ? 1.32 : 1.42) - spread * (laptop ? 0.29 : 0.38);
    const pitch = 0.34 + 0.053 * cos(p * tau);
    const project = (x, y, z) => {
      const a = x * cos(yaw) - z * sin(yaw),
        d = z * cos(yaw) + x * sin(yaw);
      const k = (zoom * 3100) / (3100 - d * cos(pitch) - y * sin(pitch));
      return [360 + a * k, 545 + (y * cos(pitch) + d * sin(pitch)) * k];
    };
    function slab(x, y, z, w, h, d, face, side = "#1f293f", edge = "#7191a9") {
      const at = (a, b, f) => project(x + (a * w) / 2, y + (b * h) / 2, z + (f * d) / 2);
      const sign = yaw > 0 ? 1 : -1;
      path([at(sign, -1, -1), at(sign, -1, 1), at(sign, 1, 1), at(sign, 1, -1)], side, edge, 1.1);
      path([at(-1, -1, 1), at(1, -1, 1), at(1, 1, 1), at(-1, 1, 1)], side, edge, 1.1);
      const lid = [at(-1, -1, -1), at(1, -1, -1), at(1, -1, 1), at(-1, -1, 1)];
      path(lid, face, edge, 1.35);
      if (w >= 80) {
        const metal = c.createLinearGradient(...lid[0], ...lid[2]);
        metal.addColorStop(0, "#060d2738");
        metal.addColorStop(0.35, "#cedaff21");
        metal.addColorStop(0.73, "#eef9ff4d");
        metal.addColorStop(1, "#0c0b3312");
        path(lid, metal);
        line("#c9eaff99", 1.9, lid[2], lid[3]);
      }
    }
    c.save();
    rect(0, 0, 720, 1280, gradient(0, 1280, "#060d18", "#10182a", "#070917"));
    glow(318, 456, 580, accent, 0.085);
    for (let n = -18; n <= 18; n++) {
      line("#6caff22b", 1, project(n * 72, 505, -1120), project(n * 72, 505, 1100));
      line("#6caff22b", 1, project(-1220, 505, n * 64), project(1220, 505, n * 64));
    }
    const open = ease(p / 0.085) * (1 - ease((p - 0.926) / 0.074));
    c.textAlign = "center";
    c.lineJoin = "round";
    c.font = "58px Lilita,Jakarta,sans-serif";
    c.fillStyle = "#eef6ff";
    c.lineWidth = 7;
    c.strokeStyle = "#050919";
    const title = laptop ? "BEDAH LAPTOP" : "BEDAH PC";
    c.strokeText(title, 360, 93);
    c.fillText(title, 360, 93);
    c.font = "28px Lilita,Jakarta,sans-serif";
    c.fillStyle = accent;
    c.fillText("LAPIS DEMI LAPIS", 360, 132);
    const floor = project(0, 395, 0)[1];
    c.save();
    c.translate(370, min(960, floor));
    c.scale(1, 0.21);
    const castShadow = c.createRadialGradient(0, 0, 108, 0, 0, 291);
    castShadow.addColorStop(0, "#000312cb");
    castShadow.addColorStop(1, "#00021000");
    oval(0, 0, 298, 298, castShadow);
    c.restore();
    // Guides are projected through the same lens as their four corners.
    if (spread > 0.02) {
      for (const x of [-1, 1])
        for (const z of [-1, 1]) {
          const a = x * (laptop ? 187 : 152),
            b = z * (laptop ? 110 : 100);
          line("#85d5ff72", 1.25, project(a, heights[0], b), project(a, heights[6], b));
        }
    }
    const fan = (x, y, r) => {
      const center = project(x, y, 0);
      oval(...center, r, r * 0.39, "#0b1428");
      for (let j = 0; j < 11; j++) {
        const a = (tau * j) / 11 + T * 4;
        path(
          [0, 0.65, 1, 0.8].map((k, n) =>
            project(x + r * k * cos(a + 0.13 * n), y - 5, r * k * sin(a + 0.13 * n)),
          ),
          nColor(j),
          accent,
          0.6,
        );
      }
      oval(...center, r * 0.17, r * 0.08, rim);
    };
    const nColor = (j) => (j % 2 ? "#3c5d82" : "#637fab");
    const board = (y) => {
      slab(0, y, 0, 323, 8, 154, "#0e594f", "#12423d", "#609b87");
      for (let k = 0; k < 24; k++) {
        const x = ((k % 8) - 3.5) * 39,
          z = (Math.floor(k / 8) - 1) * 51;
        if (abs(x) < 40 && abs(z) < 45) continue;
        line(
          "#83ba85",
          1.7,
          project(x - 15, y - 5, z),
          project(x + 7, y - 5, z - 16),
          project(x + 28, y - 5, z - 16),
        );
        slab(x, y - 8, z, 17 + noise(k) * 13, 6, 19, "#142736", "#293339", "#819e88");
      }
      slab(0, y - 10, 0, 57, 9, 57, "#b3c5da", "#576486", "#d5a354");
    };
    const memory = (y) => {
      for (let x of [-75, 75]) {
        slab(x, y, 0, 134, 6, 45, "#217062", "#264153");
        for (let j = -2; j <= 2; j++) slab(x + 24 * j, y - 6, 0, 18, 6, 31, "#101629");
        line("#dfb962", 4, project(x - 64, y - 2, 22), project(x + 64, y - 2, 22));
      }
    };
    for (let n = 6; n >= 0; n--) {
      const y = heights[n];
      if (laptop && n > 1 && n < 6 && expansion[n] < 0.015) continue;
      if (n === focus && spread > 0.1) glow(...project(0, y, 0), 204, accent, 0.28 * spread);
      if (laptop) {
        if (n === 6) {
          slab(0, y, 0, 384, 14, 227, body, "#1b263b", rim);
          for (const x of [-175, 175]) {
            for (const z of [-100, 99]) oval(...project(x, y - 9, z), 4, 2, "#b3cce5");
            for (const z of [-69, -32, 14, 61])
              line("#060e23", 6, project(x * 1.1, y, z), project(x * 1.1, y, z + 20));
          }
          for (let x = -150; x < 154; x += 12)
            line("#101927", 5, project(x, y - 9, -78), project(x, y - 9, -40));
        } else if (n === 5) {
          slab(0, y, 27, 302, 10, 102, "#182339");
          for (let j = -1; j <= 1; j++) {
            slab(92 * j, y - 6, 27, 88, 6, 91, "#111824", "#14223c", "#4a5a76");
            slab(92 * j, y - 10, 27, 61, 1, 43, "#364967");
            line("#ef5d39", 4, project(92 * j - 8, y - 9, -19), project(92 * j + 8, y - 9, -19));
          }
        } else if (n === 4) memory(y);
        else if (n === 3) board(y);
        else if (n === 2) {
          for (let x of [-116, 116]) fan(x, y, 54);
          for (let d of [-8, 6])
            line(
              "#db855c",
              9,
              project(-91, y - 5, d),
              project(-28, y, 36 + d),
              project(31, y, 17 + d),
              project(95, y, d),
            );
        } else if (n === 1) {
          slab(0, y, 0, 384, 13, 227, "#566680", "#28344b", rim);
          for (let j = 0; j < 5; j++)
            for (let k = -6; k <= 6; k++) {
              const x = k * 26,
                z = j * 24 - 89;
              path(
                [
                  project(x - 11, y - 10, z - 9),
                  project(x + 11, y - 10, z - 9),
                  project(x + 11, y - 10, z + 9),
                  project(x - 11, y - 10, z + 9),
                ],
                "#151b2e",
                ["#2ce4db", "#54a5ff", "#9d80ff", "#c666ed", "#e6539d", "#fd9761", "#ffd558"][
                  Math.floor((k + 6) * 0.5)
                ],
                1.6,
              );
            }
          slab(0, y - 7, 66, 113, 1, 65, "#435378");
        } else {
          const angle = 1.79 * (1 - open);
          const panel = (x, d) => project(x, y - d * sin(angle), -111 + d * cos(angle));
          const outline = (m) => [
            panel(-190 + m, m),
            panel(190 - m, m),
            panel(190 - m, 222 - m),
            panel(-190 + m, 222 - m),
          ];
          if (spread > 0.02) {
            const glassY = y + (heights[1] - y) * 0.48;
            const glass = project(0, glassY, 0)[1];
            slab(0, glassY, 0, 370, 3, 219, gradient(glass - 50, 100, "#0e1627", "#384765", "#141c32"));
          }
          path(outline(0), gradient(panel(0, 222)[1], 95, "#788cac", "#394461"), rim, 3);
          if (angle > 0.59) {
            path(outline(9), gradient(223, 349, "#2066af", "#4e3a98", "#04d1bb"), "#0b1929", 5);
            for (let k = 0; k < 4; k++)
              line("#9fdcff5e", 5, panel(-169, 90 + k * 13), panel(5, 61 + k * 13), panel(163, 110 + k * 19));
          } else line(rim, 5, panel(-29, 110), panel(0, 123), panel(29, 96));
        }
      } else {
        if (n === 6) {
          slab(0, y, 0, 310, 18, 210, body);
          const rise = (1 - spread) * 310 + 36;
          for (let a of [-142, 142])
            for (let z of [-90, 90]) slab(a, y - rise / 2, z, 13, rise, 13, "#50618b", body);
          slab(0, y - rise, 0, 310, 12, 210, "#485573", body);
          for (let x = -118; x < 121; x += 12)
            line("#152541", 5, project(x, y - rise - 7, -79), project(x, y - rise - 7, 72));
        } else if (n === 5) {
          slab(0, y, 0, 172, 51, 102, body, "#141f38");
          for (let k = -7; k <= 7; k++)
            line("#66839b", 3, project(k * 9, y - 13, 52), project(k * 9, y + 17, 52));
        } else if (n === 4) board(y);
        else if (n === 3) {
          slab(0, y, 0, 296, 24, 109, "#52607a");
          fan(-75, y - 13, 46);
          fan(75, y - 13, 46);
          line(accent, 5, project(-133, y, 56), project(133, y, 56));
        } else if (n === 2) memory(y);
        else if (n === 1) {
          slab(0, y, 0, 95, 12, 82, "#b69347");
          slab(0, y - 11, 0, 81, 13, 63, "#d7dde7");
        } else {
          slab(0, y, 0, 188, 16, 124, body);
          fan(0, y - 12, 61);
        }
      }
    }
    if (!laptop && spread < 1) {
      const low = heights[6] - 10,
        high = low - (1 - spread) * 310 - 16;
      c.globalAlpha = 1 - spread;
      path(
        [project(-147, low, 104), project(-147, high, 104), project(147, high, 104), project(147, low, 104)],
        "#43588230",
        "#90b9dc",
        2,
      );
      line(accent, 4, project(134, low, 105), project(134, high, 105));
      c.globalAlpha = 1;
    }
    if (spread > 0.19) {
      // Label edges face the outside of the frame. The dot remains attached
      // to the moving mesh, including narrow parts like the CPU.
      const anchors = laptop ? [184, 183, 156, 157, 135, 143, 180] : [85, 41, 129, 140, 152, 80, 145];
      const opacity = ease((spread - 0.19) / 0.55);
      for (let n = 0; n < labels.length; n++) {
        if (abs(n - focus) > 1) continue;
        const side = n % 2 ? -1 : 1;
        const a = project(side * anchors[n], heights[n], n === 0 && laptop ? 80 : 0);
        const tx = side < 0 ? 18 : 702;
        const y = max(187, min(825, a[1] - 34));
        const active = n === focus;
        c.globalAlpha = opacity * (active ? 1 : 0.49);
        line(accent, active ? 2 : 1, a, [360 + side * 221, y], [tx, y]);
        if (active) glow(...a, 26, accent, 0.77);
        oval(...a, active ? 6 : 3.4, active ? 6 : 3.4, "#ddf9ff");
        c.font = (active ? "29" : "24") + "px Lilita,Jakarta,sans-serif";
        c.textAlign = side < 0 ? "left" : "right";
        c.lineWidth = 6;
        c.strokeStyle = "#070f22";
        const text = labels[n].toUpperCase();
        c.strokeText(text, tx, y - 8, 150);
        c.fillStyle = active ? "#f2fbff" : "#bde6ff";
        c.fillText(text, tx, y - 8, 150);
      }
      c.globalAlpha = 1;
    }
    rect(0, 905, 720, 375, gradient(905, 375, "#070b1400", "#070b14"));
    presenters(c, scenes, i, t, cast);
    c.restore();
  }
  function draw(c, style, scenes, i, t, cast, track) {
    if (parts[style]) product(c, style, scenes, i, t, cast);
    else city(c, style, scenes, i, t, cast, track);
  }
  // Quiet, deterministic effects are mixed into the existing voice pass.
  function effects(pcm, rate, { style, scenes, weather: setting }) {
    if (!style.startsWith("real-")) return;
    let seed = 183,
      low = 0;
    const white = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2147483648 - 1;
    if (parts[style]) {
      for (let n = 0; n < 7; n++)
        for (const [index, at] of mechanism(n).entries()) {
          const time = at + (index ? 0.09 : 0.035);
          const pos = Math.round(time * pcm.length);
          for (let j = 0; j < rate * 0.09 && pos + j < pcm.length; j++) {
            const s = j / rate;
            pcm[pos + j] +=
              0.052 * Math.exp(-64 * s) * sin(tau * (540 + 78 * n) * s) +
              0.033 * white() * Math.exp(-130 * s);
          }
        }
      return;
    }
    for (let i = 0; i < scenes.length; i++) {
      const mode = atmosphere(scenes, i, setting);
      const density = sky[mode][5] / 300;
      if (!density) continue;
      const start = Math.round((scenes[i].startFrame * rate) / 24);
      const length = Math.round(((scenes[i].frames || 120) * rate) / 24);
      for (let n = 0; n < length && start + n < pcm.length; n++) {
        const t = (start + n) / rate,
          hiss = white();
        low += 0.016 * (hiss - low);
        const strike = frac((t + 3.9) / 5.2 - 0.208) * 5.2;
        const thunder =
          mode === "badai" ? Math.exp(-strike * 2.7) * (sin(tau * 51 * strike) * 0.036 + low * 0.51) : 0;
        pcm[start + n] +=
          (hiss * 0.012 * density + low * 0.069 * density + thunder) *
          min(1, n / (rate * 0.065), (length - n) / (rate * 0.065));
      }
    }
  }
  // Storyboard thumbnails are one-shot surfaces. Do not retain a full
  // set of depth buffers for every thumbnail in a two-minute story.
  const release = (ctx) => buffers.delete(ctx);
  return { weather, atmosphere, draw, parts, inspection, effects, release };
})();
