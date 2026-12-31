// Original Brekay puppets for the Kisalora collection. All coordinates are in
// the 720 × 1280 camera space. A frame must also work when opened out of order.
globalThis.BrekayToon = (() => {
  const { sin, cos, PI, abs, max, min, sqrt, hypot } = Math;
  const clamp = (v, a = 0, b = 1) => max(a, min(b, v));
  const mix = (a, b, k) => a + (b - a) * k;
  const ease = (p) => clamp(p) ** 2 * (3 - 2 * clamp(p));
  const ramp = (t, a, b) => ease((t - a) / (b - a));
  const pulse = (t, a, b, c, d) => ramp(t, a, b) * (1 - ramp(t, c, d));
  const objects = [
    ["ball", /bola|sepakbola/],
    ["key", /kunci/],
    ["wallet", /dompet/],
    ["phone", /ponsel|handphone|\bhp\b|telepon|telpon|nelpon|menelepon|swafoto|selfie/],
    ["book", /buku|novel|komik|catatan|majalah/],
    ["apple", /apel|buah/],
    ["snack", /roti|gorengan|bakwan|kue|donat|camilan|jajanan|pisang goreng/],
    ["cup", /kopi|gelas|es teh|cangkir|\bteh(?:nya|ku|mu)?\b|jus|minuman|susu|air minum/],
    ["box", /paket|kado|hadiah|kotak|kardus|bungkusan/],
    ["umbrella", /payung/],
    ["can", /penyiram|gembor/],
  ];
  const commands = [
    ["kick", /(?:tendang|menendang|sepak bola|oper bola|giring bola)/],
    ["water", /(?:siram|menyirami?)/],
    ["umbrella", /(?:buka|kembang|pakai|pake|bentang|pasang|keluar)\w* (?:si )?payung/],
    [
      "give",
      /(?:serah|kasih|berikan|memberi|ngasih|beri dia|nih,? (?:buat|untuk)|ini (?:buat|untuk) kamu|oper(?:in)?\b|balikin|kembalikan|terima ini|sini,? (?:aku|ku) pegang)/,
    ],
    ["put", /(?:taruh|letak|simpan di|menaruh|meletak|turunkan)/],
    [
      "take",
      /(?:\bdap(?:at|et)(?:kan)? (?:bola|kunci|buku|payung|gelas|paket)|ambil|memungut|pungut|nemu|menemukan|angkat(?! hp| telepon)|meraih|raih|ngambil)/,
    ],
    ["drink", /(?:minum(?!an)|meneguk|teguk|seruput|nyeruput)/],
    ["eat", /(?:makan(?!an)|gigit|mengunyah|mencicip|cemil|nyemil|cicip|lahap)/],
    ["read", /(?:baca|membuka buku|buka buku)/],
    ["call", /(?:nelpon|menelepon|telepon|telpon|angkat hp|hubungi)/],
    ["retreat", /\b(?:mundur|menjauh|melangkah ke belakang)\b/],
    ["run", /(?:lari|berlari|kejar|mengejar|buruan|cepetan|kabur)/],
    [
      "walk",
      /(?:\bjalan\b(?! (?:raya|kota))|berjalan|melangkah|menyusuri|menuju|mendekat|nyamperin|menghampiri|berangkat|pergi|belok|ikuti aku|ikut aku|kemari|ke sana|pulang|nyebrang|menyeberang|yuk,? ke)/,
    ],
    ["carry", /(?:bawa(?!ng)|mengantar|menggenggam|pegang)/],
    ["jump", /(?:lompat|meloncat|hore|berhasil|menang\b|yes!)/],
    ["wave", /(?:dadah|selamat tinggal|melambai|halo|hai\b|sampai jumpa)/],
    ["search", /(?:cari|hilang|jatuh|mana\b|menunduk|membungkuk)/],
    ["point", /(?:lihat|perhati|menunjuk|sebelah|di atas|tuh\b|di situ|di sana)/],
  ];
  const itemOf = (s) => objects.find(([, re]) => re.test(s))?.[0];
  const actionOf = (s) => {
    const clean = s
      .replace(/\b(?:terima kasih|makasih|kasih sayang|jalan raya|jalan kota)\b/g, "")
      .replace(/\b(?:jangan|belum|nggak|tidak|gak|ga)\s+(?:usah |boleh |perlu )?\w+/g, "");
    return commands.find(([, re]) => re.test(clean))?.[0];
  };
  const forced = {
    kick: "ball",
    water: "can",
    read: "book",
    drink: "cup",
    call: "phone",
    umbrella: "umbrella",
  };
  const uses = new Set(["take", "put", "give", "carry", "eat", ...Object.keys(forced)]);
  function allowedProps(action) {
    if (!action) return null;
    if (action === "eat") return ["apple", "snack"];
    if (forced[action]) return [];
    return uses.has(action) || action === "search" || action === "point" ? null : [];
  }
  const tracks = new WeakMap();
  function groupOf(row, lead) {
    const { actors } = BrekayCast;
    if (row.players) return row.players.map((n) => actors.find((p) => p.name === n)).slice(0, row.amount);
    const rank = (p) => (row.order?.includes(p.name) ? row.order.indexOf(p.name) : actors.length);
    return [lead, ...actors.filter((p) => p.name !== lead.name).sort((a, b) => rank(a) - rank(b))].slice(
      0,
      row.amount,
    );
  }

  // Resolve the actor and the item once per cut. Names, not the order of
  // speakers or the order in which frames render, determine possession.
  function direct(scenes, cast) {
    const cached = tracks.get(cast.plan);
    if (cached?.scenes === scenes && cached.camera === cast.camera) return cached.result;
    const topic = (scenes[0]?.topic || "").toLowerCase();
    let held = null,
      lastItem = itemOf(topic),
      lastLocation;
    const result = scenes.map((scene, i) => {
      const row = cast.plan[i],
        people = groupOf(row, cast.lead || BrekayCast.actors[0]);
      const ids = people.map((p) => p.name);
      const arriving = !i || lastLocation !== scene.plate;
      lastLocation = scene.plate;
      if (held && !ids.includes(held.name)) held = null;
      const text = scene.text.toLowerCase();
      const lines = scene.turns?.length ? scene.turns : [{ text }];
      const explicit = scene.motion && scene.motion !== "auto";
      let cues = lines.map((line, index) => {
        const words = line.text.toLowerCase();
        const name = ids.find((name) => words.includes(name.toLowerCase()));
        const actor = ids.indexOf(line.speaker || name);
        const other =
          /^(?:(?:kok |kenapa )?kamu (?:mundur|menjauh)|tolong|coba kamu|coba di|coba minum|kamu|ayo kamu|cepet|bantu|ambilkan|ambilin)\b/.test(
            words,
          );
        const j = max(0, actor);
        return {
          move: actionOf(words),
          who: other && people.length > 1 ? (j === 0 ? 1 : 0) : j,
          index,
          item: itemOf(words),
        };
      });
      if (explicit) cues = [{ ...cues[0], move: scene.motion }];
      else {
        cues = cues.filter((q, j, all) => q.move && q.move !== all[j - 1]?.move);
        // A line can react to an event without naming the action. Resolve the
        // director's visual cue to the same closed vocabulary as speech.
        const result = scene.art?.after?.toLowerCase();
        if (result && people.length && !cues.some((q) => uses.has(q.move))) {
          const move = actionOf(result);
          const item = itemOf(result);
          const named = ids.findIndex((id) => new RegExp("\\b" + id + "\\b", "i").test(result));
          const physical = move && uses.has(move);
          const related =
            !item ||
            item === itemOf(text) ||
            item === lastItem ||
            item === itemOf(topic) ||
            item === scene.prop;
          if (
            move &&
            related &&
            (!cues.length || physical || (walk(move) && cues.every((q) => q.move === "point"))) &&
            (!physical || item || held || scene.prop || forced[move])
          ) {
            const who = named >= 0 ? named : max(0, ids.indexOf(lines[0].speaker));
            cues = [{ move, item, who, index: 0 }];
          }
        }
      }
      const fallback =
        scene.shot === "walk" ? "walk" : (!i && actionOf(topic)) || (arriving ? "walk" : "react");
      // A default entrance is staging, not a story cue for the camera.
      if (!cues.length) cues.push({ move: fallback, who: 0 });
      // Leave the hand enough time to reach its target on very short lines.
      if (cues.length > 1 && ((scene.frames || 120) < 46 || !uses.has(cues[1].move)))
        cues = [cues.find((q) => uses.has(q.move)) || cues[0]];
      const split =
        cues.length > 1 ? clamp((lines[1].startMs * 0.024) / (scene.frames || 120), 0.38, 0.62) : 1;
      const beats = cues.map((cue, k) => {
        let { who, move } = cue;
        if (!people.length) move = "react";
        if (move === "give" && people.length < 2) move = "carry";
        if (scene.performer && ids.includes(scene.performer)) who = ids.indexOf(scene.performer);
        const subject = scene.prop || cue.item || itemOf(text);
        let item = forced[move] || subject || held?.item || lastItem;
        if (scene.prop && !uses.has(move) && !explicit && move === "react") move = "take";
        if (move === "eat" && !["apple", "snack"].includes(item)) item = "snack";
        if (uses.has(move) && !item) item = scene.plate === "warung" ? "cup" : "box";
        if (item) lastItem = item;
        if (
          uses.has(move) &&
          held?.item === item &&
          !scene.performer &&
          (["give", "put"].includes(move) ||
            (!explicit && !subject && ["drink", "eat", "carry", "read", "call"].includes(move)))
        )
          who = ids.indexOf(held.name);
        const target = ids.findIndex((name, j) => j !== who && text.includes(name.toLowerCase()));
        const to = target >= 0 ? target : who === 0 ? 1 : 0;
        const before = held;
        if (uses.has(move)) {
          held = ["put", "kick"].includes(move) ? null : { item, name: ids[move === "give" ? to : who] };
        } else if (held) item = held.item;
        const table =
          /meja|etalase|konter/.test(text) ||
          (["warung", "rumah"].includes(scene.plate) &&
            ["cup", "snack", "book", "apple"].includes(item) &&
            !/lantai|tanah|jatuh/.test(text));
        const line = explicit ? { text } : lines[cue.index];
        return {
          move,
          who,
          to,
          item,
          table,
          before,
          after: held,
          line,
          from: k ? split : 0,
          until: k ? 1 : split,
        };
      });
      return { people, beats, arriving, row, scene };
    });
    if (cast.camera === "orbit") BrekayCamera.plan(result);
    tracks.set(cast.plan, { scenes, camera: cast.camera, result });
    return result;
  }

  const sizes = [0, 1.12, 0.94, 0.71, 0.55, 0.44];
  const walk = (move) => move === "walk" || move === "run";
  function state(track, t, stage = {}) {
    const { people, beats, row, scene } = track;
    const duration = (scene.frames || 120) / 24;
    const u = clamp(t / duration);
    const beat = beats.find((b) => u < b.until) || beats.at(-1);
    const p = clamp((u - beat.from) / (beat.until - beat.from));
    const { move, who, to, item } = beat;
    const total = people.length;
    const turn = row.turns?.length ? BrekayCast.turnAt(row, t) : null;
    const runner = move === "run";
    const traveling = walk(move);
    const approaching = move === "take" || move === "kick";
    const depth = traveling ? ramp(p, 0, 0.96) : approaching ? ramp(p, 0, 0.39) : 1;
    const base = sizes[total] * (1 + (stage.push || 0) * 0.34);
    const T = t + (scene.startFrame || 0) / 24;
    const order = Array.from({ length: total }, (_, j) => (j % 2 ? total - 1 - (j >> 1) : j >> 1));
    // For an exchange in a crowd, keep the two active people next to each
    // other in the foreground. The other actors arc behind their sightline.
    const front = total > 2 && uses.has(move);
    if (front) {
      const rest = order.map((_, j) => j).filter((j) => j !== who && j !== to);
      order[who] = 0;
      order[to] = 1;
      rest.forEach((j, k) => (order[j] = k + 2));
    }
    const poses = people.map((person, j) => {
      const active = who === j;
      const back = front && order[j] >= 2;
      const direction = total === 1 ? 1 : front ? (order[j] === 0 ? 1 : -1) : order[j] < total / 2 ? 1 : -1;
      const retreat = active && move === "retreat";
      const stepBack = retreat ? ramp(p, 0.06, 0.76) : 0;
      const start = traveling || (approaching && active);
      const path = start ? depth : 1;
      const offset =
        total === 1
          ? uses.has(move)
            ? -87
            : 0
          : front
            ? back
              ? (order[j] - 2 - (total - 3) / 2) * 136
              : -direction * 154
            : (order[j] - (total - 1) / 2) * (total === 2 ? 322 : 684 / total);
      const size = front ? (back ? 0.52 : 0.89) : base;
      const s = size * (1 - (1 - path) * (traveling ? 0.37 : 0.18) - stepBack * 0.1);
      const runX = total === 1 ? 318 : total === 2 ? 110 : 52;
      const dx = traveling
        ? runX * (path - 1) + (total === 1 ? 159 : 26)
        : approaching && active
          ? -direction * 62 * (1 - path)
          : 0;
      const alley = stage.set === "gang" && stage.camera !== "orbit" && traveling;
      const retreatX = -direction * (total > 2 ? 28 : 73);
      const x =
        360 + offset * (0.88 + 0.12 * path) + dx + (alley ? 126 * (1 - path) : 0) + retreatX * stepBack;
      const cycles = traveling
        ? max(2, Math.round(duration * (beat.until - beat.from) * (runner ? 2.26 : 1.32)))
        : 1;
      const stepX = retreat
        ? retreatX
        : (traveling ? runX + offset * 0.12 : direction * 62 + offset * 0.12) / cycles;
      const y = (back ? 554 : 892) - (1 - path) * (traveling ? 163 : 53) - stepBack * 48;
      const footfall = retreat
        ? sin(PI * stepBack)
        : start
          ? ramp(path, 0, 0.09) * (1 - ramp(path, 0.89, 1))
          : 0;
      const phase = (retreat ? stepBack : cycles * path + j * 0.39) * 2 * PI;
      const stride = sin(phase) * footfall;
      const pick = active && (move === "take" || move === "put");
      const bend = pick
        ? pulse(p, move === "take" ? 0.32 : 0.12, 0.49, 0.59, move === "take" ? 0.91 : 0.85)
        : active && move === "search"
          ? 0.58 * pulse(p, 0.13, 0.32, 0.63, 0.9)
          : 0;
      const crouch = bend * (beat.table && pick ? 0.27 : 1);
      const kick =
        active && move === "kick"
          ? pulse(p, 0.41, 0.55, 0.59, 0.8) - 0.6 * pulse(p, 0.23, 0.34, 0.35, 0.49)
          : 0;
      const jump = move === "jump" ? 100 * max(0, sin(PI * clamp((p - 0.2 - j * 0.035) / 0.5))) : 0;
      const live = turn ? turn.speaker === person.name : !j;
      const speaking = turn ? live && turn.active : live && !!row.mouth;
      const voice = row.mouth?.[Math.floor(t * 24)] ?? 0.5 + 0.38 * sin(27 * t);
      const mood = turn?.emotion || row.emotion || scene.emotion || "neutral";
      const emphasis = live && turn ? pulse(turn.elapsed, -0.06, 0.18, 0.25, 0.52) : 0;
      const nod = turn ? pulse(turn.elapsed, live ? 0 : 0.14, 0.29, 0.36, 0.53) : 0;
      const bounce = abs(sin(phase)) * footfall * (runner ? 24 : 10) + jump;
      const hipY = -123 + 61 * crouch - bounce + sin(T * 3 + j) * 2;
      const lean = bend * 54 + (runner ? 19 : 6) * footfall + emphasis * 7;
      const shoulder = hipY - 96 + crouch * 30;
      const head = [lean + 3 + bend * 23, shoulder - 116 + 8 * nod + 10 * crouch];
      const lookDown =
        move === "kick" || move === "search" || move === "take" || move === "put" ? 1 - ramp(p, 0.6, 1) : 0;
      const dir = direction;
      return {
        x,
        y,
        s,
        dir,
        phase,
        footfall,
        stride,
        stepX,
        stepY: retreat ? -48 : (traveling ? 163 : 53) / cycles,
        kick,
        crouch,
        hipY,
        lean,
        shoulder,
        head,
        bounce,
        person,
        active,
        speaking,
        voice,
        mood,
        live,
        emphasis,
        nod,
        lookDown,
        back,
        target: null,
        hands: [],
        t: T,
        j,
      };
    });
    const shop = stage.set === "warung" && ["cup", "snack", "apple", "book"].includes(item);
    const out = {
      poses,
      beat,
      p,
      t: T,
      traveling,
      depth,
      stage,
      prop: null,
      stand: shop ? [360, 892, 0.94] : null,
    };
    if (!poses.length) return out;
    stage.layout?.(out);
    positionProps(out);
    return out;
  }
  const point = (a, x, y) => [a.x + a.dir * x * a.s, a.y + y * a.s];
  const between = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
  const restHeight = {
    ball: 43,
    cup: 40,
    key: 13,
    book: 26,
    phone: 30,
    snack: 32,
    can: 41,
    box: 41,
    wallet: 24,
    apple: 32,
    umbrella: 36,
  };
  function positionProps(out) {
    const { poses, beat, p, stage } = out;
    const { move, who, to, item, before, table } = beat;
    let a = poses[who],
      b = poses[to];
    const held = poses.find((person) => person.person.name === before?.name);
    const handling = uses.has(move);
    if (!handling && held) a = held;
    const carry = (person) =>
      point(person, 118 + person.lean * 0.5, person.shoulder + 46 + 5 * sin(out.t * 4));
    const grip = (person, pos, edge = 20) => {
      person.target = [
        ((pos[0] - person.x) / person.s) * person.dir - edge,
        (pos[1] - person.y) / person.s + 8,
      ];
    };
    const isUmbrella = move === "umbrella" || (held && item === "umbrella" && !handling);
    if (stage.wet || isUmbrella) {
      poses.forEach((v) => {
        v.rain = !!stage.wet || (v === a && isUmbrella);
      });
      if (isUmbrella) a.open = ramp(p, 0.12, 0.44);
    }
    // Keep the ball on the ground between a kick and a pickup, even when
    // both speakers are just reacting. It is excluded from scenic layers.
    if (item === "ball" && !handling && !held && !isUmbrella) {
      const s = sizes[poses.length];
      const x = poses.length === 1 ? 477 : 360;
      out.prop = { item, s, pos: [x, 892 - 43 * s], angle: 0, dir: a.dir, progress: 0 };
      return;
    }
    if (isUmbrella || (!handling && !held && !["search", "point"].includes(move)) || !item) return;
    const s = a.s;
    let pos = carry(a),
      angle = 0,
      progress = 0;
    if (move === "take" || move === "put" || (!handling && !held)) {
      const onTable = table && !["ball", "umbrella"].includes(item);
      const x =
        a.x +
        a.dir *
          (137 + (move === "take" ? 62 * (1 - out.depth) : 0)) *
          (s / (move === "take" ? 0.82 + 0.18 * out.depth : 1));
      const y = a.y + (move === "take" ? 53 * (1 - out.depth) : 0);
      const size = move === "take" ? s / (0.82 + 0.18 * out.depth) : s;
      if (onTable && !out.stand) out.stand = [x, y, size];
      const dest = [x, y - size * ((onTable ? 108 : 0) + restHeight[item])];
      const mixIn = move === "take" ? ramp(p, 0.54, 0.91) : move === "put" ? 1 - ramp(p, 0.16, 0.51) : 0;
      pos = between(dest, pos, mixIn);
      if (handling) {
        const reaching = move === "take" ? ramp(p, 0.31, 0.5) : 1 - ramp(p, 0.58, 0.82);
        grip(a, pos);
        a.reach = reaching;
      }
    } else if (move === "give" && b) {
      const handoff = [(a.x + b.x) / 2, (a.y + b.y) / 2 - 188 * s];
      pos =
        p < 0.5
          ? between(pos, handoff, ramp(p, 0.12, 0.46))
          : between(handoff, carry(b), ramp(p, 0.55, 0.89));
      grip(a, pos);
      grip(b, pos);
      a.reach = 1 - ramp(p, 0.53, 0.76);
      b.reach = ramp(p, 0.23, 0.47);
    } else if (move === "kick") {
      const begin = point(a, 137, -43);
      begin[0] += a.dir * (62 + 137 * s * 0.18) * (1 - out.depth);
      begin[1] = 892 - 43 * s;
      const end = b ? point(b, 75, -43) : [clamp(begin[0] + a.dir * 264, 45, 675), begin[1] - 108];
      progress = ramp(p, 0.5, 0.98);
      pos = between(begin, end, progress);
      pos[1] -= abs(sin(PI * progress * 2)) * 158 * s * (1 - progress * 0.74);
      angle = a.dir * progress * PI * 2;
    } else {
      if (move === "drink" || move === "eat") {
        progress = pulse(p, 0.12, 0.4, 0.64, 0.9);
        const mouth = point(
          a,
          a.head[0] + (move === "eat" ? 50 : 58),
          a.head[1] + (move === "eat" ? 79 : 94),
        );
        pos = between(pos, mouth, progress);
        angle = -0.67 * progress * a.dir;
        a.sip = progress;
        a.lookDown = 0.55 * progress;
      } else if (move === "read" || move === "call") {
        progress = pulse(p, 0.03, 0.24, 0.79, 0.98);
        const read = move === "read";
        pos = between(pos, point(a, read ? 78 : 102, read ? -226 : a.head[1] + 18), progress);
        angle = a.dir * (read ? 0.06 : -0.21) * progress;
        a.lookDown = read ? progress : 0;
      } else if (move === "water") {
        progress = pulse(p, 0.12, 0.33, 0.68, 0.9);
        angle = a.dir * 0.85 * progress;
        pos = point(a, 99, -162 - 18 * progress);
        out.plant = point(a, 169, 0);
      }
      grip(a, pos, move === "read" ? 33 : 18);
    }
    out.prop = { item, pos, s, angle, progress, dir: a.dir, bite: move === "eat" && p > 0.54 };
  }

  // A two-segment limb bends at the elbow or knee while its end stays on the
  // moving target. The default bend is below the hand and ahead of the foot.
  function joint(start, end, length, sign) {
    const dx = end[0] - start[0],
      dy = end[1] - start[1];
    const dist = max(0.01, hypot(dx, dy));
    const k = (sign * sqrt(max(0, length * length - dist * dist * 0.25))) / dist;
    return [(start[0] + end[0]) / 2 - dy * k, (start[1] + end[1]) / 2 + dx * k];
  }
  const ink = "#261a2b",
    cream = "#fff4da";
  const palette = {
    Nara: ["#ff6842", "#c93838", "#ffbf72", "#442237", "#74384a", "#343557", "#ffc938"],
    Arga: ["#3d87db", "#2451a8", "#88d5ff", "#2a2034", "#554058", "#294567", "#ffb734"],
    Damar: ["#169780", "#11645f", "#81e6c0", "#28192b", "#543241", "#46324d", "#ffb438"],
    Alya: ["#ffd050", "#e5873c", "#ffeb9b", "#57427e", "#9774c1", "#4a305e", "#ec758e"],
    Wira: ["#9760de", "#5a3595", "#d3acff", "#342337", "#613a49", "#343758", "#a4e256"],
  };

  // Shared vector primitives for silhouettes, cloth, facial features, and props.
  function brushes(c) {
    const finish = (fill, color, weight) => {
      if (fill) {
        c.fillStyle = fill;
        c.fill();
      }
      if (color && weight) {
        c.strokeStyle = color;
        c.lineWidth = weight;
        c.stroke();
      }
    };
    const oval = (x, y, w, h, fill, color = null, weight = 0, angle = 0) => {
      c.beginPath();
      c.ellipse(x, y, w, h, angle, 0, PI * 2);
      finish(fill, color, weight);
    };
    const box = (x, y, w, h, r, fill, color = null, weight = 0) => {
      c.beginPath();
      c.roundRect(x, y, w, h, r);
      finish(fill, color, weight);
    };
    const curve = (points, fill, color = ink, weight = 6) => {
      c.beginPath();
      c.moveTo(...points[0]);
      for (let n = 1; n < points.length; n++) {
        const v = points[n];
        if (v.length === 2) c.lineTo(...v);
        else if (v.length === 4) c.quadraticCurveTo(...v);
        else c.bezierCurveTo(...v);
      }
      if (fill) c.closePath();
      finish(fill, color, weight);
    };
    const line = (color, weight, ...points) => curve(points, null, color, weight);
    const grad = (y, h, a, b) => {
      const g = c.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, a);
      g.addColorStop(1, b);
      return g;
    };
    const at = (x, y, angle, scaleX, scaleY, fn) => {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.scale(scaleX, scaleY);
      fn();
      c.restore();
    };
    return { c, oval, box, line, curve, grad, at };
  }

  function hairBack(g, v) {
    const { oval, curve, line, at } = g,
      { person, t } = v;
    const [, , , hair, shine, , gold] = palette[person.name];
    if (person.hair === "bun") {
      const sway = sin(t * 4) * 0.04 + v.stride * 0.16;
      at(-79, -63, sway, 1, 1, () => {
        curve(
          [
            [0, -9],
            [-38, -65, -111, -38, -83, 25],
            [-72, 47, -50, 59, -69, 84],
            [-7, 78, -13, 35, 0, 20],
          ],
          hair,
          ink,
          8,
        );
        curve(
          [
            [-23, -11],
            [-61, -38, -88, -1, -69, 26],
            [-67, 2, -55, -11, -23, -11],
          ],
          shine,
          null,
          0,
        );
        line(shine, 6, [-50, 25], [-25, 46, -44, 65]);
        oval(-2, 7, 16, 29, gold, ink, 6, -0.38);
      });
    }
    if (person.hair === "scarf") {
      curve(
        [
          [-108, -22],
          [-101, -167, 70, -141, 102, -48],
          [112, 62, 104, 88, 129, 133],
          [62, 129, 25, 179, -27, 149],
          [-84, 116, -100, 108, -126, 104],
          [-103, 54, -125, 24, -108, -22],
        ],
        hair,
        ink,
        8,
      );
    } else oval(-2, -17, 110, 100, hair, ink, 9);
  }

  function fringe(g, v) {
    const { curve, oval, line, grad, at } = g;
    const [main, deep, light, hair, shine, , gold] = palette[v.person.name];
    const kind = v.person.hair;
    if (kind === "scarf") {
      curve(
        [
          [-99, 40],
          [-144, -59, -62, -145, 19, -121],
          [96, -110, 129, -49, 99, 28],
          [83, -46, 38, -74, 27, -73],
          [-49, -56, -86, -25, -99, 40],
        ],
        grad(-116, 125, shine, hair),
        ink,
        8,
      );
      line("#cdb0e7", 6, [-98, -27], [-83, -88, -23, -98]);
      oval(-103, 56, 10, 10, gold, ink, 4);
    } else if (kind === "curls") {
      for (let k = 0; k < 7; k++) {
        const x = -93 + 31 * k,
          y = -39 - 53 * sin((k * PI) / 6);
        oval(x, y, 31, 34, hair, ink, 7);
        line(shine, 8, [x - 18, y - 5], [x - 14, y - 22, x + 4, y - 20]);
      }
      oval(0, -79, 86, 24, hair);
    } else if (kind === "crop") {
      curve(
        [
          [-107, -8],
          [-127, -116, -32, -135, 36, -112],
          [86, -95, 98, -71, 95, -50],
          [-22, -35],
        ],
        main,
        ink,
        9,
      );
      curve(
        [
          [-38, -112],
          [-18, -90, -19, -54, -23, -46],
          [86, -55],
          [73, -108, 10, -130, -38, -112],
        ],
        deep,
        null,
      );
      line(light, 7, [-92, -61], [-84, -91, -50, -97]);
      curve(
        [
          [-49, -53],
          [95, -66, 135, -48, 137, -33],
          [112, -19, 30, -21, -49, -53],
        ],
        gold,
        ink,
        7,
      );
      oval(-1, -116, 13, 8, gold, ink, 5);
    } else {
      const bangs = kind === "bun";
      curve(
        bangs
          ? [
              [-100, 25],
              [-132, -58, -70, -126, -9, -115],
              [52, -136, 122, -84, 101, -14],
              [65, -19, 59, -47, 53, -59],
              [43, -24, 4, -21, -19, -26],
              [-6, -39, -5, -48, -6, -58],
              [-22, -22, -51, -11, -77, -13],
              [-82, 14, -90, 22, -100, 25],
            ]
          : [
              [-95, 22],
              [-105, -6, -136, -52, -98, -85],
              [-73, -102, -76, -130],
              [-54, -121, -50, -115, -39, -104],
              [0, -140, 42, -141, 67, -122],
              [50, -116, 39, -106],
              [100, -110, 123, -54, 90, -22],
              [79, -45, 56, -54],
              [22, -17, -12, -18, -58, -25],
              [-40, -37, -38, -48],
              [-77, -38, -72, -10, -95, 22],
            ],
        grad(-102, 99, shine, hair),
        ink,
        8,
      );
      curve(
        [
          [-87, -55],
          [-72, -93, -44, -91, -23, -90],
          [-50, -79, -67, -69, -87, -55],
        ],
        "#ffffff33",
        null,
      );
      line("#ffffff27", 7, [-3, -83], [30, -101, 57, -83]);
      if (bangs) {
        line(gold, 9, [-84, -42], [-66, -56]);
        line("#ffd7a3", 6, [-77, -34], [-61, -47]);
      }
    }
  }

  function face(g, v) {
    const { oval, line, curve, box, at } = g;
    const { person, mood, live, speaking, t, j, lookDown } = v;
    const y = v.head[1],
      emotion = live
        ? mood
        : { excited: "happy", amazed: "curious", sad: "sad", serious: "serious" }[mood] || "neutral";
    const happy = ["happy", "excited"].includes(emotion);
    const worried = emotion === "sad" || emotion === "serious";
    const wide = emotion === "amazed" || emotion === "curious";
    const tilt =
      (worried ? 0.09 : wide ? -0.09 : -0.022) +
      v.nod * 0.072 +
      v.stride * 0.055 +
      0.13 * lookDown +
      0.021 * sin(4 * t + j);
    at(v.head[0], y, tilt, 1, 1, () => {
      hairBack(g, v);
      if (v.rear) {
        if (person.hair !== "scarf") {
          oval(0, 0, 109, 103, palette[person.name][3], ink, 7);
          if (person.hair === "crop") {
            oval(0, -42, 116, 78, palette[person.name][0], ink, 7);
            box(-32, 2, 64, 17, 8, ink);
          }
          line("#ffffff28", 10, [-70, -46], [-37, -82, 13, -72]);
        }
        return;
      }
      oval(-95, 22, 21, 25, person.skin, ink, 7);
      oval(-95, 23, 9, 11, "#a441413d");
      curve(
        [
          [-89, -26],
          [-75, -102, 64, -109, 94, -45],
          [110, -6, 109, 49, 83, 70],
          [53, 100, -13, 101, -54, 78],
          [-84, 61, -91, 29, -89, -26],
        ],
        person.skin,
        ink,
        8,
      );
      curve(
        [
          [-84, -8],
          [-68, 81, 19, 113, 88, 57],
          [36, 124, -101, 95, -84, -8],
        ],
        "#9e394237",
        null,
      );
      curve(
        [
          [-85, -6],
          [4, -18, 29, -71, 90, -17],
          [79, -82, -65, -87, -85, -6],
        ],
        "#ab42312b",
        null,
      );
      fringe(g, v);
      const blink = pulse((t + j * 0.71 + 0.5) % 2.82, 0.02, 0.078, 0.099, 0.18);
      at(14 - 10 * v.footfall, 6 + lookDown * 12, 0, 1, 1, () => {
        for (const sign of [-1, 1]) {
          const x = sign * 44;
          oval(x + sign * 10, 39, 18, 9, "#ed635977");
          for (let n = -1; n <= 1; n++)
            line("#fff3df80", 2, [x + sign * 10 + n * 8 - 2, 37], [x + sign * 10 + n * 8 - 4, 41]);
          const ry = (wide ? 24 : happy ? 18 : 21) * (1 - blink);
          if (person.glasses !== "none") {
            box(x - 35, -19, 70, 59, person.glasses === "square" ? 15 : 29, "#d8f5ff29", ink, 7);
            if (sign === 1) line(ink, 6, [-9, 6], [0, 1, 9, 6]);
          }
          if (ry < 4 || (happy && !speaking && v.nod > 0.62)) line(ink, 6, [x - 14, 15], [x, 0, x + 14, 15]);
          else {
            const gaze = 6 + sin(t * 3 + j) * 1.4 - v.footfall * 5;
            const eye = x + gaze;
            oval(x, 10, 19, ry, "#fffaf2", ink, 4);
            oval(eye, 11 + lookDown * 4, 12.6, ry * 0.82, ink);
            oval(eye + 1, 11 + ry * 0.49, 7, ry * 0.23, "#925039");
            oval(eye - 4, 9 - ry * 0.27, 4.5, ry * 0.21, "#fff");
            oval(eye + 5, 13 + ry * 0.17, 2.3, ry * 0.11, "#fff");
            if (person.hair === "bun" || person.hair === "scarf")
              line(ink, 4, [x + sign * 15, 10 - ry * 0.62], [x + sign * 22, 5 - ry * 0.73]);
          }
          const brow = (person.glasses === "none" ? -21 : -29) - v.emphasis * 7 - (wide && sign < 0 ? 8 : 0);
          const slope = emotion === "serious" ? -9 : worried ? 8 : 1;
          line(ink, 6, [x - 14 * sign, brow - slope], [x + sign * 2, brow - 6, x + sign * 16, brow + slope]);
        }
        line("#99403988", 3, [2, 26], [9, 29, 5, 31]);
        let open = (speaking ? 4 + v.voice * 21 : emotion === "amazed" ? 19 : 0) * (1 - (v.sip || 0));
        const w = wide ? 13 : happy ? 23 : 18;
        if (open > 5) {
          curve(
            [
              [-w, 50],
              [0, wide ? 45 : 55, w, 50],
              [w * 0.7, 50 + open * 1.42, -w * 0.72, 50 + open * 1.42, -w, 50],
            ],
            "#622837",
            ink,
            5,
          );
          if (open > 11) oval(0, 49 + open * 0.8, w * 0.57, open * 0.2, "#f58283");
          if (happy) line(cream, 4, [-w * 0.63, 53], [0, 55, w * 0.63, 53]);
        } else if (v.sip > 0.6) oval(4, 52, 5, 4, ink);
        else line(ink, 5, [-w * 0.8, 51], [1, worried ? 39 : happy ? 75 : 63, w * 0.8, 49]);
      });
    });
  }

  function feet(g, v, stick) {
    const { oval, box, curve, line, at } = g;
    const [main, deep, light, , , denim, gold] = palette[v.person.name];
    for (const sign of [-1, 1]) {
      const front = sign > 0,
        stride = sign * v.stride;
      // The stance foot compensates for the body's motion. The other foot
      // recovers forward with a lifted toe, then plants for the next step.
      const cycle = (v.phase / (2 * PI) + (front ? 0.5 : 0)) % 1;
      const recovery = max(0, sin(PI * (cycle - 0.5) * 2));
      const planted = (cycle < 0.5 ? 0.25 - cycle : -0.25 + 0.5 * ease(2 * cycle - 1)) * v.footfall;
      const lift = recovery * v.footfall * 41;
      const toe = front ? v.kick : 0;
      const x = sign * 36 + clamp((planted * v.stepX) / v.s, -21, 21) * v.dir + 90 * toe;
      const y = -24 - lift - 42 * abs(toe) + (planted * v.stepY) / v.s;
      const hip = [stick ? 0 : sign * 31, v.hipY - 4];
      const ankle = [x, y];
      const knee = joint(hip, ankle, 58, front ? -1 : 1);
      // A front view foreshortens the knee motion in a stride.
      knee[0] = mix((hip[0] + x) * 0.5, knee[0], 0.27 + 0.36 * v.crouch + 0.15 * v.footfall);
      const leg = [hip, knee, ankle];
      if (stick) {
        line(stick, 16, ...leg, [x + 24, y + 14]);
        oval(x + 9, y + 13, 24, 9, stick);
        continue;
      }
      line(ink, 51, ...leg);
      line(denim, 38, ...leg);
      line("#ffffff1f", 7, [hip[0] - 12, hip[1]], [knee[0] - 12, knee[1]]);
      at(x, y, 0.19 * stride - 0.32 * toe, front ? 1 : -1, 1, () => {
        box(-23, -25, 45, 20, 6, "#556585", ink, 5);
        curve(
          [
            [-29, 12],
            [-26, -14, -19, -19],
            [8, -18],
            [18, -9, 41, -12, 43, 12],
            [35, 18, -16, 20, -29, 12],
          ],
          front ? main : deep,
          ink,
          6,
        );
        box(-30, 7, 75, 14, 6, cream, ink, 5);
        line(cream, 6, [-15, 0], [-5, 0], [8, -11]);
        line(light, 4, [10, -5], [16, -12]);
        oval(-17, -9, 4, 4, gold);
      });
    }
  }

  function jacket(g, v) {
    const { curve, line, oval, box, at, grad } = g;
    const [main, deep, light, , , denim, gold] = palette[v.person.name];
    const n = v.person.name;
    const coat = n === "Arga" || n === "Damar";
    const lean = v.lean;
    at(lean * 0.48, v.hipY, Math.atan2(lean, 100), 1, 1, () => {
      box(-64, -124, 121, 46, 19, deep, ink, 7);
      curve(
        [
          [-61, -87],
          [-56, -115, -30, -117, 7, -117],
          [56, -113, 63, -94, 64, -70],
          [72, -11],
          [71, 10, 51, 14, 0, 14],
          [-62, 14, -69, 8, -68, -13],
        ],
        grad(-89, 100, main, deep),
        ink,
        8,
      );
      box(-60, -10, 120, 17, 7, deep);
      line("#ffffff44", 4, [-49, 1], [46, 1]);
      if (v.rear) {
        box(-54, -101, 108, 113, 30, deep, ink, 6);
        box(-44, -53, 88, 55, 12, gold, ink, 5);
        line(cream, 5, [-33, -33], [31, -33]);
        line(light, 6, [-36, -78], [-28, -88, 0, -87]);
        return;
      }
      if (coat) {
        curve(
          [
            [-21, -110],
            [-5, -86, 10, -86, 26, -110],
            [30, -3],
            [-25, -3],
          ],
          cream,
          ink,
          5,
        );
        line(gold, 8, [-20, -49], [23, -49]);
        line(deep, 5, [-20, -40], [23, -40]);
        line(light, 6, [-48, -17], [-39, -32]);
        line(light, 6, [49, -17], [40, -32]);
        for (let i = 0; i < 3; i++) oval(36, -69 + i * 22, 3, 3, cream);
      } else {
        curve(
          [
            [-50, -38],
            [-24, -54],
            [24, -54],
            [50, -38],
            [50, -14],
            [-50, -14],
          ],
          main,
          deep,
          5,
        );
        for (const side of [-1, 1]) {
          line(ink, 6, [side * 23, -96], [side * 28, -61]);
          line(cream, 3, [side * 23, -96], [side * 28, -61]);
          oval(side * 28, -61, 4, 5, cream);
        }
      }
      // Embroidered sun patch and a strap running behind the raised hand.
      if (n === "Arga" || n === "Wira") {
        oval(-40, -61, 10, 10, gold, ink, 3);
        line(cream, 3, [-44, -61], [-41, -58], [-36, -64]);
        return;
      }
      line(ink, 21, [-45, -105], [8, -55], [57, -12]);
      line(denim, 12, [-45, -105], [8, -55], [57, -12]);
      at(5, -57, 0.63, 1, 1, () => {
        box(-34, -17, 74, 43, 13, gold, ink, 6);
        line("#a44141", 4, [-25, -4], [29, -4]);
        box(16, -6, 6, 12, 2, cream);
        oval(-16, 9, 7, 7, cream);
        oval(-16, 9, 3, 3, deep);
      });
      line(light, 6, [-52, -81], [-54, -65]);
    });
  }

  function solveArm(v, sign, out) {
    const { move } = out.beat;
    const front = sign === 1,
      active = v.active && front;
    const stick = out.stage.skin;
    const origin = [v.lean + (stick ? 0 : sign * 52), v.shoulder + 17];
    const q = pulse(out.p, 0.05, 0.3, 0.68, 0.97);
    const gesture = v.live && v.speaking ? 0.58 + v.emphasis * 0.42 : 0.08;
    let hand = [
      v.lean * 0.55 + sign * 92 - v.stride * 19,
      v.shoulder + 132 - 31 * max(0, sign * v.stride) + 5 * sin(out.t * 4 + sign),
    ];
    if (front && !out.traveling)
      hand = between(hand, [v.lean + 129, v.shoulder + 29 + 12 * cos(out.t * 5)], gesture);
    if (active && move === "point") hand = between(hand, [v.lean + 174, v.shoulder - 29], q);
    if (active && move === "wave")
      hand = between(hand, [v.lean + 114 + sin(out.t * 14) * 22, v.shoulder - 90], q);
    if (move === "jump") hand = between(hand, [sign * 134, v.shoulder - 85], q);
    if (v.rain && !front) hand = [-113, v.shoulder + 26];
    if (front && v.target) hand = between(hand, v.target, v.reach ?? 1);
    const elbow = joint(origin, hand, 76, front ? 1 : -1);
    if (abs(hand[0] - origin[0]) < 76) {
      elbow[0] = mix(origin[0] + sign * 34, elbow[0], 0.32);
      elbow[1] = mix(elbow[1], origin[1] + 64, v.footfall);
    }
    return { origin, elbow, hand };
  }

  function arm(g, v, sign, out) {
    const { line, oval } = g;
    const [main, deep, light] = palette[v.person.name];
    const { move } = out.beat;
    const front = sign === 1,
      active = v.active && front,
      stick = out.stage.skin;
    const q = pulse(out.p, 0.05, 0.3, 0.68, 0.97);
    const { origin, elbow, hand } = solveArm(v, sign, out);
    const sleeve = [origin, elbow, hand];
    if (stick) {
      const color = stickColor(stick);
      line(color, 14, ...sleeve);
      v.hands[front ? 1 : 0] = hand;
      oval(...hand, 13, 14, color);
      if (active && move === "point") line(color, 9, hand, [hand[0] + 26, hand[1] - 9]);
      return;
    }
    line(ink, 48, ...sleeve);
    line(front ? main : deep, 35, ...sleeve);
    line(
      front ? light : "#ffffff2a",
      6,
      [origin[0] - sign * 7, origin[1] - 6],
      [elbow[0] - sign * 10, elbow[1]],
    );
    const cuff = between(elbow, hand, 0.76);
    line(ink, 44, cuff, between(cuff, hand, 0.35));
    line(light, 33, cuff, between(cuff, hand, 0.35));
    v.hands[front ? 1 : 0] = hand;
    oval(...hand, 19, 20, v.person.skin, ink, 6);
    if (active && move === "point" && q > 0.65 && !v.target) {
      line(ink, 18, hand, [hand[0] + 29, hand[1] - 8]);
      line(v.person.skin, 10, hand, [hand[0] + 29, hand[1] - 8]);
    }
    if (active && move === "wave" && q > 0.4 && !v.target) {
      for (let r = -1; r <= 1; r++) {
        const end = [hand[0] + r * 14, hand[1] - 29 + abs(r) * 4];
        line(ink, 15, hand, end);
        line(v.person.skin, 9, hand, end);
      }
    }
    oval(hand[0] - 4, hand[1] - 5, 8, 5, "#ffffff4d");
  }

  function umbrella(g, v) {
    const { line, oval, curve, at } = g;
    const [main, deep, light] = palette[v.person.name];
    const width = v.open == null ? 1 : 0.14 + 0.86 * v.open;
    const top = v.head[1] - 166;
    line(ink, 12, [-115, v.shoulder + 60], [-5, top]);
    line("#cfddec", 5, [-115, v.shoulder + 60], [-5, top]);
    at(-5, top, 0, width, 1, () => {
      line(ink, 10, [0, -112], [0, -91]);
      curve(
        [
          [-167, 3],
          [-144, -129, 143, -129, 167, 3],
          [132, -12, 91, -12, 76, 4],
          [33, -11, -38, -10, -76, 4],
          [-108, -12, -137, -12, -167, 3],
        ],
        deep,
        ink,
        8,
      );
      curve(
        [
          [-76, 3],
          [-63, -132, 62, -132, 76, 3],
          [46, -9, -43, -9, -76, 3],
        ],
        main,
        ink,
        6,
      );
      line(light, 6, [-111, -39], [-99, -60, -72, -64]);
      oval(0, -109, 7, 7, main, ink, 4);
    });
  }

  const stickColor = (skin) => (skin === "stick-crt" ? "#ccffea" : skin === "stick-noir" ? "#ffefcc" : ink);
  function stickFigure(g, v, out) {
    const { oval, at, line, curve } = g;
    const skin = out.stage.skin;
    const col = stickColor(skin);
    const color = palette[v.person.name][0];
    const crt = skin === "stick-crt";
    const eye = crt ? "#132e3d" : ink;
    const face = crt ? col : skin === "stick-board" ? "#fffefa" : "#fffcf2";
    feet(g, v, col);
    line(col, 19, [0, v.hipY], [v.lean, v.shoulder + 12], [v.head[0], v.head[1] + 51]);
    arm(g, v, -1, out);
    arm(g, v, 1, out);
    const neck = [v.lean, v.shoulder - 9];
    line(color, 19, [neck[0] - 16, neck[1]], [neck[0] + 17, neck[1] + 6]);
    line(color, 11, neck, [neck[0] - 41, neck[1] + 33 + sin(out.t * 6) * 6]);
    at(v.head[0], v.head[1] + 6, 0.07 * v.stride + 0.12 * v.nod + 0.15 * v.lookDown, 1, 1, () => {
      const type = v.person.hair;
      if (type === "bun") oval(-63, -72, 29, 29, color, eye, 6);
      if (type === "curls") for (let n = -1; n < 2; n++) oval(37 * n, -78, 24, 24, eye);
      oval(0, 0, 85, 86, face, crt ? col : ink, 9);
      if (type === "wave") line(eye, 7, [-31, -78], [-43, -111], [-18, -86], [-8, -112]);
      if (type === "scarf") line(color, 11, [-70, -27], [-39, -60], [8, -79], [61, -57]);
      if (type === "crop") line(eye, 10, [-38, -77], [15, -85], [46, -67]);
      if (crt) g.c.shadowBlur = 0;
      const sad = ["sad", "serious", "angry"].includes(v.mood);
      const blink = (out.t + v.j * 0.9) % 3.3 < 0.12;
      for (const x of [-17, 43]) {
        const y = v.lookDown * 14;
        oval(x, y, 6, blink ? 1.5 : 11, eye);
        if (v.person.glasses !== "none") oval(x, y, 24, 23, null, eye, 4);
        line(eye, 4, [x - 10, y - 33], [x + 10, y - 33 + (sad ? 6 : 0)]);
      }
      if (v.person.glasses !== "none") line(eye, 4, [8, 3], [19, 3]);
      if (v.speaking) oval(16, 40, 15, 4 + 14 * v.voice, eye);
      else line(eye, 5, [-1, sad ? 47 : 37], [15, sad ? 38 : 46], [34, sad ? 46 : 34]);
    });
  }

  function drawPerson(g, v, out) {
    const { oval, at, line } = g;
    if (out.stage.card) return out.stage.card(g, v, out, solveArm, joint);
    const { x, y, s, dir } = v;
    at(x, y, 0, s * dir, s, () => {
      oval(0, 0, 114, 18, "#1c0c2b26");
      oval(0, 0, 81, 10, "#1c0c2b36");
      if (v.rain) umbrella(g, v);
      if (out.stage.skin) return stickFigure(g, v, out);
      feet(g, v);
      arm(g, v, -1, out);
      jacket(g, v);
      face(g, v);
      arm(g, v, 1, out);
      if (v.emphasis > 0 && ["amazed", "excited", "curious"].includes(v.mood) && !v.rain) {
        at(v.head[0], v.head[1] - 142, 0, 1, 1, () => {
          for (const i of [-1, 0, 1]) {
            const a = [20 * i, -2 + abs(i) * 6],
              b = [i * (20 + 14 * v.emphasis), a[1] - 29 * v.emphasis];
            line(ink, 14, a, b);
            line("#ffde4d", 7, a, b);
          }
        });
      }
    });
  }

  function furniture(g, out) {
    const { at, oval, box, line, curve } = g;
    if (out.stand) {
      const [x, y, s] = out.stand;
      at(x, y, 0, s, s, () => {
        oval(3, 0, 106, 16, "#24112740");
        for (const x of [-65, 49]) {
          box(x, -105, 21, 105, 4, "#94513b", ink, 6);
          line("#eea35b", 4, [x + 6, -79], [x + 6, -11]);
        }
        box(-84, -102, 168, 24, 6, "#ac5e39", ink, 6);
        curve(
          [
            [-86, -101],
            [-65, -123],
            [66, -123],
            [86, -101],
          ],
          "#efae66",
          ink,
          6,
        );
        line("#ffe4a3", 4, [-69, -104], [70, -104]);
      });
    }
    if (out.plant) {
      const a = out.poses[out.beat.who];
      at(...out.plant, 0, a.s, a.s, () => {
        oval(0, 0, 62, 10, "#33204246");
        curve(
          [
            [-45, -58],
            [45, -58],
            [33, -6],
            [-31, -6],
          ],
          "#e98149",
          ink,
          6,
        );
        box(-50, -64, 100, 18, 6, "#ffb564", ink, 6);
        const rise = ramp(out.p, 0.35, 0.86);
        line("#215435", 8, [0, -63], [0, -97 - rise * 38]);
        for (const side of [-1, 1]) {
          const h = -82 - rise * 14;
          curve(
            [
              [0, h],
              [side * 17, h - 34, side * 44, h - 27],
              [side * 41, h + 1, 0, h + 7],
            ],
            "#6bc45f",
            "#235646",
            5,
          );
        }
        if (rise > 0)
          at(0, -100 - 36 * rise, 0, rise, rise, () => {
            for (let i = 0; i < 6; i++)
              oval(18 * cos((i * PI) / 3), 18 * sin((i * PI) / 3), 13, 13, "#ff7491", "#7e3146", 3);
            oval(0, 0, 14, 14, "#ffcf43", ink, 4);
          });
      });
    }
  }

  function object(g, out) {
    if (!out.prop) return;
    const { item, pos, s, angle, progress, dir, bite } = out.prop;
    const { at, box, curve, line, oval, grad } = g;
    if (item === "ball" && out.beat.move === "kick")
      oval(pos[0], out.poses[out.beat.who].y, 43 * s, 9 * s, "#190f274d");
    at(...pos, angle, s * dir, s, () => {
      if (item === "ball") {
        oval(0, 0, 42, 42, grad(-35, 78, cream, "#abbad1"), ink, 6);
        for (let n = 0; n < 5; n++)
          at(0, 0, (2 * n * PI) / 5, 1, 1, () => {
            line(ink, 3, [0, 13], [0, 36]);
            curve(
              [
                [-13, 39],
                [0, 29],
                [14, 39],
                [0, 43],
              ],
              ink,
              null,
            );
          });
        curve(
          [
            [0, -15],
            [16, -4],
            [10, 13],
            [-10, 13],
            [-15, -4],
          ],
          "#283559",
          ink,
          4,
        );
        oval(-19, -20, 11, 5, "#ffffffaa", null, 0, -0.59);
      } else if (item === "cup") {
        curve(
          [
            [-27, -26],
            [26, -26],
            [20, 35],
            [-18, 35],
          ],
          "#fff7dc",
          ink,
          6,
        );
        box(-26, -10, 52, 35, 5, "#169587", ink, 4);
        oval(0, 5, 9, 12, "#ffdf71", null, 0, 0.48);
        line(ink, 3, [4, -4], [-2, 6], [-4, 12]);
        box(-31, -35, 62, 13, 5, "#514053", ink, 5);
        if (!progress)
          for (let j = 0; j < 2; j++) {
            const x = j * 19 - 10;
            line("#ffffffbe", 5, [x, -46], [x + 9 * sin(out.t * 5 + j), -60, x - 3, -71]);
          }
      } else if (item === "book") {
        box(-61, -32, 122, 77, 7, "#d54046", ink, 6);
        for (const k of [-1, 1])
          at(0, 0, 0, k, 1, () => {
            curve(
              [
                [0, -29],
                [36, -43, 55, -34],
                [55, 29],
                [18, 24, 0, 38],
              ],
              cream,
              ink,
              4,
            );
            for (let n = -17; n < 22; n += 10) line("#a27458", 3, [10, n], [26, n - 5, 45, n - 4]);
          });
      } else if (item === "phone") {
        box(-22, -38, 44, 76, 9, "#415373", ink, 6);
        box(-16, -31, 32, 54, 4, grad(-29, 54, "#59dcfb", "#8087fb"));
        oval(0, 30, 3, 3, cream);
        line("#d8fdfd", 4, [-9, -9], [4, -23]);
      } else if (item === "key") {
        oval(-10, -5, 17, 17, "#ffc433", ink, 5);
        oval(-12, -6, 7, 7, cream, ink, 4);
        line(ink, 16, [2, 1], [35, 11], [39, 3]);
        line("#ffdd56", 9, [2, 1], [35, 11], [39, 3]);
        line("#ffce39", 8, [23, 5], [26, -4]);
      } else if (item === "wallet") {
        box(-36, -22, 72, 49, 8, "#a04e34", ink, 6);
        box(-31, -17, 62, 40, 6, "#bb6343", "#ffc875", 2);
        box(7, -6, 31, 18, 5, "#85432e", ink, 4);
        oval(18, 3, 5, 5, "#ffe26e");
      } else if (item === "snack") {
        curve(
          [
            [-45, 10],
            [-51, -8, -45, -26, -28, -26],
            [-22, -40, 7, -39, 16, -30],
            [43, -33, 51, -5, 43, 14],
            [36, 39, -44, 37, -45, 10],
          ],
          grad(-28, 60, "#ffda69", "#cc6225"),
          ink,
          6,
        );
        line("#fff0a5", 6, [-25, -15], [-20, -4]);
        line("#fff0a5", 6, [-3, -21], [4, -10]);
        line("#fff0a5", 6, [17, -16], [24, -7]);
      } else if (item === "apple") {
        line(ink, 7, [0, -9], [5, -39]);
        oval(13, -32, 14, 7, "#6bcb50", ink, 4, -0.35);
        curve(
          [
            [0, -20],
            [-39, -41, -47, 18, -12, 31],
            [1, 27, 16, 36, 26, 22],
            [47, -13, 24, -39, 0, -20],
          ],
          "#ed4342",
          ink,
          5,
        );
        oval(-17, -9, 6, 10, "#ffdb9f", null, 0, 0.6);
      } else if (item === "can") {
        oval(-29, -4, 23, 22, "#6fc4be", ink, 5);
        curve(
          [
            [12, -2],
            [59, -34],
            [65, -25],
            [20, 21],
          ],
          "#99dcd3",
          ink,
          5,
        );
        box(-32, -28, 62, 58, 10, "#4cb8ac", ink, 6);
        box(-36, -32, 70, 12, 5, "#7cdbbe", ink, 4);
      } else if (item === "umbrella") {
        line(ink, 8, [0, -57], [0, 56], [24, 53, 17, 39]);
        curve(
          [
            [0, -52],
            [-26, 29],
            [22, 29],
          ],
          "#9168de",
          ink,
          5,
        );
      } else {
        box(-43, -34, 86, 72, 6, "#da8046", ink, 6);
        box(-47, -42, 94, 24, 5, "#ffbc68", ink, 6);
        box(-9, -41, 18, 77, 3, "#ffe598", ink, 4);
        line("#ffe39b", 4, [-32, 25], [-18, 25]);
      }
      if (bite) for (let j = 0; j < 3; j++) oval(-34 + j * 8, -20 + sin(j * 2) * 9, 7, 7, cream);
    });
    if (out.plant && progress > 0.15)
      for (let i = 0; i < 16; i++) {
        const k = (out.t * 2.7 + i * 0.285) % 1;
        oval(
          pos[0] + dir * (64 + sin(i * 13) * 11) * s,
          pos[1] + (19 + k * 83) * s,
          3,
          6,
          "#83def8",
          "#397ab9",
          1,
        );
      }
    for (const v of out.poses)
      if (v.target && (v.reach ?? 1) > 0.56) {
        const hand = v.hands[1];
        at(v.x, v.y, 0, v.s * v.dir, v.s, () => {
          if (out.stage.skin) return oval(hand[0] + 5, hand[1] + 5, 12, 11, stickColor(out.stage.skin));
          oval(hand[0] + 5, hand[1] + 5, 16, 13, v.person.skin, ink, 4);
          line("#99463987", 2, [hand[0] + 7, hand[1] + 3], [hand[0] + 17, hand[1] + 5]);
        });
      }
  }

  function projectActors(out, cam) {
    // Keep the speaker on the same side of the screen on every cut. Stage the
    // exchange diagonally to the orbit, with enough separation for both faces.
    const yaw = cam.angle - 0.52 * cam.S;
    const C = cos(yaw),
      S = sin(yaw);
    const project = (x, y, z) => cam.project(x * C + z * S, y, -x * S + z * C);
    const { poses, prop, beat } = out;
    const ground = (x, y) => project(x - 360, 0, (y - 892) * 1.9);
    if (out.stand) {
      const [x, y, s] = out.stand;
      const [u, v, k] = ground(x, y);
      out.stand = [u, v, s * k];
    }
    if (out.plant) out.plant = ground(...out.plant).slice(0, 2);
    const origins = poses.map((v) => ({ ...v }));
    for (const v of poses) {
      const [x, y, s] = ground(v.x, v.y);
      v.x = x;
      v.y = y;
      v.s *= clamp(s, 0.75, 1.18);

      v.rear = out.traveling && cam.C < -0.55;
    }
    if (!prop) return;
    const original = prop.pos;
    const owner = poses.findIndex((v) => v.target && (v.reach ?? 1) > 0.5);
    const old = origins[owner],
      current = poses[owner];
    const floor = project(original[0] - 360, 892 - original[1], 0);
    if (current && beat.move !== "give") {
      const k = current.s / old.s;
      const bound = current.reach ?? 1;
      const carried = [current.x + (original[0] - old.x) * k, current.y + (original[1] - old.y) * k];
      prop.pos = between(floor, carried, bound);
      prop.s *= k;
    } else {
      prop.pos = floor.slice(0, 2);
      prop.s *= floor[2];
    }

    for (const v of poses)
      if (v.target) {
        const dx = ((prop.pos[0] - v.x) / v.s) * v.dir,
          dy = (prop.pos[1] - v.y) / v.s;
        v.target = [clamp(dx - 15, -70, 185), clamp(dy + 8, v.shoulder - 90, v.shoulder + 160)];
      }
  }

  function draw(c, track, t, stage = {}) {
    const out = state(track, t, stage);
    if (stage.camera === "orbit") {
      const cam = BrekayCamera.lens(out);
      if (stage.backdrop) stage.backdrop(cam);
      else BrekayCamera.background(c, cam, stage.set);
      projectActors(out, cam);
    }
    if (!out.poses.length) return;
    c.save();
    if (stage.camera === "follow") {
      const z = 1 + 0.085 * stage.amount;
      c.translate(360 + stage.pan, 885);
      c.scale(z, z);
      c.translate(-360, -885);
    }
    c.lineCap = "round";
    c.lineJoin = "round";
    const g = brushes(c);
    stage.onStage?.(out);
    furniture(g, out);
    if (stage.skin === "stick-crt") {
      c.shadowColor = "#7bffdf";
      c.shadowBlur = 11;
    }
    for (const v of [...out.poses].sort((a, b) => a.y - b.y)) drawPerson(g, v, out);
    c.shadowBlur = 0;
    object(g, out);
    c.restore();
  }
  // Short deterministic Foley transients, mixed into the existing PCM pass.
  // Trigger steps at planted feet, including the approach to a pickup.
  function foley(pcm, tracks, rate) {
    let rng = 1814;
    function hit(seconds, frequency, level, length, texture) {
      const start = Math.round(seconds * rate);
      let lp = 0;
      for (let j = 0; j < rate * length && j + start < pcm.length; j++) {
        rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0;
        lp += texture * (rng / 2147483648 - 1 - lp);
        const t = j / rate;
        const envelope = min(1, t * 670) * (1 - t / length) ** 3;
        pcm[start + j] = clamp(
          pcm[start + j] +
            level * envelope * (lp + 0.5 * sin(2 * PI * frequency * t * (1 - (0.2 * t) / length))),
          -0.98,
          0.98,
        );
      }
    }
    for (const track of tracks) {
      if (!track.people.length) continue;
      const start = track.scene.startFrame / 24;
      const duration = (track.scene.frames || 120) / 24;
      for (const b of track.beats) {
        const time = (p) => start + duration * mix(b.from, b.until, p);
        if (b.move === "retreat") {
          hit(time(0.41), 140, 0.08, 0.14, 0.22);
          hit(time(0.76), 122, 0.07, 0.11, 0.2);
        }
        if (walk(b.move) || b.move === "take" || b.move === "kick") {
          const steps = walk(b.move)
            ? 2 * max(2, Math.round(duration * (b.until - b.from) * (b.move === "run" ? 2.26 : 1.32)))
            : 2;
          for (let k = 1; k < steps; k++) {
            const progress = 0.5 - sin(Math.asin(1 - (2 * k) / steps) / 3);
            hit(time(progress * (walk(b.move) ? 0.96 : 0.39)), 116 + (k % 2) * 33, 0.084, 0.16, 0.22);
          }
        }
        if (["take", "give", "put"].includes(b.move)) {
          hit(time(0.53), b.item === "cup" ? 1370 : 382, 0.064, 0.13, 0.52);
          hit(time(0.53) + 0.026, b.item === "cup" ? 1930 : 267, 0.041, 0.09, 0.4);
        }
        if (b.move === "kick" || b.move === "jump")
          hit(time(b.move === "kick" ? 0.5 : 0.72), 87, 0.15, 0.28, 0.35);
        if (b.move === "water" || b.move === "drink")
          for (let j = 0; j < 6; j++) hit(time(0.33 + 0.048 * j), 380 + 170 * sin(j * 4), 0.028, 0.13, 0.35);
        if (["read", "eat", "umbrella"].includes(b.move)) hit(time(0.42), 185, 0.055, 0.26, 0.74);
      }
    }
  }
  return { direct, state, draw, allowedProps, foley };
})();
