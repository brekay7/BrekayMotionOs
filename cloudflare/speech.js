// Runs only in the isolated Browser Run tab. No text is sent to any TTS API.
const BrekaySpeech = (() => {
  const rate = 44100;
  const channels = 144,
    chunk = 512 * 6;
  const urlFor = (bytes) => URL.createObjectURL(new Blob([bytes], { type: "text/javascript" }));

  async function asset(id) {
    const [url, expected] = speechAssets[id];
    const response = await fetch(url, {
      credentials: "omit",
      referrerPolicy: "no-referrer",
      signal: AbortSignal.timeout(55000),
    });
    if (!response.ok) throw Error("asset-" + id);
    const bytes = new Uint8Array(await response.arrayBuffer());
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
    if (Array.from(digest, (b) => b.toString(16).padStart(2, "0")).join("") !== expected)
      throw Error("integrity-" + id);
    return bytes;
  }
  function gaussian(length, text) {
    // Same sentence, same performance after an edit to another scene.
    let state = 173;
    for (const ch of text) state = (Math.imul(state, 31) + ch.codePointAt(0)) >>> 0;
    const rand = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) + 1) / 4294967297;
    return Float32Array.from(
      { length },
      () => Math.sqrt(-2 * Math.log(rand())) * Math.cos(2 * Math.PI * rand()),
    );
  }
  async function load(voice) {
    const ids = Array.isArray(voice) ? [...new Set(voice)] : [voice];
    const [script, wasm, map, dp, encoder, estimator, vocoder, aac, ...profiles] = await Promise.all(
      [
        "ort",
        "wasm",
        "unicode_indexer",
        "duration_predictor",
        "text_encoder",
        "vector_estimator",
        "vocoder",
        "aac",
        ...ids,
      ].map(asset),
    );
    const moduleUrl = urlFor(script);
    const ort = await import(moduleUrl);
    URL.revokeObjectURL(moduleUrl);
    ort.env.wasm.numThreads = 1;
    const wasmUrl = URL.createObjectURL(new Blob([wasm], { type: "application/wasm" }));
    ort.env.wasm.wasmPaths = { wasm: wasmUrl };
    ort.env.logLevel = "error";
    const sessions = [];
    for (const bytes of [dp, encoder, estimator, vocoder]) {
      sessions.push(
        await ort.InferenceSession.create(bytes, {
          executionProviders: ["wasm"],
          graphOptimizationLevel: "all",
        }),
      );
    }
    URL.revokeObjectURL(wasmUrl);
    const parse = (b) => JSON.parse(new TextDecoder().decode(b));
    const index = parse(map);
    const f32 = (data, dims = [1]) => new ort.Tensor("float32", data, dims);
    const tensor = (s) => f32(Float32Array.from(s.data.flat(2)), s.dims);
    // All voices share one set of ONNX sessions. Only the style tensors differ.
    const styles = new Map(
      profiles.map((profile, i) => {
        const style = parse(profile),
          style_dp = tensor(style.style_dp),
          style_ttl = tensor(style.style_ttl);
        const styleVector = f32(Float32Array.of(...style_ttl.data, ...style_dp.data), [1, 101, 128]);
        return [ids[i], { style_dp, style_ttl, styleVector }];
      }),
    );
    const intMask = (n) => new ort.Tensor("int64", new BigInt64Array(n).fill(1n), [1, n]);
    const mask = (n) => f32(new Float32Array(n).fill(1), [1, 1, n]);

    async function synth(text, speed, id = ids[0], budget = 4.64) {
      const steps = 6;
      const { style_dp, style_ttl, styleVector } = styles.get(id);
      const tokens = Array.from(
        "<id>" + text.normalize("NFKD") + "</id>",
        (c) => index[c.codePointAt(0)],
      ).filter((v) => v >= 0);
      const text_ids = new ort.Tensor("int64", BigInt64Array.from(tokens, BigInt), [1, tokens.length]);
      const text_mask = mask(tokens.length);
      const { duration } = await sessions[0].run({ text_ids, text_mask, style_dp });
      const natural = duration.data[0];
      if (!(natural > 0.18 && natural <= 6.45)) throw Error("length");
      // Short phrases get breathing room. Bound the adjustment so a brief
      // exclamation never stretches over the entire five-second scene.
      const target = Math.min(4.32, budget);
      const pace = Math.max(0.83, Math.min(1.12, natural / target)) * speed;
      if (natural > budget * 1.36) throw Error("length");
      const seconds = Math.min(budget, natural / Math.max(0.79, pace));
      const length = Math.ceil((seconds * rate) / chunk);
      const { text_emb } = await sessions[1].run({ text_ids, text_mask, style_ttl });
      const latent_mask = intMask(length);
      const attention_mask = intMask(tokens.length);
      const transposed = new Float32Array(text_emb.data.length);
      for (let i = 0; i < tokens.length; i++)
        for (let j = 0; j < 256; j++) transposed[i * 256 + j] = text_emb.data[j * tokens.length + i];
      const encoder_outputs = f32(transposed, [1, tokens.length, 256]);
      let latent = f32(gaussian(channels * length, text), [1, channels, length]);
      for (let n = 0; n < steps; n++) {
        const output = await sessions[2].run({
          noisy_latents: latent,
          encoder_outputs,
          style: styleVector,
          attention_mask,
          latent_mask,
          timestep: f32([n]),
          num_inference_steps: f32([steps]),
        });
        latent = output.denoised_latents;
      }
      const { wav_tts } = await sessions[3].run({ latent });
      return wav_tts.data;
    }
    return { synth, aac, close: () => Promise.all(sessions.map((s) => s.release())) };
  }

  const outputRate = 48000,
    slot = outputRate * 5;
  function perform(x, emotion, cast) {
    // Trim only outer silence. Keep the original pauses between phrases.
    let begin = 0,
      end = x.length;
    while (begin < end && Math.abs(x[begin]) < 0.003) begin++;
    while (end > begin && Math.abs(x[end - 1]) < 0.003) end--;
    if (end - begin < rate * 0.14) throw Error("silence");
    x = x.subarray(Math.max(0, begin - (cast ? 1100 : 1600)), Math.min(x.length, end + (cast ? 1700 : 3400)));
    const [, , contour, level] = BrekayDelivery.cues[emotion];
    const size = Math.min(Math.ceil((x.length * outputRate) / rate), Math.floor(outputRate * 4.6));
    const y = new Float32Array(size);
    // Warped playback follows a continuous contour, preserving both endpoints.
    let pos = 0,
      sum = 0,
      peak = 0;
    for (let i = 0; i < size; i++) {
      const t = (i / size) * (contour.length - 1),
        j = Math.floor(t);
      const pitch = contour[j] + (contour[j + 1] - contour[j]) * (t - j);
      y[i] = pos;
      pos += 2 ** (pitch / 12);
    }
    for (let i = 0; i < size; i++) {
      const t = (y[i] * (x.length - 1)) / pos,
        j = Math.floor(t);
      const value = (x[j] + (x[j + 1] - x[j]) * (t - j)) * Math.min(1, i / 240, (size - i) / 600);
      y[i] = value;
      peak = Math.max(peak, Math.abs(value));
      sum += value * value;
    }
    if (!Number.isFinite(sum) || sum / size < 1e-7) throw Error("silence");
    const gain = Math.min(6, 0.9 / peak, (level * 0.117) / Math.sqrt(sum / size));
    for (let j = 0; j < size; j++) y[j] *= gain;
    return y;
  }
  // One pass per scene. Report duration to the Worker, retain PCM only in this tab.
  let model;
  const lines = [];
  async function prepare(voice) {
    model = await load(voice);
  }
  async function dialogue(turns, flexible = false) {
    const voices = [];
    const weights = turns.map((t) => Math.max(9, t.text.length) ** 0.72);
    const total = weights.reduce((a, b) => a + b, 0);
    for (const [i, { text, emotion, voice, speaker }] of turns.entries()) {
      // Allow each synthesis its own leading and trailing silence, then trim
      // that silence before aligning the reply. Never truncate a spoken word.
      const budget = turns.length === 1 ? 4.64 : (flexible ? 0.88 : 0.69) + (4.12 * weights[i]) / total;
      // A quick answer picks up the previous speaker's momentum. Reassurance takes a breath.
      const pace =
        speaker && i
          ? ["calm", "sad"].includes(emotion)
            ? 0.98
            : turns[0].text.endsWith("?")
              ? 1.035
              : 1
          : 1;
      const x = await model.synth(
        BrekayDelivery.inflect(text, emotion),
        BrekayDelivery.cues[emotion][1] * pace,
        voice,
        budget,
      );
      voices.push(perform(x, emotion, speaker));
    }
    const lengths = voices.map((y) => Math.ceil(y.length / 48));
    const timing = flexible
      ? lengths.map((voiceMs) => ({ voiceMs }))
      : BrekayDelivery.times(lengths, turns[0].speaker ? turns : undefined);
    lines.push(voices);
    return timing;
  }
  function arrange(order) {
    if (new Set(order).size !== order.length || order.some((i) => !lines[i])) return false;
    const selected = order.map((i) => lines[i]);
    lines.splice(0, lines.length, ...selected);
    return true;
  }
  function mix(foley, plan) {
    const frameSamples = outputRate / BrekayDelivery.fps;
    const pcm = new Float32Array(BrekayDelivery.duration(plan) * frameSamples);
    let offset = 0;
    for (const [i, voices] of lines.entries()) {
      const { turns, frames = BrekayDelivery.maxFrames } = plan[i];
      const length = frames * frameSamples;
      const envelope = new Float32Array(frames);
      const voice = new Float32Array(length);
      voices.forEach((samples, j) => {
        const at = (turns?.[j].startMs ?? 240) * 48;
        if (at + samples.length > length) throw Error("length");
        voice.set(samples, at);
      });
      // Keep the original speed of the foley. Crossfade the two ends of the
      // source scene so the transition sweep stays centred on the actual cut.
      const start = (turns?.[0].startMs ?? 240) * 48;
      const end = turns ? (turns.at(-1).startMs + turns.at(-1).voiceMs) * 48 : start + voices[0].length;
      const fade = Math.min(length / 3, 6000);
      // Keep the sweep subtle when people keep talking in the same location.
      const sameLocation = (other) => turns && other?.turns && plan[i].shot === other.shot;
      const enter = sameLocation(plan[i - 1]) ? 0.24 : 1;
      const leave = sameLocation(plan[i + 1]) ? 0.24 : 1;
      for (let j = 0; j < length; j++) {
        const k = (i % 6) * slot + j + 1024;
        const w = Math.max(0, Math.min(1, (j - length / 2) / fade + 0.5));
        const fx = (foley[k] || 0) * (1 - w) * enter + (foley[k + slot - length] || 0) * w * leave;
        const duck = Math.max(0, Math.min(1, (j - start + 4800) / 4800, (end + 10080 - j) / 10080));
        const sample = voice[j] + fx * (turns?.length ? 0.36 - 0.22 * duck : 0.6 - 0.42 * duck);
        pcm[offset + j] = Math.max(-0.98, Math.min(0.98, sample));
        envelope[Math.floor(j / frameSamples)] += (voice[j] * voice[j]) / frameSamples;
      }
      plan[i].mouth = envelope.map((x) => Math.min(1, Math.sqrt(x) * 9));
      offset += length;
    }
    return pcm;
  }
  // Chromium on Linux lacks native AAC encoding. Use the pinned Mediabunny
  // encoder's worker protocol. AAC packets are interleaved by mp4-muxer.
  async function encode(pcm, mux, source) {
    const url = urlFor(source);
    const worker = new Worker(url);
    const pending = new Map();
    let id = 0;
    worker.onmessage = ({ data: r }) => {
      const request = pending.get(r.id);
      pending.delete(r.id);
      if (r.success) request.resolve(r.data);
      else request.reject(Error("aac"));
    };
    worker.onerror = () => {
      for (const request of pending.values()) request.reject(Error("aac"));
    };
    function send(type, data) {
      return new Promise((resolve, reject) => {
        pending.set(++id, { resolve, reject });
        worker.postMessage({ id, command: { type, data } }, data.audioData ? [data.audioData] : []);
      });
    }
    try {
      const { frameSize, ctx } = await send("init", {
        numberOfChannels: 1,
        sampleRate: outputRate,
        bitrate: 96000,
      });
      if (frameSize !== 1024) throw Error("aac");
      let cursor = 0;
      function write({ packets }) {
        for (const { encodedData, pts, duration } of packets) {
          if (pts < 0) continue;
          if (pts !== cursor || !duration) throw Error("aac");
          const count = Math.min(pcm.length - pts, duration);
          mux.addAudioChunkRaw(
            new Uint8Array(encodedData),
            "key",
            Math.round((pts * 1e6) / outputRate),
            Math.round((count * 1e6) / outputRate),
          );
          cursor += count;
        }
      }
      for (let start = 0; start < pcm.length; ) {
        const batch = [];
        for (let j = 0; j < 24 && start < pcm.length; j++, start += frameSize) {
          const frame = new Float32Array(frameSize);
          frame.set(pcm.subarray(start, start + frameSize));
          batch.push(send("encode", { ctx, timestamp: start, audioData: frame.buffer }));
        }
        (await Promise.all(batch)).forEach(write);
      }
      write(await send("flush", { ctx }));
      if (cursor !== pcm.length) throw Error("aac");
    } finally {
      worker.terminate();
      URL.revokeObjectURL(url);
    }
  }
  async function finish(sound, plan, mux) {
    if (!model || lines.length !== plan.length) throw Error("missing");
    const source = model.aac;
    await model.close();
    model = null;
    const audio = await new OfflineAudioContext(1, outputRate, outputRate).decodeAudioData(sound.buffer);
    await encode(mix(audio.getChannelData(0), plan), mux, source);
  }
  return { prepare, dialogue, arrange, finish };
})();
