# 冬夜星愿树 · Noël Lumière 2026

一个可上线部署的交互式 3D 圣诞树网页应用，基于 **Vite + TypeScript + Three.js** 构建。

## 核心亮点

- **全 3D 立体圣诞树场景**：多层错落雪松枝叶、螺旋流光灯带、金属缎带与吹制玻璃挂饰、顶部八芒星及地面礼盒与极光星空。
- **视频同款星尘拖尾动效**：高帧率 2D Canvas 辉光蓝粒子彗星拖尾，支持快速扫掠补间与点击星爆，并联动飘雪风场。
- **陈奕迅《圣诞结》音乐支持**：将 `merry-christmas.mp3` 放入 `public/audio/` 即可部署后自动加载播放，也支持在网页音乐面板中直接导入本地音频或切换内置冬夜八音盒。
- **丰富互动体验**：挂上心愿（本地持久化 + URL 分享）、点击顶星触发星瀑烟花、点击彩球查看祝福、点击礼盒弹出节日贺卡、切换 4 种主题配色与 4 种灯效编排、导出圣诞明信片 PNG。

## 在线访问与免费部署（GitHub Pages）

- **在线地址**：https://verycoreee.github.io/ChristmasTree/
- **仓库地址**：https://github.com/verycoreee/ChristmasTree

如后续放入陈奕迅《圣诞结》音频文件 `public/audio/merry-christmas.mp3` 或修改页面内容，只需在项目根目录执行一条命令即可重新打包并更新线上页面：

```bash
npm run deploy
```

## 本地开发与手动构建

```bash
# 安装依赖
npm install

# 启动开发服务器
npm run dev

# 类型检查与生产构建（输出至 dist/）
npm run build

# 本地预览构建产物
npm run preview
```

也可将 `dist/` 目录部署到 Vercel、Netlify 或 Cloudflare Pages 等静态托管平台。
