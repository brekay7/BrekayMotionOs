import * as THREE from "./three.module.js";

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setSize(600, 600);
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-2.36, 2.36, 2.36, -2.36, 0.1, 20);
camera.position.z = 7;
scene.add(new THREE.HemisphereLight(0xfffaff, 0xb08aff, 1.55));
for (const [x, y, z, col, v] of [
  [-4, 6, 4, 0xffffff, 3.7],
  [3, 4, -3, 0x60fcff, 7],
  [5, -2, 3, 0xff83ff, 2.1],
  [-3, -3, -1, 0x38b7ff, 4],
]) {
  const lamp = new THREE.DirectionalLight(col, v);
  lamp.position.set(x, y, z);
  scene.add(lamp);
}
const geometry = new THREE.TorusKnotGeometry(1.07, 0.38, 300, 44, 2, 3);
const positions = geometry.attributes.position;
const colors = [];
for (let i = 0; i < positions.count; i++) {
  const blend =
    (1 + Math.cos(positions.getX(i) * 1.2 + positions.getY(i) * 1.15 + positions.getZ(i) * 0.7)) / 2;
  colors.push(...new THREE.Color(0x672aff).lerp(new THREE.Color(0x06dbee), blend * blend).toArray());
}
geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
const mesh = new THREE.Mesh(
  geometry,
  new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.37, roughness: 0.22 }),
);
scene.add(mesh);
const beads = [0.18, 0.09, 0.13].map((r, i) => {
  const bead = new THREE.Mesh(
    new THREE.SphereGeometry(r, 32, 24),
    new THREE.MeshStandardMaterial({
      color: i === 1 ? 0xffdd68 : 0xff654d,
      roughness: 0.25,
      metalness: 0.24,
    }),
  );
  scene.add(bead);
  return bead;
});
window.draw = (frame) => {
  const t = (2 * Math.PI * frame) / 72;
  mesh.rotation.set(0.32 + 0.56 * Math.cos(t), 0.68 * Math.sin(t), t);
  beads.forEach((bead, i) => {
    const a = i * 2.3 - t;
    bead.position.set(2.02 * Math.cos(a), 1.84 * Math.sin(a), 1.7 * Math.sin(a + 0.5));
  });
  renderer.render(scene, camera);
  return renderer.domElement.toDataURL("image/webp", 0.94);
};
