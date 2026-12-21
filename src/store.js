// Forge app storage. Holds public rule data, the rule-to-work-item links and settings.
// Nothing about people is stored: owners are read live from Jira as the viewing user.
import { kvs, WhereConditions } from '@forge/kvs';
import { DEFAULT_AGENCIES, WATCH_LISTS, DEFAULT_WATCH_LIST } from './core/rules.js';

const DEFAULT_SETTINGS = { watchList: DEFAULT_WATCH_LIST, agencies: DEFAULT_AGENCIES, lookbackDays: 365, projectId: null, autoCreate: { enabled: false, topics: [] } };

export async function getSettings() {
  const s = { ...DEFAULT_SETTINGS, ...((await kvs.get('settings')) || {}) };
  if (s.watchList === 'financial') s.watchList = 'agencies'; // renamed
  return s;
}
export async function saveSettings(s) {
  const clean = {
    watchList: WATCH_LISTS[s.watchList] ? s.watchList : DEFAULT_WATCH_LIST,
    agencies: Array.isArray(s.agencies) && s.agencies.length ? s.agencies.slice(0, 8) : DEFAULT_AGENCIES,
    lookbackDays: Math.min(365, Math.max(30, Number(s.lookbackDays) || 365)),
    projectId: s.projectId ? String(s.projectId) : null,
    autoCreate: {
      enabled: Boolean(s.autoCreate?.enabled),
      topics: Array.isArray(s.autoCreate?.topics) ? s.autoCreate.topics.map(String).slice(0, 15) : [],
    },
  };
  const before = await getSettings();
  // Turning auto-create on, or changing what is watched, starts from what is listed now:
  // the next sync remembers the current rules and creates nothing for them.
  if ((clean.autoCreate.enabled && !before.autoCreate?.enabled) || clean.watchList !== before.watchList
    || JSON.stringify(clean.agencies) !== JSON.stringify(before.agencies)) await kvs.delete('auto:seen');
  await kvs.set('settings', clean);
  return clean;
}

export const getConnectionId = () => kvs.get('connectionId');
export const setConnectionId = (id) => (id ? kvs.set('connectionId', id) : kvs.delete('connectionId'));

export async function saveRules(rules, syncedAt) {
  for (const r of rules) await kvs.set(`rule:${r.id}`, r);
  await kvs.set('rules:index', rules.map((r) => r.id));
  await kvs.set('sync', { at: syncedAt, count: rules.length });
}
export async function getRules() {
  const ids = (await kvs.get('rules:index')) || [];
  const rules = [];
  for (const id of ids) { const r = await kvs.get(`rule:${id}`); if (r) rules.push(r); }
  return rules;
}
export const getRule = (id) => kvs.get(`rule:${id}`);
export const getSync = async () => (await kvs.get('sync')) || null;

export const getPulse = (ruleId) => kvs.get(`pulse:${ruleId}`);
export const savePulse = (ruleId, pulse) => kvs.set(`pulse:${ruleId}`, pulse);
// One key per request, so clicks that arrive together cannot overwrite each other.
// `at` orders the queue (oldest first); a small number puts a request ahead of everything else.
export async function addPulseRequest(ruleId, at = Date.now()) { await kvs.set(`pulsereq:${ruleId}`, at); }
export async function takePulseRequest() {
  const { results } = await kvs.query().where('key', WhereConditions.beginsWith('pulsereq:')).limit(20).getMany();
  if (!results.length) return null;
  const first = [...results].sort((a, b) => a.value - b.value)[0];
  await kvs.delete(first.key);
  return first.key.slice('pulsereq:'.length);
}

export const getImpact = (ruleId) => kvs.get(`impact:${ruleId}`);
export const saveImpact = (ruleId, impact) => kvs.set(`impact:${ruleId}`, impact);
export async function addImpactRequest(ruleId, at = Date.now()) { await kvs.set(`impactreq:${ruleId}`, at); }
export async function addCourtRequest(ruleId, at = Date.now()) { await kvs.set(`courtreq:${ruleId}`, at); }
export async function takeImpactRequest() {
  const { results } = await kvs.query().where('key', WhereConditions.beginsWith('impactreq:')).limit(20).getMany();
  if (!results.length) return null;
  const first = [...results].sort((a, b) => a.value - b.value)[0];
  await kvs.delete(first.key);
  return first.key.slice('impactreq:'.length);
}

export const getAutoSeen = () => kvs.get('auto:seen');
export const setAutoSeen = (ids) => kvs.set('auto:seen', ids);

export const getFindingId = (issueKey, ruleId) => kvs.get(`finding:${issueKey}:${ruleId}`);
export const setFindingId = (issueKey, ruleId, id) => kvs.set(`finding:${issueKey}:${ruleId}`, id);

export async function getLinks(ruleId) { return (await kvs.get(`links:${ruleId}`)) || []; }
export async function addLink(ruleId, issueKey) {
  const keys = await getLinks(ruleId);
  if (!keys.includes(issueKey)) keys.push(issueKey);
  await kvs.set(`links:${ruleId}`, keys);
  return keys;
}

// Rules with a request still waiting for the background job, by kind, so the page can show a spinner.
export async function queuedIds(prefix) {
  const out = [];
  let cursor;
  do {
    const page = await kvs.query().where('key', WhereConditions.beginsWith(prefix)).limit(50).cursor(cursor).getMany();
    out.push(...page.results.map((r) => ({ id: r.key.slice(prefix.length), at: Number(r.value) || 0 })));
    cursor = page.nextCursor;
  } while (cursor);
  // Oldest request first: the order the background job takes them in.
  return out.sort((a, b) => a.at - b.at).map((x) => x.id);
}

// When Forge LLM's hourly limit was last hit, so the page can say readings resume next hour.
export const markAiLimited = () => kvs.set('ai-limited-at', Date.now());
export const aiLimitedAt = () => kvs.get('ai-limited-at');

// Changes already reported on a rule's work items: { ids, log }.
export const getNotified = (ruleId) => kvs.get(`notified:${ruleId}`);
export const setNotified = (ruleId, record) => kvs.set(`notified:${ruleId}`, record);
