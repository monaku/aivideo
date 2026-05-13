// 渲染 storyboard.html，从 job + job.theme 生成。
// 这是上游 generate-sample.mjs / generate-jobs.mjs 共用的纯函数。

const DEFAULT_THEME = {
  accent: "#ff5a36",
  accent2: "#ffd23f",
  brand_name: "商品图生成器",
  brand_initial: "A",
  product_file: "product.jpg",
  product_size: "1080×1080 · 2.4MB",
  cta_sub: "评论区 · 扣 1 · 私信送清单",
  platform_chips: [
    { label: "🛒 Amazon", on: true },
    { label: "🛍 Shopee" },
    { label: "🎵 TikTok Shop" },
    { label: "🌐 Temu" },
  ],
  cards: [
    { corner: "BEST", name: "Portable Blender", price: "$19.99", cls: "" },
    { corner: "NEW", name: "Mini Juicer USB", price: "$22.50", cls: "s2" },
    { corner: "", name: "场景图 · 户外", price: "$19.99", cls: "s3" },
    {
      corner: "PRO",
      name: "暗调质感版",
      price: "$25.00",
      cls: "s4",
      cornerStyle: "background:#ffd23f;color:#0b0f1a",
    },
  ],
  aplus: [
    { t1: "产品亮点", t2: "核心卖点一行<br/>核心卖点两行" },
    { t1: "使用场景", t2: "办公室、户外、旅行<br/>随时随地使用", cls: "s2" },
    { t1: "材质工艺", t2: "食品级材质<br/>通过权威认证", cls: "s3" },
  ],
};

export function renderStoryboardHtml(job) {
  const theme = { ...DEFAULT_THEME, ...(job.theme || {}) };
  const shotsJson = JSON.stringify(job.shots);
  const cardsJson = JSON.stringify(theme.cards);
  const aplusJson = JSON.stringify(theme.aplus);
  const chipsJson = JSON.stringify(theme.platform_chips);

  return `<!doctype html>
<html lang="zh">
<head>
<meta charset="utf-8" />
<title>${esc(job.title)} — 图文视频故事板</title>
<style>
  :root{
    --bg:#0b0f1a; --fg:#fff; --muted:#9aa3b2;
    --accent:${theme.accent}; --accent2:${theme.accent2}; --amazon:#ff9900;
  }
  *{box-sizing:border-box}
  html,body{margin:0;background:#1a1f2e;color:var(--fg);font-family:-apple-system,system-ui,"PingFang SC","Hiragino Sans GB",sans-serif}
  body{display:flex;flex-direction:column;align-items:center;justify-content:flex-start;gap:24px;padding:24px;min-height:100vh}
  h1{font-size:18px;margin:0;color:var(--muted);font-weight:500}
  .stage{position:relative;width:1080px;height:1920px;background:var(--bg);border-radius:48px;overflow:hidden;box-shadow:0 48px 160px rgba(0,0,0,.6);transform-origin:top center}
  body.embed{background:#000;padding:0;gap:0;justify-content:flex-start;align-items:flex-start;overflow:hidden}
  body.embed h1,body.embed .controls,body.embed .hint{display:none!important}
  body.embed .stage{border-radius:0;box-shadow:none;transform:none}
  body:not(.embed) .stage{transform:scale(0.32)}
  body:not(.embed){padding-bottom:680px}
  .hint{position:fixed;bottom:24px;color:var(--muted);font-size:12px}

  .scene{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;opacity:0;transition:opacity .3s ease;padding:96px}
  .scene.active{opacity:1}
  .progress{position:absolute;top:0;left:0;height:9px;background:linear-gradient(90deg,var(--accent),var(--accent2));width:0;z-index:10}
  .timer{position:absolute;top:36px;right:48px;font-size:36px;color:var(--muted);z-index:10;font-variant-numeric:tabular-nums;font-weight:500}
	  .badge{position:absolute;top:36px;left:48px;font-size:28px;padding:10px 24px;border-radius:999px;background:rgba(255,255,255,.14);color:#fff;text-transform:uppercase;letter-spacing:.16em;z-index:10;font-weight:600;backdrop-filter:blur(8px)}
	  .preview-mark{position:absolute;top:42px;left:50%;transform:translateX(-50%);font-size:26px;color:rgba(255,255,255,.72);z-index:12;background:rgba(0,0,0,.32);padding:8px 18px;border-radius:999px;letter-spacing:.04em}
	  .subtitle{position:absolute;left:0;right:0;bottom:180px;text-align:center;font-size:88px;font-weight:900;letter-spacing:.04em;padding:0 60px;color:#fff;
    text-shadow:-3px -3px 0 #000,3px -3px 0 #000,-3px 3px 0 #000,3px 3px 0 #000,0 8px 32px rgba(0,0,0,.9);z-index:10}

  .scene.talking_head{background:radial-gradient(120% 80% at 50% 30%,#3a4f7a,#0b0f1a)}
  .face-wrap{margin-top:180px;display:flex;flex-direction:column;align-items:center;gap:48px}
  .face{width:480px;height:480px;border-radius:50%;background:linear-gradient(135deg,#f4c79c,#d99c6e);display:flex;align-items:center;justify-content:center;box-shadow:0 32px 96px rgba(0,0,0,.5),inset 0 -40px 80px rgba(0,0,0,.2)}
  .face svg{width:280px;height:280px}
  .badge-tag{padding:16px 36px;border-radius:999px;background:rgba(255,90,54,.18);border:2px solid rgba(255,90,54,.5);color:#ffc4b5;font-size:36px;font-weight:600;letter-spacing:.06em}

  .scene.screen_record{background:linear-gradient(180deg,#11151f,#0a0d15);padding:80px 60px}
  .browser{background:#fff;color:#1a1f2e;border-radius:28px;width:100%;height:78%;margin-top:140px;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 40px 100px rgba(0,0,0,.5)}
  .browser .titlebar{display:flex;align-items:center;gap:14px;padding:24px 32px;border-bottom:1px solid #eef0f5;background:#f8f9fc}
  .dot{width:20px;height:20px;border-radius:50%}
  .dot.r{background:#ff5f57} .dot.y{background:#febc2e} .dot.g{background:#28c840}
  .browser .url{flex:1;background:#eef0f5;padding:14px 24px;border-radius:12px;color:#666;font-size:24px;margin-left:20px}
  .browser .toolbar{display:flex;align-items:center;gap:16px;padding:28px 40px;border-bottom:1px solid #eef0f5}
  .logo{width:48px;height:48px;border-radius:12px;background:linear-gradient(135deg,var(--accent),var(--accent2));display:flex;align-items:center;justify-content:center;color:#fff;font-weight:900;font-size:24px}
  .brand{font-size:30px;font-weight:800;color:#1a1f2e}
  .browser .body{flex:1;padding:48px;display:flex;flex-direction:column;gap:32px}
  .section-title{font-size:28px;font-weight:700;color:#1a1f2e}
  .row{display:flex;gap:16px;flex-wrap:wrap}
  .chip{padding:18px 36px;border-radius:14px;background:#eef0f5;font-size:28px;color:#1a1f2e;font-weight:500;display:flex;align-items:center;gap:12px}
  .chip.on{background:linear-gradient(135deg,var(--accent),var(--accent2));color:#fff;font-weight:700;box-shadow:0 8px 24px rgba(0,0,0,.2)}
  .drop{flex:1;border:4px dashed #cfd4e0;border-radius:24px;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#9aa3b2;font-size:36px;gap:24px;background:#fafbfd;min-height:480px}
  .drop .arrow{font-size:120px;line-height:1}
  .drop .file{display:flex;align-items:center;gap:24px;padding:32px 48px;background:#fff;border-radius:20px;box-shadow:0 12px 40px rgba(0,0,0,.08);color:#1a1f2e;font-size:30px;font-weight:600}
  .file .thumb{width:96px;height:96px;border-radius:14px;background:linear-gradient(135deg,var(--accent),var(--accent2));display:flex;align-items:center;justify-content:center;color:#fff;font-weight:900;font-size:24px}
  .cta-btn{margin-top:auto;padding:32px;background:linear-gradient(90deg,var(--accent),var(--accent2));border-radius:20px;text-align:center;font-size:38px;color:#fff;font-weight:800;letter-spacing:.06em;box-shadow:0 16px 40px rgba(0,0,0,.2)}

  .scene.result_card{background:linear-gradient(180deg,#1a1f2e,#0b0f1a);padding:80px 60px}
  .grid{display:grid;grid-template-columns:1fr 1fr;gap:32px;width:100%;margin-top:140px}
  .pcard{position:relative;aspect-ratio:.78;border-radius:24px;background:#fff;display:flex;flex-direction:column;align-items:center;color:#1a1f2e;padding:32px;text-align:center;box-shadow:0 24px 64px rgba(0,0,0,.4);overflow:hidden}
  .pcard .corner{position:absolute;top:18px;left:18px;padding:8px 18px;border-radius:8px;background:#ff9900;color:#fff;font-size:22px;font-weight:800;letter-spacing:.06em}
  .pcard .blob{width:64%;aspect-ratio:1;border-radius:50%;background:linear-gradient(135deg,var(--accent),var(--accent2));margin:20px 0;box-shadow:0 12px 36px rgba(0,0,0,.15)}
  .pcard .name{font-size:30px;font-weight:700;line-height:1.2;margin-bottom:8px}
  .pcard .stars{color:#ff9900;font-size:28px;margin:8px 0}
  .pcard .price{color:#b12704;font-size:42px;font-weight:900;margin-top:auto}
  .pcard.s2 .blob{background:linear-gradient(135deg,#3ddc84,#1a8c52)}
  .pcard.s3 .blob{background:linear-gradient(135deg,#ffd23f,#ff5a36);transform:rotate(15deg)}
  .pcard.s4{background:#0f1320;color:#fff}
  .pcard.s4 .blob{background:linear-gradient(135deg,#e6e8f0,#9aa3b2)}
  .pcard.s4 .price{color:#ffd23f}

  .aplus{display:flex;flex-direction:column;gap:32px;width:100%;margin-top:120px;height:80%}
  .aplus .sec{background:#fff;border-radius:24px;padding:48px;display:flex;align-items:center;gap:36px;color:#1a1f2e;box-shadow:0 16px 48px rgba(0,0,0,.3)}
  .aplus .sec .ico{width:140px;height:140px;border-radius:24px;flex-shrink:0;background:linear-gradient(135deg,var(--accent),var(--accent2))}
  .aplus .sec.s2 .ico{background:linear-gradient(135deg,#3ddc84,#1a8c52)}
  .aplus .sec.s3 .ico{background:linear-gradient(135deg,#3a4f7a,#1a1f2e)}
  .aplus .sec .t1{font-size:38px;font-weight:800;margin-bottom:8px}
  .aplus .sec .t2{font-size:24px;color:#666;line-height:1.4}

  .scene.cta_card{background:linear-gradient(135deg,var(--accent) 0%,var(--accent2) 100%);color:#0b0f1a}
  .scene.cta_card::before{content:"";position:absolute;width:800px;height:800px;border-radius:50%;background:rgba(255,255,255,.18);top:-200px;right:-200px}
  .scene.cta_card::after{content:"";position:absolute;width:600px;height:600px;border-radius:50%;background:rgba(0,0,0,.08);bottom:-100px;left:-150px}
  .cta-big{font-size:160px;font-weight:900;text-align:center;line-height:1;letter-spacing:.04em;text-shadow:0 8px 32px rgba(0,0,0,.15);z-index:5}
  .cta-sub{font-size:48px;margin-top:48px;font-weight:700;z-index:5;padding:24px 60px;background:rgba(0,0,0,.18);border-radius:999px;color:#fff;letter-spacing:.1em}

  .controls{display:flex;gap:12px}
  button{padding:12px 24px;border-radius:10px;border:0;background:#2a3142;color:#fff;cursor:pointer;font-size:14px;font-weight:500}
  button:hover{background:#3a4256}
</style>
</head>
<body>
<h1>${esc(job.title)} · ${job.duration_sec}s · ${job.shots.length} shots · 1080×1920</h1>
	<div class="stage" id="stage">
	  <div class="progress" id="progress"></div>
	  <div class="timer" id="timer">0.0s</div>
	  <div class="preview-mark">分镜预览 · 真人/录屏需实拍</div>
	</div>
<div class="controls">
  <button id="play">▶ 播放</button>
  <button id="pause">⏸ 暂停</button>
  <button id="restart">↻ 重播</button>
</div>
<div class="hint">交互模式按 32% 缩放预览；录制时舞台原始尺寸 1080×1920</div>

<script>
const SHOTS = ${shotsJson};
const CARDS = ${cardsJson};
const APLUS = ${aplusJson};
const CHIPS = ${chipsJson};
const BRAND = ${JSON.stringify({ name: theme.brand_name, init: theme.brand_initial, file: theme.product_file, size: theme.product_size, cta_sub: theme.cta_sub })};
const DURATION = ${job.duration_sec};
const stage = document.getElementById('stage');
const progress = document.getElementById('progress');
const timer = document.getElementById('timer');

const scenes = SHOTS.map((s, i) => {
  const el = document.createElement('div');
  el.className = 'scene ' + s.type;
  el.dataset.index = i;
  el.innerHTML = sceneInner(s);
  stage.appendChild(el);
  return el;
});

function sceneInner(s){
  const badge = '<div class="badge">' + s.type.replace('_',' ') + '</div>';
  const sub = '<div class="subtitle">' + esc(s.subtitle) + '</div>';
  let body = '';
  if (s.type === 'talking_head') body = talkingHead(s);
  else if (s.type === 'screen_record') body = screenRecord(s);
  else if (s.type === 'result_card') body = resultCard(s);
  else if (s.type === 'cta_card') body = ctaCard(s);
  return badge + body + sub;
}

function talkingHead(s){
  const tag = s.purpose === 'hook' ? '电商人 · 真实分享' : '问题在哪？';
  return '<div class="face-wrap">'
    + '<div class="face"><svg viewBox="0 0 64 64" fill="#3a4f7a"><circle cx="32" cy="24" r="14"/><path d="M8 64 C 8 44 56 44 56 64 Z"/></svg></div>'
    + '<div class="badge-tag">' + tag + '</div>'
    + '</div>';
}

function screenRecord(s){
  const isStyle = s.subtitle.includes('风格') || s.subtitle.includes('选');
  if (isStyle) {
    const chipsHtml = CHIPS.map(c => '<div class="chip' + (c.on ? ' on' : '') + '">' + esc(c.label) + '</div>').join('');
    return '<div class="browser">'
      + browserHead()
      + '<div class="body">'
        + '<div class="section-title">选择平台风格</div>'
        + '<div class="row">' + chipsHtml + '</div>'
        + '<div class="section-title" style="margin-top:24px">已上传产品</div>'
        + '<div class="drop" style="min-height:360px"><div class="file"><div class="thumb">JPG</div><div><div>' + esc(BRAND.file) + '</div><div style="font-size:22px;color:#9aa3b2;margin-top:8px">' + esc(BRAND.size) + '</div></div></div></div>'
        + '<div class="cta-btn">✨ 开始生成（约 5 秒）</div>'
      + '</div>'
    + '</div>';
  }
  return '<div class="browser">'
    + browserHead()
    + '<div class="body">'
      + '<div class="section-title">上传你的产品照片</div>'
      + '<div class="drop"><div class="arrow">⬆</div><div>拖入或点击上传</div><div style="font-size:22px">支持 JPG / PNG · 最大 10MB</div></div>'
    + '</div>'
  + '</div>';
}
function browserHead(){
  return '<div class="titlebar"><span class="dot r"></span><span class="dot y"></span><span class="dot g"></span><span class="url">image.ai/generate</span></div>'
    + '<div class="toolbar"><div class="logo">' + esc(BRAND.init) + '</div><div class="brand">' + esc(BRAND.name) + '</div></div>';
}

function resultCard(s){
  const isDetail = s.subtitle.includes('详情') || s.subtitle.includes('A+');
  if (isDetail) {
    return '<div class="aplus">' + APLUS.map(a =>
      '<div class="sec ' + (a.cls||'') + '"><div class="ico"></div><div><div class="t1">' + esc(a.t1) + '</div><div class="t2">' + a.t2 + '</div></div></div>'
    ).join('') + '</div>';
  }
  return '<div class="grid">' + CARDS.map(c =>
    '<div class="pcard ' + (c.cls||'') + '">'
    + (c.corner ? '<div class="corner" style="' + (c.cornerStyle||'') + '">' + esc(c.corner) + '</div>' : '')
    + '<div class="blob"></div>'
    + '<div class="name">' + esc(c.name) + '</div>'
    + '<div class="stars">★★★★★</div>'
    + '<div class="price">' + esc(c.price) + '</div>'
    + '</div>'
  ).join('') + '</div>';
}

function ctaCard(s){
  return '<div class="cta-big">' + esc(s.subtitle) + '</div>'
    + '<div class="cta-sub">' + esc(BRAND.cta_sub) + '</div>';
}

function esc(s){return String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));}

let t0 = null, paused = false, pausedAt = 0, raf = null;
function tick(now){
  if (!t0) t0 = now;
  if (paused){ raf = requestAnimationFrame(tick); return; }
  const elapsed = (now - t0) / 1000 + pausedAt;
  if (elapsed >= DURATION){ render(DURATION); return; }
  render(elapsed);
  raf = requestAnimationFrame(tick);
}
function render(t){
  timer.textContent = t.toFixed(1) + 's / ' + DURATION + 's';
  progress.style.width = (t / DURATION * 100) + '%';
  const idx = SHOTS.findIndex(s => t >= s.start_sec && t < s.end_sec);
  const active = idx === -1 ? SHOTS.length - 1 : idx;
  scenes.forEach((el, i) => el.classList.toggle('active', i === active));
}
function play(){ paused = false; if (!raf) raf = requestAnimationFrame(tick); }
function pause(){ paused = true; }
function restart(){ cancelAnimationFrame(raf); raf=null; t0=null; pausedAt=0; paused=false; render(0); play(); }

document.getElementById('play').onclick = play;
document.getElementById('pause').onclick = pause;
document.getElementById('restart').onclick = restart;

if (location.hash === '#embed') document.body.classList.add('embed');

render(0);
play();
</script>
</body>
</html>`;
}

function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}
