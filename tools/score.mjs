#!/usr/bin/env node
// 规则评分函数：按附录 A 权重对一条 job.json 打分。
// 用法：node tools/score.mjs <job.json>
// 输出：在 stdout 打印评分细节；将 score 字段写回到 job.json。

import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { FORBIDDEN_PHRASES, validateJob } from "./lib/validate-job.mjs";

// 钩子词库与禁用词来源：附录 A
const AUDIENCE = ["电商人", "卖家", "运营", "美工", "跨境", "亚马逊", "虾皮", "TikTok", "TK", "Shopee", "Temu"];
const PAIN = ["商品图", "详情图", "主图", "白底图", "A+", "贵", "慢", "美工", "周期", "成本"];
const CTA_ACTIONS = ["评论", "收藏", "私信", "点赞", "关注", "主页"];
const REQUIRED_TYPES = ["talking_head", "screen_record", "result_card"];

// 区间常量
const PREFERRED_SHOT_COUNT = [6, 9];
const AVG_SHOT_SEC = [3, 8];
const MAX_SINGLE_SHOT_SEC = 15;
const PROOF_BEFORE = 15;
const RESULT_BEFORE = 35;
const CTA_LAST = 10;
const VOICE_CHARS_PER_SEC = 4.3;

function countHits(text, words) {
  return words.filter((w) => text.includes(w)).length;
}

export function score(job) {
  const deductions = [];
  let total = 100;

  const schemaErrors = validateJob(job);
  if (schemaErrors.length) {
    return {
      valid: false,
      total: 0,
      deductions: schemaErrors.map((detail) => ({ rule: "job_validation", delta: -100, detail })),
    };
  }

  // 时间连续性：硬失败
  for (let i = 0; i < job.shots.length - 1; i++) {
    if (Math.abs(job.shots[i].end_sec - job.shots[i + 1].start_sec) > 0.01) {
      return {
        valid: false,
        total: 0,
        deductions: [
          {
            rule: "time_continuity",
            delta: -100,
            detail: `shot ${i}.end_sec(${job.shots[i].end_sec}) != shot ${i + 1}.start_sec(${job.shots[i + 1].start_sec})`,
          },
        ],
      };
    }
  }

  // 维度 1：钩子命中（前 3 秒字幕）
  const first3 = job.shots
    .filter((s) => s.start_sec < 3)
    .map((s) => s.subtitle || "")
    .join("");
  const aHits = countHits(first3, AUDIENCE);
  const pHits = countHits(first3, PAIN);
  if (aHits + pHits < 2) {
    deductions.push({
      rule: "hook_keywords",
      delta: -20,
      detail: `前 3 秒命中 audience=${aHits} pain=${pHits}，需 ≥2`,
    });
    total -= 20;
  }

  // 维度 2：字幕规范
  let badLines = 0;
  const forbiddenHits = [];
  const voiceTooLong = [];
  for (const s of job.shots) {
    if ((s.subtitle || "").length > 16) badLines++;
    for (const f of FORBIDDEN_PHRASES) {
      for (const [field, text] of [
        ["subtitle", s.subtitle],
        ["voice", s.voice],
        ["image_prompt", s.image_prompt],
        ["video_prompt", s.video_prompt],
      ]) {
        if ((text || "").includes(f)) forbiddenHits.push(`shot ${s.index} ${field}: ${f}`);
      }
    }
    if (s.voice) {
      const estimatedSec = s.voice.length / VOICE_CHARS_PER_SEC;
      const shotSec = s.end_sec - s.start_sec;
      if (estimatedSec > shotSec) {
        voiceTooLong.push(`shot ${s.index} 估算 ${estimatedSec.toFixed(1)}s > ${shotSec.toFixed(1)}s`);
      }
    }
  }
  for (const f of FORBIDDEN_PHRASES) {
    if ((job.hook || "").includes(f)) forbiddenHits.push(`hook: ${f}`);
    if ((job.cta?.subtitle || "").includes(f)) forbiddenHits.push(`cta.subtitle: ${f}`);
  }
  if (badLines > 0) {
    deductions.push({ rule: "subtitle_length", delta: -3 * badLines, detail: `${badLines} 行字幕超 16 字` });
    total -= 3 * badLines;
  }
  if (forbiddenHits.length) {
    deductions.push({ rule: "forbidden_phrase", delta: -10, detail: `禁用词：${forbiddenHits.join("；")}` });
    total -= 10;
  }
  if (voiceTooLong.length) {
    deductions.push({ rule: "voice_duration", delta: -3 * voiceTooLong.length, detail: voiceTooLong.join("；") });
    total -= 3 * voiceTooLong.length;
  }

  // 维度 3：镜头数量
  const n = job.shots.length;
  if (n < PREFERRED_SHOT_COUNT[0] || n > PREFERRED_SHOT_COUNT[1]) {
    const diff = n < PREFERRED_SHOT_COUNT[0] ? PREFERRED_SHOT_COUNT[0] - n : n - PREFERRED_SHOT_COUNT[1];
    deductions.push({ rule: "shot_count", delta: -2 * diff, detail: `镜头数 ${n}，偏离区间 ${PREFERRED_SHOT_COUNT.join("-")}` });
    total -= 2 * diff;
  }

  // 维度 4：镜头时长
  const durations = job.shots.map((s) => s.end_sec - s.start_sec);
  const avg = durations.reduce((a, b) => a + b, 0) / durations.length;
  if (avg < AVG_SHOT_SEC[0] || avg > AVG_SHOT_SEC[1]) {
    deductions.push({ rule: "avg_shot_duration", delta: -3, detail: `平均时长 ${avg.toFixed(1)}s 偏离 ${AVG_SHOT_SEC.join("-")}s` });
    total -= 3;
  }
  const tooLong = durations.filter((d) => d > MAX_SINGLE_SHOT_SEC).length;
  if (tooLong > 0) {
    deductions.push({ rule: "max_shot_duration", delta: -3 * tooLong, detail: `${tooLong} 个镜头超过 ${MAX_SINGLE_SHOT_SEC}s` });
    total -= 3 * tooLong;
  }

  // 维度 5：必备镜头类型
  const haveTypes = new Set(job.shots.map((s) => s.type));
  for (const t of REQUIRED_TYPES) {
    if (!haveTypes.has(t)) {
      deductions.push({ rule: "required_shot_type", delta: -5, detail: `缺少 ${t}` });
      total -= 5;
    }
  }

  // 维度 6：真实性约束
  for (const s of job.shots) {
    if ((s.type === "talking_head" || s.type === "screen_record") && s.ai_generated === true) {
      deductions.push({ rule: "realism", delta: -15, detail: `${s.type} 不允许 ai_generated=true (shot ${s.index})` });
      total -= 15;
    }
  }

  // 维度 7：结构完整
  const firstProof = job.shots.find((s) => s.purpose === "proof");
  if (!firstProof || firstProof.start_sec > PROOF_BEFORE) {
    deductions.push({ rule: "proof_timing", delta: -3, detail: `proof 起点 ${firstProof?.start_sec ?? "缺"}s，应 ≤ ${PROOF_BEFORE}s` });
    total -= 3;
  }
  const firstResult = job.shots.find((s) => s.purpose === "result");
  if (!firstResult || firstResult.start_sec > RESULT_BEFORE) {
    deductions.push({ rule: "result_timing", delta: -3, detail: `result 起点 ${firstResult?.start_sec ?? "缺"}s，应 ≤ ${RESULT_BEFORE}s` });
    total -= 3;
  }
  const lastShot = job.shots[job.shots.length - 1];
  if (lastShot.end_sec - lastShot.start_sec > CTA_LAST + 5 || lastShot.purpose !== "cta") {
    if (lastShot.purpose !== "cta") {
      deductions.push({ rule: "cta_position", delta: -3, detail: `末镜头 purpose=${lastShot.purpose}，应为 cta` });
      total -= 3;
    }
  }

  // 维度 8：CTA
  const ctaAction = job.cta?.action;
  if (!CTA_ACTIONS.includes(ctaAction)) {
    deductions.push({ rule: "cta_action", delta: -5, detail: `cta.action=${ctaAction} 不在白名单` });
    total -= 5;
  }

  total = Math.max(0, total);
  return { valid: true, total, deductions };
}

// CLI
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const inFile = process.argv[2];
  if (!inFile) {
    console.error("用法：node tools/score.mjs <job.json>");
    process.exit(1);
  }
  const abs = path.resolve(inFile);
  const job = JSON.parse(fs.readFileSync(abs, "utf8"));
  const result = score(job);
  console.log(JSON.stringify(result, null, 2));

  job.score = { total: result.total, deductions: result.deductions };
  fs.writeFileSync(abs, JSON.stringify(job, null, 2) + "\n");

  if (!result.valid) process.exit(2);
  if (result.total < 60) process.exit(3);
}
