import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stageLinks } from '../src/core/rules.js';
import {
  plainText, pagePlan, coverageText, spread, parseLabels, parseThemes, replyText, summarizePulse, topComments, moodLine, pulseTargets, stancePrompt, themesPrompt, STANCE,
} from '../src/core/pulse.js';
import { toRules } from '../src/sync.js';

const fixture = JSON.parse(readFileSync(new URL('./fixtures/fr-immigration-2026.json', import.meta.url)));
const rules = toRules(fixture.results, 'immigration');
const byId = Object.fromEntries(rules.map((r) => [r.id, r]));

test('docket facts come from the Federal Register', () => {
  assert.equal(byId['2026-23370'].docket.commentsCount, 1240);
  assert.equal(byId['2026-23370'].docket.documentId, 'ETA-2026-0133-0002');
  assert.equal(byId['2026-18631'].docket.commentsCount, 34302);
});

test('the wage proposal and its final rule are linked by RIN', () => {
  const links = stageLinks(rules);
  assert.equal(links['2026-06017'].finalizedAs.id, '2026-25225');
  assert.equal(links['2026-25225'].fromProposal.id, '2026-06017');
  assert.equal(links['2026-25225'].fromProposal.commentsCount, 1322);
  assert.equal(links['2026-23370'], undefined, 'PERM proposal is not final yet');
});

test('the sample spreads over a small docket, and reads a large one from both ends', () => {
  assert.deepEqual(pagePlan(0), []);
  assert.deepEqual(pagePlan(1240).map((x) => `${x.page}${x.sort}`), ['1postedDate', '3postedDate', '5postedDate']);
  assert.deepEqual(pagePlan(34302).map((x) => `${x.page}${x.sort}`), ['1postedDate', '20postedDate', '1-postedDate', '20-postedDate']);
  assert.equal(coverageText(1240), 'spread across the docket');
  assert.match(coverageText(34302), /oldest 5,000 and half from the newest 5,000/);
  assert.deepEqual(spread([1, 2, 3, 4, 5, 6, 7, 8], 4), [1, 3, 5, 7]);
});

test('model replies are parsed by position and anything malformed stays unclassified', () => {
  const text = 'Here: {"labels":[{"n":1,"label":"ADOPT","why":"wants stronger worker protection"},{"n":3,"label":"MAYBE"},{"n":2,"label":"CHANGE_OR_WITHDRAW","why":"hurts students"}]}';
  const out = parseLabels(text, 3);
  assert.equal(out[0].label, STANCE.ADOPT);
  assert.equal(out[1].label, STANCE.CHANGE);
  assert.equal(out[2], null);
  assert.deepEqual(parseLabels('not json', 2), [null, null]);
  assert.equal(replyText({ choices: [{ message: { content: [{ type: 'text', text: 'NEITHER' }] } }] }), 'NEITHER');
  assert.deepEqual(parseThemes('{"change":["a","b","c","d"],"adopt":[]}'), { change: ['a', 'b', 'c'], adopt: [] });
});

test('pulse adds up, keeps refused comments visible, and names organizations only', () => {
  const classified = [
    { id: 'A-1', text: 'short', label: 'ADOPT' },
    { id: 'A-2', text: 'a long objection '.repeat(20), label: 'CHANGE_OR_WITHDRAW', organization: 'Example Bar Association' },
    { id: 'A-3', text: 'form letter', label: 'CHANGE_OR_WITHDRAW', duplicates: 900 },
    { id: 'A-4', text: 'unclear', label: 'NEITHER' },
    { id: 'A-5', text: 'blocked text', label: null },
  ];
  const p = summarizePulse({ total: 1240, classified, themes: null, docket: { docketId: 'D', documentId: 'D-2', url: 'u' }, at: '2026-12-19T00:00:00Z' });
  assert.deepEqual(p.counts, { ADOPT: 1, CHANGE_OR_WITHDRAW: 2, NEITHER: 1, BLOCKED: 1 });
  assert.deepEqual(p.percent, { support: 25, oppose: 50, neutral: 25 });
  assert.equal(p.campaigns, 1);
  assert.equal(p.top[0].who, 'Example Bar Association');
  assert.equal(p.top[1].duplicates, 900);
  assert.ok(p.top.every((c) => c.who === 'Example Bar Association' || c.who === 'Individual commenter'));
  assert.match(moodLine(p), /50% oppose or ask for changes · 25% support · 25% neutral \(AI estimate, 5 of 1,240 comments\)/);
  assert.equal(topComments([]).length, 0);
  assert.equal(p.sample.length, 5);
  assert.equal(p.sample[4].label, 'BLOCKED');
  assert.ok(p.sample.every((c) => !('firstName' in c) && !('lastName' in c)));
});

test('pulse targets: open proposals first, then the most commented; fresh pulses are skipped', () => {
  const today = '2026-12-19'; const now = Date.parse('2026-12-19T12:00:00Z');
  const t = pulseTargets(rules, {}, today, now, 3).map((r) => r.id);
  assert.equal(t[0], '2026-23370'); // PERM, open until 2027-01-19, 1,240 comments
  assert.ok(t.includes('2026-18631')); // grace period, 34,302 comments, closed
  const fresh = { '2026-23370': { at: '2026-12-19T06:00:00Z' } };
  assert.ok(!pulseTargets(rules, fresh, today, now, 3).some((r) => r.id === '2026-23370'));
});

test('the prompt gives the proposal and numbered comments, and asks for JSON only', () => {
  const prompt = stancePrompt(byId['2026-23370'], [{ text: 'Please withdraw this.' }, { text: '' }]);
  assert.match(prompt, /^Proposal: Modernizing the Labor Market Test/);
  assert.match(prompt, /\[1\] Please withdraw this\.\n\[2\] \(no text; see attachment\)/);
  assert.match(prompt, /Reply as JSON/);
});

test('comment HTML is shown as plain text', () => {
  assert.equal(plainText('I oppose &quot;this&quot;<br/><br/>rule &mdash; DHS&#39;s plan'), 'I oppose "this"  rule — DHS\'s plan');
});

test('a refused reason summary is flagged, not hidden', () => {
  const p = summarizePulse({ total: 1, classified: [{ id: 'X-1', label: 'ADOPT', text: 'yes' }], themes: null, docket: {}, at: 'now' });
  assert.equal(p.themesMissing, true);
  assert.deepEqual(p.themes, { change: [], adopt: [] });
});

test('comments to read first include both sides', () => {
  const long = 'x'.repeat(900);
  const classified = [
    { id: 'A-1', label: 'CHANGE_OR_WITHDRAW', text: long }, { id: 'A-2', label: 'CHANGE_OR_WITHDRAW', text: long },
    { id: 'A-3', label: 'CHANGE_OR_WITHDRAW', text: long }, { id: 'A-4', label: 'CHANGE_OR_WITHDRAW', text: long },
    { id: 'B-1', label: 'ADOPT', text: 'short yes' }, { id: 'C-1', label: 'NEITHER', text: 'hm' },
  ];
  const top = topComments(classified);
  assert.deepEqual(top.map((c) => c.id), ['A-1', 'A-2', 'B-1', 'A-3']);
});

test('the reasons summary can be built from the short reasons alone', () => {
  const c = [{ id: 'A-1', label: 'CHANGE_OR_WITHDRAW', text: 'long letter text here', why: 'Too little time to find work' }];
  const p = themesPrompt({ title: 'T' }, c, { fromReasons: true });
  assert.ok(p.includes('Too little time to find work'));
  assert.ok(!p.includes('long letter text here'));
});

test('comment text decodes entities, including ones encoded twice', () => {
  assert.equal(plainText('20 CFR &amp;sect;&amp;sect; 656.3 &sect; 1 &#8212; caf&eacute; &#x2019;'), '20 CFR §§ 656.3 § 1 — café ’');
});

test('comments longer than the model reads are marked, and the method says how many', () => {
  const long = 'I oppose this rule. '.repeat(100); // 2,000 characters
  const p = summarizePulse({ total: 2, classified: [{ id: 'A', label: 'CHANGE_OR_WITHDRAW', text: long }, { id: 'B', label: 'ADOPT', text: 'Yes.' }], themes: null, docket: {}, at: 'now' });
  assert.equal(p.truncated, 1);
  assert.equal(p.sample[0].truncated, true);
  assert.equal(p.sample[1].truncated, undefined);
  assert.match(p.method, /1 of the 2 were longer than 1,500 characters; their labels come from the first 1,500\./);
});
