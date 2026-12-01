# 第三方与设计资源

## 实际运行依赖

- Tailwind CSS 3.4.17，MIT，Tailwind Labs。沿用原架构的 utility 类，改为 CLI 预编译 CSS；部署不加载编译器、不依赖 CDN。许可位于 assets/vendor/LICENSE-tailwindcss.txt。
- Lucide 0.460.0 UMD，ISC（部分来自 Feather，MIT），Lucide Contributors / Cole Bemis。沿用原版本，改为本地托管。许可位于 assets/vendor/LICENSE-lucide.txt 与 LICENSE-feather.txt。来源：https://github.com/lucide-icons/lucide/tree/0.460.0
- 无新运行框架、后端、收费服务；系统字体不打包。npm 构建依赖的锁定版本见 package-lock.json。

## Phase 1–4 研究记录（历史）

- UI Moments，观默 Guanmo，MIT：https://github.com/guanmo-ai/ui-moments 。阅读 README、LICENSE、CREDITS、gallery/originals/actions.html、组件目录；确认 Copy Button、Download Ring、Step Track、Leaf Tabs、Chip Input、Hold to Confirm 等原创交互与 Fluent UI 的 Menu/Drawer/Accordion 等示例存在。Fluent UI 与 Astryx 集成需要 React 依赖，不适合本次静态 HTML 项目直接搬入。选用轻量原生实现导航、树菜单、搜索、Toast，沿用现有复制反馈；不加入虚假导出进度、无异步任务 Skeleton 或危险操作长按动画。没有复制其代码、字体、媒体、第三方组件，所以没有引入整个仓库或其依赖。
- Design Style，观默 Guanmo：https://github.com/guanmo-ai/design-style 。阅读 README 授权说明、Swiss Style 与 Bento Grid 指南及实现目录。根目录未见标准 LICENSE 文件；README 允许学习改造代码、转发视频图片需署名，字体另有许可。仅研究网格与排版原则，未复制源码、图像、视频或字体，未将其视为全仓 MIT。

本次应用壳、Dashboard 和淡紫曲线 SVG 为独立实现。以上链接不表示作者为本项目背书。浏览器实测日期：2026-12-01。


## Phase 5–9 选择性复用

实际复用了 UI Moments 的 Copy Button 完成状态模式：`gallery/originals/actions.html` 中 `data-done`、重复点击清理定时器、1600ms 恢复；在 `assets/copy-feedback.js` 和 `media-workflow.css` 中适配为真实剪贴板写入成功后反馈，失败不显示成功。保留 MIT 全文于 `assets/vendor/LICENSE-ui-moments.txt`。观默 Guanmo，Copyright (c) 2026 guanmo-ai。来源固定版本 [a82d469](https://github.com/guanmo-ai/ui-moments/blob/a82d4693aa965034e676f0abf3bd4fcbdac8243c/gallery/originals/actions.html)。

Menu / Accordion / Drawer / Data Grid 的库集成示例依赖 React/Fluent UI/Astryx；本项目保持原生 HTML/JS，采用原生 dialog 和现有表格，没有引入这些依赖。Step Track、Leaf Tabs 的弹性／拖动动效对本次素材工作流没有额外必要，保留已有克制流程导航。Toast 仍是原工作台实际操作反馈；没有仿造 Download Ring 假进度。

Design Style 检查版本：61d6892c22f3eed639131fad73399f93760ec148。仍只作为 Swiss/Bento 原则参考，未拷贝源代码或字体。

pyJianYingDraft 检查版本：1e228479dda361e312e85f6037002346cf6dca9a，Apache-2.0。仅研究，未将 Python 项目、代码或依赖打包进网页；原始仓库与关键文件见 `docs/JIANYING-FEASIBILITY.md`。没有新增运行时第三方依赖。
