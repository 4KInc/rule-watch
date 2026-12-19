import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  assess, keyDate, toGraphDocument, topicsFor, topicMatches, isImmigrationPresidential, STATUS,
} from '../src/core/rules.js';
import { toRules } from '../src/sync.js';

// Real Federal Register API responses for the immigration watch list (8 CFR, 20 CFR 655/656,
// 22 CFR 41/42/62, immigration proclamations and orders), one year to 2026-12-19.
const fixture = JSON.parse(readFileSync(new URL('./fixtures/fr-immigration-2026.json', import.meta.url)));
const rules = toRules(fixture.results, 'immigration');
const byId = Object.fromEntries(rules.map((r) => [r.id, r]));
const TODAY = '2026-12-19';

test('fixture is real, de-duplicated and has no Coast Guard rules', () => {
  assert.equal(rules.length, 62);
  assert.equal(new Set(rules.map((r) => r.id)).size, rules.length);
  assert.ok(fixture.results.every((d) => !(d.agencies || []).some((a) => a.slug === 'coast-guard')));
});

test('USCIS rules show as DHS, as the Federal Register files them', () => {
  assert.deepEqual(byId['2026-18631'].agencies, ['DHS']);
  assert.match(byId['2026-18631'].title, /60-Day Grace Period/);
});

test('PERM proposed rule works to its comment deadline', () => {
  const perm = byId['2026-23370'];
  assert.equal(perm.type, 'Proposed Rule');
  assert.deepEqual(keyDate(perm), { date: '2027-01-19', kind: 'Comments close' });
  assert.ok(perm.topics.includes('PERM / green card'));
  const r = assess(perm, null, TODAY);
  assert.equal(r.status, STATUS.NEEDS_OWNER);
  assert.equal(r.daysLeft, 31);
});

test('wage rule takes effect on 2027-02-09 and is tagged H-1B, PERM and Wages', () => {
  const wage = byId['2026-25225'];
  assert.equal(wage.type, 'Rule');
  assert.equal(keyDate(wage).date, '2027-02-09');
  assert.deepEqual(wage.topics, ['H-1B', 'PERM / green card', 'Wages']);
  const owned = assess(wage, { key: 'IMM-4', statusCategory: 'indeterminate', assignee: 'A. Attorney' }, TODAY);
  assert.equal(owned.status, STATUS.ON_TRACK);
  assert.equal(owned.owner, 'A. Attorney');
});

test('grace period, OPT fee and H-1B fee proposals carry their topics', () => {
  assert.ok(byId['2026-18631'].topics.includes('Grace period / stay'));
  assert.deepEqual(byId['2026-20660'].topics.filter((t) => t !== 'J-1'), ['F-1 / OPT', 'Fees']);
  assert.ok(byId['2026-17324'].topics.includes('H-1B'));
  assert.equal(assess(byId['2026-18631'], null, TODAY).status, STATUS.PASSED);
});

test('H-1B entry proclamation is kept, tagged from its own text, and has no stated date', () => {
  const p = byId['2026-19554'];
  assert.equal(p.type, 'Proclamation');
  assert.deepEqual(p.agencies, ['President']);
  assert.ok(p.topics.includes('H-1B') && p.topics.includes('Entry restrictions'));
  const r = assess(p, null, TODAY);
  assert.equal(r.status, STATUS.NO_DATE);
  assert.match(r.reason, /presidential document/);
});

test('holiday proclamations are not immigration documents', () => {
  assert.equal(isImmigrationPresidential({ title: 'Labor Day, 2026', abstract: null }), false);
  assert.equal(isImmigrationPresidential({ title: 'Restriction on Entry of Certain Nonimmigrant Workers' }), true);
  assert.ok(!rules.some((r) => /Labor Day|Flag Day/.test(r.title)));
});

test('topic words: "nonimmigrant visa" is not a green-card topic', () => {
  assert.deepEqual(topicsFor({ title: 'Nonimmigrant visa interviews', abstract: '' }), []);
  assert.deepEqual(topicsFor({ title: 'Immigrant visa processing', abstract: '' }), ['PERM / green card']);
});

test('topic filter accepts the ways people write a visa type', () => {
  for (const q of ['H-1B', 'h1b', 'H1B']) assert.ok(topicMatches('H-1B', q));
  assert.ok(topicMatches('F-1 / OPT', 'OPT'));
  assert.ok(topicMatches('PERM / green card', 'perm'));
  assert.ok(topicMatches('Grace period / stay', 'grace period'));
  assert.ok(!topicMatches('H-1B', 'H-4'));
  assert.ok(!topicMatches('H-1B', ''));
});

test('graph document lists topics and labels them for search', () => {
  const doc = toGraphDocument(byId['2026-25225'], ['IMM-4'], new Date('2026-12-19T00:00:00Z'));
  assert.match(doc['atlassian:document'].content.text, /Topics \(from the title and summary\): H-1B, PERM \/ green card, Wages/);
  assert.ok(doc['atlassian:document'].labels.includes('h-1b'));
  assert.equal(doc.displayName.startsWith('Labor: '), true);
});
