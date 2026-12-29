(() => {
  "use strict";
  const $ = (s) => document.querySelector(s),
    all = (s) => [...document.querySelectorAll(s)];
  const paths = {
    person: "M10 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10ZM2 21a8 7 0 0 1 16 0M20 7v6m-3-3h6",
    sound: "M3 10v4M7 6v12M12 3v18M17 7v10M21 10v4",
    panel:
      "M5 3.5h14A2.5 2.5 0 0 1 21.5 6v12a2.5 2.5 0 0 1-2.5 2.5H5A2.5 2.5 0 0 1 2.5 18V6A2.5 2.5 0 0 1 5 3.5ZM9 4v16",
    right: "m9 6 6 6-6 6",
    down: "m6 9 6 6 6-6",
    arrow: "M4 12h16m-6-6 6 6-6 6",
    clapper:
      "M3 10h18v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM3 10 2.2 6.6a1.6 1.6 0 0 1 1.2-1.9L17.5 1.6a1.6 1.6 0 0 1 1.9 1.2l.7 3.1L3 10Zm3-5.8 3.8 4.2m2-5.5 3.8 4.2",
    layers: "M2 7l10-5 10 5-10 5L2 7Zm0 5 10 5 10-5M2 17l10 5 10-5",
    folder: "M2 7V5a2 2 0 0 1 2-2h5l3 3h7a2 2 0 0 1 2 2v1M2 7v11q0 2 2 2h15a2 2 0 0 0 2-1.8l1-7.2q.2-2-2-2H6",
    settings:
      "M9 4.4 10 2h4l1 2.4 2 .9 2.5-.9 2 3.5-1.9 2.1v4l1.9 2.1-2 3.5-2.5-.9-2 .9-1 2.4h-4l-1-2.4-2-.9-2.5.9-2-3.5L4.4 14v-4L2.5 7.9l2-3.5 2.5.9 2-.9ZM15.5 12a3.5 3.5 0 1 0-7 0 3.5 3.5 0 1 0 7 0",
    help: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9 9a3 3 0 1 1 4.8 2.4Q12 12.5 12 14M12 17h.01",
    info: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 11v5m0-9h.01",
    bell: "M10 20q2 3 4 0M4 17h16q1-.5 0-2-2-2-2-6a6 6 0 1 0-12 0q0 4-2 6-1 1.5 0 2Z",
    plus: "M12 5v14M5 12h14",
    x: "M6 6l12 12M6 18 18 6",
    check: "m4 12 5 5L20 6",
    play: "M5.7 4.6Q5.7 2.7 7.5 3.7L20 11q1.7 1 0 2L7.5 20.3q-1.8 1-1.8-.9Z",
    pause: "M5 4h5v16H5zM14 4h5v16h-5z",
    expand: "M4 10V4h6m4 0h6v6M4 14v6h6m4 0h6v-6",
    undo: "M3.5 11a8.5 8.5 0 1 1 2 7M3 5v6h6",
    shuffle: "M3 6h3c5 0 6 12 12 12h3m-4-4 4 4-4 4M3 18h3q2 0 4-3m4-7q2-2 4-2h3m-4-4 4 4-4 4",
    spark:
      "M9.8 3C11.2 10 12 11 19 12.4 12 14 11 15 9.8 22 8.4 15 7.4 14 1 12.4 7.4 11 8.4 10 9.8 3ZM19 2v6m-3-3h6",
    monitor: "M4 4h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V6q0-2 2-2Zm4 17h8m-4-3v3",
    film: "M5 3h14q1.5 0 1.5 1.5v15q0 1.5-1.5 1.5H5q-1.5 0-1.5-1.5v-15Q3.5 3 5 3Zm2 0v18M17 3v18M4 8h3m0 4H4m0 4h3M17 8h3m0 4h-3m0 4h3",
    clock: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 6v6l4 2",
    download: "M12 3v12m-5-5 5 5 5-5M4 16v3q0 2 2 2h12q2 0 2-2v-3",
    back: "M20 12H4m6 6-6-6 6-6",
    edit: "m15 5 4 4M4 16 17 3q1-1 2 0l2 2q1 1 0 2L8 20l-5 1Z",
    search: "M18 10.5A7.5 7.5 0 1 1 3 10.5a7.5 7.5 0 1 1 15 0Zm-2 5.5 5 5",
  };
  const icon = (n) =>
    '<svg viewBox="0 0 24 24" aria-hidden="true" fill="' +
    (["play", "pause"].includes(n) ? "currentColor" : "none") +
    '" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    paths[n] +
    '"/></svg>';
  all("[data-i]").forEach((el) => (el.innerHTML = icon(el.dataset.i)));
  const esc = (s) =>
    String(s ?? "").replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
    );
  const styles = {
    cosmic: "Kosmik",
    "kinetic-typography": "Kinetik",
    papercut: "Papercut",
    "pop-art": "Pop Art",
    blueprint: "Blueprint",
    synthwave: "Synthwave",
    threejs: "Three.js 3D",
    blender: "Blender 3D",
    orbital: "Orbital",
    pilot: "Animasi 3D",
  };
  const available = [
    "cosmic",
    "kinetic-typography",
    "papercut",
    "pop-art",
    "blueprint",
    "synthwave",
    "threejs",
    "blender",
  ];
  const original = available.slice();
  for (const [id, [, name]] of Object.entries(BrekayLooks)) {
    styles[id] = name;
    available.push(id);
  }
  const family = $("#collection");
  const live = $("#stage-preview");
  const liveContext = live.getContext("2d");
  let frames,
    drawing = false;
  function demo(text) {
    const scenes = BrekayWorld.plan(
      text,
      Array.from({ length: 6 }, (_, n) => ({ text: n === 0 ? text : "" })),
    );
    if (/^(stick|real)-/.test(currentStyle)) return BrekayArt.draft(text, scenes);
    if (BrekayLooks[currentStyle]?.[2] === "toon")
      BrekayWorld.prepare(currentStyle, scenes).then(scheduleWorld).catch(console.warn);
    return scenes;
  }
  function animateWorld() {
    drawing = false;
    if (live.hidden || !frames) return;
    const time = clip.currentTime || (clip.paused ? 1.35 : 0);
    liveContext.setTransform(0.5, 0, 0, 0.5, 0, 0);
    const i = Math.min(5, Math.floor(time / 5));
    const actor = labs.actor();
    const animatedCast = /^(stick|real)-/.test(currentStyle);
    if (BrekayLooks[currentStyle]) {
      const cast = animatedCast ? { plan: BrekayCast.plan(frames) } : null;
      BrekayWorld.draw(liveContext, currentStyle, frames, i, time % 5, "bg", cast);
    } else liveContext.clearRect(0, 0, 720, 1280);
    if (
      !animatedCast &&
      actor &&
      actor.framing === "full" &&
      actor.position !== "hidden" &&
      actor.movement !== "still" &&
      (actor.show !== "ends" || i === 0 || i === 5) &&
      (actor.show !== "intro" || i === 0)
    ) {
      const cast = BrekayCast.plan(frames, actor.show === "auto" ? "auto" : "solo");
      BrekayCast.render(liveContext, cast, i, time % 5, actor, true);
    }
    if (!clip.paused) scheduleWorld();
  }
  function scheduleWorld() {
    if (!drawing && !live.hidden) {
      drawing = true;
      requestAnimationFrame(animateWorld);
    }
  }
  const voices = {
    M4: "Arga",
    M1: "Bima",
    M2: "Damar",
    M3: "Raka",
    M5: "Surya",
    F1: "Laras",
    F2: "Nara",
    F3: "Kirana",
    F4: "Alya",
    F5: "Sinta",
  };
  const ideas = [
    "Kenapa bentuk Bulan berubah?",
    "Kenapa langit berwarna biru?",
    "Bagaimana pelangi terbentuk?",
    "Kenapa es mengapung di air?",
    "Mengapa daun berwarna hijau?",
    "Kenapa kita melihat kilat sebelum mendengar petir?",
  ];
  const steps = {
    queue: "Menunggu giliran",
    preparing: "Menyiapkan produksi",
    story: "Menulis naskah",
    narration: "Membuat narasi",
    mix: "Mencampur audio",
    render: "Merender adegan",
    export: "Menyatukan video",
    quality: "Memeriksa hasil",
    review: "Menyiapkan pratinjau",
    done: "Selesai",
  };
  const statusText = {
    queued: "Menunggu",
    running: "Diproses",
    stopping: "Menghentikan",
    done: "Selesai",
    cancelled: "Dibatalkan",
    failed: "Gagal",
  };
  const active = (job) => ["running", "stopping", "queued"].includes(job.status);
  const media = (ref, file) => "/media/" + encodeURIComponent(ref) + "/" + file;
  const voiceOptions = (v) =>
    Object.entries(voices)
      .map(
        ([key, name]) =>
          '<option value="' +
          key +
          '" ' +
          (v === key ? "selected" : "") +
          ">" +
          name +
          " · " +
          key +
          (key.startsWith("F") ? " · Wanita" : " · Pria") +
          "</option>",
      )
      .join("");
  const styleOptions = (v, orbital = false) =>
    [...available, ...(orbital ? ["orbital"] : [])]
      .map(
        (key) =>
          '<option value="' + key + '" ' + (v === key ? "selected" : "") + ">" + styles[key] + "</option>",
      )
      .join("");
  const modal = $("#modal"),
    clip = $("#clip"),
    topic = $("#topic"),
    voice = $("#voice"),
    sample = new Audio();
  let currentStyle = "cosmic",
    state = { jobs: [], projects: [], engine: {} },
    route = "",
    arg = "",
    lastList = "",
    toastTimer,
    loadSequence = 0,
    polling = false;
  function stored(key, backup) {
    try {
      return JSON.parse(localStorage.getItem("bm:" + key)) ?? backup;
    } catch {
      return backup;
    }
  }
  function storeItem(key, val) {
    try {
      localStorage.setItem("bm:" + key, JSON.stringify(val));
    } catch {}
  }
  let defaults = stored("preferences", { style: "bm-cinema", voice: "M4", draft: false });
  function notify(msg) {
    clearTimeout(toastTimer);
    $("#toast").textContent = msg;
    $("#toast").hidden = false;
    toastTimer = setTimeout(() => ($("#toast").hidden = true), 4200);
  }
  function dialog(title, html) {
    $("#modal h2").textContent = title;
    $("#modal-content").innerHTML = html;
    if (!modal.open) modal.showModal();
  }
  modal.addEventListener("click", (e) => {
    if (e.target === modal) modal.close();
  });
  async function api(path, data) {
    const res = await fetch(
      path,
      data === undefined
        ? {}
        : {
            method: "POST",
            headers: { "Content-Type": "application/json", "X-Brekay": "studio" },
            body: JSON.stringify(data),
          },
    );
    if (path === "/api/state" && res.status === 503 && first && !location.hash && $('a[href="/cloud"]'))
      location.replace("/cloud");
    const body = await res.json();
    if (!res.ok) throw Error(body.error || "Permintaan gagal.");
    return body;
  }
  const labs = window.brekayStudios({
    $,
    all,
    api,
    esc,
    icon,
    notify,
    go,
    voices,
    voiceOptions,
    sample,
    stored,
    storeItem,
    dialog,
    state: () => state,
  });
  function playIcon(el, yes) {
    el.innerHTML = icon(yes ? "pause" : "play");
    el.setAttribute("aria-label", yes ? "Jeda" : "Putar");
  }
  function setCover() {
    const title = topic.value.trim() || "Judul videomu";
    frames = demo(title);
    scheduleWorld();
    $("#cover-title").textContent = title;
    $("#cover-title").style.fontSize =
      (title.length < 32
        ? 9.25
        : title.length < 46
          ? 7.8
          : title.length < 79
            ? 6.25
            : title.length < 115
              ? 5.2
              : 4.3) + "cqw";
    $("#chars").textContent = topic.value.length + " / 160";
    topic.style.height = "auto";
    if (topic.scrollHeight > topic.clientHeight) topic.style.height = topic.scrollHeight + "px";
  }
  function clock() {
    const t = clip.currentTime || 0;
    $("#clock").textContent = "0:" + String(Math.floor(t)).padStart(2, "0");
    $("#scrub").value = t;
    $("#scrub").style.setProperty("--progress", (100 * t) / 30 + "%");
    const i = Math.min(5, Math.floor(t / 5));
    labs.frame(i);
    $("#player").classList.toggle(
      "dark-ink",
      ["papercut", "pop-art", "blender"].includes(currentStyle) ||
        (currentStyle === "kinetic-typography" && [1, 4].includes(i)),
    );
  }
  function pickStyle(key) {
    if (!available.includes(key)) key = "cosmic";
    currentStyle = key;
    const group = BrekayLooks[key]?.[0] || "standard";
    if (family.value !== group || !$("#styles").firstElementChild) drawChoices(group);
    live.hidden = false;
    clip.style.visibility = group === "standard" ? "visible" : "hidden";
    const track = group === "standard" ? key : "kinetic-typography";
    all(".style").forEach((el) => el.setAttribute("aria-pressed", String(el.dataset.style === key)));
    clip.onloadedmetadata = null;
    clip.preload = "none";
    clip.pause();
    clip.poster = "/assets/" + track + ".jpg";
    clip.src = "/assets/" + track + ".mp4";
    frames = demo(topic.value);
    scheduleWorld();
    clip.load();
    clock();
  }
  function setVoice() {
    sample.pause();
    labs.quickVoice(voice.value);
  }
  function audioState() {
    const playing = !sample.paused;
    $("#listen").innerHTML =
      icon(playing ? "pause" : "play") + "<span>" + (playing ? "Jeda" : "Dengar") + "</span>";
    $("#listen").setAttribute("aria-label", playing ? "Jeda contoh suara" : "Dengarkan contoh suara");
    $(".voice-box").classList.toggle("playing", playing);
  }
  function showNotes(on) {
    $("#notes-area").hidden = !on;
    $("#notes-btn").setAttribute("aria-expanded", on);
    $("#notes-btn").innerHTML = icon(on ? "x" : "plus") + (on ? "Hapus catatan" : "Tambah catatan");
    if (!on) $("#notes").value = "";
    else $("#notes").focus();
  }
  function draftButton() {
    $("#cta").textContent = $("#draft").checked ? "Buat naskah" : "Generate video";
  }
  function reset(empty = false) {
    showNotes(false);
    topic.value = empty ? "" : ideas[0];
    labs.reset(defaults.voice, empty);
    $("#draft").checked = defaults.draft;
    draftButton();
    pickStyle(defaults.style);
    setCover();
    $("#error").hidden = true;
    if (empty) topic.focus();
  }
  function drawChoices(group) {
    family.value = group;
    const keys =
      group === "standard" ? original : Object.keys(BrekayLooks).filter((k) => BrekayLooks[k][0] === group);
    $("#styles").innerHTML = keys
      .map(
        (key) =>
          '<button type="button" class="style" data-style="' +
          key +
          '"><span class="art ' +
          key +
          '">' +
          (group === "standard"
            ? '<img src="/assets/' + key + '.jpg" alt="">'
            : '<canvas width="252" height="156"></canvas>') +
          "</span><strong>" +
          styles[key] +
          '</strong><i class="check">' +
          icon("check") +
          "</i></button>",
      )
      .join("");
    const subjects = [
      "sunset",
      "undersea",
      "sky",
      "circuit",
      "space",
      "growth",
      "storm",
      "rainbow",
      "night",
      "market",
    ];
    all(".style").forEach((el, j) => {
      const id = el.dataset.style;
      el.onclick = () => pickStyle(id);
      const canvas = el.querySelector("canvas");
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      const shot = subjects[j % subjects.length];
      ctx.setTransform(0.35, 0, 0, 0.35, 0, -147);
      if (/^(stick|real)-/.test(id)) {
        const text = id.startsWith("real-") ? "Nara ke kota saat hujan" : "Nara berjalan melewati sawah";
        const scenes = BrekayArt.draft(text, BrekayWorld.plan(text, [{ text }]));
        BrekayWorld.draw(ctx, id, scenes, 0, 2.8, "bg", { plan: BrekayCast.plan(scenes) });
      } else if (BrekayLooks[id][2] === "toon") {
        const scenes = BrekayWorld.plan("", [{ text: ["Senja", "Kampung", "Kota"][j] }]);
        BrekayWorld.prepare(id, scenes)
          .then(() => BrekayWorld.draw(ctx, id, scenes, 0, 2.8, "bg"))
          .catch(console.warn);
      } else BrekayWorld.draw(ctx, id, [{ shot, text: styles[id], seed: 43, change: 1 }], 0, 2.8, "bg");
    });
    return keys[0];
  }
  family.onchange = () => pickStyle(drawChoices(family.value));
  drawChoices("standard");
  voice.innerHTML = voiceOptions(defaults.voice);
  $(".wave").innerHTML = [7, 13, 20, 11, 6]
    .map((h, i) => '<span style="height:' + h + "px;animation-delay:-" + i * 0.12 + 's"></span>')
    .join("");
  voice.onchange = setVoice;
  $("#listen").onclick = async () => {
    if (!sample.paused) {
      sample.pause();
      return;
    }
    await labs.audition($("#listen"));
  };
  sample.onplay = () => {
    clip.pause();
    audioState();
  };
  sample.onpause = sample.onended = audioState;
  $("#notes-btn").onclick = () => showNotes($("#notes-area").hidden);
  $("#draft").onchange = draftButton;
  window.addEventListener("brekay-cast", scheduleWorld);
  topic.oninput = setCover;
  window.addEventListener("resize", () => {
    if (route === "studio") setCover();
  });
  $("#idea").onclick = () => {
    const rest = ideas.filter((x) => x !== topic.value);
    topic.value = rest[Math.floor(Math.random() * rest.length)];
    setCover();
  };
  $("#reset").onclick = () => reset(true);
  $("#play").onclick = $("#play-area").onclick = async () => {
    if (!clip.paused) return clip.pause();
    try {
      await clip.play();
    } catch {
      notify("Pratinjau belum bisa diputar. Coba lagi.");
    }
  };
  clip.onplay = clip.onpause = () => {
    if (!clip.paused) sample.pause();
    playIcon($("#play"), !clip.paused);
  };
  clip.ontimeupdate = clock;
  clip.addEventListener("play", scheduleWorld);
  clip.addEventListener("seeked", scheduleWorld);
  $("#scrub").oninput = (e) => {
    const t = +e.target.value;
    if (clip.readyState === 0) {
      clip.preload = "auto";
      clip.onloadedmetadata = () => {
        clip.currentTime = t;
        clip.onloadedmetadata = null;
      };
    } else {
      clip.currentTime = t;
      clock();
    }
  };
  $("#preview-fx").onclick = async (e) => {
    clip.muted = !clip.muted;
    e.currentTarget.setAttribute("aria-pressed", String(!clip.muted));
    if (!clip.muted && clip.paused) {
      sample.pause();
      try {
        await clip.play();
      } catch (err) {
        if (err.name !== "AbortError") notify("Pratinjau belum siap.");
      }
    }
  };
  $("#expand").onclick = async () => {
    const player = $("#player");
    if (player.classList.contains("large")) {
      player.classList.remove("large");
      return;
    }
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await player.requestFullscreen();
    } catch {
      player.classList.add("large");
    }
  };
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") $("#player").classList.remove("large");
  });
  reset();
  function go(h) {
    if (location.hash === "#" + h) enter();
    else location.hash = h;
  }
  async function submitJob(payload, button, error) {
    if (button.disabled) return;
    button.disabled = true;
    error.hidden = true;
    try {
      const item = await api("/api/jobs", payload);
      state.jobs.unshift(item);
      side();
      go("job/" + item.id);
      refresh();
    } catch (e) {
      error.hidden = false;
      error.textContent = e.message;
    } finally {
      button.disabled = false;
    }
  }
  $("#maker").onsubmit = (e) => {
    e.preventDefault();
    const payload = {
      topic: topic.value.trim(),
      notes: $("#notes").value,
      style: currentStyle,
      ...labs.selection(),
      mode: $("#draft").checked ? "draft" : "video",
    };
    submitJob(payload, $(".generate"), $("#error"));
  };
  function toggleMenu() {
    document.body.classList.toggle(matchMedia("(max-width:980px)").matches ? "mobile-menu" : "collapsed");
  }
  $("#collapse").onclick = toggleMenu;
  $("#shade").onclick = () => document.body.classList.remove("mobile-menu");
  $("#rail").onclick = (e) => {
    if (e.target.closest("a, button")) document.body.classList.remove("mobile-menu");
  };
  function side() {
    const live = state.jobs.filter(active).length,
      ok = Object.values(state.engine).every(Boolean);
    $("#engineText").textContent = !ok ? "Periksa mesin" : live ? "Mesin bekerja" : "Mesin siap";
    $("#engine").className = ok ? "ok" : "warn";
    $("#count").textContent = live;
    $("#count").classList.toggle("busy", live);
    $("#activity").classList.toggle("live", !!live);
    const seen = new Set();
    const recent = state.projects.filter((o) => !seen.has(o.topic) && seen.add(o.topic)).slice(0, 3);
    const key = recent.map((o) => o.ref).join(",");
    if (key !== lastList) {
      lastList = key;
      $("#recent").innerHTML = recent
        .map(
          (o) =>
            '<a class="recent-item" title="' +
            esc(o.topic) +
            '" href="#project/' +
            o.ref +
            '"><img src="' +
            media(o.ref, "card.jpg") +
            '" alt=""><div><b>' +
            esc(o.topic) +
            "</b><small>" +
            (o.ready ? styles[o.style] + " · 30 dtk" : "Draf naskah") +
            "</small></div></a>",
        )
        .join("");
    }
    $(".recent-head").hidden = recent.length === 0;
  }
  function top(title, extra = "") {
    return '<div class="row page-head"><h1>' + esc(title) + "</h1>" + extra + "</div>";
  }
  const newButton = '<a class="primary" href="#studio">' + icon("plus") + "Buat video</a>";
  function jobRow(j) {
    return (
      '<a class="job-row" href="#job/' +
      j.id +
      '"><span class="job-symbol">' +
      icon(active(j) ? "clock" : j.status === "done" ? "check" : "info") +
      "</span><div><b>" +
      esc(j.topic) +
      "</b><small>" +
      styles[j.style] +
      " · " +
      labs.describe(j) +
      " · " +
      (j.mode === "draft" ? "Naskah" : "Video") +
      '</small></div><span class="job-tag ' +
      j.status +
      '">' +
      (j.status === "running" ? j.progress + "%" : statusText[j.status]) +
      "</span>" +
      icon("right") +
      "</a>"
    );
  }
  function queue() {
    $("#other").innerHTML =
      top("Antrean", newButton) +
      '<div class="job-list">' +
      (state.jobs.map(jobRow).join("") ||
        '<p class="empty">Belum ada produksi. Buat video di Studio untuk memulai.</p>') +
      "</div>";
  }
  function job() {
    const j = state.jobs.find((x) => x.id === arg);
    if (!j) return missing();
    if (j.status === "done" && j.ref) {
      location.replace("#project/" + j.ref);
      return;
    }
    const live = active(j);
    const note =
      j.status === "failed"
        ? j.error
        : j.status === "cancelled"
          ? "Versi sebelumnya tetap tersedia di Proyek saya."
          : j.status === "queued"
            ? "Produksi akan dimulai setelah antrean sebelumnya selesai."
            : "Proses dapat memakan waktu beberapa menit. Kamu bisa membuka proyek lain selama produksi berjalan.";
    let stage = steps[j.step] || "Menyiapkan produksi";
    if (j.part) stage += " · " + j.part + "/6";
    $("#other").innerHTML =
      '<a class="back" href="#queue">' +
      icon("back") +
      ' Antrean</a><div class="job-card"><span class="job-symbol">' +
      icon(live ? "layers" : "info") +
      "</span><h2>" +
      esc(j.topic) +
      "</h2><p>" +
      styles[j.style] +
      " · " +
      labs.describe(j) +
      " · " +
      (j.mode === "draft" ? "Draf naskah" : "Video 30 detik") +
      "</p>" +
      '<div class="row"><b>' +
      esc(live && j.status !== "stopping" ? stage : statusText[j.status]) +
      "</b><b>" +
      j.progress +
      '%</b></div><progress max="100" value="' +
      j.progress +
      '"></progress><p>' +
      esc(note) +
      '</p><div class="actions">' +
      (live
        ? '<button class="secondary" data-action="cancel" ' +
          (j.status === "stopping" ? "disabled" : "") +
          ">Batalkan</button>"
        : '<button class="secondary" data-action="retry">' +
          icon("undo") +
          "Coba lagi</button>" +
          (j.status === "failed" && j.ref && j.step === "narration"
            ? '<a class="primary" href="#recover/' + j.ref + '">Edit naskah</a>'
            : "")) +
      '<a class="secondary" href="#studio">Ke studio</a></div></div>';
  }
  function gallery() {
    $("#other").innerHTML =
      top("Proyek saya", newButton) +
      '<div class="filters"><label class="search">' +
      icon("search") +
      '<input type="search" placeholder="Cari proyek" aria-label="Cari proyek"></label><select aria-label="Filter versi" id="filter"><option value="all">Semua versi</option><option value="film">Video</option><option value="draft">Draf</option></select></div><div id="grid"></div>';
    $(".search input").oninput = $("#filter").onchange = cards;
    cards();
  }
  function cards() {
    const q = $(".search input").value.trim().toLowerCase(),
      filter = $("#filter").value;
    const items = state.projects.filter(
      (o) =>
        (o.topic + " " + styles[o.style]).toLowerCase().includes(q) &&
        (filter === "all" || o.ready === (filter === "film")),
    );
    $("#grid").innerHTML =
      items
        .map(
          (o) =>
            '<a class="project-card" href="#project/' +
            o.ref +
            '"><img src="' +
            media(o.ref, "card.jpg") +
            '" alt=""><div><small>' +
            esc(o.version) +
            " · " +
            (o.ready ? "30 detik" : "Draf") +
            "</small><h3>" +
            esc(o.topic) +
            "</h3><p>" +
            styles[o.style] +
            " · " +
            labs.describe(o) +
            "</p></div></a>",
        )
        .join("") || '<p class="empty">Tidak ada proyek yang cocok.</p>';
  }
  function missing() {
    $("#other").innerHTML =
      top("Versi tidak ditemukan") + '<a href="#projects" class="secondary">Lihat proyek saya</a>';
  }
  function download(o, file, label) {
    return (
      '<a class="' +
      (file === "final-video.mp4" ? "primary" : "secondary") +
      '" href="' +
      media(o.ref, file) +
      '?download" download>' +
      icon("download") +
      label +
      "</a>"
    );
  }
  async function project(recover = false) {
    const sequence = ++loadSequence;
    const o =
      state.projects.find((x) => x.ref === arg) || (recover ? state.jobs.find((x) => x.ref === arg) : null);
    if (!o) return missing();
    const player = o.ready
      ? '<video id="film" src="' +
        media(o.ref, "final-video.mp4") +
        '" poster="' +
        media(o.ref, "thumbnail.png") +
        '" preload="metadata" controls playsinline></video>'
      : '<img class="draft-cover" src="' + media(o.ref, "thumbnail.png") + '" alt="Sampul draf">';
    const downloads = o.ready
      ? '<div class="actions">' +
        download(o, "final-video.mp4", "Unduh MP4") +
        download(o, "subtitles.srt", "SRT") +
        download(o, "voiceover.wav", "Narasi") +
        download(o, "effects.wav", "SFX") +
        download(o, "music.wav", "Musik") +
        "</div>"
      : "";
    const versions = state.projects.filter((x) => o.topic === x.topic);
    const selector =
      versions.length < 2
        ? ""
        : '<select id="versions" aria-label="Versi proyek">' +
          versions
            .map(
              (x) =>
                '<option value="' +
                x.ref +
                '" ' +
                (x.ref === arg ? "selected" : "") +
                ">" +
                x.version +
                " · " +
                styles[x.style] +
                (x.ready ? "" : " · Draf") +
                "</option>",
            )
            .join("") +
          "</select>";
    $("#other").innerHTML =
      '<div class="row"><a class="back" href="#projects">' +
      icon("back") +
      "Proyek saya</a>" +
      selector +
      '</div><div class="detail"><div class="result">' +
      player +
      downloads +
      '</div><div class="script-panel"><small class="eyebrow">' +
      (o.ready ? "Video · 30 detik" : "Draf naskah") +
      " · " +
      styles[o.style] +
      " · " +
      labs.describe(o) +
      "</small><h1>" +
      esc(o.topic) +
      "</h1><p>" +
      (o.ready
        ? "Video siap ditinjau. Periksa isi dan pelafalan sebelum membagikannya."
        : "Periksa fakta, judul, dan narasi setiap adegan sebelum render.") +
      '</p><div id="script"></div></div></div>';
    if (selector) $("#versions").onchange = (e) => go("project/" + e.target.value);
    if (o.editable === false) {
      $("#script").innerHTML =
        "<p>Episode pilot menggunakan animasi 3D khusus. Edit per adegan tersedia untuk produksi dari Studio.</p>";
      return;
    }
    let story;
    try {
      story = await api(media(o.ref, "story.json"));
    } catch {
      if (sequence === loadSequence) $("#script").textContent = "Naskah tidak tersedia.";
      return;
    }
    if (sequence !== loadSequence) return;
    const orbital =
      o.style === "orbital" ||
      (o.topic === ideas[0] && story.sources.some((x) => x.includes("nasa.gov/moon")));
    $("#script").innerHTML =
      '<form id="revision"><div class="row"><h3>6 adegan</h3>' +
      download(o, "story.json", "Naskah") +
      "</div>" +
      story.scenes
        .map(
          (s, i) =>
            '<section class="scene"><div class="row"><button type="button" class="text-btn" data-seek="' +
            i +
            '" ' +
            (!o.ready ? "disabled" : "") +
            ">" +
            (o.ready ? icon("play") : "") +
            "Adegan " +
            (i + 1) +
            " · " +
            i * 5 +
            "–" +
            (i * 5 + 5) +
            ' dtk</button><small></small></div><input maxlength="35" required minlength="2" aria-label="Judul adegan ' +
            (i + 1) +
            '" value="' +
            esc(s.headline) +
            '"><textarea rows="2" maxlength="100" minlength="8" aria-label="Narasi adegan ' +
            (i + 1) +
            '" required>' +
            esc(s.speech) +
            "</textarea>" +
            labs.sceneControls(s, i, styleOptions(s.style)) +
            "</section>",
        )
        .join("") +
      '<div class="choices"><label>Gaya visual<select id="revisionStyle">' +
      styleOptions(o.style, orbital) +
      '</select></label><label>Karakter<select id="revisionCast"></select></label></div><label>Suara narator<select id="revisionVoice"></select></label><p id="revisionNote" class="cloud-warning"></p><p id="revisionError" class="alert" role="alert" hidden></p><div class="actions"><button class="primary" value="video">' +
      icon("spark") +
      (o.ready ? "Render versi baru" : "Generate video") +
      '</button><button class="secondary" value="draft">Simpan draf baru</button></div></form>';
    const revision = labs.revision(o);
    all(".scene").forEach((row, i) => {
      labs.bindScene(row, i, revision);
      const field = row.querySelector("textarea");
      const counter = () => {
        const n = field.value.trim().split(/\s+/).filter(Boolean).length;
        row.querySelector("small").textContent = n + " / 15 kata";
        field.setCustomValidity(
          n < 3 || n > 15 || !/[.?!]$/.test(field.value.trim())
            ? "Tulis 3–15 kata dan akhiri dengan tanda baca."
            : "",
        );
      };
      counter();
      field.oninput = counter;
      row.querySelector("button").onclick = () => {
        const v = $("#film");
        sample.pause();
        v.currentTime = i * 5;
        v.play().catch(() => {});
        if (innerWidth < 760) v.scrollIntoView({ block: "center" });
      };
    });
    $("#revision").onsubmit = (e) => {
      e.preventDefault();
      const scenes = all(".scene").map((el) => ({
        headline: el.querySelector("input").value.trim(),
        speech: el.querySelector("textarea").value.trim(),
        emotion: el.querySelector(".direction").value,
        ...(el.querySelector(".scene-style").value ? { style: el.querySelector(".scene-style").value } : {}),
      }));
      submitJob(
        {
          source: o.ref,
          scenes,
          ...revision(),
          style: $("#revisionStyle").value,
          mode: e.submitter.value,
        },
        e.submitter,
        $("#revisionError"),
      );
    };
  }
  function enter() {
    [route, arg] = location.hash.slice(1).split("/");
    if (!["projects", "project", "recover", "queue", "job", "characters", "voices"].includes(route))
      route = "studio";
    labs.leave(route);
    const current = { project: "projects", recover: "projects", job: "queue" }[route] || route;
    $("#place").textContent = {
      studio: "Studio",
      projects: "Proyek saya",
      queue: "Antrean",
      characters: "Studio Karakter",
      voices: "Voice Studio",
    }[current];
    document.title = $("#place").textContent + " · Brekay MotionOS";
    all("nav a").forEach((a) => a.classList.toggle("active", a.dataset.view === current));
    clip.pause();
    sample.pause();
    modal.close();
    loadSequence++;
    $("#studio").hidden = route !== "studio";
    $("#other").hidden = route === "studio";
    $("#other").replaceChildren();
    window.scrollTo(0, 0);
    if (route === "studio") setCover();
    else if (route === "characters" || route === "voices") labs.open(route, arg);
    else if (route === "projects") gallery();
    else if (route === "queue") queue();
    else if (route === "job") job();
    else project(route === "recover");
  }
  function act(name, btn) {
    switch (name) {
      case "close":
        modal.close();
        break;
      case "help":
        dialog(
          "Panduan studio",
          "<h3>1. Tentukan isi video</h3><p>Ketik pertanyaan atau topik. Tambahkan hingga enam baris fakta untuk membantu AI menulis. Contoh Bulan dan langit biru memakai naskah yang telah disunting jika tidak ada catatan tambahan.</p><h3>2. Pilih tampilan dan suara</h3><p>Tekan putar untuk melihat gerakan. Tekan SFX untuk mendengar contoh efek suara. Pratinjau menampilkan topik sementara. Video final memakai judul tiap adegan, narasi, musik, dan takarir. Pilih Dengar untuk mendengarkan contoh narator.</p><h3>3. Buat dan tinjau</h3><p>Aktifkan Tinjau naskah dulu untuk mengubah emosi, mendengar narasi, dan memadukan gaya per adegan. Produksi berjalan satu per satu dan dapat dipantau di Antrean. Hasil disimpan di Proyek saya. Tidak ada unggahan otomatis.</p>",
        );
        break;
      case "draft-help":
        dialog(
          "Tinjau naskah dulu",
          "<p>Buat enam adegan masing-masing lima detik. Atur judul, narasi, emosi, dan gaya per adegan. Tekan Dengar untuk mencoba suara sebelum render. Periksa fakta yang ditulis AI, terutama angka dan nama.</p>",
        );
        break;
      case "engine":
        dialog(
          "Status mesin",
          Object.entries({
            writer: "Penulis AI · Qwen3",
            voice: "Narator · Supertonic 3",
            video: "Renderer · Skia dan FFmpeg",
            cosy: "CosyVoice2 Indonesia",
            eleven_v4: "ElevenLabs v4",
            gemini: "Google AI Studio",
          })
            .map(
              ([k, t]) =>
                '<div class="row"><b>' +
                t +
                '</b><span class="' +
                (state.engine[k] || state.providers[k] ? "ready" : "alert") +
                '">' +
                (state.engine[k] || state.providers[k] ? "Siap" : "Belum siap") +
                "</span></div>",
            )
            .join("") +
            "<p>Supertonic dan CosyVoice2 berjalan lokal. ElevenLabs dan Google AI Studio memproses teks secara daring dan dapat memakai kuota.</p>",
        );
        break;
      case "activity":
        dialog(
          "Aktivitas produksi",
          state.jobs.slice(0, 6).map(jobRow).join("") || "<p>Belum ada produksi dari dashboard.</p>",
        );
        break;
      case "settings":
        dialog(
          "Pengaturan studio",
          '<a class="text-btn" href="#voices/google">Google AI Studio · Kelola API key →</a><br><a class="text-btn" href="#voices/eleven">ElevenLabs · Kelola API key →</a><p>Pilihan awal untuk video baru di perangkat ini.</p><form id="prefs"><label>Gaya visual<select id="prefStyle">' +
            styleOptions(defaults.style) +
            '</select></label><label>Suara narator<select id="prefVoice">' +
            voiceOptions(defaults.voice) +
            '</select></label><label class="draft"><input id="prefDraft" type="checkbox" ' +
            (defaults.draft ? "checked" : "") +
            '><span class="switch"></span>Tinjau naskah dulu</label><button class="primary">Simpan pengaturan</button></form>',
        );
        $("#prefs").onsubmit = (e) => {
          e.preventDefault();
          defaults = {
            style: $("#prefStyle").value,
            voice: $("#prefVoice").value,
            draft: $("#prefDraft").checked,
          };
          storeItem("preferences", defaults);
          pickStyle(defaults.style);
          labs.reset(defaults.voice, true);
          $("#draft").checked = defaults.draft;
          draftButton();
          modal.close();
          notify("Pengaturan tersimpan.");
        };
        break;
      case "retry":
      case "cancel": {
        btn.disabled = true;
        api("/api/jobs/" + arg + "/" + name, {})
          .then((j) => {
            state.jobs = [j, ...state.jobs.filter((x) => x.id !== j.id)];
            side();
            go("job/" + j.id);
            refresh();
          })
          .catch((e) => {
            btn.disabled = false;
            notify(e.message);
          });
        break;
      }
    }
  }
  document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-action]");
    if (btn) {
      e.preventDefault();
      act(btn.dataset.action, btn);
    } else if (e.target.closest("#modal a")) modal.close();
  });
  let first = true;
  async function refresh() {
    if (polling) return;
    polling = true;
    try {
      const next = await api("/api/state");
      const changed = JSON.stringify(next.jobs) !== JSON.stringify(state.jobs);
      const updated = JSON.stringify(next.projects) !== JSON.stringify(state.projects);
      state = next;
      labs.sync(first);
      side();
      if (first) {
        first = false;
        enter();
      } else if (changed && route === "queue") queue();
      else if ((changed || updated) && route === "job") job();
      else if (updated && route === "projects") cards();
    } catch {
      $("#engine").className = "warn";
      $("#engineText").textContent = "Menghubungkan ulang";
    } finally {
      polling = false;
    }
  }
  window.addEventListener("hashchange", enter);
  async function poll() {
    await refresh();
    setTimeout(poll, state.jobs.some(active) ? 1350 : 4500);
  }
  poll();
})();
