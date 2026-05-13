#!/usr/bin/env node
// 生成一条样例 job.json + 自播放 HTML 故事板（1080x1920 高清版）。
// 用法：node tools/generate-sample.mjs [out-dir]
// 默认输出到 output/sample-amazon/

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildJob } from "./lib/variations.mjs";
import { renderStoryboardHtml } from "./lib/render.mjs";
import { assertValidJob } from "./lib/validate-job.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const outDir = path.resolve(process.argv[2] || path.join(ROOT, "output/sample-amazon"));
fs.mkdirSync(outDir, { recursive: true });

const job = buildJob(
  {
    audience: "亚马逊卖家",
    pain: "商品图制作太贵",
    platform: "Amazon",
    product_type: "便携榨汁杯",
    cta_action: "评论",
  },
  0
);
// 向后兼容固定 ID（已被 score 验证过）
job.job_id = "amazon-portable-blender";
assertValidJob(job, job.job_id);

const jobPath = path.join(outDir, "job.json");
fs.writeFileSync(jobPath, JSON.stringify(job, null, 2) + "\n");
console.log(`[ok] 写入 ${path.relative(ROOT, jobPath)}`);

const htmlPath = path.join(outDir, "storyboard.html");
fs.writeFileSync(htmlPath, renderStoryboardHtml(job));
console.log(`[ok] 写入 ${path.relative(ROOT, htmlPath)}`);
console.log(`\n双击打开：${htmlPath}`);
