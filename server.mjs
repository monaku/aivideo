#!/usr/bin/env node
// 本地 HTTP 服务：浏览器表单输入参数 → 后台串行生成 N 条 mp4 → 前端轮询查看。
// 零外部依赖（Node 内置 http），mp4 静态托管在 /output/。
//
// 用法：node server.mjs    打开 http://localhost:8787

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { generateJobs } from "./tools/generate-jobs.mjs";

const require = createRequire(import.meta.url);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = __dirname;
const PORT = 8787;
const RUNS_DIR = path.join(ROOT, "output/runs");
const WEB_DIR = path.join(ROOT, "web");

fs.mkdirSync(RUNS_DIR, { recursive: true });

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".mp4": "video/mp4",
  ".mp3": "audio/mpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
};

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://localhost:${PORT}`);
    const p = url.pathname;

    // url.pathname 保留百分号编码，含中文的 job_id 必须先 decode
    const pDecoded = safeDecode(p);

    // 根路径 → web/
    if (pDecoded === "/" || pDecoded === "/web" || pDecoded === "/web/") {
      return serveFile(res, path.join(WEB_DIR, "index.html"), req);
    }
    // 静态：/web/*
    if (pDecoded.startsWith("/web/")) {
      return serveStatic(res, req, WEB_DIR, pDecoded.replace(/^\/web\//, ""));
    }
    // 静态：/output/*（mp4/voice 直接给）
    if (pDecoded.startsWith("/output/")) {
      return serveStatic(res, req, ROOT, pDecoded.replace(/^\//, ""));
    }

    // API
    if (pDecoded === "/api/generate" && req.method === "POST") {
      const body = await readJson(req);
      return handleGenerate(res, body);
    }
    if (pDecoded.startsWith("/api/runs/") && req.method === "GET") {
      const runId = pDecoded.replace("/api/runs/", "");
      return handleStatus(res, runId);
    }
    if (pDecoded === "/api/runs" && req.method === "GET") {
      return handleListRuns(res);
    }
    if (pDecoded === "/api/env" && req.method === "GET") {
      return send(res, 200, getEnvReport());
    }

    return send(res, 404, { error: "not found", path: pDecoded });
  } catch (err) {
    console.error("[server] error:", err);
    return send(res, 500, { error: String(err) });
  }
}).listen(PORT, () => {
	  console.log(`\n  AI 电商短视频分镜预览器`);
  console.log(`  浏览器打开 → http://localhost:${PORT}/`);
  console.log(`  Ctrl+C 停止\n`);
  // 启动时跑一次依赖自检，把结果缓存供 /api/env 返回（不阻塞 HTTP listen）
  refreshEnvReport();
});

// ---------- 环境自检 ----------
// 启动时一次性探测：ffmpeg / ffprobe / playwright (npm 包) / playwright chromium (浏览器二进制) / edge_tts
// 缺关键依赖（ffmpeg/ffprobe/playwright/chromium）→ banner 红色 + 禁用生成按钮
// 只缺 edge_tts → banner 黄色，允许走「静音」预览
let ENV_REPORT = null;

function getEnvReport() {
  if (!ENV_REPORT) refreshEnvReport();
  return ENV_REPORT;
}

function refreshEnvReport() {
  const checks = {
    ffmpeg: probeBin("ffmpeg", ["-version"]),
    ffprobe: probeBin("ffprobe", ["-version"]),
    playwright: probePlaywright(),
    chromium: probeChromium(),
    edge_tts: probeEdgeTts(),
  };
  const required = ["ffmpeg", "ffprobe", "playwright", "chromium"];
  const missingRequired = required.filter((k) => !checks[k].ok);
  const missingOptional = checks.edge_tts.ok ? [] : ["edge_tts"];
  ENV_REPORT = {
    ok: missingRequired.length === 0,
    level: missingRequired.length ? "error" : missingOptional.length ? "warn" : "ok",
    checks,
    missing_required: missingRequired,
    missing_optional: missingOptional,
    fixes: buildFixes(missingRequired, missingOptional),
    checked_at: new Date().toISOString(),
  };
}

function probeBin(cmd, args) {
  try {
    const r = spawnSync(cmd, args, { encoding: "utf8", timeout: 3000 });
    if (r.error) return { ok: false, error: r.error.code || String(r.error) };
    if (r.status !== 0) return { ok: false, error: `exit ${r.status}` };
    const v = (r.stdout || "").split("\n")[0].trim();
    return { ok: true, version: v };
  } catch (e) {
    return { ok: false, error: String(e) };
  }
}

function probePlaywright() {
  try {
    const pkg = require("playwright/package.json");
    return { ok: true, version: pkg.version };
  } catch (e) {
    return { ok: false, error: "playwright npm 包未安装：请在项目根目录跑 npm install" };
  }
}

// 即便 playwright npm 包装上了，chromium 二进制也可能缺；让 playwright 自己定位 executablePath。
function probeChromium() {
  try {
    const { chromium } = require("playwright");
    const exe = chromium.executablePath();
    if (exe && fs.existsSync(exe)) return { ok: true, path: exe };
    return { ok: false, error: `chromium 二进制不存在：${exe || "未定位到"}` };
  } catch (e) {
    return { ok: false, error: String(e?.message || e) };
  }
}

function probeEdgeTts() {
  try {
    const r = spawnSync("python3", ["-c", "import edge_tts; print(edge_tts.__version__ if hasattr(edge_tts,'__version__') else 'ok')"], { encoding: "utf8", timeout: 3000 });
    if (r.status !== 0) return { ok: false, error: (r.stderr || "").trim().split("\n").pop() || `exit ${r.status}` };
    return { ok: true, version: (r.stdout || "").trim() };
  } catch (e) {
    return { ok: false, error: String(e) };
  }
}

function buildFixes(missingRequired, missingOptional) {
  const m = new Set([...missingRequired, ...missingOptional]);
  const fixes = [];
  if (m.has("ffmpeg") || m.has("ffprobe")) {
    fixes.push({ tool: "ffmpeg", cmd: "brew install ffmpeg", note: "macOS；Linux 用 sudo apt install -y ffmpeg" });
  }
  if (m.has("playwright")) {
    fixes.push({ tool: "playwright", cmd: "npm install", note: "在项目根目录跑" });
  }
  if (m.has("chromium")) {
    fixes.push({ tool: "chromium", cmd: "npx playwright install chromium", note: "约 ~150MB 下载" });
  }
  if (m.has("edge_tts")) {
    fixes.push({ tool: "edge_tts", cmd: "pip3 install --user edge-tts", note: "可选；不装就只能生成静音预览" });
  }
  return fixes;
}

// ---------- handlers ----------
function handleGenerate(res, body) {
  const params = {
    audience: body.audience || "亚马逊卖家",
    pain: body.pain || "商品图制作太贵",
    platform: body.platform || "Amazon",
    product_type: body.product_type || "便携榨汁杯",
    cta_action: body.cta_action || "评论",
    count: Math.max(1, Math.min(5, parseInt(body.count, 10) || 1)),
  };
  const voiceName = Object.prototype.hasOwnProperty.call(body, "voice_name")
    ? String(body.voice_name || "").trim()
    : "zh-CN-XiaoxiaoNeural";
  const rate = body.rate || "+8%";

  const runId = `run-${Date.now()}`;
  const runDir = path.join(RUNS_DIR, runId);

  const jobs = generateJobs(params, runDir);

  // 后台串行处理（不阻塞 HTTP 响应）
  processRun(runDir, jobs, voiceName, rate).catch((err) => {
    console.error(`[run ${runId}] fatal:`, err);
  });

  send(res, 200, { run_id: runId, jobs: jobs.map((j) => j.job_id) });
}

function handleStatus(res, runId) {
  const runDir = path.join(RUNS_DIR, runId);
  const metaPath = path.join(runDir, "meta.json");
  if (!fs.existsSync(metaPath)) return send(res, 404, { error: "run not found" });
  const meta = JSON.parse(fs.readFileSync(metaPath, "utf8"));
  const jobs = meta.jobs.map((jobId) => {
    const jobDir = path.join(runDir, "jobs", jobId);
    const statusPath = path.join(jobDir, "status.json");
    const status = fs.existsSync(statusPath) ? JSON.parse(fs.readFileSync(statusPath, "utf8")) : {};
    const mp4Rel = `/output/runs/${runId}/jobs/${jobId}/storyboard.mp4`;
    const mp4Exists = fs.existsSync(path.join(jobDir, "storyboard.mp4"));
    const jobJson = JSON.parse(fs.readFileSync(path.join(jobDir, "job.json"), "utf8"));
    return {
      job_id: jobId,
      title: jobJson.title,
      hook_subtitle: jobJson.shots?.[0]?.subtitle,
      ...status,
      mp4_url: mp4Exists ? mp4Rel : null,
      score: jobJson.score?.total ?? null,
    };
  });
  send(res, 200, { run_id: runId, params: meta.params, jobs });
}

function handleListRuns(res) {
  const runs = fs
    .readdirSync(RUNS_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort()
    .reverse()
    .slice(0, 30);
  send(res, 200, { runs });
}

// ---------- 调度器 ----------
async function processRun(runDir, jobs, voiceName, rate) {
  for (const j of jobs) {
    if (j.skipped) continue;
    try {
      await runOneJob(j.dir, voiceName, rate);
    } catch (err) {
      await updateStatus(j.dir, {
        status: "error",
        stage: "error",
        error_message: err instanceof Error ? err.message : String(err),
        progress: 100,
      });
    }
  }
}

async function runOneJob(jobDir, voiceName, rate) {
  // 1. tts
  if (voiceName) {
    await updateStatus(jobDir, { stage: "tts", progress: 10 });
    await spawnP("node", [path.join(ROOT, "tools/tts.mjs"), jobDir, `--voice=${voiceName}`, `--rate=${rate}`], jobDir);
    await updateStatus(jobDir, { stage: "tts_done", progress: 30 });
  } else {
    fs.rmSync(path.join(jobDir, "voice.mp3"), { force: true });
    await updateStatus(jobDir, { stage: "tts_skipped", progress: 30 });
  }

  // 2. render mp4
  await updateStatus(jobDir, { stage: "rendering", progress: 40 });
  await spawnP("node", [path.join(ROOT, "tools/render-mp4.mjs"), jobDir], jobDir);
  await updateStatus(jobDir, { stage: "render_done", progress: 80 });

  // 3. score
  await updateStatus(jobDir, { stage: "scoring", progress: 90 });
  await spawnP("node", [path.join(ROOT, "tools/score.mjs"), path.join(jobDir, "job.json")], jobDir);

  await updateStatus(jobDir, { status: "done", stage: "done", progress: 100 });
}

function spawnP(cmd, args, jobDir) {
  return new Promise((resolve, reject) => {
    const logPath = path.join(jobDir, "log.txt");
    const out = fs.openSync(logPath, "a");
    fs.writeSync(out, `\n$ ${cmd} ${args.join(" ")}\n`);
    const p = spawn(cmd, args, { stdio: ["ignore", out, out] });
    p.on("close", (code) => {
      fs.closeSync(out);
      if (code !== 0 && code !== 3) {
        // score 退出码 3 表示分数<60，是软失败，我们仍然继续
        return reject(new Error(`${cmd} exited ${code}, see ${logPath}`));
      }
      resolve();
    });
    p.on("error", reject);
  });
}

async function updateStatus(jobDir, patch) {
  const p = path.join(jobDir, "status.json");
  const cur = fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, "utf8")) : {};
  const next = { ...cur, ...patch, updated_at: new Date().toISOString() };
  fs.writeFileSync(p, JSON.stringify(next, null, 2));
}

// ---------- utils ----------
function send(res, status, json) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": "*" });
  res.end(JSON.stringify(json));
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let buf = "";
    req.on("data", (c) => (buf += c));
    req.on("end", () => {
      try { resolve(buf ? JSON.parse(buf) : {}); } catch (e) { reject(e); }
    });
    req.on("error", reject);
  });
}

function safeDecode(p) {
  try { return decodeURIComponent(p); } catch { return p; }
}

// 解析后的子路径必须仍在 baseDir 下（防 ../ 穿越）
function serveStatic(res, req, baseDir, rel) {
  const abs = path.resolve(baseDir, rel);
  const baseResolved = path.resolve(baseDir);
  if (!abs.startsWith(baseResolved + path.sep) && abs !== baseResolved) {
    res.writeHead(403);
    return res.end("forbidden");
  }
  return serveFile(res, abs, req);
}

function serveFile(res, abs, req) {
  if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) {
    res.writeHead(404);
    return res.end("not found");
  }
  const ext = path.extname(abs).toLowerCase();
  const mime = MIME[ext] || "application/octet-stream";
  const stat = fs.statSync(abs);
  const baseName = path.basename(abs);
  // 中文文件名需要 RFC 5987 编码才能让浏览器 a[download] 正确工作
  const dispositionName = encodeURIComponent(baseName);

  // 简单支持 Range（mp4 在线播放需要）
  const range = req?.headers?.range;
  if (range && (ext === ".mp4" || ext === ".mp3")) {
    const m = range.match(/bytes=(\d+)-(\d*)/);
    if (m) {
      const start = parseInt(m[1], 10);
      const end = m[2] ? parseInt(m[2], 10) : stat.size - 1;
      res.writeHead(206, {
        "Content-Type": mime,
        "Content-Length": end - start + 1,
        "Content-Range": `bytes ${start}-${end}/${stat.size}`,
        "Accept-Ranges": "bytes",
        "Content-Disposition": `inline; filename*=UTF-8''${dispositionName}`,
      });
      return fs.createReadStream(abs, { start, end }).pipe(res);
    }
  }

  res.writeHead(200, {
    "Content-Type": mime,
    "Content-Length": stat.size,
    "Accept-Ranges": "bytes",
    "Content-Disposition": `inline; filename*=UTF-8''${dispositionName}`,
  });
  fs.createReadStream(abs).pipe(res);
}
