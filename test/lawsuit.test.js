import test from 'node:test';
import assert from 'node:assert/strict';
import { lawsuitRisk, lawsuitLine, isOrgGroup } from '../src/core/lawsuit.js';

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
  assert.match(lawsuitLine(r), /^High, if finalized as proposed\. Several strong signs point to a court challenge\. What is at stake: people it covers could lose status/);
  assert.doesNotMatch(lawsuitLine(r), /\bpoints\b|of 16|\+\d/);
  assert.match(r.factors[1].text, /^Well-known organizations oppose it or ask for changes: AILA, U\.S\. Chamber of Commerce and NAFSA\./);
});

test('clarification with few comments is Low; a supporting group counts only as commenting', () => {
  const r = lawsuitRisk({ rule: { type: 'Rule' }, impact: impact('LOW', ['LOW']), pulse: pulse({ oppose: 10, total: 120, orgs: [org('AILA', 'ADOPT', true)] }) });
  assert.equal(r.level, 'LOW');
  assert.equal(r.points, 1);
  const none = lawsuitRisk({ rule: { type: 'Rule' }, impact: impact('LOW', ['LOW']), pulse: pulse({ oppose: 10, total: 120 }) });
  assert.equal(none.points, 0);
  assert.match(lawsuitLine(none), /Few signs of a court challenge so far\. No signs found\./);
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
  assert.deepEqual(r.missing, ['the public comments']);
  assert.match(r.method, /not a prediction/);
});

test('letters attached from well-known groups still count as commenting; employers count as organizations burdened', () => {
  const r = lawsuitRisk({ rule: { type: 'Proposed Rule' }, impact: { overall: 'MODERATE', groups: [{ group: 'Employers filing change-of-employer petitions', severity: 'MODERATE' }] },
    pulse: pulse({ oppose: 0, sampled: 0, total: 50, orgs: ['AILA', 'SHRM', 'NAFSA', 'AFL-CIO', 'TechNet'].map((n) => ({ name: n, known: true, label: null, attachmentOnly: true })) }) });
  assert.deepEqual(r.factors.map((f) => f.points), [2, 1, 1]);
  assert.match(r.factors[2].text, /^It puts the burden on organizations/);
  const w = lawsuitRisk({ rule: { type: 'Rule' }, impact: { overall: 'MODERATE', groups: [{ group: 'Foreign workers sponsored for EB-2/EB-3', severity: 'MODERATE' }] } });
  assert.ok(!w.factors.some((f) => /burden on organizations/.test(f.text)), 'sponsored workers are people, not organizations');
});

test('organizations are told from people by the group head noun; long lists are cut to three', () => {
  for (const g of ['Employers of F-1 OPT students', 'Designated and applicant regional centers', 'Employers/petitioners filing Form I-129 extensions', 'Small SEVP-certified institutions', 'PERM employers (EB-2/EB-3 sponsors)']) assert.ok(isOrgGroup(g), g);
  for (const g of ['Regional center investors (Form I-526E)', 'Designated School Officials and school administrators', 'Foreign workers sponsored for EB-2/EB-3', 'Promoters and persons involved with regional centers']) assert.ok(!isOrgGroup(g), g);
  const r = lawsuitRisk({ rule: { type: 'Rule' }, impact: impact('SEVERE', ['SEVERE', 'SEVERE', 'SEVERE', 'HIGH', 'HIGH']) });
  assert.match(r.factors[1].text, /^It hits several groups hard: G0, G1, G2 and 2 more\.$/);
});
