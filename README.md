# 自媒体全域数据中心

在一个工作台查询 RedFox 数据、管理账号和选题、整理多平台稿件，并跟踪发布结果。

## 安装

准备 Node.js 24、pnpm 和 DeepSeek Harness Web `0.2.2-rc.1`。在仓库根目录打包，用绝对路径将产物安装到 Web 配置。若使用 Harness 源码版，在 Harness 根目录用 `pnpm dsh` 代替下方的 `dsh`。

```sh
npm pack --ignore-scripts
dsh plugin --profile web add --ignore-scripts "$PWD/deepseek-ai-dsh-redfox-social-0.2.2-rc.1.tgz"
dsh web
```

如果当前 Web 进程未加载新插件，重启 Web 后再打开工作台。

## 开始使用

1. 在侧栏打开自媒体工作台。进入数据中心的设置，填写自己的 RedFox 凭据，再发起查询。查询能力和额度由 RedFox 账号决定。
2. 从「账号」打开平台官方登录窗口。登录后可在发布中心准备各平台版本、核对素材，并按平台能力导出稿件、交接到官方编辑器或确认投稿。可在插件配置中将 `automaticPublishing` 设为 `false`，使用人工发布流程。
3. 若需要生成图片，在同一 Web 配置启用并配置高级图片生成插件。AI 改写和预检使用当前 Harness 模型。

查询和发布记录保存于当前 profile 的 `redfox-social/` 目录。账号浏览器和凭据由当前 Harness 配置维护。浏览器暂存稿件时使用本机浏览器存储。

## 源码与构建

[src](src/) 保存 TypeScript 和前端源码，[lib](lib/) 保存打包产物。要重新构建，在单独的 Harness `0.2.2-rc.1` 源码检出中，将本仓的 `src/`、`locale/`、`cordis.patch.yml` 和 [development](development/) 中的工作区清单与构建配置放入 `packages/experimental/redfox-social/`。如果仓库带有 `runtime/` 或 `skills/`，也将这些目录放到同一位置。在 Harness 根目录安装依赖并运行 `pnpm run build:artifacts`。独立仓使用精确版本的发布清单，工作区配置由 Harness 仓库解析。

插件采用 [MIT 许可证](LICENSE)。从 Easel 引入的技能资源保留 [Apache-2.0 许可证](skills/LICENSE.easel)。其中公众号排版技能 gzh-design 使用其独立的 [AGPL 许可证](skills/builtin/gzh-design/LICENSE)。

## 署名

黄啊码负责此 Harness 插件的打包与维护，微信号为 `ama-huangama`。
