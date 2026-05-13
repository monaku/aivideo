#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { validateJob } from "./lib/validate-job.mjs";

const files = process.argv.slice(2);
if (!files.length) {
  console.error("用法：node tools/validate-job.mjs <job.json> [...job.json]");
  process.exit(1);
}

let failed = false;
for (const file of files) {
  const abs = path.resolve(file);
  const job = JSON.parse(fs.readFileSync(abs, "utf8"));
  const errors = validateJob(job);
  if (errors.length) {
    failed = true;
    console.error(`[fail] ${file}`);
    for (const err of errors) console.error(`  - ${err}`);
  } else {
    console.log(`[ok] ${file}`);
  }
}

if (failed) process.exit(2);
