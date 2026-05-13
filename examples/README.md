# examples/topics.csv 字段说明

`topics.csv` 用来记录一批待生成选题。当前脚本仍以表单参数或命令行参数生成单批变体；这个文件先作为人工选题池和后续 CSV 批处理的稳定输入格式。

| 字段 | 必填 | 示例 | 说明 |
|---|---|---|---|
| audience | 是 | 亚马逊卖家 | 前 3 秒必须命中的目标人群词 |
| pain_point | 是 | 商品图制作太贵 | 高频痛点，后续可映射到 `pain` |
| platform | 是 | Amazon | 可选：Amazon / Shopee / TikTokShop / Temu / 独立站 / 通用 |
| product_type | 是 | 便携榨汁杯 | 商品品类 |
| cta_action | 是 | 评论 | 可选：评论 / 收藏 / 私信 / 点赞 / 关注 / 主页 |
| notes | 否 | 主图和 A+ 详情页方向 | 人工复核备注，不进入生成器 |

## 10 分钟验证

1. 随机挑 1 行，确认 `audience + pain_point` 是否能组成一个 3 秒钩子。
2. 检查 `platform` 和 `cta_action` 是否落在白名单。
3. 用同一组选题跑 `node tools/generate-jobs.mjs --dry-run --limit=1 --audience="亚马逊卖家" --pain="商品图制作太贵" --platform=Amazon --product="便携榨汁杯" --cta="评论"`。
4. 查看输出 JSON 的 `shots[0].subtitle` 是否命中目标人群或痛点，且每条 `subtitle` 不超过 16 字。
