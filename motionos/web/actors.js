// Articulated actors in a common 320 × 560 coordinate system.
globalThis.BrekayCast = (() => {
  const { sin, cos, PI, abs, min, max } = Math;
  const ease = (t) => {
    t = min(1, max(t, 0));
    return t * t * (3 - 2 * t);
  };
  const actors = [
    ["Arga", "wave", "round", "#e8a174", "#322536", "#375bda", "#ffba62"],
    ["Nara", "bun", "none", "#ffbd8c", "#472636", "#fc654e", "#a895ff"],
    ["Damar", "curls", "square", "#aa6042", "#251e2c", "#146760", "#72dec5"],
    ["Alya", "scarf", "none", "#f6b48e", "#393568", "#ec9050", "#f3b4cb"],
    ["Wira", "crop", "none", "#ca8657", "#392436", "#9050ca", "#ffc441"],
  ].map(([name, hair, glasses, skin, hairColor, shirt, accent]) => ({
    name,
    hair,
    glasses,
    skin,
    hairColor,
    shirt,
    accent,
  }));
  const roles =
    "orang|sahabat|teman|anak|pelajar|saudara|pendaki|siswa|peneliti|tokoh|karakter|pemain|anggota|pemuda|penjelajah|petani|nelayan|pahlawan|wisatawan|peserta|murid|pria|wanita|perempuan|gadis|putra|putri|remaja|pemandu|kakak|adik|pengunjung|warga|astronaut|astronot|pilot|pekerja|ilmuwan|penyelam|penari|pembeli|penjual";
  const numbered = new RegExp("\\b(satu|dua|tiga|empat|lima|[1-5])\\s+(?:" + roles + ")\\b", "i");
  const crowd = new RegExp("\\b(?:" + roles + ")\\b", "i");
  function count(text, last) {
    if (/tanpa (?:orang|karakter|tokoh)|tak berpenghuni|tak ada orang|kosong melompong/i.test(text)) return 0;
    const match = numbered.exec(text);
    if (match)
      return Number(match[1]) || ["", "satu", "dua", "tiga", "empat", "lima"].indexOf(match[1].toLowerCase());
    if (/berlima|kelimanya/i.test(text)) return 5;
    if (/berempat|keempatnya/i.test(text)) return 4;
    if (/bertiga|ketiganya|tiga sekawan/i.test(text)) return 3;
    const names = actors.filter((actor) => new RegExp("\\b" + actor.name + "\\b", "i").test(text));
    if (names.length > 1) return names.length;
    if (
      /berdua|keduanya|sepasang|bersalaman|saling|berdialog|mengobrol|bertemu|berbincang|kakak dan adik|ibu dan anak|ayah dan ibu|guru dan murid/i.test(
        text,
      ) ||
      /\b[A-Z][a-z]+ (?:dan|bersama) [A-Z][a-z]+\b/.test(text)
    )
      return 2;
    if (/sendiri(?:an)?|seorang|satu-satunya/i.test(text)) return 1;
    if (/kerumunan|sekelompok|para |ramai-ramai|satu tim/i.test(text)) return max(last, 4);
    if (/mereka|bersama|semuanya|rombongan/i.test(text)) return max(last, 2);
    if (names.length || crowd.test(text) || /\b(?:dia|ia|aku|saya|kamu)\b/i.test(text)) return 1;
    return null;
  }
  function plan(scenes, mode = "auto") {
    if (!scenes.length) return [];
    let active = count(scenes[0].topic || "", 0) || 1;
    const story = scenes.map((s) => s.text).join(" ");
    const order = actors
      .map((p) => ({ name: p.name, at: story.search(new RegExp("\\b" + p.name + "\\b", "i")) }))
      .filter((p) => p.at >= 0)
      .sort((a, b) => a.at - b.at)
      .map((p) => p.name);
    return scenes.map((s) => {
      const explicit = count(s.text, active);
      let amount = explicit ?? (Number.isInteger(s.people) ? s.people : null);
      if (amount === null)
        amount = ["cell", "optics", "eye", "scatter", "drop", "sprout", "island"].includes(s.shot)
          ? 0
          : active;
      if (mode === "none") amount = 0;
      if (mode === "solo") amount = 1;
      if (mode === "auto" && Number.isInteger(s.castCount)) amount = s.castCount;
      if (amount) active = amount;
      const action = /berlari|mengejar|berjalan|melangkah|mendekat|pergi|menuju|berangkat|menyusuri/i.test(
        s.text,
      )
        ? "walk"
        : /melompat|berhasil|menang|hore|gembira|bersorak/i.test(s.text)
          ? "cheer"
          : /menyapa|dadah|melambai|halo|hai\b/i.test(s.text)
            ? "wave"
            : /menunduk|menanam|memungut|mengambil|bawah|membaca|mengamati tanah/i.test(s.text)
              ? "low"
              : /menunjuk|menjelaskan|lihatlah|menunjukkan/i.test(s.text)
                ? "point"
                : /bertanya|menjawab|berkata|mengobrol|berbicara|berdiskusi/i.test(s.text)
                  ? "talk"
                  : ["rain", "storm"].includes(s.shot)
                    ? amount <= 2
                      ? "rain"
                      : "up"
                    : ["sky", "space", "sunset", "moon", "flight", "rainbow"].includes(s.shot)
                      ? "up"
                      : ["growth", "sprout", "coffee", "desk"].includes(s.shot)
                        ? "low"
                        : amount > 1
                          ? "talk"
                          : "point";
      const featured = order.filter((name) => new RegExp("\\b" + name + "\\b", "i").test(s.text));
      return {
        amount: s.players?.length || min(5, max(0, amount)),
        players: s.players,
        turns: s.turns,
        frames: s.frames,
        startFrame: s.startFrame,
        action,
        shot: s.shot,
        order: [...featured, ...order.filter((name) => !featured.includes(name))],
      };
    });
  }
  // Captions can lead the next voice a little. Only open the mouth inside its audio window.
  function turnAt(scene, t) {
    if (!scene.turns) return null;
    const ms = t * 1000;
    const cue = scene.turns.findLast((turn) => ms >= turn.startMs - 70) || scene.turns[0];
    const elapsed = (ms - cue.startMs) / 1000;
    return { ...cue, elapsed, active: elapsed >= 0 && elapsed < cue.voiceMs / 1000 };
  }
  // Brow lift and angle, smile, head tilt, eye height, gesture intensity.
  const expressions = {
    neutral: [0, 0, 9, 0, 12, 0.84],
    curious: [6, 3, 6, -0.12, 14, 0.93],
    happy: [4, 1, 24, -0.04, 10, 1.08],
    excited: [7, 0, 27, -0.065, 14, 1.15],
    amazed: [10, 0, 8, -0.12, 17, 1.08],
    calm: [1, 0, 11, 0.025, 9, 0.69],
    sad: [2, 7, -13, 0.135, 9, 0.5],
    serious: [-3, -7, -3, 0.055, 11, 0.79],
  };
  // A smooth rise and release for each individual movement, in seconds.
  function pulse(t, start, peak, end) {
    return ease((t - start) / (peak - start)) * (1 - ease((t - peak) / (end - peak)));
  }
  function performance(scene, turn, j, t, selected, profile) {
    const age = turn.elapsed;
    const length = turn.voiceMs / 1000;
    const phase = actors.indexOf(profile) * 0.73;
    const response = selected ? age : age - 0.11 - 0.035 * j;
    const attack = pulse(response, -0.07, min(0.24, length * 0.42), min(0.74, length + 0.08));
    const release = ease((length - age) / 0.23);
    const emphasis = pulse(response, length * 0.43, length * 0.74, length + 0.08);
    const listening = !selected;
    // Look toward the active speaker or the person we are addressing.
    const partner = selected ? scene.turns.find((v) => v.speaker !== turn.speaker)?.speaker : turn.speaker;
    const target = scene.players.indexOf(partner);
    const slot = (k) => (k % 2 === 0 ? k / 2 : scene.amount - 1 - Math.floor(k / 2));
    const gaze = target < 0 ? 1 : Math.sign(slot(target) - slot(j)) * (j % 2 === 0 ? 1 : -1);
    const attention = ease((response + 0.1) / 0.21);
    const glance = attention * (1 - ease((response - length + 0.15) / 0.6));
    // Average vocal energy over a few frames so the head and arm do not chatter at syllable speed.
    const f = Math.floor(t * 24),
      mouth = scene.mouth;
    const intensity = mouth
      ? ((mouth[f - 2] || 0) + 2 * (mouth[f - 1] || 0) + 2 * (mouth[f] || 0) + (mouth[f + 1] || 0)) / 6
      : 0.52 + 0.3 * sin(12 * age + phase);
    const stress = selected
      ? 0.52 * attack + 0.33 * emphasis + 0.3 * intensity * release
      : 0.34 * attack + 0.2 * emphasis;
    const question = turn.emotion === "curious";
    const warm = ["calm", "happy", "excited"].includes(turn.emotion);
    const surprised = turn.emotion === "amazed";
    const concern = ["sad", "serious"].includes(turn.emotion);
    const nod = listening
      ? (warm ? 0.17 : 0.105) * pulse(response, 0.14, 0.33, 0.57) -
        (surprised || question ? 0.14 : 0.06) * attack +
        (warm ? 0.09 : 0) * emphasis
      : (question ? -0.14 : concern ? 0.085 : 0.075) * emphasis + (surprised ? -0.14 : 0.04) * attack;
    const lean =
      (surprised ? -5.5 : question ? 6 : concern ? 3.8 : 2.7) * attack + (listening ? 1.8 : 3.2) * emphasis;
    const blinkTime = 2.1 + 0.36 * (1 + sin(phase * 2.1));
    const blink = pulse((t + 0.31 + phase) % blinkTime, 0, 0.055, 0.145);
    return { stress, attack, emphasis, release, nod, lean, blink, gaze, glance, intensity };
  }
  function pose(plan, i, t, j, profile, local = false) {
    const scene = plan[i];
    const { amount } = scene;
    const turn = turnAt(scene, t);
    const selected = turn && scene.players[j] === turn.speaker;
    const speaker = turn ? selected && turn.active : (i + Math.floor(t / 2.5)) % amount === j;
    const emotion = turn?.emotion ?? scene.emotion ?? "neutral";
    const mood =
      turn && !selected
        ? {
            sad: "sad",
            serious: "serious",
            curious: "calm",
            happy: "happy",
            excited: "happy",
            amazed: "curious",
          }[emotion] || "neutral"
        : emotion;
    const [lift, slope, smile, tilt, eyes, energy] = expressions[mood] || expressions.neutral;
    const motion = turn ? performance(scene, turn, j, t, selected, profile) : null;
    const reaction = turn ? ease((turn.elapsed + (selected ? 0.065 : -0.055)) / 0.22) : 1;
    let action = scene.action;
    if (turn && !["walk", "rain"].includes(action)) {
      if (/\b(lihat|tunjuk|itu dia|di sana|di situ|sebelah|tuh|ke atas|pelangi)\b/i.test(turn.text))
        action = selected ? "point" : "up";
      else if (!selected) action = "talk";
      else if (/\b(hai|halo|dadah|sini|sampai jumpa)\b/i.test(turn.text)) action = "wave";
      else if (/\b(ambil|bawah|jatuh|merunduk|di tanah)\b/i.test(turn.text)) action = "low";
      else if (
        emotion === "excited" &&
        /\b(hore|yeay|akhirnya|asyik|berhasil|menang|dapat)\b/i.test(turn.text)
      )
        action = "cheer";
      else action = "talk";
    }
    const facingRight = profile.position === "right" && amount === 1 ? false : j % 2 === 0;
    const dir = facingRight ? 1 : -1;
    const idx = Math.floor(j / 2);
    const chat = action === "talk" && amount > 1;

    const moving = profile.movement === "still" ? 0 : profile.movement === "soft" ? 0.72 : 1;
    const begin = turn || plan[i - 1]?.amount > j ? 1 : ease((t - 0.06 * j) / 0.78);
    const leaving = !turn && i + 1 < plan.length && plan[i + 1].amount <= j ? ease((t - 4.15) / 0.85) : 0;
    const walking = action === "walk";
    const beat = ((scene.startFrame ?? 120 * i) / 24 + t) * (walking ? 6.5 : 8.5) + j * 1.77;
    const gait = (walking ? 0.88 : 1 - begin + leaving) * moving;
    const gesture = turn
      ? action === "rain"
        ? moving
        : reaction *
          energy *
          moving *
          (selected ? 0.24 + 0.34 * motion.release + 0.58 * motion.stress : 0.26 + 0.6 * motion.stress)
      : ease((t - 0.56 - j * 0.07) / 0.65) * (1 - ease((t - 3.82) / 0.97)) * moving;
    const jump =
      action === "cheer"
        ? (turn ? pulse(turn.elapsed, 0.02, 0.28, 0.61) : max(0, sin((t - 0.52 - j * 0.14) * 5)) ** 1.7) *
          gesture
        : 0;
    const bob =
      (3 * sin(beat * 0.5) +
        4 * abs(sin(beat)) * gait -
        (motion?.stress || 0) * 10 +
        (motion?.nod || 0) * 26) *
      moving;
    const pair = turn && amount === 2 && action !== "rain" && action !== "walk" && !local;
    const size = local ? ((profile.size || 27) * 7.2) / 320 : pair ? 0.65 : 0.54;
    const scale = min(
      size,
      amount === 5
        ? 0.31
        : amount === 4
          ? 0.36
          : amount === 3
            ? 0.43
            : amount === 2
              ? pair
                ? 0.65
                : 0.55
              : 0.84,
    );
    const pad = scale * 185 + (pair ? 42 : 24),
      slot = (720 - 2 * pad) / max(1, amount - 1);
    const home =
      profile.position === "center" && amount === 1
        ? 342
        : facingRight
          ? pad + idx * slot
          : 720 - pad - idx * slot;
    const dx =
      (walking
        ? (t / (scene.frames ? scene.frames / 24 : 5)) * (amount === 1 ? 295 : amount === 2 ? 125 : 15)
        : 6 * sin(t * 0.73 + j) + (motion?.stress || 0) * (amount === 2 ? 9 : 3)) * moving;
    const x =
      max(pad - 19, min(720 - pad + 19, home + dir * dx)) -
      dir * (1 - begin + leaving) * (idx ? 48 : 271) * moving;
    const y = (local ? 958 : 716) - idx * 12;
    const aim = (["up", "point", "rain"].includes(action) ? -1 : action === "low" ? 1 : 0) * gesture;
    const opacity = idx && moving ? begin * (1 - leaving) : 1;
    return {
      x,
      y,
      scale,
      dir,
      beat,
      action,
      speaker,
      chat,
      gait,
      gesture,
      aim,
      jump,
      bob,
      moving,
      opacity,
      face: { lift, slope, smile, tilt, eyes, mood, selected, turn, reaction, motion },
    };
  }
  function draw(c, plan, i, t, j, p, local = false, torso = null, stage = null) {
    const poseNow = pose(plan, i, t, j, p, local);
    if (stage) {
      // Keep the feet on the plane as the camera dollies. Widen the shot
      // for a crowd, with the same left/right eyelines on every reply.
      const { amount } = plan[i];
      const pair = amount === 2;
      const spread = pair ? 0.79 : 0.95;
      const walk = poseNow.action === "walk";
      const motion = stage.slide * (amount === 1 ? 0.68 : 0.16);
      if (amount === 1) {
        poseNow.x = 360 + motion + (walk ? (poseNow.x - 265) * 0.78 : 0);
      } else {
        poseNow.x = 360 + (poseNow.x - 360) * spread + motion;
        if (pair && walk) poseNow.x -= poseNow.dir * (t / (plan[i].frames / 24 || 5)) * 86;
      }
      const focus = stage.focus === p.name;
      const scale = [0, 1.08, 0.89, 0.69, 0.54, 0.42][amount];
      poseNow.scale = scale * (1 + stage.travel * 0.045 + stage.push * (amount === 1 ? 1 : 0.45));
      poseNow.y += 162 + 18 * stage.travel + 36 * stage.push;
      if (stage.wet && amount <= 2) {
        poseNow.action = "rain";
        poseNow.gesture = 1;
        if (pair) poseNow.x = 360 - poseNow.dir * 170 + motion;
      }
      if (focus && poseNow.face.turn?.active) {
        const flash = pulse(poseNow.face.turn.elapsed, 0.02, 0.14, 0.42);
        if (flash > 0 && ["excited", "amazed", "curious"].includes(poseNow.face.mood)) {
          c.save();
          c.translate(poseNow.x, poseNow.y - 522 * poseNow.scale);
          c.scale(poseNow.scale, poseNow.scale);
          c.lineCap = "round";
          for (const angle of [-0.42, 0, 0.42]) {
            c.save();
            c.rotate(angle);
            c.beginPath();
            c.moveTo(0, -28);
            c.lineTo(0, -28 - 48 * flash);
            c.lineWidth = 18;
            c.strokeStyle = "#241a2a";
            c.stroke();
            c.lineWidth = 9;
            c.strokeStyle = "#ffda37";
            c.stroke();
            c.restore();
          }
          c.restore();
        }
      }
    }
    const {
      x,
      y,
      scale,
      dir,
      beat,
      action,
      speaker,
      chat,
      gait,
      gesture,
      aim,
      jump,
      bob,
      moving,
      opacity,
      face,
    } = poseNow;
    const ink = "#221e32",
      ivory = "#fff8ed",
      denim = "#303856",
      skin = p.skin;
    const ball = (x, y, rx, ry, col) => {
      c.fillStyle = col;
      c.beginPath();
      c.ellipse(x, y, rx, ry, 0, 0, 2 * PI);
      c.fill();
    };
    function line(x, y, u, v, width, col) {
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(u, v);
      c.strokeStyle = col;
      c.lineWidth = width;
      c.stroke();
    }
    function limb(x, y, u, v, w, col) {
      line(x, y, u, v, w + (stage ? 11 : 7), ink);
      line(x, y, u, v, w, col);
      if (p.dimension === "3d") line(x - 4, y - 3, u - 4, v - 3, w * 0.48, "#ffffff26");
    }
    c.save();
    c.globalAlpha *= opacity;
    c.lineCap = "round";
    c.lineJoin = "round";
    c.translate(x, y);
    if (!stage && face.turn && face.selected) {
      c.save();
      c.globalAlpha *= 0.25 + 0.75 * face.reaction * face.motion.release;
      const radius = scale * 278;
      const aura = c.createRadialGradient(0, -radius, 0, 0, -radius, radius);
      aura.addColorStop(0, p.accent + "90");
      aura.addColorStop(1, p.accent + "00");
      ball(0, -radius, radius, radius, aura);
      c.restore();
    }
    c.scale(dir * scale, scale);
    if (stage) {
      ball(0, -2, 143 - 20 * jump, 24, "#180b2726");
      ball(0, -3, 110 - 20 * jump, 14, "#140f2638");
      if (!stage.dark && !stage.wet) {
        c.save();
        c.rotate(-0.18);
        ball(96, 0, 172, 22, "#351e2d21");
        c.restore();
      }
    } else ball(0, 0, 126 - 20 * jump, 16, "#06051257");
    c.translate(-160, -538 - 70 * jump);
    const low = action === "low" ? gesture : 0;
    const m = face.motion;
    const lean =
      low * 14 + sin(beat * 0.43) * 1.3 * moving + (m ? -m.lean * moving : (speaker ? 2 : 0) * gesture);
    const sway = 6 * sin(beat * 0.5) * moving;
    // Plant each foot in alternation, flex the knee and lift the heel on recovery.
    for (let sign of [-1, 1]) {
      const stride = sign * sin(beat) * gait;
      const lift = max(0, sign * cos(beat)) * 29 * gait + max(0, jump * sign) * 20;
      const ax = 160 + sign * 38 + stride * 50,
        ay = 513 - lift;
      const hx = 160 + sign * 32 + sway,
        hy = 364 + bob + low * 18;
      const knee = (hx + ax) / 2 + lift * 0.8 + low * 16;
      limb(hx, hy, knee, 433 - lift * 0.54, 46, denim);
      limb(knee, 433 - lift * 0.54, ax, ay - 10, 43, denim);
      limb(ax - 13, ay, ax + 26, ay, 35, p.accent);
      line(ax - 29, ay + 18, ax + 41, ay + 18, 11, ivory);
    }
    c.translate(160 + sway, 363 + bob + low * 18);
    c.rotate((lean * PI) / 180);
    c.translate(-160, -363);
    function arm(sign) {
      const active = sign === 1,
        speak = chat && (m ? face.selected : speaker);
      const lift =
        action === "cheer"
          ? 2.16
          : active
            ? {
                point: 1.28,
                up: 1.47,
                low: 0.39,
                talk: speak ? (m ? 1.06 : 0.91) : 0.22,
                rain: 1.11,
                wave: 1.25,
              }[action] || 0.14
            : action === "wave"
              ? 0.24
              : 0.05;
      const accent =
        m && speak && !(stage && (!active || plan[i].amount > 2))
          ? (active ? m.emphasis * 0.29 : m.attack * (face.mood === "curious" ? 0.84 : 0.41)) * moving
          : 0;
      const swing = 0.32 + lift * gesture + accent - sign * sin(beat) * gait * 0.44;
      const a = stage && !active ? min(0.51, swing) : swing;
      const b =
        a +
        gesture *
          (active
            ? action === "wave"
              ? 0.94 + 0.47 * sin(t * 12)
              : action === "low"
                ? -0.17
                : action === "rain"
                  ? 1.47
                  : speak
                    ? m
                      ? 0.61 + m.stress * 0.4 + 0.11 * sin(beat)
                      : 0.57 + 0.25 * sin(beat)
                    : 0.38
            : 0.09);
      const sx = 160 + sign * 57,
        sy = 252,
        ex = sx + sign * sin(a) * 69,
        ey = sy + cos(a) * 69;
      const hx = ex + sign * sin(b) * 70,
        hy = ey + cos(b) * 70;
      limb(sx, sy, ex, ey, 43, p.shirt);
      limb(ex, ey, hx, hy, 36, p.shirt);
      line(hx - 9 * sign * sin(b), hy - 9 * cos(b), hx, hy, 40, p.accent);
      const px = hx + sign * sin(b) * 18,
        py = hy + cos(b) * 18;
      ball(px, py, 20, 20, ink);
      ball(px, py, 17, 17, skin);
      if (m && active && speak && gesture > 0.42) {
        // The palm turns upward to ask, opens to reassure, then relaxes.
        const angle = b + (face.mood === "curious" ? 0.65 : 0.36);
        for (let finger = -1; finger <= 1; finger++) {
          const k = angle + finger * 0.3;
          line(px, py, px + sin(k) * (23 - abs(finger) * 3), py + cos(k) * (23 - abs(finger) * 3), 9, skin);
        }
      }
      if (active && gesture > 0.38 && ["point", "up", "low"].includes(action))
        limb(px, py, px + sin(b) * 31, py + cos(b) * 31, 10, skin);
      else if (active && gesture > 0.28 && action === "wave")
        for (let k = -2; k < 3; k++) {
          const ang = b + 0.23 * k;
          line(px, py, px + sin(ang) * (30 - abs(k) * 3), py + cos(ang) * (30 - abs(k) * 3), 8, skin);
        }
      if (active && action === "rain") {
        const yy = py - 262;
        const center = stage ? 163 : px;
        const radius = stage ? 161 : 212;
        line(px, py + 21, center, yy, 8, ivory);
        c.beginPath();
        c.ellipse(center, yy, radius, 113, 0, PI, 2 * PI);
        c.closePath();
        c.fillStyle = p.accent;
        c.fill();
        if (stage) {
          c.strokeStyle = ink;
          c.lineWidth = 7;
          c.stroke();
          line(center, yy - 112, center, yy - 126, 8, ink);
        }
        line(center - radius, yy, center + radius, yy, 6, ink);
      }
    }
    arm(-1);
    arm(1);
    if (torso) {
      c.drawImage(torso, 0, 0, 320, 560);
    } else {
      const rounded = (x, y, w, h, r, color) => {
        c.fillStyle = color;
        c.beginPath();
        c.roundRect(x, y, w, h, r);
        c.fill();
      };
      rounded(83, 217, 154, 166, 35, ink);
      rounded(89, 222, 142, 154, 33, p.shirt);
      line(160, 248, 160, 368, 5, p.accent);
      for (let v of [287, 314, 341]) ball(174, v, 4, 4, ivory);
      ball(160, 225, 29, 22, skin);
      c.translate(160, 201);
      const nod = (m?.nod || 0) + 0.024 * sin(beat * 0.51);
      const follow = m ? (m.gaze - 1) * m.glance : 0;
      const feeling = m?.attack || 0;
      c.rotate(aim * 0.14 + (face.tilt * (m ? 0.45 + 0.55 * face.reaction : 1) + nod) * moving);
      c.translate(-160 + follow * 5, -201);
      const hair = p.hairColor;
      if (p.hair === "scarf") rounded(51, 30, 216, 218, 76, hair);
      if (p.hair === "bun") for (let k of [-1, 1]) ball(160 + 72 * k, 58, 40, 39, hair);
      ball(160, 134, 103, 103, ink);
      ball(160, 136, 98, 96, skin);
      for (let k of [-1, 1]) ball(160 + k * 95, 149, 14, 21, skin);
      ball(153, 73, 92, 49, hair);
      ball(81, 101, 25, 50, hair);
      if (p.hair === "curls")
        for (let j = 0; j < 8; j++) ball(75 + j * 23, 84 - 39 * sin(j * 0.43), 29, 28, hair);
      else ball(209, 76, 46, 41, hair);
      const blink = m ? m.blink * moving : Number(moving && (t + j * 0.69) % 2.9 < 0.115);
      const eyeHeight = max(
        1.5,
        (face.eyes + (m ? (face.mood === "happy" ? -4 : 3) * feeling : 0)) * (1 - blink),
      );
      const happy = m && ["happy", "excited"].includes(face.mood);
      if (happy) for (const k of [-1, 1]) ball(173 + k * 61, 178, 13, 7, "#e853535c");
      for (let k of [-1, 1]) {
        const x = 172 + 38 * k,
          y = 152 + aim * 10 + (face.mood === "sad" ? 6 : 0);
        if (p.glasses !== "none") {
          rounded(x - 32, y - 25, 64, 51, p.glasses === "square" ? 9 : 25, ink);
          rounded(x - 27, y - 20, 54, 41, 21, skin);
          line(165, y, 178, y, 5, ink);
        }
        const brow =
            118 -
            face.lift -
            (m ? feeling * (face.mood === "curious" && k === 1 ? 14 : 6) + m.emphasis * 3 : 0),
          angle = k * face.slope;
        line(x - 14, brow - angle, x + 13, brow + angle, 6, ink);
        const gaze = m ? m.gaze * (4 + 5 * m.glance) : 4;
        if (m && eyeHeight > 3) {
          ball(x, y, 17, eyeHeight + 2, ivory);
          ball(x + gaze, y, 8, eyeHeight, ink);
          ball(x + gaze + 2, y - eyeHeight * 0.37, 2.8, 2.8, ivory);
        } else {
          ball(x + gaze, y, 8, eyeHeight, ink);
          if (!blink) ball(x + gaze + 2, y - 5, 3, 3, ivory);
        }
      }
      const { mouth } = plan[i];
      const f = Math.min(mouth?.length - 1, Math.floor(t * 24));
      const opening = mouth
        ? m
          ? 0.76 * mouth[f] + 0.16 * (mouth[f - 1] || 0) + 0.08 * (mouth[f + 1] || 0)
          : mouth[f]
        : m
          ? max(0, sin(beat * 2.5)) ** 0.65
          : Number(sin(beat * 2.5) > 0.04);
      if (speaker && moving && opening > 0.1) {
        const jaw = m ? min(1, opening * 1.08) : opening;
        const width = face.mood === "amazed" ? 10 : face.smile > 12 ? 18 : m ? 10 + 6 * jaw : 14;
        ball(175, 193, width, 3 + 10 * jaw, ink);
        if (happy && jaw > 0.46) ball(175, 189, 12, 2.7, ivory);
        if (jaw > 0.6 && (m || face.smile > 12)) ball(175, 198, width * 0.53, 3, "#fa8467");
      } else if (m && !face.selected && feeling > 0.48 && ["amazed", "excited"].includes(face.turn.emotion)) {
        ball(175, 193, 7, 4 + 4 * feeling, ink);
      } else {
        c.beginPath();
        c.moveTo(158, 190);
        const curve = 190 + face.smile * (m ? 0.7 + 0.42 * face.reaction + 0.21 * feeling : 1);
        c.quadraticCurveTo(175, curve, 192, 190);
        c.lineWidth = 5;
        c.strokeStyle = ink;
        c.stroke();
      }
    }
    c.restore();
  }
  function render(c, plan, i, t, lead = actors[0], local = false, torso = null, stage = null) {
    const order = plan[i].order || [];
    const rank = (p) => (order.includes(p.name) ? order.indexOf(p.name) : actors.length);
    const group = plan[i].players?.map((name) => actors.find((p) => p.name === name)) ?? [
      lead,
      ...actors.filter((p) => p.name !== lead.name).sort((a, b) => rank(a) - rank(b)),
    ];
    const { amount, shot } = plan[i];
    if (
      !stage && amount &&
      [
        "sea",
        "rainbow",
        "sunset",
        "village",
        "sky",
        "rain",
        "storm",
        "forest",
        "mountain",
        "night",
        "walk",
        "growth",
        "city",
        "road",
      ].includes(shot)
    ) {
      const y = (local ? 958 : 716) - 54;
      const sand = ["sea", "rainbow", "sunset"].includes(shot);
      const green = ["forest", "growth", "village", "mountain"].includes(shot);
      c.save();
      const ground = c.createLinearGradient(0, y, 0, y + 137);
      ground.addColorStop(0, sand ? "#b87951" : green ? "#386357" : "#384358");
      ground.addColorStop(1, "#07132400");
      c.fillStyle = ground;
      c.beginPath();
      c.moveTo(0, y);
      c.bezierCurveTo(220, y + 29, 475, y - 26, 720, y + 9);
      c.lineTo(720, y + 138);
      c.lineTo(0, y + 138);
      c.fill();
      c.fillStyle = sand ? "#ffdfad68" : "#cce8ff3d";
      for (let n = 0; n < 29; n++)
        c.fillRect((n * 113) % 720, y + 24 + ((n * 49) % 50), 4 + ((n * 17) % 32), 2);
      c.restore();
    }
    for (let j = plan[i].amount - 1; j >= 0; j--)
      draw(c, plan, i, t, j, group[j], local, j === 0 ? torso : null, stage);
  }
  return { actors, plan, render, pose, turnAt };
})();
