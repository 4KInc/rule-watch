import { test } from 'node:test';
import assert from 'node:assert/strict';
import { healthRows, readingProgress, SOURCES } from '../src/core/health.js';

const NOW = Date.parse('2026-12-21T13:30:00Z');

test('each source shows OK, an error newer than its last success, a rate limit within the hour, or a missing key', () => {
  const rows = healthRows({
    federalregister: { lastOk: '2026-12-21T13:00:00Z' },
    regulations: { lastOk: '2026-12-21T12:00:00Z', lastError: { at: '2026-12-21T13:10:00Z', text: 'Regulations.gov rate limit reached (429)' }, limitedAt: '2026-12-21T13:10:00Z' },
    courtlistener: { lastOk: '2026-12-21T13:20:00Z', lastError: { at: '2026-12-21T09:00:00Z', text: 'CourtListener 500' } },
    llm: { lastOk: '2026-12-21T10:00:00Z', lastError: { at: '2026-12-21T11:00:00Z', text: 'quota' }, limitedAt: '2026-12-21T11:00:00Z' },
  }, { now: NOW, keys: { govinfo: false } });
  const by = Object.fromEntries(rows.map((r) => [r.key, r]));
  assert.equal(rows.length, SOURCES.length);
  assert.equal(by.federalregister.state, 'OK');
  assert.equal(by.regulations.state, 'RATE LIMITED');
  assert.match(by.regulations.note, /^Rate limit reached at 13:10 UTC/);
  assert.equal(by.courtlistener.state, 'OK'); // an old error, fixed since
  assert.equal(by.courtlistener.lastError.text, 'CourtListener 500');
  assert.equal(by.llm.state, 'ERROR'); // the limit has expired but nothing has worked since
  assert.equal(by.govinfo.state, 'NO KEY');
});

test('a source never used says so', () => {
  assert.equal(healthRows({}, { now: NOW }).find((r) => r.key === 'courtlistener').state, 'NOT USED YET');
});

test('reading progress counts readings, pulses for proposals with comments, and court checks for final rules', () => {
  const rules = [
    { id: 'a', type: 'Rule' }, { id: 'b', type: 'Rule' },
    { id: 'p', type: 'Proposed Rule', docket: { commentsCount: 40 } },
    { id: 'q', type: 'Proposed Rule', docket: { commentsCount: 0 } },
    { id: 'r', type: 'Proposed Rule' },
  ];
  const p = readingProgress(rules, { impacts: { a: { groups: [{}] }, p: { refused: true } }, pulses: { p: {} }, courts: { b: {} } });
  assert.equal(p.text, 'Rules read: 2 of 5 · comment pulses: 1 of 1 · court checks: 1 of 2');
});
