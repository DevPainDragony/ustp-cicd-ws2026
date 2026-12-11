export const COLUMNS = 10;
export const ROWS = 20;

export type PieceType = 'I' | 'O' | 'T' | 'S' | 'Z' | 'J' | 'L';
export type Matrix = number[][];

export type Piece = {
  type: PieceType;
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

export function createPiece(type: PieceType): Piece {
  const matrix = SHAPES[type].map((row) => [...row]);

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
