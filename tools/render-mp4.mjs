#!/usr/bin/env node
// 把 storyboard.html 录制成 mp4。
// 用法：node tools/render-mp4.mjs [job-dir]
// 默认 job-dir = output/sample-amazon
// 依赖：playwright（npm i playwright + npx playwright install chromium）+ 系统 ffmpeg

import { chromium } from "playwright";
import { spawnSync, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const jobDir = path.resolve(process.argv[2] || path.join(ROOT, "output/sample-amazon"));
const jobPath = path.join(jobDir, "job.json");
const htmlPath = path.join(jobDir, "storyboard.html");
const mp4Path = path.join(jobDir, "storyboard.mp4");

if (!fs.existsSync(jobPath) || !fs.existsSync(htmlPath)) {
  console.error(`[err] 缺少 ${jobPath} 或 ${htmlPath}，请先跑 generate-sample.mjs`);
  process.exit(1);
}
const job = JSON.parse(fs.readFileSync(jobPath, "utf8"));
const duration = job.duration_sec;

// 确认 ffmpeg 可用
const ffcheck = spawnSync("ffmpeg", ["-version"], { encoding: "utf8" });
if (ffcheck.status !== 0) {
  console.error("[err] ffmpeg 未安装，请先 brew install ffmpeg");
  process.exit(2);
}

// 用独立子目录放原始 webm，避免污染 jobDir
const recDir = path.join(jobDir, ".rec");
fs.mkdirSync(recDir, { recursive: true });

// 1080x1920 抖音标准竖屏
const W = 1080, H = 1920;
console.log(`[1/4] 启动 chromium，录制 ${duration}s @ ${W}x${H} ...`);
const browser = await chromium.launch();
const ctx = await browser.newContext({
  viewport: { width: W, height: H },
  deviceScaleFactor: 1,
  // playwright 录屏：内部以无损 vp8 写 webm，关闭 context 时落盘
  recordVideo: { dir: recDir, size: { width: W, height: H } },
});
const page = await ctx.newPage();

// 进入嵌入模式，从 0 开始播
await page.goto("file://" + htmlPath + "#embed");

// 多等 0.3s 等首帧 paint，然后 restart 确保 t=0 对齐
await page.waitForTimeout(300);
await page.evaluate(() => document.getElementById("restart")?.click());

// 录制实际内容（加 0.5s 收尾缓冲，避免末帧被切）
await page.waitForTimeout((duration + 0.5) * 1000);

await page.close();
await ctx.close();
await browser.close();

// 找到生成的 webm（playwright 命名是随机 hash）
const webmFiles = fs.readdirSync(recDir).filter((f) => f.endsWith(".webm"));
if (webmFiles.length === 0) {
  console.error("[err] 未生成 webm，录制失败");
  process.exit(3);
}
const webm = path.join(recDir, webmFiles[0]);
const webmStat = fs.statSync(webm);
console.log(`[2/4] 已录制 webm：${path.relative(ROOT, webm)} (${(webmStat.size / 1024).toFixed(1)}KB)`);

// ffmpeg 转 mp4：
// -ss 0.3 裁掉前 300ms 的 setup 帧
// -t duration 精确截到 job 时长
// -vf 设标准 yuv420p 兼容性，加微调缩放（确保宽高偶数）
// -movflags +faststart 让 mp4 web 友好
console.log(`[3/4] ffmpeg 转 mp4 ...`);
// 检测是否存在配音音轨（由 tools/tts.mjs 生成）
const voicePath = path.join(jobDir, "voice.mp3");
const hasVoice = fs.existsSync(voicePath);
const args = [
  "-y",
  "-ss", "0.3",
  "-i", webm,
];
if (hasVoice) args.push("-i", voicePath);
args.push(
  "-t", String(duration),
  "-r", "30",
  "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p",
  "-c:v", "libx264",
  "-crf", "20",
  "-preset", "medium",
  "-tune", "animation",
  "-pix_fmt", "yuv420p",
  "-movflags", "+faststart"
);
if (hasVoice) {
  args.push(
    "-c:a", "aac",
    "-b:a", "192k",
    "-map", "0:v:0",
    "-map", "1:a:0",
    "-shortest"
  );
} else {
  args.push("-an");
}
args.push(mp4Path);
const ff = spawnSync("ffmpeg", args, { encoding: "utf8" });
if (ff.status !== 0) {
  console.error("[err] ffmpeg 失败：\n" + ff.stderr);
  process.exit(4);
}
const mp4Stat = fs.statSync(mp4Path);
console.log(`[4/4] mp4 输出：${path.relative(ROOT, mp4Path)} (${(mp4Stat.size / 1024).toFixed(1)}KB)`);

// 清理临时 webm
fs.rmSync(recDir, { recursive: true, force: true });

// 读 mp4 时长校验
const probe = spawnSync(
  "ffprobe",
  ["-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", mp4Path],
  { encoding: "utf8" }
);
if (probe.status === 0) {
  const realDuration = parseFloat(probe.stdout.trim());
  console.log(`\n[verify] mp4 实际时长 ${realDuration.toFixed(2)}s（期望 ${duration}s）`);
  if (Math.abs(realDuration - duration) > 1) {
    console.warn(`[warn] 时长偏差超过 1s，请检查`);
  }
}
console.log(`\n双击播放：${mp4Path}`);
