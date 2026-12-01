# 剪映联动技术可行性检查

2026-12-01；仅源码与文档研究，未安装运行 pyJianYingDraft、未验证任何实际剪映版本导入或自动导出。结论：现有静态网页适合输出审核后的本地制作交接包，完整剪映草稿应由独立本地适配工具生成；不能在 GitHub Pages 中直接执行 Python 或控制桌面剪映。

## 研究依据

固定仓库版本：`1e228479dda361e312e85f6037002346cf6dca9a`。

- [README 与兼容表](https://github.com/GuanYixuan/pyJianYingDraft/blob/1e228479dda361e312e85f6037002346cf6dca9a/README.md)
- [Apache-2.0 LICENSE](https://github.com/GuanYixuan/pyJianYingDraft/blob/1e228479dda361e312e85f6037002346cf6dca9a/LICENSE)
- [安装定义 setup.py](https://github.com/GuanYixuan/pyJianYingDraft/blob/1e228479dda361e312e85f6037002346cf6dca9a/setup.py)
- [本地媒体探测](https://github.com/GuanYixuan/pyJianYingDraft/blob/1e228479dda361e312e85f6037002346cf6dca9a/pyJianYingDraft/local_materials.py)
- [视频片段](https://github.com/GuanYixuan/pyJianYingDraft/blob/1e228479dda361e312e85f6037002346cf6dca9a/pyJianYingDraft/video_segment.py)、[轨道](https://github.com/GuanYixuan/pyJianYingDraft/blob/1e228479dda361e312e85f6037002346cf6dca9a/pyJianYingDraft/track.py)、[保存](https://github.com/GuanYixuan/pyJianYingDraft/blob/1e228479dda361e312e85f6037002346cf6dca9a/pyJianYingDraft/script_file.py)

## 许可证与 Python 依赖检查

Apache-2.0 允许按许可条件使用和修改；若未来分发适配工具及上游代码，应保留许可、适用署名与修改说明，并检查实际纳入文件的 NOTICE。此次只引用 API 设计作研究，不分发其实现。

setup.py 指定 Python >=3.8；README 推荐开发测试用的 3.8/3.11。依赖为 pymediainfo、imageio；uiautomation >=2 通过安装条件只在 Windows 引入。源码 requirements.txt 则无平台条件地列出了 uiautomation，因此未来跨平台工具应优先使用打包安装定义，不应直接假定 requirements.txt 可在 Mac 完整安装。

视频/音频元数据读取需要 MediaInfo 实际可用；源码主动检查 can_parse，无法读取时抛错。不能仅因 pip 安装成功就宣称媒体解析可用。

## Windows、macOS 与剪映版本检查

上游将 Windows 列为草稿生成、模板和桌面自动导出的主要平台。Linux/macOS 可做草稿生成与模板处理，但上游说明成品导出仍需 Windows 版剪映；控制器只在 win32 条件下导入。不能将“Python 可在 Mac 执行”等同于“Mac 剪映联动已支持”。

兼容表列出了 5.9 与 10.8 的差异：基础本地媒体、字幕、轨道可用；新版本的非明文模板加载需额外合法读取器，部分轨道顺序有限制。桌面自动导出依赖旧版可见控件，7+ 通常不满足前提；10.8 的自动打开/导出在表中为不支持。以上是上游声明，非本项目实测。

## 媒体轨道、字幕轨道与时间线检查

TrackType 区分 video/audio/text 等类型；VideoSegment 接受素材、目标时间区间及可选源片区间；TextSegment 对应文字轨。时间工具与素材时长使用微秒，网页交接 JSON 使用秒并在草稿骨架中转为微秒。

VideoMaterial 将输入转换为绝对路径并检查真实文件存在，再读取媒体元数据。浏览器 File.name 不是本地完整路径，blob URL 也不能传给桌面工具。网页因此使用稳定 Asset ID、SHA-256、相对包路径与 Shot ID；本地工具必须在用户选择的解压目录中解析、验证路径和真实文件，再转为本机绝对路径。

ScriptFile.dumps 汇总材料与轨道并计算渲染索引，dump/save 写出草稿 JSON；这比当前网页的精简骨架包含更多剪映内部字段。仅把网页 JSON 文件改名为 draft_content.json 并不构成完整兼容。

## 当前网页已经提供的交接能力

- SRT：使用当前镜头顺序、字幕、时长；小数时长保留毫秒。
- CSV：Shot ID、镜号、时间线起点、时长、源片起点、Asset ID、文件、授权、状态及字幕；公式前缀文本做转义。
- JSON 草稿骨架：稳定 ID、素材去重、视频与文字轨、源/目标区间及 qicai_handoff 元数据。仍明确标注未经剪映导入验证。
- 后期制作 ZIP：真实的已授权主素材、timeline.json、subtitles.srt、shots.csv、ffmpeg.sh、README。候选素材只登记元数据，未作为最终媒体全部打包。
- FFmpeg：已绑定时使用 ZIP 的安全相对路径和源片起点；静态图片循环到镜头时长；统一比例与帧率，生成无声字幕预览。未执行 FFmpeg；采访音轨、配乐、字体与成片审校仍需后期精修。无绑定时保留并显著标示旧演示命令骨架。

## 独立本地工具建议（未实现）

1. 用户明确选择 ZIP 解压目录与新草稿输出位置，避免覆盖既有草稿。
2. 校验 schema、Shot/Asset ID 唯一性、SHA-256、许可记录与镜头区间；路径规范化后必须仍位于该目录内，拒绝路径穿越。
3. 用 VideoMaterial 与对应素材类型加载，显式创建 video/text 轨，并使用 source/target 微秒区间放置片段；生成带版本标识的新草稿目录。
4. 展示用户检查清单；由用户在其实际剪映版本中打开、核对中文字体、音轨、图片、源片起点与字幕。
5. 记录操作系统、剪映完整版本与样本回归结果。通过前继续使用“实验性适配”，不宣称自动成片或完整联动。

此次未新增本地 Python 服务、后台进程、云端上传或付费依赖。该方案不会改变 GitHub Pages 主架构。
