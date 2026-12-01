// 첫 화면: 포털 기초 코딩 450제를 3D 로. 칸 하나가 문제 하나, 언어별로 모이고 높이는 난이도
// 마우스를 따라 물결이 번지고, 칸에 올리면 그 문제(번호·분류·난이도)가 보임. 글은 DOM 에 있고 이건 꾸밈
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const host = document.querySelector(".hero");
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const small = matchMedia("(max-width: 860px)").matches;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
} catch {
  host.insertAdjacentHTML("afterbegin", '<div class="fallback"></div>'); // WebGL 이 안 되면 그라데이션만
  throw new Error("WebGL unavailable");
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = !small;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.domElement.setAttribute("aria-hidden", "true");
host.prepend(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 400);
scene.add(new THREE.HemisphereLight(0xffffff, 0xcfdcf0, 2.1));
const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.position.set(-18, 34, 22);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 24, bottom: -24, near: 1, far: 140 });
sun.shadow.radius = 6;
scene.add(sun);

// ── 데이터: 포털 문제 목록 [번호, 언어, 난이도, 분류] (문제 문장은 없음)
const LANGS = ["Java", "C", "Python", "SQL", "Ubuntu"];
const LEVELS = ["입문", "기초 응용", "종합 활용"];
const COLORS = ["#3468e8", "#5b52d6", "#159b8b", "#119fc3", "#8059c7"].map(c => new THREE.Color(c)); // 포털 서비스 색
const problems = await fetch("assets/problems.json").then(r => r.json());
const W = 10, GAP = 1.14, BLOCK = W * GAP + 2.2; // 언어마다 10칸 너비의 구역. 앞줄 Java·C·Python, 뒷줄 SQL·Ubuntu
const SPOT = [[-1, 0.5], [0, 0.5], [1, 0.5], [-0.5, -0.5], [0.5, -0.5]];
const cells = [], seen = [0, 0, 0, 0, 0];
for (const [id, lang, lvl, topic] of problems) {
  const k = seen[lang]++, c = k % W, r = Math.floor(k / W);
  cells.push({ id, lang, lvl, topic, x: SPOT[lang][0] * BLOCK + (c - (W - 1) / 2) * GAP, z: SPOT[lang][1] * BLOCK + (r - 4.5) * GAP,
    base: 0.35 + lvl * 0.9 + ((k * 37) % 7) * 0.05, delay: lang * 0.35 + (r * W + c) * 0.006, lift: 0, glow: 0 });
}
const HOT = new THREE.Color("#7fe8ff"), WHITE = new THREE.Color("#ffffff");

const geo = new RoundedBoxGeometry(1, 1, 1, 3, 0.14);
geo.translate(0, 0.5, 0); // 바닥에서 위로 자라게
const bars = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.36, metalness: 0.08 }), cells.length);
bars.castShadow = bars.receiveShadow = true;
bars.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), new THREE.ShadowMaterial({ opacity: 0.08 }));
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
const board = new THREE.Group();
board.add(bars, floor);
scene.add(board);

// ── 위로 올라가는 빛 입자 (풀이가 GitHub 으로 올라가는 느낌)
const P = small ? 80 : 240;
const pPos = new Float32Array(P * 3), pCol = new Float32Array(P * 3), pLife = new Float32Array(P), pSpeed = new Float32Array(P);
const pGeo = new THREE.BufferGeometry();
pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
pGeo.setAttribute("color", new THREE.BufferAttribute(pCol, 3));
const dot = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d");
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const sparks = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: 0.75, map: dot, vertexColors: true, transparent: true, depthWrite: false, opacity: 0.9 }));
board.add(sparks);
function respawn(i, t) {
  const d = cells[Math.floor(Math.random() * cells.length)];
  pPos.set([d.x + (Math.random() - 0.5) * 0.6, height(d, t), d.z + (Math.random() - 0.5) * 0.6], i * 3);
  pCol.set([COLORS[d.lang].r, COLORS[d.lang].g, COLORS[d.lang].b], i * 3);
  pLife[i] = 0; pSpeed[i] = 1.4 + Math.random() * 2;
}

// ── 마우스: 바닥 평면에 비춘 점. 지나간 자리마다 물결
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const hitPoint = new THREE.Vector3();
const waves = [];
let pointer = null, lastDrop = 0, hoverId = -1;
const clock = new THREE.Clock();
const tip = document.createElement("div");
tip.className = "hero-tip"; tip.setAttribute("aria-hidden", "true");
host.append(tip);

host.addEventListener("pointermove", e => {
  const r = renderer.domElement.getBoundingClientRect();
  host.style.setProperty("--mx", e.clientX - r.left + "px"); host.style.setProperty("--my", e.clientY - r.top + "px"); // 마우스를 따라오는 빛
  host.classList.add("lit");
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  if (!ray.ray.intersectPlane(ground, hitPoint)) return (pointer = null);
  pointer = board.worldToLocal(hitPoint.clone());
  const now = clock.getElapsedTime();
  if (now - lastDrop > 0.05) { waves.push({ x: pointer.x, z: pointer.z, t: now }); lastDrop = now; if (waves.length > 32) waves.shift(); }
});
host.addEventListener("pointerleave", () => { host.classList.remove("lit"); pointer = null; hoverId = -1; tip.classList.remove("on"); });

// ── 높이: 난이도 + 떨어져 쌓이는 첫 애니메이션 + 마우스 물결
const ease = t => { t = Math.min(Math.max(t, 0), 1); return 1 - Math.pow(1 - t, 3); };
const height = (d, t) => Math.max(0.04, d.base * (reduce ? 1 : ease((t - 0.2 - d.delay) / 0.7)) + d.lift);
const m = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), scl = new THREE.Vector3(), col = new THREE.Color();
function update(t, dt) {
  for (let i = 0; i < cells.length; i++) {
    const d = cells[i];
    let lift = 0, glow = 0;
    if (pointer) {
      const dist = Math.hypot(d.x - pointer.x, d.z - pointer.z), g = Math.exp(-(dist * dist) / 9);
      lift += g * 2.6; glow += g;
    }
    for (const w of waves) {
      const age = t - w.t, dist = Math.hypot(d.x - w.x, d.z - w.z);
      const band = Math.exp(-((dist - age * 11) ** 2) / 2.4) * Math.exp(-age * 1.2);
      lift += band * 1.8; glow += band;
    }
    if (!reduce) lift += Math.sin(t * 1.3 - d.x * 0.22 - d.z * 0.15) * 0.07; // 숨 쉬듯
    d.lift += (lift - d.lift) * Math.min(1, dt * 10);
    d.glow += (Math.min(glow, 1) - d.glow) * Math.min(1, dt * 8);
    const fall = reduce ? 0 : (1 - ease((t - 0.2 - d.delay) / 0.7)) * 6; // 위에서 떨어지며 쌓임
    pos.set(d.x, fall, d.z); scl.set(0.9, height(d, t), 0.9);
    bars.setMatrixAt(i, m.compose(pos, q, scl));
    col.copy(COLORS[d.lang]).lerp(WHITE, 0.45 - d.lvl * 0.18).lerp(HOT, d.glow * 0.7);
    if (i === hoverId) col.copy(WHITE);
    bars.setColorAt(i, col);
  }
  while (waves.length && t - waves[0].t > 2.5) waves.shift();
  bars.instanceMatrix.needsUpdate = true; bars.instanceColor.needsUpdate = true;
  bars.computeBoundingSphere();
  for (let i = 0; i < P; i++) {
    pLife[i] += dt; pPos[i * 3 + 1] += pSpeed[i] * dt;
    if (pLife[i] > 3.4 || pPos[i * 3 + 1] > 11) respawn(i, t);
  }
  pGeo.attributes.position.needsUpdate = true; pGeo.attributes.color.needsUpdate = true;
  sparks.material.opacity = reduce ? 0 : Math.min(1, Math.max(0, t - 2) / 2) * 0.85;
}

// ── 칸에 마우스를 올리면 그 문제 정보
const screen = new THREE.Vector3();
function hover(t) {
  if (!pointer) return;
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObject(bars, false)[0];
  hoverId = hit ? hit.instanceId : -1;
  if (hoverId < 0) return tip.classList.remove("on");
  const d = cells[hoverId];
  tip.innerHTML = `<b>${d.id}</b><span>${LANGS[d.lang]} · ${d.topic} · ${LEVELS[d.lvl]}</span>`;
  board.localToWorld(screen.set(d.x, height(d, t) + 0.4, d.z)).project(camera);
  const r = renderer.domElement.getBoundingClientRect(), hr = host.getBoundingClientRect();
  tip.style.transform = `translate(${(screen.x + 1) / 2 * r.width + r.left - hr.left}px, ${(1 - screen.y) / 2 * r.height + r.top - hr.top}px) translate(-50%, -120%)`;
  tip.classList.add("on");
}

// ── 화면 크기: 넓으면 오른쪽에 크게, 좁으면 뒤에 옅게
function resize() {
  const w = host.clientWidth, h = host.clientHeight, wide = w > 860;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.position.set(wide ? 0 : 0, wide ? 54 : 44, wide ? 72 : 64);
  camera.lookAt(wide ? -17 : 0, 0, 2);
  camera.updateProjectionMatrix();
  board.position.set(wide ? 10 : 0, 0, 0);
  renderer.domElement.style.opacity = wide ? "1" : ".4";
}
addEventListener("resize", resize);
resize();
board.rotation.set(0, -0.35, 0);

let visible = true, last = 0;
new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(host); // 안 보이면 멈춤
for (let i = 0; i < P; i++) { respawn(i, 0); pLife[i] = Math.random() * 3; }
function frame() {
  if (visible && !document.hidden) {
    const t = clock.getElapsedTime(), dt = Math.min(0.05, t - last); last = t;
    board.rotation.y = -0.35 + Math.sin(t * 0.16) * 0.05;
    update(t, dt);
    hover(t);
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);
}
if (reduce) { update(99, 1); renderer.render(scene, camera); addEventListener("resize", () => renderer.render(scene, camera)); }
else frame();
