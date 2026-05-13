#!/usr/bin/env node
// 用 edge-tts 给 job.json 里每个 shot 的 voice 生成配音，
// 按 start_sec 时间轴对齐混合成单条 voice.mp3，
// 之后 render-mp4.mjs 会自动检测并把它合到 mp4。
//
// 用法：node tools/tts.mjs [job-dir] [--voice zh-CN-XiaoxiaoNeural] [--rate=+0%]
// 默认 voice = zh-CN-XiaoxiaoNeural（女声，活泼自然），rate=+8%

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const args = process.argv.slice(2);
const jobDir = path.resolve(
  args.find((a) => !a.startsWith("--")) || path.join(ROOT, "output/sample-amazon")
);
const voiceName = (args.find((a) => a.startsWith("--voice=")) || "--voice=zh-CN-XiaoxiaoNeural").split("=")[1];
const rate = (args.find((a) => a.startsWith("--rate=")) || "--rate=+8%").split("=")[1];

const jobPath = path.join(jobDir, "job.json");
if (!fs.existsSync(jobPath)) {
  console.error(`[err] 找不到 ${jobPath}`);
  process.exit(1);
}
const job = JSON.parse(fs.readFileSync(jobPath, "utf8"));
const duration = job.duration_sec;

const ttsDir = path.join(jobDir, ".tts");
fs.mkdirSync(ttsDir, { recursive: true });

console.log(`[1/3] edge-tts 逐镜头生成（voice=${voiceName}, rate=${rate}）...`);

const audioFiles = [];
for (const shot of job.shots) {
  const text = (shot.voice || shot.subtitle || "").trim();
  if (!text) continue;
  const out = path.join(ttsDir, `shot_${shot.index}.mp3`);
  const r = spawnSync(
    "python3",
    [
      "-m", "edge_tts",
      "--text", text,
      "--voice", voiceName,
      "--rate", rate,
      "--write-media", out,
    ],
    { encoding: "utf8" }
  );
  if (r.status !== 0) {
    console.error(`[err] shot ${shot.index} TTS 失败：\n${r.stderr}`);
    process.exit(2);
  }
  // 量长度
  const probe = spawnSync(
    "ffprobe",
    ["-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", out],
    { encoding: "utf8" }
  );
  const len = parseFloat(probe.stdout.trim());
  const shotLen = shot.end_sec - shot.start_sec;
  const warn = len > shotLen ? ` ⚠超出 ${(len - shotLen).toFixed(1)}s` : "";
  console.log(`  · shot ${shot.index} [${shot.start_sec}-${shot.end_sec}s] "${text.slice(0, 14)}..." 配音 ${len.toFixed(1)}s${warn}`);
  audioFiles.push({ shot, path: out, len });
}

console.log(`[2/3] ffmpeg 按时间轴混合 ${audioFiles.length} 段配音 ...`);

// 构造 ffmpeg filter_complex：每段 adelay 到 start_sec*1000ms，全部 amix（不重叠所以等同拼接）
// normalize=0 防止音量被均分衰减
const inputs = [];
const filters = [];
const labels = [];
for (let i = 0; i < audioFiles.length; i++) {
  inputs.push("-i", audioFiles[i].path);
  const delayMs = Math.round(audioFiles[i].shot.start_sec * 1000);
  filters.push(`[${i}:a]adelay=${delayMs}|${delayMs}[a${i}]`);
  labels.push(`[a${i}]`);
}
// 用 aevalsrc 当 duration_sec 长度的静音底，保证最终长度
filters.push(`aevalsrc=0:d=${duration}:s=44100[silence]`);
const mix = `${labels.join("")}[silence]amix=inputs=${labels.length + 1}:duration=longest:normalize=0[out]`;
filters.push(mix);

const voicePath = path.join(jobDir, "voice.mp3");
const ff = spawnSync(
  "ffmpeg",
  [
    "-y",
    ...inputs,
    "-filter_complex", filters.join(";"),
    "-map", "[out]",
    "-t", String(duration),
    "-c:a", "libmp3lame",
    "-b:a", "192k",
    voicePath,
  ],
  { encoding: "utf8" }
);
if (ff.status !== 0) {
  console.error("[err] ffmpeg 混音失败：\n" + ff.stderr);
  process.exit(3);
}

const stat = fs.statSync(voicePath);
console.log(`[3/3] 配音输出：${path.relative(ROOT, voicePath)} (${(stat.size / 1024).toFixed(1)}KB)`);

// 清理临时
fs.rmSync(ttsDir, { recursive: true, force: true });
console.log(`\n下一步：node tools/render-mp4.mjs ${path.relative(ROOT, jobDir)}（会自动合音轨）`);
