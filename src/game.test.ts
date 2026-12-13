
import { describe, it, expect } from 'vitest';
import { createBoard, createPiece, getClearCallout, getGameOverMessage, getNewAchievements, rotate, SHAPES } from './game';
import type { RunStats } from './game';

describe('createBoard', () => {

  it('creates a board with 20 rows', () => {
    const board = createBoard();
    expect(board).toHaveLength(20);
  });

  it('creates 10 columns per row', () => {
    const board = createBoard();

    board.forEach(row => {
      expect(row).toHaveLength(10);
    });
  });

  it('initializes all cells with null', () => {
    const board = createBoard();
    expect(board.flat().every(cell => cell === null)).toBe(true);
  });

  it('creates independent rows', () => {
    const board = createBoard();
    board[0][0] = 'T';

    expect(board[1][0]).toBeNull();
  });
});

describe('createPiece', () => {

  it('creates the correct piece type', () => {
    const piece = createPiece('T');
    expect(piece.type).toBe('T');
  });

  it('creates the correct shape', () => {
    const piece = createPiece('T');
    expect(piece.matrix).toEqual(SHAPES.T);
  });

  it('spawns the piece horizontally centered', () => {
    const piece = createPiece('O');
    expect(piece.x).toBe(4);
  });

  it('spawns the piece at the top', () => {
    const piece = createPiece('I');
    expect(piece.y).toBe(0);
  });

  it('does not modify the original shape', () => {
    const piece = createPiece('O');
    piece.matrix[0][0] = 0;

    expect(SHAPES.O[0][0]).toBe(1);
  });
});

describe('rotate', () => {

  it('rotates a matrix clockwise', () => {
    const matrix = [
      [1, 2],
      [3, 4]
    ];

    expect(rotate(matrix)).toEqual([
      [3, 1],
      [4, 2]
    ]);
  });

  it('rotates a horizontal I piece vertically', () => {
    expect(rotate([[1, 1, 1, 1]])).toEqual([
      [1],
      [1],
      [1],
      [1]
    ]);
  });

  it('returns the original shape after four rotations', () => {
    const original = SHAPES.T;
    let matrix = original;

    for (let i = 0; i < 4; i++) {
      matrix = rotate(matrix);
    }

    expect(matrix).toEqual(original);
  });
});


describe('getGameOverMessage', () => {
  it('roasts a zero-line run', () => {
    const message = getGameOverMessage(0, 0, 0);
    expect(message.kicker).toBe('SPEEDRUN TO THE CEILING');
    expect(message.copy).toContain('Zero lines');
  });

  it('picks higher tiers for higher scores', () => {
    expect(getGameOverMessage(600, 4, 0).kicker).toBe('WARMING UP');
    expect(getGameOverMessage(3000, 20, 0).kicker).toBe('RESPECTABLE CHAOS');
    expect(getGameOverMessage(50000, 90, 0).kicker).toBe('LEGENDARY STACKER');
  });

  it('mentions cleared lines with correct grammar', () => {
    expect(getGameOverMessage(600, 1, 0).copy).toContain('(1 line cleared)');
    expect(getGameOverMessage(600, 5, 0).copy).toContain('(5 lines cleared)');
  });

  it('survives out-of-range seeds', () => {
    for (const seed of [-1, 1, 5, NaN]) {
      const message = getGameOverMessage(9000, 10, seed);
      expect(message.title).toBeTruthy();
      expect(message.copy).toBeTruthy();
    }
  });
});

describe('getClearCallout', () => {
  it('returns nothing when no lines were cleared', () => {
    expect(getClearCallout(0)).toBeNull();
    expect(getClearCallout(-1)).toBeNull();
    expect(getClearCallout(1.5)).toBeNull();
  });

  it('names each clear size and scales intensity', () => {
    expect(getClearCallout(1)).toMatchObject({ label: 'SINGLE', intensity: 1 });
    expect(getClearCallout(2)).toMatchObject({ label: 'DOUBLE', intensity: 2 });
    expect(getClearCallout(3)).toMatchObject({ label: 'TRIPLE', intensity: 3 });
    expect(getClearCallout(4)).toMatchObject({ label: 'TETRIS!', intensity: 4 });
  });

  it('caps oversized clears at Tetris and survives bad seeds', () => {
    expect(getClearCallout(9)?.label).toBe('TETRIS!');
    expect(getClearCallout(2, Number.NaN)?.quip).toBeTruthy();
    expect(getClearCallout(2, 5)?.quip).toBeTruthy();
  });
});

describe('getNewAchievements', () => {
  const base: RunStats = { score: 0, lines: 0, level: 1, holds: 0, hardDrops: 0, pauses: 0, tetrises: 0 };

  it('awards nothing for a fresh run', () => {
    expect(getNewAchievements(base, new Set())).toEqual([]);
  });

  it('awards every achievement whose condition is met', () => {
    const ids = getNewAchievements({ ...base, lines: 4, tetrises: 1, holds: 5, pauses: 3 }, new Set()).map((a) => a.id);
    expect(ids).toEqual(['first-line', 'hold-music', 'coffee-break', 'tetris']);
  });

  it('never awards the same achievement twice', () => {
    const stats = { ...base, lines: 1, score: 9000, level: 5, hardDrops: 20 };
    const unlocked = new Set(getNewAchievements(stats, new Set()).map((a) => a.id));
    expect(unlocked.size).toBe(4);
    expect(getNewAchievements(stats, unlocked)).toEqual([]);
  });
});
