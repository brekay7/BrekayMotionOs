// Runs only on the isolated Browser Run page. Fixed 5 s scenes keep foley aligned.
async function makeClip({ scenes, style }, fontData, track) {
  const W = 720,
    H = 1280,
    fps = 24;
  const decode = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const font = new FontFace("Jakarta", decode(fontData), { weight: "200 800" });
  document.fonts.add(await font.load());
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext("2d", { alpha: false });
  const palettes = {
    orbit: ["#080f27", "#203472", "#81eeff", "#ff934c", "#fffcf4"],
    print: ["#fff2ce", "#ffd085", "#e84126", "#187f70", "#182837"],
    neon: ["#110825", "#46114e", "#ff7ac1", "#b7fa55", "#fff5ee"],
  };
  const [bg, mid, hot, pop, ink] = palettes[style];
  const tau = Math.PI * 2;
  function dot(x, y, r, color) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, tau);
    c.fill();
  }
  function line(x, y, x2, y2, width, color) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x2, y2);
    c.stroke();
  }
  function ring(x, y, rx, ry, rotation, color, width = 3, start = 0, end = tau) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.ellipse(x, y, rx, ry, rotation, start, end);
    c.stroke();
  }
  function illustration(icon, t) {
    c.save();
    const [u, v] = [Math.cos(t * 2), Math.sin(t * 2)];
    if (icon === "sun" || icon === "moon") {
      c.rotate(t * 0.18);
      for (let j = 0; j < 24; j++) {
        c.rotate(tau / 24);
        line(0, 148, 0, 174 + 14 * Math.sin(j * 1.57 + t * 3), 8, pop);
      }
      dot(0, 0, 118, hot);
      if (icon === "moon") dot(40 + 20 * v, -32, 106, bg);
    } else if (icon === "water" || icon === "sound") {
      dot(0, 0, 155, mid);
      for (let j = -3; j <= 3; j++) {
        c.strokeStyle = j % 2 ? hot : pop;
        c.lineWidth = 10;
        c.beginPath();
        for (let x = -184; x < 185; x += 3)
          c.lineTo(x, j * 39 + (22 + j) * Math.sin(x * 0.03 - 3 * t + j * 0.5));
        c.stroke();
      }
    } else if (icon === "rainbow" || icon === "cloud") {
      if (icon === "rainbow") {
        ["#ff6044", "#ffac35", "#ffde62", "#4ad18b", "#38aafb", "#a17bf9"].forEach((col, j) =>
          ring(0, 50, 172 - 16 * j, 172 - 16 * j, 0, col, 15, Math.PI, tau),
        );
      } else dot(76, -60, 93, pop);
      for (const side of [-1, 1]) {
        c.save();
        c.translate(side * (103 + u * 15), 60 - side * v * 12);
        for (const [x, y, r] of [
          [-54, 0, 44],
          [2, -24, 62],
          [54, 4, 40],
          [0, 0, 44],
        ])
          dot(x, y, r, hot);
        c.restore();
      }
    } else if (icon === "eye") {
      c.scale(1, 1 - 0.91 * Math.pow(Math.max(0, v), 22));
      c.fillStyle = ink;
      c.beginPath();
      c.moveTo(-202, 0);
      c.quadraticCurveTo(0, -234, 202, 0);
      c.quadraticCurveTo(0, 234, -202, 0);
      c.fill();
      dot(46 * u, 0, 83, hot);
      dot(46 * u, 0, 47, bg);
      dot(46 * u - 23, -22, 15, pop);
    } else if (icon === "planet") {
      dot(0, 0, 137, hot);
      dot(26, -22, 100, pop);
      ring(0, 0, 232, 64, -0.43 + v * 0.08, ink, 14);
      ring(0, 0, 246, 80, -0.43 + v * 0.08, ink, 2);
      dot(186 * u, 145 * v, 16, pop);
    } else {
      c.rotate(t * 0.18);
      for (let j = 0; j < 3; j++) {
        c.rotate(tau / 3);
        ring(0, 0, 202, 75, 0, hot, 6);
        dot(202 * u, 75 * v, 17, pop);
      }
      dot(0, 0, 39, ink);
    }
    c.restore();
  }
  const enter = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 4);
  const gradient = c.createRadialGradient(360, 410, 0, 360, 410, 626);
  gradient.addColorStop(0, mid);
  gradient.addColorStop(1, bg);
  const layout = scenes.map(({ text }) => {
    for (let size = 74; size >= 30; size -= 2) {
      c.font = "800 " + size + "px Jakarta";
      const lines = [""];
      for (const word of text.split(" ")) {
        const next = (lines.at(-1) + " " + word).trim();
        if (c.measureText(next).width > 593 && lines.at(-1)) lines.push(word);
        else lines[lines.length - 1] = next;
      }
      if (lines.length * size <= 284 || size === 30) return { lines, size };
    }
  });
  function paint(i, t) {
    const { lines, size } = layout[i];
    c.fillStyle = gradient;
    c.fillRect(0, 0, W, H);
    c.lineCap = "round";
    for (let j = 0; j < 48; j++) {
      const x = (j * 193 + t * (4 + (j % 9))) % W,
        y = 94 + ((j * 67) % 620) + Math.sin(t + j) * 12;
      dot(x, y, (j % 3) + 1, ink + "66");
    }
    c.fillStyle = ink;
    c.font = "800 22px Jakarta";
    c.textAlign = "left";
    c.fillText("BREKAY", 58, 94);
    c.textAlign = "right";
    c.fillText("0" + (i + 1) + "   /   0" + scenes.length, 662, 94);
    c.save();
    c.translate(W / 2, 410 + Math.sin(t * 2) * 10);
    const zoom = 0.56 + 0.44 * enter(t * 2) + t * 0.012;
    c.scale(zoom, zoom);
    ring(0, 0, 246, 246, 0, ink + "38", 2);
    ring(0, 0, 265, 265, t * 0.58, ink + "99", 4, 0, 1.35);
    dot(265 * Math.cos(t * 0.58), 265 * Math.sin(t * 0.58), 9, pop);
    illustration(scenes[i].icon, t);
    c.restore();
    c.font = "800 " + size + "px Jakarta";
    c.textAlign = "center";
    lines.forEach((s, j) => {
      const a = enter((t - 0.05 - j * 0.09) * 2.6);
      c.globalAlpha = a;
      c.fillStyle = j === lines.length - 1 ? hot : ink;
      c.fillText(s, 360, 928 + (j - (lines.length - 1) / 2) * size * 1.15 + (1 - a) * 62, 592);
    });
    c.globalAlpha = 1;
    line(60, 1136, 660, 1136, 6, ink + "33");
    line(60, 1136, 60 + (600 * (i + t / 5)) / scenes.length, 1136, 6, hot);
    if ((i && t < 0.32) || (i + 1 < scenes.length && t > 4.72)) {
      c.fillStyle = pop;
      c.fillRect(t < 1 ? W * enter(t / 0.32) : -W * enter((5 - t) / 0.28), 0, W, H);
    }
  }
  const target = new Mp4Muxer.ArrayBufferTarget();
  const mux = new Mp4Muxer.Muxer({
    target,
    fastStart: "in-memory",
    video: { codec: "avc", width: W, height: H, frameRate: fps },
    audio: { codec: "aac", numberOfChannels: 1, sampleRate: 48000 },
  });
  // Pre-encoded AAC-LC, ADTS frames. Drop encoder priming and trim to scene length.
  const sound = decode(track);
  const samples = scenes.length * 5 * 48000;
  for (let pos = 0, sample = -1024; pos + 7 <= sound.length && sample < samples; sample += 1024) {
    const len = ((sound[pos + 3] & 3) << 11) | (sound[pos + 4] << 3) | (sound[pos + 5] >> 5);
    if (len <= 7 || pos + len > sound.length) throw new Error("aac");
    if (sample >= 0)
      mux.addAudioChunkRaw(
        sound.subarray(pos + 7, pos + len),
        "key",
        Math.round((sample * 1e6) / 48000),
        Math.round((Math.min(1024, samples - sample) * 1e6) / 48000),
      );
    pos += len;
  }
  let failure;
  const encoder = new VideoEncoder({
    output: (chunk, meta) => mux.addVideoChunk(chunk, meta),
    error: (e) => {
      failure = e;
    },
  });
  encoder.configure({
    codec: "avc1.42001F",
    width: W,
    height: H,
    framerate: fps,
    bitrate: 1550000,
    latencyMode: "realtime",
    avc: { format: "avc" },
  });
  const ts = (n) => Math.round((n * 1e6) / fps);
  for (let n = 0; n < scenes.length * 5 * fps; n++) {
    paint(Math.floor(n / (5 * fps)), (n % (5 * fps)) / fps);
    const frame = new VideoFrame(canvas, { timestamp: ts(n), duration: ts(n + 1) - ts(n) });
    encoder.encode(frame, { keyFrame: n % (fps * 5) === 0 });
    frame.close();
    if (encoder.encodeQueueSize >= 8) await encoder.flush();
    if (failure) throw failure;
  }
  await encoder.flush();
  encoder.close();
  mux.finalize();
  const video = new Uint8Array(target.buffer);
  globalThis.take = (offset, length) => {
    let raw = "";
    for (let p = offset; p < offset + length; p += 8192)
      raw += String.fromCharCode(...video.subarray(p, Math.min(p + 8192, offset + length)));
    return btoa(raw);
  };
  return video.length;
}
