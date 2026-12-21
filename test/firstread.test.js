import { test } from 'node:test';
import assert from 'node:assert/strict';
import { firstReadPlan, KEY_RULES } from '../src/core/rules.js';

test('a new install reads the three key rules first, each step only where it applies', () => {
  const rules = [
    { id: '2026-99999', type: 'Rule' },
    { id: '2026-14439', type: 'Rule' },
    { id: '2026-18631', type: 'Proposed Rule', docket: { id: 'USCIS-2026-0001' } },
    { id: '2026-23370', type: 'Proposed Rule', docket: { id: 'ETA-2026-0002' } },
  ];
  assert.deepEqual(KEY_RULES, ['2026-23370', '2026-18631', '2026-14439']);
  assert.deepEqual(firstReadPlan(rules), {
    impact: ['2026-23370', '2026-18631', '2026-14439'],
    pulse: ['2026-23370', '2026-18631'],
    court: ['2026-14439'],
  });
});

test('key rules this site did not sync are skipped; a proposal without a docket gets no comment pulse', () => {
  const plan = firstReadPlan([{ id: '2026-18631', type: 'Proposed Rule' }, { id: '2026-00001', type: 'Rule' }]);
  assert.deepEqual(plan, { impact: ['2026-18631'], pulse: [], court: [] });
  assert.deepEqual(firstReadPlan([]), { impact: [], pulse: [], court: [] });
});
