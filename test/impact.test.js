import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  htmlToText, normalize, pickPassages, parseImpact, summarizeImpact, impactTargets, impactLine, worstSeverity, IMPACT_VERSION, PASSAGE_CHARS,
} from '../src/core/impact.js';
import { findingsDoc } from '../src/core/findings.js';

// The grace-period proposal (2026-18631) as the Federal Register serves its full text.
const TEXT = fs.readFileSync(new URL('./fixtures/fr-2026-18631.txt', import.meta.url), 'utf8');
const RULE = { id: '2026-18631', title: 'Eliminating the Discretionary 60-Day Grace Period', type: 'Proposed Rule', agencies: ['DHS'], publishedOn: '2026-09-11' };

test('rule HTML becomes plain text without the site help box', () => {
  assert.equal(htmlToText('<p>Fee &amp; cost&nbsp;<b>$100</b></p>'), 'Fee & cost $100');
  assert.ok(TEXT.startsWith('Department of Homeland Security'));
});

test('quotes are checked ignoring case, curly quotes and printed-page markers', () => {
  assert.equal(normalize('rule out the ( printed page 57824) possibility'), 'rule out the possibility');
  assert.ok(normalize(TEXT).includes(normalize('DHS does not rule out the possibility that some portion')));
});

test('long rules are cut to the summary plus sentences with people and figures', () => {
  const p = pickPassages(TEXT);
  assert.ok(TEXT.length > PASSAGE_CHARS && p.length <= PASSAGE_CHARS);
  assert.ok(p.includes('approximately 2,886 unique entities'));
  assert.ok(p.startsWith('Department of Homeland Security'));
});

const REPLY = JSON.stringify({ summary: ['Ends the up-to-60-day grace period for workers whose job ends.', 'They must leave or change status at once.', 3], groups: [
  { group: 'Workers whose employer withdrew their petition', visaTypes: ['H-1B', 'L-1', 'O-1', 'TN'], effect: 'LOSES_STATUS', what: 'No 60 days to find a new job or change status before leaving',
    number: 'approximately 5,178 E-1, E-2, E-3, H-1B, H-1B1, L-1, O-1 or TN nonimmigrant workers', cost: null },
  { group: 'Employers filing a change of employer petition', visaTypes: [], effect: 'MORE_PROCESS', what: 'Less time to hire workers already in the US',
    number: 'approximately 9,999 employers would be affected', cost: 'null' },
  { group: 'Made-up effect', effect: 'CATASTROPHIC', what: 'x' },
] });

test('severity comes from the effect by a fixed table; figures not in the text are dropped', () => {
  const r = parseImpact(`Here you go: ${REPLY}`, TEXT);
  assert.equal(r.groups.length, 2);
  assert.deepEqual(r.summary, ['Ends the up-to-60-day grace period for workers whose job ends.', 'They must leave or change status at once.']);
  assert.equal(r.groups[0].severity, 'SEVERE');
  assert.equal(r.groups[1].severity, 'MODERATE');
  assert.equal(r.overall, 'SEVERE');
  assert.match(r.groups[0].number, /5,178/);
  assert.equal(r.groups[1].number, null);
  assert.equal(r.droppedFigures, 1);
  assert.throws(() => parseImpact('no json here', TEXT));
  assert.equal(worstSeverity([{ severity: 'BENEFIT' }, { severity: 'LOW' }]), 'LOW');
  assert.equal(worstSeverity([{ severity: 'BENEFIT' }]), 'BENEFIT');
});

test('the stored result says how it was made, and the one-line summary labels it', () => {
  const impact = summarizeImpact({ parsed: parseImpact(REPLY, TEXT), rule: RULE, at: '2026-12-19T00:00:00Z', textChars: TEXT.length, passageChars: 45000 });
  assert.match(impact.method, /fixed table/);
  assert.match(impact.method, /1 figure the AI gave could not be found/);
  assert.match(impactLine(impact), /^Severe: Workers whose employer withdrew their petition \(severe\)/);
  const doc = JSON.stringify(findingsDoc({ rule: RULE, impact, today: '2026-12-19' }));
  assert.match(doc, /Who it affects: Severe/);
  assert.match(doc, /Summary \(AI, from the rule text\)/);
  assert.match(doc, /approximately 5,178/);
  assert.doesNotMatch(doc, /9,999/);
});

test('every rule is read once, those with dates ahead first; failed ones retry after an hour, refused ones after a week', () => {
  const rules = [
    { id: 'old', publishedOn: '2026-01-01' },
    { id: 'busy', publishedOn: '2025-12-30', docket: { commentsCount: 34301 } },
    { id: 'open', publishedOn: '2026-11-17', commentsCloseOn: '2027-01-19' },
    { id: 'soon', publishedOn: '2026-12-11', effectiveOn: '2027-02-09' },
    { id: 'done', publishedOn: '2026-12-01' },
    { id: 'refused', publishedOn: '2026-12-02' },
    { id: 'failed', publishedOn: '2026-12-03' },
  ];
  const now = Date.parse('2026-12-19T00:00:00Z');
  const impacts = { done: { v: IMPACT_VERSION, at: '2026-12-18T00:00:00Z', groups: [] }, refused: { v: IMPACT_VERSION, at: '2026-12-18T00:00:00Z', refused: true, reason: 'moderation' }, failed: { v: IMPACT_VERSION, at: '2026-12-18T22:00:00Z', failed: true } };
  assert.deepEqual(impactTargets(rules, impacts, '2026-12-19', now, 5).map((r) => r.id), ['open', 'soon', 'busy', 'failed', 'old']);
  assert.deepEqual(impactTargets(rules, impacts, '2026-12-19', now + 8 * 86400000, 6).map((r) => r.id), ['open', 'soon', 'busy', 'failed', 'refused', 'old']);
});

test('hitting an hourly limit (AI cap, Regulations.gov) is told apart from a refusal', async () => {
  const { isQuota } = await import('../src/core/pulse.js');
  assert.equal(isQuota(new Error('Forge LLM usage quota exceeded. Apps that are not paid apps …')), true);
  assert.equal(isQuota(new Error('Regulations.gov rate limit reached (429); waiting for the next hour')), true);
  assert.equal(isQuota(new Error('Forge LLM model prompt disallowed: Politics')), false);
});

test('a cost must be a dollar amount the group pays, not a salary or a distance', () => {
  const reply = JSON.stringify({ groups: [{ group: 'Workers who lose their jobs', effect: 'LOSES_STATUS', what: 'x', number: null, cost: '$131,000 Median Annual Compensation' }] });
  const text = 'The workers earn $131,000 Median Annual Compensation and travel 50 miles. The fee is $215 per petition.';
  assert.equal(parseImpact(reply, text).groups[0].cost, null);
  const ok = JSON.stringify({ groups: [{ group: 'Employers', effect: 'NEW_COST', what: 'x', number: null, cost: 'The fee is $215 per petition' }] });
  assert.equal(parseImpact(ok, text).groups[0].cost, 'The fee is $215 per petition');
  const miles = JSON.stringify({ groups: [{ group: 'Workers', effect: 'NEW_COST', what: 'x', number: null, cost: 'travel 50 miles' }] });
  assert.equal(parseImpact(miles, text).droppedFigures, 1);
});
