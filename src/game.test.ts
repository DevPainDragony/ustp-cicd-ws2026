
import { describe, it, expect } from 'vitest';
import { createBoard, createPiece, pickGameOverMessage, rotate, SHAPES } from './game';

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

describe('pickGameOverMessage', () => {
  it('celebrates a new personal best', () => {
    expect(pickGameOverMessage(500, 3, 100, () => 0).kicker).toBe('NEW PERSONAL BEST');
  });

  it('does not call a score of zero a record', () => {
    expect(pickGameOverMessage(0, 0, 0, () => 0).kicker).toBe('ZERO LINES CLEARED');
  });

  it('roasts runs without cleared lines when no record was set', () => {
    expect(pickGameOverMessage(50, 0, 1000, () => 0).kicker).toBe('ZERO LINES CLEARED');
  });

  it('uses the tall-tower pool for 20+ lines', () => {
    expect(pickGameOverMessage(5000, 25, 9000, () => 0).title).toContain('Stack of dreams');
  });

  it('falls back to the steady pool and tolerates random() === 1', () => {
    const message = pickGameOverMessage(300, 4, 9000, () => 1);
    expect(message.kicker).toBe('RUN COMPLETE');
    expect(message.title).toBeTruthy();
  });
});
