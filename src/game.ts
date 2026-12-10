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

export type GameOverMessage = { title: string; copy: string };

const GAME_OVER_MESSAGES: { minScore: number; messages: GameOverMessage[] }[] = [
  {
    minScore: 0,
    messages: [
      { title: 'Bold strategy.', copy: 'Scoring zero takes real commitment. The blocks are impressed.' },
      { title: 'The stack won.', copy: 'It was a close one. Well, not really, but it was polite about it.' },
    ],
  },
  {
    minScore: 1,
    messages: [
      { title: 'Warm-up complete.', copy: 'Consider that a stretch. The real run starts now.' },
      { title: 'Gravity says hi.', copy: 'It was always going to win. It has never lost a game.' },
    ],
  },
  {
    minScore: 1000,
    messages: [
      { title: 'Respectable wobble.', copy: 'Your tower leaned like a tourist photo, and we loved it.' },
      { title: 'Nice stacking!', copy: 'The blocks have asked to work with you again.' },
    ],
  },
  {
    minScore: 5000,
    messages: [
      { title: 'Block whisperer.', copy: 'Somewhere, a tiny pixel is telling its friends about you.' },
      { title: 'Plot twist: skill.', copy: 'We did not see this coming. Neither did the floor.' },
    ],
  },
  {
    minScore: 15000,
    messages: [
      { title: 'Legendary stack.', copy: 'Historians will argue about this run. Please take a bow.' },
      { title: 'Okay, show-off.', copy: 'The pieces are filing a complaint, but only out of respect.' },
    ],
  },
];

export function getGameOverMessage(score: number, random: () => number = Math.random): GameOverMessage {
  let tier = GAME_OVER_MESSAGES[0];
  for (const candidate of GAME_OVER_MESSAGES) {
    if (score >= candidate.minScore) tier = candidate;
  }
  const index = Math.min(tier.messages.length - 1, Math.floor(random() * tier.messages.length));
  return tier.messages[index];
}
