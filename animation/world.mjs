// A persistent Canvas renderer for the local 60 fps compositor.
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { createInterface } from "node:readline";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import "../motionos/web/actors.js";
import "../motionos/web/looks.js";
import "../motionos/web/world.js";

const canvas = createCanvas(720, 1280);
const ctx = canvas.getContext("2d");
const input = createInterface({ input: process.stdin });
let scenes;
const textures = new Map();
for await (const request of input) {
  const { topic, lines, style, index, frame, actor, token, texture } = JSON.parse(request);
  if (lines)
    scenes = BrekayWorld.plan(
      topic,
      lines.map((text) => ({ text })),
    );
  if (actor) {
    ctx.clearRect(0, 0, 720, 1280);
    if (texture) {
      textures.set(token, await loadImage(Buffer.from(texture, "base64")));
      if (textures.size > 48) textures.delete(textures.keys().next().value);
    }
    const cast = BrekayCast.plan(scenes, actor.show === "auto" ? "auto" : "solo");
    BrekayCast.render(ctx, cast, index, frame / 60, actor, true, textures.get(token));
  } else {
    if (BrekayLooks[style]?.[2] === "toon")
      await BrekayWorld.prepare(style, [scenes[index]], (path) =>
        loadImage(fileURLToPath(new URL("../motionos/web" + path, import.meta.url))),
      );
    BrekayWorld.draw(ctx, style, scenes, index, frame / 60, "bg");
  }
  if (!process.stdout.write(canvas.data())) await once(process.stdout, "drain");
}
