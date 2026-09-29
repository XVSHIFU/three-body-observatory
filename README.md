# 三体 · 宇宙观测者

**Three Body Observatory** 是一个可离线运行的三维文明叙事壁纸。拖动观察三颗恒星与行星的运动，记录同一世界中文明的建设、休眠、灾难与重生。

访问地址：https://xvshifu.github.io/three-body-observatory/

当前新世界版本为 **v5**。旧存档继续原规则；刷新不会把旧世界自动变成新版本。

## 功能

- 可复现种子、连续四体引力演算与明确标示的科幻外围约束。
- 恒纪元与乱纪元、脱水与浸泡、文明兴亡、幸存者重建及后期工程。
- 98 类离线随机事件，触发受环境、技术与历史影响。
- 三维球体、轨迹、鼠标指向缩放、时钟与可收起的设置。
- 默认每秒推进 170 叙事年；支持自定义速度。
- 世界历史、完整检查点和文明日志导入导出，保存在当前浏览器中。

这是一件科学与科幻结合的观赏作品。外围约束和文明生存参数属于设计设定，不是孤立恒星系统或真实气候、社会的预测。星体接触仍可能使演算到达模型边界。

## 运行

直接打开 `index.html`，或用 Python 启动本地服务：

```sh
python -m http.server 8765 --bind 127.0.0.1
```

然后访问 http://127.0.0.1:8765/index.html 。网页本身不需要联网或安装依赖。

拖动旋转，滚轮指向缩放；点击时钟打开设置。空格暂停，R 重演当前初值，H 隐藏界面，F 全屏。“生成随机新世界”才会更换种子。

## 开发与验证

需要 Python 3.10+、Node.js 22+。不需要 `npm install`。

```sh
python build.py
node scripts/test.cjs
```

`index.html` 是生成文件，请修改源码后重新构建。18 组便携测试覆盖当前模型、旧规则兼容、文明叙事、检查点和镜头交互。长时种子实验单独运行，不放入每次构建。

修改 `planet-renderer.js` 后先更新渲染包，再构建网页：

```sh
npx --yes esbuild@0.25.12 planet-renderer.js --bundle --format=iife --global-name=BodyRenderer --target=es2020 --minify --outfile=vendor/body-renderer.min.js
python build.py
```

## GitHub Pages

仓库建议命名为 `three-body-observatory`，默认分支为 `main`。工作流已准备好：构建、测试后只部署 `_site/`，不会发布本地参考资料。

```sh
python build.py --pages
```

仓库已配置 GitHub Actions 发布。提交到 main 后自动构建、测试并部署；首次发布和后续更新的状态可在 Actions 中查看。详见 [部署说明](docs/DEPLOYMENT.md)。

**本地地址、线上地址和不同设备之间不自动同步存档。** 切换前导出完整世界 JSON，在新地址导入即可接续。

## 项目说明

- [源码、测试与本地资料分工](docs/PROJECT_MAP.md)
- [v5 模型及有限时间验证记录](docs/model-v5.md)
- [第三方内容与许可](THIRD_PARTY_NOTICES.md)

非官方《三体》主题创作。项目整体许可证尚未指定，第三方组件保留各自许可。
