import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sectionNotes, queueText, aiWait } from '../src/core/pending.js';

const NOW = Date.parse('2026-12-21T13:20:00Z');
const finalRule = { id: 'f1', type: 'Rule', whoItAffects: null, lawsuitRisk: null, court: null, congress: null, commentsCount: null };
const proposal = { id: 'p1', type: 'Proposed Rule', whoItAffects: null, lawsuitRisk: null, court: null, congress: null, commentsCount: 1250 };

test('queue position becomes minutes: two readings, one pulse, one court check per five-minute run', () => {
  assert.equal(queueText(0, 2), 'Queued: about 5 minutes.');
  assert.equal(queueText(3, 2), 'Queued, 3 ahead of it: about 10 minutes.');
  assert.equal(queueText(2, 1), 'Queued, 2 ahead of it: about 15 minutes.');
});

test('the hourly AI limit says when it resumes, and only within the hour', () => {
  assert.equal(aiWait(Date.parse('2026-12-21T13:05:00Z'), NOW), 'Waiting for the hourly AI limit; resumes at 14:00 UTC.');
  assert.equal(aiWait(Date.parse('2026-12-21T12:05:00Z'), NOW), null);
  assert.equal(aiWait(null, NOW), null);
});

test('every empty section of a final rule says what it is waiting for', () => {
  const n = sectionNotes({ row: finalRule, now: NOW, courtEnabled: true, pulseEnabled: true });
  for (const k of ['read', 'comments', 'court', 'congress', 'lawsuit']) assert.ok(n[k], `${k} has a note`);
  assert.match(n.read, /^Not read yet/);
  assert.match(n.court, /^Federal courts not checked yet/);
  assert.match(n.congress, /^Congress not checked yet/);
  assert.match(n.comments, /^Final rules take no new comments/);
});

test('queued and limited states name the wait; missing keys point to Get started', () => {
  const queues = { impact: ['x', 'p1'], pulse: ['p1'], court: ['f1'] };
  const q = sectionNotes({ row: proposal, queues, now: NOW, pulseEnabled: true });
  assert.equal(q.read, 'Reading this rule. Queued, 1 ahead of it: about 5 minutes.');
  assert.equal(q.comments, 'Sampling the public comments. Queued: about 5 minutes.');
  assert.match(q.court, /^Not final yet/);
  assert.match(q.congress, /^Congress can only overturn a final rule/);
  const limited = sectionNotes({ row: proposal, queues, aiLimitedAt: Date.parse('2026-12-21T13:01:00Z'), now: NOW, pulseEnabled: true });
  assert.equal(limited.read, 'Waiting for the hourly AI limit; resumes at 14:00 UTC. This rule is queued and reads first when it resumes.');
  assert.match(limited.comments, /^Waiting for the hourly AI limit/);
  assert.match(sectionNotes({ row: proposal, now: NOW }).comments, /needs a Regulations\.gov API key \(see Get started\)/);
  assert.match(sectionNotes({ row: finalRule, now: NOW }).court, /needs a CourtListener token \(see Get started\)/);
  assert.equal(sectionNotes({ row: finalRule, queues, now: NOW, courtEnabled: true }).court, 'Checking federal courts and Congress. Queued: about 5 minutes.');
});

test('sections with content have no note; refused readings and presidential documents say why', () => {
  const full = { ...finalRule, whoItAffects: { groups: [{}] }, lawsuitRisk: { level: 'LOW' }, court: { status: 'NONE' }, congress: { involved: true }, fromProposal: { id: 'p0' }, pulse: { totalComments: 3 } };
  assert.deepEqual(sectionNotes({ row: full, now: NOW }), { read: null, comments: null, court: null, congress: null, lawsuit: null });
  assert.match(sectionNotes({ row: { ...finalRule, readRefused: true }, now: NOW }).read, /content filter declined/);
  assert.equal(sectionNotes({ row: { ...finalRule, presidential: true, type: 'Proclamation' }, now: NOW }).comments, 'Presidential documents are not open for public comment.');
  assert.match(sectionNotes({ row: { ...finalRule, congress: { involved: false, checkedAt: '2026-12-20T19:00:00Z' } }, now: NOW }).congress, /^No sign of Congress acting on this rule \(checked 2026-12-20\)/);
});
