// Pulls rules from the Federal Register API and sends them to Teamwork Graph.
import { graph } from '@forge/teamwork-graph';
import { healthOk, healthError } from './health.js';
import {
  normalizeRule, toGraphDocument, topicsFor, isImmigrationPresidential, WATCH_LISTS, DEFAULT_WATCH_LIST, firstReadPlan, ICON_URL,
} from './core/rules.js';
import { getSettings, saveRules, getConnectionId, getLinks, getSync, addImpactRequest, addPulseRequest, addCourtRequest } from './store.js';

const API = 'https://www.federalregister.gov/api/v1/documents.json';
const FIELDS = ['document_number', 'type', 'subtype', 'title', 'abstract', 'agencies', 'dates', 'effective_on', 'comments_close_on', 'publication_date', 'html_url', 'action', 'citation', 'pdf_url', 'regulation_id_numbers', 'regulations_dot_gov_info'];
const MAX_PAGES = 3;
const PRESIDENTIAL_TERMS = 'nonimmigrant | immigrant | immigration | visa | H-1B | "entry of" | asylum | refugee';

async function query(conditions, since, extraFields = []) {
  const docs = [];
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const q = new URLSearchParams({ per_page: '100', page: String(page), order: 'newest', 'conditions[publication_date][gte]': since });
    for (const [k, v] of conditions) q.append(k, v);
    for (const f of [...FIELDS, ...extraFields]) q.append('fields[]', f);
    const res = await fetch(`${API}?${q}`);
    if (!res.ok) { const e = new Error(`Federal Register API: ${res.status}`); await healthError('federalregister', e, { limited: res.status === 429 }); throw e; }
    await healthOk('federalregister');
    const body = await res.json();
    docs.push(...(body.results || []));
    if (!body.next_page_url) break;
  }
  return docs;
}

const RULE_TYPES = [['conditions[type][]', 'RULE'], ['conditions[type][]', 'PRORULE']];

// The raw Federal Register documents for a watch list, newest first, no repeats.
export async function fetchDocuments({ watchList = DEFAULT_WATCH_LIST, agencies = [], lookbackDays }, today = new Date()) {
  const since = new Date(today.getTime() - lookbackDays * 86400000).toISOString().slice(0, 10);
  const list = WATCH_LISTS[watchList] || WATCH_LISTS[DEFAULT_WATCH_LIST];
  const batches = [];
  if (list.cfr) {
    for (const c of list.cfr) {
      const cond = [['conditions[cfr][title]', String(c.title)], ...RULE_TYPES];
      if (c.part) cond.push(['conditions[cfr][part]', String(c.part)]);
      batches.push(query(cond, since));
    }
  } else {
    batches.push(query([...agencies.map((a) => ['conditions[agencies][]', a]), ...RULE_TYPES], since));
  }
  if (list.presidential) {
    batches.push(query([
      ['conditions[type][]', 'PRESDOCU'],
      ['conditions[presidential_document_type][]', 'proclamation'],
      ['conditions[presidential_document_type][]', 'executive_order'],
      ['conditions[term]', PRESIDENTIAL_TERMS],
    ], since, ['excerpts']).then((docs) => docs.filter(isImmigrationPresidential)));
  }
  const seen = new Map();
  for (const doc of (await Promise.all(batches)).flat()) {
    // Coast Guard rules sit in 8 CFR only by accident of numbering; they are not immigration rules.
    if ((doc.agencies || []).some((a) => a.slug === 'coast-guard')) continue;
    if (!seen.has(doc.document_number)) seen.set(doc.document_number, doc);
  }
  return [...seen.values()].sort((a, b) => String(b.publication_date).localeCompare(String(a.publication_date)));
}

export function toRules(docs, watchList = DEFAULT_WATCH_LIST) {
  const withTopics = (WATCH_LISTS[watchList] || WATCH_LISTS[DEFAULT_WATCH_LIST]).topics;
  return docs.map((d) => {
    const rule = normalizeRule(d);
    return withTopics ? { ...rule, topics: topicsFor(rule) } : rule;
  });
}

export async function fetchRules(settings, today = new Date()) {
  return toRules(await fetchDocuments(settings, today), settings.watchList);
}

export async function ingest(rules) {
  const connectionId = await getConnectionId();
  if (!connectionId) return { connected: false, accepted: 0, rejected: 0 };
  let accepted = 0; let rejected = 0; const errors = [];
  for (let i = 0; i < rules.length; i += 50) {
    const docs = [];
    for (const r of rules.slice(i, i + 50)) docs.push(toGraphDocument(r, await getLinks(r.id)));
    const result = await graph.setObjects({ objects: docs, connectionId });
    if (!result.success) { errors.push(String(result.error).slice(0, 200)); rejected += docs.length; continue; }
    accepted += result.results?.accepted?.length || 0;
    rejected += result.results?.rejected?.length || 0;
  }
  // Court cases that cite the watched final rules, as their own documents.
  try {
    const { getCourt } = await import('./court.js');
    const { courtDocuments } = await import('./core/court.js');
    const entries = [];
    for (const r of rules.filter((x) => x.type !== 'Proposed Rule')) {
      const court = await getCourt(r.id);
      if (court?.cases?.length) entries.push({ rule: r, court, keys: await getLinks(r.id) });
    }
    const docs = courtDocuments(entries, { icon: ICON_URL });
    for (let i = 0; i < docs.length; i += 50) {
      const result = await graph.setObjects({ objects: docs.slice(i, i + 50), connectionId });
      if (!result.success) { errors.push(String(result.error).slice(0, 200)); rejected += docs.slice(i, i + 50).length; continue; }
      accepted += result.results?.accepted?.length || 0;
      rejected += result.results?.rejected?.length || 0;
    }
    if (docs.length) console.log('court cases to graph', docs.length);
  } catch (e) { console.warn(`court cases not sent to graph: ${e.message}`); }
  return { connected: true, accepted, rejected, errors };
}

export async function syncAll() {
  const settings = await getSettings();
  const rules = await fetchRules(settings);
  const at = new Date().toISOString();
  const firstSync = !(await getSync());
  await saveRules(rules, at);
  if (firstSync) {
    // Timestamps 1, 2, 3 sort ahead of any real request, so these run first in each queue.
    const plan = firstReadPlan(rules);
    for (const [i, id] of plan.impact.entries()) await addImpactRequest(id, i + 1);
    for (const [i, id] of plan.pulse.entries()) await addPulseRequest(id, i + 1);
    for (const [i, id] of plan.court.entries()) await addCourtRequest(id, i + 1);
    console.log('first sync: key rules queued', JSON.stringify(plan));
  }
  let auto = { created: [] };
  // Loaded here so the fetch-and-shape code stays importable in plain Node tests.
  try { const { autoCreate } = await import('./auto.js'); auto = await autoCreate(settings, rules); } catch (e) { console.warn(`auto-create failed: ${e.message}`); }
  try { const { postChangedFindings } = await import('./findings.js'); await postChangedFindings(); } catch (e) { console.warn(`change notes failed: ${e.message}`); }
  const graphResult = await ingest(rules);
  console.log('sync', JSON.stringify({ rules: rules.length, autoCreated: auto.created.length, ...graphResult }));
  return { at, rules: rules.length, graph: graphResult, autoCreated: auto.created };
}
