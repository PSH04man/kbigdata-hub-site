// 첫 화면: 점 구. 점 450개(문제 하나씩)가 언어별 경도 구역으로 나뉜 구를 이루고, 같은 문제들이 구슬 도넛(토러스)과 3D 막대(상자 450개)로 모양을 바꿈
// 색 = 언어, 구역 너비 = 문제 수, 위→아래(도넛은 안→밖) = 입문→종합 활용, 점·구슬 크기와 상자 높이 = 난이도, 가는 호 = 같은 주제. 글은 DOM 에 있고 이건 꾸밈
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

// 구역 안에서 u(0→1) = 쉬운→어려운 순서, 경도는 황금비로 흩어 고르게. 구는 위→아래 (넓이가 고르게)
const seen = [0, 0, 0, 0, 0], TR = 0.76, TT = 0.33, DOFF = new THREE.Vector3(0.07, -0.06, 0); // 도넛: 고리 반지름·관 반지름·자리
const cells = problems.map(([id, lang, lvl, topic]) => {
  const k = seen[lang]++, u = (k + 0.5) / perLang[lang], a = start[lang] + ((k * 0.618034) % 1) * span[lang];
  const y = 1 - 2 * u, r = Math.sqrt(1 - y * y), tv = (k % 2 ? 1 : -1) * Math.PI * (1 - u), tr = TR + TT * Math.cos(tv);
  return { id, lang, lvl, topic, key: lang + "|" + topic, w: [1, 0, 0], from: [1, 0, 0], vis: 0, sf: 0, st: 0, t0: -9, glow: 0, a: 1, lift: 0, b: new THREE.Vector3(),
    g: new THREE.Vector3(r * Math.sin(a), y, r * Math.cos(a)), d: new THREE.Vector3(tr * Math.sin(a), TT * Math.sin(tv), tr * Math.cos(a)),
    n: new THREE.Vector3(Math.cos(tv) * Math.sin(a), Math.sin(tv), Math.cos(tv) * Math.cos(a)), p: new THREE.Vector3() }; // n = 도넛 관 겉면이 향하는 쪽
});
// 3D 막대: 언어마다 가로 10칸 구역(앞줄 Java·C·Python, 뒷줄 SQL·Ubuntu), 높이 = 난이도. c.b = 판 위 막대 윗면 자리
const BG = 1.14, BLOCK = 10 * BG + 2.2, SPOT = [[-1, 0.5], [0, 0.5], [1, 0.5], [-0.5, -0.5], [0.5, -0.5]];
seen.fill(0);
for (const c of cells) { const k = seen[c.lang]++; c.b.set(SPOT[c.lang][0] * BLOCK + (k % 10 - 4.5) * BG, [0.6, 1.9, 3.4][c.lvl], SPOT[c.lang][1] * BLOCK + (4.5 - Math.floor(k / 10)) * BG); } // 세 단계가 한눈에 갈리게 높이 차를 크게, 앞은 낮고 뒤로 갈수록 높아 가려지지 않음
const box = new THREE.BoxGeometry(1, 1, 1);
box.translate(0, 0.5, 0); // 바닥에서 위로 자라게
const py = box.attributes.position, shade = [];
for (let j = 0; j < py.count; j++) { const y = 0.5 + 0.5 * py.getY(j); shade.push(y, y, y); } // 옆면은 아래가 어둡고 위로 밝게, 윗면이 가장 밝음 (instanceColor 와 곱해짐)
box.setAttribute("color", new THREE.Float32BufferAttribute(shade, 3));
const bars = new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0.02, vertexColors: true }), N);
bars.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
const board = new THREE.Group();
board.scale.setScalar(0.0465); board.position.set(-0.27, -0.25, 1.5); // 카메라 쪽으로 당겨 원근감을 키우고 크기는 그만큼 줄임
// 구역마다 얇은 바닥판과 그 아래 번진 그림자 → 땅에 서 있게
const sh = document.createElement("canvas"), sx = sh.getContext("2d");
sh.width = sh.height = 128; sx.filter = "blur(12px)"; sx.fillStyle = "#000"; sx.fillRect(30, 30, 68, 68);
const plateMat = new THREE.MeshStandardMaterial({ color: dark ? 0x4a6ab0 : 0xffffff, roughness: 0.9, transparent: true, opacity: 0, depthWrite: false });
const shadowMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sh), transparent: true, opacity: 0, depthWrite: false });
LANGS.forEach((n, l) => {
  const rows = perLang[l] / 10, wx = 10 * BG + 0.9, wz = rows * BG + 0.9, x = SPOT[l][0] * BLOCK, z = SPOT[l][1] * BLOCK + (10 - rows) / 2 * BG;
  const plate = new THREE.Mesh(new THREE.BoxGeometry(wx, 0.18, wz), plateMat), shadow = new THREE.Mesh(new THREE.PlaneGeometry(wx * 1.9, wz * 1.9), shadowMat);
  plate.position.set(x, -0.1, z); shadow.position.set(x + 0.8, -0.25, z - 0.6); shadow.rotation.x = -Math.PI / 2;
  shadow.renderOrder = -2; plate.renderOrder = -1;
  board.add(shadow, plate);
});
board.add(bars); world.add(board);
const topics = new Map();
cells.forEach((c, i) => { if (!topics.has(c.key)) topics.set(c.key, []); topics.get(c.key).push(i); });
for (const list of topics.values()) list.sort((a, b) => (cells[a].id < cells[b].id ? -1 : 1)); // 호는 번호 순으로 이어짐

// 점: 가장자리가 부드러운 원. 크기는 화면 픽셀 기준
const pos = new Float32Array(N * 3), tint = new Float32Array(N * 3), size = new Float32Array(N), alpha = new Float32Array(N), ball = new Float32Array(N);
const pgeo = new THREE.BufferGeometry();
pgeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
pgeo.setAttribute("tint", new THREE.BufferAttribute(tint, 3));
pgeo.setAttribute("size", new THREE.BufferAttribute(size, 1));
pgeo.setAttribute("alpha", new THREE.BufferAttribute(alpha, 1));
pgeo.setAttribute("ball", new THREE.BufferAttribute(ball, 1));
const order = new Uint16Array(N).map((_, i) => i), depth = new Float32Array(N); // 그리는 순서: 매 프레임 먼 구슬부터 (반투명 뒤쪽 구슬이 앞 구슬을 가리지 않게)
pgeo.setIndex(new THREE.BufferAttribute(order, 1));
const points = new THREE.Points(pgeo, new THREE.ShaderMaterial({
  uniforms: { px: { value: 1 } }, transparent: true, depthWrite: false,
  vertexShader: `attribute vec3 tint; attribute float size, alpha, ball; uniform float px; varying vec3 vC; varying float vA, vB;
    void main() { vC = tint; vA = alpha; vB = ball; vec4 mv = modelViewMatrix * vec4(position, 1.); gl_PointSize = size * px / -mv.z; gl_Position = projectionMatrix * mv; }`,
  // 구슬(vB=1)은 원 안에서 구 법선을 만들어 왼쪽 위 빛으로 밝은 면·어두운 면·작은 반사광을 넣음
  fragmentShader: `varying vec3 vC; varying float vA, vB;
    void main() { vec2 q = (gl_PointCoord - .5) * 2.; float d = length(q);
      float a = vA * (1. - smoothstep(mix(.55, .9, vB), 1., d)); if (a < .01) discard;
      vec3 n = vec3(q.x, -q.y, sqrt(max(0., 1. - d * d))), L = normalize(vec3(-.45, .6, .66));
      float dif = max(dot(n, L), 0.), spec = pow(max(dot(reflect(-L, n), vec3(0., 0., 1.)), 0.), 28.);
      gl_FragColor = vec4(mix(vC, vC * (.68 + .46 * dif) + spec * .5, vB), a); // 어두운 면도 제 색이 남게(가장자리가 검게 죽지 않게)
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
  return { el, g: new THREE.Vector3(Math.sin(am), -0.88, Math.cos(am)), am, back: SPOT[l][1] < 0,
    b: new THREE.Vector3(SPOT[l][0] * BLOCK, SPOT[l][1] < 0 ? 3.6 : 0, SPOT[l][1] * BLOCK + (10 - perLang[l] / 10) / 2 * BG + (SPOT[l][1] < 0 ? -1 : 1) * (perLang[l] / 20 * BG + 0.9)) }; // 구는 남극 아래 고리, 도넛은 조각 바깥, 막대는 앞줄 구역 앞·뒷줄 구역 뒤
});
const tip = document.createElement("span");
tip.className = "viz-tip"; viz.append(tip);
const tabs = document.createElement("div");
tabs.className = "viz-tabs";
tabs.innerHTML = ["구", "도넛", "막대"].map((n, k) => `<button type="button" data-k="${k}">${n}</button>`).join("");
host.append(tabs);
// 막대 보기에서 자동으로 밝히는 주제의 글 (두 개를 번갈아 써서 넘어갈 때 겹쳐 사라지고 나타남)
const flags = [0, 1].map(() => {
  const el = document.createElement("span");
  el.innerHTML = `<span style="transform:translate(-50%,-135%);padding:5px 11px;border-radius:8px;font-size:12px;line-height:1.4;color:${dark ? "#c5cfe3" : "#4e5968"};background:${dark ? "rgba(11,23,57,.72)" : "rgba(255,255,255,.88)"};box-shadow:0 4px 14px rgba(11,23,57,${dark ? ".35" : ".12"})"></span>`;
  el.style.opacity = 0; viz.append(el); return el;
});
const LEGEND = ["점 1개 = 문제 1개 · 크기 = 난이도 · 선 = 같은 주제", "구슬 1개 = 문제 1개 · 크기 = 난이도 · 안→밖 = 입문→종합 활용", "막대 1개 = 문제 1개 · 높이 = 난이도"];

const clock = new THREE.Clock();
let mode = 0, lastSwitch = 0, lean = 0;
const MW = [1, 0, 0]; // 이름표·호가 따라가는 보기별 비중
// 글·탭을 바꿀 때 View Transitions 로 이어서 움직임 (안 되는 브라우저·움직임 줄이기·첫 그리기는 바로 바꿈)
let booted = false;
const swap = (fn, what) => { if (booted && !reduce && document.startViewTransition && !document.hidden) { document.documentElement.dataset.vt = what; document.startViewTransition(fn); } else fn(); }; // what = 이번에 바뀌는 것만 이름을 받음
function setMode(k) {
  mode = k;
  const t = clock.getElapsedTime();
  const diag = k === 2 || MW[2] > 0.5; // 막대로 들어가거나 막대에서 나올 때는 앞 왼쪽 모서리에서 대각선 물결로, 나머지는 고리를 따라 언어 순서로
  cells.forEach((c, i) => { c.from = [...c.w]; c.sf = c.vis; c.st = +(k === 2); c.t0 = t + (diag ? (c.b.x + 20 - c.b.z + 14) / 68 * 0.9 : (i / N) * 0.7); });
  swap(() => {
    for (const b of tabs.children) b.setAttribute("aria-pressed", b.dataset.k == k);
    document.querySelector(".legend").innerHTML = `<span>${LEGEND[k]}</span>` +
      LANGS.map((n, l) => `<span><i style="background:${HEX[l]};border-radius:50%"></i>${n}</span>`).join("");
  }, "mode");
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
const col = new THREE.Color(), WHITE = new THREE.Color("#ffffff"), DIM = new THREE.Color("#33456f"), PICK = new THREE.Color(dark ? "#ffffff" : "#0b1739");
let slots = [], lastSlot = -9, tslots = [], lastT = -9, tLang = 0, flagN = 0, calm = 0;
function addTopic(t) { // 막대 보기: 언어를 돌아가며 문제 3개 이상인 주제 하나
  for (let tries = 0; tries < 5; tries++) {
    const l = tLang++ % 5, cand = [...topics].filter(([k, list]) => cells[list[0]].lang === l && list.length >= 3);
    if (!cand.length) continue;
    const [key, list] = cand[Math.floor(Math.random() * cand.length)], el = flags[flagN++ % 2];
    el.firstChild.innerHTML = `<i style="display:inline-block;width:7px;height:7px;margin-right:6px;border-radius:50%;vertical-align:1px;background:${HEX[l]}"></i><b style="color:${dark ? "#fff" : "#191f28"}">${LANGS[l]} · ${cells[list[0]].topic}</b> · ${list.length}문제`;
    return tslots.push({ key, list, el, t0: reduce ? t - 1.2 : t });
  }
}

function addSlot(t) { // 지금 앞쪽에 있는 주제 하나를 골라 호로 잇기
  const shown = new Set(slots.map(s => s.key));
  const cand = [...topics].filter(([k, l]) => l.length >= 3 && !shown.has(k) && l.reduce((s, i) => s + cells[i].p.z, 0) / l.length > 0.25);
  if (cand.length) slots.push({ key: cand[Math.floor(Math.random() * cand.length)][0], t0: t });
}
function pick() {
  if (!inside || drag) return -1;
  if (MW[2] > 0.5) { const hit = ray.intersectObject(bars, false)[0]; return hit ? hit.instanceId : -1; } // 막대는 실제로 맞은 상자
  let best = -1, bk = Infinity;
  cells.forEach((c, i) => {
    if (c.a < 0.6) return;
    world.localToWorld(sv.copy(c.p)).project(camera);
    const dx = (sv.x + 1) / 2 * viz.clientWidth - mx, dy = (1 - sv.y) / 2 * viz.clientHeight - my, d2 = dx * dx + dy * dy, key = MW[1] > 0.5 ? sv.z : d2; // 도넛은 16px 안에서 가장 앞쪽 구슬
    if (d2 < 256 && key < bk) { bk = key; best = i; }
  });
  return best;
}
function place(el, p) {
  world.localToWorld(sv.copy(p)).project(camera);
  el.style.transform = `translate(${(sv.x + 1) / 2 * viz.clientWidth}px, ${(1 - sv.y) / 2 * viz.clientHeight}px)`;
}

// 내 저장소로 불 켜기: 공개 저장소의 폴더 이름(JAVA-030. 제목)에서 문제 번호를 찾아 그 점만 밝힘. 나머지는 꺼진 점
const solved = new Set(), byId = new Map(cells.map((c, i) => [c.id.toUpperCase(), i]));
let mineOn = 0, mineW = 0; // 켜기 모드(0/1)와 그쪽으로 부드럽게 따라가는 비중
const form = document.querySelector(".mine"), msg = form?.querySelector(".mine-msg");
const kick = () => { if (reduce) { update(4, 0); renderer.render(scene, camera); } };
function light(ids, repo) {
  solved.clear();
  const t = clock.getElapsedTime(), order = [...ids].map(id => byId.get(id)).filter(i => i !== undefined).sort((a, b) => a - b);
  order.forEach((i, k) => { solved.add(i); cells[i].t1 = t + 0.4 + k * Math.min(0.035, 2.4 / order.length); }); // 번호 순으로 차례차례 켜짐
  mineOn = 1;
  const per = LANGS.map((n, l) => `${n} ${order.filter(i => cells[i].lang === l).length}`).join(" · ");
  swap(() => { msg.innerHTML = repo ? `<b>${order.length}</b> / ${N} 풀었어요 · ${per}` : `아직 켜진 점이 없어요. 풀 때마다 하나씩 켜져요.`; }, "mine");
  kick();
}
async function loadRepo(text) {
  const repo = String(text || "").trim().replace(/^(https?:\/\/)?(www\.)?github\.com\//i, "").replace(/^\/+|\/+$/g, "").replace(/\.git$/i, "");
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) { msg.textContent = "아이디/저장소 형식으로 넣어 주세요."; return; }
  msg.textContent = "저장소를 읽는 중…";
  const get = async u => { const r = await fetch("https://api.github.com/repos/" + u, { headers: { Accept: "application/vnd.github+json" } }); if (!r.ok) throw r.status; return r.json(); };
  try {
    const info = await get(repo), tree = await get(`${repo}/git/trees/${encodeURIComponent(info.default_branch)}?recursive=1`);
    const ids = new Set();
    for (const { path } of tree.tree) for (const m of path.matchAll(/(?:^|\/)((?:JAVA|C|PY|SQL|LINUX)-\d{3})(?=[. /]|$)/gi)) ids.add(m[1].toUpperCase());
    light(ids, repo);
    if (tree.truncated) setTimeout(() => { msg.innerHTML += " (저장소가 커서 일부만 읽었어요)"; }, 600); // 전환이 끝난 뒤 덧붙임
    history.replaceState(null, "", "?repo=" + repo);
  } catch (e) {
    msg.textContent = e === 404 ? "저장소를 못 찾았어요. 공개 저장소만 읽을 수 있어요." : e === 403 || e === 429 ? "GitHub 조회 한도(1시간 60번)를 넘었어요. 잠시 뒤 다시 해 주세요." : "불러오지 못했어요. 주소를 확인해 주세요.";
  }
}
form?.addEventListener("submit", e => { e.preventDefault(); loadRepo(form.elements.repo.value); });
form?.addEventListener("reset", () => { mineOn = 0; msg.textContent = ""; history.replaceState(null, "", location.pathname); setTimeout(kick, 0); });

function update(t, dt) {
  mineW = reduce ? mineOn : mineW + (mineOn - mineW) * Math.min(1, dt * 2);
  if (!drag) { vel += (BASE - vel) * Math.min(1, dt * 0.7); spin += vel * dt; }
  qG.setFromEuler(eu.set(0.25, spin, 0)); // 구는 위가 살짝 보이게
  qD.setFromEuler(eu.set(0.62, spin * 0.5, 0)); // 도넛은 관 두께가 읽히게 비스듬히 놓고 자기 축으로 천천히 돎
  if (!drag) lean += -lean * Math.min(1, dt * 1.5);
  board.rotation.set(0.5, -0.35 + lean + (reduce ? 0 : Math.sin(t * 0.25) * 0.06), 0); // 위에서 비스듬히 내려다보는 판, 아주 천천히 좌우로
  board.updateMatrixWorld();
  MW.forEach((x, j) => { MW[j] = reduce ? +(j === mode) : x + ((j === mode) - x) * Math.min(1, dt * 2.2); });
  ndc.set(mx / viz.clientWidth * 2 - 1, 1 - my / viz.clientHeight * 2);
  ray.setFromCamera(ndc, camera);
  const over = inside && MW[2] > 0.01 && lray.copy(ray.ray).applyMatrix4(inv.copy(board.matrixWorld).invert()).intersectPlane(ground, near); // 판 위 마우스 자리
  slots = slots.filter(s => t - s.t0 < 7.5);
  if (!reduce && mode === 0 && t - lastSwitch > 2.2 && t - lastSlot > 2.4) { lastSlot = t; addSlot(t); }
  hoverId = pick();
  const hot = hoverId >= 0 ? cells[hoverId].key : null, lit = new Map(slots.map(s => [s.key, smooth(0, 1.2, t - s.t0) * (1 - smooth(6, 7.5, t - s.t0))]));
  calm = reduce ? +(hoverId >= 0) : calm + ((hoverId >= 0) - calm) * Math.min(1, dt * 6); // 마우스를 올린 동안 자동 강조는 물러남
  tslots = tslots.filter(s => t - s.t0 < 3.2);
  if (mode === 2 && MW[2] > 0.9 && hoverId < 0 && (reduce ? !tslots.length : t - lastT > 2.6)) { lastT = t; addTopic(t); }
  for (const s of tslots) s.env = smooth(0, 0.7, t - s.t0) * (1 - smooth(2.4, 3.2, t - s.t0)) * (1 - calm) * MW[2];
  const tlit = new Map(tslots.map(s => [s.key, s.env])), tmax = Math.max(0, ...tslots.map(s => s.env));
  let shown = 0, onBoard = 0;
  cells.forEach((c, i) => {
    // 상자에서 나갈 땐 상자가 먼저 가라앉고 점이 날아감, 상자로 들어갈 땐 점이 먼저 자리 잡고 상자가 자람 (세 전환이 같은 결)
    const p = reduce ? 1 : Math.min(Math.max((t - c.t0) / 1.6, 0), 1), leave = c.sf > c.st, enter = c.sf < c.st;
    const pp = ease(leave ? (p - 0.25) / 0.75 : enter ? p / 0.75 : p);
    c.vis = c.sf + (c.st - c.sf) * (leave ? smooth(0, 0.4, p) : enter ? smooth(0.6, 1, p) : 1);
    c.w.forEach((x, j) => { c.w[j] = c.from[j] + ((j === mode) - c.from[j]) * pp; });
    let lift = over ? Math.exp(-((c.b.x - near.x) ** 2 + (c.b.z - near.z) ** 2) / 8) * 1.2 : 0; // 마우스 근처 막대가 살짝 솟음
    if (!reduce) lift += (Math.sin(t * 0.9 - c.b.x * 0.2 - c.b.z * 0.14) * 0.5 + 0.5) * 0.25; // 가만히 있어도 지나가는 약한 물결
    const tg = tlit.get(c.key) || 0;
    lift += tg * 0.9;
    c.lift = reduce ? lift : c.lift + (lift - c.lift) * Math.min(1, dt * 8);
    const h = c.b.y + c.lift, grow = c.vis, fade = 1 - smooth(0.4, 1, grow); // 점은 상자 윗면 자리에서 나타나고 사라짐
    G.copy(c.g).applyQuaternion(qG); D.copy(c.d).applyQuaternion(qD).add(DOFF); B.set(c.b.x, h, c.b.z).applyMatrix4(board.matrix);
    c.p.copy(G).multiplyScalar(c.w[0]).addScaledVector(D, c.w[1]).addScaledVector(B, c.w[2]);
    c.p.z += Math.sin(Math.PI * pp) * 0.35; // 옮겨 갈 때 앞으로 살짝 나왔다 들어감
    c.a = front(G.z) * c.w[0] + c.w[1] * (0.14 + 0.86 * smooth(-0.3, 0.12, v.copy(c.n).applyQuaternion(qD).z)) + 0.95 * c.w[2]; // 구와 도넛 모두 뒤쪽 구슬은 옅게 남김
    const g = c.key === hot ? 1 : (lit.get(c.key) || 0) * 0.45 * (1 - MW[2]);
    c.glow = reduce ? g : c.glow + (g - c.glow) * Math.min(1, dt * 6);
    col.copy(COLORS[c.lang]).lerp(WHITE, (dark ? 0.36 - c.lvl * 0.18 : 0.18 - c.lvl * 0.09) + c.glow * 0.4);
    col.multiplyScalar(1 - c.w[1] * 0.45 * (1 - smooth(-0.9, 0.7, D.z))); // 도넛 뒤쪽 구슬은 어둡게
    const on = solved.has(i) ? (reduce ? 1 : smooth(0, 0.5, t - c.t1)) : 0, off = mineW * (1 - on); // off = 꺼진 정도
    const pop = solved.has(i) && !reduce ? Math.sin(Math.PI * Math.min(Math.max((t - c.t1) / 0.7, 0), 1)) : 0; // 켜질 때 한 번 톡
    col.lerp(DIM, off * 0.8).lerp(WHITE, pop * 0.5);
    if (i === hoverId) col.copy(PICK);
    pos.set([c.p.x, c.p.y, c.p.z], i * 3); tint.set([col.r, col.g, col.b], i * 3); ball[i] = c.w[0] + c.w[1]; // 구와 도넛은 빛 받는 구슬, 막대로 갈 땐 납작한 점
    size[i] = (6.5 + c.lvl * 2.8) * (1 + c.w[0] * 0.3 + c.w[1] * 0.75) * (1 + c.glow * 0.25) * (i === hoverId ? 1.45 : 1) * (0.4 + 0.6 * fade) * (1 - off * 0.3) * (1 + pop * 0.9);
    alpha[i] = Math.min(1, c.a + c.glow * 0.3) * fade * (1 - off * 0.55);
    const foot = 0.86 * Math.min(1, grow * 6); // 다 가라앉은 상자는 바닥 자국도 남기지 않게
    bars.setMatrixAt(i, m4.compose(v.set(c.b.x, 0, c.b.z), q0, scl.set(foot, Math.max(0.001, h * grow * (1 - off * 0.75) * (1 + pop * 0.3)), foot))); // 안 푼 문제는 낮게 깔림
    onBoard += grow / N;
    col.copy(COLORS[c.lang]).lerp(WHITE, (dark ? 0.42 - c.lvl * 0.19 : 0.5 - c.lvl * 0.22) + c.glow * 0.25 + tg * 0.3);
    col.multiplyScalar((0.74 + 0.26 * smooth(-12, 12, c.b.z)) * (1 - tmax * 0.22 * (1 - tg))); // 뒤쪽 구역은 살짝 어둡게, 강조 중엔 나머지를 조금 낮춤
    col.lerp(DIM, off * 0.75).lerp(WHITE, pop * 0.4);
    if (i === hoverId) col.copy(PICK);
    bars.setColorAt(i, col);
    shown = Math.max(shown, grow);
  });
  for (const k of ["position", "tint", "size", "alpha", "ball"]) pgeo.attributes[k].needsUpdate = true;
  const m = world.matrixWorld.elements; cells.forEach((c, i) => { depth[i] = m[2] * c.p.x + m[6] * c.p.y + m[10] * c.p.z; });
  order.sort((x, y) => depth[x] - depth[y]); pgeo.index.needsUpdate = true; // 먼 것부터 그려 반투명이 맞게 겹침
  bars.visible = shown > 0;
  plateMat.opacity = onBoard * (dark ? 0.32 : 0.6); shadowMat.opacity = onBoard * (dark ? 0.5 : 0.16); // 바닥판은 그 위에 선 상자 양만큼
  flags.forEach(el => { el.style.opacity = 0; });
  for (const s of tslots) { // 주제 무리 위 가운데
    v.set(0, -9, 0); let x = 0, z = 0;
    for (const i of s.list) { x += cells[i].p.x; z += cells[i].p.z; v.y = Math.max(v.y, cells[i].p.y); }
    place(s.el, v.set(x / s.list.length, v.y, z / s.list.length)); s.el.style.opacity = s.env;
  }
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
        acol.set([col.r, col.g, col.b, e > grow ? 0 : env * MW[0] * front(v.z)], n * 4); n++;
      }
    }
  };
  for (const s of slots) if (s.key !== hot) arc(s.key, lit.get(s.key) * 0.55 * (1 - mineW * 0.8),reduce ? 1 : ease((t - s.t0) / 1.8));
  if (hot) arc(hot, 0.9, 1); // 도넛·막대에서는 MW[0] 으로 꺼짐 → 같은 주제 구슬·상자만 밝아짐
  ageo.setDrawRange(0, n);
  ageo.attributes.position.needsUpdate = ageo.attributes.color.needsUpdate = true;

  const capped = new Set(tslots.filter(s => s.env > 0.3).map(s => cells[s.list[0]].lang)); // 주제 글이 떠 있는 언어
  names.forEach((nm, l) => {
    G.copy(nm.g).applyQuaternion(qG); B.copy(nm.b).applyMatrix4(board.matrix);
    const back = D.set(Math.sin(nm.am) * 1.24, 0, Math.cos(nm.am) * 1.24).applyQuaternion(qD).z < 0;
    if (back) D.set(Math.sin(nm.am) * 1.24, 0.3, Math.cos(nm.am) * 1.24).applyQuaternion(qD); // 고리 뒤쪽 이름표는 관 위로
    D.add(DOFF);
    place(nm.el, v.copy(G).multiplyScalar(MW[0]).addScaledVector(D, MW[1]).addScaledVector(B, MW[2]));
    nm.el.classList.toggle("on", (MW[0] < 0.5 || G.z > 0.15) && !(nm.back && capped.has(l))); // 구에서는 앞쪽 구역만. 뒷줄 이름표는 주제 글과 겹쳐서 그동안 숨김(글에 언어 이름이 들어 있음)
    nm.el.classList.toggle("up", (MW[1] > 0.5 && back) || (MW[2] > 0.5 && nm.back));
  });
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
booted = true;
{ const q = new URLSearchParams(location.search); // 기본은 전부 켜진 구. 저장소를 넣었을 때만 푼 문제만 남김
  if (q.get("repo")) { form.elements.repo.value = q.get("repo"); loadRepo(q.get("repo")); } }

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
