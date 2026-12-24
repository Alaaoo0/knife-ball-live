const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
let tiktok;
try { tiktok = require('tiktok-live-connector'); } catch (e) { console.log('tiktok missing'); }

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

let activeConnection = null;

const GIFT_MAP = {
  'rose':           { points: 100,  knives: 1 },
  'tiktok':         { points: 20,   knives: 1 },
  'heart':          { points: 20,   knives: 1 },
  'finger heart':   { points: 500,  knives: 3 },
  'ice cream':      { points: 500,  knives: 2 },
  'teddy bear':     { points: 500,  knives: 2 },
  'money gun':      { points: 2000, knives: 5, wins: 1 },
  'galaxy':         { points: 5000, knives: 8, wins: 1 },
  'universe':       { points: 5000, knives: 8, wins: 1 },
  'diamond':        { points: 5000, knives: 8, wins: 1 },
  'ice shards':     { points: -100, knives: 0 },
  'tornado':        { points: -1000, knives: 0 },
  'black hole':     { points: -5000, knives: 0 },
  'perfume':        { points: 100,  knives: 1 },
  'hand hearts':    { points: 100,  knives: 1 },
  'confetti':       { points: 500,  knives: 2 }
};

function giftEffect(name, repeat) {
  const key = String(name || '').toLowerCase().trim();
  const base = GIFT_MAP[key] || { points: 50, knives: 1, wins: 0 };
  const c = Math.max(1, Math.min(repeat || 1, 20));
  return {
    points: base.points * c,
    knives: Math.max(1, base.knives * c),
    wins: (base.wins || 0) * c
  };
}

const HTML = `<!DOCTYPE html>
<html lang="ar">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
<title>Knife Ball Live</title>
<style>
* { box-sizing: border-box; user-select: none; -webkit-tap-highlight-color: transparent; }
html, body { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; background: #0a1a0f; font-family: Arial, sans-serif; }
#gameWrap { position: relative; width: 100vw; height: 100vh; max-width: 540px; margin: 0 auto; overflow: hidden; background: #1c3a1e; }
canvas { width: 100%; height: 100%; display: block; }
.top-controls { position: absolute; top: 8px; right: 8px; display: flex; gap: 6px; z-index: 30; }
.round-btn { width: 36px; height: 36px; border-radius: 50%; background: rgba(20,20,25,0.75); border: 1px solid rgba(255,255,255,0.2); color: #fff; display: flex; align-items: center; justify-content: center; font-size: 15px; cursor: pointer; }
.round-btn:active { transform: scale(0.92); }
.hud-score { position: absolute; top: 46px; left: 50%; transform: translateX(-50%); text-align: center; z-index: 20; pointer-events: none; }
#scoreText { font-size: 60px; font-weight: 900; color: #fff; -webkit-text-stroke: 6px #1c1411; paint-order: stroke fill; line-height: 1; letter-spacing: 1px; text-shadow: 0 5px 0 rgba(0,0,0,0.35); font-family: 'Arial Black', Impact, sans-serif; }
.hud-progress { position: absolute; top: 122px; left: 50%; transform: translateX(-50%); width: 62%; display: flex; align-items: center; gap: 8px; z-index: 20; pointer-events: none; }
.progress-bar { flex: 1; height: 11px; background: #23162c; border-radius: 8px; border: 1.5px solid #3a2a3e; overflow: hidden; box-shadow: inset 0 1px 3px rgba(0,0,0,0.6); }
#progressFill { width: 2%; height: 100%; background: linear-gradient(90deg, #ff512f, #dd2476, #ff512f); transition: width 0.3s; }
#goalText { color: #fff; font-size: 15px; font-weight: 900; -webkit-text-stroke: 3px #1c1411; paint-order: stroke fill; font-family: 'Arial Black', Impact, sans-serif; }
.hud-lives { position: absolute; top: 146px; left: 50%; transform: translateX(-50%); display: flex; gap: 12px; z-index: 20; pointer-events: none; }
.life-knife { width: 42px; height: 11px; background: linear-gradient(90deg, #d8e0eb 0%, #f0f5fa 40%, #b3bfce 100%); clip-path: polygon(0 50%, 25% 0, 78% 0, 78% 100%, 25% 100%); border: 1px solid #444; opacity: 1; transition: opacity 0.3s; }
.life-knife.dead { opacity: 0.25; }
.wins-badge { position: absolute; top: 56px; right: 10px; width: 68px; height: 68px; background: linear-gradient(180deg, #cf3a3a 0%, #7e1313 100%); border: 3px solid #f5b942; border-radius: 12px; display: flex; flex-direction: column; align-items: center; justify-content: center; color: #fff; z-index: 20; box-shadow: 0 4px 12px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.2); }
#winsNum { font-size: 26px; font-weight: 900; line-height: 1; font-family: 'Arial Black', Impact, sans-serif; }
.wins-label { font-size: 10px; font-weight: 700; letter-spacing: 0.5px; }
#connectBtn { position: absolute; top: 132px; right: 10px; z-index: 30; background: linear-gradient(135deg, #00f2fe 0%, #fe0979 100%); color: #fff; border: 2px solid #fff; border-radius: 10px; padding: 7px 9px; font-size: 11px; font-weight: bold; cursor: pointer; box-shadow: 0 4px 12px rgba(0,0,0,0.5); }
#connectBtn:active { transform: scale(0.95); }
#statusPill { position: absolute; top: 176px; right: 10px; z-index: 30; background: rgba(0,0,0,0.75); color: #9eff9e; font-size: 10px; padding: 3px 8px; border-radius: 8px; font-family: monospace; max-width: 130px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.rewards-board { position: absolute; right: 6px; top: 206px; bottom: 38px; width: 112px; display: flex; flex-direction: column; justify-content: space-between; z-index: 15; pointer-events: none; }
.reward-item { display: flex; align-items: center; justify-content: space-between; font-size: 11px; font-weight: 900; color: #fff; text-shadow: 0 1px 3px #000; background: rgba(0,0,0,0.3); padding: 1px 5px; border-radius: 6px; }
.val-plus { color: #fff; }
.val-minus { color: #ffb3b3; }
.win-tag { background: linear-gradient(180deg, #d4a04b, #a07020); padding: 1px 5px; border-radius: 5px; color: #fff; font-size: 10px; }
.lose-tag { background: linear-gradient(180deg, #5a82be, #365580); padding: 1px 5px; border-radius: 5px; color: #fff; font-size: 10px; }
#feed { position: absolute; left: 8px; bottom: 8px; width: 56%; max-height: 28%; overflow: hidden; z-index: 25; display: flex; flex-direction: column-reverse; gap: 3px; pointer-events: none; }
.feed-item { background: rgba(0,0,0,0.6); color: #fff; font-size: 11px; padding: 3px 7px; border-radius: 8px; border-left: 3px solid #ffd166; backdrop-filter: blur(4px); }
.feed-item.gift { border-left-color: #ff4d6d; }
.feed-item.like { border-left-color: #4dabf7; }
.feed-item.chat { border-left-color: #51cf66; }
#flash { position: absolute; inset: 0; display: none; align-items: center; justify-content: center; font-size: 62px; font-weight: 900; color: #fff; -webkit-text-stroke: 6px #1c1411; paint-order: stroke fill; background: rgba(0,0,0,0.45); z-index: 40; pointer-events: none; font-family: 'Arial Black', Impact, sans-serif; }
#flash.show { display: flex; animation: flashPop 0.9s ease-out; }
@keyframes flashPop { 0% { transform: scale(0.4); opacity: 0; } 40% { transform: scale(1.15); opacity: 1; } 100% { transform: scale(1); opacity: 0; } }
.modal { position: absolute; inset: 0; background: rgba(0,0,0,0.8); z-index: 100; display: none; align-items: center; justify-content: center; padding: 16px; }
.modal.open { display: flex; }
.modal-box { background: #17221b; border: 2px solid #2ecc71; border-radius: 16px; padding: 18px; width: 100%; max-width: 360px; color: #fff; direction: rtl; }
.modal-box h3 { margin: 0 0 10px; color: #2ecc71; font-size: 17px; text-align: center; }
.modal-box input { width: 100%; padding: 10px; border-radius: 8px; border: 1px solid #445; background: #0d1410; color: #fff; font-size: 15px; margin-bottom: 10px; direction: ltr; text-align: left; }
.modal-box button { width: 100%; padding: 11px; border: none; border-radius: 8px; background: linear-gradient(90deg, #fe0979, #00f2fe); color: #fff; font-weight: bold; font-size: 15px; cursor: pointer; margin-bottom: 8px; }
.modal-box .close-btn { background: #444; }
.modal-box .test-btn { background: #2ecc71; }
.modal-box .test-btn2 { background: #4dabf7; }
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
  <div class="hud-score"><div id="scoreText">0</div></div>
  <div class="hud-progress">
    <div class="progress-bar"><div id="progressFill"></div></div>
    <div id="goalText">10,000</div>
  </div>
  <div class="hud-lives">
    <div class="life-knife" id="life0"></div>
    <div class="life-knife" id="life1"></div>
    <div class="life-knife" id="life2"></div>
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
  <div id="feed"></div>
  <div id="flash">WIN!</div>
</div>

<div class="modal" id="tiktokModal">
  <div class="modal-box">
    <h3>ربط بث تيك توك المباشر</h3>
    <input type="text" id="ttUserInput" placeholder="@username" />
    <input type="text" id="ttApiKeyInput" placeholder="EulerStream API Key" />
    <button id="doConnectBtn">اتصال الآن</button>
    <button id="testGiftBtn" class="test-btn">تجربة هدية (+500)</button>
    <button id="testChatBtn" class="test-btn2">تجربة تعليق (رمية سكين)</button>
    <button class="close-btn" id="closeModalBtn">إغلاق</button>
    <div class="hint">اكتب يوزر + API Key من eulerstream.com، اضغط اتصال، بلّش بث من نفس الحساب.</div>
  </div>
</div>

<script src="/socket.io/socket.io.js"></script>
<script>
var socket = io();
var canvas = document.getElementById('gameCanvas');
var ctx = canvas.getContext('2d');
var W = 0, H = 0;

var L = {};
var state = {
  score: 0,
  wins: 0,
  lives: 3,
  maxLives: 3,
  platforms: 8,
  maxPlatforms: 8,
  gameOver: false,
  paused: false,
  ballPhase: 0,
  ballSquishX: 1,
  ballSquishY: 1
};

var ball = { x: 0, y: 0, r: 30 };
var stackKnives = [];
var flyingKnives = [];
var particles = [];

function resize() {
  var rect = canvas.parentElement.getBoundingClientRect();
  W = canvas.width = Math.round(rect.width);
  H = canvas.height = Math.round(rect.height);
  updateLayout();
}
window.addEventListener('resize', resize);

function updateLayout() {
  if (W < 10 || H < 10) return;
  L.bambooX = W * 0.14;
  L.bambooW = W * 0.115;
  L.bambooRight = L.bambooX + L.bambooW / 2;
  L.ballX = W * 0.55;
  L.ballR = Math.max(26, W * 0.062);
  L.ballTopY = H * 0.27;
  L.stackX = W * 0.62;
  L.stackStartY = H * 0.56;
  L.stackGap = H * 0.062;
  L.knifeLen = W * 0.34;
  L.knifeH = W * 0.04;
}

function initStack() {
  stackKnives = [];
  state.platforms = state.maxPlatforms;
  for (var i = 0; i < state.platforms; i++) {
    stackKnives.push({
      x: L.stackX,
      y: L.stackStartY + i * L.stackGap,
      wobble: 0
    });
  }
}

function initBall() {
  ball.x = L.ballX;
  ball.r = L.ballR;
  state.ballPhase = 0;
  var bottomY = getBallBottomY();
  ball.y = L.ballTopY + (bottomY - L.ballTopY) * 0.5;
}

function getBallBottomY() {
  if (stackKnives.length === 0) return H + 100;
  return stackKnives[0].y - ball.r - 4;
}

function initGame() {
  state.score = 0;
  state.wins = 0;
  state.lives = state.maxLives;
  state.gameOver = false;
  flyingKnives = [];
  particles = [];
  initStack();
  initBall();
  updateHUD();
}

resize();
updateLayout();
initGame();

function updateHUD() {
  document.getElementById('scoreText').textContent = state.score;
  document.getElementById('winsNum').textContent = state.wins;
  var pct = Math.min(100, Math.max(2, (state.score / 10000) * 100));
  document.getElementById('progressFill').style.width = pct + '%';
  for (var i = 0; i < 3; i++) {
    var el = document.getElementById('life' + i);
    if (i < state.lives) el.classList.remove('dead');
    else el.classList.add('dead');
  }
}

function drawBackground() {
  var bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#d6e3a5');
  bg.addColorStop(0.28, '#a5c07a');
  bg.addColorStop(0.6, '#6b8a4a');
  bg.addColorStop(0.85, '#3e5628');
  bg.addColorStop(1, '#20301a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.globalAlpha = 0.45;
  ctx.fillStyle = '#4a6b2e';
  for (var i = 0; i < 6; i++) {
    var tx = W * (0.2 + i * 0.16);
    ctx.beginPath();
    ctx.ellipse(tx, H * 0.18, W * 0.14, H * 0.05, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = 0.65;
  ctx.fillStyle = '#2f4a20';
  for (var j = 0; j < 4; j++) {
    var bx = W * (0.15 + j * 0.25);
    ctx.beginPath();
    ctx.ellipse(bx, H * 0.42, W * 0.2, H * 0.07, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Hot air balloon
  var bx = W * 0.16, by = H * 0.16;
  ctx.save();
  ctx.globalAlpha = 0.85;
  var balloonStripe = ['#f0c64a', '#4aa3c7', '#e8e8e8', '#4aa3c7', '#f0c64a'];
  for (var s = 0; s < 5; s++) {
    ctx.beginPath();
    ctx.ellipse(bx, by, W * 0.055, H * 0.042, 0, Math.PI * (s / 5) - 0.5, Math.PI * ((s + 1) / 5) - 0.5);
    ctx.lineTo(bx, by);
    ctx.closePath();
    ctx.fillStyle = balloonStripe[s];
    ctx.fill();
  }
  ctx.fillStyle = '#8b5a2b';
  ctx.fillRect(bx - W * 0.015, by + H * 0.04, W * 0.03, H * 0.014);
  ctx.restore();

  // Distant bird (parrot)
  var t = Date.now() * 0.0003;
  var px = W * (0.55 + Math.sin(t) * 0.15);
  var py = H * (0.36 + Math.cos(t * 1.3) * 0.03);
  ctx.save();
  ctx.translate(px, py);
  ctx.fillStyle = '#e63946';
  ctx.beginPath(); ctx.ellipse(0, 0, W * 0.025, H * 0.012, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f5c518';
  ctx.beginPath(); ctx.ellipse(-W * 0.02, -H * 0.002, W * 0.008, H * 0.005, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2a6fdb';
  ctx.beginPath(); ctx.moveTo(W * 0.02, 0); ctx.lineTo(W * 0.05, -H * 0.008); ctx.lineTo(W * 0.05, H * 0.008); ctx.closePath(); ctx.fill();
  ctx.restore();

  // Foreground plants right
  ctx.save();
  ctx.fillStyle = 'rgba(50, 90, 40, 0.9)';
  for (var k = 0; k < 5; k++) {
    var lx = W * 0.78;
    var ly = H * (0.55 + k * 0.08);
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.quadraticCurveTo(lx + W * 0.18, ly - H * 0.03, lx + W * 0.25, ly + H * 0.01);
    ctx.quadraticCurveTo(lx + W * 0.12, ly + H * 0.02, lx, ly + H * 0.015);
    ctx.fill();
  }
  ctx.restore();

  // Ground
  ctx.fillStyle = 'rgba(40, 65, 30, 0.75)';
  ctx.fillRect(0, H * 0.72, W, H * 0.28);
  ctx.fillStyle = 'rgba(30, 50, 22, 0.6)';
  for (var r = 0; r < 5; r++) {
    var rx = W * (0.1 + r * 0.22);
    ctx.beginPath();
    ctx.ellipse(rx, H * 0.82, W * 0.08, H * 0.02, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Orange flower
  ctx.save();
  ctx.translate(W * 0.72, H * 0.87);
  for (var p = 0; p < 6; p++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.ellipse(0, -H * 0.02, W * 0.035, H * 0.012, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#e87a1e';
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(0, 0, W * 0.02, 0, Math.PI * 2);
  ctx.fillStyle = '#ffb84d';
  ctx.fill();
  ctx.restore();
}

function drawBamboo() {
  var x = L.bambooX - L.bambooW / 2;
  var w = L.bambooW;
  var grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#3f7a1a');
  grad.addColorStop(0.22, '#6ec93f');
  grad.addColorStop(0.5, '#9ce85a');
  grad.addColorStop(0.78, '#5cae2a');
  grad.addColorStop(1, '#2e6410');
  ctx.fillStyle = grad;
  ctx.fillRect(x, 0, w, H);

  ctx.save();
  ctx.globalAlpha = 0.25;
  ctx.fillStyle = '#fff';
  ctx.fillRect(x + w * 0.15, 0, w * 0.12, H);
  ctx.restore();

  var segH = H / 5.2;
  for (var i = 1; i < 7; i++) {
    var y = i * segH;
    ctx.beginPath();
    ctx.moveTo(x - 5, y - 2);
    ctx.quadraticCurveTo(x + w / 2, y - 4, x + w + 5, y - 2);
    ctx.strokeStyle = '#2f5a10';
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 4, y + 2);
    ctx.quadraticCurveTo(x + w / 2, y + 4, x + w + 4, y + 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  var leafYs = [H * 0.06, H * 0.28, H * 0.52, H * 0.78];
  for (var j = 0; j < leafYs.length; j++) {
    var ly = leafYs[j];
    var leaves = 2 + (j % 2);
    for (var k = 0; k < leaves; k++) {
      ctx.save();
      ctx.translate(x + w, ly + k * 12);
      ctx.rotate(-0.25 + k * 0.15);
      var lgr = ctx.createLinearGradient(0, 0, 60, 0);
      lgr.addColorStop(0, '#4eb824');
      lgr.addColorStop(1, '#2c7a0a');
      ctx.fillStyle = lgr;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(35, -8, 58, 3);
      ctx.quadraticCurveTo(30, 6, 0, 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
}

function drawBall() {
  ctx.save();
  ctx.translate(ball.x, ball.y);
  ctx.scale(state.ballSquishX, state.ballSquishY);

  // Shadow
  ctx.beginPath();
  ctx.ellipse(0, ball.r * 0.95, ball.r * 0.75, ball.r * 0.18, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fill();

  // Base sphere
  var grad = ctx.createRadialGradient(-ball.r * 0.35, -ball.r * 0.4, ball.r * 0.1, 0, 0, ball.r * 1.1);
  grad.addColorStop(0, '#ff7070');
  grad.addColorStop(0.45, '#e62e2e');
  grad.addColorStop(0.85, '#b61818');
  grad.addColorStop(1, '#7a0d0d');
  ctx.beginPath();
  ctx.arc(0, 0, ball.r, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  // White headband (arc across top)
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, ball.r, 0, Math.PI * 2);
  ctx.clip();
  ctx.beginPath();
  ctx.arc(0, -ball.r * 0.28, ball.r * 1.02, Math.PI * 1.02, Math.PI * 1.98);
  ctx.lineWidth = ball.r * 0.32;
  ctx.strokeStyle = '#f6f6f6';
  ctx.stroke();
  // Subtle shadow under headband
  ctx.beginPath();
  ctx.arc(0, -ball.r * 0.28, ball.r * 1.02, Math.PI * 1.02, Math.PI * 1.98);
  ctx.lineWidth = ball.r * 0.05;
  ctx.strokeStyle = 'rgba(0,0,0,0.15)';
  ctx.stroke();
  ctx.restore();

  // Eyes (white sclera)
  var eyeR = ball.r * 0.24;
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(-ball.r * 0.26, ball.r * 0.06, eyeR, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(ball.r * 0.26, ball.r * 0.06, eyeR, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Pupils
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath(); ctx.arc(-ball.r * 0.22, ball.r * 0.10, eyeR * 0.55, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(ball.r * 0.30, ball.r * 0.10, eyeR * 0.55, 0, Math.PI * 2); ctx.fill();

  // Eye shine
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(-ball.r * 0.28, ball.r * 0.02, eyeR * 0.22, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(ball.r * 0.24, ball.r * 0.02, eyeR * 0.22, 0, Math.PI * 2); ctx.fill();

  // Smile
  ctx.beginPath();
  ctx.arc(0, ball.r * 0.38, ball.r * 0.42, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.strokeStyle = '#3a0808';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Highlight
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.ellipse(-ball.r * 0.42, -ball.r * 0.42, ball.r * 0.22, ball.r * 0.14, -0.6, 0, Math.PI * 2);
  ctx.fillStyle = '#fff';
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

function drawKnife(x, y, angle, scale) {
  if (typeof angle !== 'number') angle = 0;
  if (typeof scale !== 'number') scale = 1;
  var len = L.knifeLen * scale;
  var kh = L.knifeH * scale;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // Shadow
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = '#000';
  ctx.fillRect(-len - 2, -kh / 2 + 4, len, kh);
  ctx.restore();

  // Blade pointing left
  var bladeLen = len * 0.42;
  var bladeGrad = ctx.createLinearGradient(-len, 0, -len + bladeLen, 0);
  bladeGrad.addColorStop(0, '#ffffff');
  bladeGrad.addColorStop(0.4, '#e5edf4');
  bladeGrad.addColorStop(1, '#a3b2c4');
  ctx.beginPath();
  ctx.moveTo(-len, 0);
  ctx.lineTo(-len + bladeLen, -kh * 0.55);
  ctx.lineTo(-len + bladeLen, kh * 0.55);
  ctx.closePath();
  ctx.fillStyle = bladeGrad;
  ctx.fill();
  ctx.strokeStyle = '#5c6b7c';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Blade highlight line
  ctx.beginPath();
  ctx.moveTo(-len + 8, 0);
  ctx.lineTo(-len + bladeLen - 8, 0);
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Handle (red/white stripes)
  var handleStart = -len + bladeLen;
  var handleLen = len * 0.36;
  var stripeCount = 4;
  var stripeW = handleLen / stripeCount;
  for (var i = 0; i < stripeCount; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#e63a3a' : '#f4f4f4';
    ctx.fillRect(handleStart + i * stripeW, -kh * 0.52, stripeW, kh * 1.04);
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.15)';
  ctx.lineWidth = 1;
  ctx.strokeRect(handleStart, -kh * 0.52, handleLen, kh * 1.04);

  // Ring
  var ringX = handleStart + handleLen + kh * 0.55;
  var ringR = kh * 0.85;
  ctx.beginPath();
  ctx.arc(ringX, 0, ringR, 0, Math.PI * 2);
  ctx.strokeStyle = '#c9d3de';
  ctx.lineWidth = kh * 0.32;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(ringX, 0, ringR, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = kh * 0.12;
  ctx.stroke();

  ctx.restore();
}

function drawStack() {
  for (var i = 0; i < stackKnives.length; i++) {
    var k = stackKnives[i];
    drawKnife(k.x - L.knifeLen * 0.55, k.y, 0, 1);
  }
}

function drawFlyingKnives() {
  for (var i = 0; i < flyingKnives.length; i++) {
    var k = flyingKnives[i];
    drawKnife(k.x, k.y, 0, 1);
  }
}

function drawParticles() {
  for (var i = particles.length - 1; i >= 0; i--) {
    var p = particles[i];
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function spawnParticles(x, y, color, count) {
  for (var i = 0; i < count; i++) {
    particles.push({
      x: x,
      y: y,
      vx: (Math.random() - 0.5) * 8,
      vy: (Math.random() - 0.5) * 8 - 2,
      r: 2 + Math.random() * 3,
      life: 1,
      color: color
    });
  }
}

function throwKnife(source) {
  if (state.gameOver || state.paused) return;
  var targetY = ball.y;
  flyingKnives.push({
    x: W + 60,
    y: targetY,
    vx: -14 - Math.random() * 2,
    source: source || 'tap',
    checked: false
  });
  if (flyingKnives.length > 20) flyingKnives.shift();
}

function onBallHit(knife) {
  if (state.gameOver) return;
  // Break top platform knife
  if (stackKnives.length > 0) {
    var top = stackKnives.shift();
    spawnParticles(top.x - L.knifeLen * 0.4, top.y, '#ffe066', 14);
    spawnParticles(top.x - L.knifeLen * 0.4, top.y, '#ff6b6b', 8);
  }
  // Score per hit (from the knife that hit)
  addScore(knife.points || 100);

  // Ball squishes and re-bounces
  state.ballSquishX = 1.25;
  state.ballSquishY = 0.75;

  if (stackKnives.length === 0) {
    // No more platforms → ball falls off
    state.gameOver = true;
    flashScreen('GAME OVER', '#ff4444');
    setTimeout(function() {
      loseLife();
    }, 1600);
  }
}

function loseLife() {
  state.lives--;
  updateHUD();
  if (state.lives <= 0) {
    state.lives = 0;
    updateHUD();
    setTimeout(function() {
      resetFullGame();
    }, 1200);
  } else {
    initStack();
    initBall();
    state.gameOver = false;
  }
}

function resetFullGame() {
  state.score = 0;
  state.wins = 0;
  state.lives = state.maxLives;
  state.gameOver = false;
  initStack();
  initBall();
  updateHUD();
}

function addScore(pts) {
  if (state.gameOver) return;
  state.score += pts;
  while (state.score >= 10000) {
    state.wins++;
    state.score -= 10000;
    flashScreen('WIN!', '#ffd166');
  }
  if (state.score < 0) state.score = 0;
  updateHUD();
}

function flashScreen(text, color) {
  var el = document.getElementById('flash');
  el.textContent = text;
  el.style.color = color || '#fff';
  el.classList.add('show');
  setTimeout(function() { el.classList.remove('show'); }, 950);
}

function pushFeed(evt) {
  var feed = document.getElementById('feed');
  var item = document.createElement('div');
  item.className = 'feed-item ' + (evt.type || '');
  var icons = { gift: '🎁', chat: '💬', like: '❤️', member: '🚶', share: '📢', follow: '⭐' };
  var icon = icons[evt.type] || '⭐';
  var sign = (evt.points || 0) >= 0 ? '+' : '';
  item.textContent = icon + ' ' + (evt.user || 'viewer') + ' ' + (evt.label || '') + ' ' + sign + (evt.points || 0);
  feed.appendChild(item);
  while (feed.children.length > 6) feed.removeChild(feed.firstChild);
}

function gameLoop() {
  requestAnimationFrame(gameLoop);
  if (state.paused) return;

  // Squish recovery
  state.ballSquishX += (1 - state.ballSquishX) * 0.15;
  state.ballSquishY += (1 - state.ballSquishY) * 0.15;

  if (!state.gameOver) {
    var bottomY = getBallBottomY();
    state.ballPhase += 0.055;
    var t = (Math.sin(state.ballPhase) + 1) / 2;
    ball.y = L.ballTopY + t * (bottomY - L.ballTopY);
    ball.x = L.ballX;
  } else {
    // Ball falls
    ball.y += 12;
  }

  // Update flying knives
  for (var i = flyingKnives.length - 1; i >= 0; i--) {
    var k = flyingKnives[i];
    k.x += k.vx;

    if (!k.checked && k.x <= ball.x + ball.r * 0.8) {
      var dy = Math.abs(k.y - ball.y);
      if (dy < ball.r * 0.85) {
        k.checked = true;
        onBallHit(k);
        flyingKnives.splice(i, 1);
        continue;
      }
    }

    if (k.x <= L.bambooRight - 10) {
      if (!k.checked) {
        spawnParticles(L.bambooRight, k.y, '#9ad46b', 6);
        addScore(1);
      }
      flyingKnives.splice(i, 1);
    }
  }

  // Update particles
  for (var p = particles.length - 1; p >= 0; p--) {
    var pt = particles[p];
    pt.x += pt.vx;
    pt.y += pt.vy;
    pt.vy += 0.4;
    pt.life -= 0.03;
    if (pt.life <= 0) particles.splice(p, 1);
  }

  // DRAW
  drawBackground();
  drawBamboo();
  drawStack();
  drawBall();
  drawFlyingKnives();
  drawParticles();
}

gameLoop();

canvas.addEventListener('pointerdown', function() {
  throwKnife('tap');
});

var modal = document.getElementById('tiktokModal');
document.getElementById('connectBtn').onclick = function() { modal.classList.add('open'); };
document.getElementById('closeModalBtn').onclick = function() { modal.classList.remove('open'); };
document.getElementById('resetBtn').onclick = function() { resetFullGame(); };
document.getElementById('pauseBtn').onclick = function() { state.paused = !state.paused; };

document.getElementById('doConnectBtn').onclick = function() {
  var username = document.getElementById('ttUserInput').value.trim().replace('@', '');
  var apiKey = document.getElementById('ttApiKeyInput').value.trim();
  if (!username) { alert('اكتب اسم حساب تيك توك أولاً'); return; }
  document.getElementById('statusPill').textContent = 'Connecting...';
  socket.emit('connect_tiktok', { username: username, apiKey: apiKey });
  modal.classList.remove('open');
};

document.getElementById('testGiftBtn').onclick = function() {
  pushFeed({ type: 'gift', user: 'TestUser', label: 'هدية', points: 500 });
  addScore(500);
  throwKnife('gift');
  throwKnife('gift');
  modal.classList.remove('open');
};

document.getElementById('testChatBtn').onclick = function() {
  pushFeed({ type: 'chat', user: 'TestUser', label: 'تعليق', points: 20 });
  addScore(20);
  throwKnife('chat');
  modal.classList.remove('open');
};

socket.on('tiktok_status', function(data) {
  document.getElementById('statusPill').textContent = data.connected ? ('LIVE: @' + data.username) : 'Offline';
  if (!data.connected && data.error) alert('خطأ الاتصال: ' + data.error);
});

socket.on('live_event', function(evt) {
  pushFeed(evt);
  if ((evt.points || 0) > 0) addScore(evt.points);
  else if ((evt.points || 0) < 0) addScore(evt.points);
  var n = Math.max(1, evt.knives || 1);
  for (var i = 0; i < n; i++) {
    (function(idx) {
      setTimeout(function() { throwKnife(evt.type); }, idx * 130);
    })(i);
  }
  if (evt.wins && evt.wins > 0) {
    state.wins += evt.wins;
    updateHUD();
  }
});
</script>
</body>
</html>`;

app.get('/', function(req, res) { res.send(HTML); });

io.on('connection', function(socket) {
  socket.on('connect_tiktok', async function(payload) {
    var username = String(payload.username || '').replace(/^@/, '').trim();
    var apiKey = (payload.apiKey || '').trim();
    if (!username) { socket.emit('tiktok_status', { connected: false, error: 'اكتب اسم الحساب' }); return; }
    try {
      if (activeConnection) { try { activeConnection.disconnect(); } catch (e) {} activeConnection = null; }
      var Connector = tiktok && (tiktok.WebcastPushConnection || tiktok.TikTokLiveConnection || tiktok.TikTokLive);
      if (!Connector) throw new Error('مكتبة تيك توك غير محملة');
      var opts = { processInitialData: false, enableExtendedGiftInfo: true, requestPollingIntervalMs: 2000 };
      if (apiKey) opts.apiKey = apiKey;
      activeConnection = new Connector(username, opts);

      activeConnection.on('chat', function(data) {
        io.emit('live_event', { type: 'chat', user: data.uniqueId || 'viewer', text: data.comment || '', points: 20, knives: 1, wins: 0, label: 'كتب تعليق' });
      });
      activeConnection.on('gift', function(data) {
        var eff = giftEffect(data.giftName || data.giftId, data.repeatCount || 1);
        io.emit('live_event', { type: 'gift', user: data.uniqueId || 'viewer', text: data.giftName || 'gift', points: eff.points, knives: eff.knives, wins: eff.wins, label: 'أرسل ' + (data.giftName || 'هدية') });
      });
      activeConnection.on('like', function(data) {
        io.emit('live_event', { type: 'like', user: data.uniqueId || 'viewer', text: 'لايك', points: 5, knives: 1, wins: 0, label: 'أعجب' });
      });
      activeConnection.on('follow', function(data) {
        io.emit('live_event', { type: 'follow', user: data.uniqueId || 'viewer', text: 'متابعة', points: 100, knives: 2, wins: 0, label: 'متابع جديد' });
      });
      activeConnection.on('share', function(data) {
        io.emit('live_event', { type: 'share', user: data.uniqueId || 'viewer', text: 'مشاركة', points: 50, knives: 2, wins: 0, label: 'شارك' });
      });

      await activeConnection.connect();
      io.emit('tiktok_status', { connected: true, username: username });
    } catch (err) {
      io.emit('tiktok_status', { connected: false, error: err.message || 'فشل الاتصال' });
    }
  });

  socket.on('disconnect_tiktok', function() {
    if (activeConnection) { try { activeConnection.disconnect(); } catch (e) {} activeConnection = null; }
    io.emit('tiktok_status', { connected: false });
  });
});

var PORT = process.env.PORT || 3000;
server.listen(PORT, function() { console.log('Knife Ball Live on ' + PORT); });
