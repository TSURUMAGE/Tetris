'use strict';

const COLS = 10;
const ROWS = 20;
const HIDDEN_ROWS = 2;

const COLORS = {
  0: null,
  I: '#4ad9ff',
  O: '#ffd84a',
  T: '#c14aff',
  S: '#4aff6b',
  Z: '#ff4a6b',
  J: '#4a6bff',
  L: '#ff9a4a',
  GHOST: 'rgba(255,255,255,0.18)',
  GRID: '#22223a',
};

const SHAPES = {
  I: [
    [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]],
    [[0,0,1,0],[0,0,1,0],[0,0,1,0],[0,0,1,0]],
    [[0,0,0,0],[0,0,0,0],[1,1,1,1],[0,0,0,0]],
    [[0,1,0,0],[0,1,0,0],[0,1,0,0],[0,1,0,0]],
  ],
  O: [
    [[1,1],[1,1]],
    [[1,1],[1,1]],
    [[1,1],[1,1]],
    [[1,1],[1,1]],
  ],
  T: [
    [[0,1,0],[1,1,1],[0,0,0]],
    [[0,1,0],[0,1,1],[0,1,0]],
    [[0,0,0],[1,1,1],[0,1,0]],
    [[0,1,0],[1,1,0],[0,1,0]],
  ],
  S: [
    [[0,1,1],[1,1,0],[0,0,0]],
    [[0,1,0],[0,1,1],[0,0,1]],
    [[0,0,0],[0,1,1],[1,1,0]],
    [[1,0,0],[1,1,0],[0,1,0]],
  ],
  Z: [
    [[1,1,0],[0,1,1],[0,0,0]],
    [[0,0,1],[0,1,1],[0,1,0]],
    [[0,0,0],[1,1,0],[0,1,1]],
    [[0,1,0],[1,1,0],[1,0,0]],
  ],
  J: [
    [[1,0,0],[1,1,1],[0,0,0]],
    [[0,1,1],[0,1,0],[0,1,0]],
    [[0,0,0],[1,1,1],[0,0,1]],
    [[0,1,0],[0,1,0],[1,1,0]],
  ],
  L: [
    [[0,0,1],[1,1,1],[0,0,0]],
    [[0,1,0],[0,1,0],[0,1,1]],
    [[0,0,0],[1,1,1],[1,0,0]],
    [[1,1,0],[0,1,0],[0,1,0]],
  ],
};

const TYPES = ['I','O','T','S','Z','J','L'];

const SPEED_TABLE = [1000,1000,800,600,450,350,250,180,120,80,50];
function getSpeed(level) {
  return SPEED_TABLE[Math.min(level, SPEED_TABLE.length - 1)];
}

const fieldCanvas = document.getElementById('field-canvas');
const fieldCtx = fieldCanvas.getContext('2d');
const nextCanvas = document.getElementById('next-canvas');
const nextCtx = nextCanvas.getContext('2d');
const scoreEl = document.getElementById('score');
const levelEl = document.getElementById('level');
const linesEl = document.getElementById('lines');
const overlay = document.getElementById('overlay');
const overlayText = document.getElementById('overlay-text');
const startBtn = document.getElementById('start-btn');

let cellSize = 30;
let nextCellSize = 18;

function resizeCanvas() {
  const dpr = window.devicePixelRatio || 1;
  const fieldRect = fieldCanvas.getBoundingClientRect();
  cellSize = Math.floor(fieldRect.width / COLS);
  fieldCanvas.width = cellSize * COLS * dpr;
  fieldCanvas.height = cellSize * ROWS * dpr;
  fieldCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const nextRect = nextCanvas.getBoundingClientRect();
  nextCellSize = Math.floor(nextRect.width / 4);
  nextCanvas.width = nextCellSize * 4 * dpr;
  nextCanvas.height = nextCellSize * 4 * dpr;
  nextCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

  draw();
}

const board = [];
function resetBoard() {
  board.length = 0;
  for (let r = 0; r < ROWS; r++) {
    board.push(new Array(COLS).fill(0));
  }
}

let bag = [];
function nextFromBag() {
  if (bag.length === 0) {
    bag = TYPES.slice();
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
  }
  return bag.pop();
}

let current = null;
let nextType = null;
let score = 0;
let level = 1;
let lines = 0;
let dropTimer = 0;
let lastTime = 0;
let running = false;
let paused = false;
let gameOver = false;

function spawnPiece() {
  const type = nextType || nextFromBag();
  nextType = nextFromBag();
  const shape = SHAPES[type][0];
  const piece = {
    type,
    rotation: 0,
    x: Math.floor((COLS - shape.length) / 2),
    y: 0,
  };
  if (collides(piece, 0, 0, piece.rotation)) {
    gameOver = true;
    running = false;
    showOverlay('GAME OVER', 'RESTART');
  }
  current = piece;
}

function getShape(piece, rotation = piece.rotation) {
  return SHAPES[piece.type][rotation];
}

function collides(piece, dx, dy, rotation) {
  const shape = SHAPES[piece.type][rotation];
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const x = piece.x + c + dx;
      const y = piece.y + r + dy;
      if (x < 0 || x >= COLS || y >= ROWS) return true;
      if (y < 0) continue;
      if (board[y][x]) return true;
    }
  }
  return false;
}

function lockPiece() {
  const shape = getShape(current);
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const y = current.y + r;
      const x = current.x + c;
      if (y >= 0 && y < ROWS && x >= 0 && x < COLS) {
        board[y][x] = current.type;
      }
    }
  }
  clearLines();
  spawnPiece();
}

function clearLines() {
  let cleared = 0;
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r].every(v => v !== 0)) {
      board.splice(r, 1);
      board.unshift(new Array(COLS).fill(0));
      cleared++;
      r++;
    }
  }
  if (cleared > 0) {
    const points = [0, 100, 300, 500, 800][cleared] * level;
    score += points;
    lines += cleared;
    const newLevel = Math.floor(lines / 10) + 1;
    if (newLevel > level) level = newLevel;
    updateHUD();
  }
}

function move(dx) {
  if (!running || !current) return;
  if (!collides(current, dx, 0, current.rotation)) {
    current.x += dx;
  }
}

function softDrop() {
  if (!running || !current) return;
  if (!collides(current, 0, 1, current.rotation)) {
    current.y += 1;
    score += 1;
    updateHUD();
    dropTimer = 0;
  } else {
    lockPiece();
  }
}

function hardDrop() {
  if (!running || !current) return;
  let dist = 0;
  while (!collides(current, 0, dist + 1, current.rotation)) dist++;
  current.y += dist;
  score += dist * 2;
  updateHUD();
  lockPiece();
  dropTimer = 0;
}

function rotate() {
  if (!running || !current) return;
  const next = (current.rotation + 1) % 4;
  const kicks = [0, -1, 1, -2, 2];
  for (const k of kicks) {
    if (!collides(current, k, 0, next)) {
      current.x += k;
      current.rotation = next;
      return;
    }
  }
}

function getGhostY() {
  let dist = 0;
  while (!collides(current, 0, dist + 1, current.rotation)) dist++;
  return current.y + dist;
}

function updateHUD() {
  scoreEl.textContent = score;
  levelEl.textContent = level;
  linesEl.textContent = lines;
}

function drawCell(ctx, x, y, color, size = cellSize) {
  ctx.fillStyle = color;
  ctx.fillRect(x * size, y * size, size, size);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x * size + 0.5, y * size + 0.5, size - 1, size - 1);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(x * size + 2, y * size + 2, size - 4, 3);
}

function draw() {
  fieldCtx.fillStyle = '#16162a';
  fieldCtx.fillRect(0, 0, COLS * cellSize, ROWS * cellSize);

  fieldCtx.strokeStyle = COLORS.GRID;
  fieldCtx.lineWidth = 1;
  for (let c = 1; c < COLS; c++) {
    fieldCtx.beginPath();
    fieldCtx.moveTo(c * cellSize + 0.5, 0);
    fieldCtx.lineTo(c * cellSize + 0.5, ROWS * cellSize);
    fieldCtx.stroke();
  }
  for (let r = 1; r < ROWS; r++) {
    fieldCtx.beginPath();
    fieldCtx.moveTo(0, r * cellSize + 0.5);
    fieldCtx.lineTo(COLS * cellSize, r * cellSize + 0.5);
    fieldCtx.stroke();
  }

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (board[r][c]) {
        drawCell(fieldCtx, c, r, COLORS[board[r][c]]);
      }
    }
  }

  if (current && running) {
    const ghostY = getGhostY();
    const shape = getShape(current);
    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape[r].length; c++) {
        if (shape[r][c]) {
          const x = current.x + c;
          const y = ghostY + r;
          if (y >= 0) drawCell(fieldCtx, x, y, COLORS.GHOST);
        }
      }
    }
    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape[r].length; c++) {
        if (shape[r][c]) {
          const x = current.x + c;
          const y = current.y + r;
          if (y >= 0) drawCell(fieldCtx, x, y, COLORS[current.type]);
        }
      }
    }
  }

  drawNext();
}

function drawNext() {
  nextCtx.fillStyle = '#16162a';
  nextCtx.fillRect(0, 0, 4 * nextCellSize, 4 * nextCellSize);
  if (!nextType) return;
  const shape = SHAPES[nextType][0];
  const offsetX = Math.floor((4 - shape.length) / 2);
  const offsetY = Math.floor((4 - shape.length) / 2);
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (shape[r][c]) {
        drawCell(nextCtx, c + offsetX, r + offsetY, COLORS[nextType], nextCellSize);
      }
    }
  }
}

function loop(timestamp) {
  if (!running) return;
  if (!lastTime) lastTime = timestamp;
  const delta = timestamp - lastTime;
  lastTime = timestamp;

  if (!paused) {
    dropTimer += delta;
    const speed = getSpeed(level);
    if (dropTimer >= speed) {
      if (!collides(current, 0, 1, current.rotation)) {
        current.y += 1;
      } else {
        lockPiece();
      }
      dropTimer = 0;
    }
    draw();
  }

  requestAnimationFrame(loop);
}

function showOverlay(text, btnText) {
  overlayText.textContent = text;
  startBtn.textContent = btnText || 'START';
  overlay.classList.remove('hidden');
}

function hideOverlay() {
  overlay.classList.add('hidden');
}

function startGame() {
  resetBoard();
  bag = [];
  nextType = null;
  score = 0;
  level = 1;
  lines = 0;
  dropTimer = 0;
  lastTime = 0;
  gameOver = false;
  paused = false;
  running = true;
  spawnPiece();
  updateHUD();
  hideOverlay();
  requestAnimationFrame(loop);
}

document.addEventListener('keydown', (e) => {
  if (!running) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      startGame();
    }
    return;
  }
  switch (e.key) {
    case 'ArrowLeft': move(-1); draw(); e.preventDefault(); break;
    case 'ArrowRight': move(1); draw(); e.preventDefault(); break;
    case 'ArrowDown': softDrop(); draw(); e.preventDefault(); break;
    case 'ArrowUp':
    case 'x':
    case 'X': rotate(); draw(); e.preventDefault(); break;
    case ' ': hardDrop(); draw(); e.preventDefault(); break;
    case 'p':
    case 'P': paused = !paused; break;
  }
});

document.querySelectorAll('.ctrl-btn').forEach(btn => {
  const action = btn.dataset.action;
  const fire = (e) => {
    e.preventDefault();
    if (!running) return;
    switch (action) {
      case 'left': move(-1); break;
      case 'right': move(1); break;
      case 'down': softDrop(); break;
      case 'rotate': rotate(); break;
      case 'hard': hardDrop(); break;
    }
    draw();
  };
  btn.addEventListener('touchstart', fire, { passive: false });
  btn.addEventListener('mousedown', fire);
});

let touchStart = null;
const SWIPE_THRESHOLD = 24;
const TAP_THRESHOLD = 12;
const TAP_TIME = 250;

fieldCanvas.addEventListener('touchstart', (e) => {
  if (!running) return;
  const t = e.touches[0];
  touchStart = { x: t.clientX, y: t.clientY, time: Date.now(), moved: false };
}, { passive: true });

fieldCanvas.addEventListener('touchmove', (e) => {
  if (!running || !touchStart) return;
  const t = e.touches[0];
  const dx = t.clientX - touchStart.x;
  const dy = t.clientY - touchStart.y;
  if (Math.abs(dx) > SWIPE_THRESHOLD && Math.abs(dx) > Math.abs(dy)) {
    move(dx > 0 ? 1 : -1);
    touchStart.x = t.clientX;
    touchStart.moved = true;
    draw();
  } else if (dy > SWIPE_THRESHOLD && Math.abs(dy) > Math.abs(dx)) {
    softDrop();
    touchStart.y = t.clientY;
    touchStart.moved = true;
    draw();
  }
}, { passive: true });

fieldCanvas.addEventListener('touchend', (e) => {
  if (!running || !touchStart) return;
  const t = e.changedTouches[0];
  const dx = t.clientX - touchStart.x;
  const dy = t.clientY - touchStart.y;
  const dt = Date.now() - touchStart.time;
  if (!touchStart.moved && Math.abs(dx) < TAP_THRESHOLD && Math.abs(dy) < TAP_THRESHOLD && dt < TAP_TIME) {
    rotate();
    draw();
  } else if (dy < -SWIPE_THRESHOLD * 2 && Math.abs(dy) > Math.abs(dx)) {
    hardDrop();
    draw();
  }
  touchStart = null;
}, { passive: true });

startBtn.addEventListener('click', startGame);
window.addEventListener('resize', resizeCanvas);
window.addEventListener('orientationchange', () => setTimeout(resizeCanvas, 100));

resetBoard();
resizeCanvas();
showOverlay('TETRIS', 'START');
