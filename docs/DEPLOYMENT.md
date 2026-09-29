# 部署到 GitHub Pages

当前仓库：[XVSHIFU/three-body-observatory](https://github.com/XVSHIFU/three-body-observatory)。线上地址：[三体 · 宇宙观测者](https://xvshifu.github.io/three-body-observatory/)。

## 本地准备

需要 Python 3.10+（CI 使用 Python 3.11）。无需安装额外依赖。

```sh
python build.py --pages
```

`_site/` 仅包含网页、`.nojekyll` 和第三方许可文本。参考素材、研究资料及浏览器存档不属于发布产物。源码内嵌于网页，因此部署本身不隐藏前端源码。

## 仓库设置

提交到 `main` 后，在仓库 Settings → Pages → Build and deployment 中将 Source 选择为 **GitHub Actions**。随后运行或重新运行 Build and deploy Pages。

工作流先构建，只有 main 的推送或手动运行才部署；拉取请求只做构建。部署成功后地址通常为 `https://用户名.github.io/three-body-observatory/`，以 Actions 的 deployment 输出为准。

工作流遵循 [GitHub Pages 自定义工作流说明](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)。在其他新仓库尚未部署时，可以先验证本地构建与工作流配置。

## 存档迁移

localhost 与 GitHub Pages 是不同来源，浏览器不会自动共享存档。先在旧地址导出完整世界 JSON，再在新地址导入。仅文明日志可以查看历史，不能恢复完整轨道状态。不同设备之间同样需要手动导入导出。

## 本地运行

```sh
python -m http.server 8765 --bind 127.0.0.1
```

打开 `http://127.0.0.1:8765/index.html`；关闭服务进程会使这个地址失效。也可以直接打开 `index.html`，但正式使用建议固定一个 HTTP/HTTPS 地址，以保持一致的浏览器存储来源。
