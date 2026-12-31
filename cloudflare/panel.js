const $ = (selector) => document.querySelector(selector);
const form = $("#create");
const statusText = {
  queued: "Masuk antrean",
  research: "Mencari sumber untuk cerita",
  art: "Membuat latar AI",
  story: "Menulis naskah AI",
  extending: "Melanjutkan cerita sesuai durasi",
  loadingVoice: "Menyiapkan suara Indonesia",
  voice: "Membuat narasi",
  render: "Merender adegan",
  export: "Menyimpan video",
  done: "Selesai",
};
const styles = Object.fromEntries(Object.entries(BrekayLooks).map(([k, v]) => [k, v[1]]));
const family = $("#family"),
  look = $("#look"),
  player = $("#scene"),
  ctx = player.getContext("2d");
for (const f of new Set(Object.values(BrekayLooks).map((row) => row[0]))) family.add(new Option(f, f));
let moving = !matchMedia("(prefers-reduced-motion: reduce)").matches,
  start = performance.now(),
  hold = 1,
  last = -100;
let preview, cast;
BrekayCast.actors.forEach((actor, i) => $("#lead").add(new Option(actor.name, i)));
const shotLabels = {
  eye: "Mata",
  island: "Peta pulau",
  village: "Desa",
  volcano: "Gunung api",
  canyon: "Tebing",
  sprout: "Benih",
  desk: "Meja kerja",
  drop: "Tetes air",
  walk: "Perjalanan",
  storm: "Badai",
  sunset: "Senja",
  rainbow: "Pelangi",
  optics: "Pembiasan",
  scatter: "Hamburan cahaya",
  ice: "Es",
  rain: "Hujan",
  moon: "Bulan",
  space: "Antariksa",
  undersea: "Bawah laut",
  sea: "Laut",
  growth: "Tumbuhan",
  forest: "Hutan",
  mountain: "Gunung",
  sound: "Gelombang bunyi",
  cell: "Partikel",
  market: "Keuangan",
  circuit: "Teknologi",
  road: "Jalan raya",
  flight: "Penerbangan",
  night: "Malam",
  city: "Kota",
  coffee: "Kedai kopi",
  sky: "Langit",
};
const narrator = $("#narrator"),
  tone = $("#tone"),
  sample = $("#voice-sample"),
  listen = $("#listen-voice");
const { voices, cues, emotion } = BrekayDelivery;
const isDialogue = () => narrator.value === "cast";
const pace = $("#pace");
const register = $("#register");
const production = $("#production");
const weather = $("#weather");
for (const mood of BrekayReal.weather) weather.add(new Option(mood[0].toUpperCase() + mood.slice(1), mood));
const outdoor = () => ["real-street", "real-medan"].includes(look.value);
weather.onchange = () => showScene();
function productionInfo() {
  $("#production-info").textContent = {
    research:
      "Saat kamu menekan Buat video, AI mencari kata kunci di Wikipedia atau arsipnya untuk menyusun naskah dan latar. Sumber muncul di hasil. Naskahmu tetap dipakai. AI menyusun ilustrasi berlapis setelah riset.",
    story:
      "AI menyusun ilustrasi berlapis dari isi tiap adegan tanpa mencari sumber di web. Pilihan latar manual tetap dipakai.",
    library:
      "Gunakan ilustrasi bawaan untuk menghemat kuota AI. Pencarian web dan penyusunan ilustrasi dinonaktifkan.",
  }[production.value];
}
productionInfo();
production.onchange = () => {
  productionInfo();
  showScene();
};
const fills = () => isDialogue() && pace.value === "fill";
const targetSeconds = () => Number(form.elements.seconds.value);
const editorRows = () =>
  fills()
    ? Math.min(BrekayDelivery.lineLimit(targetSeconds()), $("#script").value.trim().split("\n").length)
    : targetSeconds() / 5;
pace.onchange = () => showScene();
let voiceMap = [...BrekayDelivery.casualVoices];
narrator.add(new Option("Dialog karakter", "cast"));
for (const [id, name] of Object.entries(voices))
  narrator.add(new Option(name + " · " + (id[0] === "F" ? "Wanita" : "Pria"), id));
narrator.add(new Option("Tanpa narasi", "off"));
function tones(element, base) {
  element.add(new Option(base, "auto"));
  for (const [id, [name]] of Object.entries(cues)) element.add(new Option(name, id));
}
tones(tone, "Otomatis");
let playing;
function stopDemo() {
  if (playing) playing.textContent = playing === listen ? "Dengar contoh" : "Dengar";
  playing = null;
}
function resetDemo() {
  sample.pause();
  sample.removeAttribute("src");
  sample.load();
  stopDemo();
}
sample.onended = stopDemo;
async function audition(id, button) {
  const stop = playing === button;
  resetDemo();
  if (stop) return;
  playing = button;
  button.textContent = "Jeda";
  sample.src = "/samples/" + (register.value === "casual" ? "casual-" : "") + id + ".mp3";
  try {
    await sample.play();
  } catch (err) {
    if (err.name !== "AbortError") {
      stopDemo();
      report("Contoh suara belum tersedia.");
    }
  }
}
listen.onclick = () => audition(narrator.value, listen);
function voiceRows() {
  const group = $("#voice-rows");
  group.replaceChildren();
  BrekayCast.actors.forEach((actor, i) => {
    const row = document.createElement("div"),
      label = document.createElement("label"),
      select = document.createElement("select"),
      play = document.createElement("button");
    label.textContent = actor.name;
    label.style.setProperty("--actor", actor.shirt);
    select.id = "voice-" + i;
    label.htmlFor = select.id;
    for (const [id, name] of Object.entries(voices))
      select.add(new Option(name + " · " + (id[0] === "F" ? "Wanita" : "Pria"), id));
    select.value = voiceMap[i];
    select.onchange = () => {
      resetDemo();
      const prev = voiceMap.indexOf(select.value);
      if (prev !== -1) {
        voiceMap[prev] = voiceMap[i];
        $("#voice-" + prev).value = voiceMap[prev];
      }
      voiceMap[i] = select.value;
      showScene();
    };
    play.type = "button";
    play.textContent = "Dengar";
    play.ariaLabel = "Contoh suara " + actor.name;
    play.onclick = () => audition(voiceMap[i], play);
    row.append(label, select, play);
    group.append(row);
  });
}
function voiceSettings() {
  const off = narrator.value === "off",
    dialog = isDialogue();
  if (dialog) $("#casting").value = "auto";
  $("#casting").options[0].text = dialog ? "Otomatis · 2–5" : "Otomatis · 0–5";
  document.querySelector(".narration").classList.toggle("muted", off || dialog);
  $("#actor-voices").hidden = $("#dialog-tools").hidden = !dialog;
  $("#voice-tip").textContent = dialog
    ? "Setiap karakter punya suara dan ekspresi sendiri."
    : off
      ? "Hanya efek suara."
      : tone.value === "auto"
        ? "Emosi mengikuti cerita."
        : "Bisa diubah per adegan.";
  register.disabled = tone.disabled = off;
  listen.disabled = off || dialog;
  $("#script").placeholder =
    dialog && register.value === "formal"
      ? "Nara: Suara apa itu? | Arga: Sepertinya petir."
      : dialog
        ? "Nara: Eh, bunyi apa, tuh? | Arga: Kayaknya petir."
        : "Kosongkan agar AI menulis naskah.";
  resetDemo();
}
narrator.onchange =
  tone.onchange =
  register.onchange =
    () => {
      voiceSettings();
      showScene();
    };
voiceRows();
voiceSettings();
// Keep a generated cue only while the original line is unchanged.
let editedScenes = [];
let originalJob;
function suggestion(i, text) {
  const prev = editedScenes[i];
  return prev && prev.text === text ? prev.suggested : undefined;
}
function directionValues() {
  return [...document.querySelectorAll(".direction")].map((row) => {
    const value = row.children[1].value;
    const set = value.startsWith("set:") ? value.slice(4) : undefined;
    return {
      shot: set ? BrekayDelivery.sets[set][0] : value,
      set,
      motion: row.querySelector(".motion")?.value || undefined,
      prop: row.querySelector(".prop")?.value || undefined,
      performer: row.querySelector(".performer")?.value || undefined,
      people: Number(row.children[2].value),
      tone: row.children[3].value,
      replyTone: row.children[4].value,
    };
  });
}
function seek(i, reply = false) {
  if (!preview[i]) return;
  const turn = preview[i].turns?.[reply ? 1 : 0];
  const position = turn ? (turn.startMs + turn.voiceMs * 0.42) / 1000 : 1.3;
  hold = BrekayDelivery.duration(preview.slice(0, i)) / BrekayDelivery.fps + position;
  start = performance.now();
  paint(hold);
}
function directions(saved) {
  const count = $("#script").value.trim() ? editorRows() : 0;
  const group = $("#directions");
  const toon = BrekayLooks[look.value]?.[2] === "toon";
  if (!saved && count === group.children.length && group.dataset.toon === String(toon)) return;
  group.dataset.toon = String(toon);
  const current = directionValues();
  group.replaceChildren();
  for (let i = 0; i < count; i++) {
    const row = document.createElement("div"),
      shot = document.createElement("select"),
      people = document.createElement("select");
    row.className = "direction";
    const jump = document.createElement("button");
    jump.type = "button";
    jump.textContent = String(i + 1).padStart(2, "0");
    jump.title = "Lihat adegan " + (i + 1);
    shot.ariaLabel = "Latar adegan " + (i + 1);
    people.ariaLabel = "Pemeran adegan " + (i + 1);
    shot.add(new Option("Latar otomatis", ""));
    if (toon) {
      const sets = document.createElement("optgroup");
      sets.label = "Kisalora 2.5D";
      for (const [key, [, name]] of Object.entries(BrekayDelivery.sets))
        sets.append(new Option(name, "set:" + key));
      shot.append(sets);
    }
    for (const k of BrekayWorld.shots) shot.add(new Option(shotLabels[k], k));
    people.add(new Option("Otomatis", -1));
    for (let n = 0; n <= 5; n++) people.add(new Option(n ? n + " orang" : "Tanpa tokoh", n));
    const choice = saved ? saved[i] : current[i];
    shot.value =
      toon && choice?.set
        ? "set:" + choice.set
        : choice?.override || (saved && choice?.art ? "" : choice?.shot) || "";
    people.value = String(
      saved ? (saved[i]?.castCount ?? saved[i]?.people ?? -1) : (current[i]?.people ?? -1),
    );
    const cue = document.createElement("select");
    cue.ariaLabel = "Emosi adegan " + (i + 1);
    tones(cue, "Ikuti narator");
    cue.value = saved ? saved[i]?.tone || "auto" : current[i]?.tone || "auto";
    cue.className = "primary-tone";
    const reply = document.createElement("select");
    reply.className = "reply-tone";
    reply.ariaLabel = "Emosi balasan " + (i + 1);
    tones(reply, "Balasan otomatis");
    reply.value = saved ? saved[i]?.replyTone || "auto" : current[i]?.replyTone || "auto";
    jump.onclick = () => seek(i);
    shot.onchange =
      people.onchange =
      cue.onchange =
      reply.onchange =
        (event) => {
          showScene();
          seek(i, event.target === reply);
        };
    row.append(jump, shot, people, cue, reply);
    if (toon) {
      const controls = document.createElement("div");
      controls.className = "blocking";
      for (const [field, label, choices] of [
        ["motion", "Aksi", BrekayDelivery.motions],
        ["prop", "Benda", BrekayDelivery.props],
        ["performer", "Pelaku", Object.fromEntries(BrekayDelivery.actors.map((n) => [n, n]))],
      ]) {
        const menu = document.createElement("select");
        menu.className = field;
        menu.ariaLabel = label + " adegan " + (i + 1);
        menu.add(new Option(label + " otomatis", ""));
        for (const [value, title] of Object.entries(choices)) menu.add(new Option(title, value));
        menu.value = choice?.[field] || "";
        menu.onchange = () => {
          showScene();
          hold =
            (BrekayDelivery.duration(preview.slice(0, i)) + (preview[i].frames || 120) * 0.5) /
            BrekayDelivery.fps;
          start = performance.now();
          paint(hold);
        };
        controls.append(menu);
      }
      row.append(controls);
    }
    group.append(row);
  }
}
$("#casting").onchange = () => {
  if (isDialogue() && $("#casting").value !== "auto") {
    narrator.value = voiceMap[Number($("#lead").value)];
    voiceSettings();
  }
  showScene();
};
$("#lead").onchange = () => showScene();
const realExample = () => look.value.startsWith("real-");
const demoSubject = () =>
  ({
    "real-street": "Dua teman berjalan mencari kopi saat gerimis",
    "real-medan": "Dua teman naik angkot di pusat kota Medan",
    "real-laptop": "Cara kerja bagian dalam laptop",
    "real-pc": "Bagaimana komponen PC bekerja sama?",
  })[look.value];
const shopDemo = () =>
  !realExample() && BrekayLooks[look.value]?.[2] === "toon" && targetSeconds() === 15 && fills();
const shopTopic = "Dua teman berjalan ke warung dan salah minum kuah bakso";
const shopSets = ["gang", "warung", "warung", "warung", "warung"];
function example() {
  const lead = BrekayDelivery.actors[Number($("#lead").value)],
    friend = lead === "Nara" ? "Arga" : "Nara";
  const exchanges = shopDemo()
    ? [
        ["Yuk, jalan ke warung!", "Bentar, aku ikut!"],
        ["Aku ambil tehnya, ya?", "Boleh, dong."],
        ["Nih, buat kamu.", "Wah, makasih banget!"],
        ["Coba kamu minum dulu.", "Kok asin banget, sih?"],
        ["Lah, itu kuah bakso!", "Pantes ada bawangnya!"],
      ]
    : [
        ["Yah, hujan lagi.", "Sini, kita neduh dulu."],
        ["Eh, udah reda!", "Coba lihat ke atas."],
        ["Wah, ada pelangi!", "Tuh, ada dua malah!"],
        ["Mana? Aku cuma lihat satu.", "Di atasnya, agak samar."],
        ["Oh, iya! Aku lihat!", "Cepat, kita foto!"],
        ["Kamu ikut, dong.", "Oke, sini merapat."],
        ["Kok nggak kelihatan, ya?", "Coba kameranya dimiringin."],
        ["Begini?", "Nah, itu pas banget."],
        ["Eh, ketutup pohon.", "Geser dikit ke kiri."],
        ["Ke sini?", "Awas, ada genangan!"],
        ["Aduh, sepatuku basah.", "Tuh, udah kubilang."],
        ["Kok malah ketawa?", "Lihat pantulan di air!"],
        ["Eh, pelanginya kebalik!", "Bagus juga, kan?"],
        ["Kalau difoto dari bawah?", "Coba, aku pegang payung."],
        ["Jangan gerak dulu.", "Emang aku masuk foto?"],
        ["Iya, di pantulan air.", "Wah, keren juga!"],
        ["Sebentar, anginnya kencang.", "Airnya jadi bergelombang."],
        ["Tunggu sampai tenang.", "Sekarang! Cepat, foto!"],
        ["Dapat! Coba lihat.", "Lho, kok ada tiga?"],
        ["Tiga pelangi?", "Bukan, tiga kepala!"],
        ["Itu kepalaku, sama kamu.", "Terus, yang kecil itu?"],
        ["Oh, itu burung!", "Pantesan tadi ada suara."],
        ["Mau foto ulang?", "Nggak, yang ini aja."],
        ["Padahal tadinya mau pulang.", "Untung kita neduh dulu!"],
      ];
  if (realExample()) {
    const device = BrekayReal.parts[look.value];
    const samples = device
      ? [
          ["Ini bagian apa?", "Coba lihat lebih dekat."],
          ["Kalau panas, gimana?", "Kipas mengalirkan udara."],
          ["RAM buat apa?", "Menyimpan data sementara."],
        ]
      : look.value === "real-medan"
        ? [
            ["Yuk, jalan keliling Medan!", "Lihat angkotnya, deh!"],
            ["Wah, ada menara jam!", "Sini, kita foto."],
            ["Lho, angkotnya jalan!", "Ayo, kejar!"],
          ]
        : [
            ["Yuk, jalan sebentar!", "Lho, mulai gerimis!"],
            ["Aku buka payung, ya.", "Tuh, ada kedai kopi!"],
            ["Hujannya udah reda!", "Kopinya belum datang!"],
          ];
    return samples.map(([a, b]) => lead + ": " + a + " | " + friend + ": " + b);
  }
  return exchanges.map(([a, b]) => lead + ": " + a + " | " + friend + ": " + b);
}
$("#example").onclick = () => {
  $("#script").value = example()
    .slice(0, shopDemo() ? shopSets.length : Number(form.elements.seconds.value) / 5)
    .join("\n");
  if (!$("#topic").value.trim())
    $("#topic").value = demoSubject() || (shopDemo() ? shopTopic : "Pelangi setelah hujan");
  editedScenes = [];
  directions(shopDemo() && production.value === "library" ? shopSets.map((set) => ({ set })) : []);
  showScene();
};
for (const radio of document.querySelectorAll("[name=seconds]"))
  radio.addEventListener("change", () => showScene());
// Keep the editable source intact when switching between cast and narrator.
function scriptText(line) {
  if (isDialogue() || !line.includes(":")) return line;
  return (
    BrekayDelivery.parseLine(line, 0)
      ?.map((turn) => turn.text)
      .join(" ") || line
  );
}
const board = $("#toon-board");
let boardRevision = 0;
board.ontoggle = () => drawBoard();
function downloadAsset(blob, filename) {
  if (!blob) return report("Berkas belum siap. Coba lagi setelah pratinjau tampil.");
  const link = document.createElement("a");
  link.download = filename;
  link.href = URL.createObjectURL(blob);
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
function drawBoard() {
  const revision = ++boardRevision;
  const list = $("#panels");
  list.replaceChildren();
  if (!board.open || board.hidden) return;
  const tracks = BrekayToon.direct(preview, cast);
  const check = new Set();
  let n = 0;
  function tile() {
    if (revision !== boardRevision || !board.open || !preview[n]) return;
    const i = n++,
      scene = preview[i],
      track = tracks[i],
      beat = track.beats[0];
    const button = document.createElement("button"),
      frame = document.createElement("canvas");
    button.type = "button";
    frame.width = 126;
    frame.height = 224;
    const ctx = frame.getContext("2d");
    ctx.scale(126 / 720, 126 / 720);
    const t = ((scene.frames || 120) * 0.52) / 24;
    BrekayWorld.draw(ctx, look.value, preview, i, t, "cover", cast);
    BrekayReal.release(ctx);
    const desc = document.createElement("span");
    desc.textContent =
      scene.art?.title || (track.people.length ? BrekayDelivery.motions[beat.move] : shotLabels[scene.shot]);
    button.append(frame, desc);
    button.title = scene.text;
    button.onclick = () => {
      moving = false;
      $("#toggle-motion").textContent = "Putar";
      hold = scene.startFrame / 24 + t;
      paint(hold);
    };
    list.append(button);
    if (scene.motion === "give" && track.people.length < 2) check.add("Serah terima perlu dua pemeran.");
    if (scene.performer && !track.people.some((p) => p.name === scene.performer))
      check.add("Pilih pemeran yang hadir.");
    $("#board-info").textContent = [preview.length + " adegan", ...check].join(" · ");
    if (n < preview.length) requestAnimationFrame(tile);
  }
  requestAnimationFrame(tile);
}
$("#cover-frame").onclick = () => {
  const canvas = document.createElement("canvas");
  canvas.width = 720;
  canvas.height = 1280;
  const frame = (hold * 24) % BrekayDelivery.duration(preview);
  const { i, t } = BrekayDelivery.atFrame(preview, frame);
  const context = canvas.getContext("2d");
  BrekayWorld.draw(context, look.value, preview, i, t, "cover", cast);
  const title = $("#cover-text").value.trim();
  if (title) {
    context.fillStyle = "#ffda36";
    context.strokeStyle = "#221630";
    context.lineWidth = 14;
    context.lineJoin = "round";
    context.textAlign = "center";
    context.font = "800 72px Jakarta, sans-serif";
    context.strokeText(title.toUpperCase(), 360, 1060, 615);
    context.fillText(title.toUpperCase(), 360, 1060, 615);
  }
  canvas.toBlob((blob) => downloadAsset(blob, "Brekay-sampul.png"));
};

function productionNotes(job) {
  const scenes = BrekayWorld.plan(job.topic, job.scenes);
  const cast = { plan: BrekayCast.plan(scenes, job.casting), lead: BrekayCast.actors[job.lead || 0] };
  const tracks = BrekayToon.direct(scenes, cast);
  const first = scenes[0].turns?.[0]?.text || scenes[0].text;
  const subject = job.topic.split(/(?<=[.!?])\s/)[0].slice(0, 80);
  const hook = scenes.flatMap((s) => s.turns || [s]).find((t) => t.text.endsWith("?"))?.text || first;
  const data = {
    topik: job.topic,
    riset: job.research,
    lisensiSumber: job.research
      ? "Wikipedia contributors · CC BY-SA 4.0 · https://creativecommons.org/licenses/by-sa/4.0/"
      : undefined,
    judul: [...new Set([subject, hook, first])],
    caption: hook + " " + (hook === first ? subject : first) + " #AnimasiIndonesia #CeritaPendek",
    gaya: styles[job.style],
    kamera: job.camera || "follow",
    cuaca: job.weather,
    pemeran: [...new Set(tracks.flatMap((t) => t.people))].map((p) => ({
      ...p,
      voice: job.voiceMap?.[BrekayDelivery.actors.indexOf(p.name)] || job.voice,
    })),
    adegan: tracks.map(({ scene, beats, people }) => ({
      mulai: scene.startFrame / 24,
      durasi: (scene.frames || 120) / 24,
      latar: scene.art?.title || BrekayWorld.plateName(job.style, scene) || scene.shot,
      arahanVisual: scene.art?.desc,
      sumberVisual: scene.art?.source || undefined,
      aksi: beats.map((b) => ({
        gerak: BrekayDelivery.motions[b.move],
        benda: BrekayDelivery.props[b.item],
        pelaku: people[b.who]?.name,
      })),
      naskah: BrekayDelivery.scriptLine(scene),
      dialog: scene.turns,
    })),
  };
  downloadAsset(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
    "Brekay-produksi.json",
  );
}

function showScene() {
  let topic = $("#topic").value.trim() || "Mengapa pelangi muncul setelah hujan?";
  const lines = $("#script").value.trim()
    ? $("#script")
        .value.trim()
        .split("\n")
        .map((s) => scriptText(s.trim()))
    : [];
  const isDemo = !$("#topic").value.trim() && !lines.length;
  const shop = isDemo && shopDemo();
  if (shop) topic = shopTopic;
  if (isDemo && realExample()) topic = demoSubject();
  const rows = lines.length
    ? lines
    : isDemo
      ? ["Rintik hujan mulai reda.", "Cahaya membelok di dalam tetes air.", "Pelangi membentang di langit."]
      : [topic];
  const dialog = isDialogue();
  $("#pacing").hidden = !dialog;
  $("#duration-heading").textContent = dialog && pace.value === "tight" ? "Durasi maksimal" : "Durasi";
  $("#pace-info").textContent = fills()
    ? "AI menyesuaikan jumlah percakapan agar video tepat " +
      targetSeconds() +
      " detik dengan jeda pendek. Naskah sendiri bisa ditambah sebelum penutup."
    : pace.value === "tight"
      ? "Durasi mengikuti ucapan tanpa tambahan dialog."
      : "Setiap adegan tetap 5 detik. Ucapan singkat bisa menyisakan jeda panjang.";
  $("#example").hidden = lines.length > 0;
  if (isDemo && realExample() && !dialog) rows.splice(0, rows.length, topic, topic, topic);
  if (dialog && isDemo)
    rows.splice(
      0,
      rows.length,
      ...example().slice(0, shop ? shopSets.length : Number(form.elements.seconds.value) / 5),
    );
  directions();
  const settings = directionValues();
  const count = lines.length ? editorRows() : rows.length;
  const entries = Array.from({ length: count }, (_, i) => ({
    text: rows[i] || "",
    override: shop ? BrekayDelivery.sets[shopSets[i]][0] : settings[i]?.shot,
    set: shop ? shopSets[i] : settings[i]?.set,
    motion: settings[i]?.motion,
    performer: settings[i]?.performer,
    prop: settings[i]?.prop,
    tone: settings[i]?.tone,
    suggested: suggestion(i, rows[i]),
    castCount: settings[i]?.people >= 0 ? settings[i].people : undefined,
  }));
  if (dialog) {
    const lead = Number($("#lead").value);
    entries.forEach((entry, i) => {
      if (entry.castCount < 2) entry.castCount = undefined;
      entry.replyTone = settings[i]?.replyTone;
      entry.turns = BrekayDelivery.parseLine(entry.text, i, lead);
      if (!entry.turns?.length) return;
      entry.turns.forEach((turn, j) => {
        const prev = editedScenes[i]?.turns?.[j];
        if (prev?.speaker === turn.speaker && prev.text === turn.text) turn.suggested = prev.suggested;
      });
    });
    BrekayDelivery.direct(entries, { lead, voiceMap, tone: tone.value, tight: pace.value !== "fixed" });
    // Reuse measured timings when editing a rendered scene with unchanged audio.
    entries.forEach((entry, i) => {
      const original = editedScenes[i]?.turns;
      if (!original || original.length !== entry.turns?.length) return;
      if (
        original.every((t, j) =>
          ["speaker", "voice", "text", "emotion"].every((key) => entry.turns[j][key] === t[key]),
        )
      ) {
        const lengths = original.map((t) => t.voiceMs);
        if (fills()) {
          entry.frames = editedScenes[i].frames;
          entry.turns.forEach((turn, j) =>
            Object.assign(turn, { voiceMs: lengths[j], startMs: original[j].startMs }),
          );
        } else if (lengths.reduce((a, b) => a + b, 0) <= 4440) {
          BrekayDelivery.setTiming(entry, lengths, pace.value === "tight", i === entries.length - 1);
        }
      }
    });
  }
  if (originalJob?.topic === topic && originalJob.style === look.value && production.value !== "library") {
    entries.forEach((entry, i) => {
      const saved = editedScenes[i];
      if (!entry.override && saved?.art && rows[i] === BrekayDelivery.scriptLine(saved)) {
        entry.art = saved.art;
        entry.shot = saved.shot;
      }
    });
  }
  if (production.value !== "library" && !isDemo) BrekayArt.draft(topic, entries);
  preview = BrekayWorld.plan(topic, entries);
  $("#lead").disabled = $("#casting").value === "none";
  document.querySelectorAll(".direction").forEach((row, i) => {
    const [, , people, cue, reply] = row.children;
    people.disabled = $("#casting").value !== "auto";
    for (const option of people.options) option.disabled = dialog && ["0", "1"].includes(option.value);
    if (people.selectedOptions[0]?.disabled) people.value = "-1";
    cue.hidden = cue.disabled = narrator.value === "off";
    reply.hidden = reply.disabled = !(dialog && entries[i].turns?.length === 2);
    row.classList.toggle("duet", dialog);
    row.classList.toggle("without-voice", cue.hidden);
  });
  cast = {
    weather: outdoor() ? weather.value : undefined,
    camera: $("#camera").value,
    plan: BrekayCast.plan(preview, $("#casting").value),
    lead: BrekayCast.actors[Number($("#lead").value)],
  };
  if (narrator.value !== "off") {
    const selectors = document.querySelectorAll(".direction .primary-tone");
    cast.plan.forEach((p, i) => {
      if (dialog && p.turns) {
        p.emotion = p.turns[0].emotion;
        if (selectors[i])
          p.turns.forEach((turn, j) => {
            const selector = j ? selectors[i].nextElementSibling : selectors[i];
            selector.ariaLabel = "Emosi " + turn.speaker + " adegan " + (i + 1);
            for (const option of selector.options) {
              const display =
                option.value === "auto"
                  ? "Auto · " + cues[emotion({ ...turn, tone: "auto" }, tone.value)][0]
                  : cues[option.value][0];
              option.text = turn.speaker + " · " + display;
            }
          });
        return;
      }
      p.emotion = emotion(preview[i], tone.value);
      if (selectors[i]) {
        selectors[i].ariaLabel = "Emosi adegan " + (i + 1);
        for (const option of selectors[i].options)
          if (option.value !== "auto") option.text = cues[option.value][0];
        const inferred = emotion({ ...preview[i], tone: "auto" }, tone.value);
        selectors[i].options[0].text =
          (tone.value === "auto" ? "Otomatis" : "Ikuti narator") + " · " + cues[inferred][0];
      }
    });
  }
  const toon = BrekayLooks[look.value][2] === "toon";
  board.hidden = false;
  $("#real-weather").hidden = !outdoor();
  $("#example").hidden = !!lines.length || (realExample() && targetSeconds() !== 15);
  $("#toon-tip").hidden = !toon;
  $("#camera-control").hidden = !toon;
  if (toon) {
    const tracks = BrekayToon.direct(preview, cast);
    for (const [i, controls] of [...document.querySelectorAll(".blocking")].entries()) {
      const track = tracks[i];
      const [action, prop, performer] = controls.children;
      controls.hidden = !track.people.length;
      const beat = track.beats[0];
      const allowed = BrekayToon.allowedProps(action.value);
      action.options[0].text = action.value ? "Aksi otomatis" : "Auto · " + BrekayDelivery.motions[beat.move];
      for (const opt of performer.options)
        opt.disabled = !!opt.value && !track.people.some((person) => person.name === opt.value);
      if (performer.selectedOptions[0]?.disabled) performer.value = "";
      for (const opt of prop.options)
        opt.disabled = !!opt.value && allowed !== null && !allowed.includes(opt.value);
      if (prop.selectedOptions[0]?.disabled) prop.value = "";
      prop.hidden = allowed?.length === 0;
      action.querySelector('[value="give"]').disabled = track.people.length < 2;
    }
  }
  $("#look-name").textContent = toon
    ? BrekayLooks[look.value][0] + " · " + styles[look.value]
    : styles[look.value];
  $("#look-detail").textContent = isDemo
    ? shop
      ? "Dua teman di warung. Coba contoh dialog untuk mengatur geraknya."
      : "Contoh adegan pelangi. Isi topik untuk mengganti latar."
    : lines.length
      ? "Pratinjau naskah sendiri"
      : "Perkiraan latar dari topik. AI mengatur adegan saat render.";
  start = performance.now();
  $("#script").rows = Number(form.elements.seconds.value) > 30 ? 9 : 5;
  const first = preview[0].turns?.[0];
  hold = BrekayReal.parts[look.value]
    ? BrekayDelivery.duration(preview) / 48
    : first
      ? (first.startMs + first.voiceMs * 0.42) / 1000
      : 1;
  paint(hold);
  if (!isDemo && production.value !== "library")
    $("#look-detail").textContent = preview.some((s) => s.art && s.art.after)
      ? "Latar dari hasil render. Latar mengikuti naskah dan gaya."
      : "Pratinjau sementara. AI membuat latar otomatis saat produksi.";
  if (BrekayReal.parts[look.value])
    $("#look-detail").textContent =
      "Tujuh lapisan terurai dan dirakit kembali. Maksimal dua pembicara tampil di sudut. Pilih Tanpa karakter untuk menyembunyikannya.";
  if (outdoor())
    $("#look-detail").textContent =
      (look.value === "real-medan"
        ? "Alun-alun bergaya Medan dengan angkot. "
        : "Kota, kedai dan kereta bergerak. ") + "Cuaca mengikuti naskah atau pilihanmu.";
  if (!board.hidden) {
    const current = preview;
    const selected = look.value;
    const ready = Promise.all([
      cast.camera === "orbit" ? Promise.resolve() : BrekayWorld.prepare(selected, current),
      selected.startsWith("real-") ? document.fonts.load("50px Lilita").catch(() => []) : null,
    ]);
    ready
      .then(() => {
        if (preview === current && selected === look.value) {
          paint(hold);
          drawBoard();
        }
      })
      .catch(() => {
        if (preview === current)
          $("#look-detail").textContent = "Latar belum termuat. Pilih ulang gaya untuk mencoba lagi.";
      });
  }
}
function paint(time) {
  const frame = (time * BrekayDelivery.fps) % BrekayDelivery.duration(preview);
  const { i, t } = BrekayDelivery.atFrame(preview, frame);
  const turn = BrekayCast.turnAt(cast.plan[i], t);
  const selected = $("#directions").children[i]?.firstElementChild;
  if (selected && !selected.hasAttribute("aria-current")) {
    $("#directions [aria-current]")?.removeAttribute("aria-current");
    selected.setAttribute("aria-current", "step");
  }
  const place = BrekayWorld.plateName(look.value, preview[i]);
  const setting = outdoor()
    ? BrekayReal.atmosphere(preview, i, weather.value)
    : BrekayReal.parts[look.value]
      ? styles[look.value]
      : preview[i].art?.title || BrekayDelivery.sets[place]?.[1] || shotLabels[preview[i].shot];
  const track = BrekayLooks[look.value][2] === "toon" && BrekayToon.direct(preview, cast)[i];
  const beat = track && track.beats.find((beat) => t < (beat.until * (preview[i].frames || 120)) / 24);
  const movement = beat && track.people.length ? " · " + BrekayDelivery.motions[beat.move] : "";
  const info = turn
    ? setting + " · " + turn.speaker + " · " + cues[turn.emotion][0]
    : setting +
      " · " +
      (cast.plan[i].amount ? cast.plan[i].amount + " pemeran" : "Tanpa tokoh") +
      (cast.plan[i].emotion ? " · " + cues[cast.plan[i].emotion][0] : "");
  if ($("#scene-info").textContent !== info + movement) $("#scene-info").textContent = info + movement;
  ctx.setTransform(0.5, 0, 0, 0.5, 0, 0);
  BrekayWorld.draw(ctx, look.value, preview, i, t, "full", cast);
}
function choose(id) {
  family.value = BrekayLooks[id][0];
  look.replaceChildren();
  for (let [k, [g, name]] of Object.entries(BrekayLooks))
    if (g === family.value) look.add(new Option(name, k));
  look.value = id;
  showScene();
}
family.onchange = () => choose(Object.keys(styles).find((id) => BrekayLooks[id][0] === family.value));
look.onchange = showScene;
$("#camera").onchange = showScene;
$("#topic").addEventListener("input", showScene);
// Jump to the actual line under the caret, even after earlier scenes are shortened.
const scriptInput = $("#script");
function seekLine() {
  if (!scriptInput.value.trim()) return;
  const before = scriptInput.value.slice(0, scriptInput.selectionStart).trimStart().split("\n");
  seek(before.length - 1, isDialogue() && before.at(-1).includes("|"));
}
scriptInput.addEventListener("input", () => {
  showScene();
  seekLine();
});
scriptInput.addEventListener("click", seekLine);
scriptInput.addEventListener("keyup", (event) => {
  if (["ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) seekLine();
});
$("#next-look").onclick = () => {
  const keys = Object.keys(styles);
  choose(keys[(keys.indexOf(look.value) + 1) % keys.length]);
};
$("#toggle-motion").onclick = () => {
  moving = !moving;
  start = performance.now();
  $("#toggle-motion").textContent = moving ? "Jeda" : "Putar";
};
$("#toggle-motion").textContent = moving ? "Jeda" : "Putar";
choose("orbit");
function animate(now) {
  if (moving && now - last >= 50) {
    hold += (now - start) / 1000;
    start = now;
    last = now;
    paint(hold);
  }
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);
let timer,
  running = false;
function hint() {
  $("#hint").textContent = fills()
    ? "Kosongkan untuk cerita otomatis atau tulis hingga " +
      BrekayDelivery.lineLimit(targetSeconds()) +
      " baris. Satu atau dua ucapan pendek per baris. AI mempertahankan urutan naskahmu."
    : isDialogue()
      ? "Isi " +
        Number(form.elements.seconds.value) / 5 +
        " baris. Tiap baris memuat satu atau dua ucapan. Usahakan 3–5 kata per giliran."
      : "Isi " +
        Number(form.elements.seconds.value) / 5 +
        " baris, maksimal 95 karakter per baris." +
        (narrator.value !== "off" ? " Disarankan 8–11 kata pendek per baris." : "");
}
form.onchange = hint;
hint();
function report(message) {
  $("#error").textContent = message;
  $("#error").hidden = !message;
}
async function api(path = "", data) {
  const res = await fetch(
    "/api/cloud" + path,
    data
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Brekay": "studio" },
          body: JSON.stringify(data),
        }
      : {},
  );
  if (res.status === 401) location.replace("/cloud");
  const result = await res.json().catch(() => null);
  if (!res.ok || !result)
    throw Error(result?.error || "Cloudflare belum merespons. Periksa hasil sebelum mengulangi.");
  return result;
}
function card(job) {
  const el = $("#item").content.firstElementChild.cloneNode(true);
  el.id = "render-" + job.id;
  const get = (selector) => el.querySelector(selector);
  get("h3").textContent = job.topic;
  get(".meta").textContent =
    styles[job.style] +
    " · " +
    (job.frames
      ? (job.frames / BrekayDelivery.fps).toLocaleString("id-ID", { maximumFractionDigits: 1 })
      : job.seconds) +
    " detik · " +
    (job.voice === "cast"
      ? job.fill && job.status === "done"
        ? job.scenes.reduce((n, s) => n + s.turns.length, 0) + " giliran bicara"
        : "Dialog karakter"
      : voices[job.voice]
        ? "VO " + voices[job.voice]
        : "Tanpa narasi");
  get(".state").textContent =
    job.error ||
    statusText[job.status] +
      (job.artProgress ? " " + job.artProgress : "") +
      (job.renderPercent ? " " + job.renderPercent + "%" : "") +
      (job.status === "voice"
        ? job.fill
          ? " · Dialog " + job.voiceScene
          : " " + job.voiceScene + "/" + job.scenes.length
        : "");
  if (job.research?.sources?.length) {
    const refs = get(".references");
    refs.hidden = false;
    const count = job.scenes?.filter((s) => s.art).length || 0;
    get(".references summary").textContent =
      "Riset · " + job.research.sources.length + " sumber" + (count ? " · " + count + " latar AI" : "");
    const body = get(".references div");
    for (const [i, source] of job.research.sources.entries()) {
      const link = document.createElement("a"),
        excerpt = document.createElement("p");
      link.href = source.url;
      link.rel = "noopener noreferrer";
      link.target = "_blank";
      link.textContent = i + 1 + ". " + source.title + (source.archived ? " · arsip" : " · web") + " ↗";
      const used = job.scenes?.flatMap((s, n) => (s.art?.source === i + 1 ? [n + 1] : [])) || [];
      const note = document.createElement("div");
      note.textContent = used.length ? "Acuan visual adegan " + used.join(", ") : "Bahan cerita";
      excerpt.textContent = source.summary;
      body.append(link, note, excerpt);
    }
    const licence = document.createElement("a");
    licence.textContent = "Wikipedia · CC BY-SA 4.0 · " + job.research.accessed;
    licence.href = "https://creativecommons.org/licenses/by-sa/4.0/";
    licence.rel = "noopener noreferrer";
    licence.target = "_blank";
    body.append(licence);
  }
  if (job.status === "done") {
    const url = "/api/cloud/" + job.id + ".mp4";
    get("video").src = url + "#t=1";
    get("a.cta").href = url;
    get("a.cta").download = "Brekay-" + job.id.slice(0, 8) + ".mp4";
    get("video").hidden = get("a.cta").hidden = false;
    if (job.scenes?.length) {
      const notes = document.createElement("button");
      notes.textContent = "Unduh naskah & judul";
      notes.onclick = () => productionNotes(job);
      get(".actions").append(notes);
      const kit = get(".kit");
      kit.hidden = false;
      const pick = get(".kit select");
      for (const [id, [label]] of Object.entries(BrekayDirector.profiles))
        pick.add(new Option(id + " · " + label, id));
      pick.value =
        { "stick-noir": "A6", "stick-board": "B9", "stick-crt": "B3", "stick-story": "B2" }[job.style] ||
        "A4";
      function review() {
        const { continuity, direction } = BrekayDirector.plan(job, pick.value);
        const notes = [continuity.spaces + " lokasi", continuity.plates + " komposisi"];
        if (continuity.review) notes.push("Tinjau variasi sudut dan kedalaman.");
        get(".kit .audit").textContent = notes.join(" · ") + " " + direction;
      }
      kit.ontoggle = () => {
        if (kit.open) review();
      };
      pick.onchange = review;
      if (job.style.startsWith("real-")) {
        const native = get(".kit .native");
        native.hidden = false;
        native.onclick = () =>
          downloadAsset(
            new Blob([JSON.stringify(BrekayDirector.realism(job), null, 2)], { type: "application/json" }),
            "Brekay-Realism.json",
          );
      }
      get(".kit .srt").onclick = () => {
        const board = BrekayDirector.plan(job, pick.value);
        downloadAsset(
          new Blob([BrekayDirector.subtitles(board)], { type: "text/plain;charset=utf-8" }),
          "Brekay-" + job.id.slice(0, 8) + ".srt",
        );
      };
      get(".kit button").onclick = () => {
        const plan = BrekayDirector.plan(job, pick.value);
        downloadAsset(
          new Blob([JSON.stringify(plan, null, 2)], { type: "application/json" }),
          "Brekay-storyboard-" + pick.value + ".json",
        );
      };
    }
  }
  get(".again").onclick = () => {
    $("#topic").value = job.topic;
    originalJob = job;
    production.value = job.production || "research";
    productionInfo();

    form.elements.seconds.value = String(job.seconds);
    narrator.value = job.voice || "off";
    pace.value = job.fill ? "fill" : job.tight === false ? "fixed" : "tight";
    voiceMap = [...(job.voiceMap || BrekayDelivery.defaults)];
    voiceRows();
    tone.value = job.tone || "auto";
    register.value = job.register || "casual";
    voiceSettings();
    hint();
    $("#script").value = job.scenes?.map(BrekayDelivery.scriptLine).join("\n") || "";
    $("#custom").open = Boolean(job.scenes);
    $("#casting").value = job.casting || "auto";
    $("#lead").value = job.lead || 0;
    editedScenes = job.scenes || [];
    $("#camera").value = job.camera || "follow";
    weather.value = job.weather || "";
    choose(job.style);
    directions(editedScenes);
    showScene();
    (job.scenes ? $("#script") : $("#topic")).focus();
  };
  get(".remove").disabled = running;
  get(".remove").onclick = async () => {
    if (!confirm("Hapus hasil ini dari Cloudflare?")) return;
    try {
      await api("/" + job.id + "/delete", {});
      report("");
      await refresh();
    } catch (e) {
      report(e.message);
    }
  };
  return el;
}
async function refresh() {
  clearTimeout(timer);
  try {
    const { jobs } = await api();
    running = jobs.some((j) => !["done", "failed"].includes(j.status));
    $("#submit").disabled = running || jobs.length >= BrekayDelivery.historyLimit;
    $("#submit").textContent = running
      ? "Render sedang berjalan"
      : jobs.length >= BrekayDelivery.historyLimit
        ? "Hapus satu hasil untuk melanjutkan"
        : "Buat video";
    $("#countCloud").textContent = jobs.length + " / " + BrekayDelivery.historyLimit;
    $("#status").hidden = jobs.length > 0;
    $("#status").textContent = "Video pertamamu akan muncul di sini.";
    const list = $("#results");
    for (const item of [...list.children]) if (!jobs.some((j) => "render-" + j.id === item.id)) item.remove();
    jobs.forEach((job, i) => {
      const current = document.getElementById("render-" + job.id);
      if (
        current &&
        current.dataset.status === job.status + (job.voiceScene || job.artProgress || job.renderPercent || "")
      ) {
        current.querySelector(".remove").disabled = running;
        return;
      }
      const item = card(job);
      item.dataset.status = job.status + (job.voiceScene || job.artProgress || job.renderPercent || "");
      if (current) current.replaceWith(item);
      else list.insertBefore(item, list.children[i] || null);
    });
    if (running) timer = setTimeout(refresh, 3500);
  } catch (e) {
    report(e.message);
    timer = setTimeout(refresh, 10000);
  }
}
form.onsubmit = async (event) => {
  event.preventDefault();
  const values = Object.fromEntries(new FormData(form));
  const data = {
    topic: $("#topic").value.trim(),
    production: production.value,
    style: values.style,
    weather: (outdoor() && weather.value) || undefined,
    camera: BrekayLooks[values.style][2] === "toon" ? $("#camera").value : undefined,
    voice: narrator.value,
    register: register.value,
    tone: tone.value,
    seconds: Number(values.seconds),
    casting: $("#casting").value,
    lead: Number($("#lead").value),
  };
  if (isDialogue()) {
    data.voiceMap = voiceMap;
    data.fill = fills();
    data.tight = pace.value !== "fixed";
  }
  if (!data.topic) return report("Isi topik video.");
  if ($("#script").value.trim()) {
    data.directions = directionValues();
    data.script = $("#script")
      .value.trim()
      .split("\n")
      .map((line) => scriptText(line.trim()));
    if (isDialogue()) {
      for (const [i, text] of data.script.entries()) {
        const turns = BrekayDelivery.parseLine(text, i, data.lead);
        if (!turns) {
          $("#custom").open = true;
          return report(
            "Periksa baris " + (i + 1) + ". Gunakan satu atau dua nama karakter berbeda dari daftar suara.",
          );
        }
        if (!data.directions[i]) break;
        data.directions[i].suggestions = turns.map((turn, j) => {
          const prev = editedScenes[i]?.turns?.[j];
          return prev?.speaker === turn.speaker && prev.text === turn.text ? prev.suggested : null;
        });
      }
    } else data.directions.forEach((d, i) => (d.suggested = suggestion(i, data.script[i])));
    if (
      (data.fill
        ? data.script.length > BrekayDelivery.lineLimit(data.seconds)
        : data.script.length !== data.seconds / 5) ||
      data.script.some((line) => !line || line.length > 95)
    ) {
      $("#custom").open = true;
      return report($("#hint").textContent + " Maksimal 95 karakter per baris.");
    }
  }
  $("#submit").disabled = true;
  report("");
  try {
    await api("", data);
    await refresh();
    $(".history").scrollIntoView({ block: "nearest" });
  } catch (e) {
    report(e.message);
    await refresh();
  }
};
refresh();
