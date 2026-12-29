// Perspective camera and original Brekay street sets. This renderer uses the
// same Canvas as the character pass and needs no GPU, models or remote tiles.
globalThis.BrekayCamera = (() => {
  const { sin, cos, max, min, PI, abs } = Math;
  const tau = 2 * PI;
  const noise = (n) => {
    const k = sin(n * 301.11) * 34852;
    return k - Math.floor(k);
  };
  const clamp = (v, a = 0, b = 1) => min(b, max(a, v));
  const smooth = (v) => clamp(v) ** 2 * (3 - 2 * clamp(v));
  // Absolute targets keep repeated actions from accumulating rotations.
  // Positive yaw reveals the left side of the set.
  function target(beat, count) {
    const { move, who, line } = beat;
    if (!count || !line) return;
    const cueText = line.text.toLowerCase();
    const side = /\bkiri\b/.test(cueText) ? 1 : /\bkanan\b/.test(cueText) ? -1 : 0;
    if (move === "walk") return (side || -1) * 9;
    if (move === "run") return (side || -1) * 14;
    if (move === "point" && side) return side * 8;
    if (move === "give") return who === 0 || count > 2 ? -5 : 5;
    if (move === "kick") return (side || (who === 0 || count > 2 ? -1 : 1)) * 11;
  }

  // Resolve once, before drawing. A seek, a cover and a sequential render
  // must all hold the last framing through dialogue without a return sweep.
  function plan(tracks) {
    let yaw = 0;
    for (const { beats, scene, people } of tracks) {
      for (const beat of beats) {
        const length = (scene.frames || 120) / 24;
        const seconds = length * (beat.until - beat.from);
        const cue = ((beat.line?.startMs || 0) / 1000 - length * beat.from) / seconds;
        const start = max(beat.move === "kick" ? 0.45 : 0.08, cue);
        const end = 0.92;
        const goal = target(beat, people.length);
        // Smoothstep peaks at 1.5x the mean speed. Leave very short cuts still.
        const span = seconds * (end - start);
        const limit = min(14, span * 7);
        const delta = goal == null || span < 0.8 ? 0 : clamp(goal - yaw, -limit, limit);
        beat.camera = { yaw, delta, start, end };
        yaw += delta;
      }
    }
  }

  function lens(state) {
    const { camera } = state.beat;
    const elapsed = state.t;
    const { yaw = 0, delta = 0, start, end } = camera || {};
    const turn = delta ? delta * smooth((state.p - start) / (end - start)) : 0;
    const angle = ((yaw + turn) * PI) / 180;
    const C = cos(angle),
      S = sin(angle);
    const pitch = 0.22;
    const up = sin(pitch),
      level = cos(pitch);
    const p = state.poses;
    const focus = state.beat.who;
    const interest = (p[focus]?.x ?? 360) - 360;
    const weight = smooth(state.p * 3) * smooth((1 - state.p) * 3);
    const close =
      state.beat.line && ["take", "give", "drink", "put", "eat", "read"].includes(state.beat.move)
        ? weight
        : 0;
    const follow = state.traveling && state.beat.line;
    const aimX = interest * (follow ? 0.24 * weight : 0.11 * close);
    const aimZ = follow ? (state.depth - 1) * 280 : 0;
    const distance = 1470 + 155 * S * S - 76 * close;
    const focal = 1450;
    // Project (right, height, toward viewer) relative to the camera target.
    function project(x, y, z) {
      x -= aimX;
      y -= 226;
      z -= aimZ;
      const toward = x * S + z * C;
      const depth = distance - toward * level - y * up;
      const scale = focal / max(15, depth);
      return [360 + (x * C - z * S) * scale, 640 - (y * level - toward * up) * scale, scale, depth];
    }
    return { angle, C, S, project, elapsed, aimX, aimZ, pitch };
  }

  function background(c, cam, name) {
    const { project, angle, elapsed } = cam;
    const dusk = ["senja", "sore"].includes(name);
    const night = ["neon", "malam"].includes(name);
    const wet = ["gerimis", "hujan"].includes(name);
    const city = ["neon", "sore", "kota", "hujan", "warung"].includes(name);
    const room = name === "rumah";
    const sky = night
      ? ["#121b4d", "#575091"]
      : dusk
        ? ["#9987d2", "#ffd79c"]
        : wet
          ? ["#6392aa", "#c1d1e5"]
          : ["#58b9ec", "#ffecc7"];
    const skyFill = c.createLinearGradient(0, 0, 0, 600);
    skyFill.addColorStop(0, sky[0]);
    skyFill.addColorStop(1, sky[1]);
    c.fillStyle = skyFill;
    c.fillRect(0, 0, 720, 1280);
    c.save();
    c.lineJoin = "round";
    c.lineCap = "round";
    const oval = (x, y, w, h, col) => {
      c.fillStyle = col;
      c.beginPath();
      c.ellipse(x, y, w, h, 0, 0, tau);
      c.fill();
    };
    const path = (points, fill, stroke, width = 1) => {
      if (
        points.every((p) => p[0] < -8) ||
        points.every((p) => p[0] > 728) ||
        points.every((p) => p[1] < -8) ||
        points.every((p) => p[1] > 1288)
      )
        return;
      c.beginPath();
      c.moveTo(points[0][0], points[0][1]);
      for (let i = 1; i < points.length; i++) c.lineTo(points[i][0], points[i][1]);
      if (fill) {
        c.closePath();
        c.fillStyle = fill;
        c.fill();
      }
      if (stroke) {
        c.strokeStyle = stroke;
        c.lineWidth = width;
        c.stroke();
      }
    };
    // Clip ground polygons at the near plane, not at the screen edges.
    function plane(points, fill, stroke = null, width = 1) {
      const a = points.map((p) => project(...p));
      const clipped = [];
      for (let j = 0; j < a.length; j++) {
        const u = a[j],
          v = a[(j + 1) % a.length];
        if (u[3] >= 18) clipped.push(u);
        if (u[3] >= 18 !== v[3] >= 18) {
          const k = (18 - u[3]) / (v[3] - u[3]);
          const start = points[j],
            end = points[(j + 1) % a.length];
          clipped.push(project(...start.map((n, i) => n + (end[i] - n) * k)));
        }
      }
      if (clipped.length > 2) path(clipped, fill, stroke, width);
    }
    const field = (x, z, w, d, col, stroke = null, y = 0) =>
      plane(
        [
          [x, y, z],
          [x + w, y, z],
          [x + w, y, z + d],
          [x, y, z + d],
        ],
        col,
        stroke,
      );
    const horizon = project(-cam.S * 90000, 0, -cam.C * 90000)[1];
    if (!room) {
      for (let i = 0; i < 28; i++) {
        const a = (i * tau) / 28,
          p = project(13000 * sin(a), 1600 + noise(i) * 1810, -13000 * cos(a));
        if (p[3] < 100 || p[0] < -300 || p[0] > 1020) continue;
        if (night) oval(p[0], p[1], 2, 2, "#ffecb0");
        else {
          const x = p[0] + sin(elapsed * 0.22 + i) * 28;
          for (let j = -2; j <= 2; j++)
            oval(x + j * 42, p[1] - 32 * cos(j), 66, 25 + noise(i + j) * 19, "#fff9eec7");
        }
      }
      for (let j = 0; j < 2; j++) {
        const points = [[-10, 1280]];
        for (let x = -10; x <= 750; x += 20) {
          const w = angle + Math.atan2(x - 360, 1450);
          points.push([x, horizon + 100 + j * 68 - abs(140 * sin(w * 5 + j)) - 35 * cos(w * 22)]);
        }
        path([...points, [750, 1280]], j ? "#6e9a90" : "#91bbbb");
      }
    }
    const floor = room ? "#ebba83" : city ? "#908992" : "#ceb394";
    field(-18000, -18000, 36000, 36000, floor);
    if (room) {
      for (let k = -9; k < 9; k++)
        for (let j = -9; j < 9; j++) {
          const s = project(165 * k, 0, 165 * j);
          if (s[3] < 180 || s[0] < -230 || s[0] > 980 || s[1] > 1500) continue;
          field(k * 165, j * 165, 165, 165, (j + k) & 1 ? "#ffe0aa" : "#d78b62", "#a15b4744");
          const x = k * 165 + 82,
            z = j * 165 + 82;
          plane(
            [
              [x - 27, 0, z],
              [x, 0, z - 27],
              [x + 27, 0, z],
              [x, 0, z + 27],
            ],
            "#fff6d952",
          );
        }
    } else {
      for (const sign of [-1, 1]) {
        const x = sign > 0 ? 796 : -2860;
        field(x, -4800, 2064, 9600, city ? "#e5b997" : "#88a858");
        field(sign > 0 ? 769 : -825, -4800, 56, 9600, "#e9d5b4");
        if (city) field(sign > 0 ? 680 : -700, -4500, 20, 9000, "#fff2bb");
        for (let k = -20; k < 20; k++) {
          field(sign > 0 ? 771 : -823, k * 235, 52, 113, city ? "#626073" : "#b49870");
          if (city) field(x, k * 235, 2064, 4, "#b1775977");
        }
      }
      for (let j = -14; j < 14; j++) {
        field(-768, j * 235, 1536, 3, "#4b375228");
        if (!city) field(j % 2 ? 271 : -320, j * 235, 4, 235, "#79534535");
      }
      for (let i = 0; i < 240; i++) {
        const x = noise(i) * 2320 - 1160,
          z = noise(i + 303) * 3600 - 1800;
        const p = project(x, 0, z);
        if (p[3] < 150 || p[0] < -50 || p[0] > 770 || p[1] > 1285) continue;
        if (wet && i % 5 === 0) oval(p[0], p[1], 130 * p[2], 20 * p[2], "#9ad9f044");
        oval(p[0], p[1], (3 + noise(i + 35) * 8) * p[2], p[2] * 1.7, i % 2 ? "#3b242522" : "#fff1c533");
      }
    }

    const scene = [];
    const add = (a, r, w, fn) => {
      if (cos(a + angle) < 0.08) return;
      const [x, , s, d] = project(sin(a) * r, 0, -cos(a) * r);
      if (d < 300 || x < -w * s || x > 720 + w * s) return;
      scene.push({ d, fn });
    };
    // Every facade has a local horizontal axis and its own layer of relief.
    const facade = (a, r) => {
      const sn = sin(a),
        cs = cos(a);
      const P = (x, y, d = 0) => project((r - d) * sn + x * cs, y, -(r - d) * cs + x * sn);
      const quad = (x, y, w, h, col, d = 0, line = null) =>
        path([P(x, y, d), P(x + w, y, d), P(x + w, y + h, d), P(x, y + h, d)], col, line, 1.7);
      const wire = (col, w, ...points) =>
        path(
          points.map((p) => P(...p)),
          null,
          col,
          w,
        );
      return { P, quad, wire };
    };
    const roofs = ["#ad4532", "#ce6847", "#577a76", "#873f46", "#ca583c"];
    const walls = ["#ffd7a1", "#f3e5c2", "#f0ac76", "#77bbad", "#f6c95e", "#9bc9d0"];
    const windowFill = night ? "#ffcf76" : "#47727c";
    const tree = (a, r, h, k) =>
      add(a, r, 430, () => {
        const { P, wire } = facade(a, r);
        const [x, y, s] = P(0, 0);
        oval(x, y, 240 * s, 36 * s, "#21272d35");
        wire("#684033", max(2, 53 * s), [0, 0], [-15, h * 0.46], [0, h * 0.8]);
        wire("#ac7148", max(1, 13 * s), [-14, 0], [-29, h * 0.47], [-13, h * 0.8]);
        for (const j of [-1, 1]) wire("#694336", 23 * s, [0, h * 0.45], [j * 135, h * 0.73]);
        for (let j = 0; j < 18; j++) {
          const x0 = (noise(k * 31 + j) - 0.5) * 355,
            h0 = h + noise(137 + k + j) * 202 - abs(x0) * 0.47;
          const [u, v] = P(x0 + sin(elapsed * 1.6 + k + j) * 6, h0);
          const R = s * (76 + noise(216 + j) * 70);
          oval(u, v, R, R * 0.92, j < 5 ? "#226850" : j < 13 ? "#3e9259" : "#78b944");
          oval(u - R * 0.22, v - R * 0.52, R * 0.71, R * 0.4, j < 12 ? "#6db653" : "#a6d44d");
        }
      });
    if (room) {
      for (let i = 0; i < 4; i++) {
        const a = (i * PI) / 2;
        add(a, 1320, 3000, () => {
          const { quad, P, wire } = facade(a, 1320);
          quad(-1450, 0, 2900, 1750, i % 2 ? "#fad28f" : "#ffdfa8");
          for (let j = -24; j <= 24; j++) quad(j * 56, 0, 3, 1760, "#b7673b20");
          quad(-1400, 0, 2800, 82, "#9d4e35");
          quad(-1400, 82, 2800, 15, "#d8834e");
          quad(-1400, 985, 2800, 42, "#a55847");
          if (i % 2 === 0) {
            quad(-575, 244, 1150, 651, "#934634");
            quad(-553, 267, 1106, 600, "#a5ddf6");
            for (let j = -5; j <= 5; j++) {
              const p = P(j * 90, 386 + sin(j) * 48);
              oval(p[0], p[1], 94, 72, "#77ae55");
            }
            for (let j = -2; j <= 2; j++) quad(j * 268 - 7, 265, 19, 612, "#ab6142");
            quad(-556, 537, 1112, 23, "#8c493a");
            for (const sign of [-1, 1])
              for (let j = 0; j < 8; j++)
                quad(sign * 534 + j * 26 - 92, 124, 28, 816, j % 2 ? "#e9784a" : "#e85c40", 22);
            quad(-690, 925, 1380, 30, "#6c382e", 42);
          } else {
            for (let j = -1; j <= 1; j++) {
              const x = j * 394;
              quad(x - 158, 468, 316, 328, "#89513e");
              quad(x - 138, 486, 276, 290, "#fff4ce");
              quad(x - 110, 514, 220, 230, ["#6ba592", "#fcbd65", "#e68669"][j + 1]);
              const p = P(x, 631);
              oval(p[0], p[1], 40, 40, "#ffeb98");
            }
            quad(-568, 72, 1136, 280, "#216f83", 140);
            quad(-526, 111, 1052, 95, "#52b7b9", 218);
            for (const j of [-1, 1]) quad(466 * j - 91, 118, 182, 185, "#f7b852", 228);
            wire("#276977", 5, [-525, 209, 222], [523, 209, 222]);
          }
        });
      }
    } else {
      for (let i = 0; i < 14; i++) {
        const a = (tau * i) / 14,
          r = 1950,
          w = 926;
        const h = city ? 1000 + floorRandom(i) * 298 : 575;
        if (city)
          add(a, 3750, 1600, () => {
            const { quad } = facade(a, 3750);
            quad(-960, 0, 1920, 1980 + noise(i) * 1100, "#91a6b4");
            for (let j = -4; j < 5; j++) quad(j * 194, 0, 75, 1900, "#698ba2");
          });
        add(a, r, w, () => {
          const { P, quad, wire } = facade(a, r);
          const roof = roofs[i % 5];
          quad(-w / 2, 0, w, h, walls[i % 6]);
          quad(-w / 2, 0, 30, h, "#b37859");
          quad(-w / 2, 0, w, 98, "#bd8460");
          quad(-w / 2, 0, w, 28, "#875744");
          quad(-w / 2, h - 80, w, 80, "#79504044");
          if (!city) {
            path([P(-532, h, 57), P(0, h + 325), P(532, h, 57)], roof, "#954234", 3);
            for (let j = 1; j <= 9; j++)
              wire("#692b344b", 3, [-521 + j * 52, h + j * 32, 60], [521 - j * 52, h + j * 32, 60]);
          } else {
            quad(-484, h, 968, 58, roof);
            for (let j = -1; j <= 1; j++) {
              quad(j * 273 - 111, 627, 222, 268, "#fff0cd");
              quad(j * 273 - 99, 642, 198, 236, windowFill);
              quad(j * 273 - 8, 641, 16, 245, "#f6c493");
              quad(j * 273 - 120, 618, 240, 33, roof);
            }
          }
          quad(-362, 23, 230, 411, "#794034");
          quad(-342, 49, 190, 364, "#b26642");
          quad(-326, 231, 157, 145, windowFill);
          quad(-202, 163, 29, 25, "#ffd087");
          quad(-37, 138, 391, 260, "#854c3c");
          quad(-18, 156, 354, 228, windowFill);
          for (let j = 0; j < 3; j++) quad(48 + j * 96, 145, 13, 235, "#f7d2a7");
          quad(-56, 123, 426, 28, "#965e49", 21);
          for (let j = 0; j < 14; j++) {
            const x = -476 + 68 * j;
            const color = city && j % 2 ? "#ffe9c7" : roof;
            path([P(x, 550), P(x + 69, 550), P(x + 69, 475, 112), P(x, 475, 112)], color);
            quad(x, 445, 69, 32, color, 112);
          }
          for (const x of [-414, 411]) quad(x, 0, 31, 460, "#99533b", 91);
          if (!city) {
            for (let j = 0; j < 11; j++) quad(j * 52 - 82, 0, 36, 145, "#ffca8d", 235);
            quad(-89, 91, 573, 25, "#925139", 242);
          }
          wire("#343345", 2, [-490, h + 148], [0, h + 72], [491, h + 148]);
          wire("#514052", 1.4, [-490, h + 184], [0, h + 110], [491, h + 184]);
        });
        if (i % 3 !== 1) tree(a + 0.2, 1460, 464 + noise(i) * 166, i);
        if (i % 3 === 1)
          add(a - 0.2, 1370, 240, () => {
            const { P, wire } = facade(a - 0.2, 1370);
            wire("#3f3b49", 10, [0, 0], [0, 740], [134, 754]);
            const [x, y, s] = P(120, 735);
            if (night) oval(x, y, 119 * s, 113 * s, "#ffc35f44");
            oval(x, y, 59 * s, 31 * s, night ? "#ffdc89" : "#364558");
          });
      }
      if (name === "warung")
        add(0.105, 1210, 635, () => {
          const { quad, P, wire } = facade(0.105, 1210);
          for (const sign of [-1, 1]) {
            const [x, y, s] = P(sign * 280, 92);
            oval(x, y, 88 * s, 88 * s, "#392932");
            oval(x, y, 60 * s, 60 * s, "#b68362");
            quad(sign * 355 - 13, 126, 26, 585, "#7b452d");
          }
          quad(-374, 143, 748, 231, "#138978");
          quad(-392, 352, 784, 40, "#edba65");
          quad(-391, 682, 782, 24, "#683f2d");
          for (let j = 0; j < 12; j++) quad(-444 + j * 74, 645, 75, 102, j % 2 ? "#f54d39" : "#fff7da", 24);
          for (let j = -3; j <= 3; j++) {
            quad(j * 90 - 31, 396, 62, 104, j % 2 ? "#d58442" : "#bbe0d8");
            quad(j * 90 - 35, 490, 70, 20, "#643734");
          }
          wire("#ffe58a", 5, [-335, 190], [330, 190]);
          wire("#ffe58a", 5, [-335, 320], [330, 320]);
        });
    }
    scene.sort((a, b) => b.d - a.d);
    for (const layer of scene) layer.fn();
    if (night || dusk || wet) {
      c.fillStyle = night ? "#172656a6" : wet ? "#43678562" : "#f9824b47";
      c.fillRect(0, 0, 720, 1280);
    }
    c.restore();
  }
  function floorRandom(i) {
    return Math.floor(noise(i + 77) * 3);
  }
  return { plan, lens, background };
})();
