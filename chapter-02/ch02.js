/* Chapter 02 — The World We Shared
   One clock drives every layer: sky, nebula, flowing stardust, the WebGL globe, the satellite swarm,
   each sticker (and each letter / tile inside a sticker), the city pins, the album and the transitions.
   Content lives in ch02-config.js, layout and per-element motion in ch02-layout.js. */
(() => {
  "use strict";
  const CFG = window.CH02_CONFIG || { places: [] };
  const A = window.CH02_ASSETS;
  const LAY = window.CH02_LAYOUT;
  const $ = (id) => document.getElementById(id);
  const body = document.body;
  const root = document.documentElement;
  const CAPTURE = new URLSearchParams(location.search).has("capture");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const TAU = Math.PI * 2;
  const PRE = 1.3; // seconds of shooting star before the world appears
  const DEG = Math.PI / 180;

  /* ---------------- small math kit ---------------- */
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const wrap180 = (d) => ((d + 540) % 360) - 180;
  const ease = {
    out3: (p) => 1 - (1 - p) ** 3,
    out5: (p) => 1 - (1 - p) ** 5,
    in3: (p) => p * p * p,
    inOut3: (p) => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2),
    back: (p, s = 1.7) => { p -= 1; return p * p * ((s + 1) * p + s) + 1; },
  };
  function rng(seed) {
    return () => {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const gauss = (r) => { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v); };
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const PALETTE = [[250, 238, 196], [248, 214, 140], [244, 160, 70], [236, 112, 150], [196, 84, 190], [132, 82, 214], [70, 108, 222], [42, 70, 170]];
  const pal = (v) => {
    v = clamp(v, 0, 0.999) * (PALETTE.length - 1);
    const i = Math.floor(v), f = v - i, a = PALETTE[i], b = PALETTE[i + 1];
    return `${Math.round(a[0] + (b[0] - a[0]) * f)},${Math.round(a[1] + (b[1] - a[1]) * f)},${Math.round(a[2] + (b[2] - a[2]) * f)}`;
  };

  /* ---------------- clock + tweens (everything runs on this clock, so it can be filmed frame by frame) ---------------- */
  const clock = { t: 0 };
  let tweens = [];
  function tween({ dur, delay = 0, ease: e = ease.out3, on, from = 0, to = 1 }) {
    return new Promise((done) => tweens.push({ t0: clock.t + delay, dur: Math.max(1e-4, dur), e, on, from, to, done }));
  }
  const wait = (s) => tween({ dur: s, on: () => {} });
  function runTweens() {
    const list = tweens; tweens = [];
    for (const tw of list) {
      if (clock.t < tw.t0) { tweens.push(tw); continue; }
      const p = clamp((clock.t - tw.t0) / tw.dur);
      tw.on(lerp(tw.from, tw.to, tw.e(p)), p);
      if (p < 1) tweens.push(tw); else tw.done();
    }
  }

  /* ---------------- dom ---------------- */
  const stage = $("stage"), sky = $("sky"), mid = $("mid"), front = $("front"), fx = $("fx"), globe = $("globe");
  const nebulaImg = $("nebula"), stickersEl = $("stickers"), pinsEl = $("pins"), marquee = $("marquee"), grainEl = $("grain");
  const tagCard = $("tagCard"), tagLine = $("tagLine").querySelector("line");
  const hud = $("hud"), hint = $("scrollHint"), loader = $("loader"), loaderCount = $("loaderCount"), nextEl = $("next");
  const albumEl = $("album"), book = $("book"), albumBackdrop = $("albumBackdrop"), albumNav = $("albumNav"), albumClose = $("albumClose");
  const albumCount = $("albumCount"), albumPrev = $("albumPrev"), albumNext = $("albumNext");
  const lightbox = $("lightbox"), lightboxImg = $("lightboxImg"), lightboxCap = $("lightboxCap");
  const cursor = $("cursor"), cursorLabel = cursor.querySelector(".cursor__label");
  const pop = $("pop");
  const skyCtx = sky.getContext("2d"), midCtx = mid.getContext("2d"), frontCtx = front.getContext("2d"), fxCtx = fx.getContext("2d");
  const popCtx = pop.getContext("2d");

  root.style.setProperty("--grain-url", `url("${A.grain.src}")`);
  root.style.setProperty("--paper-url", `url("${A.paper.src}")`);
  document.querySelector(".paper").style.backgroundImage = `url("${A.paper.src}")`;
  grainEl.style.backgroundImage = `url("${A.grain.src}")`;
  if (CFG.prev) { $("hudBack").href = CFG.prev; nextEl.querySelector("a").href = CFG.prev; }
  if (CFG.next) {
    const go = document.createElement("a");
    go.className = "btn"; go.href = CFG.next; go.textContent = "进入第三章 →";
    nextEl.querySelector(".next__actions").prepend(go);
  }

  /* ---------------- state ---------------- */
  const S = {
    vw: 0, vh: 0, dpr: 1, mode: null, D: null, s: 1, ox: 0, oy: 0,
    introT: -1, pre: -1, started: false,
    lon: 150, tilt: 18, autoK: 1, dragV: 0, lastDrag: -9, kickT: -9,
    zoom: 1, gScale: 1.45, focus: 0,
    mouse: { x: 0, y: 0, tx: 0, ty: 0 },
    scroll: { target: 0, p: 0, prev: 0, v: 0, override: null },
    a: 0, d: 0, f: 0,
    tagI: -1, tagT0: 0, tagOut: 0,
    nextShoot: 5,
  };
  const imgs = {};
  let els = [], pins = [], sparkles = [], dust = [], flow = [], swarm = [], shooting = [];
  let curve = null;
  let gl = null;

  /* ---------------- layout ---------------- */
  function layout() {
    S.vw = innerWidth; S.vh = innerHeight;
    S.dpr = Math.min(devicePixelRatio || 1, 2);
    const mode = S.vw / S.vh < 0.85 ? "mob" : "desk";
    const changed = mode !== S.mode;
    S.mode = mode; S.D = LAY[mode];
    const D = S.D;
    S.s = Math.min(S.vw / D.W, S.vh / D.H);
    S.ox = (S.vw - D.W * S.s) / 2; S.oy = (S.vh - D.H * S.s) / 2;
    for (const c of [sky, mid, front, fx, pop]) { c.width = Math.round(S.vw * S.dpr); c.height = Math.round(S.vh * S.dpr); }
    if (changed) { buildElements(); buildPins(); buildFlow(); buildSwarm(); setNebula(); }
    buildSky();
    sizeGlobe(true);
    if (album.open) layoutBook(true);
  }

  /* ---------------- stickers: every element and every letter is its own layer ---------------- */
  const byEl = new Map();
  function buildElements() {
    stickersEl.textContent = ""; els = []; byEl.clear();
    const r = rng(11);
    for (const sp of LAY.elements) {
      const L = sp[S.mode];
      if (!L) continue;
      const el = document.createElement("div");
      el.className = `el el--${sp.type}`;
      el.dataset.id = sp.id;
      if (sp.origin) el.dataset.origin = sp.origin;
      const it = { sp, L, el, kids: [], ph: r() * TAU, ph2: r() * TAU, sgn: r() < 0.5 ? -1 : 1, drag: { x: 0, y: 0 }, lift: 0, hover: 0, hoverT: 0, boop: -9, scrambled: false, tapT: -99, sx: 0, sy: 0, ss: 1, srot: 0 };
      if (sp.type === "img") {
        const a = A[sp.asset];
        const img = new Image(); img.className = "el__img"; img.alt = ""; img.src = a.src; img.draggable = false;
        el.style.width = a.w + "px"; el.style.height = a.h + "px";
        el.append(img);
        if (sp.tap === "phase") {
          // the moon's phase shadow is drawn inside the moon itself, so clouds in front stay untouched
          const cv = document.createElement("canvas");
          cv.className = "el__img"; cv.width = Math.round(a.w * 2); cv.height = Math.round(a.h * 2);
          el.append(cv); it.phaseCanvas = cv;
        }
      } else if (sp.type === "ransom" || sp.type === "scrabble") {
        const a = A[sp.asset];
        el.classList.add("el--group");
        el.style.width = a.w + "px"; el.style.height = a.h + "px";
        (a.letters || a.tiles).forEach((p, i) => {
          const img = new Image(); img.alt = ""; img.src = p.src; img.draggable = false;
          img.style.cssText = `left:${p.x + a.w / 2 - p.w / 2}px;top:${p.y + a.h / 2 - p.h / 2}px;width:${p.w}px;height:${p.h}px;opacity:0`;
          el.append(img);
          it.kids.push({ img, i, ph: r() * TAU, rot0: (r() - 0.5) * 50, jig: r() * TAU });
        });
      } else if (sp.type === "tape") {
        const text = (S.mode === "mob" && sp.textMob) || sp.text;
        el.innerHTML = `<span>${esc(text)}</span>`;
        el.style.fontSize = L.size + "px";
        it.text = text; it.span = el.firstChild;
      } else if (sp.type === "polaroid") {
        // decorative only: photos stay inside the albums, which open from the stars on the globe
        el.style.width = L.w + "px"; el.style.fontSize = L.w / 7.5 + "px";
        el.innerHTML = `<div class="ph ph--sky"><img class="ph__star" src="${A["star-3"].src}" alt=""></div><div class="cap">NO. 019</div>`;
      }
      stickersEl.append(el);
      els.push(it); byEl.set(el, it);
    }
  }

  function scramble(it) {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/·✦";
    const text = it.text; const r = rng(text.length * 7);
    const order = Array.from(text, () => r());
    tween({ dur: reduce ? 0.01 : 0.75, ease: (p) => p, on: (v) => {
      let out = "";
      for (let i = 0; i < text.length; i++) {
        const c = text[i];
        out += c === " " || order[i] * 0.85 < v ? c : chars[(Math.random() * chars.length) | 0];
      }
      it.span.textContent = out;
    } });
  }

  function placeEls(t) {
    const { D, s, ox, oy } = S;
    const it0 = S.introT;
    for (const it of els) {
      const { sp, L, el } = it;
      const group = sp.type === "ransom" || sp.type === "scrabble";
      const p = clamp((it0 - L.t) / 0.42);
      if (p <= 0 && !group) { el.style.opacity = 0; continue; }
      if (group && it0 < L.t) { el.style.opacity = 0; continue; }
      const enterS = group ? 1 : 1.75 - 0.75 * ease.back(p, 1.6);
      const enterR = group ? 0 : it.sgn * 16 * (1 - ease.out3(p));
      const alpha = group ? 1 : clamp(p / 0.22);
      const idle = reduce ? 0 : clamp((it0 - L.t - 0.35) / 0.8);
      const spd = sp.speed ?? 1;
      const bob = (sp.bob || 0) * Math.sin(t * 1.5 * spd + it.ph) * idle;
      const drift = (sp.drift || 0) * Math.sin(t * 0.55 * spd + it.ph2) * idle;
      const sway = (sp.sway || 0) * Math.sin(t * 1.15 * spd + it.ph2) * idle;
      const tw = sp.twinkle ? 1 + 0.07 * Math.sin(t * 2.4 * spd + it.ph) * idle : 1;
      const dep = sp.depth ?? 0.5;
      // mouse parallax: near layers move more
      const px = -S.mouse.x * dep * 18, py = -S.mouse.y * dep * 12;
      // scroll + album focus push every sticker away from the world, each at its own depth
      const dx0 = L.x - D.earth.x, dy0 = L.y - D.earth.y, dist = Math.hypot(dx0, dy0) || 1;
      const push = S.a * (26 + dist * 0.2) * (0.4 + dep) + S.d * S.d * (dist * 2.4 + 640) * (0.5 + dep) + S.focus * (36 + dist * 0.12) * (0.5 + dep);
      // boop (tap) and lift (drag)
      const bt = t - it.boop;
      const boopS = bt < 0.9 ? Math.sin(bt * 20) * Math.exp(-bt * 6) * 0.14 : 0;
      const boopR = bt < 0.9 ? Math.sin(bt * 15) * Math.exp(-bt * 5) * 7 : 0;
      it.hover += ((it.hoverT) - it.hover) * 0.15;
      // tap animations (see "tap" in ch02-layout.js)
      const tt = t - it.tapT;
      let tapR = 0, tapS = 1, sqx = 1, sqy = 1, flipY = 0, tapY = 0;
      if (tt < 9) {
        switch (sp.tap) {
          case "rain": { // the cloud wrings itself out, then shivers while it rains
            const w = Math.sin(tt * 13) * Math.exp(-tt * 3.2) * 0.1;
            sqx = 1 + w; sqy = 1 - w; tapR = Math.sin(tt * 31) * 1.2 * (1 - smooth(1.2, 2.2, tt)); break;
          }
          case "twinkle": { // pop, spin one point round, then pulse while it twinkles
            tapS = 1 + 0.45 * Math.sin(Math.PI * clamp(tt / 0.55)) + 0.07 * Math.max(0, Math.sin(tt * 5.2)) * (1 - smooth(5, 8, tt));
            tapR = 72 * ease.back(clamp(tt / 0.7), 2); break;
          }
          case "phase": tapS = 1 + 0.06 * Math.sin(Math.PI * clamp(tt / 3.4)); break;
          case "comet": tapR = -9 * Math.sin(Math.PI * clamp(tt / 1.1)); tapS = 1 + 0.05 * Math.sin(Math.PI * clamp(tt / 0.4)); break;
          case "swing": tapR = 16 * Math.sin(tt * 4.4) * Math.exp(-tt * 0.85); break;
          case "flip": flipY = 720 * ease.out3(clamp(tt / 1.3)); tapS = 1 + 0.18 * Math.sin(Math.PI * clamp(tt / 1.3)); tapY = -18 * Math.sin(Math.PI * clamp(tt / 1.3)); break;
          case "wave": if (sp.type === "img") tapR = Math.sin(tt * 18) * Math.exp(-tt * 4) * 4; break;
          case "decode": case "album": tapS = 1 + Math.sin(tt * 20) * Math.exp(-tt * 6) * 0.12; tapR = Math.sin(tt * 15) * Math.exp(-tt * 5) * 6; break;
        }
      }
      const x = L.x + drift + px + (dx0 / dist) * push + it.drag.x;
      const y = L.y + bob + py + (dy0 / dist) * push + it.drag.y - it.lift * 6 - it.hover * 3 + tapY;
      const rot = (L.rot || 0) + enterR + sway + it.sgn * (S.a * 9 + S.d * 80) + boopR + it.lift * 2.5 + tapR;
      const k = (L.k ?? 1) * enterS * tw * tapS * (1 + S.a * 0.1 * dep + S.d * 1.6 * dep) * (1 + it.lift * 0.07 + it.hover * 0.04 + boopS);
      it.sx = ox + x * s; it.sy = oy + y * s; it.ss = k * s; it.srot = rot;
      el.style.transform = `translate3d(${it.sx.toFixed(2)}px,${it.sy.toFixed(2)}px,0) translate(-50%,-50%)${flipY ? ` perspective(700px) rotateY(${flipY.toFixed(1)}deg)` : ""} rotate(${rot.toFixed(2)}deg) scale(${(k * s * sqx).toFixed(4)},${(k * s * sqy).toFixed(4)})`;
      if (it.phaseCanvas) drawMoonPhase(it, tt);
      el.style.opacity = (alpha * (1 - smooth(0.05, 0.55, S.d)) * (1 - S.focus * 0.6)).toFixed(3);
      if (group) placeKids(it, t, it0);
    }
  }

  function placeKids(it, t, it0) {
    const ransom = it.sp.type === "ransom";
    for (const k of it.kids) {
      const lt = it.L.t + (ransom ? 0.1 + k.i * 0.045 : k.i * 0.085);
      const q = clamp((it0 - lt) / (ransom ? 0.36 : 0.5));
      if (q <= 0) { k.img.style.opacity = 0; continue; }
      const idle = reduce ? 0 : clamp((it0 - lt - 0.4) / 0.8);
      const jig = it.hover * Math.sin(t * 17 + k.jig) * 4 + (t - it.boop < 0.8 ? Math.sin((t - it.boop) * 22 + k.jig) * Math.exp(-(t - it.boop) * 5) * 9 : 0);
      let x = 0, y = 0, r, sc;
      const tt = t - it.tapT;
      if (ransom) {
        sc = 2.1 - 1.1 * ease.back(q, 1.8);
        r = k.rot0 * (1 - ease.out3(q)) + Math.sin(t * 1.1 + k.ph) * 1.6 * idle + jig;
        y = -it.hover * Math.sin(t * 9 + k.i) * 2;
        // wave: every letter hops and somersaults, one after another
        const wq = clamp((tt - k.i * 0.05) / 0.62);
        if (wq > 0 && wq < 1) { y -= 22 * Math.sin(Math.PI * wq); r += 360 * ease.inOut3(wq); sc *= 1 + 0.25 * Math.sin(Math.PI * wq); }
      } else {
        y = -70 * (1 - ease.back(q, 2.2)) + Math.sin(t * 1.7 + k.i * 0.9) * 1.6 * idle - it.hover * 6 * Math.max(0, Math.sin(t * 7 - k.i * 0.7));
        r = k.rot0 * 0.5 * (1 - ease.out3(q)) + jig * 0.6;
        sc = 1;
        // shuffle: tiles hop into a scrambled order, hold, then hop back to WORLD
        if (it.perm && tt < 2.2) {
          const out = ease.inOut3(clamp(tt / 0.45)), back = ease.inOut3(clamp((tt - 1.35) / 0.45));
          const f = out - back;
          const tiles = A[it.sp.asset].tiles;
          x = (tiles[it.perm[k.i]].x - tiles[k.i].x) * f;
          const hop = Math.sin(Math.PI * clamp(tt / 0.45)) + Math.sin(Math.PI * clamp((tt - 1.35) / 0.45));
          y -= hop * (18 + (k.i % 2) * 10);
          r += hop * (k.i % 2 ? 12 : -12);
        }
      }
      k.img.style.opacity = clamp(q / 0.25).toFixed(3);
      k.img.style.transform = `translate(${x}px,${y.toFixed(2)}px) rotate(${r.toFixed(2)}deg) scale(${sc.toFixed(3)})`;
    }
  }

  /* ---------------- tap animations: rain, twinkles, moon phases, comets, star bursts ---------------- */
  let pops = [];
  let popDirty = false;
  function localToScreen(it, vx, vy) {
    // a point given in the sticker's own (unscaled) units, mapped to the screen, honouring its pivot
    const h = A[it.sp.asset] ? A[it.sp.asset].h : 0;
    const off = it.sp.origin === "top" ? 0.48 * h : it.sp.origin === "bottom" ? -0.46 * h : 0;
    const a = it.srot * DEG, c = Math.cos(a), sn = Math.sin(a);
    const x = vx * it.ss, y = (vy + off) * it.ss;
    return [it.sx + x * c - y * sn, it.sy - off * it.ss + x * sn + y * c];
  }
  function spawnRain(it) {
    const a = A[it.sp.asset];
    const n = reduce ? 6 : 16;
    for (let i = 0; i < n; i++) {
      pops.push({ type: "drop", t0: clock.t + 0.12 + i * 0.1 + Math.random() * 0.08, it,
        lx: (Math.random() * 2 - 1) * a.w * 0.3, ly: a.h * 0.16, spr: "rain-" + (1 + ((Math.random() * 6) | 0)),
        size: 0.42 + Math.random() * 0.3, rot: (Math.random() - 0.5) * 14, sway: Math.random() * TAU,
        fall: S.D.H * (0.26 + Math.random() * 0.14), life: 0 });
    }
    if (pops.length > 160) pops = pops.slice(-160);
  }
  function spawnBurst(x, y) {
    const parts = Array.from({ length: 8 }, (_, i) => ({ a: (i / 8) * TAU + Math.random() * 0.5, v: 26 + Math.random() * 40, s: 6 + Math.random() * 8, blue: Math.random() < 0.3 }));
    pops.push({ type: "burst", t0: clock.t, x, y, parts });
  }
  function act(it) {
    const tap = it.sp.tap, now = clock.t, since = now - it.tapT;
    if (!tap) { it.boop = now; return; }
    if (tap === "album") { it.tapT = now; openAlbum(it.sp.place); return; }
    if (tap === "wave") { for (const e of els) if (e.sp.tap === "wave") e.tapT = now; return; }
    if (tap === "shuffle") {
      if (since < 2.2) return;
      const n = it.kids.length; let perm;
      do { perm = [...Array(n).keys()].sort(() => Math.random() - 0.5); } while (perm.some((v, i) => v === i) && Math.random() < 0.9);
      it.perm = perm; it.tapT = now; return;
    }
    if ((tap === "phase" && since < 3.7) || (tap === "flip" && since < 1.3)) return;
    it.tapT = now;
    if (tap === "rain") spawnRain(it);
    if (tap === "twinkle") {
      pops = pops.filter((p) => !(p.type === "flare" && p.it === it));
      pops.push({ type: "flare", t0: now, it, sats: Array.from({ length: 6 }, (_, i) => ({ a: (i / 6) * TAU + Math.random() * 0.6, d: 1.5 + Math.random() * 1.3, ph: Math.random() * TAU, s: 0.35 + Math.random() * 0.3 })) });
    }
    if (tap === "comet") pops.push({ type: "comet", t0: now + 0.32, it });
    if (tap === "decode") scramble(it);
  }
  function drawMoonPhase(it, tt) {
    const cv = it.phaseCanvas, c = cv.getContext("2d");
    const dur = 3.6;
    if (tt > dur || tt < 0) { if (it.phaseDirty) { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); it.phaseDirty = false; } return; }
    it.phaseDirty = true;
    const a = A[it.sp.asset];
    c.setTransform(cv.width / a.w, 0, 0, cv.height / a.h, 0, 0);
    c.clearRect(0, 0, a.w, a.h);
    const cx = a.w / 2, cy = a.h / 2, r = 78.5;
    // full -> waning -> new -> waxing -> full
    const phi = TAU * ease.inOut3(clamp(tt / dur));
    if (phi < 0.01 || phi > TAU - 0.01) return;
    const k = Math.cos(phi);
    c.save();
    c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.clip();
    c.fillStyle = "rgba(12,18,46,0.9)";
    c.beginPath();
    if (phi < Math.PI) { c.arc(cx, cy, r + 1, -Math.PI / 2, Math.PI / 2, false); c.ellipse(cx, cy, Math.abs(k) * r, r + 1, 0, Math.PI / 2, -Math.PI / 2, k > 0); }
    else { c.arc(cx, cy, r + 1, Math.PI / 2, Math.PI * 1.5, false); c.ellipse(cx, cy, Math.abs(k) * r, r + 1, 0, -Math.PI / 2, Math.PI / 2, k > 0); }
    c.fill();
    // a faint earthshine on the dark side
    c.fillStyle = `rgba(120,150,220,${(0.08 * (1 - k) / 2).toFixed(3)})`;
    c.fill();
    c.restore();
  }
  function drawPop(t) {
    const c = popCtx;
    if (!pops.length) { if (popDirty) { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, pop.width, pop.height); popDirty = false; } return; }
    popDirty = true;
    c.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
    c.clearRect(0, 0, S.vw, S.vh);
    const fade = (1 - S.focus) * (1 - smooth(0.3, 0.6, S.d));
    const sg = imgs[A.sparkle.src], sb = imgs[A["sparkle-blue"].src];
    pops = pops.filter((p) => {
      const tt = t - p.t0;
      if (tt < 0) return true;
      if (p.type === "drop") {
        if (p.x == null) { [p.x, p.y] = localToScreen(p.it, p.lx, p.ly); }
        const g = 1300, vmax = 620;
        const tv = vmax / g;
        const d = (tt < tv ? 0.5 * g * tt * tt : 0.5 * g * tv * tv + vmax * (tt - tv)) * S.s;
        const fall = p.fall * S.s;
        if (d > fall) return false;
        const spr = imgs[A[p.spr].src];
        const k = p.size * S.s * (p.it.L.k ?? 1) * Math.min(1, tt / 0.12);
        const w = A[p.spr].w * k, h = A[p.spr].h * k;
        c.save();
        c.globalAlpha = (1 - smooth(0.65, 1, d / fall)) * fade;
        c.translate(p.x + Math.sin(tt * 3 + p.sway) * 4 * S.s, p.y + d);
        c.rotate((p.rot + Math.sin(tt * 4 + p.sway) * 3) * DEG);
        if (spr) c.drawImage(spr, -w / 2, -h / 2, w, h);
        c.restore();
        return true;
      }
      if (p.type === "flare") {
        if (tt > 8) return false;
        const it = p.it, R = (A[it.sp.asset] ? A[it.sp.asset].w * 0.3 : 24) * it.ss;
        const burst = Math.exp(-tt * 2.4);
        const pulse = Math.max(0, Math.sin(tt * 4.6 - 1.2)) ** 3 * (1 - smooth(5.5, 8, tt)) * clamp((tt - 0.3) / 0.5);
        const glow = Math.min(1, burst + pulse * 0.75);
        const x = it.sx, y = it.sy;
        c.save();
        c.globalCompositeOperation = "lighter";
        c.globalAlpha = fade;
        const gr = R * (2.4 + 2.6 * glow);
        const g = c.createRadialGradient(x, y, 0, x, y, gr);
        g.addColorStop(0, `rgba(255,250,232,${(0.95 * glow).toFixed(3)})`);
        g.addColorStop(0.18, `rgba(255,232,170,${(0.7 * glow).toFixed(3)})`);
        g.addColorStop(0.5, `rgba(255,200,110,${(0.22 * glow).toFixed(3)})`);
        g.addColorStop(1, "rgba(255,190,100,0)");
        c.fillStyle = g; c.beginPath(); c.arc(x, y, gr, 0, TAU); c.fill();
        // four-point flare, like a star catching the light
        const L = R * (2.5 + 9 * glow);
        for (const [ang, len] of [[0, 1], [Math.PI / 2, 1], [Math.PI / 4, 0.42], [-Math.PI / 4, 0.42]]) {
          const a = ang + tt * 0.2;
          const ex = Math.cos(a) * L * len, ey = Math.sin(a) * L * len;
          for (const [wd, al] of [[Math.max(4, 7 * S.s), 0.25], [Math.max(1.4, 2.2 * S.s), 0.95]]) {
            const lg = c.createLinearGradient(x - ex, y - ey, x + ex, y + ey);
            lg.addColorStop(0, "rgba(255,236,190,0)"); lg.addColorStop(0.5, `rgba(255,250,236,${(al * glow).toFixed(3)})`); lg.addColorStop(1, "rgba(255,236,190,0)");
            c.strokeStyle = lg; c.lineWidth = wd * (len < 1 ? 0.6 : 1); c.lineCap = "round";
            c.beginPath(); c.moveTo(x - ex, y - ey); c.lineTo(x + ex, y + ey); c.stroke();
          }
        }
        // little sparkles blinking around the star
        for (const st of p.sats) {
          const a = Math.max(0, Math.sin(tt * 3.6 + st.ph)) ** 2 * (1 - smooth(5.5, 8, tt)) * clamp((tt - 0.15) / 0.3);
          if (a < 0.02) continue;
          const sx = x + Math.cos(st.a + tt * 0.35) * R * st.d * 1.4, sy = y + Math.sin(st.a + tt * 0.35) * R * st.d * 1.4;
          const w = R * st.s * 3.4 * (0.6 + 0.6 * a);
          c.globalAlpha = a * fade;
          if (sg) c.drawImage(sg, sx - w / 2, sy - w / 2, w, w);
        }
        c.restore();
        return true;
      }
      if (p.type === "comet") {
        const dur = 1.7;
        if (tt > dur + 0.5) return false;
        if (p.x == null) {
          [p.x, p.y] = localToScreen(p.it, 56, -47);
          const ang = (-30 + p.it.srot) * DEG;
          p.cx = p.x + Math.cos(ang) * 260 * S.s; p.cy = p.y + Math.sin(ang) * 260 * S.s;
          p.ex = S.vw * (S.mode === "desk" ? 0.56 : 0.3); p.ey = S.vh * 0.06;
        }
        const at = (tau) => { const q = ease.out3(clamp(tau / dur)), u = 1 - q; return [u * u * p.x + 2 * u * q * p.cx + q * q * p.ex, u * u * p.y + 2 * u * q * p.cy + q * q * p.ey]; };
        const [hx, hy] = at(Math.min(tt, dur));
        const a = (1 - smooth(dur - 0.3, dur + 0.3, tt)) * fade;
        c.save();
        c.globalCompositeOperation = "lighter";
        c.lineCap = "round";
        // the tail: where the head was a moment ago
        let prev = at(Math.min(tt, dur));
        for (let k = 1; k <= 16; k++) {
          const tau = Math.min(tt, dur) - k * 0.03;
          if (tau < 0) break;
          const pt = at(tau), f = 1 - k / 17;
          c.strokeStyle = `rgba(255,${Math.round(214 + 30 * f)},${Math.round(150 + 80 * f)},${(a * f * 0.95).toFixed(3)})`;
          c.lineWidth = Math.max(1, 4.2 * S.s * f);
          c.beginPath(); c.moveTo(prev[0], prev[1]); c.lineTo(pt[0], pt[1]); c.stroke();
          prev = pt;
        }
        if (tt <= dur) {
          const g = c.createRadialGradient(hx, hy, 0, hx, hy, 18 * S.s);
          g.addColorStop(0, `rgba(255,252,240,${a.toFixed(3)})`); g.addColorStop(0.3, `rgba(255,226,160,${(a * 0.6).toFixed(3)})`); g.addColorStop(1, "rgba(255,214,140,0)");
          c.fillStyle = g; c.beginPath(); c.arc(hx, hy, 18 * S.s, 0, TAU); c.fill();
          if (sg && Math.floor(tt * 12) % 2 === 0) { const w = 22 * S.s; c.globalAlpha = a * 0.8; c.drawImage(sg, hx - w / 2, hy - w / 2, w, w); }
        }
        // a puff of light at the lens as it launches
        const lp = clamp(tt / 0.6);
        if (lp < 1) {
          c.globalAlpha = 1;
          c.strokeStyle = `rgba(255,236,190,${((1 - lp) * 0.9 * fade).toFixed(3)})`; c.lineWidth = 1.6;
          c.beginPath(); c.arc(p.x, p.y, (6 + lp * 34) * S.s, 0, TAU); c.stroke();
        }
        c.restore();
        return true;
      }
      if (p.type === "burst") {
        if (tt > 0.95) return false;
        const q = tt / 0.95;
        c.save();
        c.globalCompositeOperation = "lighter";
        const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, 26 * S.s);
        g.addColorStop(0, `rgba(255,246,220,${(0.7 * (1 - q) ** 2).toFixed(3)})`); g.addColorStop(1, "rgba(255,220,150,0)");
        c.fillStyle = g; c.beginPath(); c.arc(p.x, p.y, 26 * S.s, 0, TAU); c.fill();
        for (const pt of p.parts) {
          const d = pt.v * ease.out3(q) * Math.max(0.8, S.s);
          const w = pt.s * 2.4 * (1 - q * 0.6) * Math.max(0.8, S.s);
          c.globalAlpha = (1 - q) * Math.min(1, q * 6);
          const im = pt.blue ? sb : sg;
          if (im) c.drawImage(im, p.x + Math.cos(pt.a) * d - w / 2, p.y + Math.sin(pt.a) * d - w / 2, w, w);
        }
        c.restore();
        return true;
      }
      return false;
    });
  }

  /* ---------------- sky: twinkling sparkles, drifting dust, shooting stars ---------------- */
  function buildSky() {
    const r = rng(7);
    const D = S.D, s = S.s;
    const ecx = S.ox + D.earth.x * s, ecy = S.oy + D.earth.y * s;
    const area = (S.vw * S.vh) / (D.W * D.H * s * s);
    const n = Math.round(D.sparkles * clamp(area, 1, 2.2));
    sparkles = [];
    let guard = 0;
    while (sparkles.length < n && guard++ < n * 30) {
      const x = r() * S.vw, y = r() * S.vh;
      if (Math.hypot(x - ecx, y - ecy) < D.earth.r * s * 1.08) continue;
      const size = [4, 5, 6, 7, 8, 10, 12, 14, 18][(r() * 9) | 0] * Math.sqrt(D.W / 390) * s;
      sparkles.push({ x, y, size, ph: r() * TAU, sp: 1.2 + r() * 1.4, dep: 0.2 + r() * 0.8, blue: r() < 0.12 });
    }
    const nd = Math.round((S.mode === "desk" ? 240 : 120) * clamp(area, 1, 2));
    const dir = S.mode === "desk" ? [0.94, 0.34] : [0.64, 0.77];
    dust = Array.from({ length: nd }, () => ({
      x: r() * S.vw, y: r() * S.vh, sp: (5 + r() * 18) * s * (S.mode === "desk" ? 1 : 1.6), dir,
      sz: (0.5 + r() * r() * 1.3) * Math.max(1, s * 1.2), a: 0.25 + r() * 0.5, ph: r() * TAU,
      col: ["255,246,220", "214,200,255", "170,196,255", "255,226,170"][(r() * 4) | 0],
    }));
  }

  function drawSky(t, dt) {
    const c = skyCtx, { dpr } = S;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, S.vw, S.vh);
    const skyA = smooth(0.15, 0.9, S.introT);
    if (skyA <= 0) return;
    const ecx = S.ox + S.D.earth.x * S.s, ecy = S.oy + S.D.earth.y * S.s;
    const warp = S.a * 0.22 + S.d * S.d * 3.2;
    const vel = Math.abs(S.scroll.v);
    // dust drifts along the nebula, faster while scrolling
    for (const p of dust) {
      const boost = 1 + vel * 40;
      p.x += p.dir[0] * p.sp * dt * boost; p.y += p.dir[1] * p.sp * dt * boost;
      if (p.x > S.vw + 10) p.x -= S.vw + 20; if (p.y > S.vh + 10) p.y -= S.vh + 20;
      const k = 1 + warp * 0.6;
      const x = ecx + (p.x - ecx) * k - S.mouse.x * 4, y = ecy + (p.y - ecy) * k - S.mouse.y * 3;
      const a = p.a * skyA * (0.6 + 0.4 * Math.sin(t * 1.7 + p.ph));
      c.fillStyle = `rgba(${p.col},${a.toFixed(3)})`;
      if (vel > 0.004 || S.d > 0.02) {
        const len = Math.min(60, vel * 2400 + S.d * 50);
        const dx = x - ecx, dy = y - ecy, dl = Math.hypot(dx, dy) || 1;
        c.strokeStyle = c.fillStyle; c.lineWidth = p.sz;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x - (dx / dl) * len, y - (dy / dl) * len); c.stroke();
      } else {
        c.fillRect(x - p.sz / 2, y - p.sz / 2, p.sz, p.sz);
      }
    }
    // sparkles: each one twinkles on its own rhythm
    const sg = imgs[A.sparkle.src], sb = imgs[A["sparkle-blue"].src];
    for (const p of sparkles) {
      const tw = 0.55 + 0.45 * Math.sin(t * p.sp + p.ph);
      const sc = 0.85 + 0.18 * Math.sin(t * p.sp * 1.3 + p.ph);
      const k = 1 + warp * p.dep;
      const x = ecx + (p.x - ecx) * k - S.mouse.x * p.dep * 10, y = ecy + (p.y - ecy) * k - S.mouse.y * p.dep * 7;
      const w = p.size * 2.4 * sc * (1 + S.d * 0.8);
      c.globalAlpha = tw * skyA * (1 - S.focus * 0.4);
      const im = p.blue ? sb : sg;
      if (im) c.drawImage(im, x - w / 2, y - w / 2, w, w);
    }
    c.globalAlpha = 1;
    // shooting stars
    if (!reduce && S.introT > 5 && !album.open && t > S.nextShoot) {
      const r = Math.random;
      const ang = (S.mode === "desk" ? 20 : 50) * DEG + (r() - 0.5) * 0.35;
      shooting.push({ x: S.vw * (0.05 + r() * 0.6), y: S.vh * (0.03 + r() * 0.3), ang, t0: t, len: (140 + r() * 120) * Math.max(0.7, S.s) });
      S.nextShoot = t + 4 + r() * 6;
    }
    shooting = shooting.filter((m) => t - m.t0 < 1.1);
    for (const m of shooting) {
      const q = (t - m.t0) / 1.1;
      const dist = ease.out3(q) * Math.max(S.vw, S.vh) * 0.55;
      const hx = m.x + Math.cos(m.ang) * dist, hy = m.y + Math.sin(m.ang) * dist;
      const tx = hx - Math.cos(m.ang) * m.len * (1 - q * 0.6), ty = hy - Math.sin(m.ang) * m.len * (1 - q * 0.6);
      const a = Math.sin(Math.PI * q) * skyA;
      const g = c.createLinearGradient(tx, ty, hx, hy);
      g.addColorStop(0, "rgba(255,236,190,0)"); g.addColorStop(1, `rgba(255,244,214,${a})`);
      c.strokeStyle = g; c.lineWidth = 1.6; c.lineCap = "round";
      c.beginPath(); c.moveTo(tx, ty); c.lineTo(hx, hy); c.stroke();
      c.fillStyle = `rgba(255,248,226,${a})`; c.beginPath(); c.arc(hx, hy, 2.2, 0, TAU); c.fill();
    }
  }

  /* ---------------- nebula + the stardust that flows along it ---------------- */
  function setNebula() {
    const a = A[S.D.nebula.asset];
    nebulaImg.src = a.src;
    nebulaImg.style.width = a.w + "px"; nebulaImg.style.height = a.h + "px";
  }
  function catmull(P, n) {
    const out = []; const Q = [P[0], ...P, P[P.length - 1]];
    for (let i = 1; i < Q.length - 2; i++) {
      const [p0, p1, p2, p3] = [Q[i - 1], Q[i], Q[i + 1], Q[i + 2]];
      for (let k = 0; k < n; k++) {
        const t = k / n, t2 = t * t, t3 = t2 * t;
        out.push([0, 1].map((j) => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)));
      }
    }
    out.push(P[P.length - 1]);
    return out;
  }
  function buildFlow() {
    const pts = catmull(S.D.nebula.path, 40);
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    curve = { pts, cum, total: cum[cum.length - 1] };
    const r = rng(23);
    const n = S.mode === "desk" ? 420 : 190;
    flow = Array.from({ length: n }, () => {
      const off = gauss(r) * 0.42;
      return { u: r(), off, sp: 0.007 + r() * 0.016, sz: 0.8 + r() * r() * 2.6, life: r(), lsp: 0.12 + r() * 0.3, col: pal(Math.abs(off) / 1.05 + (r() - 0.5) * 0.16) };
    });
  }
  function curveAt(u) {
    const { pts, cum, total } = curve;
    const d = clamp(u) * total;
    let lo = 0, hi = cum.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] < d) lo = m; else hi = m; }
    const seg = cum[hi] - cum[lo] || 1, f = (d - cum[lo]) / seg;
    const a = pts[lo], b = pts[hi];
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, (b[0] - a[0]) / seg, (b[1] - a[1]) / seg];
  }
  function nebulaMatrix(t) {
    // world transform for the nebula band: drifts, breathes, zooms with the camera
    const rot = (Math.sin(t * 0.07) * 1.2 + S.a * 5) * DEG;
    const z = S.zoom * (1 + 0.012 * Math.sin(t * 0.21)) * (1 + S.d * 0.6);
    return { rot, z };
  }
  function placeNebula(t, m) {
    const a = A[S.D.nebula.asset], E = S.D.earth, s = S.s;
    const reveal = ease.inOut3(clamp((S.introT - 0.6) / 1.7));
    nebulaImg.style.transform = `translate3d(${(S.ox + E.x * s).toFixed(2)}px,${(S.oy + E.y * s).toFixed(2)}px,0) rotate(${(m.rot / DEG).toFixed(3)}deg) scale(${(s * m.z).toFixed(4)}) translate(${a.x - E.x}px,${a.y - E.y}px)`;
    nebulaImg.style.opacity = (smooth(0.6, 0.9, S.introT) * (1 - S.focus * 0.35) * (1 - smooth(0.6, 0.85, S.d))).toFixed(3);
    if (reveal < 1) {
      // the band unrolls outwards from the earth, like thread being stitched
      const cx = E.x - a.x, cy = E.y - a.y, R = E.r * 0.9 + reveal * Math.hypot(a.w, a.h) * 0.62;
      const m2 = `radial-gradient(circle at ${cx}px ${cy}px, #000 ${R}px, transparent ${R + E.r * 0.9}px)`;
      nebulaImg.style.webkitMaskImage = m2; nebulaImg.style.maskImage = m2;
      nebulaImg._masked = true;
    } else if (nebulaImg._masked) {
      nebulaImg.style.webkitMaskImage = "none"; nebulaImg.style.maskImage = "none"; nebulaImg._masked = false;
    }
  }

  /* ---------------- satellite swarm + engraved orbits ---------------- */
  const SW_COLS = ["255,250,236", "246,226,170", "230,236,255", "255,214,140"];
  function buildSwarm() {
    const r = rng(2);
    swarm = Array.from({ length: S.D.swarm }, () => {
      const a = r() < 0.85 ? 1.06 + r() * 0.44 : 1.5 + r() * 0.25;
      return { a, inc: -1.2 + r() * 2.4, node: r() * TAU, ph: r() * TAU, sp: (0.25 + r() * 0.45) / a ** 1.5, col: (r() * 4) | 0, s: [0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.2, 1.6][(r() * 8) | 0] };
    });
  }
  const buckets = Array.from({ length: 24 }, () => []);
  function drawWorld(t, m) {
    const { dpr, s, D } = S;
    const E = D.earth;
    const ecx = S.ox + E.x * s, ecy = S.oy + E.y * s;
    const it = S.introT;
    // ---- mid canvas: flowing stardust (nebula space), back orbits, back satellites ----
    let c = midCtx;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, S.vw, S.vh);
    const flowA = smooth(1.6, 2.8, it) * (1 - smooth(0.5, 0.8, S.d)) * (1 - S.focus * 0.4);
    if (flowA > 0 && curve) {
      const cs = Math.cos(m.rot), sn = Math.sin(m.rot), k = s * m.z * dpr;
      c.setTransform(k * cs, k * sn, -k * sn, k * cs, (ecx) * dpr - (E.x * cs - E.y * sn) * k, (ecy) * dpr - (E.x * sn + E.y * cs) * k);
      const W = D.nebula.width;
      const c1 = ((t * 0.055) % 1.5) - 0.25, c2 = c1 - 0.75;
      const speed = 1 + Math.abs(S.scroll.v) * 30;
      c.lineCap = "round";
      for (const f of flow) {
        f.u += f.sp * clock.dt * speed; if (f.u > 1) f.u -= 1;
        f.life += f.lsp * clock.dt;
        const [x, y, tx, ty] = curveAt(f.u);
        const off = f.off * W;
        const hx = x - ty * off, hy = y + tx * off;
        const [x2, y2, tx2, ty2] = curveAt(f.u - 0.012 * (1 + f.sz * 0.3));
        const bx = x2 - ty2 * off, by = y2 + tx2 * off;
        const pulse = Math.max(Math.exp(-(((f.u - c1) / 0.07) ** 2)), Math.exp(-(((f.u - c2) / 0.07) ** 2)));
        const life = Math.sin(Math.PI * (f.life % 1));
        const edge = smooth(0, 0.05, f.u) * (1 - smooth(0.95, 1, f.u));
        const a = flowA * life * edge * (0.4 + 0.6 * pulse);
        if (a < 0.02) continue;
        c.strokeStyle = `rgba(${f.col},${(a * 0.55).toFixed(3)})`;
        c.lineWidth = f.sz * 0.55;
        c.beginPath(); c.moveTo(bx, by); c.lineTo(hx, hy); c.stroke();
        c.fillStyle = `rgba(${f.col},${a.toFixed(3)})`;
        c.beginPath(); c.arc(hx, hy, f.sz * 0.62, 0, TAU); c.fill();
        if (pulse > 0.45) { c.fillStyle = `rgba(${f.col},${(a * 0.16).toFixed(3)})`; c.beginPath(); c.arc(hx, hy, f.sz * 2.6, 0, TAU); c.fill(); }
      }
    }
    // satellites and orbits live in "earth radius" units
    const R = E.r * s * S.zoom * S.gScale;
    const swarmA = smooth(1.1, 2.0, it) * (1 - smooth(0.55, 0.85, S.d));
    const spread = (0.6 + 0.4 * ease.out3(clamp((it - 1.1) / 1.1))) * (1 + S.a * 0.3 + S.d * 1.5 + S.focus * 0.1);
    const orbitA = smooth(1.2, 1.6, it) * (1 - smooth(0.4, 0.7, S.d)) * 0.45;
    const draw = ease.inOut3(clamp((it - 1.2) / 1.3));
    const fc = frontCtx;
    fc.setTransform(dpr, 0, 0, dpr, 0, 0);
    fc.clearRect(0, 0, S.vw, S.vh);
    if (orbitA > 0.01) {
      for (const cx of [c, fc]) { cx.setTransform(R * dpr, 0, 0, R * dpr, ecx * dpr, ecy * dpr); cx.lineWidth = (1.2 * s) / R; }
      D.orbits.forEach(([rx, ry, ang], k) => {
        const ca = Math.cos(ang * DEG), sa = Math.sin(ang * DEG);
        const a0 = k * 2.1;
        const pt = (a) => { const x = Math.cos(a) * rx * spread, y = Math.sin(a) * ry * spread; return [x * ca - y * sa, x * sa + y * ca]; };
        // back half on the mid canvas, front half over the globe
        for (const [cx, front2] of [[c, false], [fc, true]]) {
          cx.strokeStyle = `rgba(236,224,196,${orbitA.toFixed(3)})`;
          cx.beginPath();
          let pen = false;
          for (let i = 0; i <= 160; i++) {
            const a = a0 + (i / 160) * TAU * draw;
            const isFront = Math.sin(a) > 0;
            if (isFront !== front2) { pen = false; continue; }
            const [x, y] = pt(a);
            if (!pen) { cx.moveTo(x, y); pen = true; } else cx.lineTo(x, y);
          }
          cx.stroke();
        }
        // a bead travelling along each orbit
        const ab = t * (k ? -0.22 : 0.3) + k * 2;
        const [bx, by] = pt(ab);
        const bc = Math.sin(ab) > 0 ? fc : c;
        bc.fillStyle = `rgba(255,236,190,${(orbitA * 2).toFixed(3)})`;
        bc.beginPath(); bc.arc(bx, by, (2.4 * s) / R, 0, TAU); bc.fill();
        bc.fillStyle = `rgba(255,236,190,${(orbitA * 0.5).toFixed(3)})`;
        bc.beginPath(); bc.arc(bx, by, (7 * s) / R, 0, TAU); bc.fill();
      });
    }
    if (swarmA > 0.01) {
      for (const b of buckets) b.length = 0;
      for (const p of swarm) {
        const th = p.ph + p.sp * t;
        let x = Math.cos(th) * p.a, y = Math.sin(th) * p.a;
        const z = y * Math.sin(p.inc); y *= Math.cos(p.inc);
        const cn = Math.cos(p.node), sn = Math.sin(p.node);
        const X = (x * cn - y * sn) * spread, Y = (x * sn + y * cn) * spread * 0.92;
        const isFront = z >= 0;
        if (!isFront && X * X + Y * Y < 0.98) continue;
        const ab = Math.min(2, Math.floor(((z + 1.75) / 3.5) * 3));
        buckets[(isFront ? 12 : 0) + p.col * 3 + ab].push(X, Y, (p.s * s * (0.8 + 0.3 * (z + 1))) / R, p.s);
      }
      for (let bi = 0; bi < 24; bi++) {
        const list = buckets[bi]; if (!list.length) continue;
        const cx = bi >= 12 ? fc : c;
        const col = SW_COLS[Math.floor((bi % 12) / 3)];
        const a = swarmA * 0.86 * (0.55 + 0.45 * ((bi % 3) + 0.5) / 3);
        cx.setTransform(R * dpr, 0, 0, R * dpr, ecx * dpr, ecy * dpr);
        cx.fillStyle = `rgba(${col},${(a * 0.18).toFixed(3)})`;
        cx.beginPath();
        for (let i = 0; i < list.length; i += 4) if (list[i + 3] >= 1.5) { cx.moveTo(list[i] + list[i + 2] * 2.2, list[i + 1]); cx.arc(list[i], list[i + 1], list[i + 2] * 2.2, 0, TAU); }
        cx.fill();
        cx.fillStyle = `rgba(${col},${a.toFixed(3)})`;
        cx.beginPath();
        for (let i = 0; i < list.length; i += 4) { cx.moveTo(list[i] + list[i + 2], list[i + 1]); cx.arc(list[i], list[i + 1], list[i + 2], 0, TAU); }
        cx.fill();
      }
    }
  }

  /* ---------------- WebGL globe ---------------- */
  const PAD = 1.34;
  const FRAG = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 o;
uniform sampler2D uDay, uNight, uClouds, uLand;
uniform float uRot, uTilt, uCloud, uGlow, uBright;
uniform vec3 uLight;
const float PI = 3.14159265;
vec4 atmos(float r, vec2 p) {
  float d = max(r - 1.0, 0.0);
  float g = pow(clamp(1.0 - d / 0.3, 0.0, 1.0), 2.2) * 0.62 + exp(-d * 30.0) * 0.35;
  float lit = clamp(dot(normalize(vec3(p, 0.25)), normalize(uLight)) * 0.55 + 0.62, 0.2, 1.0);
  vec3 col = mix(vec3(0.43, 0.63, 1.0), vec3(0.78, 0.87, 1.0), exp(-d * 16.0));
  float a = g * lit * uGlow;
  return vec4(col * a, a);
}
void main() {
  vec2 p = (vUv * 2.0 - 1.0) * ${PAD.toFixed(2)};
  p.y = -p.y;
  float r = length(p);
  vec4 at = atmos(r, p);
  float aa = clamp((1.0 - r) / max(fwidth(r), 1e-4) + 0.5, 0.0, 1.0);
  if (aa <= 0.0) { o = at; return; }
  vec2 q = p / max(r, 1.0);
  float z = sqrt(max(1.0 - dot(q, q), 0.0));
  float ct = cos(uTilt), st = sin(uTilt);
  float y2 = q.y * ct - z * st, z2 = q.y * st + z * ct;
  float lat = asin(clamp(-y2, -1.0, 1.0));
  float lon = atan(q.x, z2) + uRot;
  vec2 uv = vec2(fract((lon + PI) / (2.0 * PI)), 0.5 - lat / PI);
  vec2 dx = dFdx(uv), dy = dFdy(uv);
  if (abs(dx.x) > 0.5) dx.x -= sign(dx.x);
  if (abs(dy.x) > 0.5) dy.x -= sign(dy.x);
  vec3 day = textureGrad(uDay, uv, dx, dy).rgb;
  float land = textureGrad(uLand, uv, dx, dy).r;
  float night = textureGrad(uNight, uv, dx, dy).r;
  float cl = textureGrad(uClouds, vec2(fract(uv.x + uCloud), uv.y), dx, dy).r;
  vec3 N = vec3(q, z);
  vec3 L = normalize(uLight);
  float nd = dot(N, L);
  float dk = clamp(nd * 1.05 + 0.6, 0.0, 1.0);
  vec3 col = day * (0.16 + 0.9 * dk);
  col += vec3(0.925, 0.94, 0.965) * cl * 0.72 * dk + vec3(0.12, 0.14, 0.22) * cl * 0.2 * (1.0 - dk);
  vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
  col += (1.0 - land) * pow(max(dot(N, H), 0.0), 60.0) * vec3(0.63, 0.7, 0.82) * 0.4;
  col += clamp(-nd * 2.2, 0.0, 1.0) * night * vec3(1.0, 0.78, 0.47) * 0.95 * (1.0 - cl * 0.7);
  float rim = pow(1.0 - z, 3.0);
  col = col * (1.0 - rim * 0.45) + vec3(0.43, 0.63, 0.98) * rim * 0.5 * clamp(dk + 0.2, 0.0, 1.0);
  col = col * vec3(1.04, 1.0, 0.94) + vec3(0.024, 0.016, 0.0);
  col = mix(col, vec3(1.0, 0.97, 0.92), uBright);
  o = vec4(col, 1.0) * aa + at * (1.0 - aa);
}`;
  const VERT = `#version 300 es
in vec2 aPos; out vec2 vUv;
void main() { vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }`;
  function toGL1(src, frag) {
    let s = src.replace("#version 300 es\n", "");
    if (frag) {
      s = "#extension GL_OES_standard_derivatives : enable\n" + s.replace("in vec2 vUv; out vec4 o;", "varying vec2 vUv;").replace(/textureGrad\((\w+), ([^,]+?(?:\([^)]*\))?[^,]*?), dx, dy\)/g, "texture2D($1, $2)").replace(/\bo = /g, "gl_FragColor = ");
    } else {
      s = s.replace("in vec2 aPos; out vec2 vUv;", "attribute vec2 aPos; varying vec2 vUv;");
    }
    return s;
  }
  function initGL() {
    const opts = { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: CAPTURE };
    let g = globe.getContext("webgl2", opts), v2 = true;
    if (!g) { v2 = false; g = globe.getContext("webgl", opts) || globe.getContext("experimental-webgl", opts); if (g) g.getExtension("OES_standard_derivatives"); }
    if (!g) return null;
    const sh = (type, src) => { const x = g.createShader(type); g.shaderSource(x, src); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(x)); return x; };
    const prog = g.createProgram();
    g.attachShader(prog, sh(g.VERTEX_SHADER, v2 ? VERT : toGL1(VERT, false)));
    g.attachShader(prog, sh(g.FRAGMENT_SHADER, v2 ? FRAG : toGL1(FRAG, true)));
    g.linkProgram(prog);
    if (!g.getProgramParameter(prog, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(prog));
    g.useProgram(prog);
    const buf = g.createBuffer();
    g.bindBuffer(g.ARRAY_BUFFER, buf);
    g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW);
    const loc = g.getAttribLocation(prog, "aPos");
    g.enableVertexAttribArray(loc); g.vertexAttribPointer(loc, 2, g.FLOAT, false, 0, 0);
    const aniso = g.getExtension("EXT_texture_filter_anisotropic");
    const tex = (key, unit, name) => {
      const t = g.createTexture();
      g.activeTexture(g.TEXTURE0 + unit); g.bindTexture(g.TEXTURE_2D, t);
      g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false);
      g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, imgs[A[key].src]);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.REPEAT);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR);
      if (v2) { g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); if (aniso) g.texParameterf(g.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); }
      else g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR);
      g.uniform1i(g.getUniformLocation(prog, name), unit);
    };
    tex("earth-day", 0, "uDay"); tex("earth-night", 1, "uNight"); tex("earth-clouds", 2, "uClouds"); tex("earth-land", 3, "uLand");
    const U = {};
    for (const n of ["uRot", "uTilt", "uCloud", "uGlow", "uBright", "uLight"]) U[n] = g.getUniformLocation(prog, n);
    const L = [-0.35, -0.35, 0.87];
    g.uniform3f(U.uLight, ...L);
    return {
      draw(rot, tilt, cloud, glow, bright) {
        g.viewport(0, 0, globe.width, globe.height);
        g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT);
        g.uniform1f(U.uRot, rot * DEG); g.uniform1f(U.uTilt, tilt * DEG); g.uniform1f(U.uCloud, cloud);
        g.uniform1f(U.uGlow, glow); g.uniform1f(U.uBright, bright);
        g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
      },
    };
  }
  let globeBucket = 0, globeCss = 0;
  function sizeGlobe(force) {
    const gz = S.zoom * S.gScale;
    const bucket = gz < 1.25 ? 1 : gz < 2 ? 1.6 : 2.4;
    const css = 2 * S.D.earth.r * PAD * S.s;
    if (!force && bucket === globeBucket && css === globeCss) return;
    globeBucket = bucket; globeCss = css;
    globe.style.width = globe.style.height = css + "px";
    const px = Math.min(2048, Math.round(css * S.dpr * bucket));
    if (globe.width !== px) { globe.width = px; globe.height = px; }
  }
  function drawGlobe(t) {
    sizeGlobe(false);
    const E = S.D.earth;
    const cx = S.ox + E.x * S.s, cy = S.oy + E.y * S.s;
    globe.style.transform = `translate3d(${(cx - globeCss / 2).toFixed(2)}px,${(cy - globeCss / 2).toFixed(2)}px,0) scale(${(S.zoom * S.gScale).toFixed(4)})`;
    const alpha = smooth(0.0, 0.22, S.introT);
    globe.style.opacity = alpha.toFixed(3);
    if (gl && alpha > 0) gl.draw(S.lon, S.tilt, t * 0.0035, smooth(0.1, 0.9, S.introT) * (1 + S.d * 0.8), smooth(0.6, 1, S.d) * 0.5);
  }

  /* ---------------- city pins ---------------- */
  function project(lon, lat) {
    const la = lat * DEG, lo = (lon - S.lon) * DEG, tt = S.tilt * DEG;
    const x = Math.cos(la) * Math.sin(lo), z2 = Math.cos(la) * Math.cos(lo), y2 = -Math.sin(la);
    return { x, y: y2 * Math.cos(tt) + z2 * Math.sin(tt), z: -y2 * Math.sin(tt) + z2 * Math.cos(tt) };
  }
  function pinScreen(i) {
    // where the star sits: the city's true spot on the globe, nudged by its offset so close cities don't overlap
    const pl = CFG.places[i], E = S.D.earth;
    const p = project(pl.lon, pl.lat), R = E.r * S.s * S.zoom * S.gScale;
    const dx = S.ox + E.x * S.s + p.x * R, dy = S.oy + E.y * S.s + p.y * R;
    const off = pl.offset || [0, 0], f = S.mode === "mob" ? 1.35 : 1;
    return { x: dx + off[0] * R * f, y: dy + off[1] * R * f, z: p.z, dx, dy, side: off[0] < 0 ? -1 : 1 };
  }
  function buildPins() {
    pinsEl.textContent = "";
    pins = CFG.places.map((pl, i) => {
      const b = document.createElement("button");
      const side = (pl.offset || [1])[0] < 0 ? "left" : "right";
      b.type = "button"; b.className = `pin pin--${side}`;
      b.setAttribute("aria-label", `打开相册：${pl.name}`);
      b.innerHTML = `<b></b><i></i><i></i><img src="${A.pin.src}" alt=""><span class="pin__name">${esc(pl.name)}</span>`;
      b.style.width = b.style.height = A.pin.w + "px";
      b.addEventListener("click", (e) => { e.stopPropagation(); openAlbum(i); });
      b.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") showTag(i); });
      b.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") hideTag(); });
      b.addEventListener("focus", () => showTag(i));
      b.addEventListener("blur", hideTag);
      pinsEl.append(b);
      return { b, rings: b.querySelectorAll("i"), glow: b.querySelector("b"), star: b.querySelector("img"), name: b.querySelector(".pin__name"), hover: 0, a: 0, p: null };
    });
  }
  function placePins(t) {
    pins.forEach((pn, i) => {
      const st = 4.3 + i * 0.16;
      const q = clamp((S.introT - st) / 0.35);
      const p = pinScreen(i);
      const vis = smooth(0.02, 0.2, p.z);
      const isSel = album.open && album.place === i;
      const a = clamp(q * 3) * vis * (1 - smooth(0.04, 0.2, S.a)) * (isSel ? 1 - album.fly : 1 - S.focus);
      pn.a = a; pn.p = p; pn.q = q;
      pn.hover += ((S.tagI === i ? 1 : 0) - pn.hover) * 0.2;
      const sc = (1.8 - 0.8 * ease.back(q, 1.7)) * (0.6 + 0.4 * Math.max(0, p.z)) * S.D.pin * (1 + pn.hover * 0.25) * S.s * (1 + 0.05 * Math.sin(t * 2.2 + i));
      const rot = Math.sin(t * 0.8 + i * 1.7) * 8 + pn.hover * 18;
      pn.b.style.transform = `translate3d(${p.x.toFixed(2)}px,${p.y.toFixed(2)}px,0) translate(-50%,-50%) scale(${sc.toFixed(4)})`;
      pn.star.style.transform = `rotate(${rot.toFixed(2)}deg)`;
      pn.name.style.opacity = clamp((S.introT - st - 0.3) / 0.4).toFixed(3);
      pn.b.style.opacity = a.toFixed(3);
      pn.b.style.pointerEvents = a > 0.35 && !album.open ? "auto" : "none";
      pn.b.tabIndex = a > 0.35 ? 0 : -1;
      // landing ring + a slow heartbeat ring
      const r0 = clamp((S.introT - st) / 0.9);
      const r1 = ((t * 0.42 + i * 0.29) % 1);
      [[r0 < 1 ? r0 : 1, 2.6, 1], [r1, 2.2, 0.55]].forEach(([rp, max, k], j) => {
        pn.rings[j].style.transform = `translate(-50%,-50%) scale(${(0.35 + rp * max).toFixed(3)})`;
        pn.rings[j].style.opacity = (rp >= 1 ? 0 : (1 - rp) * k * (j ? smooth(5, 6, S.introT) : 1)).toFixed(3);
      });
      pn.glow.style.opacity = (0.6 + 0.4 * Math.sin(t * 2 + i)).toFixed(3);
    });
  }
  function drawPinThreads(t) {
    // a dashed thread from each star back to the city's true spot (a small gold dot on the globe)
    const c = frontCtx;
    c.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
    c.lineWidth = Math.max(1, 1.2 * S.s);
    c.setLineDash([3 * S.s + 1, 3 * S.s + 1]);
    for (const pn of pins) {
      if (!pn.p || pn.a <= 0.01) continue;
      const p = pn.p, draw = ease.out3(clamp((pn.q - 0.2) / 0.8));
      c.strokeStyle = `rgba(246,230,190,${(pn.a * 0.85).toFixed(3)})`;
      c.beginPath(); c.moveTo(p.dx, p.dy); c.lineTo(lerp(p.dx, p.x, draw), lerp(p.dy, p.y, draw)); c.stroke();
      const r = Math.max(1.6, 2.6 * S.s);
      c.fillStyle = `rgba(255,226,150,${pn.a.toFixed(3)})`;
      c.beginPath(); c.arc(p.dx, p.dy, r, 0, TAU); c.fill();
      const pr = (t * 0.8 + pn.p.dx * 0.01) % 1;
      c.strokeStyle = `rgba(255,226,150,${(pn.a * (1 - pr) * 0.7).toFixed(3)})`;
      c.setLineDash([]); c.beginPath(); c.arc(p.dx, p.dy, r + pr * 9 * S.s, 0, TAU); c.stroke();
      c.setLineDash([3 * S.s + 1, 3 * S.s + 1]);
    }
    c.setLineDash([]);
  }

  /* ---------------- hover tag: a paper luggage tag hung on the star ---------------- */
  function showTag(i) {
    if (album.open || S.introT < 4.5) return;
    if (S.tagI !== i) {
      preloadPlace(i);
      const pl = CFG.places[i], n = (pl.photos || []).length;
      tagCard.querySelector(".tag__en").textContent = `NO. ${String(i + 1).padStart(2, "0")} · ${pl.en || ""}`;
      tagCard.querySelector(".tag__name").textContent = pl.name;
      tagCard.querySelector(".tag__hint").textContent = n ? `点击打开相册 · ${n} 张照片` : "点击打开相册";
      S.tagT0 = clock.t;
    }
    S.tagI = i; S.tagOut = 0;
  }
  function hideTag() { if (S.tagI >= 0) { S.lastTag = S.tagI; S.tagOut = clock.t; } S.tagI = -1; }
  function placeTag(t) {
    const i = S.tagI >= 0 ? S.tagI : S.lastTag;
    if (i == null || i < 0) { tagCard.style.opacity = 0; tagLine.style.opacity = 0; return; }
    const out = S.tagI < 0 ? clamp((t - S.tagOut) / 0.2) : 0;
    const hp = clamp((t - S.tagT0) / 0.42);
    const p = pinScreen(i);
    const D = S.D;
    let dx = D.tagOffset[0] * S.s * p.side, dy = D.tagOffset[1] * S.s;
    if (p.x + dx + 80 * S.s > S.vw || p.x + dx - 80 * S.s < 0) dx = -dx;
    if (p.y + dy - 90 * S.s < 0) dy = -dy * 0.6;
    const tx = p.x + dx, ty = p.y + dy;
    const sc = (1.6 - 0.6 * ease.back(hp, 1.6)) * (D.tagW / 128) * S.s * (1 - out * 0.3);
    tagCard.style.transform = `translate3d(${tx.toFixed(1)}px,${ty.toFixed(1)}px,0) translate(-50%,-50%) rotate(${(6 * (1 - hp) - 4 + Math.sin(t * 1.3) * 1.2).toFixed(2)}deg) scale(${sc.toFixed(4)})`;
    const a = clamp(hp * 3) * (1 - out) * (1 - S.a * 4);
    tagCard.style.opacity = a.toFixed(3);
    tagLine.setAttribute("x1", p.x.toFixed(1)); tagLine.setAttribute("y1", p.y.toFixed(1));
    tagLine.setAttribute("x2", (p.x + (tx - p.x) * ease.out3(hp)).toFixed(1)); tagLine.setAttribute("y2", (p.y + (ty - p.y) * ease.out3(hp)).toFixed(1));
    tagLine.style.opacity = a.toFixed(3);
  }

  /* ---------------- transitions on the fx canvas ---------------- */
  let fxDirty = true;
  function drawFx() {
    const c = fxCtx, { dpr, vw, vh } = S;
    const it = S.introT;
    const diag = Math.hypot(vw, vh);
    const E = S.D.earth;
    const ecx = S.ox + E.x * S.s, ecy = S.oy + E.y * S.s;
    const eR = E.r * S.s * S.zoom * S.gScale;
    const introOn = it < 1.0;
    const outroOn = S.f > 0.001;
    if (!introOn && !outroOn) { if (fxDirty) { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, fx.width, fx.height); fxDirty = false; } return; }
    fxDirty = true;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, vw, vh);
    const P = [vw * 0.82, vh * 0.22];
    const k = clamp(Math.min(vw, vh) / 720, 0.65, 1.5);
    if (it < 0) {
      // the warm light chapter 01 ended on gathers back into the shooting star...
      const pre = Math.max(0, S.pre);
      const far = Math.hypot(Math.max(P[0], vw - P[0]), Math.max(P[1], vh - P[1]));
      const base = 1 - smooth(0.04, 0.38, pre);
      if (base > 0) {
        const g0 = c.createRadialGradient(P[0], P[1], 0, P[0], P[1], far);
        g0.addColorStop(0, `rgba(255,251,240,${base})`); g0.addColorStop(0.55, `rgba(250,228,184,${base})`); g0.addColorStop(1, `rgba(238,196,132,${base})`);
        c.fillStyle = g0; c.fillRect(0, 0, vw, vh);
      }
      const R = lerp(far * 1.02, 30 * k, ease.inOut3(clamp(pre / 0.5)));
      const ga = 1 - smooth(0.3, 0.55, pre);
      const g = c.createRadialGradient(P[0], P[1], 0, P[0], P[1], R);
      g.addColorStop(0, `rgba(255,253,246,${ga})`); g.addColorStop(0.4, `rgba(255,238,200,${0.95 * ga})`); g.addColorStop(0.8, `rgba(246,210,150,${0.6 * ga})`); g.addColorStop(1, "rgba(238,196,132,0)");
      c.fillStyle = g; c.fillRect(0, 0, vw, vh);
      // ...which sweeps down across the sky and lands on the earth
      if (pre > 0.25 && window.LUComet) {
        const C = [vw * 0.5, vh * 0.02], T = [ecx, ecy];
        const fn = (u) => window.LUComet.bez(P, C, T, u);
        const uq = clamp((pre - 0.25) / (PRE - 0.25));
        const u = ease.inOut3(uq);
        const pts = window.LUComet.trail(fn, u, 0.5 * Math.min(1, uq * 2 + 0.1), 32);
        window.LUComet.draw(c, pts.length > 1 ? pts : [fn(u), fn(Math.max(0, u - 0.01))], { scale: k * (1.25 - 0.45 * uq), alpha: 1, t: pre + 3, seed: 7 });
      }
    } else if (introOn) {
      // impact: a flash and a ring, out of which the world grows
      const q = clamp(it / 1.0);
      const R = eR * (0.6 + 2.2 * ease.out3(q)) + 30 * k;
      const g = c.createRadialGradient(ecx, ecy, 0, ecx, ecy, R);
      g.addColorStop(0, `rgba(255,252,240,${(0.95 * (1 - q) ** 1.5).toFixed(3)})`); g.addColorStop(0.35, `rgba(255,228,170,${(0.5 * (1 - q) ** 1.5).toFixed(3)})`); g.addColorStop(1, "rgba(255,214,140,0)");
      c.fillStyle = g; c.fillRect(0, 0, vw, vh);
      for (const [d, w] of [[0, 2], [0.12, 1]]) {
        const rq = clamp((it - d) / 0.9);
        if (rq <= 0 || rq >= 1) continue;
        c.strokeStyle = `rgba(255,236,190,${(0.85 * (1 - rq)).toFixed(3)})`; c.lineWidth = w * Math.max(1, S.s);
        c.beginPath(); c.arc(ecx, ecy, eR * 0.9 + rq * Math.max(vw, vh) * 0.45, 0, TAU); c.stroke();
      }
    }
    if (outroOn) {
      // diving through the earth opens onto a warm evening light: the next chapter
      const f = S.f;
      const R = lerp(eR * 1.05, diag * 1.15, ease.inOut3(f));
      const g = c.createRadialGradient(ecx, ecy, 0, ecx, ecy, R);
      g.addColorStop(0, `rgba(255,251,242,${f})`); g.addColorStop(0.35, `rgba(255,230,186,${f})`);
      g.addColorStop(0.7, `rgba(246,186,118,${f * 0.85})`); g.addColorStop(1, "rgba(246,186,118,0)");
      c.fillStyle = g; c.fillRect(0, 0, vw, vh);
      const wash = smooth(0.55, 0.95, f);
      if (wash > 0) { c.fillStyle = `rgba(246,226,196,${wash})`; c.fillRect(0, 0, vw, vh); }
    }
  }

  /* ---------------- misc layers ---------------- */
  let marqueeW = 0;
  function buildMarquee() {
    const span = marquee.firstElementChild;
    span.textContent = (CFG.marquee || "THE WORLD WE SHARED ✦ ").repeat(4);
    marqueeW = span.offsetWidth / 4;
  }
  const frameEl = $("frame");
  frameEl.querySelectorAll(".frame__corner").forEach((c) => { c.style.backgroundImage = `url("${A["gstar-puffy"].src}")`; });
  function placeFrame() {
    // the gilt border draws itself in from the corners, and steps aside for the album and the dive
    const q = ease.inOut3(clamp((S.introT - 0.25) / 1.4));
    const inset = (50 * (1 - q)).toFixed(2) + "%";
    for (const r of frameEl.querySelectorAll(".frame__rule")) r.style.clipPath = q >= 1 ? "none" : `inset(${inset} ${inset} ${inset} ${inset})`;
    const cq = clamp((S.introT - 1.2) / 0.5);
    frameEl.querySelectorAll(".frame__corner").forEach((c, i) => { c.style.transform = `scale(${ease.back(cq, 2).toFixed(3)}) rotate(${((1 - cq) * -120).toFixed(1)}deg)`; });
    frameEl.style.opacity = ((1 - S.focus * 0.7) * (1 - smooth(0.45, 0.7, S.d))).toFixed(3);
  }
  function placeMisc(t) {
    placeFrame();
    const p = S.scroll.p;
    const a = smooth(0.01, 0.1, p) * (1 - smooth(0.5, 0.68, p)) * 0.95;
    const E = S.D.earth;
    if (!marqueeW) buildMarquee();
    const x = -(((t * 26 + p * S.vw * 2.2) % (marqueeW || 1)) + 0);
    marquee.style.transform = `translate3d(${x.toFixed(1)}px,${(S.oy + E.y * S.s - S.vh / 2).toFixed(1)}px,0)`;
    marquee.style.opacity = a.toFixed(3);
    hud.style.opacity = (smooth(4.2, 5, S.introT) * (1 - S.focus) * (1 - smooth(0.7, 0.85, p))).toFixed(3);
    hint.style.opacity = (smooth(4.8, 5.6, S.introT) * (1 - smooth(0.003, 0.04, p)) * (1 - S.focus)).toFixed(3);
    hint.lastElementChild.style.transform = `scaleY(${(0.35 + 0.65 * ((t * 0.7) % 1)).toFixed(3)})`;
    const gi = CAPTURE ? 0 : Math.floor(t * 12); // grain shimmer (held still while filming)
    grainEl.style.transform = `translate(${((gi * 37) % 60) - 30}px,${((gi * 53) % 60) - 30}px)`;
    document.querySelector(".paper").style.transform = `translate3d(${(-S.mouse.x * 5).toFixed(2)}px,${(-S.mouse.y * 4).toFixed(2)}px,0) scale(${(1 + S.a * 0.04).toFixed(4)})`;
    const nv = smooth(0.62, 1, S.f);
    nextEl.style.opacity = nv.toFixed(3);
    nextEl.classList.toggle("is-on", nv > 0.5);
    nextEl.firstElementChild.style.transform = `translateY(${((1 - nv) * 24).toFixed(1)}px) scale(${(0.96 + nv * 0.04).toFixed(4)})`;
  }

  /* ---------------- album: a little book that flies out of the star ---------------- */
  const album = { open: false, busy: false, place: -1, mode: "spread", pages: [], leaves: [], k: 0, fly: 0, from: { x: 0, y: 0 }, ui: 0, back: 0, pw: 0, ph: 0, slaps: [], bump: -9, gleamT: -9, parts: [], seen: new Set() };
  const albumFx = $("albumFx"), afx = albumFx.getContext("2d"), bookShadow = $("bookShadow"), albumStage = $("albumStage");
  // each photo keeps its own shape: wide, tall or a phone screenshot
  const photoRatio = {};
  function preloadPlace(i) {
    const pl = CFG.places[i];
    for (const ph of pl.photos || []) {
      if (ph.src in photoRatio) continue;
      photoRatio[ph.src] = null;
      const im = new Image();
      im.onload = () => { photoRatio[ph.src] = clamp(im.naturalWidth / im.naturalHeight, 0.56, 2.2); applyRatios(); };
      im.src = ph.src;
    }
  }
  function applyRatios() {
    book.querySelectorAll(".pp[data-src]").forEach((pp) => { const r = photoRatio[pp.dataset.src]; if (r) pp.style.setProperty("--r", r.toFixed(3)); });
  }
  // a line only breaks after a comma or a space, never in the middle of a word
  const phrase = (t) => String(t).split(/(?<=[，,。！？、；\s])/).map((x) => `<span class="seg${/\s$/.test(x) ? " seg--gap" : ""}">${esc(x.trim())}</span>`).join("");
  // each letter of the last line writes itself in when the page comes into view
  let wi = 0;
  const writeIn = (t) => { wi = 0; return t.split(" ").map((w) => `<span class="w">${Array.from(w).map((ch) => `<span class="ch" style="--i:${wi++}">${esc(ch)}</span>`).join("")}</span>`).join(" "); };
  function pagesFor(i) {
    const pl = CFG.places[i];
    const no = String(i + 1).padStart(2, "0");
    const photos = pl.photos && pl.photos.length ? pl.photos : [null, null, null];
    const pages = [];
    pages.push(`<div class="pg pg--cover"><i class="cover__gleam"></i><div class="pg__center"><img class="cover__star" src="${A.pin.src}" alt=""><div class="cover__title">THE WORLD<br>WE SHARED</div><div class="cover__plate">${esc(pl.name)}</div><div class="cover__no">NO. ${no} · ${esc(pl.en || "")}</div></div></div>`);
    pages.push(`<div class="pg pg--lined"><div class="pg__center"><span class="title__tape">NO. ${no} · ${esc(pl.en || "")}</span><div class="title__name">${esc(pl.name)}</div><div class="title__en">THE WORLD WE SHARED</div>${pl.date ? `<div class="title__date">${esc(pl.date)}</div>` : ""}<div class="title__note">${phrase(pl.note || "")}</div></div><div class="stamp">THE WORLD<br>WE SHARED<br>✦ 019 ✦</div></div>`);
    photos.forEach((ph, j) => {
      const rot = (j % 2 ? 2.2 : -2) + ((j * 7) % 3) * 0.4;
      const r = ph && photoRatio[ph.src] ? photoRatio[ph.src] : 0.8;
      const inner = ph ? `<img src="${esc(ph.src)}" alt="${esc(ph.caption || "")}" draggable="false">` : `<span>照片待添加<small>PHOTO ${String(j + 1).padStart(2, "0")}</small></span>`;
      pages.push(`<div class="pg pg--photo"><figure class="pp" data-photo="${j}" data-rot="${rot}" ${ph ? `data-src="${esc(ph.src)}"` : ""} data-text="${esc((ph && ph.caption) || "")}" style="--r:${r.toFixed(3)}"><div class="pp__ph">${inner}</div><figcaption class="pp__cap"></figcaption></figure><img class="doodle" src="${A["star-" + ((j % 5) + 1)].src}" alt=""><span class="pg__folio">${String(j + 1).padStart(2, "0")} / ${String(photos.length).padStart(2, "0")}</span></div>`);
    });
    return { pages, photos, end: `<div class="pg pg--lined"><div class="pg__center"><div class="end__mark">— ${esc(pl.en || "")} —</div><div class="title__note">${esc(pl.name)}</div><div class="end__wait">${writeIn("waiting for new memories with you")}<img class="end__star" src="${A["star-3"].src}" alt=""></div><button class="btn end__btn" type="button" data-close>回到地球 ↩</button></div></div>`, back: `<div class="pg pg--cover"></div>` };
  }
  function buildBook() {
    const { pages, end, back } = pagesFor(album.place);
    album.mode = S.vw < 760 || S.vw / S.vh < 1.05 ? "single" : "spread";
    const list = [...pages];
    let leaves = [];
    if (album.mode === "spread") {
      if ((list.length + 2) % 2) list.push(`<div class="pg pg--lined"><img class="doodle" src="${A["star-2"].src}" style="left:40%;top:42%;width:20cqw" alt=""></div>`);
      list.push(end, back);
      for (let i = 0; i < list.length; i += 2) leaves.push([list[i], list[i + 1]]);
    } else {
      list.push(end);
      leaves = list.map((p) => [p, `<div class="pg"></div>`]);
    }
    book.textContent = "";
    album.leaves = leaves.map(([f, b], i) => {
      const el = document.createElement("div");
      el.className = "leaf";
      el.innerHTML = `<div class="face face--front">${f}</div><div class="face face--back">${b}</div>`;
      book.append(el);
      return { el, ang: i < album.k ? -180 : 0, i, flipDir: 0 };
    });
    album.max = album.leaves.length - 1;
    book.querySelectorAll(".pp").forEach((pp) => { if (!album.seen.has(pp.dataset.src || pp.dataset.photo)) pp.style.opacity = 0; else finishPhoto(pp); });
    layoutBook(false);
  }
  function layoutBook(rebuildIfChanged) {
    const vw = S.vw, vh = S.vh;
    const single = vw < 760 || vw / vh < 1.05;
    if (rebuildIfChanged && (single ? "single" : "spread") !== album.mode) {
      const page = album.mode === "spread" ? Math.max(0, album.k * 2 - 1) : album.k;
      album.k = single ? page : Math.ceil(page / 2);
      buildBook(); return;
    }
    let ph, pw;
    if (single) { pw = Math.min(vw * 0.82, 440); ph = Math.min(pw / 0.72, vh * 0.7); pw = Math.min(pw, ph * 0.74); }
    else { ph = Math.min(vh * 0.74, 640); pw = ph * 0.74; if (pw * 2 > vw * 0.88) { pw = vw * 0.44; ph = pw / 0.74; } }
    album.pw = pw; album.ph = ph;
    book.style.setProperty("--pw", pw + "px"); book.style.setProperty("--ph", ph + "px");
    albumFx.width = Math.round(vw * S.dpr); albumFx.height = Math.round(vh * S.dpr);
  }
  // photos arrive like polaroids: tape first, then the print, which develops; the words write themselves underneath
  function slapPage(leafIdx, side) {
    const leaf = album.leaves[leafIdx];
    if (!leaf) return;
    const face = leaf.el.querySelector(side === "back" ? ".face--back" : ".face--front");
    face.querySelectorAll(".end__wait").forEach((el) => el.classList.add("is-on"));
    face.querySelectorAll(".pp").forEach((pp, j) => {
      const key = pp.dataset.src || pp.dataset.photo;
      if (album.seen.has(key)) { finishPhoto(pp); return; }
      album.seen.add(key);
      album.slaps.push({ pp, img: pp.querySelector("img"), cap: pp.querySelector(".pp__cap"), text: pp.dataset.text || "", t0: clock.t + 0.3 + j * 0.15 });
    });
  }
  function finishPhoto(pp) {
    pp.style.opacity = 1; pp.style.transform = `rotate(${pp.dataset.rot || 0}deg)`; pp.style.setProperty("--tape", 1);
    const img = pp.querySelector("img"); if (img) img.style.filter = "";
    pp.querySelector(".pp__cap").textContent = pp.dataset.text || "";
  }
  function visiblePages() {
    const k = album.k;
    if (album.mode === "spread") { slapPage(k - 1, "back"); slapPage(k, "front"); }
    else slapPage(k, "front");
  }
  function sparkleAt(x, y, n, spread, gold = true) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, v = (0.3 + Math.random()) * spread;
      album.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - spread * 0.3, t0: clock.t, life: 0.7 + Math.random() * 0.6, s: 5 + Math.random() * 9, blue: !gold && Math.random() < 0.5 });
    }
  }
  function flipLanded(dir) {
    const r = book.getBoundingClientRect();
    const x = dir > 0 ? (album.mode === "spread" ? r.left + r.width * 0.25 : r.left + r.width * 0.5) : r.left + r.width * 0.75;
    sparkleAt(x, r.top + r.height * 0.92, 6, 50);
  }
  function animateLeaf(leaf, to, dur, delay, easing) {
    const a0 = leaf.ang;
    const tok = (leaf.tok = (leaf.tok || 0) + 1);
    leaf.flipping = true; leaf.flipDir = to < a0 ? 1 : -1;
    return tween({ dur, delay, ease: easing || ease.inOut3, on: (v) => { if (leaf.tok === tok) leaf.ang = lerp(a0, to, v); } })
      .then(() => { if (leaf.tok === tok) { leaf.flipping = false; leaf.ang = to; flipLanded(leaf.flipDir); } });
  }
  function flipTo(k, opts = {}) {
    k = clamp(k, 0, album.max);
    const from = album.k;
    if (k === from) return Promise.resolve();
    album.k = k;
    album.bump = clock.t;
    const dir = k > from ? 1 : -1;
    const list = dir > 0 ? album.leaves.slice(from, k) : album.leaves.slice(k, from).reverse();
    const jobs = list.map((leaf, n) => {
      const to = dir > 0 ? -180 : 0;
      const dur = (reduce ? 0.3 : opts.dur || 1.0) * Math.max(0.35, Math.abs(to - leaf.ang) / 180);
      return animateLeaf(leaf, to, dur, n * 0.12, opts.ease);
    });
    visiblePages();
    updateAlbumUi();
    return Promise.all(jobs);
  }
  function updateAlbumUi() {
    const total = album.max + 1;
    albumCount.textContent = `${String(album.k + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`;
    albumPrev.disabled = album.k <= 0; albumNext.disabled = album.k >= album.max;
  }
  async function openAlbum(i) {
    if (album.open || album.busy || S.introT < 4.3 || S.a > 0.3) return;
    album.busy = true; album.open = true; album.pendingClose = false; album.place = i; album.k = 0; album.fly = 0; album.ui = 0; album.back = 0; album.slaps = []; album.parts = []; album.seen = new Set();
    hideTag(); setCursor(null);
    preloadPlace(i);
    body.classList.add("is-locked");
    const pl = CFG.places[i];
    const star = pinScreen(i);
    album.from = { x: star.x, y: star.y };
    const lon0 = S.lon, tilt0 = S.tilt, dLon = wrap180(pl.lon - lon0), tilt1 = clamp(pl.lat, -15, 45);
    S.autoK = 0; S.dragV = 0;
    tween({ dur: 0.9, ease: ease.inOut3, on: (v) => { S.lon = lon0 + dLon * v; S.tilt = lerp(tilt0, tilt1, v); } });
    tween({ dur: 0.9, ease: ease.inOut3, from: S.focus, to: 1, on: (v) => { S.focus = v; } });
    albumEl.hidden = false;
    buildBook();
    updateAlbumUi();
    spawnBurst(star.x, star.y);
    await wait(0.25);
    tween({ dur: 0.55, on: (v) => { album.back = v; } });
    // the book leaves the star in an arc, turning to face us
    await tween({ dur: reduce ? 0.3 : 0.95, ease: (p) => ease.back(p, 1.2), on: (v) => { album.fly = v; } });
    const r = book.getBoundingClientRect();
    sparkleAt(r.left + r.width * 0.75, r.top + r.height * 0.5, 18, 120);
    album.gleamT = clock.t;
    tween({ dur: 0.4, on: (v) => { album.ui = v; } });
    await wait(reduce ? 0.05 : 0.45);
    // the cover swings open with a little overshoot
    await flipTo(1, { dur: 1.15, ease: (p) => ease.back(p, 1.15) });
    album.busy = false;
    if (album.pendingClose) { album.pendingClose = false; closeAlbum(); }
  }
  // "回到地球": the pages riffle shut, the book folds into a point of light,
  // and flies home to its city as a shooting star; the star lands, the world breathes in
  async function goHome() {
    if (!album.open || album.busy) return;
    album.busy = true; album.pendingClose = false;
    closeLightbox(true);
    tween({ dur: 0.3, from: album.ui, to: 0, on: (v) => { album.ui = v; } });
    const n = album.k;
    if (n > 0) {
      const gap = Math.min(0.085, 0.75 / n);
      const jobs = album.leaves.slice(0, n).reverse().map((leaf, j) => animateLeaf(leaf, 0, reduce ? 0.25 : 0.62, j * gap, ease.inOut3));
      album.k = 0; updateAlbumUi();
      await Promise.all(jobs);
    }
    album.bump = clock.t;
    let r = album.leaves[0].el.getBoundingClientRect();
    sparkleAt(r.left + r.width / 2, r.bottom - 6, 10, 55);
    await wait(reduce ? 0.1 : 0.4);
    r = album.leaves[0].el.getBoundingClientRect();
    album.home = { phase: 1, k: 0, u: 0, c0: [r.left + r.width / 2, r.top + r.height / 2], t1: 0, t2: 0, at: null };
    await tween({ dur: reduce ? 0.2 : 0.6, ease: ease.in3, on: (v) => { album.home.k = v; } });
    album.home.phase = 2; album.home.t1 = clock.t;
    tween({ dur: 1.15, delay: 0.1, on: (v) => { album.back = 1 - v; } });
    tween({ dur: 1.4, from: S.focus, to: 0, ease: ease.inOut3, on: (v) => { S.focus = v; } });
    await tween({ dur: reduce ? 0.4 : 1.6, ease: (q) => q * q * (3 - 2 * q) * 0.35 + q * q * 0.65, on: (v) => { album.home.u = v; } });
    const p = pinScreen(album.place);
    album.home.phase = 3; album.home.t2 = clock.t; album.home.at = [p.x, p.y];
    spawnBurst(p.x, p.y); S.kickT = clock.t;
    sparkleAt(p.x, p.y, 18, 95);
    albumEl.style.pointerEvents = "none";
    tween({ dur: 0.4, from: album.fly, to: 0, on: (v) => { album.fly = v; } });
    await wait(1.1);
    albumEl.hidden = true; albumEl.style.pointerEvents = ""; book.textContent = "";
    body.classList.remove("is-locked");
    album.home = null; album.open = false; album.busy = false; album.pendingClose = false; album.place = -1;
    S.lastDrag = clock.t;
  }
  function drawHome(c, t) {
    const h = album.home;
    if (!h) return;
    const k = clamp(Math.min(S.vw, S.vh) / 720, 0.65, 1.5);
    const lift = S.vh * 0.035;
    const from = [h.c0[0], h.c0[1] - lift * (h.phase === 1 ? h.k : 1)];
    const glow = (x, y, R, a) => {
      if (a <= 0.001) return;
      const g = c.createRadialGradient(x, y, 0, x, y, R);
      g.addColorStop(0, `rgba(255,252,238,${a})`); g.addColorStop(0.3, `rgba(255,232,180,${0.75 * a})`); g.addColorStop(1, "rgba(250,210,140,0)");
      c.fillStyle = g; c.beginPath(); c.arc(x, y, R, 0, TAU); c.fill();
    };
    const star = (x, y, R, rot, a) => {
      if (!window.LUComet || a <= 0.001) return;
      c.globalAlpha = a;
      window.LUComet.star4(c, x, y, R, rot, "#fffaf0");
      window.LUComet.star4(c, x, y, R * 0.55, rot + Math.PI / 4, "#ffe2a8");
      c.globalAlpha = 1;
    };
    if (h.phase === 1) {
      // the shut book gathers into a light
      glow(from[0], from[1], lerp(30, 150, h.k) * k, h.k * 0.95);
      star(from[0], from[1], lerp(6, 34, h.k) * k, h.k * 2.2, smooth(0.35, 1, h.k));
      return;
    }
    const to = pinScreen(album.place);
    const T = h.phase === 3 ? h.at : [to.x, to.y];
    // a wide swing: up and out to one side, round, and down onto the city like a homing star
    const side = T[0] >= S.vw / 2 ? 1 : -1;
    const P1 = [from[0] + side * S.vw * 0.46, from[1] - S.vh * 0.62];
    const P2 = [T[0] + side * S.vw * 0.62, T[1] + S.vh * 0.12];
    const fn = (u) => { const v = 1 - u, a = v * v * v, b = 3 * v * v * u, cc = 3 * v * u * u, d = u * u * u; return [a * from[0] + b * P1[0] + cc * P2[0] + d * T[0], a * from[1] + b * P1[1] + cc * P2[1] + d * T[1]]; };
    if (h.phase === 2) {
      const q = clamp((t - h.t1) / 0.5);
      glow(from[0], from[1], 150 * k * (1 + q * 0.6), 0.95 * (1 - q) ** 2);
      if (window.LUComet) {
        const u = h.u;
        const pts = window.LUComet.trail(fn, u, 0.34 * Math.min(1, u * 2.2 + 0.08), 40);
        const head = fn(u);
        glow(head[0], head[1], 70 * k, 0.35);
        window.LUComet.draw(c, pts.length > 1 ? pts : [head, fn(Math.max(0, u - 0.01))], { scale: k * lerp(1.15, 0.6, u * u), alpha: 1, t: t, seed: 19 });
      }
      return;
    }
    // phase 3: it lands; the tail catches up, a flash, two rings
    const q = (t - h.t2);
    if (window.LUComet && q < 0.35) {
      const len = 0.34 * (1 - q / 0.35);
      const pts = window.LUComet.trail(fn, 1, Math.max(0.02, len), 24);
      if (pts.length > 1) window.LUComet.draw(c, pts, { scale: k * 0.6, alpha: 1 - q / 0.35, t: t, seed: 19 });
    }
    glow(T[0], T[1], (40 + 260 * ease.out3(clamp(q / 0.8))) * k, 0.9 * (1 - clamp(q / 0.8)) ** 1.6);
    [[0, 150], [0.14, 100]].forEach(([d, R]) => {
      const rq = clamp((q - d) / 0.85);
      if (rq <= 0 || rq >= 1) return;
      c.strokeStyle = `rgba(255,226,160,${(1 - rq) * 0.9})`;
      c.lineWidth = (3.2 - 2.4 * rq) * k;
      c.beginPath(); c.arc(T[0], T[1], (10 + R * ease.out3(rq)) * k, 0, TAU); c.stroke();
    });
    star(T[0], T[1], (18 + 26 * Math.sin(Math.PI * clamp(q / 0.6))) * k, q * 3, 1 - clamp((q - 0.3) / 0.5));
  }
  async function closeAlbum() {
    if (!album.open) return;
    if (album.busy) { album.pendingClose = true; return; }
    album.busy = true;
    closeLightbox(true);
    tween({ dur: 0.25, from: album.ui, to: 0, on: (v) => { album.ui = v; } });
    const E = S.D.earth;
    const p = pinScreen(album.place);
    album.from = p.z > 0 ? { x: p.x, y: p.y } : { x: S.ox + E.x * S.s, y: S.oy + E.y * S.s };
    tween({ dur: 0.6, delay: 0.2, from: 1, to: 0, on: (v) => { album.back = v; } });
    tween({ dur: 0.9, delay: 0.25, from: S.focus, to: 0, ease: ease.inOut3, on: (v) => { S.focus = v; } });
    await tween({ dur: 0.7, from: 1, to: 0, ease: ease.in3, on: (v) => { album.fly = v; } });
    spawnBurst(album.from.x, album.from.y);
    albumEl.hidden = true; book.textContent = "";
    body.classList.remove("is-locked");
    album.open = false; album.busy = false; album.place = -1;
    S.lastDrag = clock.t;
  }
  function renderAlbum(t) {
    if (!album.open) return;
    albumBackdrop.style.opacity = album.back.toFixed(3);
    albumNav.style.opacity = album.ui.toFixed(3);
    albumClose.style.opacity = album.ui.toFixed(3);
    albumNav.style.pointerEvents = albumClose.style.pointerEvents = album.ui > 0.5 ? "auto" : "none";
    const f = album.fly, fc = clamp(f);
    const cx = S.vw / 2, cy = S.vh * 0.47;
    const pw = album.pw;
    const shift = album.mode === "spread" ? lerp(-pw / 2, 0, clamp(Math.min(-album.leaves[0].ang, 180) / 180)) : -pw / 2;
    const bt = t - album.bump;
    const bump = bt < 1.2 ? Math.sin(bt * 14) * Math.exp(-bt * 5) : 0;
    // an arc from the star to the middle of the screen
    const x = lerp(album.from.x - cx, 0, fc) + shift * fc;
    const y = lerp(album.from.y - cy, 0, fc) - Math.sin(Math.PI * fc) * S.vh * 0.16 + Math.sin(t * 1.1) * 3 * fc + bump * 6;
    const sc = Math.max(0.02, lerp(0.04, 1, f));
    const ryIn = lerp(75, 0, ease.out3(fc));
    const rz = lerp(-24, -1.2 + Math.sin(t * 0.7) * 0.4, fc) + bump * 0.8;
    const rx = 9 - S.mouse.y * 3, ry = S.mouse.x * 4;
    const hk = album.home ? (album.home.phase === 1 ? album.home.k : 1) : 0;
    const m = lerp(1, 0.04, hk);
    const hx = x + (pw / 2) * sc * (1 - m), hy = y - S.vh * 0.035 * hk;
    book.style.transform = `translate3d(${hx.toFixed(1)}px,${hy.toFixed(1)}px,0) rotateX(${(rx * fc * (1 - hk)).toFixed(2)}deg) rotateY(${(ry * fc + ryIn).toFixed(2)}deg) rotateZ(${(rz + hk * 28).toFixed(2)}deg) scale(${(sc * m).toFixed(4)})`;
    book.style.opacity = (clamp(f * 4) * (1 - smooth(0.55, 0.95, hk))).toFixed(3);
    book.style.setProperty("--gleam", clamp((t - album.gleamT) / 0.7).toFixed(3));
    bookShadow.style.transform = `translate3d(${(x + shift * 0 - 0).toFixed(1)}px,${(y + album.ph * 0.5 * sc + 18).toFixed(1)}px,0) scale(${(sc * (0.6 + 0.4 * fc)).toFixed(3)},${(sc * (0.6 + 0.4 * fc) * (1 - bump * 0.08)).toFixed(3)})`;
    bookShadow.style.opacity = (0.55 * fc * (1 - smooth(0, 0.5, hk))).toFixed(3);
    bookShadow.style.width = (album.mode === "spread" ? pw * 2 * clamp(0.5 + Math.min(-album.leaves[0].ang, 180) / 360) : pw) + "px";
    const n = album.leaves.length;
    album.leaves.forEach((leaf, i) => {
      const a = leaf.ang;
      const flipped = a < -90;
      const bend = Math.sin(clamp(-a / 180) * Math.PI);
      const curl = leaf.flipping ? bend : 0;
      // while it turns, the page bends a little and lifts off the book
      leaf.el.style.transform = `rotateY(${a.toFixed(2)}deg) translateZ(${(curl * 22).toFixed(1)}px) skewY(${(curl * -3 * (leaf.flipDir || 1)).toFixed(2)}deg)`;
      leaf.el.style.zIndex = leaf.flipping ? 500 : flipped ? i + 1 : n - i + 1;
      leaf.el.style.setProperty("--shade", Math.sin(-a * DEG).toFixed(3));
      if (album.mode === "single") leaf.el.style.opacity = (1 - smooth(95, 165, -a)).toFixed(3);
    });
    album.slaps = album.slaps.filter((sl) => {
      const tt = t - sl.t0;
      if (tt < 0) return true;
      const tape = ease.back(clamp(tt / 0.3), 2);
      const q = clamp((tt - 0.12) / 0.5);
      const rot = parseFloat(sl.pp.dataset.rot || 0);
      sl.pp.style.setProperty("--tape", tape.toFixed(3));
      sl.pp.style.opacity = clamp(q * 4).toFixed(3);
      sl.pp.style.transform = `translateY(${(-24 * (1 - ease.out3(q))).toFixed(1)}px) rotate(${(rot + 10 * (1 - ease.out3(q))).toFixed(2)}deg) scale(${(1.3 - 0.3 * ease.back(q, 1.6)).toFixed(4)})`;
      // the print develops like a polaroid
      const dv = smooth(0.35, 1.5, tt);
      if (sl.img) sl.img.style.filter = dv >= 1 ? "" : `brightness(${(1 + 0.9 * (1 - dv)).toFixed(3)}) saturate(${dv.toFixed(3)}) contrast(${(0.72 + 0.28 * dv).toFixed(3)}) sepia(${(0.35 * (1 - dv)).toFixed(3)})`;
      // and the words write themselves underneath
      const chars = Array.from(sl.text);
      const ct = clamp((tt - 0.9) / Math.max(0.3, chars.length * 0.045));
      sl.cap.textContent = chars.slice(0, Math.ceil(chars.length * ct)).join("");
      return tt < Math.max(1.6, 0.9 + chars.length * 0.045 + 0.1);
    });
    // sparkles over the album
    const c = afx;
    c.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
    c.clearRect(0, 0, S.vw, S.vh);
    drawHome(c, t);
    const sg = imgs[A.sparkle.src], sb = imgs[A["sparkle-blue"].src];
    album.parts = album.parts.filter((p) => {
      const q = (t - p.t0) / p.life;
      if (q >= 1) return false;
      const k = ease.out3(q);
      const px = p.x + p.vx * k, py = p.y + p.vy * k + 40 * q * q;
      const w = p.s * (1 - q * 0.5) * 2.4;
      c.globalAlpha = Math.sin(Math.PI * q);
      const im = p.blue ? sb : sg;
      if (im) c.drawImage(im, px - w / 2, py - w / 2, w, w);
      return true;
    });
    c.globalAlpha = 1;
  }
  function openLightbox(pp) {
    const img = pp.querySelector("img");
    if (!img) { album.slaps.push({ pp, img: null, cap: pp.querySelector(".pp__cap"), text: pp.dataset.text || "", t0: clock.t }); return; }
    lightboxImg.src = img.src;
    lightboxCap.textContent = pp.dataset.text || "";
    lightbox.hidden = false;
    const r0 = img.getBoundingClientRect();
    const r1 = lightboxImg.getBoundingClientRect();
    const dx = r0.left + r0.width / 2 - (r1.left + r1.width / 2), dy = r0.top + r0.height / 2 - (r1.top + r1.height / 2);
    const s0 = r1.width ? r0.width / r1.width : 0.3;
    tween({ dur: 0.6, ease: ease.out5, on: (v) => {
      lightbox.style.opacity = v.toFixed(3);
      lightboxImg.style.transform = `translate(${(dx * (1 - v)).toFixed(1)}px,${(dy * (1 - v)).toFixed(1)}px) scale(${lerp(s0, 1, v).toFixed(4)}) rotate(${((1 - v) * 3).toFixed(2)}deg)`;
    } });
  }
  function closeLightbox(now) {
    if (lightbox.hidden) return;
    if (now) { lightbox.hidden = true; return; }
    tween({ dur: 0.3, from: 1, to: 0, on: (v) => { lightbox.style.opacity = v.toFixed(3); } }).then(() => { lightbox.hidden = true; });
  }

  albumPrev.addEventListener("click", () => { if (!album.busy) flipTo(album.k - 1); });
  albumNext.addEventListener("click", () => { if (!album.busy) flipTo(album.k + 1); });
  albumClose.addEventListener("click", closeAlbum);
  book.addEventListener("click", (e) => { if (e.detail === 0 && e.target.closest("[data-close]")) goHome(); });
  albumBackdrop.addEventListener("click", closeAlbum);
  lightbox.addEventListener("click", () => closeLightbox(false));
  // pages follow the finger: drag left to turn forward, right to turn back
  let pd = null;
  albumStage.addEventListener("pointerdown", (e) => {
    if (!album.open || album.fly < 0.9) return;
    pd = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, tm: performance.now(), v: 0, dir: 0, leaf: null, moved: false, p: 0 };
  });
  albumStage.addEventListener("pointermove", (e) => {
    if (!pd || e.pointerId !== pd.id) return;
    const dx = e.clientX - pd.x0, dy = e.clientY - pd.y0;
    if (!pd.dir) {
      if (Math.hypot(dx, dy) > 10) pd.moved = true;
      if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy) || album.busy || !lightbox.hidden) return;
      const dir = dx < 0 ? 1 : -1;
      if ((dir > 0 && album.k >= album.max) || (dir < 0 && album.k <= 0)) return;
      const leaf = dir > 0 ? album.leaves[album.k] : album.leaves[album.k - 1];
      if (!leaf || leaf.flipping) return;
      pd.dir = dir; pd.leaf = leaf; pd.a0 = leaf.ang;
      // let the pages underneath come alive before the turning page uncovers them
      const k = album.k + dir;
      if (album.mode === "spread") { slapPage(k - 1, "back"); slapPage(k, "front"); } else slapPage(k, "front");
      leaf.tok = (leaf.tok || 0) + 1; leaf.flipping = true; leaf.flipDir = dir;
      try { albumStage.setPointerCapture(e.pointerId); } catch (_) {}
    }
    const now = performance.now();
    pd.v = lerp(pd.v, (e.clientX - pd.x) / Math.max(8, now - pd.tm), 0.5); pd.x = e.clientX; pd.tm = now;
    pd.p = clamp(Math.abs(dx) / (album.pw * 1.15));
    pd.leaf.ang = pd.dir > 0 ? -180 * pd.p : -180 + 180 * pd.p;
  });
  const endPageDrag = (e) => {
    if (!pd || e.pointerId !== pd.id) return;
    const d = pd; pd = null;
    if (d.dir && d.leaf) {
      const fling = d.dir > 0 ? d.v < -0.5 : d.v > 0.5;
      const done = d.p > 0.35 || fling;
      const leaf = d.leaf;
      if (done) {
        album.k += d.dir; album.bump = clock.t;
        animateLeaf(leaf, d.dir > 0 ? -180 : 0, 0.55 * (1 - d.p) + 0.2, 0, ease.out3);
        visiblePages(); updateAlbumUi();
      } else {
        animateLeaf(leaf, d.a0, 0.35, 0, ease.out3);
      }
      return;
    }
    if (e.type !== "pointerup" || d.moved || album.busy) return;
    // a tap: open a photo, close from the last page, or turn by tapping a side
    // on tilted 3D pages the browser sometimes hands the tap to the page behind the button, so check by position too
    const endBtn = album.k === album.max ? book.querySelector("[data-close]") : null;
    const br = endBtn && endBtn.getBoundingClientRect();
    const closeBtn = e.target.closest("[data-close]") || (br && e.clientX >= br.left - 6 && e.clientX <= br.right + 6 && e.clientY >= br.top - 6 && e.clientY <= br.bottom + 6 ? endBtn : null);
    const pp = e.target.closest(".pp");
    if (closeBtn) { goHome(); return; }
    if (pp) { openLightbox(pp); return; }
    if (!e.target.closest(".book")) { closeAlbum(); return; }
    const r = book.getBoundingClientRect();
    if (album.mode === "spread" && album.k > 0) flipTo(album.k + (e.clientX > r.left + r.width / 2 ? 1 : -1));
    else flipTo(album.k + 1);
  };
  albumStage.addEventListener("pointerup", endPageDrag);
  albumStage.addEventListener("pointercancel", endPageDrag);
  addEventListener("keydown", (e) => {
    if (!album.open) return;
    if (e.key === "Escape") { if (!lightbox.hidden) closeLightbox(false); else closeAlbum(); }
    if (e.key === "ArrowRight" && !album.busy) flipTo(album.k + 1);
    if (e.key === "ArrowLeft" && !album.busy) flipTo(album.k - 1);
  });

  /* ---------------- input: spin the globe, drag or boop stickers, parallax ---------------- */
  let drag = null, sdrag = null;
  stage.addEventListener("pointerdown", (e) => {
    if (album.open || S.introT < 2) return;
    if (e.target.closest(".pin, a, button")) return;
    const el = e.target.closest(".el");
    if (el) {
      const it = byEl.get(el);
      if (!it) return;
      if (e.pointerType !== "mouse") { it.tapStart = { x: e.clientX, y: e.clientY, t: performance.now() }; return; }
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      el.classList.add("is-dragging");
      sdrag = { it, id: e.pointerId, x0: e.clientX, y0: e.clientY, dx0: it.drag.x, dy0: it.drag.y, moved: false };
      tween({ dur: 0.25, from: it.lift, to: 1, on: (v) => { it.lift = v; } });
      setCursor("is-down");
      return;
    }
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, type: e.pointerType, axis: e.pointerType === "mouse" ? "both" : null, t: performance.now(), t0: performance.now() };
    if (e.pointerType === "mouse") stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener("pointermove", (e) => {
    if (e.pointerType === "mouse") { S.mouse.tx = (e.clientX / S.vw - 0.5) * 2; S.mouse.ty = (e.clientY / S.vh - 0.5) * 2; }
    if (sdrag && e.pointerId === sdrag.id) {
      const dx = e.clientX - sdrag.x0, dy = e.clientY - sdrag.y0;
      if (Math.hypot(dx, dy) > 4) sdrag.moved = true;
      sdrag.it.drag.x = sdrag.dx0 + dx / S.s; sdrag.it.drag.y = sdrag.dy0 + dy / S.s;
      return;
    }
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.axis) {
      const tx = e.clientX - drag.sx, ty = e.clientY - drag.sy;
      if (Math.hypot(tx, ty) < 8) return;
      drag.axis = Math.abs(tx) > Math.abs(ty) ? "x" : "none";
    }
    if (drag.axis === "none") return;
    const now = performance.now();
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.x = e.clientX; drag.y = e.clientY;
    const k = 1 / DEG / (S.D.earth.r * S.s * S.zoom * S.gScale);
    S.lon -= dx * k;
    if (drag.axis === "both") S.tilt = clamp(S.tilt + dy * k * 0.8, -15, 50);
    const dt = Math.max(8, now - drag.t) / 1000; drag.t = now;
    S.dragV = lerp(S.dragV, (-dx * k) / dt, 0.5);
    S.autoK = 0; S.lastDrag = clock.t;
  });
  const endDrag = (e) => {
    if (sdrag && e.pointerId === sdrag.id) {
      const it = sdrag.it;
      sdrag.it.el.classList.remove("is-dragging");
      tween({ dur: 0.45, from: it.lift, to: 0, ease: (p) => ease.back(p, 2.2), on: (v) => { it.lift = v; } });
      if (!sdrag.moved) act(it);
      sdrag = null; setCursor(null);
      return;
    }
    if (drag && e.pointerId === drag.id) {
      if (drag.axis && drag.axis !== "none") S.lastDrag = clock.t;
      // a tap on empty sky leaves a little burst of starlight
      if (e.type === "pointerup" && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 7 && performance.now() - drag.t0 < 450 && S.a < 0.2) spawnBurst(e.clientX, e.clientY);
      drag = null;
    }
  };
  stage.addEventListener("pointerup", (e) => {
    const el = e.target.closest(".el");
    if (el && e.pointerType !== "mouse") {
      const it = byEl.get(el);
      if (it && it.tapStart && Math.hypot(e.clientX - it.tapStart.x, e.clientY - it.tapStart.y) < 10 && performance.now() - it.tapStart.t < 600) act(it);
      if (it) it.tapStart = null;
    }
    endDrag(e);
  });
  stage.addEventListener("pointercancel", endDrag);
  stickersEl.addEventListener("pointerover", (e) => { const el = e.target.closest(".el"); if (el && e.pointerType === "mouse") { const it = byEl.get(el); if (it) it.hoverT = 1; } });
  stickersEl.addEventListener("pointerout", (e) => { const el = e.target.closest(".el"); if (el && e.pointerType === "mouse" && !el.contains(e.relatedTarget)) { const it = byEl.get(el); if (it) it.hoverT = 0; } });
  stage.addEventListener("pointerleave", () => { S.mouse.tx = 0; S.mouse.ty = 0; });

  /* ---------------- custom cursor ---------------- */
  const cur = { x: -100, y: -100, rx: -100, ry: -100, state: null };
  const TAP_LABEL = { rain: "RAIN", twinkle: "TWINKLE", phase: "MOON PHASE", comet: "LOOK UP", swing: "SWING", wave: "WAVE", shuffle: "SHUFFLE", flip: "FLIP", decode: "DECODE", album: "OPEN" };
  function setCursor(state, label) {
    if (!fine) return;
    cursor.classList.remove("is-pin", "is-grab", "is-down");
    if (state) cursor.classList.add(state);
    cursorLabel.textContent = label || "";
    cursor.classList.toggle("has-label", !!label);
  }
  if (fine && !CAPTURE) {
    body.classList.add("has-cursor");
    addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      cur.x = e.clientX; cur.y = e.clientY;
      if (sdrag) return;
      const tEl = e.target;
      if (tEl.closest(".pin")) setCursor("is-pin", "OPEN");
      else if (tEl.closest(".el")) { const it = byEl.get(tEl.closest(".el")); setCursor("is-grab", TAP_LABEL[it && it.sp.tap] || "DRAG"); }
      else if (tEl.closest(".pp")) setCursor("is-pin", "VIEW");
      else if (tEl.closest(".book")) setCursor("is-grab", "FLIP");
      else if (tEl.closest("a, button")) setCursor("is-pin");
      else if (tEl.closest(".stage") && !album.open) setCursor(drag ? "is-down" : "is-grab", S.a < 0.1 && S.introT > 4 ? "SPIN" : "");
      else setCursor(null);
    }, { passive: true });
  }
  function placeCursor() {
    if (!fine) return;
    cur.rx += (cur.x - cur.rx) * 0.22; cur.ry += (cur.y - cur.ry) * 0.22;
    cursor.querySelector(".cursor__dot").style.transform = `translate(${cur.x}px,${cur.y}px)`;
    cursor.querySelector(".cursor__ring").style.transform = `translate(${cur.rx.toFixed(1)}px,${cur.ry.toFixed(1)}px)`;
    cursorLabel.style.transform = `translate(${cur.rx.toFixed(1)}px,${cur.ry.toFixed(1)}px)`;
  }

  /* ---------------- scroll ---------------- */
  function readScroll() {
    const max = root.scrollHeight - innerHeight;
    S.scroll.target = max > 0 ? clamp(scrollY / max) : 0;
  }
  addEventListener("scroll", readScroll, { passive: true });
  $("backToEarth").addEventListener("click", () => scrollTo({ top: 0, behavior: "smooth" }));

  /* ---------------- per-frame update + render ---------------- */
  function update(dt) {
    clock.t += dt; clock.dt = dt;
    runTweens();
    // the shooting star from chapter 01 flies in first; the world begins where it lands
    if (S.pre >= 0 && S.introT < 0) { S.pre += dt * (reduce ? 2 : 1); if (S.pre >= PRE) S.introT = S.pre - PRE; }
    else if (S.introT >= 0) S.introT += dt * (reduce ? 1.6 : 1);
    if (S.introT > 2 && body.classList.contains("is-loading")) { body.classList.remove("is-loading"); readScroll(); }
    for (const it of els) if (it.sp.type === "tape" && !it.scrambled && S.introT > it.L.t + 0.05) { it.scrambled = true; scramble(it); }
    // scroll, smoothed
    const sc = S.scroll;
    const target = sc.override != null ? sc.override : sc.target;
    sc.prev = sc.p;
    sc.p += (target - sc.p) * (sc.override != null ? 1 : 1 - Math.exp(-dt * 6));
    if (Math.abs(target - sc.p) < 1e-5) sc.p = target;
    sc.v = lerp(sc.v, (sc.p - sc.prev) / Math.max(dt, 1e-3) * 0.016, 0.25);
    S.a = smooth(0, 0.55, sc.p); S.d = smooth(0.55, 0.88, sc.p); S.f = smooth(0.84, 0.985, sc.p);
    // mouse, smoothed
    S.mouse.x += (S.mouse.tx - S.mouse.x) * (1 - Math.exp(-dt * 4));
    S.mouse.y += (S.mouse.ty - S.mouse.y) * (1 - Math.exp(-dt * 4));
    // globe spin: auto drift + drag inertia + scroll spin
    if (!drag && !album.open) {
      S.lon += S.dragV * dt; S.dragV *= Math.exp(-dt * 2.4);
      if (clock.t - S.lastDrag > 1.4) S.autoK = Math.min(1, S.autoK + dt * 0.5);
    }
    if (!album.open) S.lon -= 5 * S.autoK * dt * (reduce ? 0.4 : 1);
    S.lon -= (sc.p - sc.prev) * 620;
    if (!drag && !album.open && clock.t - S.lastDrag > 2) S.tilt += (18 - S.tilt) * (1 - Math.exp(-dt * 0.8));
    // camera
    const it = S.introT;
    S.gScale = it < 0 ? 0.2 : 0.2 + 0.8 * ease.back(clamp(it / 0.85), 1.5);
    const kt = clock.t - S.kickT, kick = kt < 1.6 ? Math.sin(kt * 9) * Math.exp(-kt * 4.2) : 0;
    S.zoom = 1 + 0.45 * S.a + S.d * S.d * 7.5 + S.focus * 0.12 + kick * 0.045;
  }
  function render() {
    const t = clock.t;
    const m = nebulaMatrix(t);
    drawSky(t, clock.dt);
    placeNebula(t, m);
    drawWorld(t, m);
    drawGlobe(t);
    placePins(t);
    drawPinThreads(t);
    placeEls(t);
    drawPop(t);
    placeTag(t);
    placeMisc(t);
    drawFx();
    renderAlbum(t);
    placeCursor();
  }
  let last = null;
  function loop(now) {
    const dt = last == null ? 1 / 60 : Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt); render();
    requestAnimationFrame(loop);
  }

  /* ---------------- boot ---------------- */
  function loadImg(src) {
    return new Promise((res) => {
      const im = new Image();
      im.decoding = "async";
      im.onload = () => { imgs[src] = im; res(im); };
      im.onerror = () => res(null);
      im.src = src;
    });
  }
  async function preload() {
    const srcs = new Set();
    for (const k of ["earth-day", "earth-night", "earth-clouds", "earth-land", "sparkle", "sparkle-blue", "pin", "paper", S.D.nebula.asset, "rain-1", "rain-2", "rain-3", "rain-4", "rain-5", "rain-6"]) srcs.add(A[k].src);
    for (const sp of LAY.elements) {
      const a = A[sp.asset];
      if (!a) continue;
      if (a.src) srcs.add(a.src);
      (a.letters || a.tiles || []).forEach((p) => srcs.add(p.src));
    }
    let done = 0, shown = 0;
    const list = [...srcs];
    const tick = setInterval(() => {
      const target = Math.round((done / list.length) * 100);
      shown = Math.min(target, shown + Math.max(1, Math.ceil((target - shown) / 4)));
      loaderCount.textContent = String(shown).padStart(3, "0");
    }, 40);
    await Promise.all(list.map((s) => loadImg(s).then(() => { done++; })));
    if (document.fonts && document.fonts.ready) await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1200))]);
    clearInterval(tick);
    loaderCount.textContent = "100";
  }
  const ready = (async () => {
    layout();
    // keep the bloom on screen while loading
    drawFx();
    await preload();
    try { gl = initGL(); } catch (err) { console.warn("globe fallback", err); gl = null; }
    if (!gl) {
      // no WebGL: show a still earth so the page still works
      const im = new Image(); im.src = A["earth-day"].src;
      globe.replaceWith(Object.assign(document.createElement("div"), { className: "globe", style: "border-radius:50%" }));
    }
    buildMarquee();
    S.pre = 0; S.started = true;
    loader.classList.add("is-done");
    addEventListener("resize", () => { layout(); buildMarquee(); });
    if (!CAPTURE) requestAnimationFrame(loop);
    else render();
  })();

  /* ---------------- hooks for filming the page frame by frame ---------------- */
  window.__ch02 = {
    ready,
    async advance(sec, fps = 30) {
      // step in small slices and let promise chains (album steps) run between them, like real frames
      const n = Math.max(1, Math.round(sec * fps));
      for (let i = 0; i < n; i++) { update(sec / n); for (let k = 0; k < 6; k++) await null; }
      render();
    },
    scroll(p) { S.scroll.override = p; },
    open: (i) => openAlbum(i),
    close: () => closeAlbum(),
    home: () => goHome(),
    next: () => flipTo(album.k + 1),
    prev: () => flipTo(album.k - 1),
    hover: (i) => (i == null ? hideTag() : showTag(i)),
    mouse(x, y) { S.mouse.tx = x; S.mouse.ty = y; },
    drag(dx) { S.dragV = dx; S.lastDrag = clock.t; S.autoK = 0; },
    boop(id) { const it = els.find((e) => e.sp.id === id); if (it) it.boop = clock.t; },
    tap(id) { const it = els.find((e) => e.sp.id === id); if (it) act(it); },
    pageDrag(p, dir = 1) { const leaf = dir > 0 ? album.leaves[album.k] : album.leaves[album.k - 1]; if (!leaf) return; if (!leaf.flipping) { const k = album.k + dir; if (album.mode === "spread") { slapPage(k - 1, "back"); slapPage(k, "front"); } else slapPage(k, "front"); } leaf.tok = (leaf.tok || 0) + 1; leaf.flipping = true; leaf.flipDir = dir; leaf.ang = dir > 0 ? -180 * p : -180 + 180 * p; },
    burst(x, y) { spawnBurst(x, y); },
    state: S,
    get els() { return els; },
    get album() { return album; },
  };
})();
