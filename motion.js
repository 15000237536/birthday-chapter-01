/* Chapter 01 motion layer v2.
   Works alongside script.js without changing it: it listens to the stage's classes
   (is-dragging / is-touching / is-revealed) and adds an intro gate, entrance choreography,
   a custom cursor, the wide-to-tall frame morph, an impact beat and a warp exit. */
(() => {
  const $ = (selector) => document.querySelector(selector);
  const body = document.body;
  const experience = $(".experience");
  const stage = $("#stage");
  const handsScene = $("#handsScene");
  const spark = $("#spark");
  const target = $("#target");
  const status = $("#status");
  const replay = $("#replay");
  const pathProgress = $("#pathProgress");
  const posterArt = $("#posterArtwork");
  const handsArt = $("#handsArtwork");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = window.matchMedia("(pointer: fine)");
  const reduce = () => reduceMotion.matches;
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  /* ---------- text scramble (DM Mono labels) ---------- */
  const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/·✦";
  function scramble(element, text, duration = 650) {
    if (!element) return;
    if (reduce()) { element.textContent = text; return; }
    const start = performance.now();
    element.dataset.scrambling = "1";
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      let out = "";
      for (let i = 0; i < text.length; i += 1) {
        const settle = (i / Math.max(1, text.length)) * 0.7 + 0.3;
        if (t >= settle || text[i] === " ") out += text[i];
        else out += GLYPHS[(Math.random() * GLYPHS.length) | 0];
      }
      element.textContent = out;
      if (t < 1) requestAnimationFrame(tick);
      else { element.textContent = text; delete element.dataset.scrambling; }
    };
    requestAnimationFrame(tick);
  }
  let lastStatus = status.textContent;
  new MutationObserver(() => {
    if (status.dataset.scrambling) return;
    const text = status.textContent;
    if (text !== lastStatus) { lastStatus = text; scramble(status, text, 600); }
  }).observe(status, { childList: true, characterData: true, subtree: true });

  /* ---------- split the headline into masked lines ---------- */
  function splitLines(element) {
    if (!element || element.dataset.split) return;
    const parts = element.innerHTML.split(/<br\s*\/?>/i);
    element.innerHTML = parts.map((part) => `<span class="mline"><span>${part}</span></span>`).join("");
    element.dataset.split = "1";
  }
  splitLines($(".instruction strong"));

  /* ---------- page layers: ambient light, orbit lines, open line ---------- */
  const ambient = document.createElement("div");
  ambient.className = "ambient";
  ambient.setAttribute("aria-hidden", "true");
  ambient.innerHTML = '<div class="ambient__img ambient__img--hands"></div><div class="ambient__img ambient__img--poster"></div>';
  body.prepend(ambient);
  // reuse the page's own images for the soft ambient light behind the frame
  const setAmbient = () => {
    ambient.children[0].style.backgroundImage = `url("${handsArt.currentSrc || handsArt.src}")`;
    ambient.children[1].style.backgroundImage = `url("${posterArt.currentSrc || posterArt.src}")`;
  };
  setAmbient();
  handsArt.addEventListener("load", setAmbient);
  posterArt.addEventListener("load", setAmbient);

  const svgNS = "http://www.w3.org/2000/svg";
  const orbits = document.createElementNS(svgNS, "svg");
  orbits.setAttribute("class", "orbits");
  orbits.setAttribute("aria-hidden", "true");
  orbits.innerHTML = '<line class="orbits__axis"/><circle/><circle/><circle class="orbits__dash"/>';
  body.prepend(orbits);

  const sceneOrbits = document.createElementNS(svgNS, "svg");
  sceneOrbits.setAttribute("class", "scene-orbits");
  sceneOrbits.setAttribute("aria-hidden", "true");
  sceneOrbits.innerHTML = "<circle/><circle/><circle/>";
  handsScene.insertBefore(sceneOrbits, handsArt);

  const openLine = document.createElement("div");
  openLine.className = "open-line";
  openLine.setAttribute("aria-hidden", "true");
  body.append(openLine);

  function placeOrbits() {
    const t = target.getBoundingClientRect();
    const s = stage.getBoundingClientRect();
    const cx = t.left + t.width / 2;
    const cy = t.top + t.height / 2;
    const base = Math.max(s.width, s.height);
    const circles = orbits.querySelectorAll("circle");
    [0.62, 0.86, 1.18].forEach((k, i) => {
      circles[i].setAttribute("cx", cx); circles[i].setAttribute("cy", cy); circles[i].setAttribute("r", base * k);
    });
    const axis = orbits.querySelector("line");
    axis.setAttribute("x1", 0); axis.setAttribute("x2", window.innerWidth);
    axis.setAttribute("y1", cy); axis.setAttribute("y2", cy);
    const lx = cx - s.left;
    const ly = cy - s.top;
    sceneOrbits.querySelectorAll("circle").forEach((c, i) => {
      c.setAttribute("cx", lx); c.setAttribute("cy", ly); c.setAttribute("r", s.width * [0.42, 0.66, 0.95][i]);
    });
    openLine.style.left = `${s.left}px`;
    openLine.style.top = `${s.top + s.height / 2}px`;
    openLine.style.width = `${s.width}px`;
  }

  /* ---------- wide stage on desktop, morphing to the tall poster frame ---------- */
  const topline = $(".topline");
  const bottomline = $(".bottomline");
  function canGoWide() {
    return window.innerWidth > 760 && window.innerWidth / window.innerHeight > 1.05;
  }
  function frameSize(mode) {
    const cs = getComputedStyle(experience);
    const gap = parseFloat(cs.rowGap) || 13;
    const availW = experience.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const availH = experience.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)
      - topline.offsetHeight - bottomline.offsetHeight - gap * 2;
    if (mode === "wide") {
      const h = Math.min(availH * 0.92, availW * 9 / 16);
      return { w: h * 16 / 9, h };
    }
    // the tall frame takes the poster's own proportions, so the artwork fills it edge to edge
    const AR = 1082 / 1454;
    const w = Math.min(availW, availH * AR);
    return { w, h: w / AR };
  }
  let mode = "";
  let morphTimer = 0;
  function settleCanvases() {
    window.dispatchEvent(new Event("resize"));
  }
  // script.js places the star in pixels; after the frame changes size, ask it to place it again
  function repaintSpark() {
    if (stage.classList.contains("is-touching") || stage.classList.contains("is-revealed") || stage.classList.contains("is-dragging")) return;
    spark.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
  }
  function applyLayout(nextMode, animate) {
    if (!canGoWide()) {
      stage.classList.remove("is-wide", "is-morphing");
      stage.style.width = ""; stage.style.height = "";
      mode = "";
      placeOrbits();
      repaintSpark();
      return;
    }
    const size = frameSize(nextMode);
    const changed = nextMode !== mode;
    mode = nextMode;
    if (animate && changed && !reduce()) {
      stage.classList.add("is-morphing");
      clearTimeout(morphTimer);
      morphTimer = setTimeout(() => {
        stage.classList.remove("is-morphing");
        settleCanvases();
      }, 1080);
    }
    stage.classList.toggle("is-wide", nextMode === "wide");
    stage.style.width = `${size.w}px`;
    stage.style.height = `${size.h}px`;
    if (!animate) { placeOrbits(); repaintSpark(); }
  }
  window.addEventListener("resize", () => {
    if (stage.classList.contains("is-morphing")) return;
    const wanted = stage.classList.contains("is-touching") || stage.classList.contains("is-revealed") ? "tall" : "wide";
    applyLayout(wanted, false);
  });

  /* ---------- drag tension, impact, reveal, reset ---------- */
  let tensionRaf = 0;
  const pathLength = pathProgress.getTotalLength();
  function readTension() {
    const offset = parseFloat(pathProgress.style.strokeDashoffset);
    const p = Number.isFinite(offset) ? 1 - offset / pathLength : 0;
    stage.style.setProperty("--tension", Math.max(0, Math.min(1, p)).toFixed(3));
    if (stage.classList.contains("is-dragging")) tensionRaf = requestAnimationFrame(readTension);
    else { tensionRaf = 0; if (!stage.classList.contains("is-touching")) stage.style.setProperty("--tension", "0"); }
  }

  function impact() {
    body.classList.add("is-impact");
    setTimeout(() => body.classList.remove("is-impact"), 760);
    navigator.vibrate?.(28);
    if (reduce()) return;
    const t = target.getBoundingClientRect();
    ["shock", "shock shock--2"].forEach((cls) => {
      const ring = document.createElement("div");
      ring.className = cls;
      ring.style.left = `${t.left + t.width / 2}px`;
      ring.style.top = `${t.top + t.height / 2}px`;
      body.append(ring);
      setTimeout(() => ring.remove(), 1800);
    });
  }

  let wasTouching = false;
  let wasRevealed = false;
  new MutationObserver(() => {
    const dragging = stage.classList.contains("is-dragging");
    const touching = stage.classList.contains("is-touching");
    const revealed = stage.classList.contains("is-revealed");
    if (dragging && !tensionRaf) tensionRaf = requestAnimationFrame(readTension);
    cursor?.classList.toggle("is-drag", dragging);
    if (touching && !wasTouching) impact();
    if (revealed && !wasRevealed) {
      // the poster opens inside the wide frame, then the frame closes in around it
      setTimeout(() => applyLayout("tall", true), reduce() ? 0 : 520);
    }
    if (!touching && !revealed && (wasTouching || wasRevealed)) {
      stage.style.setProperty("--tension", "0");
      applyLayout("wide", true);
    }
    body.classList.toggle("is-revealed", revealed);
    wasTouching = touching;
    wasRevealed = revealed;
  }).observe(stage, { attributes: true, attributeFilter: ["class"] });

  /* ---------- footer actions: replay moves out of the artwork, next is added ---------- */
  const actions = document.createElement("div");
  actions.className = "footer-actions";
  const next = document.createElement("button");
  next.type = "button";
  next.className = "footer-next magnetic";
  next.textContent = "NEXT → 02";
  replay.classList.add("magnetic");
  actions.append(replay, next);
  bottomline.insertBefore(actions, bottomline.lastElementChild);
  $("#tapFallback").classList.add("magnetic");

  /* ---------- custom cursor + magnetic buttons ---------- */
  let cursor = null;
  if (finePointer.matches && !reduce()) {
    cursor = document.createElement("div");
    cursor.className = "cursor is-hidden";
    cursor.setAttribute("aria-hidden", "true");
    cursor.innerHTML = '<span class="cursor__dot"></span><span class="cursor__ring"></span>';
    body.append(cursor);
    body.classList.add("has-cursor");
    const dot = cursor.firstElementChild;
    const ring = cursor.lastElementChild;
    const pos = { x: innerWidth / 2, y: innerHeight / 2 };
    const ringPos = { x: pos.x, y: pos.y };
    let magnet = null;
    window.addEventListener("pointermove", (event) => {
      pos.x = event.clientX; pos.y = event.clientY;
      cursor.classList.remove("is-hidden");
      const hit = event.target.closest?.("button, a, .spark");
      cursor.classList.toggle("is-hover", Boolean(hit));
      const m = event.target.closest?.(".magnetic");
      if (m !== magnet) { if (magnet) magnet.style.translate = ""; magnet = m; }
      if (magnet) {
        const r = magnet.getBoundingClientRect();
        const dx = event.clientX - (r.left + r.width / 2);
        const dy = event.clientY - (r.top + r.height / 2);
        magnet.style.translate = `${dx * 0.22}px ${dy * 0.32}px`;
      }
    }, { passive: true });
    document.addEventListener("pointerleave", () => cursor.classList.add("is-hidden"));
    window.addEventListener("pointerdown", () => cursor.classList.add("is-down"));
    window.addEventListener("pointerup", () => cursor.classList.remove("is-down"));
    const loop = () => {
      ringPos.x += (pos.x - ringPos.x) * 0.18;
      ringPos.y += (pos.y - ringPos.y) * 0.18;
      dot.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`;
      ring.style.transform = `translate3d(${ringPos.x}px, ${ringPos.y}px, 0)`;
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  /* ---------- intro gate ---------- */
  const intro = document.createElement("div");
  intro.className = "intro";
  intro.setAttribute("role", "dialog");
  intro.setAttribute("aria-label", "A Little Universe");
  intro.innerHTML = `
    <canvas class="intro__stars" aria-hidden="true"></canvas>
    <div class="intro__center">
      <div class="intro__orbit" aria-hidden="true">
        <svg viewBox="0 0 132 132"><circle class="intro__ring-base" cx="66" cy="66" r="60"/><circle class="intro__ring" cx="66" cy="66" r="60"/></svg>
        <span class="intro__star">✦</span>
      </div>
      <div class="intro__count" aria-hidden="true">000</div>
      <div class="intro__title"><span class="mline"><span>A LITTLE UNIVERSE</span></span><span class="mline"><span>BIRTHDAY EDITION — NO. 019</span></span></div>
      <button class="intro__enter magnetic" type="button" disabled>ENTER&nbsp; ✦ &nbsp;进入</button>
    </div>
    <div class="intro__foot"><span class="intro__label">LOADING THE STARS</span><span class="intro__pct">0%</span><div class="intro__bar"><i></i></div></div>`;
  body.append(intro);
  body.classList.add("is-loading");
  const countEl = intro.querySelector(".intro__count");
  const ringEl = intro.querySelector(".intro__ring");
  const pctEl = intro.querySelector(".intro__pct");
  const barEl = intro.querySelector(".intro__bar");
  const enterBtn = intro.querySelector(".intro__enter");

  // drifting star field on the intro
  const starCanvas = intro.querySelector(".intro__stars");
  const sctx = starCanvas.getContext("2d");
  const stars = Array.from({ length: 160 }, () => ({ x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: Math.random() * 0.9 + 0.1 }));
  let introAlive = true;
  let parallax = { x: 0, y: 0 };
  intro.addEventListener("pointermove", (e) => { parallax = { x: e.clientX / innerWidth - 0.5, y: e.clientY / innerHeight - 0.5 }; });
  function drawStars() {
    if (!introAlive) return;
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    const w = starCanvas.clientWidth; const h = starCanvas.clientHeight;
    if (starCanvas.width !== Math.round(w * dpr)) { starCanvas.width = Math.round(w * dpr); starCanvas.height = Math.round(h * dpr); }
    sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sctx.clearRect(0, 0, w, h);
    for (const s of stars) {
      if (!reduce()) { s.z -= 0.0009; if (s.z < 0.08) { s.z = 1; s.x = Math.random() * 2 - 1; s.y = Math.random() * 2 - 1; } }
      const k = 0.5 / s.z;
      const x = w / 2 + (s.x - parallax.x * 0.08 / s.z) * w * k * 0.5;
      const y = h / 2 + (s.y - parallax.y * 0.08 / s.z) * h * k * 0.5;
      const a = Math.min(1, (1 - s.z) * 1.4);
      sctx.fillStyle = `rgba(220,232,255,${a.toFixed(3)})`;
      sctx.fillRect(x, y, 1.2 / s.z * 0.6 + 0.4, 1.2 / s.z * 0.6 + 0.4);
    }
    requestAnimationFrame(drawStars);
  }
  requestAnimationFrame(drawStars);

  function loaded(img) {
    return new Promise((resolve) => {
      if (img.complete && img.naturalWidth) resolve();
      else { img.addEventListener("load", resolve, { once: true }); img.addEventListener("error", resolve, { once: true }); }
    });
  }
  let loadedParts = 0;
  const parts = [loaded(handsArt), loaded(posterArt), (document.fonts?.ready || Promise.resolve())];
  parts.forEach((p) => p.then(() => { loadedParts += 1; }));
  const introStart = performance.now();
  const minIntro = reduce() ? 0 : 1900;
  let shown = 0;
  function countLoop(now) {
    const realP = loadedParts / parts.length;
    const timeP = minIntro ? Math.min(1, (now - introStart) / minIntro) : 1;
    const goal = Math.min(realP, timeP);
    shown += (goal - shown) * (reduce() ? 1 : 0.08);
    if (goal >= 1 && shown > 0.995) shown = 1;
    const n = Math.round(shown * 19);
    countEl.textContent = String(n).padStart(3, "0");
    ringEl.style.setProperty("--ring", String(380 * (1 - shown)));
    pctEl.textContent = `${Math.round(shown * 100)}%`;
    barEl.style.setProperty("--p", shown.toFixed(3));
    if (shown < 1) requestAnimationFrame(countLoop);
    else ready();
  }
  requestAnimationFrame(countLoop);

  function ready() {
    intro.classList.add("is-ready");
    scramble(intro.querySelector(".intro__label"), "READY WHEN YOU ARE", 700);
    enterBtn.disabled = false;
    enterBtn.focus({ preventScroll: true });
  }

  async function enter() {
    if (body.classList.contains("is-entered")) return;
    enterBtn.disabled = true;
    applyLayout("wide", false);
    placeOrbits();
    const s = spark.getBoundingClientRect();
    const cx = s.left + s.width / 2;
    const cy = s.top + s.height / 2;
    const far = Math.max(Math.hypot(cx, cy), Math.hypot(innerWidth - cx, cy), Math.hypot(cx, innerHeight - cy), Math.hypot(innerWidth - cx, innerHeight - cy));
    intro.style.setProperty("--cx", `${cx}px`);
    intro.style.setProperty("--cy", `${cy}px`);
    intro.style.setProperty("--r", `${Math.ceil(far)}px`);
    body.classList.remove("is-loading");
    // the experience must be laid out before the clip collapses onto the star
    await sleep(30);
    intro.classList.add("is-leaving");
    body.classList.add("is-entered");
    playOpening();
    settleCanvases();
    // HUD labels decode in
    const labels = [...document.querySelectorAll(".topline span, .scene-label, .bottomline > span:last-child")];
    labels.forEach((el, i) => setTimeout(() => scramble(el, el.textContent, 800), 500 + i * 90));
    setTimeout(() => scramble(status, status.textContent, 800), 700);
    await sleep(reduce() ? 300 : 1200);
    intro.classList.add("is-gone");
    introAlive = false;
  }
  enterBtn.addEventListener("click", enter);

  let openingTimer = 0;
  function playOpening() {
    body.classList.remove("is-opening");
    void body.offsetWidth;
    body.classList.add("is-opening");
    clearTimeout(openingTimer);
    openingTimer = setTimeout(() => body.classList.remove("is-opening"), 2900);
  }

  /* ---------- warp exit to chapter 02 ---------- */
  const warp = document.createElement("canvas");
  warp.className = "warp";
  warp.setAttribute("aria-hidden", "true");
  body.append(warp);
  const nextCard = document.createElement("div");
  nextCard.className = "next-card";
  nextCard.hidden = true;
  nextCard.innerHTML = `
    <span class="next-card__eyebrow">CHAPTER 02 · 下一章</span>
    <h2 class="next-card__title"><span class="mline"><span>THE WORLD</span></span><span class="mline"><span>WE SHARED</span></span></h2>
    <p class="next-card__sub">我们走过的世界 · 正在制作中</p>
    <button class="next-card__back magnetic" type="button">↺ 回到第一章</button>`;
  body.append(nextCard);

  function samplePoster(rect, step) {
    const c = document.createElement("canvas");
    const w = Math.max(1, Math.round(rect.width / step));
    const h = Math.max(1, Math.round(rect.height / step));
    c.width = w; c.height = h;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.fillStyle = "#e7e7e3"; ctx.fillRect(0, 0, w, h);
    const ar = posterArt.naturalWidth / posterArt.naturalHeight || 0.75;
    let dw = w; let dh = w / ar;
    if (dh > h) { dh = h; dw = h * ar; }
    ctx.drawImage(posterArt, (w - dw) / 2, (h - dh) / 2, dw, dh);
    const data = ctx.getImageData(0, 0, w, h).data;
    const out = [];
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const i = (y * w + x) * 4;
        out.push({ x: rect.left + (x + 0.5) * step, y: rect.top + (y + 0.5) * step, c: `rgb(${data[i]},${data[i + 1]},${data[i + 2]})` });
      }
    }
    return out;
  }

  async function warpOut() {
    if (body.classList.contains("is-warping")) return;
    const rect = stage.getBoundingClientRect();
    const t = target.getBoundingClientRect();
    if (reduce()) {
      body.classList.add("is-warping");
      nextCard.hidden = false; requestAnimationFrame(() => nextCard.classList.add("is-on"));
      return;
    }
    const W = innerWidth; const H = innerHeight;
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    warp.width = Math.round(W * dpr); warp.height = Math.round(H * dpr);
    const ctx = warp.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const step = W < 700 ? 9 : 7;
    let bits = [];
    try { bits = samplePoster(rect, step); } catch (_error) { bits = []; }
    const cx = rect.left + rect.width / 2; const cy = rect.top + rect.height / 2;
    bits.forEach((b) => {
      const dx = b.x - cx; const dy = b.y - cy; const d = Math.hypot(dx, dy) || 1;
      const sp = 0.6 + Math.random() * 1.6;
      b.vx = dx / d * sp + (Math.random() - 0.5) * 0.6; b.vy = dy / d * sp + (Math.random() - 0.5) * 0.6 - 0.2;
      b.s = step; b.delay = (d / Math.max(rect.width, rect.height)) * 260 + Math.random() * 120;
    });
    const field = Array.from({ length: 700 }, () => ({ x: (Math.random() * 2 - 1) * 1.4, y: (Math.random() * 2 - 1) * 1.4, z: Math.random() * 1 + 0.05, pz: 0 }));
    field.forEach((f) => { f.pz = f.z; });
    const sx0 = t.left + t.width / 2; const sy0 = t.top + t.height / 2;
    body.classList.add("is-warping");
    const start = performance.now();
    let last = start;
    const F = Math.max(W, H) * 0.5;
    await new Promise((resolve) => {
      const frame = (now) => {
        const e = now - start; const dt = Math.min(40, now - last) / 16.67; last = now;
        ctx.fillStyle = e < 900 ? "rgba(3,7,17,1)" : "rgba(3,7,17,0.38)";
        ctx.fillRect(0, 0, W, H);
        // 1) poster dissolves into flying pixels (0–1300ms)
        if (e < 1500) {
          for (const b of bits) {
            const k = Math.max(0, e - b.delay) / 1000;
            if (k <= 0) { ctx.fillStyle = b.c; ctx.fillRect(b.x - b.s / 2, b.y - b.s / 2, b.s, b.s); continue; }
            const grow = 1 + k * 2.4;
            const x = b.x + b.vx * k * k * 520; const y = b.y + b.vy * k * k * 520;
            const a = Math.max(0, 1 - k * 1.05);
            if (a <= 0) continue;
            ctx.globalAlpha = a; ctx.fillStyle = b.c;
            ctx.fillRect(x - b.s * grow / 2, y - b.s * grow / 2, b.s * grow * 0.9, b.s * grow * 0.9);
          }
          ctx.globalAlpha = 1;
        }
        // 2) warp star field (400–3000ms): speed ramps up, then eases out
        if (e > 400) {
          const u = Math.min(1, (e - 400) / 2600);
          const speed = Math.sin(u * Math.PI) ** 1.4 * 0.055 + 0.002;
          const fade = Math.min(1, (e - 400) / 500);
          const ox = sx0 + (W / 2 - sx0) * Math.min(1, (e - 400) / 1200);
          const oy = sy0 + (H / 2 - sy0) * Math.min(1, (e - 400) / 1200);
          ctx.lineCap = "round";
          for (const f of field) {
            f.pz = f.z; f.z -= speed * dt;
            if (f.z <= 0.04) { f.z = 1; f.pz = 1; f.x = (Math.random() * 2 - 1) * 1.4; f.y = (Math.random() * 2 - 1) * 1.4; }
            const x1 = ox + f.x / f.pz * F * 0.5; const y1 = oy + f.y / f.pz * F * 0.5;
            const x2 = ox + f.x / f.z * F * 0.5; const y2 = oy + f.y / f.z * F * 0.5;
            const a = Math.min(1, (1 - f.z) * 1.3) * fade;
            ctx.strokeStyle = f.x > 0 ? `rgba(214,230,255,${a})` : `rgba(143,176,255,${a})`;
            ctx.lineWidth = Math.max(0.6, (1 - f.z) * 2.2);
            ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
          }
          // the blue star leads the way
          const glow = 10 + Math.sin(u * Math.PI) * 70;
          const g = ctx.createRadialGradient(ox, oy, 0, ox, oy, glow * 2.2);
          g.addColorStop(0, "rgba(255,255,255,.95)"); g.addColorStop(0.18, "rgba(143,183,255,.75)"); g.addColorStop(0.5, "rgba(23,75,229,.3)"); g.addColorStop(1, "rgba(23,75,229,0)");
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ox, oy, glow * 2.2, 0, Math.PI * 2); ctx.fill();
        }
        // 3) the star blooms open into the next chapter (2550–3400ms)
        if (e > 2550) {
          // the bloom opens all the way and becomes the first frame of chapter 02
          const k = Math.min(1, (e - 2550) / 850);
          const R = 60 + (Math.hypot(W, H) * 1.25 - 60) * (k * k);
          const a = 1;
          const bloom = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, R);
          bloom.addColorStop(0, `rgba(255,255,255,${a})`); bloom.addColorStop(0.25, `rgba(170,198,255,${a * 0.85})`);
          bloom.addColorStop(0.6, `rgba(22,75,226,${a * 0.5})`); bloom.addColorStop(1, "rgba(3,7,17,0)");
          ctx.fillStyle = bloom; ctx.fillRect(0, 0, W, H);
        }
        if (e < 3400) requestAnimationFrame(frame); else resolve();
      };
      requestAnimationFrame(frame);
    });
  }
  // chapter 02 lives in its own folder; warm its files up while the warp plays
  const CH02 = "chapter-02/";
  function prefetchCh02() {
    if (document.querySelector("link[data-ch02]")) return;
    ["index.html", "ch02.css", "ch02.js", "assets/earth-day.jpg", "assets/earth-night.jpg", "assets/earth-clouds.jpg", "assets/earth-land.jpg", "assets/paper.jpg",
      innerWidth / innerHeight < 0.85 ? "assets/nebula-mob.webp" : "assets/nebula-desk.webp"].forEach((f) => {
      const l = document.createElement("link"); l.rel = "prefetch"; l.href = CH02 + f; l.dataset.ch02 = ""; document.head.append(l);
    });
  }
  next.addEventListener("pointerenter", prefetchCh02);
  next.addEventListener("click", async () => {
    prefetchCh02();
    // feathers -> shooting star -> warm light (frame.js); the older star-field warp stays as a fallback
    if (window.LUFrame) await window.LUFrame.leave(); else await warpOut();
    if (new URLSearchParams(location.search).has("capture")) return;
    // the all-in-one file carries chapter 02 inside itself; the website simply opens the next folder
    if (window.LU_GO_CH02) window.LU_GO_CH02(); else location.href = CH02;
  });
  // coming back with the browser's back button: put chapter 01 back the way it was
  addEventListener("pageshow", (e) => {
    if (!e.persisted || !body.classList.contains("is-warping")) return;
    body.classList.remove("is-warping");
    nextCard.hidden = true; nextCard.classList.remove("is-on");
    const ctx = warp.getContext("2d"); ctx.clearRect(0, 0, warp.width, warp.height);
  });

  nextCard.querySelector(".next-card__back").addEventListener("click", async () => {
    nextCard.classList.remove("is-on");
    replay.click();
    await sleep(500);
    nextCard.hidden = true;
    body.classList.remove("is-warping");
    const ctx = warp.getContext("2d"); ctx.clearRect(0, 0, warp.width, warp.height);
    playOpening();
  });

  /* ---------- first layout ---------- */
  applyLayout(stage.classList.contains("is-revealed") ? "tall" : "wide", false);
  requestAnimationFrame(placeOrbits);
})();
