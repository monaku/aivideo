#!/usr/bin/env node
import assert from "node:assert/strict";
import { buildJob } from "./lib/variations.mjs";
import { renderStoryboardHtml } from "./lib/render.mjs";
import { validateJob } from "./lib/validate-job.mjs";
import { generateJobs } from "./generate-jobs.mjs";
import { score } from "./score.mjs";

const params = {
  audience: "亚马逊卖家",
  pain: "商品图制作太贵",
  platform: "Amazon",
  product_type: "便携榨汁杯",
  cta_action: "评论",
  count: 3,
};

const job = buildJob(params, 0);
assert.deepEqual(validateJob(job), []);
assert.equal(job.preview_only, true);
assert.equal(job.shots[0].type, "talking_head");
assert.equal(job.shots[0].ai_generated, false);
assert.equal(job.shots[0].source_required, "human_shoot");
assert.equal(job.shots[2].source_required, "screen_recording");
assert.ok(job.shots.every((shot) => shot.subtitle.length <= 16));

const result = score(job);
assert.equal(result.valid, true);
assert.ok(result.total >= 75, `expected score >= 75, got ${result.total}`);

const html = renderStoryboardHtml(job);
assert.ok(html.includes("分镜预览 · 真人/录屏需实拍"));

const dryRun = generateJobs({ ...params, limit: 2 }, "/tmp/not-written", { dryRun: true });
assert.equal(dryRun.length, 2);
assert.ok(dryRun.every((item) => item.job.preview_only));

console.log("[ok] smoke tests passed");
