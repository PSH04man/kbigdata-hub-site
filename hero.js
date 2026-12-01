// 첫 화면: 포털 기초 코딩 450제를 3D 막대로. 막대 하나가 문제 하나, 언어별로 모이고 높이는 난이도
// 마우스가 지나가면 막대가 살짝 솟고, 막대에 올리면 그 문제(번호·분류·난이도)가 보임. 글은 DOM 에 있고 이건 꾸밈
import * as THREE from "three";

const host = document.querySelector(".hero");
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
} catch {
  throw new Error("WebGL unavailable"); // 그림 없이 글만 보임
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const viz = document.createElement("div");
viz.className = "viz";
viz.setAttribute("aria-hidden", "true");
viz.append(renderer.domElement);
host.append(viz);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 400);
scene.add(new THREE.HemisphereLight(0xffffff, 0xcfdcf0, 2.1));
const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.position.set(-18, 34, 22);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 24, bottom: -24, near: 1, far: 140 });
sun.shadow.radius = 5;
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
    base: 0.4 + lvl * 0.95, delay: lang * 0.3 + (r * W + c) * 0.005, lift: 0, glow: 0 });
}
const WHITE = new THREE.Color("#ffffff");

const geo = new THREE.BoxGeometry(1, 1, 1); // 각진 막대
geo.translate(0, 0.5, 0); // 바닥에서 위로 자라게
const bars = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0.02 }), cells.length);
bars.castShadow = bars.receiveShadow = true;
bars.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), new THREE.ShadowMaterial({ opacity: 0.07 }));
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
const board = new THREE.Group();
board.add(bars, floor);
scene.add(board);

// 구역마다 언어 이름표 (차트의 축 이름처럼)
const names = LANGS.map((name, l) => {
  const el = document.createElement("span");
  const backRow = SPOT[l][1] < 0, rows = seen[l] / W; // 뒷줄은 구역 뒤(화면에서는 위)에, 앞줄은 구역 앞에 이름표
  el.className = "viz-label" + (backRow ? " up" : "");
  el.innerHTML = `<b>${name}</b>${seen[l]}문제`;
  viz.append(el);
  return { el, x: SPOT[l][0] * BLOCK, z: SPOT[l][1] * BLOCK + (backRow ? -5 * GAP - 0.9 : (rows - 5) * GAP + 0.9) };
});
const tip = document.createElement("span");
tip.className = "viz-tip";
viz.append(tip);

// ── 마우스: 바닥 평면에 비춘 점. 지나간 자리에서 잔물결
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const hitPoint = new THREE.Vector3();
const waves = [];
let pointer = null, lastDrop = 0, hoverId = -1;
const clock = new THREE.Clock();
host.addEventListener("pointermove", e => {
  const r = viz.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  if (!ray.ray.intersectPlane(ground, hitPoint)) return (pointer = null);
  pointer = board.worldToLocal(hitPoint.clone());
  const now = clock.getElapsedTime();
  if (now - lastDrop > 0.08) { waves.push({ x: pointer.x, z: pointer.z, t: now }); lastDrop = now; if (waves.length > 20) waves.shift(); }
});
host.addEventListener("pointerleave", () => { pointer = null; hoverId = -1; tip.classList.remove("on"); });

// ── 높이: 난이도 + 처음에 자라는 애니메이션 + 마우스 잔물결
const ease = t => { t = Math.min(Math.max(t, 0), 1); return 1 - Math.pow(1 - t, 3); };
const height = (d, t) => Math.max(0.04, d.base * (reduce ? 1 : ease((t - 0.2 - d.delay) / 0.8)) + d.lift);
const m = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), scl = new THREE.Vector3(), col = new THREE.Color();
function update(t, dt) {
  for (let i = 0; i < cells.length; i++) {
    const d = cells[i];
    let lift = 0, glow = 0;
    if (pointer) {
      const dist = Math.hypot(d.x - pointer.x, d.z - pointer.z), g = Math.exp(-(dist * dist) / 8);
      lift += g * 1.5; glow += g;
    }
    for (const w of waves) {
      const age = t - w.t, dist = Math.hypot(d.x - w.x, d.z - w.z);
      const band = Math.exp(-((dist - age * 10) ** 2) / 2.2) * Math.exp(-age * 1.6);
      lift += band * 0.7; glow += band * 0.5;
    }
    d.lift += (lift - d.lift) * Math.min(1, dt * 10);
    d.glow += (Math.min(glow, 1) - d.glow) * Math.min(1, dt * 8);
    pos.set(d.x, 0, d.z); scl.set(0.86, height(d, t), 0.86);
    bars.setMatrixAt(i, m.compose(pos, q, scl));
    col.copy(COLORS[d.lang]).lerp(WHITE, 0.5 - d.lvl * 0.22).lerp(WHITE, d.glow * 0.3); // 난이도가 높을수록 짙게
    if (i === hoverId) col.set("#0b1739");
    bars.setColorAt(i, col);
  }
  while (waves.length && t - waves[0].t > 2) waves.shift();
  bars.instanceMatrix.needsUpdate = true; bars.instanceColor.needsUpdate = true;
  bars.computeBoundingSphere();
}

// ── 화면 좌표로 옮겨 이름표·말풍선 놓기
const screen = new THREE.Vector3();
function place(el, x, y, z) {
  board.localToWorld(screen.set(x, y, z)).project(camera);
  el.style.transform = `translate(${(screen.x + 1) / 2 * viz.clientWidth}px, ${(1 - screen.y) / 2 * viz.clientHeight}px)`;
}
function hover(t) {
  for (const n of names) place(n.el, n.x, 0, n.z);
  if (!pointer) return;
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObject(bars, false)[0];
  hoverId = hit ? hit.instanceId : -1;
  if (hoverId < 0) return tip.classList.remove("on");
  const d = cells[hoverId];
  tip.innerHTML = `<b>${d.id}</b>${LANGS[d.lang]} · ${d.topic} · ${LEVELS[d.lvl]}`;
  place(tip, d.x, height(d, t) + 0.5, d.z);
  tip.classList.add("on");
}

// ── 화면 크기: 넓으면 글 오른쪽에, 좁으면 글 아래에 가운데로
function resize() {
  const w = viz.clientWidth, h = viz.clientHeight, wide = w > 860;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.position.set(0, wide ? 66 : 54, wide ? 88 : 72);
  camera.lookAt(wide ? -21 : 0, 0, 2);
  camera.updateProjectionMatrix();
  board.position.set(wide ? 7.5 : 0, 0, 0);
}
addEventListener("resize", resize);
resize();
board.rotation.set(0, -0.35, 0);

let visible = true, last = 0;
new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(host); // 안 보이면 멈춤
function frame() {
  if (visible && !document.hidden) {
    const t = clock.getElapsedTime(), dt = Math.min(0.05, t - last); last = t;
    update(t, dt);
    hover(t);
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);
}
if (reduce) { const still = () => { update(99, 1); hover(99); renderer.render(scene, camera); }; still(); addEventListener("resize", still); }
else frame();
