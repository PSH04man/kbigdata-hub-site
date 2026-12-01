// 페이지 전체 배경: 옅은 점 격자가 천천히 물결치고, 마우스를 따라 점이 밀려나며 빛남 (흰 바탕도 살아 있게)
// 페이지의 다른 스크립트와 이름이 겹치지 않게 블록 안에
{
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const cv = document.createElement("canvas");
cv.className = "bg-dots"; cv.setAttribute("aria-hidden", "true");
document.body.prepend(cv);
const g = cv.getContext("2d");
const STEP = 30;
let W = 0, H = 0, dpr = 1, mx = -1e4, my = -1e4, trail = [];

function resize() {
  dpr = Math.min(devicePixelRatio, 2); W = innerWidth; H = innerHeight;
  cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
}
addEventListener("resize", resize);
resize();
addEventListener("pointermove", e => {
  mx = e.clientX; my = e.clientY;
  const now = performance.now();
  if (!trail.length || now - trail[trail.length - 1].t > 40) trail.push({ x: mx, y: my, t: now });
  if (trail.length > 24) trail.shift();
}, { passive: true });
document.addEventListener("pointerleave", () => { mx = my = -1e4; });

function draw(now) {
  g.clearRect(0, 0, W, H);
  const t = now / 1000, oy = scrollY % STEP; // 스크롤하면 점도 같이 움직임
  while (trail.length && now - trail[0].t > 1400) trail.shift();
  for (let y = -oy; y < H + STEP; y += STEP) for (let x = (W % STEP) / 2; x < W; x += STEP) {
    let dx = 0, dy = 0, glow = 0;
    const idle = Math.sin(t * 0.9 + x * 0.012 + (y + scrollY) * 0.018) * 0.5 + 0.5; // 가만히 있어도 천천히 물결
    const ddx = x - mx, ddy = y - my, d2 = ddx * ddx + ddy * ddy;
    if (d2 < 200 * 200) { const d = Math.sqrt(d2) || 1, f = Math.exp(-d2 / 9000); dx += ddx / d * f * 16; dy += ddy / d * f * 16; glow += f; }
    for (const p of trail) { // 마우스가 지나간 자리에서 퍼지는 고리
      const age = (now - p.t) / 1000, ex = x - p.x, ey = y - p.y, d = Math.hypot(ex, ey);
      const band = Math.exp(-((d - age * 260) ** 2) / 700) * (1 - age / 1.4);
      if (band > 0.02) { dx += ex / (d || 1) * band * 7; dy += ey / (d || 1) * band * 7; glow += band * 0.7; }
    }
    glow = Math.min(glow, 1);
    const r = 1.1 + idle * 0.5 + glow * 2.2;
    g.fillStyle = glow > 0.05 ? `rgba(57,198,232,${0.25 + glow * 0.6})` : `rgba(140,155,180,${0.18 + idle * 0.14})`;
    g.beginPath(); g.arc(x + dx, y + dy, r, 0, 6.283); g.fill();
  }
  if (!reduce && !document.hidden) requestAnimationFrame(draw);
}
requestAnimationFrame(draw);
document.addEventListener("visibilitychange", () => { if (!document.hidden && !reduce) requestAnimationFrame(draw); });
}
