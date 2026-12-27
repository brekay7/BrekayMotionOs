window.brekayStudios = function ({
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
  state,
}) {
  const engines = {
    supertonic: "Supertonic 3",
    cosy: "CosyVoice2 ID",
    eleven_v4: "Eleven v4",
    gemini: "Google AI Studio",
  };
  const basic = (voice) => ({ engine: "supertonic", voice, rate: 100, pitch: 0 });
  const picture = (c, emotion = c.speech?.emotion) =>
    (c.dimension === "3d" ? "/avatar.png?c=" : "/avatar.svg?c=") +
    encodeURIComponent(JSON.stringify({ ...c, name: "Host", speech: basic("M4") })) +
    "&emotion=" +
    encodeURIComponent(!emotion || emotion === "auto" ? "neutral" : emotion);
  const characters = () => state().characters || [];
  const find = (id) => characters().find((c) => c.id === id);
  const options = (items, active) =>
    Object.entries(items)
      .map(([k, v]) => `<option value="${esc(k)}" ${k === active ? "selected" : ""}>${esc(v)}</option>`)
      .join("");
  const emotionOptions = (value) => options(state().emotions || { auto: "Otomatis" }, value || "auto");
  const label = (s) => state().emotions?.[s.emotion || "auto"] || "Otomatis";
  const castOptions = (id) =>
    options({ "": "Tanpa karakter", ...Object.fromEntries(characters().map((c) => [c.id, c.name])) }, id);
  const cloud = (s) => ["eleven_v4", "gemini"].includes(s.engine);
  const vendor = (s) => (s.engine === "gemini" ? "Google AI Studio" : "ElevenLabs");
  const warning = (s) =>
    cloud(s) ? `Narasi dikirim ke ${vendor(s)} dan dapat memakai kuota atau kredit.` : "";
  const name = (s) =>
    s.engine === "gemini"
      ? s.voice
      : cloud(s)
        ? remote.find((r) => r.id === s.voice)?.name || "Eleven v4"
        : voices[s.voice];
  const describe = (o) =>
    esc(
      [
        o.character?.name || voices[o.voice] || (o.speech?.engine === "gemini" ? o.voice : "Narator"),
        o.speech ? engines[o.speech.engine] : "",
      ]
        .filter(Boolean)
        .join(" · "),
    );
  let cast = null,
    spec = basic("M4"),
    remote = [],
    actor = null,
    editing = false,
    returning = false,
    voiceDraft = null,
    script = "",
    history = [],
    gender = "all",
    token = 0,
    catalogKey = "";
  const remember = () => storeItem("presenter", { id: cast?.id, speech: spec });
  function frame(i) {
    $("#host").hidden =
      !cast || (cast.framing==="full" && cast.movement!=="still") ||
      cast.position === "hidden" ||
      (cast.show === "ends" && i !== 0 && i !== 5) ||
      (cast.show === "intro" && i !== 0);
  }
  function show() {
    sample.pause();
    $("#cast").innerHTML = castOptions(cast?.id || "");
    const img = $("#host"),
      mini = $("#cast-icon");
    mini.hidden = !cast;
    if (cast) {
      img.src = mini.src = picture(cast, spec.emotion || "auto");
      img.style.width = cast.size + "%";
      img.style.left =
        ({ left: 5.1, right: 87.8 - cast.size, center: 47.22 - cast.size / 2 }[cast.position] || 0) + "%";
      img.className = cast.movement;
    }
    frame(Math.floor($("#clip").currentTime / 5));
    window.dispatchEvent(new Event("brekay-cast"));
    $("#voice").innerHTML =
      (cloud(spec) ? `<option value="cloud" selected>${engines[spec.engine]}</option>` : "") +
      voiceOptions(spec.voice);
    $("#voice-name").textContent = name(spec);
    $("#voice-meta").textContent =
      (cloud(spec) ? vendor(spec) : engines[spec.engine]) +
      " · " +
      (spec.emotion && spec.emotion !== "auto" ? label(spec) : "Emosi otomatis");
    $("#cloud-note").hidden = !cloud(spec);
    $("#cloud-note").textContent = warning(spec);
    $("#listen").title = cloud(spec) ? warning(spec) : "Dengarkan contoh";
  }
  $("#cast").onchange = (e) => {
    cast = find(e.target.value) || null;
    if (cast) spec = { ...cast.speech };
    show();
    remember();
  };
  function sync(first) {
    const key = JSON.stringify(characters());
    if (!first && catalogKey === key) return;
    catalogKey = key;
    if (first) {
      const saved = stored("presenter", null);
      cast = find(saved ? saved.id : "arga") || null;
      if (saved?.speech && engines[saved.speech.engine]) spec = saved.speech;
    } else if (cast) {
      const next = find(cast.id);
      if (next && JSON.stringify(next.speech) !== JSON.stringify(cast.speech)) spec = next.speech;
      cast = next || null;
    }
    show();
  }
  function reset(voice, initial) {
    cast = null;
    spec = basic(voice);
    show();
    if (initial || state().characters) remember();
  }
  function quickVoice(id) {
    if (!voices[id]) return;
    spec = cloud(spec) ? basic(id) : { ...spec, voice: id };
    show();
    remember();
  }
  function selection() {
    return { character: cast, speech: spec };
  }
  function revision(o) {
    let c = o.character || null,
      s = o.speech || basic(o.voice);
    const cc = $("#revisionCast"),
      vv = $("#revisionVoice");
    cc.innerHTML =
      (c ? `<option value="original">${esc(c.name)} · Versi ini</option>` : "") +
      castOptions(c ? "original" : "");
    function update() {
      vv.innerHTML =
        options(
          {
            keep: engines[s.engine] + " · " + name(s) + " · " + s.rate + "%",
            active: "Dari Studio · " + name(spec),
          },
          "keep",
        ) + voiceOptions("");
      $("#revisionNote").textContent = warning(s);
    }
    cc.onchange = () => {
      c = cc.value === "original" ? o.character : find(cc.value) || null;
      s = c?.speech || o.speech || basic(o.voice);
      update();
    };
    const current = () => (vv.value === "keep" ? s : vv.value === "active" ? spec : basic(vv.value));
    vv.onchange = () => ($("#revisionNote").textContent = warning(current()));
    update();
    return () => ({ character: c, speech: current() });
  }
  async function play(s, text, button, record = false, index = 0) {
    if (button.disabled) return;
    if (!sample.paused) {
      sample.pause();
      if (button.dataset.playing) return;
    }
    const id = ++token,
      old = button.innerHTML;
    button.disabled = true;
    button.textContent = "Memproses…";
    try {
      const { url, emotion } = await api("/api/preview", {
        speech: s,
        text,
        index,
        scene: button.classList.contains("try-line"),
      });
      if (id !== token || !button.isConnected) return;
      if (button.classList.contains("try-line")) {
        const face = button.closest(".direction-row").querySelector("img");
        if (!face.hidden) face.src = face.src.replace(/&emotion=[a-z]+$/, "&emotion=" + emotion);
      }
      sample.src = url;
      if (record) {
        history = [{ s: { ...s }, text, url }, ...history.filter((item) => item.url !== url)].slice(0, 3);
        recent();
      }
      await sample.play();
      if (button.id !== "listen") {
        button.dataset.playing = "1";
        button.innerHTML = icon("pause") + " Jeda";
        sample.addEventListener(
          "pause",
          () => {
            delete button.dataset.playing;
            button.innerHTML = old;
          },
          { once: true },
        );
      }
    } catch (e) {
      if (e.name !== "AbortError" && id === token) notify(e.message);
    } finally {
      button.disabled = false;
      if (!button.dataset.playing && button.id !== "listen") button.innerHTML = old;
      if (button.id === "listen" && sample.paused) button.innerHTML = old;
    }
  }
  function sceneControls(s, i, styleList) {
    return `<div class="direction-row"><img hidden alt="" class="expression"><label>Emosi<select aria-label="Emosi adegan ${i + 1}" class="direction">${emotionOptions(s.emotion)}</select></label><label>Gaya<select class="scene-style" aria-label="Gaya adegan ${i + 1}"><option value="">Ikuti video</option>${styleList}</select></label><button type="button" class="text-btn try-line">${icon("sound")}Dengar</button></div>`;
  }
  function bindScene(row, i, revision) {
    const field = row.querySelector("textarea"),
      choice = row.querySelector(".direction"),
      image = row.querySelector(".expression"),
      button = row.querySelector(".try-line");
    function update() {
      const { character: c, speech: s } = revision();
      image.hidden =
        !c ||
        c.position === "hidden" ||
        (c.show === "intro" && i !== 0) ||
        (c.show === "ends" && i !== 0 && i !== 5);
      if (!image.hidden)
        image.src = picture(
          { ...c, framing: "bust" },
          choice.value === "auto" ? s.emotion || "auto" : choice.value,
        );
    }
    update();
    choice.onchange = () => {
      sample.pause();
      update();
    };
    $("#revisionCast").addEventListener("change", update);
    $("#revisionVoice").addEventListener("change", update);
    button.onclick = () => {
      const s = { ...revision().speech };
      if (choice.value !== "auto") s.emotion = choice.value;
      if (cloud(s) && !button.dataset.playing && !confirm(warning(s) + " Lanjutkan?")) return;
      $("#film")?.pause();
      play(s, field.value.trim(), button, false, i);
    };
  }
  function audition(btn) {
    if (cloud(spec) && !confirm(warning(spec) + " Lanjutkan?")) return;
    return play(spec, state().sample, btn);
  }
  const fields = {
    hair: [
      "Gaya rambut",
      { wave: "Jambul", bob: "Bob", bun: "Cepol ganda", scarf: "Hijab", curls: "Keriting", crop: "Pendek" },
    ],
    glasses: ["Kacamata", { none: "Tanpa kacamata", round: "Bulat", square: "Kotak" }],
    mood: ["Ekspresi", { friendly: "Ramah", bright: "Ceria", calm: "Tenang" }],
    outfit: ["Busana", { jacket: "Jaket", hoodie: "Hoodie", tee: "Kaus", collar: "Kemeja" }],
    position: ["Posisi", { left: "Kiri", right: "Kanan", center: "Tengah", hidden: "Hanya suara" }],
    movement: ["Gerakan", { soft: "Lembut", lively: "Aktif", still: "Diam" }],
    show: ["Tampil di", { auto:"Otomatis · sesuai cerita", all: "Solo · semua adegan", ends: "Awal dan akhir", intro: "Pembuka" }],
  };
  const colors = {
    skin: ["Kulit", "#ffd4b4", "#f6b48e", "#e8a174", "#c67e53", "#985839", "#693c30"],
    hairColor: ["Rambut", "#251e2c", "#54332b", "#b34d31", "#e7b760", "#393568", "#205f61"],
    shirt: ["Busana", "#fc654e", "#ffb533", "#375bda", "#146760", "#7a56cc", "#202231"],
    accent: ["Aksen", "#ffba62", "#ff917f", "#72dec5", "#a895ff", "#f3b4cb", "#7cc8ff"],
  };
  const field = (k) =>
    `<label>${fields[k][0]}<select data-field="${k}">${options(fields[k][1], actor[k])}</select></label>`;
  const swatch = ([k, [label, ...palette]]) =>
    `<div class="swatches"><span>${k === "hairColor" && actor.hair === "scarf" ? "Hijab" : label}</span>${palette.map((v) => `<button type="button" data-color="${k}" data-hex="${v}" style="--dot:${v}" aria-label="${label} ${v}"></button>`).join("")}<input aria-label="Warna ${label}" type="color" data-field="${k}" value="${actor[k]}"></div>`;
  function draw() {
    $("#portrait").src = picture(actor);
    $("#portrait").className = actor.movement;
    $("#portrait").parentElement.style.setProperty("--tone", actor.accent);
    $("#actor-size").textContent = actor.size + "%";
    all("[data-color]").forEach((b) =>
      b.setAttribute("aria-pressed", actor[b.dataset.color] === b.dataset.hex),
    );
    $('.swatches:has([data-field="hairColor"]) span').textContent =
      actor.hair === "scarf" ? "Hijab" : "Rambut";
  }
  function editor() {
    const c = actor;
    $("#other").innerHTML =
      `<div class="row page-head"><h1>Studio Karakter</h1><button class="secondary" id="new-person">${icon("plus")}Karakter baru</button></div>
      <div class="people">${characters()
        .map(
          (r) =>
            `<button data-person="${r.id}" class="${c.id === r.id && !editing ? "picked" : ""}"><img src="${picture(r)}" alt=""><span>${esc(r.name)}<small>${engines[r.speech.engine]}</small></span></button>`,
        )
        .join("")}</div>
      <div class="lab-layout character-lab">
        <div class="canvas-card">
          <div class="portrait-stage"><div class="guides"></div><img id="portrait" alt="Pratinjau karakter"><button class="icon-btn" id="random" title="Acak tampilan" aria-label="Acak tampilan">${icon("shuffle")}</button></div>
          <div class="person-audio"><button id="hear-person" class="round-btn" aria-label="Dengar narator">${icon("play")}</button><span>${esc(name(c.speech))}<small>${engines[c.speech.engine]} · ${c.speech.rate}% ${cloud(c.speech) ? "· Kredit" : ""}</small></span><button id="edit-sound" class="text-btn">Pilih suara ${icon("right")}</button></div>
        </div>
        <form id="design" class="lab-panel">
          <div class="dimension" aria-label="Dimensi karakter" role="group">
            <button type="button" data-dim="2d" aria-pressed="${c.dimension !== "3d"}">2D · Ilustrasi</button>
            <button type="button" data-dim="3d" aria-pressed="${c.dimension === "3d"}">3D · Clay</button>
          </div>
          <div class="dimension" aria-label="Bingkai karakter" role="group">
            <button type="button" data-frame="full" aria-pressed="${c.framing === "full"}">Seluruh tubuh</button>
            <button type="button" data-frame="bust" aria-pressed="${c.framing !== "full"}">Potret</button>
          </div>
          <div class="row"><label for="person-name">Nama karakter</label><div class="row">${editing ? "" : `<button type="button" class="text-btn" id="duplicate">Duplikat</button><button type="button" class="text-btn" id="delete-person">Hapus</button>`}</div></div>
          <input id="person-name" maxlength="32" required value="${esc(c.name)}">
          <div class="lab-fields">${["hair", "glasses", "mood", "outfit"].map(field).join("")}</div>
          <div class="palettes">${Object.entries(colors).map(swatch).join("")}</div>
          <div class="lab-fields">${["position", "movement", "show"].map(field).join("")}
          <label>Ukuran <span id="actor-size"></span><input type="range" data-field="size" min="18" max="40" value="${c.size}"></label></div>
          <div class="save-row"><button class="secondary" value="save">Simpan</button><button class="primary" value="use">${icon("check")}Simpan & pakai</button></div>
        </form></div>`;
    draw();
    all("[data-person]").forEach(
      (b) =>
        (b.onclick = () => {
          actor = structuredClone(find(b.dataset.person));
          editing = false;
          editor();
        }),
    );
    const start = (copy = false) => {
      actor = {
        ...structuredClone(copy ? actor : state().template),
        id: "new",
        name: copy ? actor.name.slice(0, 24) + " Salinan" : "",
        speech: copy ? actor.speech : spec,
      };
      editing = true;
      editor();
      $("#person-name").focus();
    };
    $("#new-person").onclick = () => start();
    for (const [key, field] of [
      ["dim", "dimension"],
      ["frame", "framing"],
    ]) {
      const buttons = all(`[data-${key}]`);
      for (const b of buttons)
        b.onclick = () => {
          actor[field] = b.dataset[key];
          buttons.forEach((btn) => btn.setAttribute("aria-pressed", btn === b));
          draw();
        };
    }
    $("#person-name").oninput = (e) => (actor.name = e.target.value);
    all("[data-field]").forEach(
      (el) =>
        (el.oninput = () => {
          actor[el.dataset.field] = el.type === "range" ? +el.value : el.value;
          draw();
        }),
    );
    all("[data-color]").forEach(
      (b) =>
        (b.onclick = () => {
          const k = b.dataset.color;
          actor[k] = b.dataset.hex;
          $(`[data-field="${k}"]`).value = actor[k];
          draw();
        }),
    );
    $("#random").onclick = () => {
      const pick = (a) => a[Math.floor(Math.random() * a.length)];
      for (const k of ["hair", "glasses", "mood", "outfit"]) actor[k] = pick(Object.keys(fields[k][1]));
      for (const [k, arr] of Object.entries(colors)) actor[k] = pick(arr.slice(1));
      editor();
    };
    $("#edit-sound").onclick = () => {
      returning = true;
      voiceDraft = { ...actor.speech };
      go("voices");
    };
    $("#hear-person").onclick = (e) => {
      if (!cloud(actor.speech) || confirm(warning(actor.speech) + " Lanjutkan?"))
        play(actor.speech, state().sample, e.currentTarget);
    };
    if (!editing) {
      $("#duplicate").onclick = () => start(true);
      $("#delete-person").onclick = async () => {
        if (!confirm("Hapus " + actor.name + " dari koleksi? Versi video lama tetap tersimpan.")) return;
        try {
          const data = await api("/api/characters", { id: c.id, action: "delete" });
          state().characters = data.characters;
          sync(false);
          remember();
          actor = structuredClone(characters()[0] || state().template);
          editing = !characters().length;
          editor();
        } catch (e) {
          notify(e.message);
        }
      };
    }
    $("#design").onsubmit = async (e) => {
      e.preventDefault();
      const btn = e.submitter;
      btn.disabled = true;
      try {
        const result = await api("/api/characters", {
          character: actor,
          action: editing ? "create" : "save",
          id: actor.id,
        });
        state().characters = result.characters;
        sync(false);
        actor = structuredClone(find(result.id));
        editing = false;
        if (btn.value === "use" || cast?.id === result.id) {
          cast = find(result.id);
          spec = { ...cast.speech };
          remember();
          show();
        }
        if (btn.value === "use") go("studio");
        else editor();
        notify("Karakter tersimpan.");
      } catch (err) {
        notify(err.message);
      } finally {
        btn.disabled = false;
      }
    };
  }
  function recent() {
    if (!$("#recent-voices")) return;
    $("#recent-voices").innerHTML =
      history
        .map(
          (item, i) =>
            `<button data-recent="${i}" title="${esc(item.text)}">${icon("play")}<span>${esc(name(item.s))} · ${engines[item.s.engine]}<small>${label(item.s)} · ${item.s.rate}% · ${item.s.pitch} st · ${esc(item.text)}</small></span></button>`,
        )
        .join("") || "<p>Putar contoh untuk membandingkan tiga hasil terakhir.</p>";
    all("[data-recent]").forEach(
      (btn) =>
        (btn.onclick = () => {
          const item = history[+btn.dataset.recent];
          sample.pause();
          sample.src = item.url;
          sample.play().catch(() => notify("Gagal memutar rekaman."));
          voiceDraft = { ...item.s };
          script = item.text;
          gender = "all";
          voicePage();
        }),
    );
  }
  function voicesGrid() {
    const list =
      voiceDraft.engine === "gemini"
        ? Object.entries(state().googleVoices).map(([id, detail]) => ({ id, name: id, detail }))
        : cloud(voiceDraft)
          ? remote
          : Object.keys(voices)
              .filter((id) => gender === "all" || gender === id[0])
              .map((id) => ({ id, name: voices[id] }));
    $("#bank").innerHTML = list
      .map(
        ({ id, name, detail }, i) =>
          `<button class="v-card ${voiceDraft.voice === id ? "picked" : ""}" data-voice="${esc(id)}" aria-pressed="${voiceDraft.voice === id}"><span class="v-chip" style="--h:${[13, 256, 165, 40, 216, 316, 181, 65, 12, 280][i % 10]}">${icon("sound")}</span><span>${esc(name)}<small>${cloud(voiceDraft) ? esc(detail || id) : (id[0] === "F" ? "Wanita" : "Pria") + " · " + id}</small></span>${voiceDraft.voice === id ? icon("check") : ""}</button>`,
      )
      .join("");
    all("[data-voice]").forEach(
      (btn) =>
        (btn.onclick = () => {
          sample.pause();
          voiceDraft.voice = btn.dataset.voice;
          if ($("#cloud-id")) $("#cloud-id").value = voiceDraft.voice;
          voicesGrid();
          updateTitle();
        }),
    );
  }
  function updateTitle() {
    $("#selected-voice").textContent = name(voiceDraft);
    $("#rate-val").textContent = voiceDraft.rate + "%";
    $("#pitch-val").textContent = (voiceDraft.pitch > 0 ? "+" : "") + voiceDraft.pitch + " st";
    $("#use-voice").disabled =
      cloud(voiceDraft) && (!state().providers[voiceDraft.engine] || !voiceDraft.voice);
    $("#test-voice").disabled = $("#use-voice").disabled;
    if (voiceDraft.engine === "cosy" && !state().providers.cosy) $("#use-voice").disabled = true;
  }
  function voicePage() {
    const s = voiceDraft,
      isCloud = cloud(s),
      google = s.engine === "gemini",
      endpoint = google ? "/api/google" : "/api/eleven",
      linked = state().providers[s.engine];
    const usable = s.engine !== "cosy" || state().providers.cosy;
    const providers = Object.entries(engines)
      .map(
        ([k, v]) =>
          `<button data-provider="${k}" class="${s.engine === k ? "picked" : ""}">${v}<small>${cloud({ engine: k }) ? (state().providers[k] ? "Terhubung · Kuota" : "Hubungkan akun") : k === "cosy" ? "Lokal · Indonesia" : "Lokal · Cepat"}</small></button>`,
      )
      .join("");
    $("#other").innerHTML =
      `<div class="row page-head"><h1>Voice Studio</h1><button class="text-btn" id="back-to">${icon("back")}${returning ? "Ke karakter" : "Ke studio"}</button></div>
      <div class="provider-tabs">${providers}</div>
      <div class="lab-layout voice-lab">
      <div>
        ${
          isCloud
            ? `<div class="cloud">
        <div class="row"><h2>${google ? "Gemini 3.8 Flash TTS" : "ElevenLabs"}</h2><span class="${linked ? "ready" : "muted"}">${linked ? "Terhubung" : "Belum terhubung"}</span></div>
        ${linked ? "" : `<div class="row"><label for="cloud-key">API key</label><a href="${google ? "https://aistudio.google.com/apikey" : "https://elevenlabs.io/app/developers/api-keys"}" target="_blank" rel="noreferrer" class="text-btn">Buat API key ↗</a></div>`}
        <form id="connect" autocomplete="off">
          ${linked ? "" : `<input type="password" minlength="8" maxlength="256" autocomplete="off" autocapitalize="off" spellcheck="false" required placeholder="Tempel API key ${vendor(s)}" id="cloud-key">`}
          <button class="${linked ? "secondary" : "primary"}">${linked ? (google ? "Cek akses" : "Muat suara") : "Hubungkan"}</button>
          ${linked ? '<button type="button" id="disconnect" class="text-btn">Putuskan</button>' : ""}
        </form>
        <p id="connection-msg" role="status">${linked ? (google ? "30 suara tersedia. Pilih suara dan emosi untuk narasi Indonesia." : (remote.length ? remote.length + " suara dimuat. " : "") + "Pilih suara atau masukkan Voice ID.") : "Kunci hanya disimpan di memori sampai koneksi diputus atau server berhenti."}</p>
        ${google ? "" : `<input aria-label="Voice ID" placeholder="Voice ID" id="cloud-id" ${linked ? "" : "hidden"} value="${esc(s.voice)}">`}
        <p class="cloud-warning">${warning(s)} ${google ? "Perubahan emosi dapat memicu sintesis baru." : ""}</p></div>`
            : `<div class="row bank-head"><h2>Pilih suara</h2><select aria-label="Filter suara" id="gender">${options({ all: "Semua suara", F: "Wanita", M: "Pria" }, gender)}</select></div>`
        }
        ${usable ? "" : '<p class="cloud-warning">Contoh bawaan tersedia. Pasang model CosyVoice2 untuk kalimat baru dan render.</p>'}
        <div id="bank"></div>
      </div>
      <section class="lab-panel test-panel">
        <div class="row"><h2 id="selected-voice"></h2><button class="text-btn" id="reset-sound">${icon("undo")}Atur ulang</button></div>
        <label>Kalimat uji<textarea rows="3" maxlength="120" id="test-text">${esc(script)}</textarea></label>
        <label>Emosi dan ekspresi<select id="emotion">${emotionOptions(s.emotion)}</select></label>
        <small class="emotion-help">Otomatis menyesuaikan suara dan ekspresi dengan tiap adegan. Ubah per kalimat saat meninjau naskah.</small>
        <label>Tempo <span id="rate-val"></span><input type="range" id="rate" min="80" max="125" value="${s.rate}"></label>
        <label>Nada <span id="pitch-val"></span><input type="range" id="pitch" min="-4" max="4" value="${s.pitch}"></label>
        <button class="secondary" id="test-voice">${icon("play")}${isCloud ? "Coba dengan kuota" : "Dengarkan contoh"}</button>
        <button class="primary" id="use-voice">${icon("check")}${returning ? "Pakai di karakter" : "Pakai di video"}</button>
        <div class="compare"><b>Bandingkan</b><div id="recent-voices"></div></div>
      </section></div>`;
    voicesGrid();
    updateTitle();
    recent();
    $("#back-to").onclick = () => go(returning ? "characters" : "studio");
    all("[data-provider]").forEach(
      (btn) =>
        (btn.onclick = () => {
          const engine = btn.dataset.provider;
          if (engine === s.engine) return;
          sample.pause();
          gender = "all";
          voiceDraft = {
            ...s,
            engine,
            voice:
              engine === "gemini"
                ? spec.engine === "gemini"
                  ? spec.voice
                  : "Kore"
                : engine === "eleven_v4"
                  ? remote[0]?.id || (spec.engine === "eleven_v4" ? spec.voice : "")
                  : isCloud
                    ? "M4"
                    : s.voice,
          };
          voicePage();
        }),
    );
    if (!isCloud)
      $("#gender").onchange = (e) => {
        gender = e.target.value;
        voicesGrid();
      };
    if (isCloud) {
      if (!google)
        $("#cloud-id").oninput = (e) => {
          s.voice = e.target.value.trim();
          updateTitle();
          voicesGrid();
        };
      $("#connect").onsubmit = async (e) => {
        e.preventDefault();
        const msg = $("#connection-msg");
        msg.textContent = google ? "Memeriksa akses Gemini TTS…" : "Memeriksa akses daftar suara…";
        e.submitter.disabled = true;
        try {
          const body = linked ? {} : { key: $("#cloud-key").value.trim() };
          if (!linked && !body.key) throw Error("Isi API key.");
          if ($("#cloud-key")) $("#cloud-key").value = "";
          const data = await api(endpoint, body);
          if (!google) remote = data.voices;
          state().providers[s.engine] = true;
          if (!s.voice) s.voice = remote[0]?.id || "";
          if (msg.isConnected) voicePage();
        } catch (err) {
          msg.textContent = err.message;
          msg.className = "cloud-warning";
        } finally {
          e.submitter.disabled = false;
        }
      };
      if (linked)
        $("#disconnect").onclick = async () => {
          try {
            await api(endpoint, { key: "" });
            state().providers[s.engine] = false;
            if (!google) {
              remote = [];
              s.voice = "";
            }
            voicePage();
          } catch (e) {
            notify(e.message);
          }
        };
    }
    $("#emotion").onchange = (e) => {
      s.emotion = e.target.value;
      sample.pause();
    };
    $("#test-text").oninput = (e) => (script = e.target.value);
    for (const k of ["rate", "pitch"])
      $("#" + k).oninput = (e) => {
        s[k] = +e.target.value;
        updateTitle();
      };
    $("#reset-sound").onclick = () => {
      s.rate = 100;
      s.pitch = 0;
      s.emotion = "auto";
      script = state().sample;
      voicePage();
    };
    $("#test-voice").onclick = (e) => play({ ...s }, script.trim(), e.currentTarget, true);
    $("#use-voice").onclick = () => {
      if (s.engine === "eleven_v4" && !/^[A-Za-z0-9_-]{8,64}$/.test(s.voice))
        return notify("Periksa Voice ID.");
      if (returning) {
        actor.speech = { ...s };
        go("characters");
      } else {
        spec = { ...s };
        show();
        remember();
        go("studio");
      }
    };
  }
  function open(route, arg) {
    if (!state().template) return;
    if (route === "characters") {
      if (!returning || !actor) {
        actor = structuredClone(find(cast?.id) || characters()[0] || state().template);
        editing = !characters().length;
      }
      returning = false;
      editor();
    } else {
      if (!returning) voiceDraft = { ...spec };
      if (arg === "google" && voiceDraft.engine !== "gemini")
        voiceDraft = { ...basic("Kore"), engine: "gemini" };
      if (arg === "eleven" && voiceDraft.engine !== "eleven_v4")
        voiceDraft = { ...basic(remote[0]?.id || ""), engine: "eleven_v4" };
      gender = "all";
      script = script || state().sample;
      voicePage();
    }
  }
  function leave(route) {
    ++token;
    sample.pause();
    if (!["voices", "characters"].includes(route)) returning = false;
  }
  return {
    open,
    leave,
    selection,
    actor:()=>cast,
    frame,
    sceneControls,
    bindScene,
    describe,
    quickVoice,
    sync,
    reset,
    audition,
    revision,
  };
};
