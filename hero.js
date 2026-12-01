// 첫 화면 배경: 풀이 하나하나가 칸으로 차곡차곡 쌓이는 잔디(커밋 기록) 모양. 글은 DOM 에 있고 이건 꾸밈일 뿐
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const host = document.querySelector(".hero");
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
} catch {
  host.insertAdjacentHTML("afterbegin", '<div class="fallback"></div>'); // WebGL 이 안 되면 그라데이션만
  throw new Error("WebGL unavailable");
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.domElement.setAttribute("aria-hidden", "true");
host.prepend(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
scene.add(new THREE.HemisphereLight(0xffffff, 0xd8e3f5, 2.4));
const sun = new THREE.DirectionalLight(0xffffff, 1.6);
sun.position.set(6, 14, 8);
scene.add(sun);

// 7행 × 22열 칸. 오른쪽(최근)으로 갈수록 많이 쌓인 모양
const ROWS = 7, COLS = 22, GAP = 1.18;
const geo = new RoundedBoxGeometry(1, 1, 1, 3, 0.16);
const mat = new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.05 });
const cells = new THREE.InstancedMesh(geo, mat, ROWS * COLS);
scene.add(cells);

const shades = ["#eef2f8", "#cfe9f5", "#8fd8ee", "#39c6e8", "#2a7fc0", "#173b80"].map(c => new THREE.Color(c));
const rand = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(42); // 매번 같은 모양
const data = [];
for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) {
  const busy = 0.25 + 0.75 * (c / COLS);
  const level = rand() < busy ? 1 + Math.floor(rand() * 5 * busy + rand() * 1.2) : 0;
  const lv = Math.min(level, 5);
  data.push({ r, c, lv, h: 0.25 + lv * 0.42, delay: c * 0.07 + r * 0.03 + rand() * 0.25 });
  cells.setColorAt(data.length - 1, shades[lv]);
}
const group = new THREE.Group();
group.add(cells);
group.rotation.set(-0.08, -0.62, 0);
scene.add(group);

const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
const ease = t => 1 - Math.pow(1 - Math.min(Math.max(t, 0), 1), 3);
function place(time) {
  data.forEach((d, i) => {
    const grow = reduce ? 1 : ease((time - d.delay) / 0.9);
    const wave = reduce ? 0 : Math.sin(time * 1.1 - d.c * 0.35 - d.r * 0.2) * 0.06 * (d.lv > 0);
    const h = Math.max(0.02, d.h * grow + wave);
    p.set((d.c - COLS / 2) * GAP, h / 2, (d.r - ROWS / 2) * GAP);
    s.set(1, h, 1);
    cells.setMatrixAt(i, m.compose(p, q, s));
  });
  cells.instanceMatrix.needsUpdate = true;
}

function resize() {
  const w = host.clientWidth, h = host.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // 넓은 화면: 오른쪽에 두고 글과 겹치지 않게, 좁은 화면: 아래쪽에 옅게
  const wide = w > 860;
  camera.position.set(wide ? -13 : 0, wide ? 15 : 22, wide ? 28 : 38);
  camera.lookAt(wide ? -12.5 : 0, 0, 1);
  renderer.domElement.style.opacity = wide ? "1" : ".35";
  camera.updateProjectionMatrix();
}
addEventListener("resize", resize);
resize();

// 마우스를 따라 살짝 기울어짐
let tx = 0, ty = 0;
host.addEventListener("pointermove", e => {
  const r = host.getBoundingClientRect();
  tx = ((e.clientX - r.left) / r.width - 0.5) * 0.25;
  ty = ((e.clientY - r.top) / r.height - 0.5) * 0.12;
});

const clock = new THREE.Clock();
let visible = true;
new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(host); // 안 보이면 멈춤
function frame() {
  if (visible && !document.hidden) {
    const t = clock.getElapsedTime();
    place(t);
    group.rotation.y += (-0.62 + tx - group.rotation.y) * 0.05;
    group.rotation.x += (-0.08 + ty - group.rotation.x) * 0.05;
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);
}
if (reduce) { place(99); renderer.render(scene, camera); addEventListener("resize", () => renderer.render(scene, camera)); }
else frame();
