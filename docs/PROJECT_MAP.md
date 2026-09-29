# 项目结构

当前只维护一个正式版本，不提供历史算法切换。

| 文件 | 职责 |
| --- | --- |
| `index.template.html` / `style.css` / `app.js` | 页面、样式与交互 |
| `worlds.js` | 确定性的随机初值 |
| `physics.js` | 初值检查 |
| `integrator.js` | 自适应四体引力积分 |
| `planet-system.js` | 行星终结与恒星系统状态 |
| `simulation.js` | 科幻外围势场与完整物理检查点 |
| `story-state.js` | 文明记录、事件序列与通用状态校验 |
| `climate.js` | 辐射、热收支、天象与环境状态 |
| `civilization.js` | 文明兴亡、幸存者重建与生命恢复 |
| `narrative-events.js` / `narrative-engine.js` | 事件内容与随机触发 |
| `late-engineering.js` | 后期工程 |
| `worker.js` | 后台模拟与检查点调度 |
| `planet-renderer.js` / `camera-rig.js` / `body-scale.js` / `surfaces.js` | 天体、镜头与显示比例 |
| `chronicle-store.js` / `world-library.js` | 浏览器本机日志和存档 |
| `build.py` | 生成单文件页面及独立部署目录 |

构建：`python build.py`。部署构建：`python build.py --pages`。

修改 `planet-renderer.js` 后需要更新渲染包（仅这一步需要 Node.js）：

```sh
npx --yes esbuild@0.25.12 planet-renderer.js --bundle --format=iife --global-name=BodyRenderer --target=es2020 --minify --outfile=vendor/body-renderer.min.js
python build.py
```

仓库不包含开发阶段的批量测试、实验报告、参考工程或用户导入导出数据。模拟器运行不依赖它们。
