/* =====================================================================
   第二章 · 画面布局与每个元素的动效参数
   ---------------------------------------------------------------------
   两套画布：desk = 电脑横屏 1600×900，mob = 手机竖屏 390×844（设计单位）
   每个元素都是独立的一层，可以单独改：
     x, y   中心位置          rot  基础角度（度）     k  缩放
     t      入场时间（秒）    depth 视差深度 0–1（越大越靠近镜头，鼠标/滚动时动得越多）
     bob    上下漂浮幅度      sway 摇摆角度         drift 左右飘移
     speed  漂浮速度          origin 摇摆的支点（top / bottom / center）
     tap    点一下的小动画：rain 下雨 · twinkle 闪烁 · phase 月相 · comet 射出流星 · swing 摆动
            wave 字母波浪 · shuffle 洗牌 · flip 翻面 · decode 重新解码（不写就是轻轻弹一下）
            照片只在点地球上的城市星星打开的相册里出现
   ===================================================================== */
window.CH02_LAYOUT = {
  desk: {
    W: 1600, H: 900,
    earth: { x: 800, y: 452, r: 232 },
    swarm: 1100,
    sparkles: 110,
    nebula: { asset: "nebula-desk", width: 150,
      path: [[-430, 12], [-80, 110], [420, 250], [800, 452], [1180, 640], [1690, 820], [2020, 937]] },
    orbits: [[1.62, 0.42, -16], [1.38, 0.3, 22]],
    pin: 0.75,
    tagOffset: [160, -150], tagW: 150,
  },
  mob: {
    W: 390, H: 844,
    earth: { x: 195, y: 440, r: 112 },
    swarm: 520,
    sparkles: 46,
    nebula: { asset: "nebula-mob", width: 62,
      path: [[-170, 22], [-50, 150], [110, 320], [195, 440], [280, 580], [440, 790], [560, 948]] },
    orbits: [[1.62, 0.42, -16], [1.38, 0.3, 22]],
    pin: 0.52,
    tagOffset: [72, -92], tagW: 86,
  },

  // 贴纸层（从后往前叠）
  elements: [
    // 金边云和金色星星（和第一章的画框同一套）
    { id: "gcloud-tr", tap: "rain", type: "img", asset: "gcloud-2", depth: 0.15, drift: 8, bob: 2, speed: 0.3,
      desk: { x: 1450, y: 34, k: 0.9, t: 1.0 }, mob: { x: 330, y: 18, k: 0.56, t: 1.0 } },
    { id: "gcloud-bl", tap: "rain", type: "img", asset: "gcloud-6", depth: 0.15, drift: 8, bob: 2, speed: 0.3,
      desk: { x: 150, y: 872, k: 0.95, t: 1.15 }, mob: { x: 70, y: 836, k: 0.56, t: 1.15 } },
    { id: "planet-chain", tap: "swing", type: "img", asset: "planet-chain", depth: 0.25, sway: 2.4, speed: 0.55, origin: "top",
      desk: { x: 1500, y: 570, rot: 2, t: 2.6 }, mob: { x: 368, y: 600, rot: 2, k: 0.553, t: 2.6 } },
    { id: "tape-title", tap: "decode", type: "tape", text: "02 / THE WORLD WE SHARED", depth: 0.3, bob: 1.5,
      desk: { x: 200, y: 56, rot: -2, size: 14, t: 1.8 }, mob: { x: 118, y: 42, rot: -2, size: 10, t: 1.8 } },
    { id: "paper-note", tap: "wave", type: "img", asset: "paper-note", depth: 0.35, bob: 2, sway: 0.4,
      desk: { x: 290, y: 196, rot: -5, t: 1.9 }, mob: { x: 126, y: 118, rot: -6, k: 0.53, t: 1.9 } },
    { id: "ransom", tap: "wave", type: "ransom", asset: "ransom", depth: 0.4, bob: 2, sway: 0.4,
      desk: { x: 292, y: 194, rot: -3, t: 2.05 }, mob: { x: 128, y: 116, rot: -3, k: 0.526, t: 2.05 } },
    { id: "moon", tap: "phase", type: "img", asset: "moon", depth: 0.7, bob: 5, sway: 2, speed: 0.5,
      desk: { x: 1322, y: 176, t: 2.3 }, mob: { x: 322, y: 148, k: 0.513, t: 2.3 } },
    { id: "cloud-a", tap: "rain", type: "img", asset: "cloud-a", depth: 0.9, bob: 3, drift: 14, speed: 0.45,
      desk: { x: 1270, y: 262, rot: 3, t: 2.45 }, mob: { x: 300, y: 198, rot: 3, k: 0.557, t: 2.45 } },
    { id: "star-1", tap: "twinkle", type: "img", asset: "star-1", depth: 0.8, bob: 3, sway: 9, speed: 0.9, twinkle: true,
      desk: { x: 110, y: 330, t: 2.7 }, mob: { x: 46, y: 246, k: 0.625, t: 2.7 } },
    { id: "star-2", tap: "twinkle", type: "img", asset: "star-2", depth: 0.75, bob: 3, sway: 9, speed: 1.1, twinkle: true,
      desk: { x: 1450, y: 380, k: 0.75, t: 2.8 }, mob: { x: 350, y: 300, k: 0.458, t: 2.8 } },
    { id: "oval-label", tap: "flip", type: "img", asset: "oval-label", depth: 0.45, bob: 2.5, sway: 1.2,
      desk: { x: 220, y: 520, rot: -12, t: 2.95 }, mob: { x: 72, y: 716, rot: -14, k: 0.589, t: 3.2 } },
    { id: "polaroid-1", type: "polaroid", depth: 0.55, bob: 3, sway: 1.5,
      desk: { x: 330, y: 716, rot: -8, w: 150, t: 3.1 }, mob: { x: 54, y: 560, rot: -10, w: 82, t: 2.95 } },
    { id: "star-3", tap: "twinkle", type: "img", asset: "star-3", depth: 0.8, bob: 3, sway: 9, speed: 0.8, twinkle: true,
      desk: { x: 1120, y: 770, k: 0.833, t: 3.2 }, mob: { x: 280, y: 704, k: 0.708, t: 3.05 } },
    { id: "scrabble", tap: "shuffle", type: "scrabble", asset: "scrabble", depth: 0.5, bob: 2,
      desk: { x: 1060, y: 830, rot: 3, t: 3.35 }, mob: { x: 192, y: 774, rot: 4, k: 0.609, t: 3.35 } },
    { id: "telescope", tap: "comet", type: "img", asset: "telescope", depth: 0.6, sway: 1.6, speed: 0.6, origin: "bottom",
      desk: { x: 1360, y: 740, rot: 4, t: 3.5 }, mob: { x: 338, y: 770, rot: 4, k: 0.529, t: 3.5 } },
    { id: "star-4", tap: "twinkle", type: "img", asset: "star-4", depth: 0.85, bob: 3, sway: 10, speed: 1.2, twinkle: true,
      desk: { x: 560, y: 110, k: 0.625, t: 3.6 }, mob: { x: 30, y: 640, k: 0.417, t: 3.6 } },
    { id: "cloud-b", tap: "rain", type: "img", asset: "cloud-b", depth: 0.85, bob: 3, drift: 12, speed: 0.4,
      desk: { x: 150, y: 410, rot: -4, t: 3.7 }, mob: { x: 58, y: 330, rot: -4, k: 0.494, t: 3.7 } },
    { id: "star-5", tap: "twinkle", type: "img", asset: "star-5", depth: 0.7, bob: 3, sway: 10, speed: 1, twinkle: true,
      desk: { x: 980, y: 96, k: 0.54, t: 3.8 }, mob: null },
    { id: "gstar-a", tap: "twinkle", type: "img", asset: "gstar-tall", depth: 0.55, sway: 6, speed: 0.5,
      desk: { x: 1556, y: 96, k: 0.55, t: 2.9 }, mob: { x: 368, y: 66, k: 0.3, t: 2.9 } },
    { id: "gstar-b", tap: "twinkle", type: "img", asset: "gstar-compass", depth: 0.6, sway: 6, speed: 0.6,
      desk: { x: 58, y: 652, k: 0.5, t: 3.1 }, mob: { x: 22, y: 458, k: 0.26, t: 3.1 } },
    { id: "tape-hint", tap: "decode", type: "tape", text: "DRAG TO SPIN · CLICK A STAR", textMob: "DRAG TO SPIN · TAP A STAR", depth: 0.2, bob: 1.2,
      desk: { x: 800, y: 870, rot: 1, size: 12, t: 3.95 }, mob: { x: 195, y: 826, rot: 1, size: 9, t: 3.9 } },
  ],
};
