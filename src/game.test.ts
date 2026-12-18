
import { describe, it, expect } from 'vitest';
import { advanceKonami, createBoard, createPiece, getClearCallout, getComboBonus, getGameOverMessage, getNewAchievements, getPerfectClearBonus, getPerfectClearCallout, rotate, SHAPES, withComboCallout } from './game';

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
  const base = { score: 0, lines: 0, level: 1, tetrises: 0, holds: 0, hardDrops: 0, pauses: 0 };

  it('awards nothing for a fresh run', () => {
    expect(getNewAchievements(base, new Set())).toEqual([]);
  });

  it('awards each milestone when its threshold is reached', () => {
    const ids = (patch: Partial<typeof base>) => getNewAchievements({ ...base, ...patch }, new Set()).map((a) => a.id);
    expect(ids({ lines: 1 })).toEqual(['first-blood']);
    expect(ids({ tetrises: 1, lines: 4 })).toContain('tetris-time');
    expect(ids({ holds: 5 })).toEqual(['hold-hoarder']);
    expect(ids({ hardDrops: 10 })).toEqual(['gravity-fan']);
    expect(ids({ pauses: 3 })).toEqual(['coffee-break']);
    expect(ids({ level: 5 })).toEqual(['speed-demon']);
    expect(ids({ score: 10000 })).toEqual(['five-digits']);
  });

  it('never awards an already unlocked achievement twice', () => {
    const result = getNewAchievements({ ...base, lines: 10 }, new Set(['first-blood']));
    expect(result.map((a) => a.id)).toEqual(['line-collector']);
  });
});

describe('advanceKonami', () => {
  it('advances on the next correct key and ignores case', () => {
    expect(advanceKonami(0, 'ArrowUp').progress).toBe(1);
    expect(advanceKonami(1, 'arrowup').progress).toBe(2);
    expect(advanceKonami(8, 'B').progress).toBe(9);
  });

  it('completes on the final key and resets progress', () => {
    expect(advanceKonami(9, 'a').completed).toBe(true);
    expect(advanceKonami(9, 'a').progress).toBe(0);
    expect(advanceKonami(4, 'arrowleft').completed).toBe(false);
  });

  it('restarts on a wrong key but keeps a fresh first arrow', () => {
    expect(advanceKonami(5, 'x').progress).toBe(0);
    expect(advanceKonami(3, 'arrowup').progress).toBe(1);
    expect(advanceKonami(-4, 'arrowup').progress).toBe(1);
  });
});

describe('getPerfectClearBonus', () => {
  it('rewards an empty board after a clear, scaled by level', () => {
    expect(getPerfectClearBonus(1, 0, 1)).toBe(2000);
    expect(getPerfectClearBonus(4, 0, 3)).toBe(6000);
  });

  it('gives nothing while blocks remain or nothing was cleared', () => {
    expect(getPerfectClearBonus(2, 1, 1)).toBe(0);
    expect(getPerfectClearBonus(0, 0, 1)).toBe(0);
  });

  it('treats invalid levels as level one', () => {
    expect(getPerfectClearBonus(1, 0, 0)).toBe(2000);
    expect(getPerfectClearBonus(1, 0, NaN)).toBe(2000);
  });
});

describe('getPerfectClearCallout', () => {
  it('announces a perfect clear at top intensity', () => {
    expect(getPerfectClearCallout(0).label).toBe('PERFECT CLEAR!');
    expect(getPerfectClearCallout(0).intensity).toBe(5);
  });

  it('picks different quips by seed and survives bad seeds', () => {
    expect(getPerfectClearCallout(0.99).quip).toBe('Not a single block left. Suspicious.');
    expect(getPerfectClearCallout(NaN).quip).toBe('The board is so clean you can see your reflection.');
  });
});

describe('getComboBonus', () => {
  it('only pays from the second consecutive clear, scaled by level', () => {
    expect(getComboBonus(1, 1)).toBe(0);
    expect(getComboBonus(2, 1)).toBe(50);
    expect(getComboBonus(4, 3)).toBe(450);
  });

  it('ignores invalid combos and treats invalid levels as one', () => {
    expect(getComboBonus(0, 1)).toBe(0);
    expect(getComboBonus(2.5, 1)).toBe(0);
    expect(getComboBonus(2, NaN)).toBe(50);
  });
});

describe('withComboCallout', () => {
  const single = { label: 'SINGLE', quip: 'Tidy.', intensity: 1 as const };

  it('leaves the callout alone without a combo', () => {
    expect(withComboCallout(single, 1, 0)).toBe(single);
  });

  it('adds the combo count and bonus while keeping label and intensity', () => {
    const result = withComboCallout(single, 3, 100, 0);
    expect(result.label).toBe('SINGLE');
    expect(result.intensity).toBe(1);
    expect(result.quip).toContain('COMBO x3 (+100)');
  });

  it('survives bad seeds', () => {
    expect(withComboCallout(single, 2, 50, NaN).quip).toContain('COMBO x2');
  });
});

describe('combo-chef achievement', () => {
  it('unlocks at a four-clear combo', () => {
    const base = { score: 0, lines: 0, level: 1, tetrises: 0, holds: 0, hardDrops: 0, pauses: 0 };
    expect(getNewAchievements({ ...base, maxCombo: 3 }, new Set()).map((a) => a.id)).not.toContain('combo-chef');
    expect(getNewAchievements({ ...base, maxCombo: 4 }, new Set()).map((a) => a.id)).toContain('combo-chef');
  });
});
