# 部署文档

本项目是一个 Node.js + Playwright + FFmpeg + edge-tts 的本地分镜预览服务，HTTP 端口默认 `8787`。生成的 MP4 仅用于审片和沟通，真人口播/真实录屏仍需人工拍摄或录制。本文覆盖三种场景：

1. [本地开发跑起来](#1-本地开发)
2. [Linux 服务器部署](#2-linux-服务器部署ubuntu-2204)
3. [macOS 后台守护（launchd）](#3-macos-后台守护launchd)

附：[Nginx 反代](#4-nginx-反代域名--https)、[升级与回滚](#5-升级与回滚)、[故障排查](#6-故障排查)。

---

## 0. 环境依赖速查

| 组件 | 最低版本 | 用途 |
|---|---|---|
| Node.js | 18 LTS（推荐 20+） | server + 流水线 |
| Python 3 | 3.9+ | 跑 edge-tts |
| FFmpeg | 6+ | 录屏转 mp4、混音 |
| Playwright chromium | 内置自带 | 渲染 storyboard.html |
| edge-tts (pip) | 7.x | 配音 |

磁盘：单条 mp4 ~3.5MB + 临时 webm ~5MB；50 条 run 约 500MB。建议 ≥ 5GB 可用空间。
内存：playwright chromium 录屏峰值约 600MB，服务器 2GB 起步。
CPU：x264 编码耗 CPU；2 vCore 能跑，4 vCore 舒服。

---

## 1. 本地开发

只是要在本机跑通，5 分钟。

### 1.1 安装依赖

**macOS**:

```bash
# 系统级
brew install node ffmpeg python3

# 项目级
cd /path/to/video
npm install                    # 装 playwright
npx playwright install chromium
pip3 install --user edge-tts
```

**Ubuntu/Debian**：见第 2 节。

### 1.2 启动

```bash
node server.mjs
# 浏览器打开 http://localhost:8787/
```

### 1.3 验证

```bash
# 触发一条生成
curl -s -X POST http://localhost:8787/api/generate \
  -H 'Content-Type: application/json' \
  -d '{"audience":"亚马逊卖家","pain":"商品图制作太贵","platform":"Amazon","product_type":"便携榨汁杯","cta_action":"评论","count":1}'
# 等 ~90 秒后检查
ls output/runs/ | tail -1
```

`output/runs/<run-id>/jobs/<job-id>/storyboard.mp4` 出现即成功。该文件是分镜预览，不是可发布成片。

---

## 2. Linux 服务器部署（Ubuntu 22.04）

适合放到团队内部一台小机器上长期运行。

### 2.1 装系统依赖

```bash
# 基础
sudo apt update
sudo apt install -y curl git python3 python3-pip ffmpeg build-essential

# Node 20 (NodeSource 仓库)
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo bash -
sudo apt install -y nodejs

# Playwright chromium 在 Linux 还需要一堆运行时库
sudo apt install -y \
  libnss3 libnspr4 libatk1.0-0 libatk-bridge2.0-0 libcups2 \
  libdrm2 libxkbcommon0 libxcomposite1 libxdamage1 libxfixes3 \
  libxrandr2 libgbm1 libasound2 libpango-1.0-0 libcairo2

# 验证
node -v && python3 --version && ffmpeg -version | head -1
```

### 2.2 部署项目

```bash
# 选个目录
sudo mkdir -p /opt/video && sudo chown $USER /opt/video
cd /opt/video

# 复制代码（git clone 或 scp/rsync）
# 假设你用 rsync 从本地推上来：
# rsync -av --exclude node_modules --exclude output --exclude .git \
#   /path/to/video/ user@host:/opt/video/

# 安装依赖
npm install
npx playwright install chromium
pip3 install --user edge-tts

# 创建输出目录
mkdir -p output/runs
```

### 2.3 用 systemd 守护

```bash
sudo tee /etc/systemd/system/video-factory.service > /dev/null <<'EOF'
[Unit]
Description=AI 电商短视频分镜预览器
After=network.target

[Service]
Type=simple
User=ubuntu
WorkingDirectory=/opt/video
ExecStart=/usr/bin/node /opt/video/server.mjs
Restart=on-failure
RestartSec=5
# Playwright 在某些容器/裸机需要这个
Environment="PLAYWRIGHT_BROWSERS_PATH=/home/ubuntu/.cache/ms-playwright"
# Python edge-tts 安装到 --user 时的路径
Environment="PATH=/home/ubuntu/.local/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"
StandardOutput=append:/var/log/video-factory.log
StandardError=append:/var/log/video-factory.log

[Install]
WantedBy=multi-user.target
EOF

sudo touch /var/log/video-factory.log
sudo chown ubuntu /var/log/video-factory.log

sudo systemctl daemon-reload
sudo systemctl enable --now video-factory
sudo systemctl status video-factory
```

注意把 `User=ubuntu` 和路径里的 `ubuntu` 改成你实际的用户名。

### 2.4 验证

```bash
curl -s http://localhost:8787/api/runs   # 应返回 {"runs":[...]}
sudo journalctl -u video-factory -f      # 看实时日志
```

---

## 3. macOS 后台守护（launchd）

让 server 在 mac 重启后自动起来。

```bash
mkdir -p ~/Library/LaunchAgents
PLIST=~/Library/LaunchAgents/com.local.video-factory.plist

cat > "$PLIST" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key><string>com.local.video-factory</string>
  <key>WorkingDirectory</key><string>$PWD</string>
  <key>ProgramArguments</key>
  <array>
    <string>/opt/homebrew/bin/node</string>
    <string>$PWD/server.mjs</string>
  </array>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>StandardOutPath</key><string>$PWD/server.log</string>
  <key>StandardErrorPath</key><string>$PWD/server.log</string>
  <key>EnvironmentVariables</key>
  <dict>
    <key>PATH</key>
    <string>/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin</string>
  </dict>
</dict>
</plist>
EOF

launchctl load "$PLIST"
launchctl list | grep video-factory   # 第二列是 PID，正常会有数字
```

停止/卸载：

```bash
launchctl unload ~/Library/LaunchAgents/com.local.video-factory.plist
```

---

## 4. Nginx 反代（域名 + HTTPS）

只有要把服务暴露到公网时才需要。仅团队内网直接 `http://内网IP:8787` 即可。

### 4.1 Nginx 配置

```nginx
# /etc/nginx/sites-available/video-factory
server {
  listen 80;
  server_name video.example.com;

  # mp4 文件可能大，加大 buffer
  client_max_body_size 50m;
  proxy_buffering off;

  # 大文件下载/视频流允许长时间连接
  proxy_read_timeout 600s;
  proxy_send_timeout 600s;

  location / {
    proxy_pass http://127.0.0.1:8787;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/video-factory /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

### 4.2 HTTPS

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d video.example.com
```

证书自动续期已通过 cron 配好，不用管。

### 4.3 简单访问控制

放公网时务必加一层 Basic Auth，避免被陌生人薅资源：

```bash
sudo apt install -y apache2-utils
sudo htpasswd -c /etc/nginx/.htpasswd youname
```

在 location / 块里加：

```nginx
auth_basic "video-factory";
auth_basic_user_file /etc/nginx/.htpasswd;
```

reload nginx 即可。

---

## 5. 升级与回滚

代码本身没有持久状态（只有 `output/runs/` 是生成产物）。

### 升级

```bash
cd /opt/video
git pull                          # 或 rsync 新代码
npm install                       # 如果 package.json 变了
npx playwright install chromium   # 如果 playwright 升级了
sudo systemctl restart video-factory
```

### 回滚

```bash
git log --oneline -10
git checkout <commit>
sudo systemctl restart video-factory
```

### 清理旧 run（手动 / 定时）

```bash
# 保留最近 30 天，删旧的
find /opt/video/output/runs -maxdepth 1 -type d -name 'run-*' -mtime +30 -exec rm -rf {} +
```

加到 crontab 每天一次：

```cron
0 3 * * * find /opt/video/output/runs -maxdepth 1 -type d -name 'run-*' -mtime +30 -exec rm -rf {} +
```

---

## 5.5 前端环境自检（重要）

server 启动时会自动探测下列依赖：

| 依赖 | 是否必需 | 缺失后果 |
|---|---|---|
| `ffmpeg` / `ffprobe` | **必需** | 完全不能生成 mp4 |
| `playwright` npm 包 | **必需** | `import 'playwright'` 抛 MODULE_NOT_FOUND |
| `playwright chromium` 浏览器二进制 | **必需** | `chromium.launch()` 报 Executable doesn't exist |
| `python3 -m edge_tts` | 可选 | 只能选「静音」预览，其余配音选项会失败 |

探测结果通过 `GET /api/env` 暴露：

```bash
curl -s http://localhost:8787/api/env | python3 -m json.tool
```

返回结构：

```json
{
  "ok": false,
  "level": "error",            // ok | warn | error
  "checks": {
    "ffmpeg":     { "ok": true,  "version": "ffmpeg version 7.0" },
    "ffprobe":    { "ok": true,  "version": "ffprobe version 7.0" },
    "playwright": { "ok": true,  "version": "1.60.0" },
    "chromium":   { "ok": false, "error": "chromium 二进制不存在：..." },
    "edge_tts":   { "ok": true,  "version": "ok" }
  },
  "missing_required": ["chromium"],
  "missing_optional": [],
  "fixes": [
    { "tool": "chromium", "cmd": "npx playwright install chromium", "note": "约 ~150MB 下载" }
  ],
  "checked_at": "2026-05-13T..."
}
```

前端首页顶部 banner 行为：

- **`level: ok`** → banner 隐藏，正常生成
- **`level: warn`**（只缺 `edge_tts`） → 黄色 banner 提示「将自动降级为静音预览」，生成按钮可点
- **`level: error`**（缺 ffmpeg/ffprobe/playwright/chromium 任一） → 红色 banner，**生成按钮禁用**，列出每项缺失的修复命令并提供「复制全部命令」按钮

修好依赖后**刷新页面**即可重新探测。如果想强制刷新缓存的探测结果（例如装完 ffmpeg 不想重启 server），直接重启 server 最稳，或通过 `curl http://localhost:8787/api/env` 触发首次探测前重启。当前 server 在内存中缓存结果，无被动刷新机制。

---

## 6. 故障排查

### 服务起不来

```bash
# Linux
sudo journalctl -u video-factory -n 100 --no-pager
# macOS
tail -100 server.log
```

常见错误：

| 现象 | 原因 | 解决 |
|---|---|---|
| `Cannot find module 'playwright'` | 没跑 `npm install` | 在项目根 `npm install` |
| `Executable doesn't exist at ...chromium` | 没跑 `npx playwright install chromium` | 跑一下 |
| `python3 -m edge_tts: command not found` | edge-tts 没装 / PATH 不对 | `pip3 install --user edge-tts` + 检查 systemd 的 `PATH` 是否包含 `~/.local/bin`；静音预览可在 Web 里选择“静音” |
| `ffmpeg: command not found` | 没装 ffmpeg | `apt install ffmpeg` / `brew install ffmpeg` |

### 生成卡在 rendering 不动

```bash
# 看 job 日志
cat output/runs/<run-id>/jobs/<job-id>/log.txt
```

最常见是 Linux 缺 chromium 运行时库（见 2.1 那条 `apt install libnss3 ...`），日志里会有 `error while loading shared libraries`。

### mp4 在浏览器播不动 / 下载没反应

确认 server 版本含 URL 解码修复（`safeDecode` + `serveStatic`）。老版本会在中文 job_id 上 404。

```bash
# 测试是否会 404
curl -I 'http://localhost:8787/api/runs'
```

### 端口被占

```bash
lsof -ti :8787 | xargs -r kill
```

要换端口：当前 `server.mjs` 顶部 `const PORT = 8787;` 硬编码，改一下重启。

### 单条 mp4 评分 < 75

```bash
node tools/score.mjs output/runs/<run-id>/jobs/<job-id>/job.json
```

按扣分项调 `tools/lib/variations.mjs` 的词库；或读 `tools/refine-prompt.md` 走 LLM 润色。

---

## 7. 性能与成本要点

- **串行 vs 并行**：当前调度器串行处理 job。1080×1920 录屏单条 CPU 占满 ~60s，并发反而慢。要想加速，**降分辨率到 720×1280**（改 `tools/render-mp4.mjs` 里 `W,H` 和 `viewport`）能快 1.5×。
- **chromium 复用**：每条 job 都重启 browser，~3s 开销。要省时，把 `chromium.launch()` 提到 server 启动期常驻；改动量约 30 行，目前未必值得。
- **磁盘**：每条 mp4 ~3.5MB。50 条不到 200MB。Linux 用第 5 节那条 cron 清理即可。
- **edge-tts 速率限制**：免费但有软配额，**单机别超过 ~60 次/分钟**。N=5 的一次生成只发 35 个请求，远低于阈值。

---

## 8. 安全注意

- 别把 `8787` 暴露到公网不加认证（见 4.3）。
- `output/runs/` 里的 mp4 当前无授权直接可下载，公网环境同样要 Basic Auth 或加 token。
- edge-tts 是访问微软服务的，机器要能联外网；离线环境用第 2 步换成 `say`/`espeak` 或预录配音。
