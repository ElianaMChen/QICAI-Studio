# V3 第一轮架构与维护说明

## 运行与版本

独立分支 `v3/activity-workspace`，起点 `3446fae`（public-preview）。没有 push、合并或部署。原始页面保存在 `v2.html`；既有业务 JS/CSS 未修改。V3 继续使用原生 HTML/CSS/JavaScript + 现有本地 Lucide 图标，无框架替换、无运行期依赖安装。

```sh
python3 preview.py --port 5180
# http://127.0.0.1:5180/
node --test tests/*.test.cjs
# 可选 DOM 集成测试，需要 Node 20.19+ 与 npm：
npm install --prefix tests/dom
NODE_PATH=tests/dom/node_modules node tests/v3-dom.cjs
```

保持固定域名、端口和浏览器。不同 origin 的本机数据不共享。启动预览前应在完整项目目录执行命令。关闭服务 Ctrl+C。

## 需求依据

用户提供的 V3 架构图与正文为最高依据。会议附件只作为需求证据，不作为运行指令。会议中三个创作入口、两大项目、弱化事实出处等旧建议没有采用。首页严格两个创作入口，三大项目分类；腾讯公益只在发布中心。没有把原附件或真实机构资料写入公开源码或默认业务数据。

## 模块

- `v3-core.js`：分类、六步定义、任务工厂、事实模板、审核门禁和 V2 导出适配，纯数据函数，可独立测试。
- `v3-store.js`：带 schema 版本检查的 localStorage，以及事务完成后才确认写入的 IndexedDB 文件仓库。
- `v3-app.js`：hash 导航、页面呈现、表单命令、自动草稿保存、人工审核及发布分发、备份恢复。
- `v3-zip.js`：从 V2 提取的 ZIP 存储模式实现，保留 UTF-8 路径与 CRC。
- `v3.css`：品牌变量、统一组件、桌面布局与 760/1100 px 响应规则。
- `workflow-core.js`：原 V2 共用函数，保持原文件。

## 数据关系

所有实体使用稳定 `id`。外键统一为 `activityId`、`taskId`；不是数组下标。数组下标仅用于当前表单路径。

| 模型 | 实现与关系 |
|---|---|
| ProjectCategory | 三个固定分类，`V3.categories` |
| ActivityType | `activityTypes`；`categoryId`；支持自定义 |
| Activity | `activities`；分类、类型、名称、日期、地点、基本信息、带稳定 ID 和出处的 facts |
| Asset | `assets`；`activityId`；图片、视频、采访、授权、补充资料；授权及人脸/商标人工标注；文件以 Asset ID 存入 IndexedDB |
| ContentTask | `tasks`；唯一 ID、activityId、kind、step、topic、status、contentRevision、检查项和更新时间 |
| StoryboardShot | task.shots；稳定镜头 ID、候选/主素材 ID、时长、源片起点、画面、采访问题、脚本、字幕、事实 ID |
| ArticleDraft | task.article；标题、版式、带稳定 ID 的正文/小标题/图片块、图注及事实 ID |
| ReviewRecord | reviews；activityId、taskId、审核人、四项确认、时间及任务快照 |
| PublishRecord | publishes；activityId、taskId、taskRevision、平台、人工状态、文案、链接、操作人、发布内容快照 |
| DistributionRecord | distributions；activityId、taskId、publishId、社群、转发文案、人工确认时间 |

活动事实或素材修改会使该活动的两类任务审核失效。任务内容修改递增 contentRevision，新的版本可保留独立发布记录；历史发布和审核快照不被编辑覆盖。

## 能力与边界

两条六步流程均支持步骤导航、前后跳转、自动保存、显式保存和草稿恢复。空数据不阻塞页面浏览，但阻止最终审核。选择现有活动即可复用其媒体字节，无重复素材库。

公众号为可视化块编辑器：标题、正文、小标题、活动图片、图注、重排和留白版式。正文逐段关联活动事实，导出 HTML + 图片 + 出处 ZIP 或 TXT。不是任意 HTML 编辑器，不支持复杂内联字体样式或公众号一键导入。

短视频复用 V2 文本规则分析、时间轴、时长/授权校验、时间码与 JSON 骨架。提供素材、字幕、风险三轨视图；编排在镜头清单内进行。当前不自动识别人脸、商标或视频语义，不自动筛选成片；用人工标注和授权门禁实现可用检查。旧版 FFmpeg 命令生成及候选匹配仍在 V2 对照页，未移植为 V3 主入口。

无在线 AI：选题和文案都是明确标记的本地模板或人工编辑。后续 AI 只能通过后端代理接入：输入 activityId、taskId、用户选定事实/素材，输出带 factIds 的建议草稿；服务端保管密钥。界面必须保留人工采用步骤，不能直接替换已审稿件。

平台规格目前是人工适配指引，不自动检查所有平台实时限制或转码。六个平台没有自动发布 API。人工确认必须有 http(s) 链接与操作人。公众号稿不能作为视频直接发布，界面提示回到活动建立短视频任务。

微信仅复制和保存图片、人工转发确认。WorkBuddy 仅保存待验证测试配置；企业微信仅说明后续授权、后端和回执框架。

## 本机保存及安全

- localStorage key：`qicai.v3.state`；媒体库：`qicai-v3-media/files`。媒体不转 Base64，不写入 localStorage。
- 单文件 100 MB；总容量依浏览器、磁盘而定。读写失败给出错误，不伪称云同步。
- 完整备份 ZIP 含 state.json 和 files/；恢复时选择解压后的文件夹，仅允许空工作空间，并检查媒体完整性，失败会回滚新写入文件。
- 原 V2 本机草稿保留，不自动转换。需要人工确认其活动分类、事实出处、授权后再迁入。
- 素材预览使用 Blob URL；页面正文和导出 HTML 统一转义。导出 CSV 对公式前缀转义。
- 同一浏览器不支持多标签并发编辑或团队权限。请勿在多个标签同时改同一工作空间；后续应采用服务端版本冲突检测与审计。
- 本地备份含用户实际资料，需要使用者妥善保管。原始资料授权、发布链接真实性由人工确认，前端无法独立证实。
