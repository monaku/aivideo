#!/usr/bin/env node
// 批量生成 N 条 job + 各自的 storyboard.html。供 server.mjs 与 CLI 共用。
//
// CLI 用法：
//   node tools/generate-jobs.mjs --run=run-001 --count=3 \
//     --audience="亚马逊卖家" --pain="商品图制作太贵" --platform="Amazon" \
//     --product="便携榨汁杯" --cta="评论"

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildJob } from "./lib/variations.mjs";
import { renderStoryboardHtml } from "./lib/render.mjs";
import { assertValidJob } from "./lib/validate-job.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

export function generateJobs(params, runDir, options = {}) {
  const count = Math.max(1, Math.min(5, parseInt(params.limit ?? params.count, 10) || 1));
  const created = [];
  const jobs = [];
  for (let v = 0; v < count; v++) {
    const job = buildJob(params, v);
    assertValidJob(job, job.job_id);
    jobs.push(job);
  }
  if (options.dryRun) return jobs.map((job, variant) => ({ job_id: job.job_id, job, variant }));

  fs.mkdirSync(path.join(runDir, "jobs"), { recursive: true });
  for (const [variant, job] of jobs.entries()) {
    const jobDir = path.join(runDir, "jobs", job.job_id);
    if (options.resume && fs.existsSync(path.join(jobDir, "status.json"))) {
      const status = JSON.parse(fs.readFileSync(path.join(jobDir, "status.json"), "utf8"));
      if (status.status === "done") {
        created.push({ job_id: job.job_id, dir: jobDir, variant, skipped: true });
        continue;
      }
    }
    fs.mkdirSync(jobDir, { recursive: true });
    fs.writeFileSync(path.join(jobDir, "job.json"), JSON.stringify(job, null, 2) + "\n");
    fs.writeFileSync(path.join(jobDir, "storyboard.html"), renderStoryboardHtml(job));
    fs.writeFileSync(
      path.join(jobDir, "status.json"),
      JSON.stringify({ status: "ready", stage: "pending", progress: 0 }, null, 2)
    );
    created.push({ job_id: job.job_id, dir: jobDir, variant });
  }
  fs.writeFileSync(
    path.join(runDir, "meta.json"),
    JSON.stringify(
      {
        params,
        count,
        resumed: Boolean(options.resume),
        jobs: created.map((j) => j.job_id),
        created_at: new Date().toISOString(),
      },
      null,
      2
    )
  );
  return created;
}

// CLI
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const argv = parseArgs(process.argv.slice(2));
  const runId = argv.resume || argv.run || `run-${Date.now()}`;
  const runDir = path.join(ROOT, "output/runs", runId);
  const jobs = generateJobs(
    {
      audience: argv.audience || "亚马逊卖家",
      pain: argv.pain || "商品图制作太贵",
      platform: argv.platform || "Amazon",
      product_type: argv.product || "便携榨汁杯",
      cta_action: argv.cta || "评论",
      count: argv.count || 1,
      limit: argv.limit,
    },
    runDir,
    { dryRun: Boolean(argv["dry-run"]), resume: Boolean(argv.resume) }
  );
  if (argv["dry-run"]) {
    console.log(JSON.stringify(jobs.map((j) => j.job), null, 2));
    process.exit(0);
  }
  console.log(`[ok] 生成 ${jobs.length} 条 job 到 ${path.relative(ROOT, runDir)}`);
  for (const j of jobs) console.log(`  · ${j.job_id}${j.skipped ? " (skipped done)" : ""}`);
}

function parseArgs(args) {
  const out = {};
  for (const a of args) {
    const m = a.match(/^--([^=]+)=(.*)$/);
    if (m) out[m[1]] = m[2];
    else if (a.startsWith("--")) out[a.slice(2)] = true;
  }
  return out;
}
