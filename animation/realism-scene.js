// This module runs only from the isolated local Three.js template directory.
import { kota, hidup } from "../dunia.js";
import { plan, levels } from "./timeline.js";
export const durasi = plan.seconds;
const costumes = {
  Nara: { rambut: "panjang", baju: "#e95836", celana: "#303a5c", kulit: "#edaa73" },
  Arga: { rambut: "pendek", baju: "#3478ad", celana: "#253443", kacamata: true },
  Wira: { rambut: "pendek", baju: "#85468a", celana: "#473452" },
  Damar: { rambut: "keriting", baju: "#019d94", celana: "#342839" },
  Alya: { rambut: "hijab", kerudung: "#922b50", baju: "#e79446", celana: "#411e43" },
};
function caption(g, v) {
  if (!v) return;
  g.save();
  g.font = "74px Judul, sans-serif";
  g.textAlign = "center";
  g.lineJoin = "round";
  g.lineWidth = 17;
  g.strokeStyle = "#120b23";
  const words = v.text.toUpperCase().split(/\s+/);
  const rows =
    words.length > 4
      ? [words.slice(0, Math.ceil(words.length / 2)), words.slice(Math.ceil(words.length / 2))]
      : [words];
  rows.forEach((line, i) => {
    const y = 1660 + i * 86;
    g.strokeText(line.join(" "), 540, y, 925);
    g.fillStyle = i ? "#ffdd74" : "#ffffff";
    g.fillText(line.join(" "), 540, y, 925);
  });
  g.restore();
}
export function bangun(E) {
  const set = kota(E);
  for (const actor of [set.aku, set.ibu, set.bapak]) actor.grup.visible = false;
  const roles = new Map(
    [...new Set(plan.shots.flatMap((s) => s.cast))]
      .filter((n) => Object.hasOwn(costumes, n))
      .map((n) => [n, E.karakter(costumes[n])]),
  );
  const { THREE } = E;
  const umbrella = new THREE.Group();
  const shade = new THREE.Mesh(
    new THREE.ConeGeometry(0.78, 0.33, 12, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0x2585cf,
      side: THREE.DoubleSide,
      flatShading: true,
      roughness: 0.45,
    }),
  );
  const handle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.012, 1.31, 10),
    new THREE.MeshStandardMaterial({ color: 0xc9d8e9, metalness: 0.52, roughness: 0.26 }),
  );
  shade.position.y = 2.1;
  handle.position.set(0.19, 1.56, 0.04);
  handle.rotation.z = 0.29;
  umbrella.add(shade, handle);
  E.scene.add(umbrella);
  const openings = plan.shots.flatMap((s) => s.events).filter((e) => e.move === "Buka payung");
  const steps = plan.shots.flatMap((s) => s.events).filter((b) => ["Berjalan", "Berlari"].includes(b.move));
  const total = steps.reduce((sum, b) => sum + b.time[1] - b.time[0], 0);
  return (t) => {
    const shot = plan.shots.find((s) => s.time[1] > t) || plan.shots.at(-1);
    const during = (b) => t >= b.time[0] && t < b.time[1];
    const voice = shot.voice.find(during),
      action = shot.events.find(during);
    const walking = steps.some(during);
    const distance = steps.reduce((sum, b) => sum + Math.max(0, Math.min(t, b.time[1]) - b.time[0]), 0);
    const z = -0.73 + distance * Math.min(0.63, 3.6 / Math.max(total, 1));
    const target = shot.cast.indexOf(voice?.speaker);
    const aim =
      target < 0
        ? 0
        : (target - (shot.cast.length - 1) / 2) *
          0.13 *
          Math.sin((Math.PI * (t - shot.time[0])) / (shot.time[1] - shot.time[0])) ** 2;
    const range = 6.2 + Math.max(0, shot.cast.length - 2) * 0.85;
    return {
      cuaca: shot.weather || "sore",
      fokus: range,
      kamera: { pos: [aim, 1.53, z + range], lihat: [aim, 1.19, z], fov: 36 },
      lukis: (g) => caption(g, voice),
      gerak: (climate) => {
        hidup(E, set, t, climate);
        const use =
          ["gerimis", "hujan", "badai"].includes(shot.weather) && openings.findLast((e) => t >= e.time[0]);
        umbrella.visible = false;
        for (const [name, person] of roles) {
          const j = shot.cast.indexOf(name);
          person.grup.visible = j >= 0;
          if (j < 0) continue;
          const speaking = voice && (voice.speaker === name || (voice.speaker === "Narator" && j === 0));
          const mood = speaking ? voice.emotion : "calm";
          const x = (j - (shot.cast.length - 1) / 2) * Math.min(1.04, 3.68 / shot.cast.length);
          const mouth = levels[Math.floor(t * 30)] ?? 0.5 + 0.45 * Math.sin(t * 29);
          const shelter = use?.actor === name;
          if (shelter) {
            const a = Math.max(0.08, Math.min(1, (t - use.time[0]) / 0.55));
            umbrella.visible = true;
            umbrella.position.set(x, 0, z + 0.035);
            shade.scale.set(a, 1, a);
          }
          person.set({
            pos: [x, 0, z],
            s: t,
            jalan: walking,
            wajah:
              { excited: "tawa", sad: "sedih", amazed: "kaget", curious: "bingung", happy: "senyum" }[mood] ||
              "santai",
            bicara: speaking ? mouth : 0,
            kanan: shelter
              ? "pegang"
              : action?.actor === name && action.move === "Tunjuk"
                ? "tunjuk"
                : speaking
                  ? "lambai"
                  : "turun",
          });
        }
      },
    };
  };
}
