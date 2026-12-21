import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dateGaps } from '../src/core/dategaps.js';

const { rules } = JSON.parse(readFileSync(new URL('./fixtures/dev-status-2026-12-21.json', import.meta.url)));

test('the vacated duration-of-status rule is a gap for the court and for Congress', () => {
  const g = dateGaps(rules);
  const dos = g.gaps.find((x) => x.id === '2026-14439');
  assert.ok(dos.reasons.some((r) => r.startsWith('court: Vacated')));
  assert.ok(dos.reasons.some((r) => /S\.J\.Res\. 213/.test(r)));
});

test('possible court action and dismissed cases are not counted; plain in-effect rules are not gaps', () => {
  const g = dateGaps(rules);
  assert.ok(g.possible.some((p) => p.id === '2026-00321'));
  assert.ok(!g.gaps.some((x) => x.id === '2026-00321'));
  assert.ok(!g.gaps.some((x) => x.id === '2026-14539')); // Castillo v. Rubio, dismissed
  assert.ok(!g.gaps.some((x) => x.id === '2026-00830'));
  assert.equal(g.total, 61);
});

test('corrections and extensions count as later documents', () => {
  const g = dateGaps([{ id: 'C1-2026-1', title: 'X', status: 'NO DATE' }, { id: '2', title: 'Y; Extension of Comment Period', status: 'NO DATE' }, { id: '3', title: 'Z', status: 'IN EFFECT' }]);
  assert.equal(g.byKind.later, 2);
  assert.equal(g.gaps.length, 2);
});
