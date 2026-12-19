import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  normalizeRule, parseComplianceDate, keyDate, assess, sortRows, summarize, toGraphDocument, daysBetween, STATUS,
} from '../src/core/rules.js';

// Real Federal Register API response: CFPB and OCC rules and proposed rules, Sep to Dec 2026.
const fixture = JSON.parse(readFileSync(new URL('./fixtures/fr-cfpb-occ-2026q4.json', import.meta.url)));
const rules = fixture.results.map(normalizeRule);
const byId = Object.fromEntries(rules.map((r) => [r.id, r]));
const regX = byId['2026-25387'];
const proposed = rules.find((r) => r.type === 'Proposed Rule');
const TODAY = '2026-12-18';

test('fixture is real and complete', () => {
  assert.equal(rules.length, 13);
  assert.ok(rules.every((r) => r.id && r.title && r.url.startsWith('https://www.federalregister.gov/')));
});

test('compliance date is read from the published dates text', () => {
  assert.equal(regX.effectiveOn, '2027-03-01');
  assert.equal(regX.complianceOn, '2027-12-13');
  assert.deepEqual(keyDate(regX), { date: '2027-12-13', kind: 'Compliance date' });
});

test('no compliance date unless the text states one', () => {
  assert.equal(parseComplianceDate('This final rule is effective January 1, 2027.'), null);
  assert.equal(parseComplianceDate(''), null);
  assert.equal(parseComplianceDate('The compliance date is February 30, 2027.'), null);
  const plain = rules.find((r) => r.datesText === 'This final rule is effective January 1, 2027.');
  assert.deepEqual(keyDate(plain), { date: '2027-01-01', kind: 'Effective' });
});

test('proposed rules work to the comment deadline', () => {
  assert.equal(proposed.commentsCloseOn, '2026-10-01');
  assert.deepEqual(keyDate(proposed), { date: '2026-10-01', kind: 'Comments close' });
  assert.equal(assess(proposed, null, TODAY).status, STATUS.PASSED);
});

test('agencies are mapped to short names, untracked ones dropped', () => {
  const joint = rules.find((r) => r.agencySlugs.length === 4 && r.agencySlugs.includes('consumer-financial-protection-bureau'));
  assert.deepEqual(joint.agencies, ['OCC', 'Federal Reserve', 'CFPB']);
});

test('status: no work item means it needs an owner', () => {
  const a = assess(regX, null, TODAY);
  assert.equal(a.status, STATUS.NEEDS_OWNER);
  assert.equal(a.daysLeft, daysBetween(TODAY, '2027-12-13'));
});

test('status: work item without assignee still needs an owner', () => {
  assert.equal(assess(regX, { key: 'CMP-1', statusCategory: 'new', assignee: null }, TODAY).status, STATUS.NEEDS_OWNER);
});

test('status: owned and far away is on track; within 30 days is at risk', () => {
  const work = { key: 'CMP-1', statusCategory: 'indeterminate', assignee: 'Dana' };
  assert.equal(assess(regX, work, TODAY).status, STATUS.ON_TRACK);
  const soon = rules.find((r) => r.id && keyDate(r)?.date === '2027-01-01');
  const a = assess(soon, work, TODAY);
  assert.equal(a.status, STATUS.AT_RISK);
  assert.equal(a.daysLeft, 14);
});

test('status: past the date with open work is overdue, with no work is in effect; done is done', () => {
  const past = rules.find((r) => r.type === 'Rule' && keyDate(r)?.date === '2026-11-02');
  assert.equal(assess(past, null, TODAY).status, STATUS.IN_EFFECT);
  assert.match(assess(past, null, TODAY).reason, /In force since 2026-11-02; no work item was opened/);
  assert.equal(assess(past, { key: 'CMP-2', statusCategory: 'indeterminate', assignee: 'Dana' }, TODAY).status, STATUS.OVERDUE);
  assert.equal(assess(past, { key: 'CMP-2', statusCategory: 'done', assignee: 'Dana' }, TODAY).status, STATUS.DONE);
});

test('status: a rule with no dates says so', () => {
  const noDate = rules.find((r) => !keyDate(r));
  assert.equal(assess(noDate, null, TODAY).status, STATUS.NO_DATE);
});

test('overview sorts most urgent first and counts each status', () => {
  const rows = rules.map((rule) => ({ rule, ...assess(rule, null, TODAY) }));
  const sorted = sortRows(rows);
  assert.equal(sorted[0].status, STATUS.NEEDS_OWNER);
  assert.equal(sortRows([...rows, { rule: rules[0], ...assess(rules[0], { key: 'CMP-9', statusCategory: 'new', assignee: 'Dana' }, '2030-01-01') }])[0].status, STATUS.OVERDUE);
  const s = summarize(rows);
  assert.equal(s.total, 13);
  assert.equal(Object.values(s.counts).reduce((x, y) => x + y, 0), 13);
});

test('graph document carries every date and the source, readable by the whole site', () => {
  const doc = toGraphDocument(regX, ['CMP-1'], new Date('2026-12-18T12:00:00Z'));
  const text = doc['atlassian:document'].content.text;
  assert.equal(doc.id, 'fr-2026-25387');
  assert.equal(doc['atlassian:document'].type.category, 'ARTICLE');
  assert.match(text, /Mandatory compliance date: 2027-12-13/);
  assert.match(text, /Effective: 2027-03-01/);
  assert.match(text, /Federal Register document number: 2026-25387/);
  assert.match(text, /Source: https:\/\/www\.federalregister\.gov\//);
  assert.deepEqual(doc.associations.set[0], { associationType: 'issueIdOrKeys', values: ['CMP-1'] });
  assert.equal(doc.permissions[0].accessControls[0].principals[0].type, 'ATLASSIAN_WORKSPACE');
});

import { isArchived } from '../src/archived.js';
test('archived work items are recognised from their history', () => {
  const h = (created, to) => ({ created, items: [{ fieldId: 'softArchived', to }] });
  assert.equal(isArchived({ changelog: { histories: [] } }), false);
  assert.equal(isArchived({ changelog: { histories: [h('2026-12-18T10:00:00Z', 'true')] } }), true);
  assert.equal(isArchived({ changelog: { histories: [h('2026-12-18T10:00:00Z', 'true'), h('2026-12-18T11:00:00Z', 'false')] } }), false);
});

test('phased compliance uses the earliest date, and unexplained dates are flagged', () => {
  const phased = 'This rule is effective March 1, 2027. The compliance date for large institutions is July 1, 2027; the compliance date for smaller institutions is January 1, 2028.';
  assert.equal(parseComplianceDate(phased), '2027-07-01');
  const rule = normalizeRule({ document_number: 'x1', type: 'Rule', title: 'Phased', agencies: [{ slug: 'consumer-financial-protection-bureau' }], effective_on: '2027-03-01', dates: phased, html_url: 'https://example.invalid' });
  assert.equal(keyDate(rule).date, '2027-07-01');
  const r = assess(rule, null, '2026-12-18');
  assert.equal(r.status, STATUS.NEEDS_OWNER);
  assert.equal(r.checkSource, true);
  assert.match(r.reason, /check the source/);
});

test('the saved rules: only dates the key date does not explain are flagged', () => {
  const flagged = rules.filter((r) => assess(r, null, '2026-12-18').checkSource).map((r) => r.id).sort();
  // Regulation X (effective + compliance date) and the interim final rule (effective + comment
  // deadline, both in the API fields) are explained; the penalty adjustment's two applicability
  // dates are not.
  assert.deepEqual(flagged, ['2026-23851']);
  const regX = rules.find((r) => r.id === '2026-25387');
  assert.equal(assess(regX, null, '2026-12-18').checkSource, false);
});
