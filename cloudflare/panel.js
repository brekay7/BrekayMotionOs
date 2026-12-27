const $ = (selector) => document.querySelector(selector);
const form = $("#create");
const statusText = {
  queued: "Masuk antrean",
  story: "Menulis naskah AI",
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
for (const [id, name] of Object.entries(voices))
  narrator.add(new Option(name + " · " + (id[0] === "F" ? "Wanita" : "Pria"), id));
narrator.add(new Option("Tanpa narasi", "off"));
function tones(element, base) {
  element.add(new Option(base, "auto"));
  for (const [id, [name]] of Object.entries(cues)) element.add(new Option(name, id));
}
tones(tone, "Otomatis");
function voiceSettings() {
  const off = narrator.value === "off";
  document.querySelector(".narration").classList.toggle("muted", off);
  tone.disabled = listen.disabled = off;
  $("#voice-tip").textContent = off
    ? "Hanya efek suara."
    : tone.value === "auto"
      ? "Emosi mengikuti cerita."
      : "Bisa diubah per adegan.";
  sample.pause();
  sample.removeAttribute("src");
  sample.load();
  listen.textContent = "Dengar contoh";
}
sample.onpause = sample.onended = () => (listen.textContent = "Dengar contoh");
listen.onclick = async () => {
  if (!sample.paused) {
    sample.pause();
    return;
  }
  sample.src = "/samples/" + narrator.value + ".mp3";
  try {
    await sample.play();
    listen.textContent = "Jeda contoh";
  } catch (err) {
    if (err.name !== "AbortError") report("Contoh suara belum tersedia.");
  }
};
narrator.onchange = tone.onchange = () => {
  voiceSettings();
  showScene();
};
voiceSettings();
// Keep a generated cue only while the original line is unchanged.
let editedScenes = [];
function suggestion(i, text) {
  const prev = editedScenes[i];
  return prev && prev.text === text ? prev.suggested : undefined;
}
function directionValues() {
  return [...document.querySelectorAll(".direction")].map((row) => ({
    shot: row.children[1].value,
    people: Number(row.children[2].value),
    tone: row.children[3].value,
  }));
}
function directions(saved) {
  const count = $("#script").value.trim() ? Number(form.elements.seconds.value) / 5 : 0;
  const group = $("#directions");
  if (!saved && count === group.children.length) return;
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
    for (const k of BrekayWorld.shots) shot.add(new Option(shotLabels[k], k));
    people.add(new Option("Otomatis", -1));
    for (let n = 0; n <= 5; n++) people.add(new Option(n ? n + " orang" : "Tanpa tokoh", n));
    shot.value = saved ? saved[i]?.override || saved[i]?.shot || "" : current[i]?.shot || "";
    people.value = String(
      saved ? (saved[i]?.castCount ?? saved[i]?.people ?? -1) : (current[i]?.people ?? -1),
    );
    const cue = document.createElement("select");
    cue.ariaLabel = "Emosi adegan " + (i + 1);
    tones(cue, "Ikuti narator");
    cue.value = saved ? saved[i]?.tone || "auto" : current[i]?.tone || "auto";
    jump.onclick = () => {
      hold = 5 * i + 1.3;
      start = performance.now();
      paint(hold);
    };
    shot.onchange =
      people.onchange =
      cue.onchange =
        () => {
          showScene();
          jump.click();
        };
    row.append(jump, shot, people, cue);
    group.append(row);
  }
}
$("#casting").onchange = $("#lead").onchange = () => showScene();
for (const radio of document.querySelectorAll("[name=seconds]"))
  radio.addEventListener("change", () => showScene());
function showScene() {
  let topic = $("#topic").value.trim() || "Mengapa pelangi muncul setelah hujan?";
  const lines = $("#script").value.trim()
    ? $("#script")
        .value.trim()
        .split("\n")
        .map((s) => s.trim())
    : [];
  const isDemo = !$("#topic").value.trim() && !lines.length;
  const rows = lines.length
    ? lines
    : isDemo
      ? ["Rintik hujan mulai reda.", "Cahaya membelok di dalam tetes air.", "Pelangi membentang di langit."]
      : [topic];
  directions();
  const settings = directionValues();
  const count = lines.length ? Number(form.elements.seconds.value) / 5 : rows.length;
  const entries = Array.from({ length: count }, (_, i) => ({
    text: rows[i] || "",
    override: settings[i]?.shot,
    tone: settings[i]?.tone,
    suggested: suggestion(i, rows[i]),
    castCount: settings[i]?.people >= 0 ? settings[i].people : undefined,
  }));
  preview = BrekayWorld.plan(topic, entries);
  $("#lead").disabled = $("#casting").value === "none";
  for (const select of document.querySelectorAll(".direction select:nth-child(3)"))
    select.disabled = $("#casting").value !== "auto";
  for (const select of document.querySelectorAll(".direction select:last-child")) {
    select.hidden = select.disabled = narrator.value === "off";
  }
  cast = {
    plan: BrekayCast.plan(preview, $("#casting").value),
    lead: BrekayCast.actors[Number($("#lead").value)],
  };
  if (narrator.value !== "off") {
    const selectors = document.querySelectorAll(".direction select:last-child");
    cast.plan.forEach((p, i) => {
      p.emotion = emotion(preview[i], tone.value);
      if (selectors[i]) {
        const inferred = emotion({ ...preview[i], tone: "auto" }, tone.value);
        selectors[i].options[0].text =
          (tone.value === "auto" ? "Otomatis" : "Ikuti narator") + " · " + cues[inferred][0];
      }
    });
  }
  $("#look-name").textContent = styles[look.value];
  $("#look-detail").textContent = isDemo
    ? "Contoh adegan pelangi. Isi topik untuk mengganti latar."
    : lines.length
      ? "Pratinjau naskah sendiri"
      : "Perkiraan latar dari topik. AI mengatur adegan saat render.";
  start = performance.now();
  hold = 1;
  paint(1);
}
function paint(time) {
  const i = Math.floor(time / 5) % preview.length;
  const info =
    shotLabels[preview[i].shot] +
    " · " +
    (cast.plan[i].amount ? cast.plan[i].amount + " pemeran" : "Tanpa tokoh") +
    (cast.plan[i].emotion ? " · " + cues[cast.plan[i].emotion][0] : "");
  if ($("#scene-info").textContent !== info) $("#scene-info").textContent = info;
  ctx.setTransform(0.5, 0, 0, 0.5, 0, 0);
  BrekayWorld.draw(ctx, look.value, preview, i, time % 5, "full", cast);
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
$("#topic").addEventListener("input", showScene);
$("#script").addEventListener("input", showScene);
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
  $("#hint").textContent =
    "Isi " +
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
    job.seconds +
    " detik · " +
    (voices[job.voice] ? "VO " + voices[job.voice] : "Tanpa narasi");
  get(".state").textContent =
    job.error ||
    statusText[job.status] + (job.status === "voice" ? " " + job.voiceScene + "/" + job.scenes.length : "");
  if (job.status === "done") {
    const url = "/api/cloud/" + job.id + ".mp4";
    get("video").src = url + "#t=1";
    get("a").href = url;
    get("a").download = "Brekay-" + job.id.slice(0, 8) + ".mp4";
    get("video").hidden = get("a").hidden = false;
  }
  get(".again").onclick = () => {
    $("#topic").value = job.topic;

    form.elements.seconds.value = String(job.seconds);
    narrator.value = job.voice || "off";
    tone.value = job.tone || "auto";
    voiceSettings();
    hint();
    $("#script").value = job.scenes?.map((s) => s.text).join("\n") || "";
    $("#custom").open = Boolean(job.scenes);
    $("#casting").value = job.casting || "auto";
    $("#lead").value = job.lead || 0;
    editedScenes = job.scenes || [];
    directions(editedScenes);
    choose(job.style);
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
    $("#submit").disabled = running || jobs.length >= 5;
    $("#submit").textContent = running
      ? "Render sedang berjalan"
      : jobs.length >= 5
        ? "Hapus satu hasil untuk melanjutkan"
        : "Buat video";
    $("#countCloud").textContent = jobs.length + " / 5";
    $("#status").hidden = jobs.length > 0;
    $("#status").textContent = "Video pertamamu akan muncul di sini.";
    const list = $("#results");
    for (const item of [...list.children]) if (!jobs.some((j) => "render-" + j.id === item.id)) item.remove();
    jobs.forEach((job, i) => {
      const current = document.getElementById("render-" + job.id);
      if (current && current.dataset.status === job.status + (job.voiceScene || "")) {
        current.querySelector(".remove").disabled = running;
        return;
      }
      const item = card(job);
      item.dataset.status = job.status + (job.voiceScene || "");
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
    style: values.style,
    voice: narrator.value,
    tone: tone.value,
    seconds: Number(values.seconds),
    casting: $("#casting").value,
    lead: Number($("#lead").value),
  };
  if (!data.topic) return report("Isi topik video.");
  if ($("#script").value.trim()) {
    data.directions = directionValues();
    data.script = $("#script")
      .value.trim()
      .split("\n")
      .map((line) => line.trim());
    data.directions.forEach((d, i) => (d.suggested = suggestion(i, data.script[i])));
    if (data.script.length !== data.seconds / 5 || data.script.some((line) => !line || line.length > 95)) {
      $("#custom").open = true;
      return report($("#hint").textContent);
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
