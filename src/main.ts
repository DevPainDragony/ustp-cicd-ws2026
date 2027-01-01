import './style.css';
import { FrameMonitor } from './frame-monitor';
import {
  COLUMNS,
  ROWS,
  SHAPES,
  advanceKonami,
  createBoard,
  detonate,
  getBlastBonus,
  getBlastCallout,
  getShape,
  shouldDropBomb,
  createPiece,
  getAwayNote,
  getDangerNote,
  getStackHeight,
  getClearCallout,
  getComboBonus,
  getBestScoreNote,
  getComboCallout,
  getGameOverMessage,
  getLevelMood,
  getNewAchievements,
  getPerfectClearBonus,
  getPerfectClearCallout,
  rotate
} from './game';

import type {
  Achievement,
  ClearCallout,
  PieceType,
  Piece,
  QueuedType,
  RunStats
} from './game';
const CELL = 30;


// Enable performance monitoring only when requested.
const performanceEnabled =
  new URLSearchParams(window.location.search).get('perf') === '1';

const frameMonitor = performanceEnabled
  ? new FrameMonitor()
  : null;

const BEST_KEYS = { classic: 'vector-blocks-best', blast: 'vector-blocks-best-blast' } as const;

const COLORS: Record<PieceType, [string, string]> = {
  I: ['#39d8ef', '#1199c4'], O: ['#ffd166', '#e89a35'], T: ['#b78aff', '#8053d6'],
  S: ['#63e6a4', '#28aa78'], Z: ['#ff6b85', '#d83c65'], J: ['#5b9cff', '#3864d8'], L: ['#ffad61', '#e5773b'],
};

function requireValue<T>(value: T | null): T {
  if (value === null) {
    throw new Error('Required game UI element is missing.');
  }
  return value;
}

const gameCanvas = requireValue(document.querySelector<HTMLCanvasElement>('#game-canvas'));
const holdCanvas = requireValue(document.querySelector<HTMLCanvasElement>('#hold-canvas'));
const nextCanvas = requireValue(document.querySelector<HTMLCanvasElement>('#next-canvas'));

const overlay = requireValue(document.querySelector<HTMLDivElement>('#overlay'));
const overlayKicker = requireValue(document.querySelector<HTMLSpanElement>('#overlay-kicker'));
const overlayTitle = requireValue(document.querySelector<HTMLElement>('#overlay-title'));
const overlayCopy = requireValue(document.querySelector<HTMLSpanElement>('#overlay-copy'));
const overlayButton = requireValue(document.querySelector<HTMLButtonElement>('#overlay-button'));

const boardFrame = requireValue(document.querySelector<HTMLElement>('.board-frame'));
const callout = requireValue(document.querySelector<HTMLDivElement>('#callout'));
const calloutLabel = requireValue(document.querySelector<HTMLElement>('#callout-label'));
const calloutQuip = requireValue(document.querySelector<HTMLElement>('#callout-quip'));

const dangerBanner = requireValue(document.querySelector<HTMLDivElement>('#danger-banner'));
const dangerLabel = requireValue(document.querySelector<HTMLElement>('#danger-label'));
const dangerQuip = requireValue(document.querySelector<HTMLElement>('#danger-quip'));

const toast = requireValue(document.querySelector<HTMLDivElement>('#achievement-toast'));
const toastTitle = requireValue(document.querySelector<HTMLElement>('#achievement-title'));
const toastQuip = requireValue(document.querySelector<HTMLElement>('#achievement-quip'));
const toastBadge = requireValue(document.querySelector<HTMLElement>('.achievement-badge'));

const scoreElement = requireValue(document.querySelector<HTMLElement>('#score'));
const bestElement = requireValue(document.querySelector<HTMLElement>('#best'));
const levelElement = requireValue(document.querySelector<HTMLElement>('#level'));
const levelMood = requireValue(document.querySelector<HTMLElement>('#level-mood'));
const linesElement = requireValue(document.querySelector<HTMLElement>('#lines'));
const holdStatus = requireValue(document.querySelector<HTMLElement>('#hold-status'));
const blastButton = requireValue(document.querySelector<HTMLButtonElement>('#blast-toggle'));

const context = requireValue(gameCanvas.getContext('2d'));
const holdContext = requireValue(holdCanvas.getContext('2d'));
const nextContext = requireValue(nextCanvas.getContext('2d'));

let board = createBoard();
let bag: PieceType[] = [];
let upcoming: QueuedType[] = [];
let blastMode = false;
let pendingBlast = false;
// The initial active piece counts as the first draw.
let drawCount = 1;
let piecesLocked = 0;
let active = createPiece(drawFromBag());
let held: PieceType | null = null;
let canHold = true;
let score = 0;
let lines = 0;
let level = 1;
let best = readBest(blastMode);
let paused = false;
let gameOver = false;
let lastDrop = 0;
let animationFrame = 0;
let calloutTimer = 0;
let toastTimer = 0;
let stats = freshStats();
let unlocked = new Set<string>();
let toastQueue: Achievement[] = [];
let konamiProgress = 0;
let combo = 0;
let discoTimer = 0;
let inDanger = false;

function freshStats(): RunStats {
  return { score: 0, lines: 0, level: 1, tetrises: 0, holds: 0, hardDrops: 0, pauses: 0, cheats: 0, perfectClears: 0, maxCombo: 0, dangerEscapes: 0, blocksBlasted: 0 };
}

function checkAchievements(): void {
  stats.score = score;
  stats.lines = lines;
  stats.level = level;
  for (const achievement of getNewAchievements(stats, unlocked)) {
    unlocked.add(achievement.id);
    toastQueue.push(achievement);
  }
  if (!toastTimer) showNextToast();
}

function showNextToast(): void {
  const next = toastQueue.shift();
  if (!next) {
    toastTimer = 0;
    toast.hidden = true;
    toast.classList.remove('animate');
    return;
  }
  toastBadge.textContent = next.icon ?? '🏆';
  toastTitle.textContent = next.title;
  toastQuip.textContent = next.quip;
  toast.hidden = false;
  toast.classList.remove('animate');
  void toast.offsetWidth;
  toast.classList.add('animate');
  toastTimer = window.setTimeout(showNextToast, 2600);
}

function resetAchievements(): void {
  clearTimeout(toastTimer);
  toastTimer = 0;
  toastQueue = [];
  unlocked = new Set();
  stats = freshStats();
  toast.hidden = true;
  toast.classList.remove('animate');
}

function startDisco(): void {
  boardFrame.classList.add('disco');
  clearTimeout(discoTimer);
  discoTimer = window.setTimeout(stopDisco, 10000);
  stats.cheats = (stats.cheats ?? 0) + 1;
  checkAchievements();
}

function stopDisco(): void {
  clearTimeout(discoTimer);
  boardFrame.classList.remove('disco');
}

function refillBag(): void {
  const types = Object.keys(SHAPES) as PieceType[];
  for (let i = types.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [types[i], types[j]] = [types[j], types[i]];
  }
  bag.push(...types);
}

function drawFromBag(): PieceType {
  if (bag.length === 0) refillBag();
  return bag.pop()!;
}

function collision(piece: Piece, dx = 0, dy = 0, matrix = piece.matrix): boolean {
  return matrix.some((row, rowIndex) => row.some((value, columnIndex) => {
    if (!value) return false;
    const x = piece.x + columnIndex + dx;
    const y = piece.y + rowIndex + dy;
    return x < 0 || x >= COLUMNS || y >= ROWS || (y >= 0 && board[y][x] !== null);
  }));
}

function fillUpcoming(): void {
  while (upcoming.length < 6) {
    drawCount += 1;
    upcoming.push(shouldDropBomb(drawCount, blastMode) ? 'BOMB' : drawFromBag());
  }
}

function spawnNext(): void {
  fillUpcoming();
  active = createPiece(upcoming.shift()!);
  fillUpcoming();
  canHold = true;
  holdStatus.textContent = 'SAVE FOR LATER';
  if (collision(active)) finishGame();
}


function rotateActive(): void {
  if (paused || gameOver) return;
  const rotated = rotate(active.matrix);
  for (const offset of [0, -1, 1, -2, 2]) {
    if (!collision(active, offset, 0, rotated)) {
      active.matrix = rotated;
      active.x += offset;
      return;
    }
  }
}

function move(dx: number, dy: number): boolean {
  if (paused || gameOver || collision(active, dx, dy)) return false;
  active.x += dx;
  active.y += dy;
  if (dy > 0) score += 1;
  return true;
}

function holdPiece(): void {
  if (paused || gameOver || !canHold || active.type === 'BOMB') return;
  const currentType = active.type;
  if (held) {
    active = createPiece(held);
    held = currentType;
    if (collision(active)) finishGame();
  } else {
    held = currentType;
    spawnNext();
  }
  canHold = false;
  holdStatus.textContent = 'HOLD USED';
  stats.holds += 1;
  checkAchievements();
}

function hardDrop(): void {
  if (paused || gameOver) return;
  let distance = 0;
  while (!collision(active, 0, 1)) {
    active.y += 1;
    distance += 1;
  }
  score += distance * 2;
  stats.hardDrops += 1;
  lockPiece();
}

function detonateBomb(): void {
  const blast = detonate(board, active.x, active.y);
  board = blast.board;
  score += getBlastBonus(blast.destroyed, level);
  stats.blocksBlasted = (stats.blocksBlasted ?? 0) + blast.destroyed;
  combo = 0;
  showCallout(1, getBlastCallout(blast.destroyed));
  updateStats();
  updateDanger();
  checkAchievements();
  spawnNext();
}

function lockPiece(): void {
  piecesLocked += 1;
  if (active.type === 'BOMB') {
    detonateBomb();
    return;
  }
  for (let y = 0; y < active.matrix.length; y++) {
    for (let x = 0; x < active.matrix[y].length; x++) {
      if (!active.matrix[y][x]) continue;
      const boardY = active.y + y;
      const boardX = active.x + x;
      if (boardY >= 0) board[boardY][boardX] = active.type as PieceType;
    }
  }

  let cleared = 0;
  board = board.filter((row) => {
    if (row.every((cell) => cell !== null)) {
      cleared += 1;
      return false;
    }
    return true;
  });
  while (board.length < ROWS) board.unshift(Array<PieceType | null>(COLUMNS).fill(null));

  const rewards = [0, 100, 300, 500, 800];
  if (cleared > 0) {
    score += (rewards[cleared] ?? 800) * level;
    lines += cleared;
    const previousLevel = level;
    level = Math.floor(lines / 10) + 1;
    if (level > previousLevel) announceLevelUp();
    if (cleared >= 4) stats.tetrises += 1;
    combo += 1;
    stats.maxCombo = Math.max(stats.maxCombo ?? 0, combo);
    score += getComboBonus(combo, level);
    const remainingCells = board.reduce((total, row) => total + row.filter((cell) => cell !== null).length, 0);
    const bonus = getPerfectClearBonus(cleared, remainingCells, level);
    if (bonus > 0) {
      score += bonus;
      stats.perfectClears = (stats.perfectClears ?? 0) + 1;
      showCallout(cleared, getPerfectClearCallout());
    } else {
      showCallout(cleared, getComboCallout(cleared, combo) ?? undefined);
    }
  } else {
    combo = 0;
  }
  updateStats();
  updateDanger();
  checkAchievements();
  spawnNext();
}

function updateDanger(): void {
  const note = getDangerNote(getStackHeight(board));
  if (note) {
    dangerLabel.textContent = note.label;
    dangerQuip.textContent = note.quip;
    dangerBanner.hidden = false;
    boardFrame.classList.add('danger');
    boardFrame.classList.toggle('critical', note.critical);
    inDanger = true;
  } else {
    if (inDanger) stats.dangerEscapes = (stats.dangerEscapes ?? 0) + 1;
    clearDanger();
  }
}

function clearDanger(): void {
  inDanger = false;
  dangerBanner.hidden = true;
  boardFrame.classList.remove('danger', 'critical');
}

function announceLevelUp(): void {
  const mood = getLevelMood(level);
  toastQueue.push({ id: `level-${level}`, title: `Level ${level}: ${mood.title}`, quip: mood.quip, icon: '🚀' });
}

function showCallout(cleared: number, override?: ClearCallout): void {
  const result = override ?? getClearCallout(cleared);
  if (!result) return;
  calloutLabel.textContent = result.label;
  calloutQuip.textContent = result.quip;
  callout.dataset.intensity = String(result.intensity);
  callout.hidden = false;
  // Restart the CSS animations when callouts fire back to back.
  for (const element of [callout, boardFrame]) {
    element.classList.remove('animate');
    void element.offsetWidth;
    element.classList.add('animate');
  }
  boardFrame.dataset.intensity = String(result.intensity);
  clearTimeout(calloutTimer);
  calloutTimer = window.setTimeout(hideCallout, 1400);
}

function hideCallout(): void {
  callout.hidden = true;
  callout.classList.remove('animate');
  boardFrame.classList.remove('animate');
}

function finishGame(): void {
  gameOver = true;
  clearDanger();
  const previousBest = best;
  best = Math.max(best, score);
  try { localStorage.setItem(bestKey(), String(best)); } catch { /* Storage can be unavailable in private browsing. */ }
  const message = getGameOverMessage(score, lines);
  const bestNote = getBestScoreNote(score, previousBest);
  const copy = bestNote ? `${bestNote.copy} ${message.copy}` : message.copy;
  showOverlay(bestNote?.kicker ?? message.kicker, message.title, copy, 'PLAY AGAIN', restart);
  updateStats();
}

function bestKey(): string {
  return blastMode ? BEST_KEYS.blast : BEST_KEYS.classic;
}

function readBest(blast: boolean): number {
  try {
    const saved = Number(localStorage.getItem(blast ? BEST_KEYS.blast : BEST_KEYS.classic));
    return Number.isFinite(saved) ? saved : 0;
  } catch {
    return 0;
  }
}

function updateStats(): void {
  scoreElement.textContent = String(score).padStart(6, '0');
  bestElement.textContent = String(best).padStart(6, '0');
  levelElement.textContent = String(level).padStart(2, '0');
  levelMood.textContent = getLevelMood(level).title.toUpperCase();
  linesElement.textContent = String(lines).padStart(2, '0');
}

function showOverlay(kicker: string, title: string, copy: string, buttonText: string, action: () => void): void {
  overlayKicker.textContent = kicker;
  overlayTitle.textContent = title;
  overlayCopy.textContent = copy;
  overlayButton.innerHTML = `${buttonText} <span>→</span>`;
  overlayButton.onclick = action;
  overlay.hidden = false;
}

function togglePause(): void {
  if (gameOver) return;
  paused = !paused;
  if (paused) { stats.pauses += 1; checkAchievements(); }
  if (paused) showOverlay('TAKE A MOMENT', 'Take a breath.', 'Your stack will be right here.', 'RESUME GAME', togglePause);
  else overlay.hidden = true;
  lastDrop = performance.now();
}

function autoPause(): void {
  if (!document.hidden || paused || gameOver) return;
  paused = true;
  const note = getAwayNote();
  showOverlay(note.kicker, note.title, note.copy, 'RESUME GAME', togglePause);
}

function updateBlastButton(): void {
  const next = pendingBlast !== blastMode;
  blastButton.textContent = `BLAST MODE: ${pendingBlast ? 'ON' : 'OFF'}${next ? ' · NEXT RUN' : ''}`;
  blastButton.setAttribute('aria-pressed', String(pendingBlast));
}

function toggleBlast(): void {
  pendingBlast = !pendingBlast;
  // A run with nothing locked yet can switch instantly.
  if (piecesLocked === 0 && !gameOver && !paused) restart();
  else updateBlastButton();
}

function restart(): void {
  blastMode = pendingBlast;
  best = readBest(blastMode);
  boardFrame.classList.toggle('blast', blastMode);
  updateBlastButton();
  hideCallout();
  stopDisco();
  clearDanger();
  konamiProgress = 0;
  combo = 0;
  resetAchievements();
  board = createBoard();
  bag = [];
  upcoming = [];
  drawCount = 1;
  piecesLocked = 0;
  held = null;
  canHold = true;
  score = 0;
  lines = 0;
  level = 1;
  paused = false;
  gameOver = false;
  active = createPiece(drawFromBag());
  fillUpcoming();
  overlay.hidden = true;
  holdStatus.textContent = 'SAVE FOR LATER';
  lastDrop = performance.now();
  updateStats();
}

function paintBomb(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  const center = size / 2;
  ctx.fillStyle = '#1a1220';
  ctx.beginPath();
  ctx.arc(x + center, y + center + size * 0.05, size * 0.38, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ff6b85';
  ctx.lineWidth = Math.max(1, size * 0.07);
  ctx.stroke();
  ctx.strokeStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(x + center, y + size * 0.15);
  ctx.lineTo(x + center + size * 0.15, y + size * 0.05);
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(x + center + size * 0.12, y + size * 0.02, size * 0.1, size * 0.1);
}

function paintBlock(ctx: CanvasRenderingContext2D, type: QueuedType, x: number, y: number, size: number): void {
  if (type === 'BOMB') {
    paintBomb(ctx, x, y, size);
    return;
  }
  const [light, dark] = COLORS[type];
  const inset = Math.max(1, size * 0.045);
  const gradient = ctx.createLinearGradient(x, y, x + size, y + size);
  gradient.addColorStop(0, light);
  gradient.addColorStop(1, dark);
  ctx.fillStyle = gradient;
  ctx.fillRect(x + inset, y + inset, size - inset * 2, size - inset * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.fillRect(x + inset * 2, y + inset * 2, size - inset * 4, Math.max(1, size * 0.08));
  ctx.fillStyle = 'rgba(8,12,22,0.16)';
  ctx.fillRect(x + inset * 2, y + size - inset * 3, size - inset * 4, Math.max(1, size * 0.06));
}

function drawBoard(): void {
  context.clearRect(0, 0, gameCanvas.width, gameCanvas.height);
  context.fillStyle = '#0c101a';
  context.fillRect(0, 0, gameCanvas.width, gameCanvas.height);

  context.strokeStyle = 'rgba(145, 163, 194, 0.075)';
  context.lineWidth = 1;
  for (let x = 0; x <= COLUMNS; x++) {
    context.beginPath(); context.moveTo(x * CELL + 0.5, 0); context.lineTo(x * CELL + 0.5, gameCanvas.height); context.stroke();
  }
  for (let y = 0; y <= ROWS; y++) {
    context.beginPath(); context.moveTo(0, y * CELL + 0.5); context.lineTo(gameCanvas.width, y * CELL + 0.5); context.stroke();
  }

  board.forEach((row, y) => row.forEach((type, x) => { if (type) paintBlock(context, type, x * CELL, y * CELL, CELL); }));

  if (!gameOver) {
    let ghostY = active.y;
    while (!collision(active, 0, ghostY - active.y + 1)) ghostY++;
    active.matrix.forEach((row, y) => row.forEach((value, x) => {
      if (!value || ghostY + y < 0) return;
      const px = (active.x + x) * CELL;
      const py = (ghostY + y) * CELL;
      context.strokeStyle = 'rgba(190, 204, 229, 0.32)';
      context.lineWidth = 1;
      context.strokeRect(px + 3.5, py + 3.5, CELL - 7, CELL - 7);
    }));
    active.matrix.forEach((row, y) => row.forEach((value, x) => {
      if (value) paintBlock(context, active.type, (active.x + x) * CELL, (active.y + y) * CELL, CELL);
    }));
  }
}

function drawPreview(ctx: CanvasRenderingContext2D, types: (QueuedType | null)[], slots: number): void {
  const width = ctx.canvas.width;
  const height = ctx.canvas.height;
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#111622';
  ctx.fillRect(0, 0, width, height);
  const slotHeight = height / slots;

  types.slice(0, slots).forEach((type, index) => {
    if (!type) return;
    const matrix = getShape(type);
    const tile = Math.min(20, (width - 28) / Math.max(matrix[0].length, matrix.length));
    const shapeWidth = matrix[0].length * tile;
    const shapeHeight = matrix.length * tile;
    const startX = (width - shapeWidth) / 2;
    const startY = index * slotHeight + (slotHeight - shapeHeight) / 2;
    matrix.forEach((row, y) => row.forEach((value, x) => {
      if (value) paintBlock(ctx, type, startX + x * tile, startY + y * tile, tile);
    }));
    if (index > 0) {
      ctx.strokeStyle = 'rgba(145, 163, 194, 0.09)';
      ctx.beginPath(); ctx.moveTo(14, index * slotHeight); ctx.lineTo(width - 14, index * slotHeight); ctx.stroke();
    }
  });
}

function render(time: number): void {
  // Existing game update logic.
  if (!paused && !gameOver) {
    const interval = Math.max(90, 800 - (level - 1) * 65);

    if (time - lastDrop >= interval) {
      if (!move(0, 1)) lockPiece();
      lastDrop = time;
    }
  }

  // Only measure visible and active gameplay.
  const measuring =
    frameMonitor !== null &&
    !paused &&
    !gameOver &&
    !document.hidden;

  const drawStart = measuring ? performance.now() : 0;

  // Existing canvas rendering.
  drawBoard();
  drawPreview(holdContext, [held], 1);
  drawPreview(nextContext, upcoming.slice(0, 5), 5);

  // Record performance without modifying the game logic.
  if (frameMonitor) {
    if (measuring) {
      const drawDuration = performance.now() - drawStart;

      frameMonitor.record(time, drawDuration);
    } else {
      frameMonitor.reset();
    }
  }

  animationFrame = requestAnimationFrame(render);
}

function handleKey(event: KeyboardEvent): void {
  const key = event.key.toLowerCase();
  if (['arrowleft', 'arrowright', 'arrowdown', 'arrowup', ' '].includes(key)) event.preventDefault();
  const step = advanceKonami(konamiProgress, key);
  konamiProgress = step.progress;
  if (step.completed && !gameOver) startDisco();
  if (key === 'p' || key === 'escape') { togglePause(); return; }
  if (paused || gameOver) {
    if (key === 'enter' && gameOver) restart();
    return;
  }
  switch (key) {
    case 'arrowleft': case 'a': move(-1, 0); break;
    case 'arrowright': case 'd': move(1, 0); break;
    case 'arrowdown': case 's': move(0, 1); break;
    case 'arrowup': case 'x': case 'w': rotateActive(); break;
    case ' ': hardDrop(); break;
    case 'c': case 'shift': holdPiece(); break;
  }
}

window.addEventListener('keydown', handleKey);
document.addEventListener('visibilitychange', autoPause);
// Discard incomplete samples when switching browser tabs.
document.addEventListener('visibilitychange', () => {
  frameMonitor?.reset();
});

blastButton.addEventListener('click', () => { blastButton.blur(); toggleBlast(); });
document.querySelector('#restart-button')?.addEventListener('click', restart);
document.querySelector('[data-action="left"]')?.addEventListener('click', () => move(-1, 0));
document.querySelector('[data-action="right"]')?.addEventListener('click', () => move(1, 0));
document.querySelector('[data-action="down"]')?.addEventListener('click', () => move(0, 1));
document.querySelector('[data-action="rotate"]')?.addEventListener('click', rotateActive);
document.querySelector('[data-action="drop"]')?.addEventListener('click', hardDrop);
document.querySelector('[data-action="hold"]')?.addEventListener('click', holdPiece);

updateStats();
updateBlastButton();
fillUpcoming();
lastDrop = performance.now();
animationFrame = requestAnimationFrame(render);

window.addEventListener('pagehide', () => cancelAnimationFrame(animationFrame));
