// Blast radius I/O: fetches a rule's full text from the Federal Register and asks an
// Atlassian-hosted model (Forge LLM) who it affects. Runs in the background (a scheduled
// trigger every five minutes, shared with the comment pulse; two rules per run), never in a page request.
import { chat } from '@forge/llm';
import { healthOk, healthError } from './health.js';
import { provenance } from './core/provenance.js';
import {
  IMPACT_SYSTEM, IMPACT_VERSION, htmlToText, pickPassages, impactPrompt, parseImpact, summarizeImpact, impactTargets,
} from './core/impact.js';
import { replyText, isQuota } from './core/pulse.js';
import { getRules, getRule, getImpact, saveImpact, addImpactRequest, takeImpactRequest, markAiLimited } from './store.js';
import { postFindingsFor } from './findings.js';

const FR = 'https://www.federalregister.gov/api/v1';
const MODEL = 'claude-sonnet-5-5';
const PER_RUN = 2;

async function ruleText(id) {
  const meta = await fetch(`${FR}/documents/${encodeURIComponent(id)}.json?fields[]=body_html_url`);
  if (!meta.ok) throw new Error(`Federal Register ${id}: ${meta.status}`);
  const url = (await meta.json()).body_html_url;
  if (!url || !url.startsWith('https://www.federalregister.gov/')) throw new Error(`No full text for ${id}`);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Federal Register text ${id}: ${res.status}`);
  return htmlToText(await res.text());
}

export async function runImpact(ruleId) {
  const rule = await getRule(ruleId);
  if (!rule) return null;
  const at = new Date().toISOString();
  let text;
  try { text = await ruleText(rule.id); } catch (e) {
    console.warn(`blast radius ${rule.id}: ${e.message}`);
    await saveImpact(rule.id, { v: IMPACT_VERSION, at, failed: true });
    return null;
  }
  const passages = pickPassages(text);
  let impact = null;
  const sent = [];
  // Two tries: the model occasionally returns JSON that does not parse.
  for (let attempt = 1; attempt <= 2 && !impact; attempt += 1) {
    let reply;
    try {
      sent.push(impactPrompt(rule, passages));
      const res = await chat({
        model: MODEL, temperature: 0, max_completion_tokens: 2000,
        messages: [{ role: 'system', content: IMPACT_SYSTEM }, { role: 'user', content: impactPrompt(rule, passages) }],
      });
      reply = replyText(res);
      await healthOk('llm');
    } catch (e) {
      await healthError('llm', e, { limited: isQuota(e) });
      if (isQuota(e)) throw e; // not a refusal: try again next hour, store nothing
      console.warn(`blast radius refused for ${rule.id}: ${e.message}`);
      await saveImpact(rule.id, { v: IMPACT_VERSION, at, refused: true, reason: 'moderation' });
      return null;
    }
    try {
      impact = summarizeImpact({ parsed: parseImpact(reply, text), rule, at, textChars: text.length, passageChars: passages.length });
    } catch (e) { console.warn(`blast radius unreadable for ${rule.id} (try ${attempt}): ${e.message}`); }
  }
  if (!impact) { await saveImpact(rule.id, { v: IMPACT_VERSION, at, failed: true }); return null; }
  impact.provenance = provenance({ model: MODEL, systemPrompt: IMPACT_SYSTEM, version: IMPACT_VERSION, inputs: sent, at });
  await saveImpact(rule.id, impact);
  console.log('blast radius', JSON.stringify({ rule: rule.id, overall: impact.overall, groups: impact.groups.map((g) => `${g.group}:${g.severity}${g.number ? ':n' : ''}${g.cost ? ':$' : ''}`), droppedFigures: impact.droppedFigures, chars: [passages.length, text.length] }));
  try { await postFindingsFor(rule.id); } catch (e) { console.warn(`key findings not updated: ${e.message}`); }
  return impact;
}

export async function runDueImpact() {
  const ran = [];
  const asked = [];
  for (let i = 0; i < PER_RUN; i += 1) {
    const id = await takeImpactRequest();
    if (!id) break;
    asked.push(id);
  }
  let ids = asked;
  if (ids.length < PER_RUN) {
    const rules = await getRules();
    const impacts = Object.fromEntries(await Promise.all(rules.map(async (r) => [r.id, await getImpact(r.id)])));
    const more = impactTargets(rules.filter((r) => !asked.includes(r.id)), impacts, new Date().toISOString().slice(0, 10), Date.now(), PER_RUN - ids.length);
    ids = [...ids, ...more.map((r) => r.id)];
  }
  for (const id of ids) {
    try {
      const impact = await runImpact(id);
      ran.push({ id, overall: impact?.overall ?? null });
    } catch (e) {
      if (!isQuota(e)) throw e;
      // Put back every requested rule not read yet, not only this one.
      for (const a of asked) if (!ran.some((r) => r.id === a)) await addImpactRequest(a);
      await markAiLimited();
      return { ran, waiting: 'Forge LLM hourly cap reached' };
    }
  }
  return { ran };
}

export async function requestImpact(ruleId) {
  await addImpactRequest(ruleId);
  return { queued: true };
}
