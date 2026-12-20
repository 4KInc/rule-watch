// Attaches each rule's official PDF to the Jira work items linked to it, once per work item.
// Runs as the app: the person who linked the work item could already edit it, and the PDF is a
// public government document.
import apiModule, { route } from '@forge/api';
import { kvs, WhereConditions } from '@forge/kvs';
import { MAX_PDF_BYTES, isPdfUrl, pdfFileName, multipartBody } from './core/attach.js';

const api = apiModule.default ?? apiModule;
const doneKey = (issueKey, ruleId) => `pdf:${issueKey}:${ruleId}`;

async function pdfUrlFor(rule) {
  if (isPdfUrl(rule.pdfUrl)) return rule.pdfUrl;
  const res = await fetch(`https://www.federalregister.gov/api/v1/documents/${encodeURIComponent(rule.id)}.json?fields[]=pdf_url`);
  if (!res.ok) throw new Error(`Federal Register API: ${res.status}`);
  const { pdf_url: url } = await res.json();
  return isPdfUrl(url) ? url : null;
}

export async function attachRulePdf(issueKey, rule) {
  if (await kvs.get(doneKey(issueKey, rule.id))) return { issueKey, rule: rule.id, result: 'already attached' };
  const url = await pdfUrlFor(rule);
  if (!url) { await kvs.set(doneKey(issueKey, rule.id), { at: Date.now(), result: 'no PDF' }); return { issueKey, rule: rule.id, result: 'no PDF' }; }
  const pdf = await fetch(url);
  if (!pdf.ok) throw new Error(`govinfo PDF: ${pdf.status}`);
  const bytes = new Uint8Array(await pdf.arrayBuffer());
  if (bytes.length > MAX_PDF_BYTES) { await kvs.set(doneKey(issueKey, rule.id), { at: Date.now(), result: 'too large' }); return { issueKey, rule: rule.id, result: 'too large', bytes: bytes.length }; }
  if (String.fromCharCode(...bytes.slice(0, 5)) !== '%PDF-') throw new Error('govinfo did not return a PDF');
  const boundary = `rulewatch${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
  const name = pdfFileName(rule);
  const res = await api.asApp().requestJira(route`/rest/api/3/issue/${issueKey}/attachments`, {
    method: 'POST',
    headers: { 'X-Atlassian-Token': 'no-check', 'Content-Type': `multipart/form-data; boundary=${boundary}`, Accept: 'application/json' },
    body: multipartBody(name, bytes, boundary),
  });
  if (!res.ok) throw new Error(`Attach PDF to ${issueKey}: ${res.status} ${(await res.text()).slice(0, 200)}`);
  await kvs.set(doneKey(issueKey, rule.id), { at: Date.now(), result: 'attached', name, bytes: bytes.length });
  return { issueKey, rule: rule.id, result: 'attached', bytes: bytes.length };
}

// For the scheduled job: work items linked to a rule that do not have its PDF yet, a few per run.
export async function attachDuePdfs(rulesById, max = 2) {
  const done = [];
  let cursor;
  do {
    const page = await kvs.query().where('key', WhereConditions.beginsWith('links:')).limit(50).cursor(cursor).getMany();
    for (const { key, value } of page.results) {
      const rule = rulesById[key.slice('links:'.length)];
      if (!rule) continue;
      for (const issueKey of value || []) {
        if (done.length >= max) return done;
        if (await kvs.get(doneKey(issueKey, rule.id))) continue;
        try { done.push(await attachRulePdf(issueKey, rule)); }
        catch (e) { console.warn(e.message); done.push({ issueKey, rule: rule.id, result: 'failed' }); }
      }
    }
    cursor = page.nextCursor;
  } while (cursor);
  return done;
}
