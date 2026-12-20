import test from 'node:test';
import assert from 'node:assert/strict';
import { nameFromTitle, isOrganization, knownOrg, findOrganizations, attachmentOnly, positionInLetter, knownSearchTerms, knownFromSearch } from '../src/core/orgs.js';
import { autoCreateTargets } from '../src/core/auto.js';
import { findingsDoc } from '../src/core/findings.js';

test('commenter names come from Regulations.gov titles; anonymous ones are skipped', () => {
  assert.equal(nameFromTitle('Comment from HWW Inc., dba Ad Club Advertising'), 'HWW Inc., dba Ad Club Advertising');
  assert.equal(nameFromTitle('Comment from Anonymous'), null);
  assert.equal(nameFromTitle('Anonymous public comment'), null);
});

test('people are not organizations; firms, groups and well-known names are', () => {
  assert.equal(isOrganization('Clendenen, Jason'), false);
  assert.equal(isOrganization('Dela CRuz, Mark Angelo'), false);
  assert.equal(isOrganization('ASHWIN KUMAR Suresh'), false);
  assert.equal(isOrganization('Swamy PK'), false);
  assert.equal(isOrganization('SUNRISE MEDICAL'), true);
  assert.equal(isOrganization('WA State University'), true);
  assert.equal(isOrganization('HWW Inc., dba Ad Club Advertising'), true);
  assert.equal(isOrganization('Kelley Career Advisory, LLC'), true);
  assert.equal(isOrganization('American Immigration Lawyers Association (AILA)'), true);
  assert.equal(knownOrg('AILA'), 'American Immigration Lawyers Association');
  assert.equal(knownOrg('NumbersUSA'), 'NumbersUSA');
  assert.equal(knownOrg('Smith, John'), null);
  assert.equal(knownOrg('Immigration Clinic, State University'), null);
  assert.equal(knownOrg('CLINIC'), 'Catholic Legal Immigration Network');
});

test('organizations are deduplicated and well-known groups come first', () => {
  const found = findOrganizations([
    { id: 'A-1', title: 'Comment from Kelley Career Advisory, LLC' },
    { id: 'A-2', title: 'Comment from Smith, Jane' },
    { id: 'A-3', title: 'Comment from American Immigration Lawyers Association' },
    { id: 'A-4', title: 'Comment from AILA' },
    { id: 'A-5', title: 'Comment from Anonymous' },
  ]);
  assert.deepEqual(found.map((o) => o.name), ['American Immigration Lawyers Association', 'Kelley Career Advisory, LLC']);
  assert.equal(found[0].known, true);
});

test('a comment that only points to an attachment is flagged', () => {
  assert.equal(attachmentOnly('See attached file(s)'), true);
  assert.equal(attachmentOnly('Please find enclosed the comments of the Society for Human Resource Management on the proposed rule.'), true);
  assert.equal(positionInLetter({ label: 'NEITHER', text: 'RE: DHS Docket No. USCIS-2026-0364' }), true);
  assert.equal(positionInLetter({ label: 'CHANGE_OR_WITHDRAW', text: 'We oppose it.' }), false);
  assert.equal(attachmentOnly(''), true);
  assert.equal(attachmentOnly('We oppose the proposed two-year layoff bar because it would block sponsorship at most large employers.'), false);
});

test('auto-create: nothing on the first sync, then only new rules on watched topics without a work item', () => {
  const rules = [
    { id: 'R1', topics: ['H-1B'] }, { id: 'R2', topics: ['EB-5'] }, { id: 'R3', topics: ['H-1B', 'Fees'] }, { id: 'R4', topics: [] },
  ];
  assert.deepEqual(autoCreateTargets({ rules, seen: null, topics: ['H-1B'] }), []);
  assert.deepEqual(autoCreateTargets({ rules, seen: ['R1'], topics: ['H-1B'] }).map((r) => r.id), ['R3']);
  assert.deepEqual(autoCreateTargets({ rules, seen: ['R1'], topics: ['H-1B'], linked: { R3: ['CLSD-1'] } }), []);
  assert.deepEqual(autoCreateTargets({ rules, seen: [], topics: [] }).map((r) => r.id), ['R1', 'R2', 'R3', 'R4']);
  const many = Array.from({ length: 25 }, (_, i) => ({ id: `N${i}`, topics: ['H-1B'] }));
  assert.equal(autoCreateTargets({ rules: many, seen: [], topics: ['H-1B'] }).length, 10);
});

test('key findings name organizations, mark AI estimates, and say what happened next', () => {
  const doc = findingsDoc({
    rule: { type: 'Proposed Rule' },
    pulse: {
      totalComments: 1146, url: 'https://www.regulations.gov/docket/X', sampled: 40,
      percent: { oppose: 68, support: 18, neutral: 15 }, themes: { change: ['Layoff bar too broad'], adopt: [] },
      organizations: { scanned: 1146, found: 2, more: 0, list: [
        { id: 'X-1', name: 'American Immigration Lawyers Association', known: true, label: 'CHANGE_OR_WITHDRAW', why: 'Asks to drop the layoff bar' },
        { id: 'X-2', name: 'Acme LLC', known: false, attachmentOnly: true },
      ] },
    },
    stage: { finalizedAs: { id: '2027-00001', url: 'https://example.gov', publishedOn: '2027-03-01' } },
    today: '2026-12-19',
  });
  const text = JSON.stringify(doc);
  assert.ok(text.includes('1,146 public comments'));
  assert.ok(text.includes('American Immigration Lawyers Association'));
  assert.ok(text.includes('(well-known group)'));
  assert.ok(text.includes('oppose or ask for changes'));
  assert.ok(text.includes('position is in an attached letter'));
  assert.ok(text.includes('finalized as '));
  assert.ok(text.includes('AI estimates'));
});

test('well-known groups are looked up by name, and only their own filings are kept', () => {
  const terms = knownSearchTerms();
  assert.ok(terms.includes('U.S. Chamber of Commerce'));
  assert.ok(terms.includes('American Immigration Lawyers Association'));
  assert.ok(terms.includes('Software Alliance'));
  // Real titles from the grace-period docket's search results (20 Dec 2026).
  const kept = knownFromSearch([
    { id: 'a', title: 'Comment Submitted by The American Immigration Lawyers Association and The American Immigration Council' },
    { id: 'b', title: 'Comment Submitted by lynn everitt' },
    { id: 'c', title: 'Comment Submitted by U.S. Chamber of Commerce' },
    { id: 'd', title: 'Comment Submitted by B Chambers' },
    { id: 'e', title: 'Comment Submitted by Anonymous' },
  ]).map((x) => x.id);
  assert.deepEqual(kept, ['a', 'c']);
  assert.equal(findOrganizations([{ id: 'c', title: 'Comment Submitted by U.S. Chamber of Commerce' }])[0].name, 'U.S. Chamber of Commerce');
});
