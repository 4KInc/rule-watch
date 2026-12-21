import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ruleTimeline } from '../src/core/timeline.js';
import { caseStage } from '../src/core/court.js';

// Real entries from Presidents' Alliance v. DHS (D. Mass. No. 1:26-cv-13799).
const DOS = { id: '2026-14439', type: 'Rule', title: 'Establishing a Fixed Time Period of Admission and an Extension of Stay Procedure for Nonimmigrant Academic Students, Exchange Visitors, and Representatives of Foreign Information Media', citation: '91 FR 44976', publishedOn: '2026-07-17', effectiveOn: '2026-09-15' };
const ENTRIES = [
  { number: 50, date: '2026-09-14', description: "District Judge F. Dennis Saylor, IV: MEMORANDUM AND ORDER ON MOTION FOR PRELIMINARY INJUNCTION. Plaintiffs' motion for APA § 705 relief, a preliminary injunction, or, in the alternative, summary judgment, is GRANTED to the extent that it seeks to postpone the effective date of the Final Rule pursuant to the Administrative Procedure Act, 5 U.S.C. § 705. To the extent that plaintiffs seek vacatur of the Final Rule, summary judgment, or other relief, the motion is DENIED without prejudice to its renewal.(MMM)" },
  { number: 53, date: '2026-09-30', description: 'NOTICE OF APPEAL as to 50 Memorandum & ORDER,, by Mullin Markwayne, United States Department of Homeland Security.' },
  { number: 73, date: '2026-11-16', description: "District Judge F. Dennis Saylor, IV: MEMORANDUM AND ORDER entered. Plaintiffs' motion for summary judgment is GRANTED. The Final Rule, entitled Establishing a Fixed Time Period of Admission and an Extension of Stay Procedure for Nonimmigrant Academic Students, Exchange Visitors, and Representatives of Foreign Information Media, 91 Fed. Reg. 44976 (July 17, 2026), is hereby VACATED pursuant to the Administrative Procedure Act, 5 U.S.C. § 706. So Ordered." },
];

test('duration of status: published, postponed, effective, appeal, vacated, from the real docket', () => {
  const stage = caseStage(ENTRIES, DOS);
  const court = { status: 'VACATED', cases: [{ caseName: "Presidents' Alliance v. DHS", dateFiled: '2026-08-18', url: 'https://www.courtlistener.com/docket/74661796/', stage }] };
  const congress = { resolutions: [{ label: 'S.J.Res. 213', introducedOn: '2026-09-14', url: 'https://www.congress.gov/bill/119th-congress/senate-joint-resolution/213', stage: { date: '2026-09-17', label: 'Placed on the calendar' } }] };
  const t = ruleTimeline({ rule: DOS, court, congress, today: '2026-12-21' });
  const line = t.map((e) => `${e.date} ${e.label}`);
  assert.deepEqual(line, [
    '2026-07-17 Published',
    '2026-08-18 Lawsuit filed',
    '2026-09-14 Effective date postponed by court',
    '2026-09-14 S.J.Res. 213 introduced',
    '2026-09-15 Effective',
    '2026-09-17 S.J.Res. 213: placed on the calendar',
    '2026-09-30 Appeal filed',
    '2026-11-16 Vacated by court',
    '2026-12-21 Today',
  ]);
  const vac = t.find((e) => e.label === 'Vacated by court');
  assert.match(vac.note, /docket entry 73\. Automatic match: check the source\.$/);
  assert.ok(t.find((e) => e.label === 'Published').note === undefined);
});

test('a proposal: proposed, comments close, finalized as, with today in place', () => {
  const t = ruleTimeline({
    rule: { id: 'p', type: 'Proposed Rule', publishedOn: '2026-08-01', commentsCloseOn: '2026-09-30', url: 'u' },
    stage: { finalizedAs: { id: '2026-30000', publishedOn: '2026-12-01', url: 'f' } },
    today: '2026-10-15',
  });
  assert.deepEqual(t.map((e) => e.label), ['Proposed', 'Comments close', 'Today', 'Finalized as 2026-30000']);
});

test('a court record saved before history was kept still shows its stage', async () => {
  const { ruleTimeline } = await import('../src/core/timeline.js');
  const court = { status: 'VACATED', cases: [{ caseName: 'A v. DHS', court: 'D. Mass.', dateFiled: '2026-08-18', url: 'u', stage: { stage: 'VACATED', date: '2026-11-16', entry: 73, text: 'x' } }] };
  const t = ruleTimeline({ rule: { id: 'r', type: 'Rule', publishedOn: '2026-07-17' }, court, today: '2026-12-21' });
  const labels = t.map((e) => `${e.date} ${e.label}`);
  assert.ok(labels.includes('2026-08-18 Lawsuit filed'));
  assert.ok(labels.includes('2026-11-16 Vacated by court'));
});
