// 첫 화면: 점 구. 점 450개(문제 하나씩)가 언어별 경도 구역으로 나뉜 구를 이루고, 같은 점들이 도넛 차트와 3D 막대로 모양을 바꿈
// 색 = 언어, 구역 너비 = 문제 수, 위→아래(도넛은 안→밖) = 입문→종합 활용, 점 크기 = 난이도, 가는 호 = 같은 주제. 글은 DOM 에 있고 이건 꾸밈
import * as THREE from "three";

const host = document.querySelector(".hero");
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const dark = true; // 첫 화면은 항상 남색 바탕

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const viz = document.createElement("div");
viz.className = "viz"; viz.setAttribute("aria-hidden", "true");
viz.append(renderer.domElement);
host.append(viz);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
camera.position.set(0, 0, 6);
const world = new THREE.Group(); // 반지름 1 기준으로 만들고 크기·자리는 resize 에서 맞춤
scene.add(world);
scene.add(new THREE.HemisphereLight(0xffffff, dark ? 0x26407a : 0xcfdcf0, dark ? 1.5 : 1.9)); // 막대 윗면은 밝고 옆면은 어둡게
const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.position.set(-6, 12, 7);
scene.add(sun);

const LANGS = ["Java", "C", "Python", "SQL", "Ubuntu"], LEVELS = ["입문", "기초 응용", "종합 활용"];
const HEX = ["#4d7cfe", "#9a6bff", "#19c3a6", "#ffb020", "#ff6a8b"], COLORS = HEX.map(c => new THREE.Color(c));
const problems = (await fetch("assets/problems.json").then(r => r.json())).sort((a, b) => a[1] - b[1] || a[2] - b[2] || (a[0] < b[0] ? -1 : 1));
const N = problems.length, TAU = Math.PI * 2, GAP = 0.045, perLang = [0, 0, 0, 0, 0];
for (const p of problems) perLang[p[1]]++;
const start = [], span = [];
perLang.reduce((acc, n, l) => { start[l] = acc / N * TAU + GAP; span[l] = n / N * TAU - 2 * GAP; return acc + n; }, 0); // 구역 너비 = 문제 수 비율

// 구역 안에서 u(0→1) = 쉬운→어려운 순서, 경도는 황금비로 흩어 고르게. 구는 위→아래, 도넛은 안→밖 (둘 다 넓이가 고르게)
const seen = [0, 0, 0, 0, 0];
const cells = problems.map(([id, lang, lvl, topic]) => {
  const k = seen[lang]++, u = (k + 0.5) / perLang[lang], a = start[lang] + ((k * 0.618034) % 1) * span[lang];
  const y = 1 - 2 * u, r = Math.sqrt(1 - y * y), rho = Math.sqrt(0.36 + u * (1.1 - 0.36));
  return { id, lang, lvl, topic, key: lang + "|" + topic, w: [1, 0, 0], from: [1, 0, 0], t0: -9, glow: 0, a: 1, lift: 0, b: new THREE.Vector3(),
    g: new THREE.Vector3(r * Math.sin(a), y, r * Math.cos(a)), d: new THREE.Vector3(rho * Math.sin(a), rho * Math.cos(a), ((k * 0.7549) % 1 - 0.5) * 0.14), p: new THREE.Vector3() };
});
// 3D 막대: 언어마다 가로 10칸 구역(앞줄 Java·C·Python, 뒷줄 SQL·Ubuntu), 높이 = 난이도. c.b = 판 위 막대 윗면 자리
const BG = 1.14, BLOCK = 10 * BG + 2.2, SPOT = [[-1, 0.5], [0, 0.5], [1, 0.5], [-0.5, -0.5], [0.5, -0.5]];
seen.fill(0);
for (const c of cells) { const k = seen[c.lang]++; c.b.set(SPOT[c.lang][0] * BLOCK + (k % 10 - 4.5) * BG, 0.4 + c.lvl * 0.95, SPOT[c.lang][1] * BLOCK + (Math.floor(k / 10) - 4.5) * BG); }
const box = new THREE.BoxGeometry(1, 1, 1);
box.translate(0, 0.5, 0); // 바닥에서 위로 자라게
const bars = new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0.02 }), N);
bars.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
const board = new THREE.Group();
board.scale.setScalar(0.055); board.position.y = -0.2;
board.add(bars); world.add(board);
const topics = new Map();
cells.forEach((c, i) => { if (!topics.has(c.key)) topics.set(c.key, []); topics.get(c.key).push(i); });
for (const list of topics.values()) list.sort((a, b) => (cells[a].id < cells[b].id ? -1 : 1)); // 호는 번호 순으로 이어짐

// 점: 가장자리가 부드러운 원. 크기는 화면 픽셀 기준
const pos = new Float32Array(N * 3), tint = new Float32Array(N * 3), size = new Float32Array(N), alpha = new Float32Array(N);
const pgeo = new THREE.BufferGeometry();
pgeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
pgeo.setAttribute("tint", new THREE.BufferAttribute(tint, 3));
pgeo.setAttribute("size", new THREE.BufferAttribute(size, 1));
pgeo.setAttribute("alpha", new THREE.BufferAttribute(alpha, 1));
const points = new THREE.Points(pgeo, new THREE.ShaderMaterial({
  uniforms: { px: { value: 1 } }, transparent: true, depthWrite: false,
  vertexShader: `attribute vec3 tint; attribute float size, alpha; uniform float px; varying vec3 vC; varying float vA;
    void main() { vC = tint; vA = alpha; vec4 mv = modelViewMatrix * vec4(position, 1.); gl_PointSize = size * px / -mv.z; gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `varying vec3 vC; varying float vA;
    void main() { float a = vA * (1. - smoothstep(.55, 1., length(gl_PointCoord - .5) * 2.)); if (a < .01) discard; gl_FragColor = vec4(vC, a);
    #include <colorspace_fragment>
    }`,
}));

// 같은 주제를 잇는 호: 미리 넉넉히 잡아 둔 선분 버퍼를 매 프레임 다시 채움
const SEG = 20, MAXA = 240;
const apos = new Float32Array(MAXA * SEG * 6), acol = new Float32Array(MAXA * SEG * 8);
const ageo = new THREE.BufferGeometry();
ageo.setAttribute("position", new THREE.BufferAttribute(apos, 3));
ageo.setAttribute("color", new THREE.BufferAttribute(acol, 4));
const arcs = new THREE.LineSegments(ageo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }));
points.frustumCulled = arcs.frustumCulled = false;
world.add(arcs, points);

const names = LANGS.map((n, l) => {
  const el = document.createElement("span"), am = start[l] + span[l] / 2;
  el.className = "viz-label"; el.innerHTML = `<b>${n}</b>${perLang[l]}문제`; viz.append(el);
  return { el, g: new THREE.Vector3(Math.sin(am), -0.88, Math.cos(am)), d: new THREE.Vector3(1.32 * Math.sin(am), 1.32 * Math.cos(am), 0), back: SPOT[l][1] < 0,
    b: new THREE.Vector3(SPOT[l][0] * BLOCK, 0, SPOT[l][1] * BLOCK + (SPOT[l][1] < 0 ? -5 * BG - 0.9 : (perLang[l] / 10 - 5) * BG + 0.9)) }; // 구는 남극 아래 고리, 도넛은 조각 바깥, 막대는 앞줄 구역 앞·뒷줄 구역 뒤
});
const tip = document.createElement("span");
tip.className = "viz-tip"; viz.append(tip);
const tabs = document.createElement("div");
tabs.className = "viz-tabs";
tabs.innerHTML = ["구", "도넛", "막대"].map((n, k) => `<button type="button" data-k="${k}">${n}</button>`).join("");
host.append(tabs);
const LEGEND = ["점 1개 = 문제 1개 · 크기 = 난이도 · 선 = 같은 주제", "점 1개 = 문제 1개 · 호 길이 = 문제 수 · 안→밖 = 난이도", "막대 1개 = 문제 1개 · 높이 = 난이도"];

const clock = new THREE.Clock();
let mode = 0, lastSwitch = 0, lean = 0;
const MW = [1, 0, 0]; // 이름표·호가 따라가는 보기별 비중
function setMode(k) {
  mode = k;
  const t = clock.getElapsedTime();
  cells.forEach((c, i) => { c.from = [...c.w]; c.t0 = t + (i / N) * 0.7; }); // 언어 순서대로 차례로 출발 → 한 바퀴 쓸고 지나가듯
  for (const b of tabs.children) b.setAttribute("aria-pressed", b.dataset.k == k);
  document.querySelector(".legend").innerHTML = `<span>${LEGEND[k]}</span>` +
    LANGS.map((n, l) => `<span><i style="background:${HEX[l]};border-radius:50%"></i>${n}</span>`).join("");
  lastSwitch = t;
}
tabs.addEventListener("click", e => { const b = e.target.closest("button"); if (b) setMode(+b.dataset.k); });

// 마우스: 끌면 돌고 놓으면 관성 뒤 원래 속도로, 올리면 가장 가까운 앞쪽 점
const BASE = 0.11;
let spin = 1.7, vel = BASE, drag = null, mx = 0, my = 0, inside = false, hoverId = -1;
host.addEventListener("pointerdown", e => { if (!e.target.closest("a, button")) { drag = { x: e.clientX, t: performance.now() }; host.classList.add("grabbing"); } });
addEventListener("pointerup", () => { drag = null; host.classList.remove("grabbing"); });
host.addEventListener("pointermove", e => {
  const r = viz.getBoundingClientRect(), now = performance.now();
  mx = e.clientX - r.left; my = e.clientY - r.top; inside = true;
  if (drag) { const da = (e.clientX - drag.x) * 0.006; spin += da; lean = Math.max(-0.5, Math.min(0.5, lean + da * 0.5)); vel = Math.max(-3, Math.min(3, da / Math.max(0.016, (now - drag.t) / 1000))); drag.x = e.clientX; drag.t = now; }
});
host.addEventListener("pointerleave", () => { inside = false; hoverId = -1; tip.classList.remove("on"); });

const ease = t => { t = Math.min(Math.max(t, 0), 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
const smooth = (a, b, x) => { x = Math.min(Math.max((x - a) / (b - a), 0), 1); return x * x * (3 - 2 * x); };
const front = z => 0.14 + 0.86 * smooth(-0.3, 0.45, z); // 뒤쪽 반구는 옅게
const qG = new THREE.Quaternion(), qD = new THREE.Quaternion(), q0 = new THREE.Quaternion(), B = new THREE.Vector3(), scl = new THREE.Vector3(), m4 = new THREE.Matrix4(), inv = new THREE.Matrix4(), eu = new THREE.Euler(), G = new THREE.Vector3(), D = new THREE.Vector3(), v = new THREE.Vector3(), sv = new THREE.Vector3();
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), lray = new THREE.Ray(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), near = new THREE.Vector3();
const col = new THREE.Color(), WHITE = new THREE.Color("#ffffff"), PICK = new THREE.Color(dark ? "#ffffff" : "#0b1739");
let slots = [], lastSlot = -9;

function addSlot(t) { // 지금 앞쪽에 있는 주제 하나를 골라 호로 잇기
  const shown = new Set(slots.map(s => s.key));
  const cand = [...topics].filter(([k, l]) => l.length >= 3 && !shown.has(k) && l.reduce((s, i) => s + cells[i].p.z, 0) / l.length > 0.25);
  if (cand.length) slots.push({ key: cand[Math.floor(Math.random() * cand.length)][0], t0: t });
}
function pick() {
  if (!inside || drag) return -1;
  if (MW[2] > 0.5) { const hit = ray.intersectObject(bars, false)[0]; return hit ? hit.instanceId : -1; } // 막대는 실제로 맞은 막대
  let best = -1, bd = 16 * 16;
  cells.forEach((c, i) => {
    if (c.a < 0.6) return;
    world.localToWorld(sv.copy(c.p)).project(camera);
    const dx = (sv.x + 1) / 2 * viz.clientWidth - mx, dy = (1 - sv.y) / 2 * viz.clientHeight - my;
    if (dx * dx + dy * dy < bd) { bd = dx * dx + dy * dy; best = i; }
  });
  return best;
}
function place(el, p) {
  world.localToWorld(sv.copy(p)).project(camera);
  el.style.transform = `translate(${(sv.x + 1) / 2 * viz.clientWidth}px, ${(1 - sv.y) / 2 * viz.clientHeight}px)`;
}

function update(t, dt) {
  if (!drag) { vel += (BASE - vel) * Math.min(1, dt * 0.7); spin += vel * dt; }
  qG.setFromEuler(eu.set(0.25, spin, 0)); qD.setFromEuler(eu.set(-0.45, 0.12, -spin * 0.3)); // 구는 위가 살짝 보이게, 도넛은 비스듬히 놓인 접시처럼
  if (!drag) lean += -lean * Math.min(1, dt * 1.5);
  board.rotation.set(0.66, -0.35 + lean + (reduce ? 0 : Math.sin(t * 0.25) * 0.06), 0); // 위에서 비스듬히 내려다보는 판, 아주 천천히 좌우로
  board.updateMatrixWorld();
  MW.forEach((x, j) => { MW[j] = reduce ? +(j === mode) : x + ((j === mode) - x) * Math.min(1, dt * 2.2); });
  ndc.set(mx / viz.clientWidth * 2 - 1, 1 - my / viz.clientHeight * 2);
  ray.setFromCamera(ndc, camera);
  const over = inside && MW[2] > 0.01 && lray.copy(ray.ray).applyMatrix4(inv.copy(board.matrixWorld).invert()).intersectPlane(ground, near); // 판 위 마우스 자리
  slots = slots.filter(s => t - s.t0 < 7.5);
  if (!reduce && mode !== 2 && t - lastSlot > 2.4) { lastSlot = t; addSlot(t); }
  hoverId = pick();
  const hot = hoverId >= 0 ? cells[hoverId].key : null, lit = new Map(slots.map(s => [s.key, smooth(0, 1.2, t - s.t0) * (1 - smooth(6, 7.5, t - s.t0))]));
  let shown = 0;
  cells.forEach((c, i) => {
    const p = reduce ? 1 : ease((t - c.t0) / 1.6);
    c.w.forEach((x, j) => { c.w[j] = c.from[j] + ((j === mode) - c.from[j]) * p; });
    let lift = over ? Math.exp(-((c.b.x - near.x) ** 2 + (c.b.z - near.z) ** 2) / 8) * 1.2 : 0; // 마우스 근처 막대가 살짝 솟음
    if (!reduce) lift += (Math.sin(t * 0.9 - c.b.x * 0.2 - c.b.z * 0.14) * 0.5 + 0.5) * 0.25; // 가만히 있어도 지나가는 약한 물결
    c.lift = reduce ? lift : c.lift + (lift - c.lift) * Math.min(1, dt * 8);
    const h = c.b.y + c.lift, grow = smooth(0.5, 1, c.w[2]), fade = 1 - smooth(0.6, 1, c.w[2]); // 점이 윗면 자리에 닿을 즈음 막대가 자라고 점은 사라짐
    G.copy(c.g).applyQuaternion(qG); D.copy(c.d).applyQuaternion(qD); B.set(c.b.x, h, c.b.z).applyMatrix4(board.matrix);
    c.p.copy(G).multiplyScalar(c.w[0]).addScaledVector(D, c.w[1]).addScaledVector(B, c.w[2]);
    c.p.z += Math.sin(Math.PI * p) * 0.35; // 옮겨 갈 때 앞으로 살짝 나왔다 들어감
    c.a = front(G.z) * c.w[0] + 0.95 * (c.w[1] + c.w[2]);
    const g = c.key === hot ? 1 : (lit.get(c.key) || 0) * 0.45 * (1 - MW[2]);
    c.glow = reduce ? g : c.glow + (g - c.glow) * Math.min(1, dt * 6);
    col.copy(COLORS[c.lang]).lerp(WHITE, (dark ? 0.36 - c.lvl * 0.18 : 0.18 - c.lvl * 0.09) + c.glow * 0.4);
    if (i === hoverId) col.copy(PICK);
    pos.set([c.p.x, c.p.y, c.p.z], i * 3); tint.set([col.r, col.g, col.b], i * 3);
    size[i] = (6.5 + c.lvl * 2.8) * (1 + c.glow * 0.25) * (i === hoverId ? 1.45 : 1) * (0.4 + 0.6 * fade);
    alpha[i] = Math.min(1, c.a + c.glow * 0.3) * fade;
    bars.setMatrixAt(i, m4.compose(v.set(c.b.x, 0, c.b.z), q0, scl.set(0.86, Math.max(0.001, h * grow), 0.86)));
    col.copy(COLORS[c.lang]).lerp(WHITE, (dark ? 0.42 - c.lvl * 0.19 : 0.5 - c.lvl * 0.22) + c.glow * 0.25);
    if (i === hoverId) col.copy(PICK);
    bars.setColorAt(i, col);
    shown = Math.max(shown, grow);
  });
  for (const k of ["position", "tint", "size", "alpha"]) pgeo.attributes[k].needsUpdate = true;
  bars.visible = shown > 0;
  bars.instanceMatrix.needsUpdate = bars.instanceColor.needsUpdate = true;
  bars.computeBoundingSphere();

  // 호: 두 점 사이를 구 표면 위로 살짝 솟게. 뒤쪽은 옅게, 처음엔 앞에서부터 그려짐
  let n = 0;
  const arc = (key, env, grow) => {
    const l = topics.get(key), c0 = COLORS[cells[l[0]].lang];
    col.copy(c0).lerp(WHITE, dark ? 0.35 : 0);
    for (let j = 1; j < l.length && n < MAXA * SEG; j++) {
      const a = cells[l[j - 1]].p, b = cells[l[j]].p, h = a.distanceTo(b) * 0.18, la = a.length(), lb = b.length();
      for (let s = 0; s < SEG; s++) for (const e of [s / SEG, (s + 1) / SEG]) {
        v.lerpVectors(a, b, e).setLength(la + (lb - la) * e + h * Math.sin(Math.PI * e));
        apos.set([v.x, v.y, v.z], n * 3);
        acol.set([col.r, col.g, col.b, e > grow ? 0 : env * (1 - MW[2]) * (front(v.z) + (1 - front(v.z)) * (1 - MW[0]))], n * 4); n++;
      }
    }
  };
  for (const s of slots) if (s.key !== hot) arc(s.key, lit.get(s.key) * 0.55, reduce ? 1 : ease((t - s.t0) / 1.8));
  if (hot) arc(hot, 0.9, 1); // 막대 보기에서는 (1 - MW[2]) 로 꺼짐 → 같은 주제 점만 밝아짐
  ageo.setDrawRange(0, n);
  ageo.attributes.position.needsUpdate = ageo.attributes.color.needsUpdate = true;

  for (const nm of names) {
    G.copy(nm.g).applyQuaternion(qG); D.copy(nm.d).applyQuaternion(qD); B.copy(nm.b).applyMatrix4(board.matrix);
    place(nm.el, v.copy(G).multiplyScalar(MW[0]).addScaledVector(D, MW[1]).addScaledVector(B, MW[2]));
    nm.el.classList.toggle("on", MW[0] < 0.5 || G.z > 0.15); // 구에서는 앞쪽 구역만
    nm.el.classList.toggle("up", (MW[1] > 0.5 && D.y > 0.2) || (MW[2] > 0.5 && nm.back));
  }
  if (hoverId >= 0) {
    const c = cells[hoverId];
    tip.innerHTML = `<b>${c.id}</b>${LANGS[c.lang]} · ${c.topic} · ${LEVELS[c.lvl]}`;
    place(tip, c.p);
  }
  tip.classList.toggle("on", hoverId >= 0);
}

function resize() {
  const w = viz.clientWidth, h = viz.clientHeight, wide = w > 860;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  const unit = 2 * Math.tan(Math.PI / 12) * 6 / h; // 화면 1px 의 월드 길이
  const rad = wide ? Math.min(h * 0.3, w * 0.165) : h * 0.29, cx = wide ? w * 0.74 : w / 2, cy = h * (wide ? 0.44 : 0.42); // 넓으면 오른쪽 절반, 좁으면 가운데
  world.scale.setScalar(rad * unit);
  world.position.set((cx - w / 2) * unit, (h / 2 - cy) * unit, 0);
  world.updateMatrixWorld();
  points.material.uniforms.px.value = renderer.getPixelRatio() * 6 * rad / 210;
}
addEventListener("resize", resize);
resize();
setMode(0);

let visible = true, last = 0;
new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(host);
function frame() {
  if (visible && !document.hidden) {
    const t = clock.getElapsedTime(), dt = Math.min(0.05, t - last); last = t;
    if (drag || hoverId >= 0) lastSwitch = t; // 끌거나 점을 읽는 동안은 기다렸다가, 손을 떼면 8초 뒤부터 다시
    else if (t - lastSwitch > 8) setMode((mode + 1) % 3); // 구 → 도넛 → 막대를 계속 스스로 넘김
    update(t, dt);
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);
}
if (reduce) {
  const still = () => { update(4, 0); renderer.render(scene, camera); };
  still(); for (let k = 0; k < 3; k++) addSlot(1); still(); // 정지 화면에도 주제 호 몇 개
  addEventListener("resize", still); host.addEventListener("pointermove", still); tabs.addEventListener("click", () => setTimeout(still, 0));
} else frame();
