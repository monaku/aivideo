# AI 电商短视频生成工厂：最终项目说明

## 1. 项目一句话定义

本项目把一条已验证爆款的抖音电商工具视频拆成可复用 Spec，再把 Spec 落成一个本地生成工具：输入目标人群、痛点、平台、商品和 CTA，批量生成短视频任务 JSON、分镜预览、脚本、Prompt、TTS 配音和预览 MP4。

重要边界：当前工具生成的 MP4 只作为 `preview_only` 分镜预览，不是最终发布成片。真人口播和真实录屏必须人工拍摄/录制，不能用图生视频伪造。

## 2. 项目目标

MVP 的核心不是“自动出一条可直接发布的视频”，而是建立一条可控的批量生产链路：

1. 从爆款视频中提取结构、节奏、镜头、钩子和评分规则。
2. 把选题参数转成标准 `job.json`。
3. 用 JSON Schema 和规则评分先拦截明显不合格内容。
4. 用 storyboard / MP4 预览帮助人工判断脚本和分镜是否可拍。
5. 后续再接入真实拍摄素材、真实录屏、图生视频 API 或剪辑工具。

这个方向可以避免一上来就接付费 API，也能避免批量生成低质、违规或不可拍的视频。

## 3. 样本视频与爆款结论

样本视频：

- 平台：抖音
- 链接：https://www.douyin.com/video/7616664990335388618
- 作者：捏捏番茄
- 标题：电商人必备！AI一键搞定亚马逊、虾皮TK的商品图、详情图！
- 发布时间：2026-03-13 17:10
- 时长：01:14
- 数据：点赞 5.2 万，评论 1259，收藏 1.2 万，分享 3675

核心判断：这条视频的爆点不是“AI 工具”本身，而是“垂直人群的高频任务 + 低门槛解决方案 + 真实录屏证明”。

可复用公式：

```text
给【垂直行业人群】指出一个【高频高成本任务】，
展示一个【无需复杂操作的 AI 工具】，
用【录屏步骤 + 结果对比】证明它能直接降本增效，
最后用【平台/场景适配】扩大适用范围并引导收藏。
```

迁移到批量生成时，最关键的是前 3 秒命中人群或痛点，10-15 秒内出现操作证明，35 秒前出现结果展示，结尾给明确 CTA。

## 4. 内容硬约束

生成内容必须遵守这些规则：

- 前 3 秒必须命中目标人群或强痛点关键词。
- 真人口播和真实录屏镜头禁止用图生视频伪造。
- `talking_head` 必须真人拍摄，`screen_record` 必须真实录屏。
- 图生视频只用于 `product_broll`、`result_card`、`transition`、`cta_card`。
- 字幕单行不超过 16 个中文字符。
- 不抄袭原作者文案，不复用原素材，不冒充工具官方。
- 不使用“完全替代”“100%”“保证”“永久免费”“官方合作”等绝对化或误导措辞。
- 平台名只能表示适配范围，不暗示官方合作。

## 5. Claude Code 已完成的开发过程

Claude Code 的完整操作记录来自：

```text
~/.claude/projects/-Users-yalv-Documents-code-project-video/87267ed1-0155-47fd-8478-9b4608f0d6ba.jsonl
```

这次开发不是只写文档，而是从 Spec 走到了可运行原型：

1. 审核已有 Markdown：读取 `douyin-ai-ecommerce-video-spec.md`、`ai-ecommerce-video-generation-pipeline.md`、`project-overview-and-analysis-process.md`，判断缺少工程约束、评分和初始化规则。
2. 生成项目协作约定：新增 `CLAUDE.md`，把内容硬约束、镜头类型枚举、工程约定、验证方式写成项目级规则。
3. 量化爆款 Spec：给样本视频补充钩子词库、字幕区间、镜头数、平均镜头时长、CTA 规则和评分权重。
4. 落 JSON Schema：新增 `schemas/job.schema.json`，约束任务结构、镜头类型、AI 生成权限、CTA 白名单和 `negative_prompt`。
5. 落规则评分：新增 `tools/score.mjs`，对前 3 秒钩子、字幕、镜头数、镜头时长、必备镜头、真实性和 CTA 扣分；时间连续性作为 hard fail。
6. 生成样例：新增 `tools/generate-sample.mjs`，产出 `output/sample-amazon/job.json` 和 `storyboard.html`，并验证破坏样例能被拦截。
7. 生成预览 MP4：安装 Playwright 和 FFmpeg，新增 `tools/render-mp4.mjs`，把 storyboard 录制为 1080x1920 竖屏 MP4。
8. 补声音与质量：针对“没有声音、分辨率低、内容低质”的反馈，新增 `tools/tts.mjs`，提升渲染规格，并写 `tools/refine-prompt.md` 让 LLM 做脚本审核润色。
9. 抽模块化核心：新增 `tools/lib/render.mjs`、`tools/lib/variations.mjs`、`tools/lib/validate-job.mjs`，把模板生成、渲染、校验从单样例中拆出来。
10. 支持批量任务：新增 `tools/generate-jobs.mjs`，支持一次生成多条变体，输出到 `output/runs/<run-id>/`，并支持 `--dry-run`、`--limit`、`--resume`。
11. 增加 Web 前端：新增 `server.mjs` 与 `web/`，可以通过浏览器输入生成需求、设置数量，后台串行生成 TTS、MP4、评分，再在页面查看结果。
12. 修复播放下载：修复中文 `job_id` 的 MP4 播放和下载问题，服务端对 URL pathname 做 decode，并支持 Range 与 `Content-Disposition`。
13. 补部署文档：新增 `DEPLOYMENT.md`，覆盖本地开发、Linux 服务器、macOS launchd、Nginx 反代、升级回滚和故障排查。

## 6. 当前工具能力

当前已经可以做到：

- 输入目标人群、痛点、平台、商品品类、CTA。
- 生成 1-5 条短视频变体。
- 每条变体包含 7 个镜头：钩子、痛点、录屏证明、平台选择、结果展示、详情页展示、CTA。
- 每个 shot 都包含字幕、口播、图片 Prompt、视频 Prompt、`negative_prompt`、素材来源要求。
- 生成本地 storyboard HTML。
- 生成 TTS 预览配音。
- 录制 1080x1920 MP4 预览。
- 对 `job.json` 做结构校验和规则评分。
- 在 Web 页面轮询生成进度并播放/下载预览 MP4。

当前仍然没有做的事：

- 没有直接接真实图生视频 API。
- 没有自动替代真人口播和真实录屏。
- 没有自动发布到抖音或其他平台。
- 没有把 `examples/topics.csv` 做成真正 CSV 批处理入口。
- 没有把工程正式整理成 TypeScript CLI 包。

## 7. 使用方式

本地启动 Web 工具：

```bash
npm start
```

浏览器打开：

```text
http://localhost:8787/
```

生成单条样例：

```bash
npm run sample
```

生成一批任务：

```bash
npm run generate -- --run=demo --count=3 --audience="亚马逊卖家" --pain="商品图制作太贵" --platform=Amazon --product="便携榨汁杯" --cta="评论"
```

只看 JSON，不写入输出目录：

```bash
npm run generate -- --dry-run --limit=1 --audience="亚马逊卖家" --pain="商品图制作太贵" --platform=Amazon --product="便携榨汁杯" --cta="评论"
```

校验任务：

```bash
npm run validate -- output/runs/<run-id>/jobs/<job-id>/job.json
```

评分任务：

```bash
npm run score -- output/runs/<run-id>/jobs/<job-id>/job.json
```

生成配音并渲染 MP4：

```bash
node tools/tts.mjs output/runs/<run-id>/jobs/<job-id>
node tools/render-mp4.mjs output/runs/<run-id>/jobs/<job-id>
```

跑烟雾测试：

```bash
npm test
```

## 8. Codex / Claude Code 后续分工

Codex 更适合做工程收口：

- 把当前 Node.js 原型整理成正式 `ecom-video-factory` CLI。
- 迁移到 TypeScript。
- 改用 pnpm。
- 加 `examples/topics.csv` 批处理。
- 统一 JSON Schema、手写 validator、score 的规则来源。
- 补测试、README、CI 和错误处理。

Claude Code 更适合做内容侧迭代：

- 使用 `tools/refine-prompt.md` 审核低分或低质 `job.json`。
- 强化钩子、口播自然度、字幕密度和 Prompt 具体性。
- 在不改时间轴、不改镜头类型的前提下提升内容质量。
- 根据实际投放反馈补充钩子词库、痛点词库和模板变体。

共同闭环：

```text
topics.csv / 表单输入
  -> job.json
  -> schema validate
  -> rule score
  -> LLM refine
  -> score again
  -> storyboard / mp4 preview
  -> human review
  -> 真人拍摄 / 真实录屏 / AI B-roll
```

低于 75 分的任务不进入真实拍摄或录屏；低于 60 分直接重生成。

## 9. 当前文件简介

以下简介只覆盖项目源码和文档，不包含 `node_modules/` 与 `output/` 生成物。

### 根目录文档与配置

| 文件 | 简介 |
|---|---|
| `AGENTS.md` | Codex 等 AI 助手在本项目工作时的协作约定，定义项目目标、硬约束、镜头枚举、工程约定和待办。 |
| `CLAUDE.md` | Claude Code 使用的项目级协作约定，内容与 `AGENTS.md` 基本一致，用于约束 Claude Code 的开发行为。 |
| `project-overview-and-analysis-process.md` | 当前最终项目说明文档，汇总项目目标、Claude Code 开发过程、当前工具能力、文件说明和下一步路线。 |
| `douyin-ai-ecommerce-video-spec.md` | 样本抖音爆款视频的拆解 Spec，包含结构拆解、可复用公式、视觉风格、选题方向和量化评分指纹。 |
| `ai-ecommerce-video-generation-pipeline.md` | 批量生成流程设计文档，描述输入字段、生成步骤、JSON Schema 示例、CLI 设想和 Claude Code 落地复盘。 |
| `DEPLOYMENT.md` | 部署说明，覆盖本地开发、Linux 服务器、macOS launchd、Nginx 反代、升级回滚和常见故障。 |
| `package.json` | Node 项目配置，定义 `start`、`generate`、`sample`、`validate`、`score`、`test` 等脚本。 |
| `package-lock.json` | npm 依赖锁文件，记录 Playwright 等依赖版本。 |
| `.gitignore` | 忽略 `node_modules/`、`output/`、`.DS_Store`、`*.log` 等本地依赖与生成物。 |
| `.claude/settings.local.json` | Claude Code 本地权限配置，记录本项目中允许执行的命令模式。 |

### 示例输入

| 文件 | 简介 |
|---|---|
| `examples/README.md` | `examples/topics.csv` 的字段说明和 10 分钟验证方式。 |
| `examples/topics.csv` | 人工选题池示例，包含 audience、pain_point、platform、product_type、cta_action、notes。当前尚未直接接入批处理脚本。 |

### Schema

| 文件 | 简介 |
|---|---|
| `schemas/job.schema.json` | 单条短视频任务的 JSON Schema，定义 `job_id`、`title`、`audience`、`shots`、`cta`、`score` 等字段和类型约束。 |

### 本地服务与前端

| 文件 | 简介 |
|---|---|
| `server.mjs` | 本地 HTTP 服务，提供 Web 静态文件、生成 API、run 状态查询、历史 run 列表和 MP4 静态托管。 |
| `web/index.html` | Web 工具页面结构，包含生成参数表单、任务进度区域和历史 run 区域。 |
| `web/app.js` | 前端交互逻辑，负责提交生成请求、轮询进度、渲染任务卡片、展示视频和历史任务。 |
| `web/styles.css` | Web 工具样式，定义页面布局、表单、按钮、任务卡片、进度条、视频区域和响应式表现。 |

### CLI 与工具脚本

| 文件 | 简介 |
|---|---|
| `tools/generate-jobs.mjs` | 批量生成任务入口，把参数转成多条 `job.json` 与 `storyboard.html`，输出到 `output/runs/<run-id>/`。支持 `--dry-run`、`--limit`、`--resume`。 |
| `tools/generate-sample.mjs` | 单样例生成脚本，默认生成 `output/sample-amazon/job.json` 与 `storyboard.html`，用于快速验证模板。 |
| `tools/validate-job.mjs` | CLI 校验入口，读取一个或多个 `job.json`，调用 validator 输出通过或失败原因。 |
| `tools/score.mjs` | 规则评分脚本，按 Spec 附录 A 的权重对任务打分，并把 `score` 写回 `job.json`。 |
| `tools/tts.mjs` | TTS 配音脚本，使用 `edge-tts` 按 shot 时间轴生成并混合 `voice.mp3`。 |
| `tools/render-mp4.mjs` | MP4 渲染脚本，使用 Playwright 录制 storyboard，再用 FFmpeg 转成 1080x1920 MP4，并自动合入 `voice.mp3`。 |
| `tools/test.mjs` | 烟雾测试脚本，验证生成、校验、评分、HTML 渲染和 dry-run 基本链路。 |
| `tools/refine-prompt.md` | LLM 审核润色工作流，用于让 Claude / GPT 在不破坏时间轴和结构的情况下改写脚本、字幕与 Prompt。 |

### 工具库

| 文件 | 简介 |
|---|---|
| `tools/lib/variations.mjs` | 生成核心，包含模板词库、配色、CTA 变体、商品卡片变体和 `buildJob()`。 |
| `tools/lib/render.mjs` | Storyboard HTML 渲染核心，把 `job.json` 转成可播放、可录制的竖屏分镜预览页面。 |
| `tools/lib/validate-job.mjs` | 手写跨字段 validator，校验镜头类型、时间连续性、字幕长度、AI 生成权限、CTA、`negative_prompt` 等。 |

### 生成物目录

| 目录 | 简介 |
|---|---|
| `output/sample-amazon/` | 单样例输出目录，由 `tools/generate-sample.mjs`、`tools/tts.mjs`、`tools/render-mp4.mjs` 生成。 |
| `output/runs/<run-id>/` | 批量生成输出目录，每次 run 独立保存 `meta.json`、各 job 的 `job.json`、`storyboard.html`、`voice.mp3`、`storyboard.mp4`、`status.json`、`log.txt`。 |
| `node_modules/` | npm 依赖目录，不属于项目源码。 |

## 10. 当前最佳下一步

优先级建议：

1. 把 `examples/topics.csv` 接入 `tools/generate-jobs.mjs`，支持真正从 CSV 批量生成。
2. 把项目改名并整理为正式 `ecom-video-factory` CLI 包。
3. 把核心脚本迁移到 TypeScript。
4. 统一 Schema、validator、score 的规则来源，避免三处规则漂移。
5. 增加更多选题类型：成本型、效率型、对比型、教程型、避坑型。
6. 给 Web 前端加人工审核字段：钩子强度、可信度、可拍性、转化自然度。
7. 接真实素材管理：真人口播文件、真实录屏文件、AI B-roll 文件分别上传和绑定 shot。
8. 最后再考虑接图生视频 API 或剪辑自动化。

## 11. 10 分钟验证这份文档是否有效

1. 用 2 分钟读第 1-4 节，确认任何新协作者都能理解项目目标和内容禁区。
2. 用 2 分钟读第 5-8 节，确认 Claude Code 已做的工作、当前工具能力、Codex/Claude 后续分工是清楚的。
3. 用 3 分钟对照第 9 节文件简介，随机打开 5 个文件，确认简介和文件职责一致。
4. 用 2 分钟按第 7 节跑 `npm test` 或 `npm run generate -- --dry-run --limit=1 ...`，确认命令仍然可用。
5. 用 1 分钟看第 10 节，确认下一步任务能直接拆成开发事项。
