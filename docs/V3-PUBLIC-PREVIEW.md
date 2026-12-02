# V3 GitHub 与 Pages 独立预览

## 发布布局

- 源码分支：`v3/activity-workspace`。
- V2：`https://elianamchen.github.io/QICAI-Studio/`，源为 `public-preview` 根目录，保留其文件与设置。
- V3：`https://elianamchen.github.io/QICAI-Studio/v3/`，只在 `public-preview` 新增 `v3/` 静态目录，不把 V3 index.html 写到根目录。
- 此仓库原来没有 main 分支，原默认分支不改变。

## 构建与复验

```sh
npm ci
npm run build:css
npm run build
npm test
npm install --prefix tests/dom
NODE_PATH=tests/dom/node_modules npm run test:dom
```

本次环境使用已固定的 Tailwind 3.4.17，经 pnpm 安装后执行同等 CSS 构建，再运行 `node scripts/build.cjs`。构建脚本允许清单复制 HTML、浏览器脚本、CSS、SVG 和许可证到 dist/，检查相对资源依赖；不包含 Git、测试、附件、用户媒体或本地数据。

## 路由与持久化

页面采用 `#page=...` 路由，刷新活动或创作 URL 仍请求 v3/index.html，无需服务端重写。静态依赖使用 assets/ 相对路径，支持 GitHub Pages 项目及 v3 子目录。HTTPS 支持 Blob URL、IndexedDB 与安全上下文剪贴板；浏览器拒绝复制时提供手动复制界面。

V3 使用 qicai.v3.state 和 qicai-v3-media，与 V2 qicai.ui.v2、qicai.draft.v2 分开。GitHub Pages 的同一域名仍属于一个浏览器 origin：这是浏览器本机数据，不是机构云端数据库。不同设备不共享，清理数据会丢失；媒体与结构化数据均可导出本机备份。测试或机构输入的活动资料不会上传仓库或发送至外部服务。

## 上传方法与版本追踪

原开发来源为 ffa2fc6，继续保存在本地历史。命令行没有可用的 GitHub 凭据，本次使用已连接的 GitHub Git Data 接口上传对象和分支；远端提交由 GitHub 生成元数据，源码用 Git tree SHA 与本地提交逐一核对，不依赖 commit SHA 相同。预览发布使用单独提交，只向原源树新增 v3/，以树对比保证 V2 原文件不变。

## 能力边界

在线 AI、视频链接解析、自动成片、剪映直接导入、平台自动发布和社群自动发送均未接入。界面保留明确说明与人工操作，预览部署不改变这些状态。

## 回滚与更新

更新 V3：重新构建，将审核后的 dist/ 替换到 public-preview 的 v3/，只更新此目录。回滚时恢复上次 v3 子树；不改 V2 根文件、Pages 分支/路径或默认分支。
