# 项目结构

根目录保留源码与测试的现有相对路径，避免整理目录改变模拟或存档行为。

| 路径 | 用途 |
| --- | --- |
| `index.html` | 可离线打开的完整网页；由构建生成 |
| `wallpaper.template.html`、`style.css`、`app.js` | 页面模板、样式、交互与存档入口 |
| `worker.js` | 后台演算及检查点调度 |
| `worlds.js` | 各版本种子初值生成器 |
| `physics.js`、`science-physics.js`、`persistent-physics.js`、`confined-physics.js` | 历史至 v5 的物理规则 |
| `civilization.js`、`science-civilization.js`、`persistent-civilization.js` | 文明状态、损伤、兴亡与重建 |
| `narrative-events.js`、`narrative-engine.js`、`late-engineering.js` | 事件库、随机叙事及后期工程 |
| `planet-renderer.js`、`camera-rig.js`、`body-scale.js`、`surfaces.js` | 球体材质、镜头与显示比例 |
| `world-library.js`、`chronicle-store.js` | 浏览器本机世界和日志存储 |
| `assets/`、`vendor/` | 字体、渲染库及第三方许可 |
| `test-*.cjs`、`scripts/test.cjs` | 回归测试及统一入口 |
| `build.py` | Python 标准库构建，无需安装依赖 |
| `.github/workflows/pages.yml` | 构建、测试后发布 `_site/` |
| `docs/model-v5.md` | 当前模型与已有有限时间验证记录 |

本地保留但不纳入 Git 的资料：`3509243656/`、`reference-assets/`、`imports/`、`exports/`、`verification/`、历史中文文档、截图、JSON 报告、Word 文件、`node_modules/` 和 `_site/`。

`test-era-observer.cjs` 和 `test-reviewed-event-bundle.cjs` 依赖本地参考包与历史检查点，不纳入公开仓库或 CI。可在原工作目录单独运行。CI 的 18 组测试只使用仓库自身文件。

`audit-confined-world.cjs`、`audit-persistent-world.cjs` 是较长时间的实验脚本，写入本地 `verification/`。报告不会自动提交。旧实现说明仅作为历史资料，当前行为以首页和 v5 文档为准。
