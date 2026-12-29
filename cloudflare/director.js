/* Stickman Video Director · b-staging.cjs (depth check)
MIT License

Copyright (c) 2026 Stickman Video Director contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

*/
globalThis.BrekayDirector = (() => {
  const eq = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  function depth({ shots }) {
    if (!Array.isArray(shots) || !shots.length) throw Error("List the actual setups");
    const spaces = new Set(),
      plates = new Set();
    let travel = 0;
    for (const s of shots) {
      if (!s.space?.trim() || !s.view?.trim() || !s.plate?.trim() || !s.reason?.trim())
        throw Error("Name space, source plate or set, viewpoint, and what is revealed");
      spaces.add(s.space);
      plates.add(s.plate);
      if (s.near || s.far) {
        for (const v of [s.near, s.far])
          if (!Array.isArray(v) || v.length !== 2 || !v.every(Number.isFinite))
            throw Error("Measure near and far displacement in the same view");
        if (!eq(s.near, s.far) && Math.hypot(...s.near) > Math.hypot(...s.far) + 1) travel++;
      }
    }
    return {
      spaces: spaces.size,
      plates: plates.size,
      travel,
      review: spaces.size < 2 || plates.size < 2 || !travel,
    };
  }
  // These are hand-off targets, distinct from the native Brekay Canvas looks.
  const profiles = {
    A1: [
      "Classic Black & White",
      "Gunakan siluet kontras dan satu metafora grafis yang berubah mengikuti gagasan.",
    ],
    A2: ["Modern Pop", "Pertahankan aksesori tokoh dan beri aksen grafis tepat pada perubahan aksi."],
    A3: ["Prehistoric Cave", "Bangun humor dari alat sederhana, hambatan fisik, lalu jeda reaksi."],
    A4: [
      "Cozy Storytelling",
      "Pertahankan properti dan cahaya hangat. Ganti sudut untuk menunjukkan gestur kecil.",
    ],
    A5: [
      "Historical Cartoon",
      "Kunci kostum, arsitektur serta periode pada referensi. Pisahkan reka adegan dari fakta.",
    ],
    A6: ["Amber Noir", "Satu sumber cahaya amber mengungkap petunjuk di bayangan. Jaga arah tatapan."],
    A7: [
      "Rubber Hose Animation",
      "Beri antisipasi, gerak lentur, kontak dan hentian komedi pada latar lukis vintage.",
    ],
    A8: [
      "Hand-painted landscape",
      "Pertahankan desain karakter dan latar lukis. Sambungkan gerak dari bingkai akhir yang disetujui.",
    ],
    A9: ["Voxel Sandbox", "Tampilkan mekanisme blok dan kontak tangan dengan perubahan dunia yang jelas."],
    A10: [
      "Paper Stop Motion",
      "Pisahkan lapisan kertas, bayangan kontak dan pergantian pose dalam panggung miniatur.",
    ],
    B1: [
      "Minimal Line Art",
      "Gambar satu ide per langkah di atas kertas terang. Sisakan waktu untuk membaca hasil.",
    ],
    B2: [
      "Colorful Hand-Drawn",
      "Pisahkan tokoh bergaris tipis dan wajah putih dari latar warna lembut. Kunci kontak benda.",
    ],
    B3: ["Retro TV", "Uji siluet dan perubahan bentuk sebelum memberi pendar serta garis CRT satu kali."],
    B4: [
      "Survival Thriller",
      "Tampilkan bahaya dan akibat dalam tiga detik pertama. Siapkan ilustrasi asli untuk tiap aksi.",
    ],
    B5: ["Avatar Explainer", "Pindahkan fokus dari tangan pembawa acara ke objek, perubahan lalu hasilnya."],
    B6: [
      "Meme Story Animation",
      "Sinkronkan ekspresi, tangan dan benda dengan kejutan. Gunakan rig asli Studio 62.",
    ],
    B7: [
      "Pixel Theater",
      "Susun gestur, pergerakan dan reaksi di grid piksel asli. Akhiri dengan akibat yang terbaca.",
    ],
    B8: [
      "Greek Mythology",
      "Siapkan ilustrasi pose terpisah sesuai referensi yang disetujui. Jaga proporsi dan langkah.",
    ],
    B9: [
      "Whiteboard Animation",
      "Urutkan goresan dengan satu pena. Tampilkan kursor hanya saat memilih atau mengubah objek.",
    ],
    B10: [
      "Slice of Life",
      "Gunakan siluet terang dan cahaya hangat atau dingin. Biarkan pilihan tokoh mengubah adegan.",
    ],
  };
  // A brief for the next artist or engine, grounded in the specific action
  // and visual change. No video-model prompt generation or provider calls.
  function directionFor(target, shot) {
    const focus = shot.art?.title || shot.scene.text;
    const change = shot.art?.after || shot.scene.text;
    const action = shot.events.find((e) => e.actor && e.move);
    const cue = action ? [action.actor, action.move, action.prop].filter(Boolean).join(" · ") : change;
    const point = action?.contact !== undefined ? " pada " + action.contact + " dtk" : "";
    const prompts = {
      A1: () => "Sederhanakan menjadi dua siluet kontras. Perubahan utama — " + change,
      A2: () => "Sorot aksi dengan satu aksen warna" + point + " — " + cue,
      A3: () => "Periksa kecocokan alat dan latar prasejarah sebelum mementaskan " + cue,
      A4: () => "Tahan ekspresi sesudah gestur kecil ini — " + cue,
      A5: () =>
        (shot.art?.source ? "Cek detail pada sumber " + shot.art.source : "Perlu rujukan periode") +
        " untuk " +
        focus,
      A6: () => "Buka bayangan dari sisi cahaya amber hingga terlihat " + focus,
      A7: () => "Rencanakan antisipasi, kontak" + point + " dan pantulan untuk " + cue,
      A8: () => "Sambungkan pose akhir yang disetujui ke latar lukis " + shot.space + " — " + change,
      A9: () => "Tentukan blok yang disentuh atau berpindah" + point + " — " + cue,
      A10: () => "Pisahkan potongan kertas dan bayangan kontak untuk " + focus + " di " + shot.space,
      B1: () => "Gambar satu perubahan lalu beri jeda baca — " + change,
      B2: () => "Sisakan ruang pada latar warna agar gestur dan benda terbaca" + point + " — " + cue,
      B3: () => "Periksa siluet sebelum efek layar tabung pada " + focus,
      B4: () => "Siapkan ilustrasi terpisah untuk aksi atau akibat ini — " + change,
      B5: () => "Arahkan perhatian dari pembawa acara ke " + focus,
      B6: () => "Uji pose dan reaksi Studio 62 sesudah " + cue + point,
      B7: () => "Uji kontak pada grid piksel" + point + " — " + cue,
      B8: () => "Tinjau pose kunci terpisah untuk " + cue + " sebelum membuat ilustrasi.",
      B9: () => "Urutkan goresan satu pena dari " + (shot.art?.before || focus) + " hingga " + change,
      B10: () => "Pertahankan arah gerak dan periksa kontak" + point + " — " + cue,
    };
    return prompts[target]();
  }
  const round = (n) => Math.round(n * 1000) / 1000;
  function plan(job, target) {
    if (!Object.hasOwn(profiles, target)) throw Error("Profil sutradara tidak dikenal.");
    const scenes = BrekayWorld.plan(job.topic, job.scenes);
    const cast = {
      camera: job.camera,
      plan: BrekayCast.plan(scenes, job.casting),
      lead: BrekayCast.actors[job.lead || 0],
    };
    const tracks = BrekayToon.direct(scenes, cast);
    const cue = (a, b) => [round(a), round(b)];
    const shots = tracks.map(({ scene, people, beats }, i) => {
      const art =
        BrekayLooks[job.style]?.[2] === "toon" ? BrekayArt.scenery(scene.art, tracks[i]) : scene.art;
      const { turns } = scene,
        start = scene.startFrame / 24,
        length = (scene.frames || 120) / 24;
      const space = art?.place || scene.set || scene.override || scene.shot;
      const view = art?.view || job.camera || "wide";
      const plate = art ? [space, art.hero, art.left, art.right, view, art.light].join("/") : space;
      const events = beats.map((b) => {
        const actor = people[b.who]?.name;
        const span = length * (b.until - b.from);
        const begin = start + length * b.from;
        const hit = {
          kick: 0.5,
          take: 0.53,
          give: 0.53,
          put: 0.53,
          drink: 0.33,
          water: 0.33,
          read: 0.42,
          eat: 0.42,
          umbrella: 0.42,
          jump: 0.72,
        }[b.move];
        const camera = b.camera;
        return {
          time: cue(begin, begin + span),
          actor,
          move: BrekayDelivery.motions[b.move],
          prop: BrekayDelivery.props[b.item],
          holderBefore: b.before?.name,
          holderAfter: b.after?.name,
          contact: hit && actor ? round(begin + span * hit) : undefined,
          camera: camera
            ? {
                yaw: cue(camera.yaw, camera.yaw + camera.delta),
                interval: camera.delta
                  ? cue(begin + span * camera.start, begin + span * camera.end)
                  : undefined,
              }
            : job.camera || "follow",
        };
      });
      const voice = (turns || [scene]).map((t) => {
        // speech.js mixes a single narrator 240 ms into each shot.
        const offset = (t.startMs ?? (!turns && t.voiceMs ? 240 : 0)) / 1000;
        return {
          speaker: t.speaker || "Narator",
          voice: t.voice || job.voice,
          emotion: t.emotion || scene.emotion,
          text: t.text,
          time: cue(
            start + offset,
            start + Math.min(length, offset + (t.voiceMs ? t.voiceMs / 1000 : length)),
          ),
        };
      });
      const shift =
        job.camera === "orbit"
          ? (Math.sin(((beats.at(-1).camera.yaw + beats.at(-1).camera.delta) * Math.PI) / 180) -
              Math.sin((beats[0].camera.yaw * Math.PI) / 180)) *
            330
          : (i % 2 ? -1 : 1) * (view === "side" ? 91 : 30);
      const motion =
        art && job.style !== "stick-board" && !["studio", "interior", "space"].includes(space)
          ? { near: [round(shift * 0.78), 0], far: [round(shift * 0.22), 0] }
          : {};
      return {
        id: i + 1,
        time: cue(start, start + length),
        space,
        view,
        plate,
        ...motion,
        reason: art?.title || scene.text,
        direction: directionFor(target, { art, scene, events, space }),
        source: art?.source || undefined,
        from: art?.before,
        to: art?.after,
        layers: art ? [art.left, art.hero, art.right] : undefined,
        light: art?.light,
        weather: ["real-street", "real-medan"].includes(job.style)
          ? BrekayReal.atmosphere(scenes, i, job.weather)
          : undefined,
        cast: people.map((p) => p.name),
        events,
        voice,
      };
    });
    return {
      skill: "directing-stickman-videos",
      revision: "a51dfdf12ddbdf48eae3a9bed0aaaccbf0b2bb88",
      destination: target,
      profile: profiles[target][0],
      direction: profiles[target][1],
      engine: target[0] === "A" ? "Model Engine" : "Code Engine",
      status: "Storyboard Brekay untuk ditinjau. Belum dirender oleh mesin tujuan.",
      topic: job.topic,
      ratio: "9:16",
      fps: 24,
      seconds: round(BrekayDelivery.duration(scenes) / 24),
      sourceLook: job.style,
      sources: job.research?.sources,
      attribution: job.research
        ? "Wikipedia contributors · CC BY-SA 4.0 · https://creativecommons.org/licenses/by-sa/4.0/"
        : undefined,
      measurement:
        "Perkiraan perpindahan lapisan dalam piksel dari lintasan kamera. Periksa ulang pada hasil akhir.",
      continuity: depth({ shots }),
      shots,
    };
  }
  function subtitles(board) {
    const timestamp = (seconds) =>
      new Date(Math.round(seconds * 1000)).toISOString().slice(11, 23).replace(".", ",");
    return board.shots
      .flatMap((s) => s.voice)
      .map(({ time, text }, i) =>
        [
          i + 1,
          time.map(timestamp).join(" --> "),
          text.replace(/[\r\n]+/g, " ").replace(/<[^>]*>/g, ""),
          "",
        ].join("\n"),
      )
      .join("\n");
  }
  function realism(job) {
    if (!job.style.startsWith("real-")) throw Error("Pilih Realism Cartoon.");
    const { topic, seconds, sourceLook, shots, sources, attribution } = plan(job, "A4");
    const device = BrekayReal.parts[sourceLook];
    return {
      skill: "realism-cartoon",
      revision: "6221b2a7042e0ef79b10a6ab05cfce71598d02e5",
      topic,
      seconds,
      sourceLook,
      sources,
      attribution,
      components: device,
      shots: shots.map(({ time, cast, weather, events, voice, source }) => ({
        time,
        cast: device ? [] : cast,
        weather,
        events: device ? [] : events,
        voice,
        source,
      })),
    };
  }
  return { profiles, plan, subtitles, realism };
})();
