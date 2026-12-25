import { test } from 'vitest';

import {
  createBoard,
  createPiece,
  rotate,
  getBestScoreNote
} from '../src/game';

// Measure how quickly a new game board is allocated.
test('Board creation', async ({ bench }) => {
  await bench('createBoard', () => {
    createBoard();
  }).run();
});

// Measure how quickly a new piece is created.
test('Piece creation', async ({ bench }) => {
  await bench('createPiece', () => {
    createPiece('T');
  }).run();
});

// Create the input outside the measured operation.
test('Piece rotation', async ({ bench }) => {
  const piece = createPiece('T');

  await bench('rotate', () => {
    rotate(piece.matrix);
  }).run();
});

// Use fixed inputs and seed for reproducibility.
test('Highscore calculation', async ({ bench }) => {
  await bench('getBestScoreNote', () => {
    getBestScoreNote(2500, 2000, 0);
  }).run();
});
