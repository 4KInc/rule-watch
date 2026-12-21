import { test } from 'node:test';
import assert from 'node:assert/strict';
import { changeFacts, reportChanges } from '../src/core/changes.js';

const prop = { id: 'p', type: 'Proposed Rule', commentsCloseOn: '2026-12-01' };
const court = { status: 'VACATED', cases: [{ caseName: "Presidents' Alliance v. DHS", stage: { date: '2026-11-16' } }] };

test('facts: finalized, comments closed, court order, resolution introduced and passed', () => {
  const f = changeFacts({ rule: prop, stage: { finalizedAs: { id: '2026-30000', publishedOn: '2026-12-10' } }, today: '2026-12-21' });
  assert.deepEqual(f.map((x) => x.id), ['final:2026-30000', 'comments-closed']);
  const g = changeFacts({ rule: { id: 'f', type: 'Rule' }, court, congress: { resolutions: [{ label: 'S.J.Res. 213', introducedOn: '2026-09-14', stage: { label: 'Passed Senate', date: '2026-10-01' } }] }, today: '2026-12-21' });
  assert.deepEqual(g.map((x) => x.id), ["court:VACATED:Presidents' Alliance v. DHS", 'res:S.J.Res. 213', 'res:S.J.Res. 213:Passed Senate']);
  assert.match(g[0].text, /Automatic match from CourtListener; check the docket\.$/);
  assert.equal(changeFacts({ rule: { ...prop, commentsCloseOn: '2026-12-30' }, today: '2026-12-21' }).length, 0);
});

test('the first time is a baseline: nothing reported, nobody mentioned', () => {
  const facts = changeFacts({ rule: { id: 'f', type: 'Rule' }, court, today: '2026-12-21' });
  const r = reportChanges(null, facts, '2026-12-21');
  assert.equal(r.baseline, true);
  assert.deepEqual(r.fresh, []);
  assert.deepEqual(r.record.log, []);
  assert.equal(r.record.ids.length, 1);
});

test('each change is reported once, dated, newest first', () => {
  const day1 = reportChanges({ ids: [], log: [] }, changeFacts({ rule: { id: 'f', type: 'Rule' }, court, today: '2026-12-20' }), '2026-12-20');
  assert.equal(day1.fresh.length, 1);
  assert.deepEqual(day1.record.log, [{ date: '2026-12-20', text: day1.fresh[0].text }]);
  const congress = { resolutions: [{ label: 'H.J.Res. 215', introducedOn: '2026-12-21' }] };
  const facts2 = changeFacts({ rule: { id: 'f', type: 'Rule' }, court, congress, today: '2026-12-21' });
  const day2 = reportChanges(day1.record, facts2, '2026-12-21');
  assert.deepEqual(day2.fresh.map((x) => x.id), ['res:H.J.Res. 215']);
  assert.equal(day2.record.log[0].date, '2026-12-21');
  assert.equal(day2.record.log[1].date, '2026-12-20');
  const day3 = reportChanges(day2.record, facts2, '2026-12-22');
  assert.deepEqual(day3.fresh, []);
  assert.equal(day3.record.log.length, 2);
});

test('a change that goes away and comes back is not reported twice', () => {
  const a = reportChanges({ ids: [], log: [] }, [{ id: 'x', text: 'X' }], '2026-12-20');
  const b = reportChanges(a.record, [], '2026-12-21');
  const c = reportChanges(b.record, [{ id: 'x', text: 'X' }], '2026-12-22');
  assert.deepEqual(c.fresh, []);
});
