const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const tiktok = require('tiktok-live-connector');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

let activeConnection = null;
let currentUsername = null;

app.get('/', (req, res) => {
  res.send(`<!DOCTYPE html>
<html lang="ar">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
<title>Knife Ball Live</title>
<style>
  * { box-sizing: border-box; user-select: none; -webkit-tap-highlight-color: transparent; }
  html, body { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; background: #08120c; font-family: 'Arial Black', Impact, sans-serif; }
  #gameWrap { position: relative; width: 100vw; height: 100vh; max-width: 520px; margin: 0 auto; overflow: hidden; background: #1a331c; box-shadow: 0 0 40px rgba(0,0,0,0.8); }
  canvas { width: 100%; height: 100%; display: block; }
  .top-controls { position: absolute; top: 10px; right: 10px; display: flex; gap: 8px; z-index: 20; }
  .round-btn { width: 38px; height: 38px; border-radius: 50%; background: rgba(0,0,0,0.65); border: 1px solid rgba(255,255,255,0.25); color: #fff; display: flex; align-items: center; justify-content: center; font-size: 16px; cursor: pointer; }
  .hud-center { position: absolute; top: 42px; left: 50%; transform: translateX(-50%); text-align: center; z-index: 15; width: 62%; pointer-events: none; }
  #scoreText { font-size: 52px; color: #fff; -webkit-text-stroke: 5px #1c1411; paint-order: stroke fill; line-height: 1; letter-spacing: 1px; text-shadow: 0 4px 0 rgba(0,0,0,0.4); }
  .progress-row { display: flex; align-items: center; gap: 8px; margin-top: 6px; justify-content: center; }
  .progress-bar { flex: 1; height: 10px; background: #261c29; border-radius: 8px; border: 1.5px solid #3a2a3e; overflow: hidden; }
  #progressFill { width: 2%; height: 100%; background: linear-gradient(90deg, #ff512f, #dd2476); transition: width 0.2s; }
  #goalText { color: #fff; font-size: 16px; -webkit-text-stroke: 3px #1c1411; paint-order: stroke fill; }
  .knife-dots { display: flex; justify-content: center; gap: 10px; margin-top: 6px; }
  .k-dot { width: 36px; height: 8px; border-radius: 4px; background: rgba(255,255,255,0.85); border: 1px solid #222; transform: skewX(-25deg); }
  .k-dot.used { background: rgba(120,120,120,0.4); }
  .wins-badge { position: absolute; top: 42px; right: 12px; width: 68px; height: 68px; background: linear-gradient(180deg, #b52626, #7e1313); border: 3px solid #f5b942; border-radius: 14px; display: flex; flex-direction: column; align-items: center; justify-content: center; color: #fff; z-index: 15; box-shadow: 0 4px 10px rgba(0,0,0,0.45); }
  #winsNum { font-size: 26px; line-height: 1; }
  .wins-label { font-size: 11px; font-family: Arial, sans-serif; font-weight: bold; }
  #connectBtn { position: absolute; top: 118px; right: 12px; z-index: 25; background: linear-gradient(135deg, #00f2fe, #fe0979); color: #fff; border: 2px solid #fff; border-radius: 12px; padding: 8px 10px; font-size: 12px; font-weight: bold; cursor: pointer; box-shadow: 0 4px 12px rgba(0,0,0,0.5); }
  #statusPill { position: absolute; top: 162px; right: 12px; z-index: 25; background: rgba(0,0,0,0.7); color: #9eff9e; font-size: 10px; padding: 4px 8px; border-radius: 8px; font-family: monospace; max-width: 120px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .rewards-board { position: absolute; right: 8px; top: 195px; bottom: 42px; width: 108px; display: flex; flex-direction: column; justify-content: space-between; z-index: 12; pointer-events: none; }
  .reward-item { display: flex; align-items: center; justify-content: space-between; font-size: 11px; font-family: Arial, sans-serif; font-weight: 900; color: #fff; text-shadow: 0 1px 3px #000; background: rgba(0,0,0,0.22); padding: 1px 4px; border-radius: 6px; }
  .val-plus { color: #fff; }
  .val-minus { color: #ffb3b3; }
  .win-tag { background: rgba(210, 160, 70, 0.85); padding: 1px 5px; border-radius: 5px; color: #fff; font-size: 10px; }
  .lose-tag { background: rgba(90, 130, 190, 0.9); padding: 1px 5px; border-radius: 5px; color: #fff; font-size: 10px; }
  .modal { position: absolute; inset: 0; background: rgba(0,0,0,0.78); z-index: 100; display: none; align-items: center; justify-content: center; padding: 16px; }
  .modal.open { display: flex; }
  .modal-box { background: #17221b; border: 2px solid #2ecc71; border-radius: 16px; padding: 18px; width: 100%; max-width: 360px; color: #fff; font-family: Arial, sans-serif; direction: rtl; }
  .modal-box h3 { margin: 0 0 10px; color: #2ecc71; font-size: 18px; text-align: center; }
  .modal-box input { width: 100%; padding: 10px; border-radius: 8px; border: 1px solid #445; background: #0d1410; color: #fff; font-size: 15px; margin-bottom: 10px; direction: ltr; text-align: left; }
  .modal-box button { width: 100%; padding: 11px; border: none; border-radius: 8px; background: linear-gradient(90deg, #fe0979, #00f2fe); color: #fff; font-weight: bold; font-size: 15px; cursor: pointer; margin-bottom: 8px; }
  .modal-box .close-btn { background: #444; }
  .hint { font-size: 11px; color: #aaa; text-align: center; line-height: 1.4; }
</style>
</head>
<body>
<div id="gameWrap">
  <canvas id="gameCanvas"></canvas>
  <div class="top-controls">
    <div class="round-btn">▦</div>
    <div class="round-btn" id="pauseBtn">❚❚</div>
    <div class="round-btn" id="resetBtn">✕</div>
  </div>
  <div class="hud-center">
    <div id="scoreText">28</div>
    <div class="progress-row">
      <div class="progress-bar"><div id="progressFill"></div></div>
      <div id="goalText">10,000</div>
    </div>
    <div class="knife-dots">
      <div class="k-dot"></div>
      <div class="k-dot used"></div>
      <div class="k-dot used"></div>
    </div>
  </div>
  <div class="wins-badge">
    <div id="winsNum">0</div>
    <div class="wins-label">Wins</div>
  </div>
  <button id="connectBtn">🔗 ربط تيك توك</button>
  <div id="statusPill">Offline</div>
  <div class="rewards-board">
    <div class="reward-item"><span>❤️x20</span><span class="val-plus">+20</span></div>
    <div class="reward-item"><span>🌹</span><span class="val-plus">+100</span></div>
    <div class="reward-item"><span>🧸</span><span class="val-plus">+500</span></div>
    <div class="reward-item"><span>🌺</span><span class="val-plus">+1,000</span></div>
    <div class="reward-item"><span>🍰</span><span class="val-plus">+2,000</span></div>
    <div class="reward-item"><span>🍩</span><span class="val-plus">+3,000</span></div>
    <div class="reward-item"><span>💎</span><span class="val-plus">+5,000</span></div>
    <div class="reward-item"><span>🎁</span><span class="win-tag">+1 WIN</span></div>
    <div class="reward-item"><span>🟢</span><span class="val-minus">-50</span></div>
    <div class="reward-item"><span>💜</span><span class="val-minus">-100</span></div>
    <div class="reward-item"><span>😡</span><span class="val-minus">-500</span></div>
    <div class="reward-item"><span>🤬</span><span class="val-minus">-1,000</span></div>
    <div class="reward-item"><span>👻</span><span class="val-minus">-2,000</span></div>
    <div class="reward-item"><span>🐌</span><span class="val-minus">-3,000</span></div>
    <div class="reward-item"><span>🪖</span><span class="val-minus">-5,000</span></div>
    <div class="reward-item"><span>💥</span><span class="lose-tag">-1 WIN</span></div>
  </div>
</div>

<div class="modal" id="tiktokModal">
  <div class="modal-box">
    <h3>ربط بث تيك توك المباشر</h3>
    <input type="text" id="ttUserInput" placeholder="@username أو اسم الحساب" />
    <input type="text" id="ttApiKeyInput" placeholder="EulerStream API Key (اختياري)" />
    <button id="doConnectBtn">اتصال الآن / Connect Live</button>
    <button id="testGiftBtn" style="background:#2ecc71;">تجربة هدية سريعة (+500)</button>
    <button class="close-btn" id="closeModalBtn">إغلاق</button>
    <div class="hint">اكتب يوزر حساب تيك توك الي بدك تربطه، اضغط اتصال، وابدأ البث المباشر.</div>
  </div>
</div>

<script src="/socket.io/socket.io.js"></script>
<script>
const socket = io();
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
let W = 0, H = 0;

function resize() {
  const rect = canvas.parentElement.getBoundingClientRect();
  W = canvas.width = rect.width;
  H = canvas.height = rect.height;
}
window.addEventListener('resize', resize);
resize();

let score = 28;
let wins = 0;
let goal = 10000;
let paused = false;

const bambooX = () => W * 0.23;
const bambooW = () => W * 0.14;

const ball = { x: 0, y: 0, r: 30, vy: 1.4, minY: 0, maxY: 0 };
let flyingKnives = [];
let stuckKnives = [];
let stackCount = 8;

function initPositions() {
  ball.r = Math.max(26, W * 0.075);
  ball.x = W * 0.45;
  ball.minY = H * 0.25;
  ball.maxY = H * 0.56;
  if (!ball.y) ball.y = ball.minY + 40;
}
initPositions();
window.addEventListener('resize', initPositions);

function drawBamboo() {
  const bx = bambooX();
  const bw = bambooW();
  const grad = ctx.createLinearGradient(bx - bw/2, 0, bx + bw/2, 0);
  grad.addColorStop(0, '#5cc42b');
  grad.addColorStop(0.5, '#8be84a');
  grad.addColorStop(1, '#3f941c');
  ctx.fillStyle = grad;
  ctx.fillRect(bx - bw/2, 0, bw, H);

  const segH = H / 5.5;
  ctx.strokeStyle = '#2f7312';
  ctx.lineWidth = 4;
  for (let i = 1; i < 7; i++) {
    const y = i * segH;
    ctx.beginPath();
    ctx.moveTo(bx - bw/2 - 4, y);
    ctx.lineTo(bx + bw/2 + 4, y);
    ctx.stroke();
  }
  ctx.fillStyle = '#4eb824';
  const leafYs = [H*0.08, H*0.33, H*0.58, H*0.82];
  leafYs.forEach((ly) => {
    ctx.beginPath();
    ctx.moveTo(bx + bw/2, ly);
    ctx.quadraticCurveTo(bx + bw/2 + 42, ly - 18, bx + bw/2 + 58, ly - 4);
    ctx.quadraticCurveTo(bx + bw/2 + 26, ly + 4, bx + bw/2, ly + 8);
    ctx.fill();
  });
}

function drawBall() {
  ctx.save();
  ctx.translate(ball.x, ball.y);
  ctx.beginPath();
  ctx.arc(0, 0, ball.r + 2, 0, Math.PI * 2);
  ctx.fillStyle = '#e62e2e';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -ball.r * 0.15, ball.r, Math.PI * 1.08, Math.PI * 1.92);
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(-ball.r*0.28, -ball.r*0.05, ball.r*0.22, 0, Math.PI*2); ctx.fill();
  ctx.beginPath(); ctx.arc(ball.r*0.28, -ball.r*0.05, ball.r*0.22, 0, Math.PI*2); ctx.fill();
  ctx.fillStyle = '#111';
  ctx.beginPath(); ctx.arc(-ball.r*0.25, -ball.r*0.05, ball.r*0.11, 0, Math.PI*2); ctx.fill();
  ctx.beginPath(); ctx.arc(ball.r*0.31, -ball.r*0.05, ball.r*0.11, 0, Math.PI*2); ctx.fill();
  ctx.beginPath();
  ctx.arc(0, ball.r*0.12, ball.r*0.34, 0.15*Math.PI, 0.85*Math.PI);
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = '#3a0808';
  ctx.stroke();
  ctx.restore();
}

function drawKnife(x, y, angle = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const totalLen = 96;
  ctx.beginPath();
  ctx.moveTo(-totalLen, 0);
  ctx.lineTo(-totalLen + 44, -7);
  ctx.lineTo(-totalLen + 44, 7);
  ctx.closePath();
  ctx.fillStyle = '#d7e0ea';
  ctx.fill();
  ctx.strokeStyle = '#7b8a9c';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  const handleStart = -totalLen + 44;
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#d92b2b' : '#f4f4f4';
    ctx.fillRect(handleStart + i * 8, -6, 8, 12);
  }
  ctx.beginPath();
  ctx.arc(handleStart + 38, 0, 7, 0, Math.PI * 2);
  ctx.strokeStyle = '#b8c4d0';
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.restore();
}

function drawStack() {
  const baseX = W * 0.31;
  const startY = H * 0.68;
  const gapY = 48;
  for (let i = 0; i < Math.min(stackCount, 8); i++) {
    drawKnife(baseX, startY - i * gapY, 0);
  }
}

function throwKnife() {
  if (paused) return;
  flyingKnives.push({ x: W * 0.34, y: H * 0.52, vx: -14 });
}

canvas.addEventListener('pointerdown', () => throwKnife());

function applyReward(deltaScore, deltaWin) {
  score = Math.max(0, score + deltaScore);
  wins = Math.max(0, wins + deltaWin);
  updateHUD();
  throwKnife();
}

function updateHUD() {
  document.getElementById('scoreText').textContent = score;
  document.getElementById('winsNum').textContent = wins;
  const pct = Math.min(100, Math.max(2, (score / goal) * 100));
  document.getElementById('progressFill').style.width = pct + '%';
}

function loop() {
  requestAnimationFrame(loop);
  if (paused) return;

  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#a8c77b');
  bg.addColorStop(0.45, '#6b9657');
  bg.addColorStop(1, '#2f4f27');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  drawBamboo();
  ball.y += ball.vy;
  if (ball.y > ball.maxY || ball.y < ball.minY) ball.vy *= -1;

  ctx.fillStyle = 'rgba(25, 48, 22, 0.55)';
  ctx.fillRect(0, H * 0.72, W, H * 0.28);

  drawStack();
  drawBall();

  for (let i = flyingKnives.length - 1; i >= 0; i--) {
    const k = flyingKnives[i];
    k.x += k.vx;
    drawKnife(k.x, k.y, 0);

    const dist = Math.hypot(k.x - ball.x, k.y - ball.y);
    if (dist < ball.r + 16) {
      flyingKnives.splice(i, 1);
      score += 100;
      ball.vy = (Math.random() > 0.5 ? 1 : -1) * (1.6 + Math.random() * 0.8);
      updateHUD();
      continue;
    }

    if (k.x <= bambooX() + bambooW() / 2 + 15) {
      stuckKnives.push({ x: bambooX() + bambooW() / 2 + 45, y: k.y });
      flyingKnives.splice(i, 1);
      if (stuckKnives.length > 7) stuckKnives.shift();
    }
  }
  stuckKnives.forEach(sk => drawKnife(sk.x, sk.y, 0));
}

updateHUD();
loop();

const modal = document.getElementById('tiktokModal');
document.getElementById('connectBtn').onclick = () => modal.classList.add('open');
document.getElementById('closeModalBtn').onclick = () => modal.classList.remove('open');
document.getElementById('resetBtn').onclick = () => { score = 0; wins = 0; updateHUD(); };
document.getElementById('pauseBtn').onclick = () => { paused = !paused; };

document.getElementById('doConnectBtn').onclick = () => {
  const username = document.getElementById('ttUserInput').value.trim().replace('@', '');
  const apiKey = document.getElementById('ttApiKeyInput').value.trim();
  if (!username) return alert('اكتب اسم حساب تيك توك أولاً');
  document.getElementById('statusPill').textContent = 'Connecting...';
  socket.emit('connect_tiktok', { username, apiKey });
  modal.classList.remove('open');
};

document.getElementById('testGiftBtn').onclick = () => {
  applyReward(500, 0);
  modal.classList.remove('open');
};

socket.on('tiktok_status', (data) => {
  document.getElementById('statusPill').textContent = data.connected ? ('LIVE: @' + data.username) : 'Offline';
  if (!data.connected && data.error) alert('خطأ الاتصال: ' + data.error);
});

socket.on('tiktok_gift', (data) => {
  const map = {
    'Rose': [100, 0],
    'TikTok': [20, 0],
    'Heart': [20, 0],
    'Finger Heart': [20, 0],
    'Ice Cream': [500, 0],
    'Donut': [3000, 0],
    'Money gun': [2000, 0],
    'Galaxy': [5000, 0],
    'Universe': [5000, 1]
  };
  const [ds, dw] = map[data.giftName] || [500, 0];
  applyReward(ds, dw);
});

socket.on('tiktok_comment', (data) => {
  if (data.comment && data.comment.toLowerCase().includes('throw')) {
    throwKnife();
  }
});
</script>
</body>
</html>`);
});

io.on('connection', (socket) => {
  socket.on('connect_tiktok', async ({ username, apiKey }) => {
    try {
      if (activeConnection) {
        try { activeConnection.disconnect(); } catch (e) {}
        activeConnection = null;
      }
      const Connector = tiktok.WebcastPushConnection || tiktok.TikTokLiveConnection;
      const opts = { processInitialData: false, enableExtendedGiftInfo: true };
      if (apiKey) opts.apiKey = apiKey;

      activeConnection = new Connector(username, opts);

      activeConnection.on('gift', (data) => {
        io.emit('tiktok_gift', {
          username: data.uniqueId,
          giftName: data.giftName || data.giftId
        });
      });

      activeConnection.on('chat', (data) => {
        io.emit('tiktok_comment', {
          username: data.uniqueId,
          comment: data.comment
        });
      });

      await activeConnection.connect();
      currentUsername = username;
      io.emit('tiktok_status', { connected: true, username });
    } catch (err) {
      io.emit('tiktok_status', { connected: false, error: err.message || 'Connection failed' });
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log('Knife Ball Live running on port ' + PORT);
});
