// 첫 화면 차트: 포털 기초 코딩 450제를 언어별·난이도별 문제 수로 보여 주는 3D 막대 차트
// 글은 DOM 에 있고 차트는 꾸밈(aria-hidden). 같은 내용은 아래 '지원하는 문제' 구역에 글로 있음
import * as THREE from "three";

const host = document.querySelector(".hero");
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
} catch {
  throw new Error("WebGL unavailable"); // 차트 없이 글만 보임
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const stage = document.createElement("div");
stage.className = "chart";
stage.setAttribute("aria-hidden", "true");
stage.append(renderer.domElement);
const labels = document.createElement("div");
labels.className = "chart-labels";
stage.append(labels);
host.append(stage);

// ── 데이터: [번호, 언어, 난이도, 분류] → 언어 × 난이도 문제 수
const LANGS = ["Java", "C", "Python", "SQL", "Ubuntu"];
const LEVELS = ["입문", "기초 응용", "종합 활용"];
const SHADES = ["#b7d3f0", "#4f8fd6", "#173b80"].map(c => new THREE.Color(c)); // 난이도: 옅음 → 짙음
const problems = await fetch("assets/problems.json").then(r => r.json());
const count = LANGS.map(() => [0, 0, 0]);
for (const [, l, v] of problems) count[l][v]++;

// ── 배치: 언어마다 막대 3개, y 는 문제 수 (60문제 = 높이 9)
const BAR = 1.25, IN = 0.25, GROUP = 3 * BAR + 2 * IN, GAP = 1.5, UNIT = 9 / 60, TICKS = [0, 20, 40, 60];
const width = LANGS.length * GROUP + (LANGS.length - 1) * GAP, x0 = -width / 2, depth = BAR, BACK = -depth / 2 - 0.6, FRONT = depth / 2 + 1.4;
const chart = new THREE.Group();
const scene = new THREE.Scene();
scene.add(chart);
scene.add(new THREE.HemisphereLight(0xffffff, 0xdfe6f0, 2.2));
const sun = new THREE.DirectionalLight(0xffffff, 1.8);
sun.position.set(-10, 22, 14);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 16, bottom: -6, near: 1, far: 80 });
sun.shadow.radius = 4;
scene.add(sun);

// 바닥 그림자와 눈금선 (뒤 벽 가로선, 바닥 테두리)
const floor = new THREE.Mesh(new THREE.PlaneGeometry(width + 3, 6), new THREE.ShadowMaterial({ opacity: 0.07 }));
floor.rotation.x = -Math.PI / 2; floor.position.z = 1.2; floor.receiveShadow = true;
chart.add(floor);
const lines = [];
for (const v of TICKS) lines.push(x0 - 1, v * UNIT, BACK, x0 + width + 1, v * UNIT, BACK);
lines.push(x0 - 1, 0, BACK, x0 - 1, 0, FRONT, x0 - 1, 0, FRONT, x0 + width + 1, 0, FRONT);
chart.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(lines, 3)),
  new THREE.LineBasicMaterial({ color: 0xd5dce6 })));

// 막대 15개 (모서리는 각지게, 윤곽선은 옅게)
const box = new THREE.BoxGeometry(1, 1, 1);
box.translate(0, 0.5, 0);
const edges = new THREE.EdgesGeometry(box);
const make = (cls, text) => { const el = document.createElement("span"); el.className = cls; el.textContent = text; labels.append(el); return el; };
const bars = [];
count.forEach((row, l) => row.forEach((n, v) => {
  const mat = new THREE.MeshStandardMaterial({ color: SHADES[v], roughness: 0.55, metalness: 0.02 });
  const mesh = new THREE.Mesh(box, mat);
  mesh.castShadow = true;
  mesh.position.set(x0 + l * (GROUP + GAP) + v * (BAR + IN) + BAR / 2, 0, 0);
  mesh.add(new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: 0x0b1739, transparent: true, opacity: 0.12 })));
  chart.add(mesh);
  bars.push({ mesh, mat, l, v, n, h: n * UNIT, value: make("chart-value", n), delay: l * 0.12 + v * 0.06 });
}));
const langLabels = LANGS.map((name, l) => ({ el: make("chart-axis", name), x: x0 + l * (GROUP + GAP) + GROUP / 2 }));
const tickLabels = TICKS.map(v => ({ el: make("chart-tick", v), y: v * UNIT }));
const tip = make("chart-tip", "");

// ── 카메라: 정사영(원근 없음)이라 막대 높이를 그대로 비교할 수 있음
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
const AZ = -0.5, EL = 0.34;
function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  renderer.setSize(w, h, false);
  const fit = Math.max((width + 4) / w, 12.5 / h) * 0.5; // 차트가 다 들어오게
  Object.assign(camera, { left: -w * fit, right: w * fit, top: h * fit, bottom: -h * fit });
  camera.updateProjectionMatrix();
}
addEventListener("resize", resize);
resize();

// ── 마우스: 차트가 살짝 따라 돌고, 막대에 올리면 그 값
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
let aimX = 0, aimY = 0, rotX = 0, rotY = 0, hover = null, inside = false;
host.addEventListener("pointermove", e => {
  const r = stage.getBoundingClientRect();
  aimX = (e.clientX - r.left) / r.width - 0.5; aimY = (e.clientY - r.top) / r.height - 0.5;
  ndc.set(aimX * 2, -aimY * 2);
  inside = e.clientX >= r.left && e.clientY >= r.top && e.clientY <= r.bottom;
});
host.addEventListener("pointerleave", () => { aimX = aimY = 0; inside = false; });

const ease = t => { t = Math.min(Math.max(t, 0), 1); return 1 - Math.pow(1 - t, 3); };
const v3 = new THREE.Vector3(), white = new THREE.Color(0xffffff);
function place(el, x, y, z) {
  chart.localToWorld(v3.set(x, y, z)).project(camera);
  el.style.transform = `translate(${(v3.x + 1) / 2 * stage.clientWidth}px, ${(1 - v3.y) / 2 * stage.clientHeight}px)`;
}
const clock = new THREE.Clock();
function draw() {
  const t = reduce ? 99 : clock.getElapsedTime();
  rotY += ((reduce ? 0 : aimX * 0.12) - rotY) * 0.06;
  rotX += ((reduce ? 0 : aimY * 0.05) - rotX) * 0.06;
  const az = AZ + rotY, el = EL + rotX;
  camera.position.set(Math.sin(az) * 60 * Math.cos(el), 4 + Math.sin(el) * 60, Math.cos(az) * 60 * Math.cos(el));
  camera.lookAt(0, 4.2, 0);
  for (const b of bars) { // 막대가 자라는 첫 애니메이션
    const g = ease((t - 0.3 - b.delay) / 1.1);
    b.mesh.scale.set(BAR, Math.max(0.001, b.h * g), depth);
    b.value.style.opacity = g > 0.95 ? "" : 0;
  }
  hover = null;
  if (inside) {
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(bars.map(b => b.mesh), false)[0];
    hover = hit ? bars.find(b => b.mesh === hit.object) : null;
  }
  for (const b of bars) {
    b.mat.color.copy(SHADES[b.v]).lerp(white, hover && hover !== b ? 0.5 : 0);
    b.value.classList.toggle("on", b === hover);
    place(b.value, b.mesh.position.x, b.mesh.scale.y + 0.35, 0);
  }
  for (const a of langLabels) place(a.el, a.x, 0, FRONT + 0.9);
  for (const k of tickLabels) place(k.el, x0 - 1.4, k.y, BACK);
  if (hover) {
    tip.innerHTML = `<b>${LANGS[hover.l]} · ${LEVELS[hover.v]}</b>${hover.n}문제`;
    place(tip, hover.mesh.position.x, hover.mesh.scale.y + 1.6, 0);
  }
  tip.classList.toggle("on", Boolean(hover));
  renderer.render(scene, camera);
}
let visible = true;
new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(host); // 안 보이면 멈춤
(function loop() { if (visible && !document.hidden) draw(); if (!reduce) requestAnimationFrame(loop); })();
if (reduce) addEventListener("resize", draw);
