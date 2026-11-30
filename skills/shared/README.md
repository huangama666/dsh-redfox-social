# skills/shared

DSH 自媒体插件的技能共用工具、脚本与参考资料。安装的技能会提供资源目录。执行脚本时使用该目录下的实际路径，把输入和产物保存在当前 DSH 工作区。

## 知识文件

- `pillar-and-cadence.md` — 内容支柱与发布节奏（策划三角共享知识）
- `scoring-dimensions.md` — 统一评分维度（七维 + 标尺）

## 脚本（scripts/）

- `social_stats.py` — 公共统计计算（互动率/环比/移动平均/加权/聚合），归因层复用，把 LLM 心算固化为确定性代码
- `wordcount.py` — 字数统计与目标字数校验（count/check/selftest，含 social_count 社媒计数口径）。文本类 SKILL（text-condenser/hook-generator/post-formatter/video-script/social-content）统一用它校验字数行数
- `render_card.py` — 在离线 Chromium 中把本地 HTML 渲染成图。卡片和海报可以引用同目录的图片及字体，也可以把素材内联
- `image_ops.py` — 通用图像处理确定性封装（纯 Pillow）：resize/crop/pad/convert/compress/watermark/round/collage/thumbnail/info 子命令。处理「已有图片」的加工类 SKILL（image-editing）统一用它，区别于 render_card 的「HTML 设计→渲染」
- `audio_ops.py` — 通用音频处理封装（ffmpeg）：trim/convert/normalize/extract/concat/fade/speed/denoise/info。audio-editing / audio-denoise 用它
- `video_ops.py` — 通用视频处理封装（ffmpeg）：cut/concat/speed/silence-cut/text/aspect(横竖转)/frame/gif/compress/bgm/watermark/info。video-editing 用它
- `asr.py` — 语音转字幕（faster-whisper）：transcribe → SRT/ASS/TXT/JSON，中文友好断句。auto-subtitle 用它
- 生图由 DSH 图片插件提供；本目录不携带需要另配图片、视频、音乐或语音 API 凭据的客户端

## 依赖

- `render_card.py` 需 `pip install playwright && playwright install chromium`
- `image_ops.py` 需 `pip install Pillow`（图像处理）
- `audio_ops.py` / `video_ops.py` 需系统 `ffmpeg` + `ffprobe`
- `asr.py` 需 `pip install faster-whisper` + ffmpeg；默认模型下载与缓存由 faster-whisper 管理，也可用 `--model-dir` 指定已下载的本地目录。网络不可用时使用本地模型，不预设所有机器需要代理。
- `data-report`（pandas+matplotlib）和 `infographic/gif_chart.py`（matplotlib+Pillow）在各自 SKILL 的 scripts/ 下
