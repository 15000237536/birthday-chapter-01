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
      date: "[日期]",
      note: "[一句话回忆]",
      lon: 118.80, lat: 32.06,
      offset: [-0.22, -0.26],
      photos: [
        // { src: "photos/nanjing-01.jpg", caption: "" },
      ],
    },
    {
      name: "上海",
      en: "SHANGHAI",
      date: "[日期]",
      note: "[一句话回忆]",
      lon: 121.47, lat: 31.23,
      offset: [0.26, -0.15],
      photos: [
        // { src: "photos/shanghai-01.jpg", caption: "" },
      ],
    },
    {
      name: "香港",
      en: "HONG KONG",
      date: "[日期]",
      note: "[一句话回忆]",
      lon: 114.17, lat: 22.32,
      offset: [-0.18, 0.16],
      photos: [
        // { src: "photos/hongkong-01.jpg", caption: "" },
      ],
    },
    {
      name: "绍兴",
      en: "SHAOXING",
      date: "[日期]",
      note: "[一句话回忆]",
      lon: 120.58, lat: 30.00,
      offset: [0.22, 0.22],
      photos: [
        // { src: "photos/shaoxing-01.jpg", caption: "" },
      ],
    },
  ],
};
