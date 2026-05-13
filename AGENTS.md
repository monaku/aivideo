# 项目：抖音爆款视频拆解 → 图生视频批量生成

本文件是项目级 AI 协作约定。任何 AI 助手（Codex、Claude Code 等）在本目录工作时必须遵守。本文件内容与 `CLAUDE.md` 保持同步，任一文件变更须同步另一份。

## 1. 项目目标

把已验证爆款的短视频拆成可复用 Spec，并基于 Spec 设计「批量生成短视频脚本 + 分镜 + 图像/视频 Prompt」的流程。MVP 阶段以任务 JSON 为主；本地 HTML/MP4 只作分镜预览，不可当作真人口播或真实录屏成片发布。

参考样本视频：[douyin-ai-ecommerce-video-spec.md](./douyin-ai-ecommerce-video-spec.md)

## 2. 当前产物

- `douyin-ai-ecommerce-video-spec.md`：爆款拆解 Spec（来源视频的结构与公式）
- `ai-ecommerce-video-generation-pipeline.md`：批量生成流程与 CLI 设计
- `project-overview-and-analysis-process.md`：项目说明与分析过程
- `schemas/job.schema.json`：任务 JSON 结构约束
- `tools/`：本地生成、校验、评分、预览渲染脚本
- `web/`：本地分镜预览界面（首页顶部带环境自检 banner）
- `server.mjs`：本地 HTTP 服务（端口 8787），提供 `/api/generate`、`/api/runs`、`/api/env`
- `DEPLOYMENT.md`：环境依赖与部署文档，所有"装不上/跑不起来"问题先查它
- `AGENTS.md`：本文件，AI 协作约定

## 3. 内容创作硬约束

任何生成内容必须满足，否则视为不合格：

- 前 3 秒必须命中目标人群或强痛点关键词
- 真人口播 + 真实录屏镜头**禁止**用图生视频伪造，只允许人工拍摄/录制；图生视频仅用于 B-roll（产品特写、风格图、转场）
- 字幕单行 ≤ 16 个中文字符
- 不抄袭原作者文案、不复用原素材，不冒充工具官方
- 对 AI 工具效果避免绝对化承诺（"完全替代""100%"等措辞禁用）
- 涉及平台名（亚马逊/虾皮/TK 等）只用于描述适配范围，不暗示官方合作

## 4. 镜头类型枚举

生成 `shots[].type` 时必须从以下集合中取值：

| type | 是否允许 AI 生成 | 用途 |
|---|---|---|
| `talking_head` | 否，必须真人拍摄 | 开场钩子、信任建立 |
| `screen_record` | 否，必须真录屏 | 工具操作证明 |
| `product_broll` | 是 | 产品特写、风格氛围 |
| `result_card` | 是 | 生成结果展示 |
| `transition` | 是 | 转场、节奏点 |
| `cta_card` | 是 | 结尾引导 |

## 5. 工程约定（落地 CLI 时遵守）

- 语言/框架：Node.js + TypeScript（与 pipeline.md 一致）
- 包管理：pnpm 优先
- 输出目录：`output/runs/<run-id>/`，每次运行独立目录，便于断点续跑
- 任务 JSON 必须配 JSON Schema 校验，shots 时间连续性强约束（`shots[i].end == shots[i+1].start`）
- 每个 shot 必须有 `negative_prompt` 字段，默认包含：`"low quality, watermark, distorted text, extra fingers, fake UI"`
- 评分先做规则评分（钩子命中、字幕字数、镜头数、CTA 存在）；LLM 评分留作后续
- CLI 必须支持：`--dry-run`、`--limit N`、`--resume <run-id>`

### 5.1 环境依赖（必读）

`server.mjs` 启动时会探测下列依赖并通过 `GET /api/env` 暴露结果，前端首页顶部 banner 实时提醒用户。任何"生成失败"问题第一步先看 `/api/env`，再翻 `DEPLOYMENT.md`：

| 依赖 | 必需？ | 缺失后果 | 安装 |
|---|---|---|---|
| `ffmpeg` / `ffprobe` | 必需 | 完全不能渲染 mp4 | `brew install ffmpeg` |
| `playwright` npm 包 | 必需 | server 启动即崩 | `npm install` |
| playwright chromium 二进制 | 必需 | `chromium.launch()` 失败 | `npx playwright install chromium` |
| `python3 -m edge_tts` | 可选 | 只能选「静音」预览 | `pip3 install --user edge-tts` |

改动 server.mjs 的 `refreshEnvReport()` 或新增依赖时，**必须同步更新 DEPLOYMENT.md 第 5.5 节** 和前端 banner 的修复命令文案，三者不允许漂移。

## 6. AI 协作行为规则（继承全局，本项目补充）

- 单次改动 > 50 行或多文件：先给方案，等确认再动手
- 改 Spec 或 Pipeline 前先解释这条改动对「最终成片质量」的影响，不允许只说"更规范"
- 生成内容时如果命中第 3 节硬约束的禁区，必须自动拒绝并说明
- 验证方式：每次改 Markdown 后给出一段「如何用 10 分钟验证这条改动有效」的步骤

## 7. 待办（按优先级）

1. Spec 补量化指纹（钩子词库、字幕字数分布、镜头平均时长）
2. Pipeline 加 JSON Schema 与规则评分函数
3. CSV 批处理入口：读取 `examples/topics.csv` 后生成多组选题
4. TypeScript/pnpm 迁移（后置，先保持现有 Node ESM 脚本稳定）
5. 接入图生视频 API（后置，先把 MVP 流程跑通）

## 8. 不要做的事

- 不要把真人口播替换成图生视频
- 不要在没有评分/筛选的情况下批量生成
- 不要在 MVP 阶段就接付费 API
- 不要为"未来扩展"提前抽象，三条相似代码胜过早期抽象
