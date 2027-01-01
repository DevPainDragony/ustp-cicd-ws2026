
import { describe, it, expect } from 'vitest';
import { BOMB_INTERVAL, COLUMNS, detonate, getBlastBonus, getBlastCallout, getShape, shouldDropBomb, advanceKonami, createBoard, getAwayNote, createPiece, getBestScoreNote, getClearCallout, getComboBonus, getComboCallout, getDangerNote, getGameOverMessage, getLevelMood, getNewAchievements, getPerfectClearBonus, getPerfectClearCallout, getStackHeight, rotate, SHAPES } from './game';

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
  it('pays nothing for the first clear or invalid combos', () => {
    expect(getComboBonus(0, 1)).toBe(0);
    expect(getComboBonus(1, 5)).toBe(0);
    expect(getComboBonus(2.5, 1)).toBe(0);
  });

  it('grows with the chain and scales by level', () => {
    expect(getComboBonus(2, 1)).toBe(50);
    expect(getComboBonus(4, 3)).toBe(450);
    expect(getComboBonus(3, NaN)).toBe(100);
  });
});

describe('getComboCallout', () => {
  it('stays quiet for a lone clear or no clear', () => {
    expect(getComboCallout(1, 1, 0)).toBeNull();
    expect(getComboCallout(0, 3, 0)).toBeNull();
  });

  it('labels the chain and bumps intensity', () => {
    expect(getComboCallout(2, 3, 0)?.label).toBe('DOUBLE · COMBO x3');
    expect(getComboCallout(1, 2, 0)?.intensity).toBe(2);
    expect(getComboCallout(4, 2, 0)?.intensity).toBe(4);
  });

  it('survives bad seeds', () => {
    expect(getComboCallout(1, 2, NaN)?.quip).toBe('Back-to-back! The blocks cannot keep up.');
  });
});

describe('getLevelMood', () => {
  it('names each level and starts calm', () => {
    expect(getLevelMood(1).title).toBe('Sunday Stroll');
    expect(getLevelMood(2).title).toBe('Mildly Concerned');
  });

  it('caps at the final mood for huge levels', () => {
    expect(getLevelMood(99).title).toBe('Absolute Mayhem');
  });

  it('survives bad levels', () => {
    expect(getLevelMood(NaN).title).toBe('Sunday Stroll');
    expect(getLevelMood(-3).title).toBe('Sunday Stroll');
    expect(getLevelMood(2.9).title).toBe('Mildly Concerned');
  });
});

describe('getBestScoreNote', () => {
  it('stays quiet for zero scores and non-records', () => {
    expect(getBestScoreNote(0, 0, 0)).toBeNull();
    expect(getBestScoreNote(400, 500, 0)).toBeNull();
  });

  it('celebrates the very first score', () => {
    const note = getBestScoreNote(1200, 0, 0);
    expect(note?.kicker).toBe('FIRST SCORE ON THE BOARD');
    expect(note?.copy).toContain('1,200 points');
  });

  it('reports the margin of a new record', () => {
    const note = getBestScoreNote(2500, 2000, 0);
    expect(note?.kicker).toBe('NEW PERSONAL BEST');
    expect(note?.copy).toContain('by 500 points');
  });

  it('acknowledges ties', () => {
    expect(getBestScoreNote(700, 700, 0)?.kicker).toBe('TIED YOUR BEST');
  });

  it('survives bad inputs', () => {
    expect(getBestScoreNote(NaN, 10, 0)).toBeNull();
    expect(getBestScoreNote(50, NaN, NaN)?.kicker).toBe('FIRST SCORE ON THE BOARD');
  });
});

describe('getAwayNote', () => {
  it('always labels the overlay as an auto-pause', () => {
    expect(getAwayNote(0).kicker).toBe('AUTO-PAUSED');
  });

  it('picks different quips across the seed range', () => {
    expect(getAwayNote(0).title).not.toBe(getAwayNote(0.99).title);
  });

  it('survives bad seeds', () => {
    expect(getAwayNote(NaN).title).toBe(getAwayNote(0).title);
    expect(getAwayNote(5).title).toBe(getAwayNote(0.999999).title);
  });
});

describe('getStackHeight', () => {
  it('is zero for an empty board', () => {
    expect(getStackHeight(createBoard())).toBe(0);
  });

  it('measures from the highest block down to the floor', () => {
    const board = createBoard();
    board[19][0] = 'I';
    expect(getStackHeight(board)).toBe(1);
    board[4][3] = 'T';
    expect(getStackHeight(board)).toBe(16);
  });
});

describe('getDangerNote', () => {
  it('stays quiet while the stack is safe', () => {
    expect(getDangerNote(15, 0)).toBeNull();
    expect(getDangerNote(NaN, 0)).toBeNull();
  });

  it('warns in the danger zone and escalates near the ceiling', () => {
    expect(getDangerNote(16, 0)).toMatchObject({ label: 'DANGER ZONE', critical: false });
    expect(getDangerNote(18, 0)).toMatchObject({ label: 'CRITICAL STACK', critical: true });
  });

  it('survives bad seeds', () => {
    expect(getDangerNote(17, NaN)?.quip).toBe(getDangerNote(17, 0)?.quip);
  });
});

describe('Close Call achievement', () => {
  it('unlocks after escaping the danger zone once', () => {
    const base = { score: 0, lines: 0, level: 1, tetrises: 0, holds: 0, hardDrops: 0, pauses: 0 };
    expect(getNewAchievements({ ...base, dangerEscapes: 1 }, new Set()).map((a) => a.id)).toEqual(['close-call']);
    expect(getNewAchievements({ ...base, dangerEscapes: 0 }, new Set())).toEqual([]);
  });
});

describe('Blast Mode', () => {
  it('drops a bomb every few pieces, only when enabled', () => {
    expect(shouldDropBomb(BOMB_INTERVAL, true)).toBe(true);
    expect(shouldDropBomb(BOMB_INTERVAL * 2, true)).toBe(true);
    expect(shouldDropBomb(BOMB_INTERVAL, false)).toBe(false);
    expect(shouldDropBomb(BOMB_INTERVAL + 1, true)).toBe(false);
    expect(shouldDropBomb(0, true)).toBe(false);
  });

  it('spawns the bomb as a single cell', () => {
    expect(getShape('BOMB')).toEqual([[1]]);
    expect(createPiece('BOMB').matrix).toEqual([[1]]);
  });

  it('destroys only blocks inside the blast diamond and leaves the input untouched', () => {
    const board = createBoard();
    board[10][5] = 'T';
    board[12][5] = 'I';
    board[12][6] = 'I';
    board[14][5] = 'O';
    board[15][5] = 'L';
    const result = detonate(board, 5, 11);
    expect(result.destroyed).toBe(3);
    expect(result.board[10][5]).toBeNull();
    expect(result.board[12][6]).toBeNull();
    expect(result.board[14][5]).toBe('O');
    expect(result.board[15][5]).toBe('L');
    expect(board[10][5]).toBe('T');
  });

  it('handles bombs at the board edge', () => {
    const board = createBoard();
    board[19][0] = 'Z';
    board[19][COLUMNS - 1] = 'S';
    const result = detonate(board, 0, 19);
    expect(result.destroyed).toBe(1);
    expect(result.board[19][COLUMNS - 1]).toBe('S');
  });

  it('scores per block scaled by level and survives bad inputs', () => {
    expect(getBlastBonus(4, 1)).toBe(60);
    expect(getBlastBonus(4, 3)).toBe(180);
    expect(getBlastBonus(-2, NaN)).toBe(0);
  });

  it('calls out duds and scales the boom', () => {
    expect(getBlastCallout(0).label).toBe('DUD');
    expect(getBlastCallout(1).label).toBe('KABOOM · 1 BLOCK');
    expect(getBlastCallout(9).intensity).toBe(4);
    expect(getBlastCallout(3, NaN).quip.length).toBeGreaterThan(0);
  });

  it('awards Demolition Crew after enough blasted blocks', () => {
    const base = { score: 0, lines: 0, level: 1, tetrises: 0, holds: 0, hardDrops: 0, pauses: 0 };
    expect(getNewAchievements({ ...base, blocksBlasted: 25 }, new Set()).map((a) => a.id)).toEqual(['demolition-crew']);
  });
});
