/* Chapter 01 frame + exit transition.
   - builds a frame of gold-rimmed clouds and metallic stars around the page, piece by piece (collage style)
   - a gilt mount follows the artwork as it morphs from wide to tall
   - white feathers drift behind everything
   - leave(): clouds part, the angel wing sheds its feathers, the feathers gather into a shooting star,
     the star sweeps across the sky and blooms into warm light; chapter 02 opens out of that light.
   Everything moves on one clock so it can be filmed frame by frame (?capture). */
(() => {
  "use strict";
  const body = document.body;
  const stage = document.getElementById("stage");
  const experience = document.querySelector(".experience");
  if (!stage || !experience) return;
  const CAPTURE = new URLSearchParams(location.search).has("capture");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const BASE = (document.currentScript && document.currentScript.dataset.base) || "assets/frame/";
  const IMG = (n) => (window.LU_FRAME_ASSETS && window.LU_FRAME_ASSETS[n]) || BASE + n + ".webp";
  const TAU = Math.PI * 2, DEG = Math.PI / 180;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const ease = {
    out3: (p) => 1 - (1 - p) ** 3, in3: (p) => p * p * p,
    inOut3: (p) => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2),
    back: (p, s = 1.7) => { p -= 1; return p * p * ((s + 1) * p + s) + 1; },
  };
  function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const el = (tag, cls, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; if (parent) parent.append(e); return e; };

  body.classList.add("has-frame");
  const clock = { t: 0, dt: 0 };
  let built = -1;      // clock time the frame started building
  let leaving = -1;    // clock time the exit started
  let leaveDone = null, leaveResolve = null;

  /* ---------------- layers ---------------- */
  const cloudLayer = el("div", "lu-clouds"); body.prepend(cloudLayer);
  const featherCanvas = el("canvas", "lu-feathers"); body.prepend(featherCanvas);
  const starLayer = el("div", "lu-stars", body);
  const mount = el("div", "lu-mount", body);
  mount.innerHTML = `<svg><defs><filter id="luGlow" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="5"/></filter>
    <linearGradient id="luFade" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="100"><stop offset="0" stop-color="#f0ce84"/><stop offset=".78" stop-color="#f0ce84"/><stop offset="1" stop-color="#f0ce84" stop-opacity="0"/></linearGradient></defs>
    <path class="g" fill="none" stroke="rgba(255,214,140,.32)" stroke-width="8" filter="url(#luGlow)"/>
    <path class="a" fill="none" stroke="url(#luFade)" stroke-opacity=".75" stroke-width="1.2"/>
    <path class="b" fill="none" stroke="url(#luFade)" stroke-opacity=".3" stroke-width=".7"/></svg><b></b><b></b><b></b>`;
  const mountSvg = mount.querySelector("svg"), mountFade = mount.querySelector("#luFade");
  const mountPaths = { g: mount.querySelector(".g"), a: mount.querySelector(".a"), b: mount.querySelector(".b") };
  const mountStars = mount.querySelectorAll("b");
  const front = el("div", "lu-front", body);
  // the cloud bank lives inside the page, between the artwork and the buttons, so it never covers a button
  const bank = el("img", "lu-bank"); bank.src = IMG("gcloud-bank"); bank.alt = "";
  stage.after(bank);
  const inner = el("div", "lu-inner", stage);
  const border = el("div", "lu-border", body);
  border.innerHTML = `<div class="lu-border__rule lu-border__rule--outer"></div><div class="lu-border__rule lu-border__rule--inner"></div><i class="lu-border__corner"></i><i class="lu-border__corner"></i><i class="lu-border__corner"></i><i class="lu-border__corner"></i><span class="lu-border__plate">✦ A LITTLE UNIVERSE ✦</span><span class="lu-border__plate lu-border__plate--bottom">NO. 019</span>`;
  const leaveCanvas = el("canvas", "lu-leave", body);
  const fctx = featherCanvas.getContext("2d"), lctx = leaveCanvas.getContext("2d");

  // clouds: [image, side, x, y, width] in viewport fractions; landscape and portrait sets
  const CLOUDS = {
    land: [["gcloud-1", "top", -0.06, -0.04, 0.44], ["gcloud-2", "top", 0.66, -0.05, 0.4], ["gcloud-3", "top", 0.3, -0.09, 0.4],
      ["gcloud-4", "bottom", -0.06, 1.04, 0.46], ["gcloud-5", "bottom", 0.64, 1.03, 0.42], ["gcloud-6", "bottom", 0.32, 1.09, 0.38]],
    port: [["gcloud-1", "top", -0.32, -0.025, 0.96], ["gcloud-2", "top", 0.46, -0.035, 0.86],
      ["gcloud-4", "bottom", -0.36, 1.03, 1.0], ["gcloud-5", "bottom", 0.42, 1.04, 0.86], ["gcloud-6", "bottom", 0.06, 1.08, 0.9]],
  };
  const RATIO = { "gcloud-1": 210 / 600, "gcloud-2": 190 / 500, "gcloud-3": 180 / 450, "gcloud-4": 210 / 600, "gcloud-5": 190 / 500, "gcloud-6": 180 / 450 };
  let clouds = [], orient = "";
  function buildClouds() {
    cloudLayer.textContent = "";
    const r = rng(5);
    clouds = CLOUDS[orient].map(([name, side, x, y, w], i) => {
      const img = el("img", "lu-cloud", cloudLayer);
      img.src = IMG(name); img.alt = ""; img.draggable = false;
      return { img, name, side, x, y, w, i, ph: r() * TAU, rot0: (r() - 0.5) * 10 };
    });
  }
  // stars: image, size (fraction of the free margin), slot
  const STARS = [["gstar-compass", 1, "a"], ["gstar-tall", 0.95, "b"], ["gstar-puffy", 0.46, "c"], ["gstar-eight", 0.5, "d"]];
  const stars = STARS.map(([name, k, slot], i) => {
    const b = el("button", "lu-star", starLayer);
    b.type = "button"; b.setAttribute("aria-label", "金色星星");
    b.innerHTML = `<img src="${IMG(name)}" alt="">`;
    const st = { b, k, slot, i, x: -1, y: -1, size: 0, tap: -9, ph: i * 1.7 };
    b.addEventListener("click", () => { st.tap = clock.t; });
    return st;
  });

  /* ---------------- layout ---------------- */
  let vw = 0, vh = 0, dpr = 1, rect = { left: 0, top: 0, width: 0, height: 0 };
  function layout() {
    vw = innerWidth; vh = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2);
    for (const c of [featherCanvas, leaveCanvas]) { c.width = Math.round(vw * dpr); c.height = Math.round(vh * dpr); }
    const o = vw / vh < 0.9 ? "port" : "land";
    if (o !== orient) { orient = o; buildClouds(); }
  }
  addEventListener("resize", layout);
  layout();

  function starTargets() {
    const r = stage.getBoundingClientRect();
    rect = r;
    const mL = r.left, mR = vw - r.right, mT = r.top, mB = vh - r.bottom;
    const out = {};
    if (Math.min(mL, mR) > 70) {
      const m = Math.min(mL, mR);
      const s = clamp(Math.min(m * 0.8, vh * 0.2), 46, 170);
      out.a = [mL * 0.48, vh * 0.3, s]; out.b = [vw - mR * 0.5, vh * 0.66, s];
      out.c = [vw - mR * 0.34, vh * 0.2, s]; out.d = [mL * 0.62, vh * 0.8, s];
    } else {
      // phones: small stars sit in the cloud bands above and below the page, clear of the labels
      const cs = getComputedStyle(experience);
      const pT = parseFloat(cs.paddingTop) || 40, pB = parseFloat(cs.paddingBottom) || 40;
      const s = clamp(Math.min(pT, pB) * 0.66, 18, 44);
      out.a = [vw * 0.13, pT * 0.52, s]; out.b = [vw * 0.87, pT * 0.52, s * 1.05];
      out.c = [vw * 0.14, vh - pB * 0.5, s * 1.6]; out.d = [vw * 0.86, vh - pB * 0.5, s * 1.4];
    }
    return out;
  }

  /* ---------------- the arched window ---------------- */
  function archPath(W, H, a, d, bottom, ox = 0, oy = 0) {
    const rx = (W / 2 + d).toFixed(1), ry = (a + d).toFixed(1), f = (v) => v.toFixed(1);
    return `M${f(ox - d)},${f(oy + bottom)} L${f(ox - d)},${f(oy + a)} A${rx} ${ry} 0 0 1 ${f(ox + W + d)},${f(oy + a)} L${f(ox + W + d)},${f(oy + bottom)}`;
  }
  let maskKey = "";
  function shapeStage(W, H) {
    if (W < 10 || H < 10) return 0;
    const a = Math.min(W * 0.5, H * 0.26);
    const poster = stage.classList.contains("is-revealed");
    const key = `${Math.round(W)}x${Math.round(H)}${poster ? "p" : "h"}`;
    if (key !== maskKey) {
      maskKey = key;
      const F = clamp(Math.min(W, H) * 0.014, 3, 9);
      const iw = W - 2.4 * F, ia = a - F;
      const d = archPath(iw, H, ia, 0, H + 4 * F, 1.2 * F, 1.2 * F);
      const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${W.toFixed(0)}' height='${H.toFixed(0)}' viewBox='0 0 ${W.toFixed(1)} ${H.toFixed(1)}'><defs><filter id='b' x='-20%' y='-20%' width='140%' height='140%'><feGaussianBlur stdDeviation='${F.toFixed(1)}'/></filter><linearGradient id='f' x1='0' y1='0' x2='0' y2='${H.toFixed(1)}' gradientUnits='userSpaceOnUse'><stop offset='0' stop-color='#fff'/><stop offset='${poster ? 0.95 : 0.86}' stop-color='#fff'/><stop offset='1' stop-color='#fff' stop-opacity='0'/></linearGradient></defs><path d='${d} Z' fill='url(#f)' filter='url(#b)'/></svg>`;
      const url = `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
      stage.style.webkitMaskImage = url; stage.style.maskImage = url;
      stage.style.setProperty("--arch", a.toFixed(1) + "px");
      // the gilt outline follows the same arch
      const m = 26;
      mountSvg.setAttribute("width", W + 2 * m); mountSvg.setAttribute("height", H + 2 * m);
      mountSvg.style.transform = `translate(${-m}px,${-m}px)`;
      mountPaths.g.setAttribute("d", archPath(W, H, a, 2, H * 0.97, m, m));
      mountPaths.a.setAttribute("d", archPath(W, H, a, 8, H * 0.97, m, m));
      mountPaths.b.setAttribute("d", archPath(W, H, a, 14, H * 0.97, m, m));
      mountFade.setAttribute("y2", (H + m).toFixed(1));
      const st = [[W / 2, -8], [-8, a], [W + 8, a]];
      mountStars.forEach((b, i) => { b.style.left = st[i][0] + "px"; b.style.top = st[i][1] + "px"; });
    }
    return a;
  }

  /* ---------------- feathers drifting behind the page ---------------- */
  const featherImgs = [1, 2, 3, 4].map((n) => { const im = new Image(); im.src = IMG("feather-" + n); return im; });
  const drift = Array.from({ length: 8 }, (_, i) => { const r = rng(30 + i); return { x: r(), y: r(), s: 0.5 + r() * 0.6, sp: 0.012 + r() * 0.018, ph: r() * TAU, img: i % 4, rot: (r() - 0.5) * 1.2, a: 0.35 + r() * 0.35 }; });
  function drawDrift(t) {
    const c = fctx;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, vw, vh);
    if (built < 0) return;
    const a0 = smooth(1.0, 2.6, t - built) * (leaving >= 0 ? 1 - smooth(0, 0.6, t - leaving) : 1);
    if (a0 <= 0) return;
    const base = Math.min(vw, vh) * 0.11;
    for (const f of drift) {
      const y = ((f.y + t * f.sp) % 1.2) - 0.1;
      const x = f.x + Math.sin(t * 0.5 + f.ph) * 0.03;
      const im = featherImgs[f.img];
      if (!im.complete || !im.naturalWidth) continue;
      const h = base * f.s * 2, w = h * im.naturalWidth / im.naturalHeight;
      c.save();
      c.globalAlpha = a0 * f.a * smooth(-0.1, 0.05, y) * (1 - smooth(0.95, 1.1, y));
      c.translate(x * vw, y * vh); c.rotate(f.rot + Math.sin(t * 0.7 + f.ph) * 0.35);
      c.drawImage(im, -w / 2, -h / 2, w, h);
      c.restore();
    }
  }

  /* ---------------- per-frame placement of the frame pieces ---------------- */
  const targets = { a: [0, 0, 0], b: [0, 0, 0], c: [0, 0, 0], d: [0, 0, 0] };
  function place(t) {
    const tb = built < 0 ? -1 : t - built;
    const tl = leaving < 0 ? -1 : t - leaving;
    // clouds slap in one by one, then breathe; on leave they part like curtains
    const order = [0, 1, 3, 4, 2, 5];
    for (const c of clouds) {
      const k = order.indexOf(c.i);
      const st = 0.15 + k * 0.13;
      const q = tb < 0 ? 0 : clamp((tb - st) / 0.55);
      const wpx = c.w * vw, hpx = wpx * (RATIO[c.name] || 0.35);
      const top = c.side === "top";
      const x = c.x * vw, y = top ? c.y * vh : c.y * vh - hpx;
      const enter = 1 - ease.back(q, 1.4);
      const dy = (top ? -1 : 1) * hpx * 0.7 * enter;
      const sc = 1 + 0.12 * enter;
      const rot = c.rot0 * enter;
      const idleX = Math.sin(t * 0.25 + c.ph) * 6, idleY = Math.sin(t * 0.33 + c.ph) * 3;
      const out = tl < 0 ? 0 : ease.in3(clamp((tl - k * 0.04) / 1.1));
      const oy = (top ? -1 : 1) * hpx * 1.25 * out;
      const ox = (c.x + c.w / 2 < 0.5 ? -1 : 1) * wpx * 0.25 * out;
      c.img.style.width = wpx + "px";
      c.img.style.transform = `translate3d(${(x + idleX + ox).toFixed(1)}px,${(y + dy + idleY + oy).toFixed(1)}px,0) rotate(${rot.toFixed(2)}deg) scale(${sc.toFixed(3)})`;
      c.img.style.opacity = clamp(q * 4).toFixed(3);
    }
    // stars follow the free space around the artwork
    const tg = starTargets();
    for (const s of stars) {
      const T = tg[s.slot];
      if (s.x < 0) { s.x = T[0]; s.y = T[1]; s.size = T[2]; }
      s.x += (T[0] - s.x) * 0.12; s.y += (T[1] - s.y) * 0.12; s.size += (T[2] * s.k - s.size) * 0.12;
      const st = 0.95 + s.i * 0.16;
      const q = tb < 0 ? 0 : clamp((tb - st) / 0.6);
      const enter = ease.back(q, 1.8);
      const tt = t - s.tap;
      const spin = tt < 1.2 ? 360 * ease.out3(clamp(tt / 1.1)) : 0;
      const pop = tt < 0.7 ? 1 + 0.4 * Math.sin(Math.PI * clamp(tt / 0.7)) : 1;
      const out = tl < 0 ? 0 : ease.in3(clamp(tl / 0.9));
      const rot = 160 * (1 - enter) + Math.sin(t * 0.6 + s.ph) * 7 + spin + out * 220;
      const sc = (2.4 - 1.4 * enter) * pop * (1 + 0.04 * Math.sin(t * 1.3 + s.ph)) * (1 - out);
      const glint = Math.max(0, Math.sin(t * 0.9 + s.ph * 2)) ** 12 + (tt < 0.8 ? 1 - tt / 0.8 : 0);
      s.b.style.width = s.b.style.height = s.size.toFixed(1) + "px";
      s.b.style.transform = `translate3d(${(s.x - s.size / 2).toFixed(1)}px,${(s.y - s.size / 2).toFixed(1)}px,0) rotate(${rot.toFixed(2)}deg) scale(${sc.toFixed(3)})`;
      s.b.style.opacity = clamp(q * 3).toFixed(3);
      s.b.style.filter = `brightness(${(1 + glint * 0.5).toFixed(3)}) drop-shadow(0 0 ${(4 + glint * 14).toFixed(1)}px rgba(255,214,140,${(0.25 + glint * 0.6).toFixed(2)}))`;
      s.b.style.pointerEvents = q > 0.8 && tl < 0 ? "auto" : "none";
    }
    // the artwork becomes an arched window; clouds in front swallow its lower corners
    shapeStage(stage.offsetWidth, stage.offsetHeight);
    const W = rect.width, H = rect.height, phone = vw / vh <= 1.05 || vw <= 760;
    {
      // a soft bank of cloud in front of the window's foot: the artwork sinks into it
      const bw = W * (phone ? 1.5 : 1.3), bh = bw * 0.3;
      const q = tb < 0 ? 0 : clamp((tb - 0.55) / 0.7);
      const enter = 1 - ease.out3(q);
      const out = tl < 0 ? 0 : ease.in3(clamp(tl / 1.0));
      const poster = stage.classList.contains("is-revealed");
      const rise = poster ? -0.012 : phone ? 0.05 : 0.04;
      const er = experience.getBoundingClientRect();
      const x = rect.left - er.left + W / 2 - bw / 2 + Math.sin(t * 0.21) * 6;
      const y = rect.bottom - er.top - H * rise - bh * 0.22 + bh * 0.6 * enter + bh * 1.5 * out + Math.sin(t * 0.3) * 2.5;
      bank.style.width = bw.toFixed(1) + "px";
      bank.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
      bank.style.opacity = clamp(q * 2.5).toFixed(3);
    }
    // the gilt mount hugs the artwork
    const mq = tb < 0 ? 0 : smooth(1.4, 2.2, tb);
    const mo = tl < 0 ? 1 : 1 - smooth(0, 0.5, tl);
    mount.style.width = rect.width + "px"; mount.style.height = rect.height + "px";
    mount.style.transform = `translate3d(${rect.left}px,${rect.top}px,0)`;
    mount.style.opacity = (mq * mo).toFixed(3);
    border.classList.toggle("is-on", tb >= 0 && tl < 0);
  }

  /* ---------------- exit: feathers -> shooting star -> warm light ---------------- */
  let shed = [], bokeh = [];
  function startLeave() {
    if (leaveDone) return leaveDone;
    leaving = clock.t;
    body.classList.add("is-leaving");
    const r = stage.getBoundingClientRect();
    const R = rng(77);
    const n = reduce ? 14 : 46;
    const base = Math.min(vw, vh) * 0.1;
    shed = Array.from({ length: n }, (_, i) => {
      const x = r.left + r.width * (0.2 + 0.75 * R() ** 0.8), y = r.top + r.height * (0.05 + 0.85 * R());
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      return { x, y, vx: ((x - cx) / r.width) * 220 + (R() - 0.5) * 80, vy: -60 - R() * 140, delay: (i / n) * 0.8 + R() * 0.1,
        img: i % 4, h: base * (0.5 + R() * 0.9), rot: (R() - 0.5) * 2, vr: (R() - 0.5) * 2.4, ph: R() * TAU, depth: 0.5 + R() * 0.5, sw: R() < 0.5 ? -1 : 1 };
    });
    bokeh = Array.from({ length: 22 }, () => ({ x: R() * vw, y: R() * vh, r: (10 + R() * 40) * Math.max(0.7, Math.min(vw, vh) / 800), ph: R() * TAU, a: 0.08 + R() * 0.16 }));
    leaveDone = new Promise((res) => { leaveResolve = res; });
    return leaveDone;
  }
  const GATHER = 1.35, FLASH = 2.0, FLY = 1.05, BLOOM = 3.0, END = 3.7;
  function cometPath() {
    const G = [vw * 0.2, vh * 0.8], C = [vw * 0.2, vh * 0.12], P = [vw * 0.82, vh * 0.22];
    return { G, C, P, fn: (u) => window.LUComet.bez(G, C, P, u) };
  }
  function drawLeave(t) {
    const c = lctx;
    if (leaving < 0) return;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, vw, vh);
    const tl = t - leaving;
    // the page dissolves behind a deepening night
    experience.style.opacity = (1 - smooth(0.1, 1.1, tl)).toFixed(3);
    experience.style.filter = `blur(${(smooth(0.1, 1.1, tl) * 10).toFixed(1)}px)`;
    experience.style.transform = `scale(${(1 + 0.04 * smooth(0, 1.2, tl)).toFixed(4)})`;
    c.fillStyle = `rgba(3,7,17,${(0.88 * smooth(0, 1.4, tl)).toFixed(3)})`; c.fillRect(0, 0, vw, vh);
    const { G, P, fn } = cometPath();
    const k = clamp(Math.min(vw, vh) / 720, 0.65, 1.5);
    // soft bokeh lights, like light through feathers
    for (const b of bokeh) {
      const a = b.a * smooth(0.2, 1.0, tl) * (1 - smooth(2.6, 3.2, tl)) * (0.6 + 0.4 * Math.sin(tl * 1.4 + b.ph));
      const g = c.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
      g.addColorStop(0, `rgba(214,228,255,${a})`); g.addColorStop(0.7, `rgba(190,208,250,${a * 0.6})`); g.addColorStop(1, "rgba(190,208,250,0)");
      c.fillStyle = g; c.beginPath(); c.arc(b.x, b.y, b.r, 0, TAU); c.fill();
    }
    // the wing sheds its feathers; then they are drawn together into one point of light
    for (const f of shed) {
      const ft = tl - f.delay;
      if (ft < 0) continue;
      const im = featherImgs[f.img];
      if (!im.naturalWidth) continue;
      const fall = Math.min(ft, GATHER - f.delay);
      let x = f.x + f.vx * fall * 0.85 + Math.sin(fall * 1.8 + f.ph) * 26 * f.depth;
      let y = f.y + f.vy * fall + 34 * fall * fall;
      let rot = f.rot + f.vr * fall + Math.sin(fall * 2.2 + f.ph) * 0.5;
      let sc = 1, a = clamp(ft / 0.25) * (0.55 + 0.45 * f.depth);
      const gq = clamp((tl - GATHER - f.delay * 0.25) / 0.6);
      if (gq > 0) {
        const e = ease.inOut3(gq);
        const sw = Math.sin(Math.PI * gq) * 90 * f.sw;
        const dx = G[0] - x, dy = G[1] - y, dl = Math.hypot(dx, dy) || 1;
        x = lerp(x, G[0], e) + (-dy / dl) * sw; y = lerp(y, G[1], e) + (dx / dl) * sw;
        rot += e * 4 * f.sw; sc = 1 - 0.75 * e; a *= 1 - smooth(0.75, 1, gq);
      }
      const h = f.h * sc, w = h * im.naturalWidth / im.naturalHeight;
      c.save(); c.globalAlpha = a; c.translate(x, y); c.rotate(rot);
      c.drawImage(im, -w / 2, -h / 2, w, h);
      c.restore();
      if (gq > 0.3) {
        const gg = c.createRadialGradient(x, y, 0, x, y, 16 * k);
        gg.addColorStop(0, `rgba(255,236,190,${0.5 * gq * (1 - gq)})`); gg.addColorStop(1, "rgba(255,236,190,0)");
        c.fillStyle = gg; c.beginPath(); c.arc(x, y, 16 * k, 0, TAU); c.fill();
      }
    }
    // the point of light flares, and the shooting star is born
    const fq = clamp((tl - (FLASH - 0.15)) / 0.5);
    if (fq > 0 && fq < 1) {
      const R = (30 + 160 * ease.out3(fq)) * k;
      const g = c.createRadialGradient(G[0], G[1], 0, G[0], G[1], R);
      g.addColorStop(0, `rgba(255,252,240,${1 - fq})`); g.addColorStop(0.3, `rgba(255,226,160,${0.6 * (1 - fq)})`); g.addColorStop(1, "rgba(255,210,130,0)");
      c.fillStyle = g; c.beginPath(); c.arc(G[0], G[1], R, 0, TAU); c.fill();
      c.strokeStyle = `rgba(255,236,190,${(1 - fq) * 0.8})`; c.lineWidth = 1.5;
      c.beginPath(); c.arc(G[0], G[1], R * 0.8, 0, TAU); c.stroke();
    }
    const uq = clamp((tl - FLASH) / FLY);
    if (tl > FLASH && window.LUComet) {
      const u = ease.inOut3(uq);
      const pts = window.LUComet.trail(fn, u, 0.5 * Math.min(1, uq * 2.2 + 0.08), 34);
      window.LUComet.draw(c, pts.length > 1 ? pts : [fn(u), fn(Math.max(0, u - 0.01))], { scale: k * (1 + 0.25 * smooth(0.6, 1, uq)), alpha: 1, t: tl, seed: 7 });
    }
    // it turns to face us and blooms into warm light: the first frame of chapter 02
    const bq = clamp((tl - BLOOM) / (END - BLOOM - 0.1));
    if (bq > 0) {
      const far = Math.hypot(Math.max(P[0], vw - P[0]), Math.max(P[1], vh - P[1]));
      const R = lerp(40 * k, far * 1.02, ease.in3(bq));
      const base = smooth(0.45, 1, bq);
      if (base > 0) {
        const g0 = c.createRadialGradient(P[0], P[1], 0, P[0], P[1], far);
        g0.addColorStop(0, `rgba(255,251,240,${base})`); g0.addColorStop(0.55, `rgba(250,228,184,${base})`); g0.addColorStop(1, `rgba(238,196,132,${base})`);
        c.fillStyle = g0; c.fillRect(0, 0, vw, vh);
      }
      const g = c.createRadialGradient(P[0], P[1], 0, P[0], P[1], R);
      g.addColorStop(0, "rgba(255,253,246,1)"); g.addColorStop(0.4, "rgba(255,238,200,.95)"); g.addColorStop(0.8, "rgba(246,210,150,.6)"); g.addColorStop(1, "rgba(238,196,132,0)");
      c.fillStyle = g; c.fillRect(0, 0, vw, vh);
    }
    if (tl >= END && leaveResolve) { const r = leaveResolve; leaveResolve = null; r(); }
  }

  /* ---------------- clock ---------------- */
  function update(dt) { clock.t += dt; clock.dt = dt; }
  function render() { const t = clock.t; place(t); drawDrift(t); drawLeave(t); }
  let last = null;
  function loop(now) {
    const dt = last == null ? 1 / 60 : Math.min(0.05, (now - last) / 1000);
    last = now; update(dt); render();
    requestAnimationFrame(loop);
  }
  // start building when the page opens (after the intro gate), or right away if it is already open
  function maybeBuild() {
    if (built >= 0) return;
    if (body.classList.contains("is-opening") || body.classList.contains("is-entered") || !document.querySelector(".intro")) built = clock.t + (reduce ? 0 : 0.2);
  }
  new MutationObserver(maybeBuild).observe(body, { attributes: true, attributeFilter: ["class"] });
  setTimeout(maybeBuild, 300);
  if (!CAPTURE) requestAnimationFrame(loop); else render();

  // coming back with the back button: undo the exit
  addEventListener("pageshow", (e) => {
    if (!e.persisted || leaving < 0) return;
    leaving = -1; leaveDone = null; leaveResolve = null; body.classList.remove("is-leaving");
    experience.style.opacity = ""; experience.style.filter = ""; experience.style.transform = "";
  });

  window.LUFrame = {
    leave: () => startLeave(),
    advance(sec, fps = 30) { const n = Math.max(1, Math.round(sec * fps)); for (let i = 0; i < n; i++) update(sec / n); render(); },
    build() { built = clock.t; },
    get t() { return clock.t; },
  };
})();
