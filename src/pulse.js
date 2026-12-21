// Comment pulse I/O: reads a sample of public comments from Regulations.gov and asks an
// Atlassian-hosted model (Forge LLM) to estimate each one's stance. Runs in the background
// (a scheduled trigger every five minutes), never in a page request.
import { provenance } from './core/provenance.js';
import { chat } from '@forge/llm';
import { healthOk, healthError } from './health.js';
import {
  SAMPLE_SIZE, PAGE_SIZE, BATCH, SYSTEM_PROMPT, pagePlan, spread, stancePrompt, themesPrompt, ASC,
  replyText, parseLabels, parseThemes, summarizePulse, pulseTargets, isQuota,
} from './core/pulse.js';
import { findOrganizations, attachmentOnly, positionInLetter, knownSearchTerms, knownFromSearch, nameFromTitle } from './core/orgs.js';
import { isCongressSender } from './core/congress.js';
import { getRules, getRule, getPulse, savePulse, addPulseRequest, takePulseRequest, markAiLimited } from './store.js';
import { postFindingsFor } from './findings.js';

const REGS = 'https://api.regulations.gov/v4';
const MODEL = 'claude-sonnet-5-5';

export const hasRegsKey = () => Boolean(process.env.REGS_API_KEY);

async function regs(path, params = {}) {
  const q = new URLSearchParams({ ...params, api_key: process.env.REGS_API_KEY });
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const res = await fetch(`${REGS}${path}?${q}`);
    if (res.status === 429) { await new Promise((r) => setTimeout(r, 3000 * (attempt + 1))); continue; }
    if (!res.ok) { const e = new Error(`Regulations.gov ${path}: ${res.status}`); await healthError('regulations', e); throw e; }
    await healthOk('regulations');
    return res.json();
  }
  const limit = new Error('Regulations.gov rate limit reached (429); waiting for the next hour');
  await healthError('regulations', limit, { limited: true });
  throw limit;
}

async function mapLimit(items, n, fn) {
  const out = []; let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) { const k = i++; out[k] = await fn(items[k]); }
  }));
  return out;
}

async function sampleComments(documentId) {
  const doc = await regs(`/documents/${documentId}`);
  const objectId = doc.data?.attributes?.objectId;
  if (!objectId) throw new Error(`No object id for ${documentId}`);
  const first = await regs('/comments', { 'filter[commentOnId]': objectId, 'page[size]': PAGE_SIZE, 'page[number]': 1, sort: ASC });
  const total = first.meta?.totalElements || 0;
  const plan = pagePlan(total).filter((x) => !(x.page === 1 && x.sort === ASC));
  const lists = [first, ...(await mapLimit(plan, 2, (x) => regs('/comments', {
    'filter[commentOnId]': objectId, 'page[size]': PAGE_SIZE, 'page[number]': x.page, sort: x.sort,
  })))];
  const ids = [...new Set(lists.flatMap((l) => (l.data || []).filter((c) => !c.attributes?.withdrawn).map((c) => c.id)))];
  const picked = spread(ids, SAMPLE_SIZE);
  const details = await mapLimit(picked, 5, async (id) => {
    const a = (await regs(`/comments/${id}`)).data?.attributes || {};
    return { id, text: a.comment || '', organization: a.organization || null, duplicates: Number(a.duplicateComments) || 0 };
  });
  return { total, objectId, comments: details };
}

const ORG_TITLE_PAGES = 10; // 250 titles a page, from each end of the docket
const ORG_DETAILS = 15;

// Scans comment titles ("Comment from …") for organizations, reads up to 15 of their
// comments, and labels them like the sample. Titles only: no personal names are kept.
async function scanOrganizations(rule, objectId, total) {
  const totalPages = Math.min(20, Math.ceil(total / PAGE_SIZE));
  const list = (p, sort) => regs('/comments', { 'filter[commentOnId]': objectId, 'page[size]': PAGE_SIZE, 'page[number]': p, sort });
  const asc = Array.from({ length: Math.min(ORG_TITLE_PAGES, totalPages) }, (_, i) => [i + 1, 'postedDate']);
  const desc = total > ORG_TITLE_PAGES * PAGE_SIZE
    ? Array.from({ length: Math.min(ORG_TITLE_PAGES, totalPages) }, (_, i) => [i + 1, '-postedDate']) : [];
  const pages = await mapLimit([...asc, ...desc], 3, ([p, sort]) => list(p, sort).catch(() => ({ data: [] })));
  const items = new Map();
  for (const pg of pages) for (const c of pg.data || []) if (!c.attributes?.withdrawn) items.set(c.id, { id: c.id, title: c.attributes?.title });
  // The title pages cover the whole docket only up to 5,000 comments. On a bigger one, look up
  // each well-known group by name (one request each), keeping only comments filed under it.
  let searched = 0;
  if (total > items.size) {
    const hits = await mapLimit(knownSearchTerms(), 3, (q) => regs('/comments', { 'filter[commentOnId]': objectId, 'filter[searchTerm]': q, 'page[size]': 25 })
      .catch((e) => { if (isQuota(e)) throw e; return { data: [] }; }));
    searched = hits.length;
    for (const it of knownFromSearch(hits.flatMap((h) => (h.data || []).filter((c) => !c.attributes?.withdrawn).map((c) => ({ id: c.id, title: c.attributes?.title }))))) items.set(it.id, it);
  }
  // Members of Congress file letters too; on a big docket, look them up by word as well,
  // keeping only comments whose sender is a member or congressional office.
  if (total > items.size) {
    const hits = await mapLimit(['Senator', 'Representative', 'Congress'], 3, (q) => regs('/comments', { 'filter[commentOnId]': objectId, 'filter[searchTerm]': q, 'page[size]': 25 })
      .catch((e) => { if (isQuota(e)) throw e; return { data: [] }; }));
    for (const h of hits) for (const c of h.data || []) if (!c.attributes?.withdrawn && isCongressSender(nameFromTitle(c.attributes?.title))) items.set(c.id, { id: c.id, title: c.attributes?.title });
  }
  const congress = [...new Map([...items.values()].map((it) => [nameFromTitle(it.title), it]).filter(([n]) => isCongressSender(n))).entries()].map(([name, it]) => ({ id: it.id, name }));
  const found = findOrganizations([...items.values()]);
  const top = found.slice(0, ORG_DETAILS);
  const details = await mapLimit(top, 5, async (o) => {
    const a = (await regs(`/comments/${o.id}`).catch(() => ({}))).data?.attributes || {};
    return { ...o, text: a.comment || '', attachmentOnly: attachmentOnly(a.comment) };
  });
  const readable = details.filter((d) => !d.attachmentOnly);
  const labels = [];
  for (let i = 0; i < readable.length; i += BATCH) labels.push(...(await classify(rule, readable.slice(i, i + BATCH))));
  const byId = Object.fromEntries(readable.map((d, i) => [d.id, labels[i]]));
  return {
    scanned: items.size,
    searchedKnown: searched,
    found: found.length,
    more: Math.max(0, found.length - top.length),
    congress,
    list: details.map((d) => {
      const label = byId[d.id]?.label || null;
      const inLetter = positionInLetter({ ...d, label });
      return { id: d.id, name: d.name, filedAs: d.filedAs, known: d.known, attachmentOnly: inLetter, label: inLetter ? null : label, why: inLetter ? null : byId[d.id]?.why || null };
    }),
  };
}

// Every message sent in the current pulse run, for its provenance record.
let sent = [];
async function ask(content, maxTokens = 2500) {
  sent.push(content);
  let res;
  try {
    res = await chat({ model: MODEL, temperature: 0, max_completion_tokens: maxTokens, messages: [{ role: 'system', content: SYSTEM_PROMPT }, { role: 'user', content }] });
  } catch (e) { await healthError('llm', e, { limited: isQuota(e) }); throw e; }
  await healthOk('llm');
  return replyText(res);
}

// Labels a batch; if the batch is refused (for example by content moderation), tries each
// comment alone, and leaves any still refused as not classified.
async function classify(rule, batch) {
  try { return parseLabels(await ask(stancePrompt(rule, batch)), batch.length); } catch (e) {
    if (isQuota(e)) throw e;
    console.warn(`pulse batch refused: ${e.message}`);
    return mapLimit(batch, 2, async (c) => {
      try { return parseLabels(await ask(stancePrompt(rule, [c]), 600), 1)[0]; } catch (e2) { if (isQuota(e2)) throw e2; return null; }
    });
  }
}

export async function runPulse(ruleId) {
  const rule = await getRule(ruleId);
  if (!rule?.docket?.documentId) return null;
  sent = [];
  const { total, objectId, comments } = await sampleComments(rule.docket.documentId);
  const batches = [];
  for (let i = 0; i < comments.length; i += BATCH) batches.push(comments.slice(i, i + BATCH));
  const labels = (await mapLimit(batches, 2, (b) => classify(rule, b))).flat();
  const classified = comments.map((c, i) => ({ ...c, label: labels[i]?.label || null, why: labels[i]?.why || null }));
  let themes = null;
  if (classified.some((c) => c.label)) {
    const judged = classified.filter((c) => c.label);
    try { themes = parseThemes(await ask(themesPrompt(rule, judged), 1500)); } catch (e) {
      if (isQuota(e)) throw e;
      console.warn(`themes refused: ${e.message}; retrying from the short reasons`);
      try { themes = parseThemes(await ask(themesPrompt(rule, judged, { fromReasons: true }), 1500)); } catch (e2) { if (isQuota(e2)) throw e2; console.warn(`themes refused again: ${e2.message}`); }
    }
  }
  let organizations = null;
  try { organizations = await scanOrganizations(rule, objectId, total); } catch (e) { if (isQuota(e)) throw e; console.warn(`organization scan failed: ${e.message}`); }
  const pulse = summarizePulse({ total, classified, themes, docket: rule.docket, at: new Date().toISOString(), organizations });
  pulse.provenance = provenance({ model: MODEL, systemPrompt: SYSTEM_PROMPT, inputs: sent, at: pulse.at });
  await savePulse(rule.id, pulse);
  console.log('pulse', JSON.stringify({ rule: rule.id, total, sampled: pulse.sampled, counts: pulse.counts }));
  if (organizations) console.log('pulse orgs', rule.id, JSON.stringify({ scanned: organizations.scanned, found: organizations.found, known: organizations.list.filter((o) => o.known).map((o) => o.name) }));
  try { await postFindingsFor(rule.id); } catch (e) { console.warn(`key findings not posted: ${e.message}`); }
  console.log('pulse labels', rule.id, classified.map((c) => `${c.id.split('-').pop()}:${(c.label || 'B')[0]}`).join(' '));
  return pulse;
}

// Runs one pulse per call: a rule someone asked for first, otherwise the most useful one
// that is due (open comment periods first). Called every five minutes by a scheduled trigger.
export async function runDuePulse() {
  if (!hasRegsKey()) return { ran: null, reason: 'No Regulations.gov API key set' };
  let ruleId = await takePulseRequest();
  if (!ruleId) {
    const rules = await getRules();
    const pulses = {};
    for (const r of rules) if (r.type === 'Proposed Rule' && r.docket) pulses[r.id] = await getPulse(r.id);
    ruleId = pulseTargets(rules, pulses, new Date().toISOString().slice(0, 10), Date.now(), 1)[0]?.id || null;
  }
  if (!ruleId) return { ran: null };
  try {
    const pulse = await runPulse(ruleId);
    return { ran: ruleId, sampled: pulse?.sampled ?? 0 };
  } catch (e) {
    if (!isQuota(e)) throw e;
    // Nothing is saved; the rule is asked for again and runs once the hourly cap resets.
    await addPulseRequest(ruleId);
    await markAiLimited();
    return { ran: null, waiting: ruleId, reason: e.message.slice(0, 120) };
  }
}

export async function requestPulse(ruleId) {
  if (!hasRegsKey()) throw new Error('Comment pulse needs a Regulations.gov API key (see Get started).');
  await addPulseRequest(ruleId);
  return { queued: true };
}
