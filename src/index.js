// Spike: ingest one real Federal Register rule into Teamwork Graph and check that it is indexed.
import { graph } from '@forge/teamwork-graph';
import { kvs } from '@forge/kvs';

const AGENCY = 'consumer-financial-protection-bureau';
const API = 'https://www.federalregister.gov/api/v1/documents.json';

async function latestRules(n = 1) {
  const q = new URLSearchParams({ 'conditions[agencies][]': AGENCY, 'conditions[type][]': 'RULE', per_page: String(n), order: 'newest' });
  for (const f of ['document_number', 'title', 'abstract', 'effective_on', 'comments_close_on', 'publication_date', 'html_url']) q.append('fields[]', f);
  const res = await fetch(`${API}?${q}`);
  if (!res.ok) throw new Error(`Federal Register API ${res.status}`);
  return (await res.json()).results;
}

function toDocument(r, issueKeys) {
  const now = new Date().toISOString();
  const lines = [r.title, '', `Agency: Consumer Financial Protection Bureau`, `Published: ${r.publication_date}`,
    `Effective: ${r.effective_on || 'not stated'}`, `Comments close: ${r.comments_close_on || 'not stated'}`, '', r.abstract || ''];
  const doc = {
    schemaVersion: '1.0',
    id: `fr-${r.document_number}`,
    updateSequenceNumber: Date.now(),
    displayName: `${r.title} (effective ${r.effective_on || 'n/a'})`,
    description: (r.abstract || '').slice(0, 500),
    url: r.html_url,
    createdAt: new Date(`${r.publication_date}T00:00:00Z`).toISOString(),
    lastUpdatedAt: now,
    permissions: [{ accessControls: [{ principals: [{ type: 'ATLASSIAN_WORKSPACE' }] }] }],
    'atlassian:document': {
      type: { category: 'ARTICLE', mimeType: 'text/html' },
      content: { mimeType: 'text/plain', text: lines.join('\n') },
      labels: ['federal-register', 'cfpb', 'rule-watch'],
    },
  };
  if (issueKeys?.length) doc.associations = { lastUpdatedAt: now, set: [{ associationType: 'issueIdOrKeys', values: issueKeys }] };
  return doc;
}

export async function onConnectionChange(request) {
  const body = request?.body ?? request;
  console.log('onConnectionChange', JSON.stringify({ action: body.action, name: body.name, connectionId: body.connectionId }));
  if (body.action === 'DELETED') { await kvs.delete('connectionId'); return { success: true, message: 'Disconnected' }; }
  await kvs.set('connectionId', body.connectionId);
  return { success: true, message: 'Connected' };
}

const reply = (obj, statusCode = 200) => ({ statusCode, headers: { 'Content-Type': ['application/json'] }, body: JSON.stringify(obj, null, 2) });

// GET ?op=ingest&issue=KEY  |  ?op=status&id=fr-...  |  ?op=get&id=fr-...
export async function spike(event) {
  try {
    const p = event.queryParameters || {};
    const op = p.op?.[0] || 'ingest';
    const connectionId = await kvs.get('connectionId');
    if (!connectionId) return reply({ error: 'No connection yet: connect the connector in admin first.' }, 409);
    if (op === 'ingest') {
      const [rule] = await latestRules(1);
      const doc = toDocument(rule, p.issue ? [p.issue[0]] : []);
      const result = await graph.setObjects({ objects: [doc], connectionId });
      return reply({ connectionId, rule, objectId: doc.id, result });
    }
    const externalId = p.id?.[0];
    if (op === 'status') return reply(await graph.getObjectIndexStatusByExternalId({ objectType: 'atlassian:document', externalId, connectionId }));
    if (op === 'get') return reply(await graph.getObjectByExternalId({ objectType: 'atlassian:document', externalId, connectionId }));
    return reply({ error: `unknown op ${op}` }, 400);
  } catch (e) {
    return reply({ error: String(e?.message || e) }, 500);
  }
}
