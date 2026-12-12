# 照片放在这里

1. 把照片（jpg / png / webp）放进这个文件夹，比如 `nanjing-01.jpg`。
2. 打开 `chapter-02/ch02-config.js`，在对应城市的 `photos` 里加一行：

   ```js
   photos: [
     { src: "photos/nanjing-01.jpg", caption: "这里写一句照片说明" },
   ],
   ```

3. 每个城市的第一张照片会同时出现在地球旁边的拍立得贴纸和鼠标悬停的小卡片上。

建议：照片长边 1600 像素左右、单张 500KB 以内，手机打开会更快。
