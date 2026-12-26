# AI1000 · 全球 AI 精品画廊

一份可搜索、可筛选的视觉画廊：1000 件全球 AI 精品，每件一张卡片、一张图、一段中文简介与直达链接。

**线上地址**：https://wulinjun007.github.io/ai-top1000/

## 构成

| 部分 | 数量 | 图片来源 |
| --- | --- | --- |
| AI 产品与网站 | 434 | 本机 Chrome 实拍首页截图（1280×800），被反爬拦截的用几何封面 + 站点图标 |
| GitHub 开源项目 | 416 | GitHub 官方仓库卡片图 |
| Hugging Face 热门模型 | 90 | Hugging Face 官方社交缩略图 |
| Hugging Face 在线 Demo | 60 | Hugging Face 官方社交缩略图 |

## 页面

- `index.html` — 首页：星野首屏、四个部分的入口、编辑精选、画廊预览、在线试玩、数据与页脚
- `explore.html` — 全部画廊：按部分 / 分类 / 地区筛选，搜索，排序，分页加载（支持 `?part=A&section=…&region=…&q=…&sort=heat` 深链）
- `item.html?id=1` — 作品详情：大图、简介、快速信息、同分类推荐、上一件 / 下一件
- `about.html` — 整理说明、方法、数据来源与致谢
- `404.html` — 404 页

## 技术

纯静态 HTML / CSS / JS，无构建步骤、无第三方请求（字体自托管）。页面语言、配色与组件沿用自 [wulinjun007/linjun-blog](https://github.com/wulinjun007/linjun-blog)（MIT，基于 wekobear/personal-blog-template 的 Mica 模板复刻）。

- `assets/css/`：`base.css`（令牌、字体、搜索弹层）、`v2.css` 与 `hero.css`（沿用博客的设计系统）、`site.css`（画廊新增样式）
- `assets/js/`：`common.js`（主题、分段控件、导航、搜索、滚动标尺、卡片渲染）、`hero.js`（首屏星野与点阵地平线画布）、`home.js` / `explore.js` / `item.js`
- `assets/shots/`：卡片图（`*.webp` 800×500 与 `*.400.webp` 400×250）
- `assets/covers/`：几何封面兜底（SVG，按分类色调生成）
- `assets/logos/`：站点 favicon / 仓库头像（128×128 PNG）
- `data/items.json`、`data/ai_top1000.csv`：全部 1000 条数据

## 部署

直接由 GitHub Pages 从 `main` 分支根目录提供（`.nojekyll` 已就位），所有资源使用相对路径，可部署在任意子路径下。

## 说明与免责

- “Top 1000”是编辑精选与分类顺序，不是官方排名。
- 链接、截图与星标 / 点赞数据整理于 2026-12-26；部分产品此后可能改名或转型。
- 截图与官方卡片图版权归原站所有，这里仅用于索引与预览。
- 设计与配色致谢 [LINJUN 的博客](https://wulinjun007.github.io/linjun-blog/)。

MIT License。
