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
    knives: base.knives * c,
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
html, body { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; background: #08120c; font-family: 'Arial Black', Impact, sans-serif; }
#gameWrap { position: relative; width: 100vw; height: 100vh; max-width: 540px; margin: 0 auto; overflow: hidden; background: #1a331c; box-shadow: 0 0 40px rgba(0,0,0,0.8); }
canvas { width: 100%; height: 100%; display: block; }
.top-controls { position: absolute; top: 10px; right: 10px; display: flex; gap: 8px; z-index: 20; }
.round-btn { width: 38px; height: 38px; border-radius: 50%; background: rgba(0,0,0,0.65); border: 1px solid rgba(255,255,255,0.25); color: #fff; display: flex; align-items: center; justify-content: center; font-size: 16px; cursor: pointer; }
.hud-center { position: absolute; top: 46px; left: 50%; transform: translateX(-50%); text-align: center; z-index: 15; width: 62%; pointer-events: none; }
#scoreText { font-size: 60px; color: #fff; -webkit-text-stroke: 6px #1c1411; paint-order: stroke fill; line-height: 1; letter-spacing: 1px; text-shadow: 0 4px 0 rgba(0,0,0,0.4); }
.progress-row { display: flex; align-items: center; gap: 8px; margin-top: 6px; justify-content: center; }
.progress-bar { flex: 1; height: 10px; background: #261c29; border-radius: 8px; border: 1.5px solid #3a2a3e; overflow: hidden; }
#progressFill { width: 2%; height: 100%; background: linear-gradient(90deg, #ff512f, #dd2476); transition: width 0.2s; }
#goalText { color: #fff; font-size: 16px; -webkit-text-stroke: 3px #1c1411; paint-order: stroke fill; }
.life-dots { display: flex; justify-content: center; gap: 12px; margin-top: 8px; }
.life-knife { width: 44px; height: 12px; background: #d5dde8; clip-path: polygon(0 50%, 30% 0, 100% 0, 100% 100%, 30% 100%); border: 1px solid #222; }
.life-knife.dead { background: rgba(120,120,120,0.35); }
.wins-badge { position: absolute; top: 46px; right: 12px; width: 72px; height: 72px; background: linear-gradient(180deg, #c93030, #8a1818); border: 3px solid #f5b942; border-radius: 14px; display: flex; flex-direction: column; align-items: center; justify-content: center; color: #fff; z-index: 15; box-shadow: 0 4px 10px rgba(0,0,0,0.45); }
#winsNum { font-size: 28px; line-height: 1; }
.wins-label { font-size: 11px; font-family: Arial, sans-serif; font-weight: bold; }
#connectBtn { position: absolute; top: 128px; right: 12px; z-index: 25; background: linear-gradient(135deg, #00f2fe, #fe0979); color: #fff; border: 2px solid #fff; border-radius: 12px; padding: 8px 10px; font-size: 12px; font-weight: bold; cursor: pointer; box-shadow: 0 4px 12px rgba(0,0,0,0.5); }
#statusPill { position: absolute; top: 174px; right: 12px; z-index: 25; background: rgba(0,0,0,0.7); color: #9eff9e; font-size: 10px; padding: 4px 8px; border-radius: 8px; font-family: monospace; max-width: 130px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.rewards-board { position: absolute; right: 8px; top: 205px; bottom: 38px; width: 108px; display: flex; flex-direction: column; justify-content: space-between; z-index: 12; pointer-events: none; }
.reward-item { display: flex; align-items: center; justify-content: space-between; font-size: 11px; font-family: Arial, sans-serif; font-weight: 900; color: #fff; text-shadow: 0 1px 3px #000; background: rgba(0,0,0,0.22); padding: 1px 4px; border-radius: 6px; }
.val-plus { color: #fff; }
.val-minus { color: #ffb3b3; }
.win-tag { background: rgba(210, 160, 70, 0.85); padding: 1px 5px; border-radius: 5px; color: #fff; font-size: 10px; }
.lose-tag { background: rgba(90, 130, 190, 0.9); padding: 1px 5px; border-radius: 5px; color: #fff; font-size: 10px; }
#feed { position: absolute; left: 8px; bottom: 8px; width: 55%; max-height: 28%; overflow: hidden; z-index: 18; display: flex; flex-direction: column-reverse; gap: 3px; pointer-events: none; }
.feed-item { background: rgba(0,0,0,0.55); color: #fff; font-family: Arial, sans-serif; font-size: 11px; padding: 3px 7px; border-radius: 8px; border-left: 3px solid #ffd166; }
.feed-item.gift { border-left-color: #ff4d6d; }
.feed-item.like { border-left-color: #4dabf7; }
.feed-item.chat { border-left-color: #51cf66; }
#flash { position: absolute; inset: 0; display: none; align-items: center; justify-content: center; font-size: 60px; color: #fff; -webkit-text-stroke: 6px #1c1411; paint-order: stroke fill; background: rgba(0,0,0,0.4); z-index: 30; pointer-events: none; font-family: 'Arial Black', Impact, sans-serif; }
#flash.show { display: flex; }
.modal { position: absolute; inset: 0; background: rgba(0,0,0,0.78); z-index: 100; display: none; align-items: center; justify-content: center; padding: 16px; }
.modal.open { display: flex; }
.modal-box { background: #17221b; border: 2px solid #2ecc71; border-radius: 16px; padding: 18px; width: 100%; max-width: 360px; color: #fff; font-family: Arial, sans-serif; direction: rtl; }
.modal-box h3 { margin: 0 0 10px; color: #2ecc71; font-size: 18px; text-align: center; }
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
  <div class="hud-center">
    <div id="scoreText">0</div>
    <div class="progress-row">
      <div class="progress-bar"><div id="progressFill"></div></div>
      <div id="goalText">10,000</div>
    </div>
    <div class="life-dots">
      <div class="life-knife" id="life0"></div>
      <div class="life-knife dead" id="life1"></div>
      <div class="life-knife dead" id="life2"></div>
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
  <div id="feed"></div>
  <div id="flash">WIN!</div>
</div>

<div class="modal" id="tiktokModal">
  <div class="modal-box">
    <h3>ربط بث تيك توك المباشر</h3>
    <input type="text" id="ttUserInput" placeholder="@username (اسم الحساب)" />
    <input type="text" id="ttApiKeyInput" placeholder="EulerStream API Key (مطلوب)" />
    <button id="doConnectBtn">اتصال الآن / Connect Live</button>
    <button id="testGiftBtn" class="test-btn">تجربة هدية (+500)</button>
    <button id="testChatBtn" class="test-btn2">تجربة تعليق (رمية)</button>
    <button class="close-btn" id="closeModalBtn">إغلاق</button>
    <div class="hint">اكتب يوزر تيك توك + API Key من eulerstream.com (مجاني)، اضغط اتصال، وبلّش بث مباشر من نفس الحساب. أي تعليق = رمية سكين.</div>
  </div>
</div>

<script src="/socket.io/socket.io.js"></script>
<script>
var socket = io();
var canvas = document.getElementById('gameCanvas');
var ctx = canvas.getContext('2d');
var W = 0, H = 0;

function resize() {
  var rect = canvas.parentElement.getBoundingClientRect();
  W = canvas.width = rect.width;
  H = canvas.height = rect.height;
  initLayout();
}
window.addEventListener('resize', resize);

var score = 0;
var wins = 0;
var goal = 10000;
var lives = 1;
var maxLives = 3;
var paused = false;
var gameOver = false;

var bambooX = 0, bambooW = 0, bambooRight = 0;
var ballX = 0, ballMinY = 0, ballMaxY = 0, ballR = 28;
var ball = { x: 0, y: 0, phase: 0 };
var stackTopY = 0;
var stackSize = 8;
var knives = [];
var stuckKnives = [];

function initLayout() {
  bambooX = W * 0.16;
  bambooW = W * 0.13;
  bambooRight = bambooX + bambooW / 2;
  ballX = W * 0.46;
  ballR = Math.max(24, W * 0.07);
  ballMinY = H * 0.28;
  ballMaxY = H * 0.48;
  stackTopY = H * 0.58;
  if (!ball.y) ball.y = (ballMinY + ballMaxY) / 2;
}

resize();

function updateLivesUI() {
  for (var i = 0; i < 3; i++) {
    var el = document.getElementById('life' + i);
    if (i < lives) el.classList.remove('dead');
    else el.classList.add('dead');
  }
}

function updateHUD() {
  document.getElementById('scoreText').textContent = score;
  document.getElementById('winsNum').textContent = wins;
  var pct = Math.min(100, Math.max(2, (score / goal) * 100));
  document.getElementById('progressFill').style.width = pct + '%';
  updateLivesUI();
}

function drawBackground() {
  var bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#c8d99e');
  bg.addColorStop(0.3, '#8aa86a');
  bg.addColorStop(0.65, '#4a6d3a');
  bg.addColorStop(1, '#243a1c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = 'rgba(30, 60, 25, 0.35)';
  ctx.fillRect(0, H * 0.72, W, H * 0.28);

  for (var i = 0; i < 5; i++) {
    var fy = H * (0.1 + i * 0.15);
    var fx = W * (0.72 + (i % 2) * 0.12);
    ctx.beginPath();
    ctx.ellipse(fx, fy, 70, 28, 0.3, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(40, 80, 30, 0.4)';
    ctx.fill();
  }
}

function drawBamboo() {
  var x = bambooX - bambooW / 2;
  var grad = ctx.createLinearGradient(x, 0, x + bambooW, 0);
  grad.addColorStop(0, '#3f941c');
  grad.addColorStop(0.35, '#8be84a');
  grad.addColorStop(0.65, '#5cc42b');
  grad.addColorStop(1, '#2f7312');
  ctx.fillStyle = grad;
  ctx.fillRect(x, 0, bambooW, H);

  var segH = H / 5.5;
  ctx.strokeStyle = '#2f7312';
  ctx.lineWidth = 4;
  for (var i = 1; i < 7; i++) {
    var y = i * segH;
    ctx.beginPath();
    ctx.moveTo(x - 5, y);
    ctx.lineTo(x + bambooW + 5, y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 5, y + 3);
    ctx.lineTo(x + bambooW + 5, y + 3);
    ctx.strokeStyle = 'rgba(255,255,255,0.15)';
    ctx.stroke();
    ctx.strokeStyle = '#2f7312';
  }

  ctx.fillStyle = '#4eb824';
  var leafYs = [H*0.07, H*0.28, H*0.52, H*0.78];
  for (var j = 0; j < leafYs.length; j++) {
    var ly = leafYs[j];
    ctx.beginPath();
    ctx.moveTo(x + bambooW, ly);
    ctx.quadraticCurveTo(x + bambooW + 38, ly - 14, x + bambooW + 54, ly - 2);
    ctx.quadraticCurveTo(x + bambooW + 24, ly + 4, x + bambooW, ly + 6);
    ctx.fill();
  }
}

function drawBall() {
  ctx.save();
  ctx.translate(ball.x, ball.y);

  ctx.beginPath();
  ctx.arc(0, 4, ballR, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fill();

  var grad = ctx.createRadialGradient(-ballR * 0.35, -ballR * 0.35, 4, 0, 0, ballR * 1.05);
  grad.addColorStop(0, '#ff6868');
  grad.addColorStop(0.55, '#e62e2e');
  grad.addColorStop(1, '#9b1515');
  ctx.beginPath();
  ctx.arc(0, 0, ballR, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, ballR, 0, Math.PI * 2);
  ctx.clip();
  ctx.beginPath();
  ctx.arc(0, -ballR * 0.42, ballR, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(-ballR * 0.24, ballR * 0.06, ballR * 0.23, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(ballR * 0.24, ballR * 0.06, ballR * 0.23, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath(); ctx.arc(-ballR * 0.20, ballR * 0.09, ballR * 0.12, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(ballR * 0.28, ballR * 0.09, ballR * 0.12, 0, Math.PI * 2); ctx.fill();

  ctx.beginPath();
  ctx.arc(0, ballR * 0.18, ballR * 0.32, 0.2 * Math.PI, 0.8 * Math.PI);
  ctx.strokeStyle = '#3a0808';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.restore();
}

function drawKnife(x, y, angle) {
  if (typeof angle !== 'number') angle = 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  var totalLen = 92;
  ctx.beginPath();
  ctx.moveTo(-totalLen, 0);
  ctx.lineTo(-totalLen + 44, -6.5);
  ctx.lineTo(-totalLen + 44, 6.5);
  ctx.closePath();
  var bladeGrad = ctx.createLinearGradient(-totalLen, 0, -totalLen + 44, 0);
  bladeGrad.addColorStop(0, '#f3f7fb');
  bladeGrad.addColorStop(0.5, '#d5dde8');
  bladeGrad.addColorStop(1, '#98a6b8');
  ctx.fillStyle = bladeGrad;
  ctx.fill();
  ctx.strokeStyle = '#5c6b7c';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  var hs = -totalLen + 44;
  for (var i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#d63030' : '#f5f5f5';
    ctx.fillRect(hs + i * 7, -5.5, 7, 11);
  }

  ctx.beginPath();
  ctx.arc(hs + 34, 0, 6, 0, Math.PI * 2);
  ctx.strokeStyle = '#bcc7d3';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.restore();
}

function drawStack() {
  var visible = Math.min(12, Math.max(2, stackSize));
  var gap = 22;
  for (var i = 0; i < visible; i++) {
    var ky = stackTopY + i * gap;
    if (ky > H - 20) break;
    drawKnife(bambooRight + 62, ky, 0);
  }
  for (var j = 0; j < stuckKnives.length; j++) {
    drawKnife(stuckKnives[j].x, stuckKnives[j].y, stuckKnives[j].angle || 0);
  }
}

function throwKnife(source) {
  if (gameOver || paused) return;
  var targetY = ball.y;
  knives.push({
    x: W * 0.96,
    y: targetY,
    vx: -16,
    source: source || 'tap',
    checked: false
  });
  if (knives.length > 25) knives.shift();
}

function hitBall() {
  lives--;
  if (lives < 0) lives = 0;
  updateLivesUI();
  flashScreen('💥', '#ff4d4d');
  if (lives <= 0) {
    triggerGameOver();
  }
}

function triggerGameOver() {
  gameOver = true;
  flashScreen('GAME OVER', '#ff4d4d');
  setTimeout(function() {
    score = 0;
    lives = maxLives;
    stackSize = 8;
    stuckKnives = [];
    knives = [];
    gameOver = false;
    updateHUD();
  }, 2000);
}

function flashScreen(text, color) {
  var el = document.getElementById('flash');
  el.textContent = text;
  el.style.color = color || '#fff';
  el.classList.add('show');
  setTimeout(function() {
    el.classList.remove('show');
  }, 1100);
}

function addScore(pts) {
  if (gameOver) return;
  score += pts;
  stackSize = Math.min(12, 8 + Math.floor(score / 200));
  while (score >= goal) {
    wins++;
    score -= goal;
    flashScreen('WIN!', '#ffd166');
  }
  if (score < 0) score = 0;
  updateHUD();
}

function removeScore(pts) {
  if (gameOver) return;
  score = Math.max(0, score - pts);
  stackSize = Math.min(12, Math.max(2, 8 + Math.floor(score / 200)));
  updateHUD();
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
  if (paused) return;

  drawBackground();
  drawBamboo();

  if (!gameOver) {
    ball.phase += 0.06;
    var t = (Math.sin(ball.phase) + 1) / 2;
    ball.y = ballMinY + t * (ballMaxY - ballMinY);
  }
  ball.x = ballX;

  drawStack();
  drawBall();

  for (var i = knives.length - 1; i >= 0; i--) {
    var k = knives[i];
    k.x += k.vx;
    drawKnife(k.x, k.y, 0);

    if (!k.checked && k.x <= ballX + ballR) {
      k.checked = true;
      var ballAtArrival = ball.y;
      var diff = Math.abs(k.y - ballAtArrival);
      if (diff < ballR * 0.55) {
        hitBall();
        knives.splice(i, 1);
        continue;
      }
    }

    if (k.x <= bambooRight + 62) {
      if (!k.checked) {
        stuckKnives.push({ x: bambooRight + 62, y: k.y, angle: 0 });
        if (stuckKnives.length > 10) stuckKnives.shift();
        addScore(1);
      }
      knives.splice(i, 1);
    }
  }
}

canvas.addEventListener('pointerdown', function(e) {
  throwKnife('tap');
});

updateHUD();
gameLoop();

var modal = document.getElementById('tiktokModal');
document.getElementById('connectBtn').onclick = function() { modal.classList.add('open'); };
document.getElementById('closeModalBtn').onclick = function() { modal.classList.remove('open'); };
document.getElementById('resetBtn').onclick = function() { score = 0; wins = 0; lives = maxLives; stackSize = 8; stuckKnives = []; knives = []; gameOver = false; updateHUD(); };
document.getElementById('pauseBtn').onclick = function() { paused = !paused; };

document.getElementById('doConnectBtn').onclick = function() {
  var username = document.getElementById('ttUserInput').value.trim().replace('@', '');
  var apiKey = document.getElementById('ttApiKeyInput').value.trim();
  if (!username) { alert('اكتب اسم حساب تيك توك أولاً'); return; }
  document.getElementById('statusPill').textContent = 'Connecting...';
  socket.emit('connect_tiktok', { username: username, apiKey: apiKey });
  modal.classList.remove('open');
};

document.getElementById('testGiftBtn').onclick = function() {
  pushFeed({ type: 'gift', user: 'TestUser', label: 'تجربة هدية', points: 500 });
  addScore(500);
  throwKnife('gift');
  modal.classList.remove('open');
};

document.getElementById('testChatBtn').onclick = function() {
  pushFeed({ type: 'chat', user: 'TestUser', label: 'كتب تعليق', points: 20 });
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
  else if ((evt.points || 0) < 0) removeScore(Math.abs(evt.points));
  var k = Math.max(1, evt.knives || 1);
  for (var i = 0; i < k; i++) {
    (function(idx) {
      setTimeout(function() { throwKnife(evt.type); }, idx * 120);
    })(i);
  }
  if (evt.wins && evt.wins > 0) {
    wins += evt.wins;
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
    if (!username) {
      socket.emit('tiktok_status', { connected: false, error: 'اكتب اسم الحساب' });
      return;
    }
    try {
      if (activeConnection) {
        try { activeConnection.disconnect(); } catch (e) {}
        activeConnection = null;
      }
      var Connector = tiktok && (tiktok.WebcastPushConnection || tiktok.TikTokLiveConnection || tiktok.TikTokLive);
      if (!Connector) throw new Error('مكتبة تيك توك غير محملة');

      var opts = {
        processInitialData: false,
        enableExtendedGiftInfo: true,
        requestPollingIntervalMs: 2000
      };
      if (apiKey) opts.apiKey = apiKey;

      activeConnection = new Connector(username, opts);

      activeConnection.on('chat', function(data) {
        io.emit('live_event', {
          type: 'chat',
          user: data.uniqueId || data.nickname || 'viewer',
          text: data.comment || '',
          points: 20,
          knives: 1,
          wins: 0,
          label: 'كتب تعليق'
        });
      });

      activeConnection.on('gift', function(data) {
        var eff = giftEffect(data.giftName || data.giftId, data.repeatCount || 1);
        io.emit('live_event', {
          type: 'gift',
          user: data.uniqueId || 'viewer',
          text: data.giftName || 'gift',
          points: eff.points,
          knives: Math.max(1, eff.knives),
          wins: eff.wins,
          label: 'أرسل ' + (data.giftName || 'هدية')
        });
      });

      activeConnection.on('like', function(data) {
        io.emit('live_event', {
          type: 'like',
          user: data.uniqueId || 'viewer',
          text: 'لايك',
          points: 5,
          knives: 1,
          wins: 0,
          label: 'أعجب'
        });
      });

      activeConnection.on('follow', function(data) {
        io.emit('live_event', {
          type: 'follow',
          user: data.uniqueId || 'viewer',
          text: 'متابعة',
          points: 100,
          knives: 2,
          wins: 0,
          label: 'متابع جديد'
        });
      });

      activeConnection.on('share', function(data) {
        io.emit('live_event', {
          type: 'share',
          user: data.uniqueId || 'viewer',
          text: 'مشاركة',
          points: 50,
          knives: 2,
          wins: 0,
          label: 'شارك البث'
        });
      });

      await activeConnection.connect();
      io.emit('tiktok_status', { connected: true, username: username });
    } catch (err) {
      io.emit('tiktok_status', { connected: false, error: err.message || 'فشل الاتصال' });
    }
  });

  socket.on('disconnect_tiktok', function() {
    if (activeConnection) {
      try { activeConnection.disconnect(); } catch (e) {}
      activeConnection = null;
    }
    io.emit('tiktok_status', { connected: false });
  });
});

var PORT = process.env.PORT || 3000;
server.listen(PORT, function() {
  console.log('Knife Ball Live on ' + PORT);
});
