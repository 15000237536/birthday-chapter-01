(() => {
  const stage = document.getElementById("stage");
  const handsScene = document.getElementById("handsScene");
  const posterScene = document.getElementById("posterScene");
  const handsArt = document.getElementById("handsArtwork");
  const posterArt = document.getElementById("posterArtwork");
  const fusionCanvas = document.getElementById("fusionCanvas");
  const particleCanvas = document.getElementById("particleCanvas");
  const posterParticleCanvas = document.getElementById("posterParticleCanvas");
  const posterInteractionCanvas = document.getElementById("posterInteractionCanvas");
  const spark = document.getElementById("spark");
  const tapFallback = document.getElementById("tapFallback");
  const replay = document.getElementById("replay");
  const status = document.getElementById("status");
  const hiddenMessageTrigger = document.getElementById("hiddenMessageTrigger");
  const hiddenBirthdayMessage = document.getElementById("hiddenBirthdayMessage");
  const path = document.querySelector(".path-progress");
  const energyParticles = document.getElementById("energyParticles");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const mobileQuery = window.matchMedia("(max-width: 700px)");
  const pathLength = path.getTotalLength();
  const pathSamples = Array.from({ length: 401 }, (_, index) => {
    const progress = index / 400;
    const point = path.getPointAtLength(pathLength * progress);
    return { progress, x: point.x, y: point.y };
  });

  let dragging = false;
  let completed = false;
  let progress = 0;
  let revealTimer = 0;
  let particleTimer = 0;
  let pointerActive = false;
  let currentInfluence = 0;
  let targetX = 0.5;
  let targetY = 0.5;
  let currentX = 0.5;
  let currentY = 0.5;
  let targetVX = 0;
  let targetVY = 0;
  let velocityX = 0;
  let velocityY = 0;
  let previousPointer = null;
  let pointerTimer = 0;
  let lastFrame = 0;
  let rafId = 0;
  let touchStarted = 0;
  let glState = null;
  let fallbackContext = null;
  let particleContext = null;
  let posterParticleContext = null;
  let posterInteractionContext = null;
  let posterSourceCanvas = null;
  let posterSourcePixels = null;
  let posterLensCanvas = null;
  let posterLensContext = null;
  let posterLensImageData = null;
  let posterInteractionRatio = 1;
  let canvasWidth = 0;
  let canvasHeight = 0;
  let pixelRatio = 1;
  let trails = [];
  let particles = [];
  let posterPointerX = 0.5;
  let posterPointerY = 0.5;
  let posterTargetX = 0.5;
  let posterTargetY = 0.5;
  let posterPointerActive = false;
  let posterLensStrength = 0;
  let posterPointerVX = 0;
  let posterPointerVY = 0;
  let posterWindX = 0;
  let posterWindY = 0;
  let posterPreviousPointer = null;
  let posterWasRevealed = false;
  let posterDust = [];
  let posterTrails = [];
  let posterReleaseWaves = [];
  let posterHolding = false;
  let posterHoldStartedAt = 0;
  let posterHoldStrength = 0;
  let posterHoldX = 0.5;
  let posterHoldY = 0.5;
  let posterHoldTargetX = 0.5;
  let posterHoldTargetY = 0.5;
  let posterConstellationUntil = 0;
  let posterConstellationTriggered = false;
  let posterVisitedNodes = [false, false, false];
  let posterExplorationDistance = 0;
  let posterFeather = null;
  let posterNextFeatherAt = 0;
  const posterFeatherCurves = [
    { start: [.15, .78], c1: [.35, .67], c2: [.68, .39], end: [.97, .27] },
    { start: [.21, .87], c1: [.43, .76], c2: [.72, .52], end: [.99, .43] },
    { start: [.31, .67], c1: [.49, .56], c2: [.78, .31], end: [.96, .16] }
  ];
  const posterExplorationNodes = [[.28, .68], [.52, .48], [.78, .27]];
  const particleCount = mobileQuery.matches ? 20 : 38;
  const contactPoint = { x: 0.51, y: 0.491 };

  path.style.strokeDasharray = String(pathLength);

  const vertexShaderSource = `
    attribute vec2 a_position;
    attribute vec2 a_uv;
    varying vec2 v_uv;
    void main() {
      v_uv = a_uv;
      gl_Position = vec4(a_position, 0.0, 1.0);
    }
  `;

  const fragmentShaderSource = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    varying vec2 v_uv;
    uniform sampler2D u_hands;
    uniform sampler2D u_poster;
    uniform vec2 u_resolution;
    uniform vec2 u_mouse;
    uniform vec2 u_velocity;
    uniform vec2 u_contact;
    uniform float u_hands_aspect;
    uniform float u_poster_aspect;
    uniform float u_time;
    uniform float u_influence;
    uniform float u_touch;
    uniform vec4 u_trails[10];

    float hash(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                 mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
    }
    float fbm(vec2 p) {
      float value = 0.0;
      float amplitude = 0.5;
      for (int i = 0; i < 3; i++) {
        value += amplitude * noise(p);
        p = p * 2.03 + vec2(17.1, 9.2);
        amplitude *= 0.5;
      }
      return value;
    }
    vec2 containUv(vec2 uv, float imageAspect, float canvasAspect, out float visible) {
      visible = 1.0;
      if (canvasAspect > imageAspect) {
        float span = imageAspect / canvasAspect;
        float start = 0.5 - span * 0.5;
        visible = step(start, uv.x) * step(uv.x, start + span);
        uv.x = (uv.x - start) / span;
      } else {
        float span = canvasAspect / imageAspect;
        float start = 0.5 - span * 0.5;
        visible = step(start, uv.y) * step(uv.y, start + span);
        uv.y = (uv.y - start) / span;
      }
      return clamp(uv, 0.0, 1.0);
    }
    void main() {
      float aspect = u_resolution.x / u_resolution.y;
      vec2 p = v_uv;
      float t = u_time * 0.12;
      vec2 flow = vec2(
        fbm(p * vec2(7.0, 9.0) + vec2(t, -t * 0.7)),
        fbm(p * vec2(8.0, 6.0) + vec2(-t * 0.6, t))
      ) - 0.5;
      float grain = fbm(p * vec2(5.0, 8.0) + vec2(t * 0.3, -t * 0.2));
      float speed = length(u_velocity);
      float radius = 0.115 + clamp(speed * 0.008, 0.0, 0.065);
      vec2 cursorDelta = (p - u_mouse) * vec2(aspect, 1.0);
      vec2 movement = speed > 0.035 ? normalize(u_velocity) : vec2(1.0, 0.0);
      float along = dot(cursorDelta, movement);
      float across = dot(cursorDelta, vec2(-movement.y, movement.x));
      float cursorDistance = length(vec2(along * 0.78, across * 1.32));
      float organicDistance = cursorDistance + (grain - 0.5) * 0.12 + dot(flow, normalize(cursorDelta + vec2(0.001))) * 0.035;
      float cursorField = (1.0 - smoothstep(radius - 0.035, radius + 0.045, organicDistance)) * u_influence;
      float trailField = 0.0;
      for (int i = 0; i < 10; i++) {
        vec4 trail = u_trails[i];
        vec2 d = (p - trail.xy) * vec2(aspect, 1.0);
        float trailDistance = length(d + flow * 0.012);
        float trailWeight = exp(-trail.z * 2.8) * trail.w;
        float mark = (1.0 - smoothstep(0.012, 0.052, trailDistance)) * trailWeight;
        trailField = max(trailField, mark);
      }

      float touchDistance = length((p - u_contact) * vec2(aspect, 1.0));
      float touchRadius = mix(0.045, 1.45, smoothstep(0.0, 1.0, u_touch));
      float touchNoise = (fbm(p * 4.0 + vec2(t * 0.25, -t * 0.18)) - 0.5) * 0.085 * (1.0 - u_touch);
      float touchField = 1.0 - smoothstep(touchRadius - 0.035, touchRadius + 0.055, touchDistance + touchNoise);
      float touchBlend = touchField * smoothstep(0.0, 0.045, u_touch);

      float reveal = clamp(cursorField * 0.88 + trailField * 0.48 + touchBlend, 0.0, 1.0);
      float preTouch = 1.0 - u_touch;
      float distortion = (cursorField * 0.018 + trailField * 0.012) * preTouch + touchBlend * preTouch * 0.075;
      vec2 displacedUv = p + flow * distortion + u_velocity * cursorField * 0.0018 * preTouch;
      float chroma = (min(speed * 0.00045, 0.0035) * cursorField + touchBlend * 0.004) * preTouch;
      float posterVisible, handsVisible;
      vec2 posterUv = containUv(displacedUv, u_poster_aspect, aspect, posterVisible);
      vec2 handUv = containUv(displacedUv, u_hands_aspect, aspect, handsVisible);

      vec3 hands = texture2D(u_hands, handUv).rgb;
      vec3 posterG = texture2D(u_poster, posterUv).rgb;
      float redVisible, blueVisible;
      float red = texture2D(u_poster, containUv(displacedUv + vec2(chroma, 0.0), u_poster_aspect, aspect, redVisible)).r;
      float blue = texture2D(u_poster, containUv(displacedUv - vec2(chroma, 0.0), u_poster_aspect, aspect, blueVisible)).b;
      vec3 poster = vec3(red, posterG.g, blue);
      float posterMix = clamp(cursorField * 0.52 + trailField * 0.32 + touchBlend, 0.0, 1.0);
      vec3 fused = mix(hands, poster, posterMix);

      float edge = 1.0 - smoothstep(0.0, 0.065, abs(organicDistance - radius));
      float refractGlow = max(edge * cursorField, edge * trailField) * 0.28;
      fused = mix(fused, vec3(0.48, 0.72, 1.0), refractGlow);
      float alpha = clamp(max(cursorField * 0.7 + trailField * 0.5, touchBlend), 0.0, 1.0);
      alpha *= mix(handsVisible, posterVisible, posterMix);
      gl_FragColor = vec4(fused, alpha);
    }
  `;

  function compileShader(gl, type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const message = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error(message || "Shader compilation failed");
    }
    return shader;
  }

  function createTexture(gl, image) {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    return texture;
  }

  function createFusionRenderer() {
    const gl = fusionCanvas.getContext("webgl", {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "low-power",
      premultipliedAlpha: false
    });

    if (gl) {
      try {
        const vertex = compileShader(gl, gl.VERTEX_SHADER, vertexShaderSource);
        const fragment = compileShader(gl, gl.FRAGMENT_SHADER, fragmentShaderSource);
        const program = gl.createProgram();
        gl.attachShader(program, vertex);
        gl.attachShader(program, fragment);
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || "Program link failed");
        gl.useProgram(program);

        const buffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
          -1, -1, 0, 0,  1, -1, 1, 0,
          -1,  1, 0, 1,  1,  1, 1, 1
        ]), gl.STATIC_DRAW);
        const position = gl.getAttribLocation(program, "a_position");
        const uv = gl.getAttribLocation(program, "a_uv");
        gl.enableVertexAttribArray(position);
        gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 16, 0);
        gl.enableVertexAttribArray(uv);
        gl.vertexAttribPointer(uv, 2, gl.FLOAT, false, 16, 8);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

        const uniforms = {};
        ["u_hands", "u_poster", "u_resolution", "u_mouse", "u_velocity", "u_contact",
          "u_hands_aspect", "u_poster_aspect", "u_time", "u_influence", "u_touch"].forEach((name) => {
          uniforms[name] = gl.getUniformLocation(program, name);
        });
        uniforms.u_trails = gl.getUniformLocation(program, "u_trails[0]");
        const handsTexture = createTexture(gl, handsArt);
        const posterTexture = createTexture(gl, posterArt);
        gl.uniform1i(uniforms.u_hands, 0);
        gl.uniform1i(uniforms.u_poster, 1);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, handsTexture);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, posterTexture);
        return { gl, program, uniforms };
      } catch (_error) {
        fusionCanvas.classList.add("fusion-canvas--unavailable");
        return null;
      }
    }

    fallbackContext = fusionCanvas.getContext("2d", { alpha: true });
    return null;
  }

  function imageReady(image) {
    if (image.complete && image.naturalWidth) return Promise.resolve();
    if (typeof image.decode === "function") return image.decode().catch(() => {});
    return new Promise((resolve) => {
      image.addEventListener("load", resolve, { once: true });
      image.addEventListener("error", resolve, { once: true });
    });
  }

  function resizeCanvases() {
    const rect = stage.getBoundingClientRect();
    pixelRatio = Math.min(window.devicePixelRatio || 1, mobileQuery.matches ? 1 : 1.45);
    canvasWidth = Math.max(1, Math.round(rect.width * pixelRatio));
    canvasHeight = Math.max(1, Math.round(rect.height * pixelRatio));
    if (fusionCanvas.width !== canvasWidth || fusionCanvas.height !== canvasHeight) {
      fusionCanvas.width = canvasWidth;
      fusionCanvas.height = canvasHeight;
      if (glState) glState.gl.viewport(0, 0, canvasWidth, canvasHeight);
    }
    [particleCanvas, posterParticleCanvas].forEach((canvas) => {
      if (canvas.width !== canvasWidth || canvas.height !== canvasHeight) {
        canvas.width = canvasWidth;
        canvas.height = canvasHeight;
      }
    });
    posterInteractionRatio = Math.min(window.devicePixelRatio || 1, mobileQuery.matches ? 1 : 1.1);
    const posterFxWidth = Math.max(1, Math.round(rect.width * posterInteractionRatio));
    const posterFxHeight = Math.max(1, Math.round(rect.height * posterInteractionRatio));
    if (posterInteractionCanvas.width !== posterFxWidth || posterInteractionCanvas.height !== posterFxHeight) {
      posterInteractionCanvas.width = posterFxWidth;
      posterInteractionCanvas.height = posterFxHeight;
    }
    if (particleContext) particleContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    if (posterParticleContext) posterParticleContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    if (posterInteractionContext) posterInteractionContext.setTransform(posterInteractionRatio, 0, 0, posterInteractionRatio, 0, 0);
  }

  function normalizedImage(image) {
    const rect = stage.getBoundingClientRect();
    return image.naturalWidth && image.naturalHeight ? image.naturalWidth / image.naturalHeight : rect.width / rect.height;
  }

  function drawOrganicFallback(influence, touchProgress, time) {
    if (!fallbackContext) return;
    const ctx = fallbackContext;
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    const width = fusionCanvas.width / pixelRatio;
    const height = fusionCanvas.height / pixelRatio;
    ctx.clearRect(0, 0, width, height);
    if ((!influence && !touchProgress) || reduceMotion.matches) return;

    const centerX = touchProgress ? contactPoint.x : currentX;
    const centerY = touchProgress ? 1 - contactPoint.y : currentY;
    const radius = touchProgress ? 0.05 + touchProgress * 1.35 : 0.11 + Math.min(Math.hypot(velocityX, velocityY) * 0.008, 0.06);
    const points = 56;
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i <= points; i += 1) {
      const angle = (i / points) * Math.PI * 2;
      const wobble = 1 + Math.sin(angle * 3 + time * 0.7) * 0.09 + Math.cos(angle * 5 - time * 0.45) * 0.045;
      const trailPull = (velocityX * Math.cos(angle) + velocityY * Math.sin(angle)) * 0.004;
      const r = Math.max(0.015, radius * wobble + trailPull);
      const x = (centerX + Math.cos(angle) * r / (width / height)) * width;
      const y = (centerY + Math.sin(angle) * r) * height;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.clip();
    ctx.globalAlpha = touchProgress ? Math.min(1, touchProgress * 1.25) : influence * 0.7;
    const aspect = posterArt.naturalWidth / posterArt.naturalHeight;
    let drawWidth = width, drawHeight = width / aspect;
    if (drawHeight > height) { drawHeight = height; drawWidth = height * aspect; }
    ctx.drawImage(posterArt, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);
    ctx.restore();
  }

  function drawFusion(time, touchProgress) {
    const influenceTarget = currentInfluence;
    if (glState) {
      const { gl, uniforms } = glState;
      gl.viewport(0, 0, fusionCanvas.width, fusionCanvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.activeTexture(gl.TEXTURE0);
      gl.activeTexture(gl.TEXTURE1);
      gl.uniform2f(uniforms.u_resolution, fusionCanvas.width, fusionCanvas.height);
      gl.uniform2f(uniforms.u_mouse, currentX, 1 - currentY);
      gl.uniform2f(uniforms.u_velocity, velocityX, -velocityY);
      gl.uniform2f(uniforms.u_contact, contactPoint.x, contactPoint.y);
      gl.uniform1f(uniforms.u_hands_aspect, normalizedImage(handsArt));
      gl.uniform1f(uniforms.u_poster_aspect, normalizedImage(posterArt));
      gl.uniform1f(uniforms.u_time, time);
      gl.uniform1f(uniforms.u_influence, influenceTarget);
      gl.uniform1f(uniforms.u_touch, touchProgress);
      const trailData = new Float32Array(40);
      trails.slice(-10).forEach((trail, index) => {
        const offset = index * 4;
        trailData[offset] = trail.x;
        trailData[offset + 1] = 1 - trail.y;
        trailData[offset + 2] = trail.age;
        trailData[offset + 3] = trail.strength;
      });
      gl.uniform4fv(uniforms.u_trails, trailData);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    } else if (fallbackContext) {
      drawOrganicFallback(influenceTarget, touchProgress, time);
    }
  }

  function createParticles() {
    particles = Array.from({ length: particleCount }, (_, index) => ({
      x: 0.08 + Math.random() * 0.84,
      y: 0.08 + Math.random() * 0.84,
      vx: (Math.random() - 0.5) * 0.018,
      vy: (Math.random() - 0.5) * 0.018,
      depth: 0.25 + Math.random() * 0.75,
      phase: Math.random() * Math.PI * 2,
      size: 0.55 + Math.random() * 1.25,
      color: index % 4 === 0 ? "190,220,255" : "235,245,255"
    }));
  }

  function drawParticles(delta, touchProgress) {
    if (!particleContext || reduceMotion.matches) return;
    particles.forEach((particle) => {
      particle.phase += delta * (0.35 + particle.depth * 0.4);
      particle.vx += Math.cos(particle.phase) * delta * 0.002;
      particle.vy += Math.sin(particle.phase * 0.8) * delta * 0.002;

      if (pointerActive) {
        const dx = currentX - particle.x;
        const dy = currentY - particle.y;
        const distance = Math.max(0.035, Math.hypot(dx, dy));
        const force = Math.max(0, 1 - distance / 0.34) * (0.025 + Math.min(Math.hypot(velocityX, velocityY), 2) * 0.018) * particle.depth;
        particle.vx += (dx / distance - dy / distance * 0.32) * force * delta;
        particle.vy += (dy / distance + dx / distance * 0.32) * force * delta;
      }

      if (touchProgress > 0) {
        const dx = contactPoint.x - particle.x;
        const dy = (1 - contactPoint.y) - particle.y;
        particle.vx += dx * touchProgress * 0.11 * delta;
        particle.vy += dy * touchProgress * 0.11 * delta;
      }

      const damping = Math.pow(0.965, delta * 60);
      particle.vx *= damping;
      particle.vy *= damping;
      particle.x += particle.vx * delta;
      particle.y += particle.vy * delta;
      if (particle.x < -0.03) particle.x = 1.03;
      if (particle.x > 1.03) particle.x = -0.03;
      if (particle.y < -0.03) particle.y = 1.03;
      if (particle.y > 1.03) particle.y = -0.03;

    });
    [[particleCanvas, particleContext], [posterParticleCanvas, posterParticleContext]].forEach(([canvas, ctx]) => {
      if (!ctx) return;
      const width = canvas.width / pixelRatio;
      const height = canvas.height / pixelRatio;
      ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      ctx.clearRect(0, 0, width, height);
      particles.forEach((particle) => {
        const speed = Math.min(1, Math.hypot(particle.vx, particle.vy) * 30);
        const alpha = (0.1 + particle.depth * 0.18 + speed * 0.18) * (touchProgress > 0 ? Math.max(0.15, 1 - touchProgress * 0.35) : 1);
        const x = particle.x * width, y = particle.y * height;
        const trail = Math.min(12, speed * 9) * particle.depth;
        ctx.beginPath();
        ctx.moveTo(x - particle.vx * trail * width, y - particle.vy * trail * height);
        ctx.lineTo(x, y);
        ctx.strokeStyle = `rgba(${particle.color},${alpha * 0.58})`;
        ctx.lineWidth = particle.size * particle.depth;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x, y, particle.size * particle.depth, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${particle.color},${alpha})`;
        ctx.fill();
      });
    });
  }

  function cachePosterPixels() {
    if (!posterArt.naturalWidth || !posterArt.naturalHeight) return;
    posterSourceCanvas = document.createElement("canvas");
    posterSourceCanvas.width = posterArt.naturalWidth;
    posterSourceCanvas.height = posterArt.naturalHeight;
    const sourceContext = posterSourceCanvas.getContext("2d", { willReadFrequently: true });
    if (!sourceContext) return;
    sourceContext.drawImage(posterArt, 0, 0);
    try {
      posterSourcePixels = sourceContext.getImageData(0, 0, posterSourceCanvas.width, posterSourceCanvas.height);
    } catch (_error) {
      posterSourcePixels = null;
    }
    posterLensCanvas = document.createElement("canvas");
    posterLensContext = posterLensCanvas.getContext("2d", { alpha: true });
  }

  function posterGeometry() {
    const width = posterInteractionCanvas.width / posterInteractionRatio;
    const height = posterInteractionCanvas.height / posterInteractionRatio;
    const scale = Math.min(width / posterArt.naturalWidth, height / posterArt.naturalHeight);
    const imageWidth = posterArt.naturalWidth * scale;
    const imageHeight = posterArt.naturalHeight * scale;
    return {
      width,
      height,
      scale,
      left: (width - imageWidth) / 2,
      top: (height - imageHeight) / 2,
      imageWidth,
      imageHeight
    };
  }

  function samplePosterPixel(x, y, channel) {
    const image = posterSourcePixels;
    const width = image.width;
    const height = image.height;
    const boundedX = Math.max(0, Math.min(width - 1.001, x));
    const boundedY = Math.max(0, Math.min(height - 1.001, y));
    const x0 = Math.floor(boundedX), y0 = Math.floor(boundedY);
    const x1 = Math.min(width - 1, x0 + 1), y1 = Math.min(height - 1, y0 + 1);
    const fx = boundedX - x0, fy = boundedY - y0;
    const pixels = image.data;
    const a = pixels[(y0 * width + x0) * 4 + channel];
    const b = pixels[(y0 * width + x1) * 4 + channel];
    const c = pixels[(y1 * width + x0) * 4 + channel];
    const d = pixels[(y1 * width + x1) * 4 + channel];
    return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
  }

  function createPosterDust() {
    const count = mobileQuery.matches ? 9 : 18;
    posterDust = Array.from({ length: count }, () => ({
      x: 0.12 + Math.random() * 0.78,
      y: 0.08 + Math.random() * 0.84,
      vx: (Math.random() - 0.5) * 0.006,
      vy: (Math.random() - 0.5) * 0.006,
      depth: 0.25 + Math.random() * 0.75,
      phase: Math.random() * Math.PI * 2,
      size: 0.7 + Math.random() * 1.1
    }));
  }

  function smoothRange(start, end, value) {
    const t = Math.max(0, Math.min(1, (value - start) / (end - start)));
    return t * t * (3 - 2 * t);
  }

  // The collage is one image. This soft diagonal field follows its wing body without cutting it into layers.
  function posterWingMask(x, y) {
    const wingAxisY = 0.91 - x * 0.83;
    const band = 1 - smoothRange(0.11, 0.31, Math.abs(y - wingAxisY));
    const left = band * (1 - smoothRange(0.34, 0.66, x));
    const right = band * smoothRange(0.34, 0.66, x);
    return { left, right, all: Math.max(left, right) };
  }

  function posterCubicPoint(curve, t) {
    const mt = 1 - t;
    const x = mt * mt * mt * curve.start[0] + 3 * mt * mt * t * curve.c1[0] + 3 * mt * t * t * curve.c2[0] + t * t * t * curve.end[0];
    const y = mt * mt * mt * curve.start[1] + 3 * mt * mt * t * curve.c1[1] + 3 * mt * t * t * curve.c2[1] + t * t * t * curve.end[1];
    return { x, y };
  }

  function nearestFeatherCurve(x, y) {
    let best = null;
    posterFeatherCurves.forEach((curve) => {
      for (let step = 0; step <= 32; step += 1) {
        const t = step / 32;
        const point = posterCubicPoint(curve, t);
        const distance = Math.hypot(point.x - x, point.y - y);
        if (!best || distance < best.distance) best = { curve, t, distance };
      }
    });
    return best;
  }

  function drawPosterLens(now, geometry) {
    if (!posterLensContext || !posterLensCanvas || !posterSourcePixels || posterLensStrength < 0.02) return;
    const diameter = mobileQuery.matches ? 48 : 60;
    const centerX = posterPointerX * geometry.width;
    const centerY = posterPointerY * geometry.height;
    const sourceCenterX = (centerX - geometry.left) / geometry.scale;
    const sourceCenterY = (centerY - geometry.top) / geometry.scale;
    if (sourceCenterX < 0 || sourceCenterY < 0 || sourceCenterX >= posterArt.naturalWidth || sourceCenterY >= posterArt.naturalHeight) return;

    const side = Math.max(24, Math.round(diameter * posterInteractionRatio));
    if (posterLensCanvas.width !== side || posterLensCanvas.height !== side) {
      posterLensCanvas.width = side;
      posterLensCanvas.height = side;
      posterLensImageData = posterLensContext.createImageData(side, side);
    }
    const pixels = posterLensImageData.data;
    pixels.fill(0);
    const radius = diameter * 0.5;
    const sourcePerCssPixel = 1 / geometry.scale;
    const windSpeed = Math.min(2.2, Math.hypot(posterWindX, posterWindY));
    const lensPower = Math.min(0.72, 0.16 + windSpeed * 0.12 + posterHoldStrength * 0.3);
    const time = now * 0.001;
    for (let y = 0; y < side; y += 1) {
      const ny = (y / (side - 1) - 0.5) * 2;
      for (let x = 0; x < side; x += 1) {
        const nx = (x / (side - 1) - 0.5) * 2;
        const distance = Math.hypot(nx, ny);
        if (distance >= 0.98) continue;
        const angle = Math.atan2(ny, nx);
        const falloff = (1 - distance * distance) ** 2;
        const sourceX0 = sourceCenterX + nx * radius * sourcePerCssPixel;
        const sourceY0 = sourceCenterY + ny * radius * sourcePerCssPixel;
        const uvX = sourceX0 / posterArt.naturalWidth;
        const uvY = sourceY0 / posterArt.naturalHeight;
        const featherMask = posterWingMask(uvX, uvY).all;
        if (featherMask < 0.01) continue;
        const wave = Math.sin(distance * 13 - time * 1.25 + angle * 1.3);
        const directionalShiftX = posterWindX * 0.16 + (posterHoldX - posterPointerX) * posterHoldStrength * 0.7;
        const directionalShiftY = posterWindY * 0.16 + (posterHoldY - posterPointerY) * posterHoldStrength * 0.7;
        const shift = (wave * 0.62 + Math.min(1, windSpeed) * 0.32 + posterHoldStrength * 0.42) * falloff * lensPower;
        const sourceX = sourceX0 + Math.cos(angle) * shift + directionalShiftX * falloff;
        const sourceY = sourceY0 + Math.sin(angle) * shift + directionalShiftY * falloff;
        const offset = (y * side + x) * 4;
        pixels[offset] = samplePosterPixel(sourceX, sourceY, 0);
        pixels[offset + 1] = samplePosterPixel(sourceX, sourceY, 1);
        pixels[offset + 2] = samplePosterPixel(sourceX, sourceY, 2);
        pixels[offset + 3] = Math.round(82 * falloff * featherMask);
      }
    }
    posterLensContext.putImageData(posterLensImageData, 0, 0);
    posterInteractionContext.save();
    posterInteractionContext.globalCompositeOperation = "source-over";
    posterInteractionContext.globalAlpha = posterLensStrength * 0.48;
    posterInteractionContext.drawImage(posterLensCanvas, centerX - radius, centerY - radius, diameter, diameter);
    posterInteractionContext.restore();
  }

  function drawWingResponse(now, geometry) {
    const u = (posterPointerX * geometry.width - geometry.left) / geometry.imageWidth;
    const v = (posterPointerY * geometry.height - geometry.top) / geometry.imageHeight;
    if (u < 0 || u > 1 || v < 0 || v > 1) return;
    const mask = posterWingMask(u, v);
    if (mask.all < 0.04) return;
    const ctx = posterInteractionContext;
    const cx = posterPointerX * geometry.width;
    const cy = posterPointerY * geometry.height;
    const speed = Math.min(1, Math.hypot(posterWindX, posterWindY) / 1.15);
    const hold = posterHoldStrength;
    const response = mask.all * (0.045 + speed * 0.12 + hold * 0.24);
    const direction = Math.hypot(posterWindX, posterWindY) > 0.012 ? Math.atan2(posterWindY, posterWindX) : -0.72;
    const sideColor = mask.right > mask.left ? "166,202,255" : "221,237,255";

    // An elongated light field follows the feather axis instead of forming a cursor-shaped ring.
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = Math.min(0.24, response);
    ctx.translate(cx, cy);
    ctx.rotate(direction * 0.24 - 0.56);
    const rx = 35 + speed * 28 + hold * 42;
    const ry = 7 + speed * 5 + hold * 11;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, rx);
    glow.addColorStop(0, `rgba(${sideColor},.58)`);
    glow.addColorStop(0.42, `rgba(${sideColor},.18)`);
    glow.addColorStop(1, `rgba(${sideColor},0)`);
    ctx.fillStyle = glow;
    ctx.fill();
    ctx.restore();

    // A short glint travels along the nearest existing feather contour as the pointer moves.
    const nearest = nearestFeatherCurve(u, v);
    if (nearest && nearest.distance < 0.24) {
      const reach = 0.06 + speed * 0.055 + hold * 0.08;
      const startT = Math.max(0, nearest.t - reach);
      const endT = Math.min(1, nearest.t + reach);
      const start = posterCubicPoint(nearest.curve, startT);
      const end = posterCubicPoint(nearest.curve, endT);
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.globalAlpha = Math.min(0.25, response * 1.35);
      ctx.strokeStyle = `rgba(${sideColor},.8)`;
      ctx.lineWidth = 0.7 + speed * 0.65 + hold * 0.45;
      ctx.lineCap = "round";
      ctx.shadowColor = `rgba(${sideColor},.55)`;
      ctx.shadowBlur = 5 + hold * 4;
      ctx.beginPath();
      for (let step = 0; step <= 12; step += 1) {
        const t = startT + (endT - startT) * (step / 12);
        const point = posterCubicPoint(nearest.curve, t);
        const px = geometry.left + point.x * geometry.imageWidth;
        const py = geometry.top + point.y * geometry.imageHeight;
        if (step === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawPosterTrails(now, width, height) {
    const ctx = posterInteractionContext;
    posterTrails = posterTrails.filter((trail) => now - trail.startedAt < trail.life * 1000);
    posterTrails.forEach((trail) => {
      const age = (now - trail.startedAt) / (trail.life * 1000);
      const alpha = (1 - age) ** 1.6 * trail.energy * 0.2;
      if (alpha < 0.008) return;
      const x0 = trail.x0 * width, y0 = trail.y0 * height;
      const x1 = trail.x1 * width, y1 = trail.y1 * height;
      const bend = Math.min(12, trail.distance * Math.min(width, height) * 0.08);
      const mx = (x0 + x1) * 0.5 - trail.ny * bend;
      const my = (y0 + y1) * 0.5 + trail.nx * bend;
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = "rgba(188,218,255,.9)";
      ctx.lineWidth = 0.55 + trail.energy * 0.9;
      ctx.lineCap = "round";
      ctx.shadowColor = "rgba(112,167,255,.48)";
      ctx.shadowBlur = 4;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(mx, my, x1, y1);
      ctx.stroke();
      ctx.restore();
    });
  }

  function updatePosterDust(delta) {
    const windSpeed = Math.min(2.4, Math.hypot(posterWindX, posterWindY));
    posterDust.forEach((particle) => {
      particle.phase += delta * (0.34 + particle.depth * 0.3);
      particle.vx += Math.cos(particle.phase) * delta * 0.0015;
      particle.vy += Math.sin(particle.phase * 0.8) * delta * 0.0015;

      const dx = posterPointerX - particle.x;
      const dy = posterPointerY - particle.y;
      const distance = Math.max(0.025, Math.hypot(dx, dy));
      const radius = 0.32;
      const influence = Math.max(0, 1 - distance / radius) ** 2 * particle.depth;
      if (influence > 0 && windSpeed > 0.008) {
        const curl = influence * windSpeed * 0.009;
        particle.vx += (posterWindX * 0.04 - dy / distance * curl) * delta;
        particle.vy += (posterWindY * 0.04 + dx / distance * curl) * delta;
      }

      if (posterHolding && posterHoldStrength > 0) {
        const hx = posterHoldX - particle.x;
        const hy = posterHoldY - particle.y;
        const holdDistance = Math.max(0.025, Math.hypot(hx, hy));
        const gather = Math.max(0, 1 - holdDistance / 0.29) ** 2 * posterHoldStrength * 0.075 * particle.depth;
        particle.vx += hx / holdDistance * gather * delta;
        particle.vy += hy / holdDistance * gather * delta;
      }

      const damping = Math.pow(0.987, delta * 60);
      particle.vx *= damping;
      particle.vy *= damping;
      const speed = Math.hypot(particle.vx, particle.vy);
      if (speed > 0.16) { particle.vx *= 0.16 / speed; particle.vy *= 0.16 / speed; }
      particle.x += particle.vx * delta;
      particle.y += particle.vy * delta;
      if (particle.x < 0.04) particle.x = 0.96;
      if (particle.x > 0.96) particle.x = 0.04;
      if (particle.y < 0.04) particle.y = 0.96;
      if (particle.y > 0.96) particle.y = 0.04;
    });
  }

  function drawPosterDust(width, height) {
    const ctx = posterInteractionContext;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    posterDust.forEach((particle) => {
      const speed = Math.min(1, Math.hypot(particle.vx, particle.vy) * 18);
      const alpha = 0.055 + particle.depth * 0.11 + speed * 0.28;
      const x = particle.x * width, y = particle.y * height;
      const tail = Math.min(13, speed * 10) * particle.depth;
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = "rgba(188,221,255,.82)";
      ctx.lineWidth = particle.size * particle.depth * 0.55;
      ctx.beginPath();
      ctx.moveTo(x - particle.vx * tail * width * 0.4, y - particle.vy * tail * height * 0.4);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, particle.size * particle.depth, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(241,248,255,.84)";
      ctx.fill();
    });
    ctx.restore();
  }

  function drawReleaseWaves(now, width, height) {
    const ctx = posterInteractionContext;
    posterReleaseWaves = posterReleaseWaves.filter((wave) => now - wave.startedAt < wave.life * 1000);
    posterReleaseWaves.forEach((wave) => {
      const age = (now - wave.startedAt) / (wave.life * 1000);
      const phase = Math.max(0, age);
      const radius = Math.min(width, height) * (0.025 + phase * 0.18);
      const fade = (1 - phase) ** 1.65 * wave.strength;
      if (fade < 0.01) return;
      [0, 0.17].forEach((delay) => {
        const p = phase - delay;
        if (p <= 0 || p >= 1) return;
        const r = Math.min(width, height) * (0.025 + p * 0.18);
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        ctx.globalAlpha = (1 - p) ** 1.5 * fade * 0.22;
        ctx.lineWidth = 0.65 + (1 - p) * 0.65;
        ctx.strokeStyle = "rgba(195,225,255,.78)";
        ctx.shadowColor = "rgba(105,164,255,.42)";
        ctx.shadowBlur = 5;
        ctx.beginPath();
        for (let step = 0; step <= 56; step += 1) {
          const angle = (step / 56) * Math.PI * 2;
          const organic = 1 + Math.sin(angle * 3 + wave.phase + now * 0.0012) * 0.055 + Math.sin(angle * 5 - wave.phase) * 0.025;
          const px = wave.x * width + Math.cos(angle) * r * organic * 1.12;
          const py = wave.y * height + Math.sin(angle) * r * organic * 0.8;
          if (step === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      });
    });
  }

  function drawConstellation(now, width, height) {
    if (!posterConstellationTriggered || now >= posterConstellationUntil) return;
    const duration = 5200;
    const age = duration - (posterConstellationUntil - now);
    const fade = Math.min(1, age / 650, (posterConstellationUntil - now) / 1100);
    if (fade <= 0) return;
    const points = posterExplorationNodes.map(([x, y]) => [x * width, y * height]);
    const ctx = posterInteractionContext;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = fade * 0.18;
    ctx.strokeStyle = "rgba(181,215,255,.8)";
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    points.forEach(([x, y], index) => { if (index === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
    ctx.stroke();
    points.forEach(([x, y], index) => {
      ctx.globalAlpha = fade * (0.25 + 0.12 * Math.sin(now * 0.002 + index));
      ctx.fillStyle = "rgba(231,244,255,.9)";
      ctx.beginPath();
      ctx.arc(x, y, 1.1 + (index === 1 ? 0.55 : 0), 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  function drawFloatingFeather(delta, now, geometry) {
    if (posterFeather && now - posterFeather.startedAt >= posterFeather.life * 1000) posterFeather = null;
    if (!posterFeather && now >= posterNextFeatherAt) {
      const x = 0.33 + Math.random() * 0.49;
      posterFeather = {
        x,
        y: 0.91 - x * 0.83 + (Math.random() - 0.5) * 0.09,
        vx: (Math.random() - 0.5) * 0.018,
        vy: -0.018 - Math.random() * 0.012,
        startedAt: now,
        life: 6.5,
        rotation: (Math.random() - 0.5) * 0.8,
        phase: Math.random() * Math.PI * 2
      };
      posterNextFeatherAt = now + 16000 + Math.random() * 14000;
    }
    if (!posterFeather) return;
    const feather = posterFeather;
    const age = (now - feather.startedAt) / 1000;
    feather.phase += delta * 0.8;
    feather.vx += posterWindX * delta * 0.002;
    feather.vy += Math.sin(feather.phase) * delta * 0.0015;
    feather.x += feather.vx * delta;
    feather.y += feather.vy * delta;
    const alpha = Math.min(1, age / 0.9, (feather.life - age) / 1.2) * 0.24;
    if (alpha <= 0) return;
    const ctx = posterInteractionContext;
    const px = feather.x * geometry.width;
    const py = feather.y * geometry.height;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(feather.rotation + Math.sin(feather.phase) * 0.12);
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "rgba(203,226,255,.85)";
    ctx.strokeStyle = "rgba(238,247,255,.7)";
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.moveTo(0, 9);
    ctx.bezierCurveTo(-5, 4, -5, -4, 0, -10);
    ctx.bezierCurveTo(5, -4, 5, 4, 0, 9);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, 9);
    ctx.lineTo(0, -9);
    ctx.stroke();
    for (let barb = -6; barb <= 5; barb += 3) {
      ctx.beginPath();
      ctx.moveTo(0, barb);
      ctx.lineTo(barb < 0 ? -2.6 : -3.6, barb - 2.2);
      ctx.moveTo(0, barb + 1);
      ctx.lineTo(barb < 0 ? 2.6 : 3.6, barb - 1.4);
      ctx.stroke();
    }
    ctx.restore();
  }

  function updatePosterDiscovery(now) {
    if (posterPointerActive) {
      posterExplorationNodes.forEach(([x, y], index) => {
        if (posterVisitedNodes[index]) return;
        if (Math.hypot(posterPointerX - x, posterPointerY - y) < 0.085) posterVisitedNodes[index] = true;
      });
    }
    const visitedCount = posterVisitedNodes.filter(Boolean).length;
    if (visitedCount === posterExplorationNodes.length && !posterConstellationTriggered) {
      posterConstellationTriggered = true;
      posterConstellationUntil = now + 5200;
    }
    if (visitedCount === posterExplorationNodes.length && posterExplorationDistance >= 1.05 && hiddenMessageTrigger.hidden) {
      hiddenMessageTrigger.hidden = false;
      status.hidden = true;
    }
  }

  function resetPosterDiscoveries() {
    posterVisitedNodes = [false, false, false];
    posterExplorationDistance = 0;
    posterConstellationTriggered = false;
    posterConstellationUntil = 0;
    posterFeather = null;
    posterNextFeatherAt = 0;
    hiddenMessageTrigger.hidden = true;
    hiddenMessageTrigger.setAttribute("aria-expanded", "false");
    hiddenBirthdayMessage.hidden = true;
    status.hidden = false;
  }

  function renderPosterExperience(delta, now) {
    if (!posterInteractionContext) return;
    const isRevealed = stage.classList.contains("is-revealed");
    if (!isRevealed) {
      if (posterWasRevealed) {
        posterPointerActive = false;
        posterLensStrength = 0;
        posterPointerX = posterTargetX = 0.5;
        posterPointerY = posterTargetY = 0.5;
        posterPointerVX = posterPointerVY = posterWindX = posterWindY = 0;
        posterPreviousPointer = null;
        posterTrails = [];
        posterReleaseWaves = [];
        posterHolding = false;
        posterHoldStrength = 0;
        createPosterDust();
        resetPosterDiscoveries();
        posterInteractionContext.clearRect(0, 0, posterInteractionCanvas.width / posterInteractionRatio, posterInteractionCanvas.height / posterInteractionRatio);
        ["poster-back-x", "poster-back-y", "poster-art-x", "poster-art-y", "poster-particle-x", "poster-particle-y", "poster-front-x", "poster-front-y"].forEach((name) => stage.style.setProperty(`--${name}`, "0px"));
        stage.style.setProperty("--poster-light-x", "50%");
        stage.style.setProperty("--poster-light-y", "45%");
      }
      posterWasRevealed = false;
      return;
    }
    if (!posterWasRevealed) {
      posterWasRevealed = true;
      posterNextFeatherAt = now + 9000 + Math.random() * 8000;
      createPosterDust();
    }
    if (reduceMotion.matches) return;

    const pointerEase = 1 - Math.exp(-delta * 5.2);
    const targetX = posterPointerActive ? posterTargetX : 0.5;
    const targetY = posterPointerActive ? posterTargetY : 0.5;
    posterPointerX += (targetX - posterPointerX) * pointerEase;
    posterPointerY += (targetY - posterPointerY) * pointerEase;
    const windEase = 1 - Math.exp(-delta * 6.5);
    posterWindX += (posterPointerVX - posterWindX) * windEase;
    posterWindY += (posterPointerVY - posterWindY) * windEase;
    posterPointerVX *= Math.exp(-delta * 2.9);
    posterPointerVY *= Math.exp(-delta * 2.9);
    const holdTarget = posterHolding ? Math.min(0.96, 1 - Math.exp(-(now - posterHoldStartedAt) * 0.00145)) : 0;
    posterHoldStrength += (holdTarget - posterHoldStrength) * (1 - Math.exp(-delta * (posterHolding ? 3.4 : 5.2)));
    posterHoldX += (posterHoldTargetX - posterHoldX) * (1 - Math.exp(-delta * 7));
    posterHoldY += (posterHoldTargetY - posterHoldY) * (1 - Math.exp(-delta * 7));
    posterLensStrength += ((posterPointerActive ? 1 : 0) - posterLensStrength) * (1 - Math.exp(-delta * 4.4));
    posterTrails = posterTrails.filter((trail) => now - trail.startedAt < trail.life * 1000);

    const dx = (posterPointerX - 0.5) * 2;
    const dy = (posterPointerY - 0.5) * 2;
    stage.style.setProperty("--poster-back-x", `${(-dx * 1.35).toFixed(2)}px`);
    stage.style.setProperty("--poster-back-y", `${(-dy * 1.35).toFixed(2)}px`);
    stage.style.setProperty("--poster-particle-x", `${(dx * 2.1).toFixed(2)}px`);
    stage.style.setProperty("--poster-particle-y", `${(dy * 2.1).toFixed(2)}px`);
    stage.style.setProperty("--poster-art-x", `${(-dx * 0.8).toFixed(2)}px`);
    stage.style.setProperty("--poster-art-y", `${(-dy * 0.8).toFixed(2)}px`);
    stage.style.setProperty("--poster-front-x", `${(dx * 3.2).toFixed(2)}px`);
    stage.style.setProperty("--poster-front-y", `${(dy * 3.2).toFixed(2)}px`);
    stage.style.setProperty("--poster-light-x", `${(posterPointerX * 100).toFixed(2)}%`);
    stage.style.setProperty("--poster-light-y", `${(posterPointerY * 100).toFixed(2)}%`);

    updatePosterDiscovery(now);
    updatePosterDust(delta);
    const width = posterInteractionCanvas.width / posterInteractionRatio;
    const height = posterInteractionCanvas.height / posterInteractionRatio;
    const ctx = posterInteractionContext;
    ctx.clearRect(0, 0, width, height);
    drawPosterDust(width, height);
    drawPosterTrails(now, width, height);
    drawReleaseWaves(now, width, height);
    const geometry = posterGeometry();
    drawWingResponse(now, geometry);
    drawConstellation(now, width, height);
    drawFloatingFeather(delta, now, geometry);
    drawPosterLens(now, geometry);
  }

  function updatePosterPointer(event) {
    const rect = posterScene.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const now = performance.now();
    const x = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
    if (posterPreviousPointer) {
      const seconds = Math.max(0.008, (now - posterPreviousPointer.time) / 1000);
      const dx = x - posterPreviousPointer.x;
      const dy = y - posterPreviousPointer.y;
      const distance = Math.hypot(dx, dy);
      posterPointerVX = Math.max(-2.5, Math.min(2.5, dx / seconds));
      posterPointerVY = Math.max(-2.5, Math.min(2.5, dy / seconds));
      posterExplorationDistance += Math.min(distance, 0.055);
      if (distance > 0.0018 && Math.hypot(posterPointerVX, posterPointerVY) > 0.12) {
        posterTrails.push({
          x0: posterPreviousPointer.x, y0: posterPreviousPointer.y, x1: x, y1: y,
          nx: -dy / Math.max(0.001, distance), ny: dx / Math.max(0.001, distance),
          distance, energy: Math.min(1, 0.18 + distance * 16), startedAt: now, life: 0.62
        });
        if (posterTrails.length > 22) posterTrails.shift();
      }
    }
    posterPreviousPointer = { x, y, time: now };
    posterTargetX = x;
    posterTargetY = y;
    posterPointerActive = true;
    if (posterHolding) { posterHoldTargetX = x; posterHoldTargetY = y; }
    if (reduceMotion.matches) {
      posterPointerX = x;
      posterPointerY = y;
      updatePosterDiscovery(now);
    }
  }

  function beginPosterHold(event) {
    if (event.target.closest("#replay")) return;
    updatePosterPointer(event);
    if (reduceMotion.matches) return;
    posterHolding = true;
    posterHoldStartedAt = performance.now();
    posterHoldTargetX = posterHoldX = posterTargetX;
    posterHoldTargetY = posterHoldY = posterTargetY;
    try { posterScene.setPointerCapture?.(event.pointerId); } catch (_error) {}
    event.preventDefault();
  }

  function finishPosterHold(event) {
    if (!posterHolding) return;
    const now = performance.now();
    const heldFor = Math.max(0, (now - posterHoldStartedAt) / 1000);
    const strength = Math.max(posterHoldStrength, Math.min(0.96, 1 - Math.exp(-heldFor * 1.45)), 0.12);
    const x = posterHoldX, y = posterHoldY;
    posterHolding = false;
    posterHoldStrength = 0;
    posterReleaseWaves.push({ x, y, strength, phase: Math.random() * Math.PI * 2, startedAt: now, life: 1.8 });
    if (posterReleaseWaves.length > 3) posterReleaseWaves.shift();
    posterDust.forEach((particle) => {
      const dx = particle.x - x;
      const dy = particle.y - y;
      const distance = Math.max(0.025, Math.hypot(dx, dy));
      const falloff = Math.max(0, 1 - distance / 0.34) ** 2 * strength;
      particle.vx += dx / distance * falloff * 0.12 + posterWindX * falloff * 0.025;
      particle.vy += dy / distance * falloff * 0.12 + posterWindY * falloff * 0.025;
    });
    if (event?.pointerType === "touch") {
      posterPointerActive = false;
      posterTargetX = posterTargetY = 0.5;
      posterPreviousPointer = null;
    }
  }

  function revealHiddenBirthdayMessage() {
    hiddenMessageTrigger.setAttribute("aria-expanded", "true");
    hiddenMessageTrigger.hidden = true;
    hiddenBirthdayMessage.hidden = false;
  }

  function touchProgressAt(now) {
    if (!touchStarted || reduceMotion.matches) return 0;
    return Math.min(1, Math.max(0, (now - touchStarted) / 1500));
  }

  function frame(now) {
    rafId = 0;
    if (document.hidden) return;
    const delta = lastFrame ? Math.min(0.04, (now - lastFrame) / 1000) : 1 / 60;
    lastFrame = now;
    const easing = 1 - Math.exp(-delta * 8.5);
    currentX += (targetX - currentX) * easing;
    currentY += (targetY - currentY) * easing;
    currentInfluence += ((pointerActive ? 1 : 0) - currentInfluence) * (1 - Math.exp(-delta * 5.5));
    velocityX += (targetVX - velocityX) * (1 - Math.exp(-delta * 7));
    velocityY += (targetVY - velocityY) * (1 - Math.exp(-delta * 7));
    targetVX *= Math.exp(-delta * 5.2);
    targetVY *= Math.exp(-delta * 5.2);
    trails.forEach((trail) => { trail.age += delta; });
    trails = trails.filter((trail) => trail.age < 1.25);
    const touchProgress = touchProgressAt(now);
    if (!completed || !stage.classList.contains("is-revealed")) drawFusion(now / 1000, touchProgress);
    drawParticles(delta, touchProgress);
    renderPosterExperience(delta, now);
    rafId = window.requestAnimationFrame(frame);
  }

  function startRendering() {
    if (reduceMotion.matches) {
      drawFusion(0, 0);
      return;
    }
    if (!rafId && !document.hidden) rafId = window.requestAnimationFrame(frame);
  }

  function setPointer(event) {
    const rect = stage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const now = performance.now();
    const x = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
    if (previousPointer) {
      const dt = Math.max(0.008, (now - previousPointer.time) / 1000);
      targetVX = Math.max(-4, Math.min(4, (x - previousPointer.x) / dt));
      targetVY = Math.max(-4, Math.min(4, (y - previousPointer.y) / dt));
      const distance = Math.hypot(x - previousPointer.x, y - previousPointer.y);
      if (distance > 0.0025) {
        trails.push({ x, y, age: 0, strength: Math.min(1, 0.4 + distance * 12) });
        if (trails.length > 18) trails.shift();
      }
    }
    previousPointer = { x, y, time: now };
    targetX = x;
    targetY = y;
    pointerActive = true;
    window.clearTimeout(pointerTimer);
    if (event.pointerType === "touch") {
      pointerTimer = window.setTimeout(() => { pointerActive = false; }, 450);
    }
    if (reduceMotion.matches) { currentInfluence = 1; drawFusion(0, 0); } else startRendering();
  }

  function leavePointer() {
    if (dragging) return;
    pointerActive = false;
    previousPointer = null;
  }

  function pointAt(value) {
    const point = path.getPointAtLength(pathLength * value);
    const svg = path.ownerSVGElement;
    return { x: point.x / 1000 * svg.clientWidth, y: point.y / 560 * svg.clientHeight };
  }

  function paintProgress(value) {
    progress = Math.max(0, Math.min(1, value));
    const point = pointAt(progress);
    spark.style.left = `${point.x}px`;
    spark.style.top = `${point.y}px`;
    path.style.strokeDashoffset = String(pathLength * (1 - progress));
  }

  function closestProgress(clientX, clientY) {
    const svg = path.ownerSVGElement;
    const rect = svg.getBoundingClientRect();
    const x = (clientX - rect.left) / rect.width * 1000;
    const y = (clientY - rect.top) / rect.height * 560;
    let nearest = pathSamples[0];
    let nearestDistance = Infinity;
    for (const sample of pathSamples) {
      const dx = (sample.x - x) * rect.width / 1000;
      const dy = (sample.y - y) * rect.height / 560;
      const distance = dx * dx + dy * dy;
      if (distance < nearestDistance) { nearest = sample; nearestDistance = distance; }
    }
    return { progress: nearest.progress, distance: Math.sqrt(nearestDistance) };
  }

  function beginDrag(event) {
    if (completed || event.button > 0) return;
    dragging = true;
    spark.setPointerCapture?.(event.pointerId);
    stage.classList.add("is-dragging");
    handsScene.classList.add("is-primed");
    status.textContent = "FOLLOW THE BLUE THREAD";
    event.preventDefault();
  }

  function moveDrag(event) {
    if (!dragging || completed) return;
    const nearest = closestProgress(event.clientX, event.clientY);
    paintProgress(nearest.progress);
    if (nearest.progress > 0.965 && nearest.distance < Math.max(32, stage.clientWidth * 0.055)) reveal();
  }

  function endDrag() {
    if (!dragging) return;
    dragging = false;
    stage.classList.remove("is-dragging");
    handsScene.classList.remove("is-primed");
    if (!completed) {
      paintProgress(0);
      status.textContent = "TWO WORLDS · ONE LITTLE MOMENT";
    }
  }

  function createImpactParticles() {
    if (reduceMotion.matches) return;
    energyParticles.replaceChildren();
    for (let index = 0; index < 26; index += 1) {
      const particle = document.createElement("span");
      const angle = (Math.PI * 2 * index) / 26 + (Math.random() - 0.5) * 0.25;
      const distance = 70 + Math.random() * 175;
      particle.className = "energy-particle";
      particle.style.setProperty("--dx", `${Math.cos(angle) * distance}px`);
      particle.style.setProperty("--dy", `${Math.sin(angle) * distance}px`);
      particle.style.setProperty("--delay", `${Math.random() * 110}ms`);
      particle.style.setProperty("--size", `${2 + Math.random() * 3}px`);
      energyParticles.append(particle);
    }
    window.clearTimeout(particleTimer);
    particleTimer = window.setTimeout(() => energyParticles.replaceChildren(), 1500);
  }

  function reveal() {
    if (completed) return;
    completed = true;
    dragging = false;
    pointerActive = false;
    targetX = contactPoint.x;
    targetY = 1 - contactPoint.y;
    paintProgress(1);
    stage.classList.remove("is-dragging");
    handsScene.classList.remove("is-primed");
    stage.classList.add("is-touching");
    touchStarted = reduceMotion.matches ? 0 : performance.now();
    createImpactParticles();
    status.textContent = "THE MOMENT THEY MEET";
    startRendering();
    window.clearTimeout(revealTimer);
    revealTimer = window.setTimeout(() => {
      stage.classList.add("is-revealed");
      posterScene.setAttribute("aria-hidden", "false");
      handsScene.setAttribute("aria-hidden", "true");
      status.textContent = "HAPPY 19TH BIRTHDAY!";
    }, reduceMotion.matches ? 0 : 1450);
  }

  function reset() {
    window.clearTimeout(revealTimer);
    window.clearTimeout(particleTimer);
    window.clearTimeout(pointerTimer);
    completed = false;
    dragging = false;
    pointerActive = false;
    touchStarted = 0;
    currentInfluence = 0;
    targetX = currentX = 0.5;
    targetY = currentY = 0.5;
    targetVX = targetVY = velocityX = velocityY = 0;
    previousPointer = null;
    trails = [];
    stage.classList.remove("is-dragging", "is-touching", "is-revealed");
    handsScene.classList.remove("is-primed");
    stage.style.setProperty("--hands-x", "0px");
    stage.style.setProperty("--hands-y", "0px");
    stage.style.setProperty("--grid-x", "0px");
    stage.style.setProperty("--grid-y", "0px");
    stage.style.setProperty("--light-depth-x", "0px");
    stage.style.setProperty("--light-depth-y", "0px");
    stage.style.setProperty("--light-x", "50%");
    stage.style.setProperty("--light-y", "45%");
    energyParticles.replaceChildren();
    paintProgress(0);
    posterScene.setAttribute("aria-hidden", "true");
    handsScene.setAttribute("aria-hidden", "false");
    status.textContent = "TWO WORLDS · ONE LITTLE MOMENT";
    startRendering();
  }

  function updateParallax(event) {
    setPointer(event);
    if (reduceMotion.matches) return;
    const rect = stage.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    const parallaxX = -x * 10;
    const parallaxY = -y * 10;
    stage.style.setProperty("--hands-x", `${(parallaxX * 0.32).toFixed(2)}px`);
    stage.style.setProperty("--hands-y", `${(parallaxY * 0.32).toFixed(2)}px`);
    stage.style.setProperty("--grid-x", `${(parallaxX * -0.6).toFixed(2)}px`);
    stage.style.setProperty("--grid-y", `${(parallaxY * -0.6).toFixed(2)}px`);
    stage.style.setProperty("--light-depth-x", `${(parallaxX * -0.35).toFixed(2)}px`);
    stage.style.setProperty("--light-depth-y", `${(parallaxY * -0.35).toFixed(2)}px`);
    stage.style.setProperty("--light-x", `${((x + 0.5) * 100).toFixed(1)}%`);
    stage.style.setProperty("--light-y", `${((y + 0.5) * 100).toFixed(1)}%`);
  }

  function updateContactPoint() {
    const target = document.getElementById("target");
    const rect = target.getBoundingClientRect();
    const bounds = fusionCanvas.getBoundingClientRect();
    if (bounds.width && bounds.height) {
      contactPoint.x = (rect.left + rect.width / 2 - bounds.left) / bounds.width;
      contactPoint.y = 1 - (rect.top + rect.height / 2 - bounds.top) / bounds.height;
    }
  }

  function initialize() {
    resizeCanvases();
    glState = createFusionRenderer();
    posterInteractionContext = posterInteractionCanvas.getContext("2d", { alpha: true });
    if (posterInteractionContext) posterInteractionContext.setTransform(posterInteractionRatio, 0, 0, posterInteractionRatio, 0, 0);
    cachePosterPixels();
    particleContext = particleCanvas.getContext("2d", { alpha: true });
    posterParticleContext = posterParticleCanvas.getContext("2d", { alpha: true });
    if (!particleContext) particleCanvas.classList.add("particle-canvas--unavailable");
    createParticles();
    updateContactPoint();
    if (reduceMotion.matches) drawFusion(0, 0); else startRendering();
  }

  spark.addEventListener("pointerdown", beginDrag);
  window.addEventListener("pointermove", moveDrag);
  window.addEventListener("pointerup", endDrag);
  window.addEventListener("pointercancel", endDrag);
  stage.addEventListener("pointermove", updateParallax);
  stage.addEventListener("pointerleave", leavePointer);
  stage.addEventListener("pointerdown", setPointer);
  posterScene.addEventListener("pointermove", updatePosterPointer);
  posterScene.addEventListener("pointerleave", () => {
    posterPointerActive = false;
    posterTargetX = posterTargetY = 0.5;
    posterPreviousPointer = null;
  });
  posterScene.addEventListener("pointerdown", beginPosterHold);
  posterScene.addEventListener("pointerup", finishPosterHold);
  posterScene.addEventListener("pointercancel", finishPosterHold);
  hiddenMessageTrigger.addEventListener("click", revealHiddenBirthdayMessage);
  tapFallback.addEventListener("click", reveal);
  replay.addEventListener("click", reset);
  spark.addEventListener("keydown", (event) => {
    const step = event.shiftKey ? 0.1 : 0.035;
    if (event.key === "ArrowRight" || event.key === "ArrowUp") {
      event.preventDefault(); paintProgress(progress + step);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
      event.preventDefault(); paintProgress(progress - step);
    } else if (event.key === "Enter" && progress > 0.9) reveal();
  });
  document.addEventListener("keydown", (event) => { if (event.key === "Escape") reset(); });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && rafId) { window.cancelAnimationFrame(rafId); rafId = 0; lastFrame = 0; }
    else startRendering();
  });
  window.addEventListener("resize", () => { resizeCanvases(); updateContactPoint(); startRendering(); });
  reduceMotion.addEventListener?.("change", () => {
    if (reduceMotion.matches && rafId) { window.cancelAnimationFrame(rafId); rafId = 0; }
    else startRendering();
    drawFusion(0, 0);
  });

  Promise.all([imageReady(handsArt), imageReady(posterArt)]).then(initialize);
  paintProgress(0);
})();
