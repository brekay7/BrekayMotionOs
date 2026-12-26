import { DurableObject } from "cloudflare:workers";
import { login, files } from "./ui.mjs";
import { cloudRequest, runCloud } from "./cloud.mjs";

const utf8 = new TextEncoder();
const COOKIE = "__Host-brekay";
const secure = {
  "cache-control": "private, no-store",
  "content-security-policy":
    "default-src 'self'; frame-ancestors 'none'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'",
  // Native form POSTs need a non-null Origin for the same-origin check.
  "referrer-policy": "same-origin",
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
};
const error = (status, message) => Response.json({ error: message }, { status, headers: secure });
const offline = () =>
  error(503, "Mesin render tidak terhubung. Jalankan penghubung Brekay di komputer produksi.");
const noContent = () => new Response(null, { status: 204, headers: secure });
function gate(message = "", status = 200, cloud = false) {
  const html = cloud ? login.replace('action="/_login"', 'action="/_login?next=cloud"') : login;
  return new Response(html.replace("<!--MESSAGE-->", message), {
    status,
    headers: { ...secure, "Content-Type": "text/html; charset=utf-8" },
  });
}
function same(a, b) {
  const x = utf8.encode(a),
    y = utf8.encode(b);
  return x.length === y.length && crypto.subtle.timingSafeEqual(x, y);
}
const hex = (buf) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
async function valid(value, digest) {
  if (!value || !digest || value.length > 256) return false;
  return same(hex(await crypto.subtle.digest("SHA-256", utf8.encode(value))), digest);
}
async function signature(key, expiry) {
  const k = await crypto.subtle.importKey("raw", utf8.encode(key), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
  ]);
  return hex(await crypto.subtle.sign("HMAC", k, utf8.encode("brekay-session:" + expiry)));
}
async function authorized(request, env) {
  const cookie = request.headers.get("cookie") || "";
  const match = cookie.match(/(?:^|;\s*)__Host-brekay=(\d{13})\.([a-f0-9]{64})(?:;|$)/);
  return Boolean(
    env.OWNER_DIGEST &&
      match &&
      Number(match[1]) > Date.now() &&
      same(match[2], await signature(env.OWNER_DIGEST, match[1])),
  );
}
function redirect(session = "", seconds = 0, location = "/") {
  return new Response(null, {
    status: 303,
    headers: {
      ...secure,
      Location: location,
      "Set-Cookie":
        COOKIE + "=" + session + "; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=" + seconds,
    },
  });
}
function staticFile(path, method) {
  const [type, b64, compressed] = files[path];
  const data = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
  const body = compressed ? new Response(data).body.pipeThrough(new DecompressionStream("gzip")) : data;
  return new Response(method === "HEAD" ? null : body, { headers: { ...secure, "content-type": type } });
}
const getRoute =
  /^\/(?:api\/state|avatar\.(?:svg|png)|assets\/[\w-]+\.(?:mp3|mp4)|audition\/[a-f0-9]{64}\.wav|media\/[a-z0-9-]+~v\d{3,5}\/[a-z0-9.-]+)$/;
const postRoute = /^\/api\/(?:jobs(?:\/[a-f0-9]{32}\/(?:cancel|retry))?|characters|google|eleven|preview)$/;
export default {
  async fetch(req, env) {
    const url = new URL(req.url),
      p = url.pathname,
      m = req.method;
    if (url.protocol !== "https:") return error(403, "HTTPS diperlukan.");
    if (p.startsWith("/_render/")) {
      if (
        m !== "POST" ||
        !(await valid(req.headers.get("authorization")?.match(/^Bearer (\S+)$/)?.[1], env.RENDER_DIGEST))
      )
        return error(403, "Akses ditolak.");
      return env.STUDIO.getByName("main").fetch(req);
    }
    if (p === "/_login" && m === "GET")
      return gate("", 200, url.searchParams.get("next") === "cloud");
    if (
      m === "POST" &&
      (req.headers.get("origin") !== url.origin || req.headers.get("sec-fetch-site") === "cross-site")
    ) {
      if (p === "/_login")
        return gate("Formulir perlu dimuat ulang. Silakan masuk kembali.", 403, url.searchParams.get("next") === "cloud");
      return error(403, "Asal permintaan tidak sesuai.");
    }
    if (p === "/_login" && m === "POST") {
      if (
        !req.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded") ||
        Number(req.headers.get("content-length") || 10000) > 1024
      )
        return error(400, "Formulir tidak valid.");
      const password = new URLSearchParams(await req.text()).get("password");
      const nextCloud = url.searchParams.get("next") === "cloud";
      if (!(await valid(password, env.OWNER_DIGEST))) return gate("Kata sandi tidak cocok.", 401, nextCloud);
      const expiry = String(Date.now() + 43200000);
      return redirect(
        expiry + "." + (await signature(env.OWNER_DIGEST, expiry)),
        43200,
        nextCloud ? "/cloud" : "/",
      );
    }
    if (p === "/_logout" && m === "POST") return redirect();
    if (!(await authorized(req, env)))
      return ["/", "/cloud"].includes(p) && m === "GET"
        ? gate("", 200, p === "/cloud")
        : error(401, "Silakan masuk kembali.");
    if ((m === "GET" || m === "HEAD") && Object.hasOwn(files, p)) return staticFile(p, m);
    const cloud = /^\/api\/cloud(?:\/[a-f0-9-]{36}(?:\.mp4|\/delete))?$/.test(p);
    if (m === "POST" && (postRoute.test(p) || cloud)) {
      if (
        req.headers.get("x-brekay") !== "studio" ||
        !req.headers.get("content-type")?.startsWith("application/json")
      )
        return error(403, "Permintaan ditolak.");
      if (Number(req.headers.get("content-length") || 99999) > 32768)
        return error(413, "Permintaan terlalu besar.");
    } else if (!["GET", "HEAD"].includes(m) || !(getRoute.test(p) || cloud))
      return error(404, "Tidak tersedia.");
    if (url.search.length > 8192) return error(400, "Parameter terlalu panjang.");
    const range = req.headers.get("range");
    if (range && !/^bytes=(?:\d+-\d*|-\d+)$/.test(range)) return error(416, "Rentang tidak valid.");
    if (cloud) {
      return env.STUDIO.getByName("cloud").fetch("https://studio.internal" + p, {
        method: m,
        headers: range ? { range } : {},
        body: m === "POST" ? await req.text() : undefined,
      });
    }
    const job = {
      id: crypto.randomUUID(),
      path: p + url.search,
      method: m,
      body: m === "POST" ? await req.text() : "",
      range: range || "",
    };
    try {
      return await env.STUDIO.getByName("main").fetch("https://studio.internal/job", {
        method: "POST",
        body: JSON.stringify(job),
      });
    } catch {
      return offline();
    }
  },
};

// The local relay ("main") stays in memory. Only "cloud" persists cloud renders.
export class Studio extends DurableObject {
  async alarm() {
    return runCloud(this.ctx, this.env);
  }
  waiting = new Map();
  poll = null;
  lastSeen = 0;
  dispatch() {
    if (!this.poll) return;
    const jobs = [];
    for (const slot of this.waiting.values()) {
      if (slot.job) {
        jobs.push(slot.job);
        slot.job = null;
        if (jobs.length >= 8) break;
      }
    }
    if (jobs.length) this.poll(Response.json({ jobs }, { headers: secure }));
  }
  async fetch(req) {
    const p = new URL(req.url).pathname;
    if (p.startsWith("/api/cloud")) return cloudRequest(this.ctx, req);
    if (p === "/_render/poll") {
      this.lastSeen = Date.now();
      if (this.poll) this.poll(noContent());
      return new Promise((resolve) => {
        const timer = setTimeout(() => this.poll?.(noContent()), 18000);
        this.poll = (response) => {
          clearTimeout(timer);
          this.poll = null;
          resolve(response);
        };
        this.dispatch();
      });
    }
    if (p === "/job") {
      if (this.waiting.size >= 24) return error(429, "Antrean penuh. Coba kembali.");
      if (!this.poll && Date.now() - this.lastSeen > 30000) return offline();
      const job = await req.json();
      return new Promise((resolve) => {
        const timer = setTimeout(
          () => {
            this.waiting.delete(job.id);
            resolve(offline());
          },
          job.path === "/api/preview" ? 610000 : 35000,
        );
        this.waiting.set(job.id, { job, resolve, timer, method: job.method });
        this.dispatch();
      });
    }
    if (!p.startsWith("/_render/reply/")) return error(404, "Tidak tersedia.");
    const id = p.slice("/_render/reply/".length),
      slot = this.waiting.get(id);
    if (!slot || slot.job) return error(410, "Selesai.");
    clearTimeout(slot.timer);
    try {
      const part = new Uint8Array(await req.arrayBuffer());
      if (!slot.writer) {
        const status = Number(req.headers.get("x-status"));
        const headers = new Headers(secure);
        const meta = JSON.parse(atob(req.headers.get("x-reply")));
        for (const k of [
          "content-type",
          "content-length",
          "accept-ranges",
          "content-range",
          "content-disposition",
        ])
          if (meta[k]) headers.set(k, meta[k]);
        const length = Number(meta["content-length"]);
        if (slot.method === "HEAD" || status === 204 || length === 0) {
          slot.resolve(new Response(null, { status, headers }));
          this.waiting.delete(id);
          return noContent();
        }
        const pipeline = Number.isSafeInteger(length)
          ? new FixedLengthStream(length)
          : new IdentityTransformStream();
        slot.writer = pipeline.writable.getWriter();
        slot.resolve(new Response(pipeline.readable, { status, headers }));
      }
      slot.timer = setTimeout(() => {
        this.waiting.delete(id);
        slot.writer.abort().catch(() => {});
      }, 90000);
      if (part.length) await slot.writer.write(part);
      if (req.headers.get("x-end") === "1") {
        clearTimeout(slot.timer);
        this.waiting.delete(id);
        await slot.writer.close();
      }
      return noContent();
    } catch {
      clearTimeout(slot.timer);
      this.waiting.delete(id);
      slot.resolve(offline());
      if (slot.writer) slot.writer.abort().catch(() => {});
      return error(410, "Pemutaran selesai.");
    }
  }
}
