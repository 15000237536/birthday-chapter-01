/* The illustrated shooting star used by the chapter 01 -> 02 transition.
   Style after a hand-drawn comet: a cream ribbon tail with ink speed lines, gold glitter,
   ink sparkles inside the tail, cream sparkles around it, a tail end that breaks into flakes,
   and a bright head with an ink starburst.
   LUComet.draw(ctx, pts, { scale, alpha, t, seed })   pts[0] = head, then back along the path. */
(function () {
  "use strict";
  const TAU = Math.PI * 2;
  function rng(seed) {
    return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const cache = {};
  function deco(seed) {
    if (cache[seed]) return cache[seed];
    const r = rng(seed);
    const d = {
      glitter: Array.from({ length: 190 }, () => ({ s: r(), o: (r() - 0.5) * 0.95, z: 0.5 + r() * 1.2, gold: r() < 0.6 })),
      ink: Array.from({ length: 14 }, () => ({ s: 0.12 + r() * 0.75, o: (r() - 0.5) * 0.7, z: 0.6 + r() * 0.8, rot: r() * 0.6, eight: r() < 0.35 })),
      out: Array.from({ length: 16 }, () => ({ s: 0.05 + r() * 1.0, o: (r() < 0.5 ? -1 : 1) * (0.7 + r() * 0.9), z: 0.5 + r() * 1.0, ph: r() * TAU })),
      lines: [-0.36, -0.2, -0.06, 0.08, 0.22, 0.36].map((o) => ({ o, len: 0.35 + r() * 0.45 })),
      flakes: Array.from({ length: 22 }, () => ({ s: 0.8 + r() * 0.3, o: (r() - 0.5) * 1.4, z: 0.6 + r() * 1.2, rot: r() * TAU, ph: r() * TAU })),
      rays: Array.from({ length: 11 }, (_, i) => ({ a: (i / 11) * TAU + r() * 0.3, l: 0.6 + r() * 0.9 })),
    };
    cache[seed] = d;
    return d;
  }
  function star4(c, x, y, R, rot, fill, stroke, lw) {
    c.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = rot + (i * Math.PI) / 4;
      const rr = i % 2 ? R * 0.22 : R;
      const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
      if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
    }
    c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 1; c.stroke(); }
  }
  function star8(c, x, y, R, rot, fill) {
    c.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = rot + (i * Math.PI) / 8;
      const rr = i % 2 ? R * 0.18 : (i % 4 ? R * 0.55 : R);
      const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
      if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
    }
    c.closePath(); c.fillStyle = fill; c.fill();
  }
  // geometry of the tail: position, normal and width at a fraction s (0 = head, 1 = tail end)
  function frame(pts, W) {
    const n = pts.length;
    const cum = [0];
    for (let i = 1; i < n; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const total = cum[n - 1] || 1;
    return {
      total,
      at(s) {
        const d = Math.max(0, Math.min(1, s)) * total;
        let i = 1; while (i < n - 1 && cum[i] < d) i++;
        const a = pts[i - 1], b = pts[i];
        const seg = cum[i] - cum[i - 1] || 1, f = (d - cum[i - 1]) / seg;
        const tx = (b[0] - a[0]) / seg, ty = (b[1] - a[1]) / seg;
        const w = W * (0.06 + 0.94 * Math.pow(Math.max(0, Math.min(1, s)), 0.55));
        return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, nx: -ty, ny: tx, w };
      },
    };
  }
  function draw(c, pts, opt = {}) {
    if (!pts || pts.length < 2) return;
    const k = opt.scale || 1, A = opt.alpha == null ? 1 : opt.alpha, t = opt.t || 0;
    const d = deco(opt.seed || 7);
    const W = (opt.width || 62) * k;
    const F = frame(pts, W);
    if (F.total < 2) { head(c, pts[0], k, A, t, d); return; }
    const N = 36;
    // ribbon
    const left = [], right = [];
    for (let i = 0; i <= N; i++) {
      const s = i / N, p = F.at(s), wob = 1 + 0.08 * Math.sin(s * 18 + t * 3);
      const hw = (p.w / 2) * wob * (s > 0.82 ? 1 - (s - 0.82) * 2.2 : 1);
      left.push([p.x + p.nx * hw, p.y + p.ny * hw]); right.push([p.x - p.nx * hw, p.y - p.ny * hw]);
    }
    const h = pts[0], e = F.at(1);
    const g = c.createLinearGradient(h[0], h[1], e.x, e.y);
    g.addColorStop(0, `rgba(255,250,236,${0.98 * A})`); g.addColorStop(0.5, `rgba(246,236,206,${0.86 * A})`); g.addColorStop(1, `rgba(236,222,186,${0.22 * A})`);
    c.save();
    c.beginPath(); c.moveTo(left[0][0], left[0][1]);
    for (const q of left) c.lineTo(q[0], q[1]);
    for (let i = right.length - 1; i >= 0; i--) c.lineTo(right[i][0], right[i][1]);
    c.closePath(); c.fillStyle = g; c.fill();
    // ink edges near the head
    c.lineCap = "round"; c.lineJoin = "round";
    for (const side of [left, right]) {
      c.beginPath();
      const m = Math.round(N * 0.62);
      for (let i = 0; i <= m; i++) { if (i === 0) c.moveTo(side[i][0], side[i][1]); else c.lineTo(side[i][0], side[i][1]); }
      c.strokeStyle = `rgba(36,28,30,${0.55 * A})`; c.lineWidth = 1.1 * k; c.stroke();
    }
    // ink speed lines converging on the head
    for (const L of d.lines) {
      c.beginPath();
      const m = Math.round(N * L.len);
      for (let i = 0; i <= m; i++) {
        const s = i / N, p = F.at(s);
        const x = p.x + p.nx * p.w * L.o, y = p.y + p.ny * p.w * L.o;
        if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.strokeStyle = `rgba(40,30,30,${0.6 * A})`; c.lineWidth = 0.9 * k; c.stroke();
    }
    // glitter streaming back along the tail
    for (const q of d.glitter) {
      const s = (q.s + t * 0.25) % 1;
      if (s < 0.08) continue;
      const p = F.at(s);
      const x = p.x + p.nx * p.w * q.o, y = p.y + p.ny * p.w * q.o;
      const a = A * (s < 0.85 ? 1 : 1 - (s - 0.85) / 0.15);
      c.fillStyle = q.gold ? `rgba(212,170,82,${(0.85 * a).toFixed(3)})` : `rgba(255,248,226,${(0.9 * a).toFixed(3)})`;
      c.beginPath(); c.arc(x, y, q.z * k * (0.6 + s * 0.8), 0, TAU); c.fill();
    }
    // ink sparkles inside the tail
    for (const q of d.ink) {
      const s = (q.s + t * 0.08) % 0.95;
      const p = F.at(s);
      const x = p.x + p.nx * p.w * q.o, y = p.y + p.ny * p.w * q.o;
      const R = q.z * 9 * k * (0.6 + s);
      const tw = 0.8 + 0.2 * Math.sin(t * 6 + q.rot * 10);
      if (q.eight) star8(c, x, y, R * tw, q.rot, `rgba(30,24,28,${0.85 * A})`);
      else star4(c, x, y, R * tw, q.rot, `rgba(30,24,28,${0.85 * A})`);
    }
    // cream sparkles around the tail
    for (const q of d.out) {
      const s = q.s % 1.05;
      const p = F.at(Math.min(1, s));
      const x = p.x + p.nx * (p.w * 0.5 + 10 * k) * q.o, y = p.y + p.ny * (p.w * 0.5 + 10 * k) * q.o;
      const tw = Math.max(0, Math.sin(t * 4 + q.ph));
      const R = q.z * 10 * k * (0.5 + 0.7 * tw);
      star4(c, x, y, R, 0, `rgba(255,240,200,${(A * (0.35 + 0.65 * tw)).toFixed(3)})`, `rgba(40,30,30,${(0.5 * A).toFixed(3)})`, 0.6 * k);
    }
    // the tail end breaks into flakes
    for (const q of d.flakes) {
      const s = q.s + Math.sin(t * 2 + q.ph) * 0.02;
      const p = F.at(Math.min(1, s)), over = Math.max(0, s - 1);
      const x = p.x + p.nx * p.w * q.o * 0.6 - (pts[0][0] - p.x) * over * 0.4, y = p.y + p.ny * p.w * q.o * 0.6 - (pts[0][1] - p.y) * over * 0.4;
      const R = q.z * 4 * k;
      c.save(); c.translate(x, y); c.rotate(q.rot + t);
      c.fillStyle = `rgba(246,234,204,${(0.75 * A * (1 - Math.min(1, over * 3))).toFixed(3)})`;
      c.beginPath(); c.moveTo(-R, -R * 0.4); c.lineTo(R * 0.8, -R * 0.7); c.lineTo(R, R * 0.5); c.lineTo(-R * 0.3, R * 0.8); c.closePath(); c.fill();
      c.restore();
    }
    c.restore();
    head(c, pts[0], k, A, t, d);
  }
  function head(c, p, k, A, t, d) {
    const [x, y] = p;
    c.save();
    const R = 38 * k;
    const g = c.createRadialGradient(x, y, 0, x, y, R);
    g.addColorStop(0, `rgba(255,255,248,${A})`); g.addColorStop(0.25, `rgba(255,240,196,${0.9 * A})`);
    g.addColorStop(0.6, `rgba(244,204,120,${0.35 * A})`); g.addColorStop(1, "rgba(240,196,110,0)");
    c.fillStyle = g; c.beginPath(); c.arc(x, y, R, 0, TAU); c.fill();
    // ink starburst
    c.lineCap = "round";
    for (const ray of d.rays) {
      const a = ray.a + t * 0.6, L = R * ray.l * (0.9 + 0.1 * Math.sin(t * 9 + ray.a * 5));
      c.strokeStyle = `rgba(40,30,30,${0.7 * A})`; c.lineWidth = 1.2 * k;
      c.beginPath(); c.moveTo(x + Math.cos(a) * R * 0.28, y + Math.sin(a) * R * 0.28); c.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); c.stroke();
    }
    star4(c, x, y, R * 0.55, t * 0.8, `rgba(255,252,240,${A})`, `rgba(40,30,30,${0.6 * A})`, 1 * k);
    c.fillStyle = `rgba(255,255,255,${A})`; c.beginPath(); c.arc(x, y, 3.2 * k, 0, TAU); c.fill();
    c.restore();
  }
  // a quadratic bezier helper, and a trail sampler that walks back from the head
  function bez(p0, p1, p2, u) { const v = 1 - u; return [v * v * p0[0] + 2 * v * u * p1[0] + u * u * p2[0], v * v * p0[1] + 2 * v * u * p1[1] + u * u * p2[1]]; }
  function trail(fn, u, len, n = 28) {
    const out = [];
    for (let i = 0; i < n; i++) { const q = u - (len * i) / (n - 1); if (q < 0) break; out.push(fn(q)); }
    return out;
  }
  window.LUComet = { draw, star4, bez, trail };
})();
