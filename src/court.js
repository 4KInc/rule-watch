// Court status from CourtListener (Free Law Project): federal dockets that cite a rule, and the
// stage their entries show. Needs a free CourtListener API token in the encrypted Forge variable
// COURTLISTENER_TOKEN. Free accounts get 50 requests an hour and 125 a day, so one rule is
// checked every 15 minutes with at most 3 requests.
import { fetch, getAppContext } from '@forge/api';
import { healthOk, healthError } from './health.js';
import { kvs, WhereConditions } from '@forge/kvs';
import { getRules, getImpact, getPulse } from './store.js';
import { searchQuery, acceptDocket, caseStage, courtSummary, courtTargets, currentCourt } from './core/court.js';
import { lawsuitRisk } from './core/lawsuit.js';

const CL = 'https://www.courtlistener.com';
const MAX_DOCKETS = 2;

export const hasCourtToken = () => Boolean(process.env.COURTLISTENER_TOKEN);
// When the stricter matching rules reached each environment: development 2026-12-21 03:17 UTC,
// production 05:28 UTC. Records saved earlier are re-checked before they can say vacated or blocked.
const strictSince = () => {
  try { return getAppContext().environmentType === 'PRODUCTION' ? '2026-12-21T05:28:00Z' : '2026-12-21T03:17:00Z'; } catch { return '9999'; }
};
export const getCourt = async (ruleId) => currentCourt(await kvs.get(`court:${ruleId}`), strictSince());
const saveCourt = (ruleId, c) => kvs.set(`court:${ruleId}`, c);

async function cl(path, params = {}) {
  const url = `${CL}${path}?${new URLSearchParams(params)}`;
  const res = await fetch(url, { headers: { Authorization: `Token ${process.env.COURTLISTENER_TOKEN}`, Accept: 'application/json' } });
  if (res.status === 429) { const e = new Error('CourtListener rate limit reached (429); waiting'); await healthError('courtlistener', e, { limited: true }); throw e; }
  if (!res.ok) { const e = new Error(`CourtListener ${res.status} on ${path}`); e.status = res.status; if (![401, 403, 404].includes(res.status)) await healthError('courtlistener', e); throw e; }
  await healthOk('courtlistener');
  return res.json();
}

const abs = (u) => (u ? (String(u).startsWith('http') ? u : `${CL}${u}`) : null);
const day = (d) => (d ? String(d).slice(0, 10) : null);

// Entries for one docket: the docket-entries API if the token allows it, else the documents the
// search returned with the docket.
async function entriesFor(d) {
  try {
    const j = await cl('/api/rest/v4/docket-entries/', { docket: d.docket_id, order_by: '-entry_number', page_size: 100 });
    const list = (j.results || []).map((e) => ({
      number: e.entry_number ?? null,
      date: day(e.date_filed),
      description: e.description || (e.recap_documents || []).map((x) => x.description || x.short_description).filter(Boolean).join(' '),
    })).filter((e) => e.description);
    if (list.length) return { entries: list, source: 'docket entries' };
  } catch (e) {
    if (e.status !== 403 && e.status !== 401 && e.status !== 404) throw e;
  }
  return {
    entries: (d.recap_documents || []).map((x) => ({ number: x.entry_number ?? null, date: day(x.entry_date_filed), description: x.description || x.short_description || '' })).filter((e) => e.description),
    source: 'search results',
  };
}

export async function runCourt(ruleId) {
  const rule = (await getRules()).find((r) => r.id === ruleId);
  if (!rule) return null;
  const query = searchQuery(rule);
  const params = { type: 'r', q: query, order_by: 'dateFiled desc' };
  if (rule.publishedOn) params.filed_after = rule.publishedOn;
  const found = await cl('/api/rest/v4/search/', params);
  const dockets = (found.results || []).filter((d) => acceptDocket(d, rule)).slice(0, MAX_DOCKETS);
  const cases = [];
  for (const d of dockets) {
    const { entries, source } = await entriesFor(d);
    cases.push({
      caseName: d.caseName,
      court: d.court_citation_string || d.court || d.court_id || null,
      docketNumber: d.docketNumber || null,
      dateFiled: day(d.dateFiled),
      url: abs(d.docket_absolute_url || d.absolute_url),
      entriesSource: source,
      stage: caseStage(entries, rule),
    });
  }
  const court = courtSummary({ cases, checkedAt: new Date().toISOString(), query });
  const before = await getCourt(ruleId);
  await saveCourt(ruleId, court);
  // A new court stage updates the Key findings note on the rule's work items.
  if (court.status !== 'NONE' && court.status !== before?.status) {
    try { const { postFindingsFor } = await import('./findings.js'); await postFindingsFor(ruleId); } catch (e) { console.warn(`court findings: ${e.message}`); }
  }
  console.log('court', JSON.stringify({ rule: ruleId, found: (found.results || []).length, kept: cases.length, status: court.status }));
  return court;
}

export async function requestCourt(ruleId) {
  if (!hasCourtToken()) throw new Error('Court status needs a CourtListener API token (see Get started).');
  await kvs.set(`courtreq:${ruleId}`, Date.now());
  return { queued: true };
}
async function takeCourtRequest() {
  const { results } = await kvs.query().where('key', WhereConditions.beginsWith('courtreq:')).limit(20).getMany();
  if (!results.length) return null;
  const first = [...results].sort((a, b) => a.value - b.value)[0];
  await kvs.delete(first.key);
  return first.key.slice('courtreq:'.length);
}

// Called from the five-minute job. A requested check runs at once; otherwise one rule per
// quarter hour, highest lawsuit risk first, each again after three days.
export async function runDueCourt(now = new Date()) {
  if (!hasCourtToken()) return { ran: null, reason: 'No CourtListener token set' };
  let ruleId = await takeCourtRequest();
  if (!ruleId) {
    if (now.getUTCMinutes() % 15 >= 5) return { ran: null, reason: 'between quarter hours' };
    const rules = (await getRules()).filter((r) => r.type !== 'Proposed Rule');
    const courts = {}; const scores = {};
    for (const r of rules) {
      courts[r.id] = await getCourt(r.id);
      if (!courts[r.id]) scores[r.id] = lawsuitRisk({ rule: r, impact: await getImpact(r.id), pulse: await getPulse(r.id) })?.points ?? -1;
    }
    ruleId = courtTargets(rules, courts, scores, now.getTime(), 3, 1)[0]?.id || null;
  }
  if (!ruleId) return { ran: null };
  try {
    const c = await runCourt(ruleId);
    return { ran: ruleId, status: c?.status };
  } catch (e) {
    if (/rate limit/i.test(e.message)) { await kvs.set(`courtreq:${ruleId}`, Date.now()); return { ran: null, waiting: ruleId }; }
    throw e;
  }
}
