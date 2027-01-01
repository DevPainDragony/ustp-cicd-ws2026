export const COLUMNS = 10;
export const ROWS = 20;

export type PieceType = 'I' | 'O' | 'T' | 'S' | 'Z' | 'J' | 'L';
export type Matrix = number[][];

export type QueuedType = PieceType | 'BOMB';

export type Piece = {
  type: QueuedType;
  matrix: Matrix;
  x: number;
  y: number;
};

export const SHAPES: Record<PieceType, Matrix> = {
  I: [[1, 1, 1, 1]],
  O: [[1, 1], [1, 1]],
  T: [[0, 1, 0], [1, 1, 1]],
  S: [[0, 1, 1], [1, 1, 0]],
  Z: [[1, 1, 0], [0, 1, 1]],
  J: [[1, 0, 0], [1, 1, 1]],
  L: [[0, 0, 1], [1, 1, 1]],
};

export function createBoard(): (PieceType | null)[][] {
  return Array.from(
    { length: ROWS },
    () => Array<PieceType | null>(COLUMNS).fill(null)
  );
}

export const BOMB_SHAPE: Matrix = [[1]];

export function getShape(type: QueuedType): Matrix {
  return type === 'BOMB' ? BOMB_SHAPE : SHAPES[type];
}

export function createPiece(type: QueuedType): Piece {
  const matrix = getShape(type).map((row) => [...row]);

  return {
    type,
    matrix,
    x: Math.floor((COLUMNS - matrix[0].length) / 2),
    y: 0
  };
}

export function rotate(matrix: Matrix): Matrix {
  return matrix[0].map(
    (_, column) => matrix.map((row) => row[column]).reverse()
  );
}

export type GameOverMessage = { kicker: string; title: string; copy: string };

type Tier = { minScore: number; kicker: string; titles: string[]; copies: string[] };

const GAME_OVER_TIERS: Tier[] = [
  {
    minScore: 0,
    kicker: 'SPEEDRUN TO THE CEILING',
    titles: ['That was... brief.', 'The blocks barely said hello.', 'Congratulations on a world record in losing.'],
    copies: ['The pieces were still warming up.', 'Tip: the blocks go in the holes.', 'Even the ghost piece felt bad for you.']
  },
  {
    minScore: 500,
    kicker: 'WARMING UP',
    titles: ['Not bad, for a beginner.', 'A solid start, mostly.', 'The stack had personality.'],
    copies: ['That tower looked like modern art. Abstract modern art.', 'Gaps are just features you did not plan.', 'Your I-piece is filing a complaint.']
  },
  {
    minScore: 3000,
    kicker: 'RESPECTABLE CHAOS',
    titles: ['Now we are cooking.', 'Block wrangler detected.', 'The stack fought back and won.'],
    copies: ['Your keyboard deserves a snack.', 'The T-piece salutes you. Slightly sarcastically.', 'Almost professional. Almost.']
  },
  {
    minScore: 10000,
    kicker: 'LEGENDARY STACKER',
    titles: ['Wow. Just wow.', 'The blocks will tell stories about this run.', 'Retire undefeated? Nope, play again.'],
    copies: ['Somewhere, a Russian programmer is smiling.', 'Please drink some water. You earned it.', 'The leaderboard in your head is jealous.']
  }
];

export function getGameOverMessage(score: number, lines: number, seed: number = Math.random()): GameOverMessage {
  const tier = [...GAME_OVER_TIERS].reverse().find((entry) => score >= entry.minScore) ?? GAME_OVER_TIERS[0];
  const safeSeed = Number.isFinite(seed) ? Math.min(Math.max(seed, 0), 0.999999) : 0;
  const title = tier.titles[Math.floor(safeSeed * tier.titles.length)];
  const base = tier.copies[Math.floor(safeSeed * tier.copies.length)];
  const copy = lines === 0 ? 'Zero lines cleared. The floor was very proud of you.' : `${base} (${lines} ${lines === 1 ? 'line' : 'lines'} cleared)`;

  return { kicker: tier.kicker, title, copy };
}

export type ClearCallout = { label: string; quip: string; intensity: 1 | 2 | 3 | 4 | 5 };

const CLEAR_CALLOUTS: Record<1 | 2 | 3 | 4, { label: string; quips: string[] }> = {
  1: { label: 'SINGLE', quips: ['One down, a few gaps to go.', 'Baby steps count.', 'Tidy. Suspiciously tidy.'] },
  2: { label: 'DOUBLE', quips: ['Two for the price of one!', 'Look at you, multitasking.', 'Twice the tidy.'] },
  3: { label: 'TRIPLE', quips: ['Triple threat!', 'The stack is sweating.', 'Chef\u2019s kiss, times three.'] },
  4: { label: 'TETRIS!', quips: ['The I-piece has waited for this.', 'Four lines. Zero chill.', 'Frame this moment.'] }
};

export function getClearCallout(cleared: number, seed: number = Math.random()): ClearCallout | null {
  if (!Number.isInteger(cleared) || cleared < 1) return null;
  const intensity = Math.min(cleared, 4) as 1 | 2 | 3 | 4;
  const entry = CLEAR_CALLOUTS[intensity];
  const safeSeed = Number.isFinite(seed) ? Math.min(Math.max(seed, 0), 0.999999) : 0;
  return { label: entry.label, quip: entry.quips[Math.floor(safeSeed * entry.quips.length)], intensity };
}

const PERFECT_CLEAR_QUIPS = ['The board is so clean you can see your reflection.', 'Marie Kondo is weeping with joy.', 'Not a single block left. Suspicious.'];

export function getPerfectClearCallout(seed: number = Math.random()): ClearCallout {
  const safeSeed = Number.isFinite(seed) ? Math.min(Math.max(seed, 0), 0.999999) : 0;
  return { label: 'PERFECT CLEAR!', quip: PERFECT_CLEAR_QUIPS[Math.floor(safeSeed * PERFECT_CLEAR_QUIPS.length)], intensity: 5 };
}

export function getPerfectClearBonus(cleared: number, remainingCells: number, level: number): number {
  if (!Number.isInteger(cleared) || cleared < 1 || remainingCells !== 0) return 0;
  const safeLevel = Number.isFinite(level) ? Math.max(1, Math.floor(level)) : 1;
  return 2000 * safeLevel;
}

const COMBO_QUIPS = ['Back-to-back! The blocks cannot keep up.', 'The combo meter is blushing.', 'Do not stop now, the stack is scared.'];

export function getComboBonus(combo: number, level: number): number {
  if (!Number.isInteger(combo) || combo < 2) return 0;
  const safeLevel = Number.isFinite(level) ? Math.max(1, Math.floor(level)) : 1;
  return 50 * (combo - 1) * safeLevel;
}

export function getComboCallout(cleared: number, combo: number, seed: number = Math.random()): ClearCallout | null {
  const base = getClearCallout(cleared, seed);
  if (!base || !Number.isInteger(combo) || combo < 2) return null;
  const safeSeed = Number.isFinite(seed) ? Math.min(Math.max(seed, 0), 0.999999) : 0;
  const intensity = Math.min(base.intensity + 1, 4) as 2 | 3 | 4;
  return { label: `${base.label} · COMBO x${combo}`, quip: COMBO_QUIPS[Math.floor(safeSeed * COMBO_QUIPS.length)], intensity };
}

export type RunStats = {
  score: number;
  lines: number;
  level: number;
  tetrises: number;
  holds: number;
  hardDrops: number;
  pauses: number;
  cheats?: number;
  perfectClears?: number;
  maxCombo?: number;
  dangerEscapes?: number;
  blocksBlasted?: number;
};

export type Achievement = { id: string; title: string; quip: string; icon?: string };

type AchievementRule = Achievement & { earned: (stats: RunStats) => boolean };

const ACHIEVEMENT_RULES: AchievementRule[] = [
  { id: 'first-blood', title: 'First Line Down', quip: 'The floor felt that.', earned: (s) => s.lines >= 1 },
  { id: 'tetris-time', title: 'Tetris Tuesday', quip: 'It is not Tuesday. You do not care.', earned: (s) => s.tetrises >= 1 },
  { id: 'hold-hoarder', title: 'Hold Hoarder', quip: 'Five holds. The held piece is getting dizzy.', earned: (s) => s.holds >= 5 },
  { id: 'gravity-fan', title: 'Gravity Enthusiast', quip: 'Ten hard drops. Subtlety is overrated.', earned: (s) => s.hardDrops >= 10 },
  { id: 'coffee-break', title: 'Coffee Break', quip: 'Paused three times. The blocks are not going anywhere.', earned: (s) => s.pauses >= 3 },
  { id: 'line-collector', title: 'Line Collector', quip: 'Ten lines. Your stack is applauding quietly.', earned: (s) => s.lines >= 10 },
  { id: 'speed-demon', title: 'Speed Demon', quip: 'Level 5. The blocks are now falling with opinions.', earned: (s) => s.level >= 5 },
  { id: 'old-school-cheater', title: 'Old-School Cheater', quip: 'Up, up, down, down... the blocks are unimpressed but groovy.', earned: (s) => (s.cheats ?? 0) >= 1 },
  { id: 'spotless', title: 'Spotless', quip: 'A perfect clear. The janitor has nothing left to do.', earned: (s) => (s.perfectClears ?? 0) >= 1 },
  { id: 'combo-cooker', title: 'Combo Cooker', quip: 'Four clears in a row. The stack never saw it coming.', earned: (s) => (s.maxCombo ?? 0) >= 4 },
  { id: 'close-call', title: 'Close Call', quip: 'You escaped the danger zone. Your heart rate would like a word.', earned: (s) => (s.dangerEscapes ?? 0) >= 1 },
  { id: 'demolition-crew', title: 'Demolition Crew', quip: '25 blocks blasted. The insurance company is on line two.', earned: (s) => (s.blocksBlasted ?? 0) >= 25 },
  { id: 'five-digits', title: 'Five-Digit Club', quip: '10,000 points. Please do not tell the keyboard.', earned: (s) => s.score >= 10000 }
];

export function getNewAchievements(stats: RunStats, unlocked: ReadonlySet<string>): Achievement[] {
  return ACHIEVEMENT_RULES
    .filter((rule) => !unlocked.has(rule.id) && rule.earned(stats))
    .map(({ id, title, quip }) => ({ id, title, quip }));
}

const KONAMI_CODE = ['arrowup', 'arrowup', 'arrowdown', 'arrowdown', 'arrowleft', 'arrowright', 'arrowleft', 'arrowright', 'b', 'a'];

export type KonamiStep = { progress: number; completed: boolean };

export function advanceKonami(progress: number, key: string): KonamiStep {
  const safeProgress = Number.isInteger(progress) && progress >= 0 && progress < KONAMI_CODE.length ? progress : 0;
  const pressed = key.toLowerCase();
  if (pressed === KONAMI_CODE[safeProgress]) {
    const next = safeProgress + 1;
    return next === KONAMI_CODE.length ? { progress: 0, completed: true } : { progress: next, completed: false };
  }
  return { progress: pressed === KONAMI_CODE[0] ? 1 : 0, completed: false };
}

export type LevelMood = { title: string; quip: string };

const LEVEL_MOODS: LevelMood[] = [
  { title: 'Sunday Stroll', quip: 'The blocks are drifting down like feathers.' },
  { title: 'Mildly Concerned', quip: 'The blocks have noticed you.' },
  { title: 'Caffeinated', quip: 'Third coffee. The pieces feel it too.' },
  { title: 'Sweaty Palms', quip: 'Your keyboard is warm. That is not normal.' },
  { title: 'Gravity Has Opinions', quip: 'The blocks are now falling with intent.' },
  { title: 'Hold My Juice Box', quip: 'Things are getting spicy.' },
  { title: 'Blink And You Lose', quip: 'Please do not blink.' },
  { title: 'Absolute Mayhem', quip: 'Nobody knows what is happening. Keep stacking.' }
];

export function getLevelMood(level: number): LevelMood {
  const safeLevel = Number.isFinite(level) ? Math.max(1, Math.floor(level)) : 1;
  return LEVEL_MOODS[Math.min(safeLevel, LEVEL_MOODS.length) - 1];
}

export type BestScoreNote = { kicker: string; copy: string };

const NEW_BEST_QUIPS = ['Your past self is shaking in its boots.', 'The old record has been escorted out of the building.', 'Screenshot this. Nobody will believe you.'];

export function getBestScoreNote(score: number, previousBest: number, seed: number = Math.random()): BestScoreNote | null {
  if (!Number.isFinite(score) || score <= 0) return null;
  const safePrevious = Number.isFinite(previousBest) ? Math.max(0, previousBest) : 0;
  if (score < safePrevious) return null;
  if (score === safePrevious) {
    return { kicker: 'TIED YOUR BEST', copy: 'Exactly your record. Either skill or déjà vu.' };
  }
  const safeSeed = Number.isFinite(seed) ? Math.min(Math.max(seed, 0), 0.999999) : 0;
  const quip = NEW_BEST_QUIPS[Math.floor(safeSeed * NEW_BEST_QUIPS.length)];
  if (safePrevious === 0) {
    return { kicker: 'FIRST SCORE ON THE BOARD', copy: `${score.toLocaleString('en-US')} points. The leaderboard has been born. ${quip}` };
  }
  return { kicker: 'NEW PERSONAL BEST', copy: `Beat your record by ${(score - safePrevious).toLocaleString('en-US')} points. ${quip}` };
}

export type AwayNote = { kicker: string; title: string; copy: string };

const AWAY_NOTES: { title: string; copy: string }[] = [
  { title: 'Where did you go?', copy: 'The blocks paused out of politeness. They are judging you quietly.' },
  { title: 'Tab-hopping detected.', copy: 'Whatever you are reading, the stack was more interesting.' },
  { title: 'We froze time for you.', copy: 'The pieces are holding very still. Do not make it weird.' },
  { title: 'Gone for a snack?', copy: 'Fair. The stack will be here, pretending it did not move.' }
];

export function getAwayNote(seed: number = Math.random()): AwayNote {
  const safeSeed = Number.isFinite(seed) ? Math.min(Math.max(seed, 0), 0.999999) : 0;
  const note = AWAY_NOTES[Math.floor(safeSeed * AWAY_NOTES.length)];
  return { kicker: 'AUTO-PAUSED', ...note };
}

export const DANGER_HEIGHT = 16;

export type DangerNote = { label: string; quip: string; critical: boolean };

export function getStackHeight(board: ReadonlyArray<ReadonlyArray<unknown>>): number {
  const top = board.findIndex((row) => row.some((cell) => cell !== null));
  return top === -1 ? 0 : board.length - top;
}

const DANGER_QUIPS = ['The ceiling is getting friendly.', 'Your stack is now a skyscraper. Zoning laws apply.', 'The blocks can see the exit. It is the top.'];
const CRITICAL_QUIPS = ['Do not look up. Just do not.', 'One more piece and the stack files for divorce.', 'This is fine. This is fine. This is fine.'];

export function getDangerNote(height: number, seed: number = Math.random()): DangerNote | null {
  if (!Number.isFinite(height) || height < DANGER_HEIGHT) return null;
  const critical = height >= DANGER_HEIGHT + 2;
  const quips = critical ? CRITICAL_QUIPS : DANGER_QUIPS;
  const safeSeed = Number.isFinite(seed) ? Math.min(Math.max(seed, 0), 0.999999) : 0;
  return { label: critical ? 'CRITICAL STACK' : 'DANGER ZONE', quip: quips[Math.floor(safeSeed * quips.length)], critical };
}

// Blast Mode: an optional bomb piece that carves a crater into the stack.
export const BOMB_INTERVAL = 12;
export const BLAST_RADIUS = 2;

export function shouldDropBomb(drawCount: number, enabled: boolean): boolean {
  return enabled && Number.isInteger(drawCount) && drawCount > 0 && drawCount % BOMB_INTERVAL === 0;
}

export type Blast = { board: (PieceType | null)[][]; destroyed: number };

// Removes every block within Manhattan distance BLAST_RADIUS of the bomb without mutating the input board.
export function detonate(board: ReadonlyArray<ReadonlyArray<PieceType | null>>, x: number, y: number, radius: number = BLAST_RADIUS): Blast {
  let destroyed = 0;
  const next = board.map((row, rowIndex) => row.map((cell, columnIndex) => {
    if (cell !== null && Math.abs(rowIndex - y) + Math.abs(columnIndex - x) <= radius) {
      destroyed += 1;
      return null;
    }
    return cell;
  }));
  return { board: next, destroyed };
}

export function getBlastBonus(destroyed: number, level: number): number {
  const safeLevel = Number.isFinite(level) && level >= 1 ? Math.floor(level) : 1;
  return Math.max(0, Math.floor(destroyed)) * 15 * safeLevel;
}

const BLAST_QUIPS = [
  'Structural integrity is now a suggestion.',
  'That crater has excellent curb appeal.',
  'Somewhere, a demolition expert is crying with pride.'
];

export function getBlastCallout(destroyed: number, seed: number = Math.random()): ClearCallout {
  if (destroyed <= 0) return { label: 'DUD', quip: 'A bomb with nothing to blow up. Poetic, really.', intensity: 1 };
  const safeSeed = Number.isFinite(seed) ? Math.min(Math.max(seed, 0), 0.999999) : 0;
  const intensity = destroyed >= 9 ? 4 : destroyed >= 5 ? 3 : 2;
  return { label: `KABOOM · ${destroyed} BLOCK${destroyed === 1 ? '' : 'S'}`, quip: BLAST_QUIPS[Math.floor(safeSeed * BLAST_QUIPS.length)], intensity };
}
