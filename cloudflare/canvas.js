// Runs only on the isolated Browser Run page. Fixed 5 s scenes keep foley aligned.
async function makeClip({ scenes, style, topic, casting, lead, voice }, fontData, track) {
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
  const shots = BrekayWorld.plan(topic, scenes);
  const cast = { plan: BrekayCast.plan(shots, casting), lead: BrekayCast.actors[lead || 0] };
  cast.plan.forEach((p, i) => (p.emotion = scenes[i].emotion));
  const paint = (i, t) => BrekayWorld.draw(c, style, shots, i, t, "full", cast);
  const target = new Mp4Muxer.ArrayBufferTarget();
  const mux = new Mp4Muxer.Muxer({
    target,
    fastStart: "in-memory",
    video: { codec: "avc", width: W, height: H, frameRate: fps },
    audio: { codec: "aac", numberOfChannels: 1, sampleRate: 48000 },
  });
  // Pre-encoded AAC-LC, ADTS frames. Drop encoder priming and trim to scene length.
  const sound = decode(track);
  if (voice && voice !== "off") {
    await BrekaySpeech.finish(sound, cast.plan, mux);
  } else {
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
