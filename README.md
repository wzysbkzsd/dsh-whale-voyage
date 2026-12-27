# 🐋 Whale Voyage · 小鲸鱼的航海日志

**在 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) Web 里，任务开始时鲸鱼下潜，结束时浮出海面。远行归来，它还会带回一张明信片。**

<p align="center">
  <img src="docs/hero.png" alt="小鲸鱼游过阳光照亮的珊瑚礁" width="560">
</p>

<p align="center">
  <a href="#安装">安装 v0.0.2</a> · <a href="#演示">看动图</a> · <a href="#升级">从 v0.0.1 升级</a> · <a href="https://github.com/wzysbkzsd/dsh-whale-voyage/issues">反馈问题</a>
</p>

切去做别的事时，看一眼标签页就知道任务进度。需要你授权时，鲸鱼会送来一封「家书」，由你在 DSH 里确认。插件只监听任务事件，不调用模型，不消耗额外 token。

**想让它陪你跑下一个任务？** 点仓库顶部的 **☆ Star** 收藏，之后从 GitHub 的 **Your stars** 就能找到安装命令。

## 安装

适用于 DSH 的 `web` profile，已在 `0.2.2-rc.5` 和 `0.3.0-rc.5` 验证。**已安装 v0.0.1 的用户请先[备份存档](#升级)**。

```sh
dsh plugin --profile web add https://github.com/wzysbkzsd/dsh-whale-voyage/releases/download/v0.0.2/dsh-whale-voyage-0.0.2.tgz
```

重启 DSH Web，以所有者身份登录。看到鲸鱼后，点击右下角的「相册与航海日志」按钮。想先试跑一轮，可以在同一站点打开 `/whale-voyage?demo=once`，演示中摸头不会消耗今天的真实额度。

也可以[下载官方安装包](https://github.com/wzysbkzsd/dsh-whale-voyage/releases/download/v0.0.2/dsh-whale-voyage-0.0.2.tgz)，在文件所在目录运行 `dsh plugin --profile web add ./dsh-whale-voyage-0.0.2.tgz`。请使用[本仓库的 Release](https://github.com/wzysbkzsd/dsh-whale-voyage/releases/tag/v0.0.2)，npm 上的同名项目与本仓库无关。

## 演示

<p align="center">
  <img src="docs/demo.gif" alt="一次航程的回放，展示任务进度和明信片相册" width="520">
</p>

| 对话区里看任务状态 | 相册里翻看远行记录 |
| --- | --- |
| ![DSH 输入框右下角的小鲸鱼](docs/showcase-home.png) | ![鲸鱼的明信片相册和航海日志](docs/showcase-album.png) |

短任务会带回贝壳。长任务有机会解锁珊瑚苗圃、磷虾集市、海沟边缘等明信片。邮戳记录日期、改动文件数和测试结果，还可以把航海日志导出为 Markdown。

- **多会话** · 两个任务同时跑，海里就有两只鲸鱼。
- **摸头和养成** · 点一下摸头，按住拖动。羁绊加深后，鲸鱼会戴上围巾、提起灯笼。
- **专业模式** · 需要专注时收起动画，只留任务状态条，航海日志照常记录。

## 升级

**v0.0.1 缺少 Web 访问校验，建议升级到 v0.0.2。**

1. 等任务结束，停止 DSH。备份 `$DSH_HOME/whale-voyage/` 和 `$DSH_HOME/profiles/web/`。默认根目录为 `~/.dsh`。
2. 在原来的 `web` profile 执行上方的[安装命令](#安装)。v1 存档无需手动迁移。
3. 重启并以所有者身份登录，核对相册、航海日志。在未登录的隐私窗口访问同一站点的 `/whale-voyage` 应被拒绝。

### 访问范围与兼容性

- 页面、静态资源和事件流仅对 DSH 所有者开放。共享会话查看者无法读取跨会话状态。宿主缺少访问校验接口时，插件不注册 Web 路由，也不注入皮肤。
- 实时 SSE 仅发送 `state` 快照。原先订阅原始事件的自定义客户端请改为监听 `state`。快照可能包含会话标识和工作目录，请勿对外共享。
- v0.0.2 还修复了 DSH 0.3.0-rc.5 登录后加载失败，以及演示中摸头改变真实羁绊的问题。可查看[访问控制实现](plugin/src/web-admission.ts)和[对应测试](plugin/test/web-admission.test.ts)。

如需移除，停止 DSH 后运行 `dsh plugin --profile web remove dsh-whale-voyage`，再重启。请保留存档备份。

## 开发与排查

<details>
<summary>从源码安装</summary>

```bash
# 克隆本项目
git clone https://github.com/wzysbkzsd/dsh-whale-voyage.git
cd dsh-whale-voyage/plugin

# 使用 Node.js 24，按锁文件安装并验证开发依赖
npm ci
npm audit
npm run build
npm test

# 链接到 dsh（必须带 --profile，否则会报 required option）
dsh plugin --profile web link .
```

然后重启 dsh，对话区右下角应该就能看到海面和鲸鱼了。

</details>

起不来、端口被占、模型报 `MISSING_CREDENTIAL`？在仓库根目录跑一遍只读体检，可检查 Node 版本、profile、凭据、插件软链、端口与权限模式。

```bash
node tools/preflight/src/index.mjs --workspace .
```

对应修法见[修复手册](docs/REMEDIATION.md)和[常见问题](docs/TROUBLESHOOT.md)。

插件使用 TypeScript 和原生 DOM。它不注册工具、不注入系统提示词，也不接管授权。主插件的 72 项测试包含访问校验、样本回放与混沌测试。

提交 [Issue](https://github.com/wzysbkzsd/dsh-whale-voyage/issues) 时请注明 DSH 版本、系统和复现步骤，隐去密钥、会话标识与本地路径。需要一对一安装诊断或部署协助，可查看[付费服务说明](docs/OFFER.md)（每月 3 单）。

## License

[MIT](./LICENSE)

鲸鱼形象基于 DeepSeek 官方鲸鱼的 Q 版粉丝创作，不声称与 DeepSeek 官方存在关联。
