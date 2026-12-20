import test from 'node:test';
import assert from 'node:assert/strict';
import { lawsuitRisk, lawsuitLine } from '../src/core/lawsuit.js';

const impact = (overall, sevs) => ({ overall, groups: sevs.map((s, i) => ({ group: `G${i}`, severity: s })) });
const pulse = ({ oppose = 0, sampled = 40, total = 0, orgs = [] }) => ({ sampled, totalComments: total, percent: { oppose }, organizations: { list: orgs } });
const org = (name, label, known = false) => ({ name, label, known });

test('severe rule with organized opposition and many comments is High', () => {
  const r = lawsuitRisk({
    rule: { type: 'Proposed Rule' },
    impact: impact('SEVERE', ['SEVERE', 'SEVERE', 'HIGH']),
    pulse: pulse({ oppose: 80, total: 34301, orgs: [org('AILA', 'CHANGE_OR_WITHDRAW', true), org('U.S. Chamber of Commerce', 'CHANGE_OR_WITHDRAW', true), org('NAFSA', 'CHANGE_OR_WITHDRAW', true)] }),
  });
  assert.equal(r.level, 'HIGH');
  assert.equal(r.points, 3 + 1 + 1 + 3 + 2 + 2);
  assert.equal(r.scope, 'if finalized as proposed');
  assert.deepEqual(r.missing, []);
  assert.match(lawsuitLine(r), /^High \(12 of 16 points, if finalized as proposed\)/);
});

test('clarification with few comments is Low; a supporting group counts only as commenting', () => {
  const r = lawsuitRisk({ rule: { type: 'Rule' }, impact: impact('LOW', ['LOW']), pulse: pulse({ oppose: 10, total: 120, orgs: [org('AILA', 'ADOPT', true)] }) });
  assert.equal(r.level, 'LOW');
  assert.equal(r.points, 1);
  const none = lawsuitRisk({ rule: { type: 'Rule' }, impact: impact('LOW', ['LOW']), pulse: pulse({ oppose: 10, total: 120 }) });
  assert.equal(none.points, 0);
  assert.match(lawsuitLine(none), /no risk factors found/);
  assert.equal(r.scope, null);
});

test("one known opposing group, many comments, interim final rule reaches High", () => {
  const r = lawsuitRisk({ rule: { type: 'Rule', action: 'Interim final rule; request for comments.' }, impact: impact('MODERATE', ['MODERATE']), pulse: pulse({ oppose: 45, total: 2000, orgs: [org('SHRM', 'CHANGE_OR_WITHDRAW', true), org('Acme LLC', 'CHANGE_OR_WITHDRAW')] }) });
  assert.equal(r.points, 1 + 1 + 2 + 1 + 1 + 2);
  assert.equal(r.level, 'HIGH');
});

test('no reading and no pulse gives no score; missing parts are named', () => {
  assert.equal(lawsuitRisk({ rule: { type: 'Proposed Rule' } }), null);
  const r = lawsuitRisk({ rule: { type: 'Proposed Rule' }, impact: impact('HIGH', ['HIGH']) });
  assert.deepEqual(r.missing, ['comment pulse']);
  assert.match(r.method, /not a probability/);
});

test('letters attached from well-known groups still count as commenting; employers count as organizations burdened', () => {
  const r = lawsuitRisk({ rule: { type: 'Proposed Rule' }, impact: { overall: 'MODERATE', groups: [{ group: 'Employers filing change-of-employer petitions', severity: 'MODERATE' }] },
    pulse: pulse({ oppose: 0, sampled: 0, total: 50, orgs: ['AILA', 'SHRM', 'NAFSA', 'AFL-CIO', 'TechNet'].map((n) => ({ name: n, known: true, label: null, attachmentOnly: true })) }) });
  assert.deepEqual(r.factors.map((f) => f.points), [1, 1, 2]);
  assert.match(r.factors[1].text, /^Burdens organizations/);
});
