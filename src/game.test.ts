
import { describe, it, expect } from 'vitest';
import { createBoard, createPiece, getGameOverMessage, rotate, SHAPES } from './game';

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
  it('roasts a zero score differently from a positive score', () => {
    expect(getGameOverMessage(0, () => 0).title).toBe('Bold strategy.');
    expect(getGameOverMessage(10, () => 0).title).toBe('Warm-up complete.');
  });

  it('picks higher tiers for higher scores', () => {
    expect(getGameOverMessage(1000, () => 0).title).toBe('Respectable wobble.');
    expect(getGameOverMessage(5000, () => 0).title).toBe('Block whisperer.');
    expect(getGameOverMessage(1_000_000, () => 0).title).toBe('Legendary stack.');
  });

  it('never indexes out of range when random returns 1', () => {
    const message = getGameOverMessage(20000, () => 1);
    expect(message.title).toBe('Okay, show-off.');
  });
});
