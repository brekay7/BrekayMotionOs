const $ = (selector) => document.querySelector(selector);
const form = $("#create");
const statusText = {
  queued: "Masuk antrean",
  story: "Menulis naskah AI",
  render: "Merender adegan",
  export: "Menyimpan video",
  done: "Selesai",
};
const styles = { orbit: "Orbit", print: "Cetak", neon: "Neon" };
let timer,
  running = false;
function hint() {
  $("#hint").textContent =
    "Isi " + Number(form.elements.seconds.value) / 5 + " baris, maksimal 95 karakter per baris.";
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
  get(".meta").textContent = styles[job.style] + " · " + job.seconds + " detik";
  get(".state").textContent = job.error || statusText[job.status];
  if (job.status === "done") {
    const url = "/api/cloud/" + job.id + ".mp4";
    get("video").src = url + "#t=1";
    get("a").href = url;
    get("a").download = "Brekay-" + job.id.slice(0, 8) + ".mp4";
    get("video").hidden = get("a").hidden = false;
  }
  get(".again").onclick = () => {
    $("#topic").value = job.topic;
    form.elements.style.value = job.style;
    form.elements.seconds.value = String(job.seconds);
    hint();
    $("#script").value = job.scenes?.map((s) => s.text).join("\n") || "";
    $("#custom").open = Boolean(job.scenes);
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
      if (current && current.dataset.status === job.status) {
        current.querySelector(".remove").disabled = running;
        return;
      }
      const item = card(job);
      item.dataset.status = job.status;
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
  const data = { topic: $("#topic").value.trim(), style: values.style, seconds: Number(values.seconds) };
  if (!data.topic) return report("Isi topik video.");
  if ($("#script").value.trim()) {
    data.script = $("#script")
      .value.trim()
      .split("\n")
      .map((line) => line.trim());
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
