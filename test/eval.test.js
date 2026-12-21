import { test } from 'node:test';
import assert from 'node:assert/strict';
import { agreement, figureStats, evalReport } from '../src/core/eval.js';

test('agreement counts only reviewed rows and fills the matrix', () => {
  const a = agreement([
    { ai: 'ADOPT', human: 'ADOPT' }, { ai: 'CHANGE_OR_WITHDRAW', human: 'NEITHER' },
    { ai: 'NEITHER', human: 'NEITHER' }, { ai: 'ADOPT', human: null },
  ]);
  assert.equal(a.reviewed, 3); assert.equal(a.pending, 1); assert.equal(a.agree, 2);
  assert.equal(a.matrix.NEITHER.CHANGE_OR_WITHDRAW, 1);
  assert.equal(a.aiCounts.ADOPT, 2);
});

test('nothing reviewed: no rate, and the report says so', () => {
  const r = evalReport({ rows: [{ ai: 'ADOPT', human: null }], figures: [{ groups: 2, kept: 1, dropped: 1 }] });
  assert.equal(r.agreement.rate, null);
  assert.match(r.text, /not measured yet/);
  assert.match(r.text, /offered 2 figures; 1 was found/);
});

test('figure stats add up', () => {
  assert.deepEqual(figureStats([{ groups: 5, kept: 3, dropped: 1 }, { groups: 4, kept: 2, dropped: 1 }]), { rules: 2, groups: 9, kept: 5, dropped: 2, offered: 7 });
});
