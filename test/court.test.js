import test from 'node:test';
import assert from 'node:assert/strict';
import { withCourtStatus, citationForms, titlePhrase, searchQuery, acceptDocket, entryStage, caseStage, courtSummary, courtLine, courtTargets } from '../src/core/court.js';

test('search uses the title phrase and both citation forms', () => {
  assert.deepEqual(citationForms('91 FR 41234'), ['91 FR 41234', '91 Fed. Reg. 41234']);
  assert.equal(titlePhrase('Visas: Visa Bond Program'), 'Visas: Visa Bond Program');
  assert.equal(titlePhrase('Establishing a Fixed Time Period of Admission; Correction'), 'Establishing a Fixed Time Period of Admission');
  assert.equal(searchQuery({ title: 'Signatures on Immigration Benefit Requests', citation: '91 FR 100' }), '"Signatures on Immigration Benefit Requests" OR "91 FR 100" OR "91 Fed. Reg. 100"');
});

test('a docket must be filed after publication and name a federal party', () => {
  const rule = { publishedOn: '2026-07-17' };
  assert.ok(acceptDocket({ caseName: "Presidents' Alliance v. Department of Homeland Security", dateFiled: '2026-08-01' }, rule));
  assert.ok(!acceptDocket({ caseName: "Presidents' Alliance v. Department of Homeland Security", dateFiled: '2026-06-01' }, rule));
  assert.ok(!acceptDocket({ caseName: 'Smith v. Acme Corp.', dateFiled: '2026-08-01' }, rule));
});

test('stages come from the entry text: motions are not rulings, denials do not block', () => {
  assert.equal(entryStage('COMPLAINT against Department of Homeland Security filed by Plaintiffs.'), 'FILED');
  assert.equal(entryStage('MOTION for Preliminary Injunction by Plaintiffs'), 'MOTION');
  assert.equal(entryStage('ORDER granting 15 Motion for Preliminary Injunction; the effective date of the rule is postponed under 5 U.S.C. 705'), 'BLOCKED');
  assert.equal(entryStage('ORDER denying 15 Motion for Preliminary Injunction'), null);
  assert.equal(entryStage('MEMORANDUM AND ORDER on cross-motions for summary judgment. Plaintiffs\' motion is GRANTED and the rule is VACATED.'), 'VACATED');
  assert.equal(entryStage('MOTION to Vacate by Plaintiffs'), 'MOTION');
  assert.equal(entryStage('NOTICE OF APPEAL as to 40 Order by Defendants'), 'APPEAL');
  assert.equal(entryStage('[Proposed] Order granting preliminary injunction'), null);
});

test('the case keeps its most advanced stage and the entry that shows it', () => {
  const s = caseStage([
    { number: 1, date: '2026-08-01', description: 'COMPLAINT against DHS' },
    { number: 30, date: '2026-09-14', description: 'ORDER granting motion for preliminary injunction' },
    { number: 52, date: '2026-11-16', description: 'MEMORANDUM AND ORDER granting summary judgment; the rule is hereby VACATED' },
    { number: 55, date: '2026-11-20', description: 'NOTICE OF APPEAL by Defendants' },
  ]);
  assert.equal(s.stage, 'VACATED');
  assert.equal(s.entry, 52);
  assert.equal(caseStage([]).stage, 'FILED');
});

test('summary and line; targets skip proposals and recent checks', () => {
  const sum = courtSummary({ checkedAt: '2026-12-20T00:00:00Z', query: 'q', cases: [
    { caseName: 'A v. DHS', court: 'D. Mass.', dateFiled: '2026-08-01', stage: { stage: 'VACATED', date: '2026-11-16', text: 'rule is VACATED' } },
    { caseName: 'B v. DHS', court: 'N.D. Cal.', dateFiled: '2026-08-05', stage: { stage: 'FILED', date: null, text: null } },
  ] });
  assert.equal(sum.status, 'VACATED');
  assert.match(courtLine(sum), /^Vacated: A v\. DHS \(D\. Mass\., filed 2026-08-01\); latest key entry 2026-11-16: "rule is VACATED"; 2 cases found/);
  assert.match(courtLine(courtSummary({ checkedAt: '2026-12-20T00:00:00Z', query: 'q', cases: [] })), /^No lawsuit found/);
  const now = Date.parse('2026-12-20T00:00:00Z');
  const rules = [{ id: 'p', type: 'Proposed Rule' }, { id: 'a', type: 'Rule', publishedOn: '2026-01-01' }, { id: 'b', type: 'Rule', publishedOn: '2026-02-01' }, { id: 'c', type: 'Proclamation', publishedOn: '2026-03-01' }];
  const courts = { c: { checkedAt: '2026-12-19T00:00:00Z' } };
  assert.deepEqual(courtTargets(rules, courts, { a: 9, b: 2 }, now, 3, 5).map((r) => r.id), ['a', 'b']);
});

test('a vacatur or block overrides the date status and names the case; other stages do not', () => {
  const base = { status: 'IN EFFECT', reason: 'In force since 2026-09-15; no work item was opened.', owner: null };
  const court = { status: 'VACATED', cases: [{ caseName: "Presidents' Alliance v. DHS", court: 'D. Mass.', stage: { date: '2026-11-16' } }] };
  const r = withCourtStatus(base, court);
  assert.equal(r.status, 'VACATED BY COURT');
  assert.match(r.reason, /^A federal court vacated this rule on 2026-11-16 \(Presidents' Alliance v\. DHS, D\. Mass\.\)\. Automatic match/);
  assert.equal(withCourtStatus(base, { ...court, status: 'FILED' }).status, 'IN EFFECT');
  assert.equal(withCourtStatus(base, null), base);
});
