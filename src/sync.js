// Pulls rules from the Federal Register API and sends them to Teamwork Graph.
import { graph } from '@forge/teamwork-graph';
import { normalizeRule, toGraphDocument } from './core/rules.js';
import { getSettings, saveRules, getConnectionId, getLinks } from './store.js';

const API = 'https://www.federalregister.gov/api/v1/documents.json';
const FIELDS = ['document_number', 'type', 'title', 'abstract', 'agencies', 'dates', 'effective_on', 'comments_close_on', 'publication_date', 'html_url'];

export async function fetchRules({ agencies, lookbackDays }, today = new Date()) {
  const since = new Date(today.getTime() - lookbackDays * 86400000).toISOString().slice(0, 10);
  const q = new URLSearchParams({ per_page: '100', order: 'newest', 'conditions[publication_date][gte]': since });
  for (const a of agencies) q.append('conditions[agencies][]', a);
  for (const t of ['RULE', 'PRORULE']) q.append('conditions[type][]', t);
  for (const f of FIELDS) q.append('fields[]', f);
  const res = await fetch(`${API}?${q}`);
  if (!res.ok) throw new Error(`Federal Register API: ${res.status}`);
  return ((await res.json()).results || []).map(normalizeRule);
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
  return { connected: true, accepted, rejected, errors };
}

export async function syncAll() {
  const settings = await getSettings();
  const rules = await fetchRules(settings);
  const at = new Date().toISOString();
  await saveRules(rules, at);
  const graphResult = await ingest(rules);
  console.log('sync', JSON.stringify({ rules: rules.length, ...graphResult }));
  return { at, rules: rules.length, graph: graphResult };
}
