// Disapproval resolutions from GovInfo's search API (api.data.gov key: the same key as
// Regulations.gov, REGS_API_KEY). One final rule per run, each every three days.
import { fetch } from '@forge/api';
import { healthOk, healthError } from './health.js';
import { kvs, WhereConditions } from '@forge/kvs';
import { getRules } from './store.js';
import { resolutionQuery, resolutionsFor, congressTargets } from './core/congress.js';

export const getCongress = (ruleId) => kvs.get(`congress:${ruleId}`);

export async function runCongress(ruleId) {
  const rule = (await getRules()).find((r) => r.id === ruleId);
  if (!rule) return null;
  const query = resolutionQuery(rule);
  const res = await fetch(`https://api.govinfo.gov/search?api_key=${encodeURIComponent(process.env.REGS_API_KEY || '')}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ query, pageSize: 25, offsetMark: '*', sorts: [{ field: 'publishdate', sortOrder: 'DESC' }] }),
  });
  if (res.status === 429) { const e = new Error('GovInfo rate limit reached (429); waiting'); await healthError('govinfo', e, { limited: true }); throw e; }
  if (!res.ok) { const e = new Error(`GovInfo ${res.status}`); await healthError('govinfo', e); throw e; }
  await healthOk('govinfo');
  const body = await res.json();
  const record = { checkedAt: new Date().toISOString(), query, resolutions: resolutionsFor(rule, body.results) };
  const before = await kvs.get(`congress:${ruleId}`);
  await kvs.set(`congress:${ruleId}`, record);
  // A new resolution, or one that moved, updates the rule's work items and tells the owner.
  const sig = (r) => JSON.stringify((r?.resolutions || []).map((x) => [x.label, x.stage?.label]));
  if (sig(before) !== sig(record)) {
    try { const { postFindingsFor } = await import('./findings.js'); await postFindingsFor(ruleId); } catch (e) { console.warn(`congress findings: ${e.message}`); }
  }
  return record;
}

export const requestCongress = (ruleId) => kvs.set(`congressreq:${ruleId}`, Date.now());
async function takeRequest() {
  const { results } = await kvs.query().where('key', WhereConditions.beginsWith('congressreq:')).limit(20).getMany();
  if (!results.length) return null;
  const first = [...results].sort((a, b) => a.value - b.value)[0];
  await kvs.delete(first.key);
  return first.key.slice('congressreq:'.length);
}

export async function runDueCongress(now = new Date()) {
  if (!process.env.REGS_API_KEY) return { ran: null, reason: 'No api.data.gov key set' };
  let ruleId = await takeRequest();
  if (!ruleId) {
    const rules = await getRules();
    const records = {};
    for (const r of rules) if (r.type !== 'Proposed Rule') records[r.id] = await getCongress(r.id);
    ruleId = congressTargets(rules, records, now.getTime(), 3, 1)[0]?.id || null;
  }
  if (!ruleId) return { ran: null };
  try {
    const c = await runCongress(ruleId);
    return { ran: ruleId, resolutions: c?.resolutions.map((r) => `${r.label}: ${r.stage.label}`) };
  } catch (e) {
    if (/rate limit/i.test(e.message)) { await requestCongress(ruleId); return { ran: null, waiting: ruleId }; }
    throw e;
  }
}
