import { test } from 'node:test';
import assert from 'node:assert/strict';
import { provenance, provenanceLine, promptVersion, sha256 } from '../src/core/provenance.js';

test('same input, same hash; any change to the input or prompt changes it', () => {
  const a = provenance({ model: 'm', systemPrompt: 'S', version: 5, inputs: ['one', 'two'], at: '2026-12-21T03:50:00.000Z' });
  const b = provenance({ model: 'm', systemPrompt: 'S', version: 5, inputs: ['one', 'two'], at: '2026-12-22T00:00:00.000Z' });
  assert.equal(a.inputSha256, b.inputSha256);
  assert.notEqual(a.inputSha256, provenance({ model: 'm', systemPrompt: 'S', inputs: ['one', 'two!'], at: 'x' }).inputSha256);
  assert.notEqual(a.inputSha256, provenance({ model: 'm', systemPrompt: 'S2', inputs: ['one', 'two'], at: 'x' }).inputSha256);
  assert.equal(a.prompt, `v5-${sha256('S').slice(0, 8)}`);
  assert.equal(a.calls, 2);
  assert.match(a.inputSha256, /^[0-9a-f]{64}$/);
});

test('the prompt version follows the prompt text', () => {
  assert.notEqual(promptVersion('Label each comment.'), promptVersion('Label each comment!'));
});

test('the line says what was recorded, or that nothing was', () => {
  const p = provenance({ model: 'claude-sonnet-5-5', systemPrompt: 'S', inputs: ['x'], at: '2026-12-21T03:50:12.000Z' });
  assert.match(provenanceLine(p), /^How this was made: claude-sonnet-5-5, prompt [0-9a-f]{8}, 1 call, input SHA-256 [0-9a-f]{16}…, 2026-12-21 03:50 UTC\.$/);
  assert.match(provenanceLine(null), /not recorded/);
});
