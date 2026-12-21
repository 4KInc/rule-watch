// How an AI result was made: model, prompt version, SHA-256 of exactly what was sent, and when.
// The prompt version is a hash of the system prompt, so it changes whenever the prompt does.
// Pure (hashing only).
import { createHash } from 'node:crypto';

export const sha256 = (text) => createHash('sha256').update(String(text)).digest('hex');
export const promptVersion = (systemPrompt, v = null) => `${v != null ? `v${v}-` : ''}${sha256(systemPrompt).slice(0, 8)}`;

// inputs: the user messages sent, in order (each with the system prompt it went with).
export function provenance({ model, systemPrompt, version = null, inputs, at }) {
  const joined = inputs.map((m) => `${systemPrompt}\n\n${m}`).join('\n\u0000\n');
  return { model, prompt: promptVersion(systemPrompt, version), inputSha256: sha256(joined), calls: inputs.length, at };
}

export function provenanceLine(p) {
  if (!p) return 'How this was made: not recorded for this result (it was made before Rule Watch recorded it); run it again to record it.';
  return `How this was made: ${p.model}, prompt ${p.prompt}, ${p.calls} call${p.calls === 1 ? '' : 's'}, input SHA-256 ${p.inputSha256.slice(0, 16)}…, ${p.at.slice(0, 16).replace('T', ' ')} UTC.`;
}
