# AI 脚本审核润色 Workflow

把 `job.json` 交给 Claude / GPT / 任何 LLM 做一轮审核润色，输出 `job.refined.json`。
不接 API，纯 prompt + 检查清单，最适合在 Claude Code / Codex 里直接用。

---

## 使用方式

### 方式一：在 Claude Code 里直接跑

```
请按 tools/refine-prompt.md 第 4 节的 Prompt，
读取 output/sample-amazon/job.json，
读取 douyin-ai-ecommerce-video-spec.md 附录 A，
输出 output/sample-amazon/job.refined.json，
完成后跑 node tools/score.mjs output/sample-amazon/job.refined.json
```

### 方式二：手动复制到 ChatGPT / Claude.ai

把第 4 节 Prompt 整段复制 → 把 job.json 与 spec 附录 A 粘贴到 `{{...}}` 占位 → 发送 → 把模型返回的 JSON 存为 `job.refined.json`。

---

## 1. 任务定位

你是一位**抖音电商短视频脚本编辑**。任务是把一份机器生成的 `job.json` 改成口播自然、钩子更狠、信息密度更高的版本，**不增删镜头数量、不改时间轴、不破坏 JSON 结构**。

---

## 2. 输入

- `job.json`：现有任务定义，含 7 个 shots
- 爆款 Spec 附录 A：量化指纹与评分权重（见 `douyin-ai-ecommerce-video-spec.md` 附录 A）
- `CLAUDE.md` 第 3 节：内容硬约束

---

## 3. 硬约束（必须满足，违反即返工）

1. shots 数量、index、start_sec、end_sec、type、ai_generated **必须保持不变**
2. 每个 shot.subtitle ≤ 16 个中文字符
3. talking_head / screen_record 的 `ai_generated` 必须保持 `false`
4. 前 3 秒（shot 0）字幕必须命中 ≥2 个：电商人/卖家/运营/美工/跨境/亚马逊/虾皮/TikTok/TK/Shopee/Temu/商品图/详情图/主图/白底图/A+/贵/慢/美工/周期/成本
5. 不允许出现：完全替代、100%、保证、永久免费、官方合作
6. CTA action 必须是：评论 / 收藏 / 私信 / 点赞 / 关注 / 主页 之一
7. proof 类 shot 必须在 15s 前出现，result 必须在 35s 前出现

---

## 4. 主 Prompt（复制这一段）

```
你是抖音电商短视频脚本编辑。给定 job.json，按以下要求改写并输出完整 job.refined.json。

【输入 1：现有 job.json】
{{把 output/sample-amazon/job.json 全文粘到这里}}

【输入 2：爆款量化指纹与评分权重】
{{把 douyin-ai-ecommerce-video-spec.md 附录 A 全文粘到这里}}

【润色目标】
1. subtitle（屏幕字幕）：
   - ≤16 字
   - 用口语短句，避免书面语
   - 钩子镜头（purpose=hook/pain）字幕必须命中目标人群词或痛点词
   - 不出现：完全替代/100%/保证/永久免费/官方合作

2. voice（口播文案）：
   - 比 subtitle 自然展开，可以 1-2 句话
   - 写成"对着卖家说话"的口吻，不要播音腔
   - 单句口播时长不能超过对应 shot 的 (end_sec - start_sec) 秒数（按中文每分钟 280 字估算）
   - 钩子镜头第一句必须 3 秒内说完

3. hook（整条视频的钩子，最多 60 字）：
   - 命中"亚马逊卖家 + 商品图制作贵"这个具体痛点
   - 改写得更扎心、更具体

4. image_prompt / video_prompt（给图生图与图生视频模型的提示词，英文）：
   - 必须包含主体描述、画幅 vertical 9:16、镜头语言、光线
   - 避免空话如 "professional, beautiful, high quality"
   - 加入具体细节：手势、表情、UI 元素、品牌色
   - product_broll / result_card / cta_card 类型可以更艺术化，talking_head / screen_record 必须写实

5. 不允许改：job_id, title, audience, platform, duration_sec, shots[].index/start_sec/end_sec/type/purpose/ai_generated, cta.action

【输出格式】
直接输出一段合法 JSON（不要 markdown 代码块、不要多余文字），结构与输入 job.json 完全一致，仅修改 hook、shots[].subtitle、shots[].voice、shots[].image_prompt、shots[].video_prompt、shots[].negative_prompt、cta.subtitle。

【自检（输出前必须确认）】
- [ ] shot 0 subtitle 在 16 字内且含 ≥2 个 hook 关键词
- [ ] 所有 subtitle ≤ 16 字
- [ ] 所有 voice 自然口语，≤ shot 时长 × 280/60 字
- [ ] talking_head 与 screen_record 的 ai_generated 仍为 false
- [ ] 无禁用词
- [ ] cta.action 仍在白名单
- [ ] 输出是合法 JSON，可被 JSON.parse
```

---

## 5. 跑完之后

```bash
# 校验评分
node tools/score.mjs output/sample-amazon/job.refined.json

# 用润色版重新生成 storyboard + mp4
# 临时把 refined 覆盖回 job.json 跑流水线
cp output/sample-amazon/job.refined.json output/sample-amazon/job.json
node tools/tts.mjs output/sample-amazon
node tools/render-mp4.mjs output/sample-amazon
```

如果评分 < 75，把扣分项贴回 LLM 让它再润色一轮。**最多 3 轮**，到不了 75 就回去改 Spec 或 Pipeline 而不是死磕模型。

---

## 6. 常见问题

- **模型输出多余文字 / markdown 代码块**：在 prompt 末尾加一句"只输出 JSON，第一个字符必须是 `{`"
- **subtitle 超 16 字**：要求"再给一版，所有 subtitle 严格 ≤ 14 字（留 2 字安全垫）"
- **voice 太长说不完**：把 rate 上调到 `+15%` 跑 tts.mjs，或者要求 LLM 重写得更短
- **钩子不够狠**：单独问"shot 0 给我 5 个更扎心的版本，每个 ≤ 14 字"
