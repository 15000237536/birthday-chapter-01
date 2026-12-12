/* =====================================================================
   第二章 · 内容配置（以后只需要改这个文件）
   ---------------------------------------------------------------------
   · places：地球上每一颗可以点击的金色星星 = 一个城市 = 一本相册
   · lon / lat：经度 / 纬度（东经、北纬为正数）
   · offset：星星离城市真实位置错开多少（单位是地球半径）。
       南京、上海、绍兴挨得很近，所以星星错开摆，再用细线连回真实位置的小金点
   · photos：把照片放进 chapter-02/photos/ 文件夹，然后在这里写文件名
       例：{ src: "photos/nanjing-01.jpg", caption: "这里写一句照片说明" }
   · 没有照片时，相册里会显示「照片待添加」的占位卡片
   · date / note 还是占位，告诉我真实的日期和一句话就替换
   ===================================================================== */
window.CH02_CONFIG = {
  // 上一章 / 下一章的地址
  prev: "../",
  next: null, // 第三章做好以后填 "../chapter-03/"

  // 滚动时从地球后面滑过的大字
  marquee: "THE WORLD WE SHARED ✦ 我们一起走过的世界 ✦ ",

  places: [
    {
      name: "南京",
      en: "NANJING",
      date: "2024年",
      note: "第一次研学 第一次半夜出行",
      lon: 118.80, lat: 32.06,
      offset: [-0.22, -0.26],
      photos: [
        { src: "photos/nanjing-01.jpg", caption: "" },
        { src: "photos/nanjing-02.jpg", caption: "" },
      ],
    },
    {
      name: "上海",
      en: "SHANGHAI",
      date: "",
      note: "太多太多的回忆",
      lon: 121.47, lat: 31.23,
      offset: [0.26, -0.15],
      photos: [
        { src: "photos/shanghai-01.jpg", caption: "这是我和你在上海市愚园路吃冰淇淋" },
        { src: "photos/shanghai-02.jpg", caption: "这是我和你去南京路吃火锅" },
        { src: "photos/shanghai-03.jpg", caption: "这是我和你在hsefz当小丑的这三年" },
        { src: "photos/shanghai-04.jpg", caption: "这是我们一起去的第2（？次迪士尼" },
        { src: "photos/shanghai-05.jpg", caption: "这是我们在甜爱路犯过的蠢 还有机会实现吗" },
        { src: "photos/shanghai-06.jpg", caption: "第一次在学校吃炸鸡" },
        { src: "photos/shanghai-07.jpg", caption: "看情书的那天晚上疯狂进食" },
        { src: "photos/shanghai-08.jpg", caption: "一起去的面包节" },
        { src: "photos/shanghai-09.jpg", caption: "第一次一起去迪士尼小镇（疯了）" },
        { src: "photos/shanghai-10.jpg", caption: "第一次一起听歌" },
        { src: "photos/shanghai-11.jpg", caption: "一起看音乐剧" },
      ],
    },
    {
      name: "香港",
      en: "HONG KONG",
      date: "2026年",
      note: "我们两个第一次独自旅行",
      lon: 114.17, lat: 22.32,
      offset: [-0.18, 0.16],
      photos: [
        { src: "photos/hongkong-01.jpg", caption: "" },
        { src: "photos/hongkong-02.jpg", caption: "" },
      ],
    },
    {
      name: "绍兴",
      en: "SHAOXING",
      date: "2025年",
      note: "我和你狂吃，狂打游戏，和疯狂尖叫的一次",
      lon: 120.58, lat: 30.00,
      offset: [0.22, 0.22],
      photos: [
        { src: "photos/shaoxing-01.jpg", caption: "" },
        { src: "photos/shaoxing-02.jpg", caption: "" },
        { src: "photos/shaoxing-03.jpg", caption: "" },
        { src: "photos/shaoxing-04.jpg", caption: "" },
        { src: "photos/shaoxing-05.jpg", caption: "" },
        { src: "photos/shaoxing-06.jpg", caption: "" },
      ],
    },
  ],
};
