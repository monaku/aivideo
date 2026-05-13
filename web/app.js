// 前端逻辑：提交参数 → 启动 run → 轮询状态 → 渲染视频列表

const form = document.getElementById("form");
const submitBtn = document.getElementById("submit-btn");
const jobsEl = document.getElementById("jobs");
const historyEl = document.getElementById("history");

let pollTimer = null;
let currentRunId = null;

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const fd = new FormData(form);
  const payload = Object.fromEntries(fd.entries());

  submitBtn.disabled = true;
  submitBtn.textContent = "⏳ 提交中...";
  jobsEl.innerHTML = `<div class="empty">提交中...</div>`;

  try {
    const r = await fetch("/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const data = await r.json();
    currentRunId = data.run_id;
    startPolling(data.run_id);
    refreshHistory();
  } catch (err) {
    jobsEl.innerHTML = `<div class="empty" style="color:var(--err)">提交失败：${esc(String(err))}</div>`;
    submitBtn.disabled = false;
    submitBtn.textContent = "▶ 开始生成预览";
  }
});

function startPolling(runId) {
  if (pollTimer) clearInterval(pollTimer);
  pollOnce(runId);
  pollTimer = setInterval(() => pollOnce(runId), 2000);
}

async function pollOnce(runId) {
  try {
    const r = await fetch(`/api/runs/${runId}`);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const data = await r.json();
    renderJobs(data);
    // 全部完成则停止轮询并恢复按钮
    if (data.jobs.every((j) => j.status === "done" || j.stage === "error")) {
      clearInterval(pollTimer);
      pollTimer = null;
      submitBtn.disabled = false;
      submitBtn.textContent = "▶ 再生成一批预览";
    }
  } catch (err) {
    console.error(err);
  }
}

function renderJobs(run) {
  jobsEl.innerHTML = run.jobs
    .map((j, i) => {
      const stage = j.stage || "pending";
      const progress = j.progress || 0;
      const stageLabel = stageText(stage);
      const score = j.score;
      const scoreCls = score == null ? "" : score >= 75 ? "" : score >= 60 ? "warn" : "bad";
      const mp4 = j.mp4_url;
      return `
        <div class="job">
          <div class="job-head">
            <div class="job-title">#${i + 1} ${esc(j.title || j.job_id)}</div>
            <div class="job-stage ${stage}">${esc(stageLabel)}</div>
          </div>
          <div class="job-hook">钩子字幕：${esc(j.hook_subtitle || "")}</div>
          <div class="bar"><div style="width:${progress}%"></div></div>
          ${mp4 ? `
            <div class="job-result">
              <video src="${mp4}" controls preload="metadata"></video>
              <div class="job-actions">
                <a class="btn btn-primary" href="${mp4}" target="_blank" rel="noopener">▶ 大屏播放</a>
                <a class="btn" href="${mp4}" download="${esc(j.job_id)}.mp4">⬇ 下载预览 mp4</a>
                ${score != null ? `<div class="score ${scoreCls}">评分 ${score}/100</div>` : ""}
              </div>
            </div>
          ` : ""}
          <div class="job-id">${esc(j.job_id)}</div>
        </div>
      `;
    })
    .join("");
}

function stageText(stage) {
  return {
    pending: "排队中",
    tts: "配音生成中",
    tts_done: "配音完成",
    tts_skipped: "静音预览",
    rendering: "录制 1080p 中",
    render_done: "渲染完成",
    scoring: "评分中",
    done: "✓ 完成",
    error: "✗ 失败",
  }[stage] || stage;
}

async function refreshHistory() {
  try {
    const r = await fetch("/api/runs");
    const data = await r.json();
    historyEl.innerHTML = data.runs
      .map((id) => `<span class="chip" data-run="${id}">${id}</span>`)
      .join("") || `<span class="hint" style="color:var(--muted)">暂无历史</span>`;
    historyEl.querySelectorAll(".chip").forEach((el) => {
      el.onclick = () => {
        currentRunId = el.dataset.run;
        startPolling(el.dataset.run);
      };
    });
  } catch (e) {}
}

function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}

refreshHistory();
