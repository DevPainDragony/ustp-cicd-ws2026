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

const MESSAGES = {
  record: [
    { kicker: 'NEW PERSONAL BEST', title: 'You just beat yourself.', copy: 'Past you is filing a formal complaint.' },
    { kicker: 'NEW PERSONAL BEST', title: 'Record smashed!', copy: 'The high score board needs a moment to recover.' },
  ],
  noLines: [
    { kicker: 'ZERO LINES CLEARED', title: 'Abstract art, I guess?', copy: 'Bold strategy: never clear anything, just vibe.' },
    { kicker: 'ZERO LINES CLEARED', title: 'The blocks won this one.', copy: 'They are very proud of themselves.' },
  ],
  tetris: [
    { kicker: 'RUN COMPLETE', title: 'Stack of dreams, floor of regrets.', copy: 'The tower was glorious while it lasted.' },
    { kicker: 'RUN COMPLETE', title: 'Gravity filed a complaint.', copy: 'It says you were being unreasonably tall.' },
  ],
  steady: [
    { kicker: 'RUN COMPLETE', title: 'That was a good one.', copy: 'Every great run starts with another.' },
    { kicker: 'RUN COMPLETE', title: 'Nicely stacked, badly ended.', copy: 'The I piece was hiding on purpose. Probably.' },
  ],
} satisfies Record<string, GameOverMessage[]>;

export function pickGameOverMessage(
  score: number,
  lines: number,
  previousBest: number,
  random: () => number = Math.random
): GameOverMessage {
  let pool: GameOverMessage[];
  if (score > 0 && score > previousBest) pool = MESSAGES.record;
  else if (lines === 0) pool = MESSAGES.noLines;
  else if (lines >= 20) pool = MESSAGES.tetris;
  else pool = MESSAGES.steady;

  const index = Math.min(pool.length - 1, Math.floor(random() * pool.length));
  return pool[index];
}
