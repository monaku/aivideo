# 图生视频 / 批量生成流程：AI 电商工具类短视频

## 1. 流程目标

基于“电商人必备 AI 工具”这类爆款结构，批量生成短视频脚本、分镜、图片 Prompt、视频 Prompt、字幕和发布文案。MVP 阶段以任务 JSON 为主；本地 HTML/MP4 只作分镜预览，不可当作真人口播或真实录屏成片发布。

## 2. 输入参数

| 字段 | 示例 | 说明 |
|---|---|---|
| audience | 亚马逊卖家 | 目标人群 |
| pain_point | 商品图制作太贵 | 高频痛点 |
| platform | Amazon | 适配平台 |
| product_type | 便携榨汁杯 | 商品品类 |
| tool_type | AI 商品图生成工具 | 工具类别 |
| proof_style | 录屏演示 | 证明方式 |
| duration | 45 | 视频时长，建议 35-75 秒 |
| cta | 评论区拿工具清单 | 转化动作 |

## 3. 批量生成步骤

### Step 1：选题生成

输入一个行业或平台，生成 20 个短视频选题。

```text
主题 = AI 电商工具
平台 = Amazon / Shopee / TikTok Shop / Temu / 独立站
输出 = 痛点型、效率型、成本型、对比型、教程型选题
```

### Step 2：脚本生成

每条视频生成 5 段式脚本：

1. 开头 3 秒：点名人群 + 痛点
2. 3-10 秒：解释为什么这个痛点高频
3. 10-30 秒：展示 AI 工具操作
4. 30-55 秒：展示生成结果
5. 55-75 秒：总结价值 + 行动引导

### Step 3：分镜生成

每条脚本拆成 6-8 个镜头。工具类视频优先使用：

- 真人口播镜头
- 电脑桌面录屏镜头
- 商品图前后对比镜头
- 多平台风格展示镜头
- 手指点击屏幕/鼠标操作镜头
- 评论区问题/收藏提示镜头

### Step 4：图像 Prompt 生成

真人口播和工具录屏必须由人工拍摄/录制。缺少真实录屏时，只生成待录制任务和画面说明，不生成伪造录屏的图生视频 Prompt：

```text
record real 9:16 screen capture, upload product photo, select marketplace style, click generate, keep cursor visible, no fake UI
```

商品结果图 Prompt：

```text
vertical ecommerce product image mockup, a portable blender bottle on a clean studio background, Amazon listing style, multiple marketing cards, lifestyle scene, feature callouts, professional ecommerce design, high clarity
```

### Step 5：图生视频 Prompt 生成

```text
Create a 5-second vertical tutorial clip. Slow handheld camera movement toward a laptop screen. A person clicks an AI ecommerce image generation interface. The screen shows product images being generated into multiple marketplace listing styles. Realistic lighting, clear UI, fast-paced social media tutorial.
```

### Step 6：自动剪辑

输出素材后，用剪辑脚本合成：

- 9:16 画布
- 真人/录屏片段拼接
- 底部大字幕
- 关键字高亮：AI、一键、商品图、详情页、亚马逊、虾皮、TK
- 节奏点：每 3-5 秒切一次画面
- 结尾 2 秒放 CTA

## 4. 输出 JSON Schema

```json
{
  "title": "亚马逊卖家必备：AI 一键生成商品图",
  "audience": "亚马逊卖家",
  "duration": 45,
  "hook": "还在花几百块找人做商品图？这个 AI 可以直接生成一整套。",
  "shots": [
    {
      "start": "00:00",
      "end": "00:03",
      "type": "talking_head",
      "purpose": "hook",
      "subtitle": "亚马逊卖家，别再手动做商品图了",
      "image_prompt": "vertical talking head, Chinese ecommerce operator in office, laptop behind, realistic",
      "video_prompt": "subtle camera push-in, confident tutorial tone"
    },
    {
      "start": "00:13",
      "end": "00:30",
      "type": "screen_record",
      "purpose": "proof",
      "subtitle": "上传产品图，选择平台和风格",
      "image_prompt": "AI ecommerce image generator dashboard, product upload area, Amazon style selected",
      "video_prompt": "REAL_SCREEN_RECORD_REQUIRED: cursor clicks upload, product cards appear, clean SaaS UI"
    }
  ],
  "cta": "想要工具清单，评论区留言：商品图"
}
```

## 5. Codex / Claude Code 落地方案

### MVP 工具名称

```text
ecom-video-factory
```

### 命令行设计

```bash
ecom-video-factory generate ./topics.csv --spec ./douyin-ai-ecommerce-video-spec.md
ecom-video-factory export ./output/jobs.json --format prompts
ecom-video-factory render ./output/jobs.json --mode storyboard
```

### 目录结构

```text
ecom-video-factory/
  README.md
  package.json
  src/
    index.ts
    spec-parser.ts
    topic-loader.ts
    script-generator.ts
    shot-generator.ts
    prompt-generator.ts
    batch-exporter.ts
  examples/
    topics.csv
    viral-spec.md
  output/
    jobs.json
    prompts.md
    subtitles/
```

### Codex / Claude Code 实现提示词

```text
请创建一个 Node.js/TypeScript CLI 工具 ecom-video-factory。

功能要求：
1. 读取 viral-spec.md，提取爆款结构、时间段、视觉风格、可复用公式。
2. 读取 topics.csv，每行包含 audience,pain_point,platform,product_type,cta。
3. 为每行生成一个短视频任务 JSON，包含 title、hook、shots、subtitles、image_prompts、video_prompts、cta。
4. 输出 output/jobs.json 和 output/prompts.md。
5. 先不接真实视频 API，只实现批量脚本和 Prompt 导出。
6. 提供 README、示例 CSV、示例 Spec 和运行命令。
```

### Claude Code 已执行操作复盘

操作记录来源：

```text
~/.claude/projects/-Users-yalv-Documents-code-project-video/87267ed1-0155-47fd-8478-9b4608f0d6ba.jsonl
```

这次 Claude Code 的实际推进路径可以作为后续落地参考：

1. 先读取 `douyin-ai-ecommerce-video-spec.md`、`ai-ecommerce-video-generation-pipeline.md`、`project-overview-and-analysis-process.md`，审核已有拆解是否缺工程约束。
2. 生成 `CLAUDE.md`，把内容创作硬约束、镜头类型枚举、工程约定写成项目级协作规则。
3. 给 Spec 增加量化指纹：钩子词库、字幕限制、镜头数量、镜头平均时长、CTA 和评分权重。
4. 增加 `schemas/job.schema.json`，约束 `job.json` 的字段、镜头类型、`ai_generated`、`negative_prompt` 和 CTA 白名单。
5. 增加 `tools/score.mjs`，先做规则评分；时间连续性作为 hard fail，钩子、字幕、镜头、真实性和 CTA 做扣分项。
6. 增加 `tools/generate-sample.mjs`，先生成单条样例 `job.json` 和 `storyboard.html`，并用破坏样例验证校验规则能拦截错误。
7. 安装并接入 Playwright 与 FFmpeg，增加 `tools/render-mp4.mjs`，把 storyboard 录制成 1080x1920 竖屏 MP4。
8. 针对“视频没有声音、分辨率低、内容低质”的反馈，增加 `tools/tts.mjs`、提升渲染规格，并增加 `tools/refine-prompt.md` 让 LLM 做脚本审核润色。
9. 抽出 `tools/lib/render.mjs` 与 `tools/lib/variations.mjs`，增加 `tools/generate-jobs.mjs`，支持一次生成多条变体和 `output/runs/<run-id>/` 独立目录。
10. 增加 `server.mjs` 与 `web/` 前端，支持输入目标人群、痛点、平台、产品、CTA、生成数量后，后台串行生成 MP4 并在浏览器查看结果。
11. 修复中文 job_id 的 MP4 播放/下载问题：服务端对 URL pathname 做 decode，并补 `Content-Disposition` 与 Range 支持。
12. 最后补 `DEPLOYMENT.md`，记录本地开发、Linux 服务器、macOS launchd、Nginx 反代和故障排查。

### Codex / Claude Code 后续分工

- Codex：把当前原型收口为正式 CLI 工程，优先做 TypeScript 化、`pnpm`、`examples/topics.csv`、`--dry-run`、`--limit`、`--resume`、测试与统一校验。
- Claude Code：继续承担脚本文案和 Prompt 审核润色，按 `tools/refine-prompt.md` 对低分或低质 `job.json` 做不改时间轴的内容增强。
- 共同闭环：每批生成必须经过 `schema validate -> rule score -> LLM refine -> score again -> storyboard/mp4 preview -> human review`，低于 75 分不进入真实拍摄/录屏。
- 产物边界：当前 MP4 只能作为 `preview_only` 分镜预览；真人口播和真实录屏仍必须人工拍摄/录制，不能用图生视频伪造。

## 6. 质量检查标准

- 前 3 秒必须出现目标人群或强痛点
- 每条视频必须有至少一个“操作证明”镜头
- 每条视频必须有结果展示，不只讲概念
- 字幕每行不超过 16 个中文字符
- 不直接复刻原作者文案、素材和录屏
- 对 AI 工具效果避免绝对化承诺
