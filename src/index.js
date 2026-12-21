import ResolverModule from '@forge/resolver';
import {
  assess, sortRows, summarize, keyDate, topicMatches, stageLinks, AGENCIES, STATUS, WATCH_LISTS, TOPICS,
} from './core/rules.js';
import { postFindingsFor } from './findings.js';
import { moodLine, plainText } from './core/pulse.js';
import { lawsuitRisk, lawsuitLine } from './core/lawsuit.js';
import { courtLine, withCourtStatus } from './core/court.js';
import { attachRulePdf, attachDuePdfs } from './attach.js';
import { runDueCongress, requestCongress, getCongress } from './congress.js';
import { congressSummary, congressLine } from './core/congress.js';
import { runDueCourt, requestCourt, hasCourtToken, getCourt } from './court.js';
import { runDuePulse, requestPulse, hasRegsKey } from './pulse.js';
import { runDueImpact, requestImpact } from './impact.js';
import { impactLine } from './core/impact.js';
import { sectionNotes } from './core/pending.js';
import { ruleTimeline } from './core/timeline.js';
import { provenanceLine } from './core/provenance.js';
import { SOURCES, healthRows, readingProgress } from './core/health.js';
import { getHealth } from './health.js';
import {
  queuedIds, aiLimitedAt, getSettings, saveSettings, getRules, getRule, getSync, getLinks, addLink, setConnectionId, getConnectionId, getPulse, getImpact,
} from './store.js';
import { syncAll, ingest } from './sync.js';
import {
  visibleWork, projectsForUser, createWorkItem, setRuleProperty, getRuleProperty, canEdit, isJiraAdmin, assignWorkItem,
} from './jira.js';

const Resolver = ResolverModule.default ?? ResolverModule;
const today = () => new Date().toISOString().slice(0, 10);

// One row per rule, with the linked work items the caller can see. The status comes
// from assess(): plain code, no AI.
async function buildRows() {
  const rules = await getRules();
  // Read links and pulses in parallel: one storage read per rule adds up on a page load.
  const proposals = rules.filter((r) => r.type === 'Proposed Rule' && r.docket);
  const [linkLists, pulseList, impactList, courtList, congressList] = await Promise.all([
    Promise.all(rules.map((r) => getLinks(r.id))),
    Promise.all(proposals.map((r) => getPulse(r.id))),
    Promise.all(rules.map((r) => getImpact(r.id))),
    Promise.all(rules.map((r) => (r.type === 'Proposed Rule' ? null : getCourt(r.id)))),
    Promise.all(rules.map((r) => (r.type === 'Proposed Rule' ? null : getCongress(r.id)))),
  ]);
  const courts = Object.fromEntries(rules.map((r, i) => [r.id, courtList[i]]));
  const congressRecords = Object.fromEntries(rules.map((r, i) => [r.id, congressList[i]]));
  const impacts = Object.fromEntries(rules.map((r, i) => [r.id, impactList[i]]));
  const links = Object.fromEntries(rules.map((r, i) => [r.id, linkLists[i]]));
  const pulses = Object.fromEntries(proposals.map((r, i) => [r.id, pulseList[i]]));
  const work = await visibleWork(Object.values(links).flat());
  const stages = stageLinks(rules);
  const t = today();
  return sortRows(rules.map((rule) => {
    const items = links[rule.id].map((k) => work[k]).filter(Boolean);
    // With several linked items the rule is done only when all are done; the first open one decides.
    const open = items.find((w) => w.statusCategory !== 'done');
    const lead = open || items[0] || null;
    const stage = stages[rule.id] || {};
    // A final rule shows the pulse of the proposal it came from.
    const pulse = pulses[rule.id] || (stage.fromProposal ? pulses[stage.fromProposal.id] : null) || null;
    return { rule, work: items, hiddenLinks: links[rule.id].length - items.length, stage, pulse, impact: impacts[rule.id] || null, court: courts[rule.id] || null, congress: congressSummary({ rule, record: congressRecords[rule.id], commenters: (pulse?.organizations?.congress || []).map((m) => m.name) }), ...withCourtStatus(assess(rule, lead, t), courts[rule.id]) };
  }));
}

const publicRow = (r) => ({
  id: r.rule.id,
  title: r.rule.title,
  type: r.rule.type,
  presidential: Boolean(r.rule.presidential),
  agencies: r.rule.agencies,
  topics: r.rule.topics || [],
  url: r.rule.url,
  publishedOn: r.rule.publishedOn,
  effectiveOn: r.rule.effectiveOn,
  complianceOn: r.rule.complianceOn,
  commentsCloseOn: r.rule.commentsCloseOn,
  keyDate: r.due,
  daysLeft: r.daysLeft,
  status: r.status,
  reason: r.reason,
  owner: r.owner,
  workItems: r.work.map((w) => ({ key: w.key, status: w.status, assignee: w.assignee })),
  // A final rule's own docket entry has no comments; its proposal's count is the one that matters.
  commentsCount: r.stage?.fromProposal ? r.stage.fromProposal.commentsCount : (r.rule.type === 'Proposed Rule' ? r.rule.docket?.commentsCount ?? null : null),
  commentUrl: r.stage?.fromProposal ? r.stage.fromProposal.commentUrl : (r.rule.type === 'Proposed Rule' ? r.rule.docket?.url || null : null),
  finalizedAs: r.stage?.finalizedAs || null,
  fromProposal: r.stage?.fromProposal || null,
  mood: moodLine(r.pulse),
  pulse: r.pulse ? { ...r.pulse, howMade: provenanceLine(r.pulse.provenance), sample: undefined, top: (r.pulse.top || []).map((c) => ({ ...c, excerpt: plainText(c.excerpt) })) } : null,
  summary: r.impact?.summary || [],
  whoItAffects: r.impact?.groups ? { overall: r.impact.overall, groups: r.impact.groups, summary: r.impact.summary || [], at: r.impact.at, method: r.impact.method, provenance: r.impact.provenance || null, howMade: provenanceLine(r.impact.provenance) } : null,
  whoItAffectsPending: !r.impact?.groups,
  readAt: r.impact?.at || null,
  readRefused: Boolean(r.impact?.refused && r.impact?.reason === 'moderation'),
  // A final rule is scored on its proposal's comments, like its pulse.
  lawsuitRisk: lawsuitRisk({ rule: r.rule, impact: r.impact, pulse: r.pulse, congress: r.congress }),
  congress: r.congress || null,
  court: r.court || null,
  timeline: ruleTimeline({ rule: r.rule, stage: r.stage || {}, court: r.court, congress: r.congress, today: today() }),
});

// ---- Teamwork Graph connector ----
export async function onConnectionChange(request) {
  const body = request?.body ?? request;
  if (body.action === 'DELETED') { await setConnectionId(null); return { success: true, message: 'Disconnected' }; }
  await setConnectionId(body.connectionId);
  try { await syncAll(); } catch (e) { console.error('first sync failed', e.message); }
  return { success: true, message: 'Connected' };
}

export async function scheduledSync() {
  await syncAll();
}

// One five-minute job (Forge allows one): one comment pulse, then the summary and who-it-affects reading of up to two rules.
// The pulse goes first, so a Refresh someone pressed is not starved by the hourly AI cap.
export async function scheduledPulse() {
  console.log('pulse run', JSON.stringify(await runDuePulse()));
  try { console.log('blast radius run', JSON.stringify(await runDueImpact())); } catch (e) { console.warn(`blast radius run failed: ${e.message}`); }
  try { console.log('court run', JSON.stringify(await runDueCourt())); } catch (e) { console.warn(`court run failed: ${e.message}`); }
  try { const c = await runDueCongress(); if (c.ran || c.waiting) console.log('congress run', JSON.stringify(c)); } catch (e) { console.warn(`congress run failed: ${e.message}`); }
  try {
    const rules = Object.fromEntries((await getRules()).map((r) => [r.id, r]));
    const ran = await attachDuePdfs(rules);
    if (ran.length) console.log('pdf run', JSON.stringify(ran));
  } catch (e) { console.warn(`pdf run failed: ${e.message}`); }
}

// What the background job has queued, oldest first, and whether AI work is paused, so every
// empty section can say what it is waiting for.
async function pendingContext() {
  return {
    queues: {
      impact: await queuedIds('impactreq:'),
      pulse: await queuedIds('pulsereq:'),
      court: [...new Set([...(await queuedIds('courtreq:')), ...(await queuedIds('congressreq:'))])],
    },
    aiLimitedAt: (await aiLimitedAt()) || null,
    now: Date.now(),
    pulseEnabled: hasRegsKey(),
    courtEnabled: hasCourtToken(),
  };
}
const withNotes = (row, ctx) => ({ ...row, notes: sectionNotes({ row, ...ctx }) });

// ---- Rule Watch page (Apps menu) ----
const page = new Resolver();
page.define('getOverview', async () => {
  const rows = await buildRows();
  const settings = await getSettings();
  const ctx = await pendingContext();
  return {
    rows: rows.map((r) => withNotes(publicRow(r), ctx)),
    summary: summarize(rows),
    sync: await getSync(),
    connected: Boolean(await getConnectionId()),
    projects: await projectsForUser(),
    defaultProjectId: settings.projectId,
    agencies: settings.agencies.map((a) => AGENCIES[a] || a),
    watchList: { key: settings.watchList, ...WATCH_LISTS[settings.watchList] },
    pulseEnabled: hasRegsKey(),
    courtEnabled: hasCourtToken(),
    queued: ctx.queues,
    aiLimited: Date.now() - (ctx.aiLimitedAt || 0) < 60 * 60 * 1000,
    topics: TOPICS.map(([name]) => name),
    today: today(),
  };
});
page.define('syncNow', async () => syncAll());
page.define('refreshPulse', async ({ payload }) => requestPulse(String(payload.ruleId)));
page.define('refreshImpact', async ({ payload }) => requestImpact(String(payload.ruleId)));
page.define('refreshCourt', async ({ payload }) => { await requestCongress(String(payload.ruleId)); return requestCourt(String(payload.ruleId)); });
// After a work item is linked: post the key findings if there is a comment pulse, else ask for one.
async function shareFindings(rule, issueKey) {
  // The official PDF goes on the work item now; if this fails, the five-minute job retries it.
  try { console.log('pdf', JSON.stringify(await attachRulePdf(issueKey, rule))); }
  catch (e) { console.warn(`pdf for ${issueKey}: ${e.message}`); }
  try {
    const { posted, proposalId } = await postFindingsFor(rule.id);
    if (!posted && rule.docket && hasRegsKey()) await requestPulse(proposalId);
    if (!(await getImpact(rule.id))) await requestImpact(rule.id);
  } catch (e) { console.warn(`key findings for ${rule.id}: ${e.message}`); }
}
page.define('createWorkItem', async ({ payload }) => {
  const rule = await getRule(String(payload.ruleId));
  if (!rule) throw new Error('Rule not found. Sync again.');
  const key = await createWorkItem({ projectId: String(payload.projectId), rule, due: keyDate(rule) });
  await addLink(rule.id, key);
  try { await setRuleProperty(key, [rule.id], { asApp: true }); }
  catch (e) { console.warn(`rule property on ${key} not written: ${e.message}`); }
  await ingest([rule]); // the graph document now points at the work item
  await shareFindings(rule, key);
  return { key };
});
page.define('assignWorkItem', async ({ payload, context }) => {
  const key = String(payload.issueKey || '').trim().toUpperCase();
  const accountId = payload.accountId === 'me' ? context.accountId : String(payload.accountId || '');
  if (!key || !accountId) throw new Error('Pick someone to assign.');
  await assignWorkItem(key, accountId);
  return { key };
});
page.define('linkWorkItem', async ({ payload }) => {
  const key = String(payload.issueKey || '').trim().toUpperCase();
  const rule = await getRule(String(payload.ruleId));
  if (!rule) throw new Error('Rule not found. Sync again.');
  if (!(await canEdit(key))) throw new Error(`${key} was not found, or you cannot edit it.`);
  const existing = await getRuleProperty(key);
  await addLink(rule.id, key);
  // canEdit above confirmed this user may edit the work item; the app writes the property.
  try { await setRuleProperty(key, [...new Set([...existing, rule.id])], { asApp: true }); }
  catch (e) { console.warn(`rule property on ${key} not written: ${e.message}`); }
  await ingest([rule]);
  await shareFindings(rule, key);
  return { key };
});
// Get started tab: anyone can read; only Jira admins can change settings.
// Source health and reading progress for Get started.
async function healthView() {
  const rules = await getRules();
  const impacts = {}; const pulses = {}; const courts = {};
  for (const r of rules) {
    impacts[r.id] = await getImpact(r.id);
    if (r.type === 'Proposed Rule') pulses[r.id] = await getPulse(r.id);
    else courts[r.id] = await getCourt(r.id);
  }
  const keys = { regulations: hasRegsKey(), govinfo: hasRegsKey(), courtlistener: hasCourtToken() };
  return {
    sources: healthRows(await getHealth(SOURCES.map(([k]) => k)), { keys }),
    progress: readingProgress(rules, { impacts, pulses, courts }),
    queued: { impact: (await queuedIds('impactreq:')).length, pulse: (await queuedIds('pulsereq:')).length, court: (await queuedIds('courtreq:')).length },
  };
}

const settingsView = async () => ({
  health: await healthView(),
  settings: await getSettings(), agencyOptions: AGENCIES, pulseEnabled: hasRegsKey(), courtEnabled: hasCourtToken(), topicOptions: TOPICS.map(([name]) => name),
  watchLists: Object.fromEntries(Object.entries(WATCH_LISTS).map(([k, v]) => [k, { label: v.label, description: v.description }])), projects: await projectsForUser(),
  connected: Boolean(await getConnectionId()), sync: await getSync(), isAdmin: await isJiraAdmin(),
});
page.define('getSettings', settingsView);
page.define('saveSettings', async ({ payload }) => {
  if (!(await isJiraAdmin())) throw new Error('Only Jira admins can change Rule Watch settings.');
  return saveSettings(payload);
});
export const pageResolver = page.getDefinitions();

// ---- Admin page: settings (Jira admins only, enforced by the module) ----
const admin = new Resolver();
admin.define('getSettings', settingsView);
admin.define('saveSettings', async ({ payload }) => saveSettings(payload));
admin.define('syncNow', async () => syncAll());
export const adminResolver = admin.getDefinitions();

// ---- Work item panel ----
const panel = new Resolver();
panel.define('getPanel', async ({ context }) => {
  const key = context?.extension?.issue?.key;
  const ruleIds = await getRuleProperty(key);
  const t = today();
  const work = (await visibleWork([key]))[key] || null;
  const all = await getRules();
  const stages = stageLinks(all);
  const out = [];
  const ctx = await pendingContext();
  for (const id of ruleIds) {
    const rule = await getRule(id);
    if (!rule) continue;
    const stage = stages[id] || {};
    const pulse = (await getPulse(id)) || (stage.fromProposal ? await getPulse(stage.fromProposal.id) : null);
    const impact = await getImpact(id);
    const final = rule.type !== 'Proposed Rule';
    const court = final ? await getCourt(id) : null;
    const congress = congressSummary({ rule, record: final ? await getCongress(id) : null, commenters: (pulse?.organizations?.congress || []).map((m) => m.name) });
    out.push(withNotes(publicRow({ rule, work: work ? [work] : [], stage, pulse, impact, court, congress, ...withCourtStatus(assess(rule, work, t), court) }), ctx));
  }
  return { issueKey: key, rules: out };
});
export const panelResolver = panel.getDefinitions();

// ---- Rovo actions (agent and MCP). Read-only; work items are those the caller can see. ----
const actionText = (obj) => JSON.stringify(obj);
export async function listRulesAction(payload = {}) {
  let rows = (await buildRows()).map(publicRow);
  const status = String(payload.status || '').toUpperCase().trim();
  if (status) rows = rows.filter((r) => r.status === status);
  if (payload.agency) rows = rows.filter((r) => r.agencies.some((a) => a.toLowerCase() === String(payload.agency).toLowerCase()));
  if (payload.topic) rows = rows.filter((r) => r.topics.some((t) => topicMatches(t, payload.topic)));
  const risk = String(payload.lawsuitRisk || '').toUpperCase().trim();
  if (risk) rows = rows.filter((r) => r.lawsuitRisk?.level === risk);
  if (payload.withinDays != null) rows = rows.filter((r) => r.daysLeft != null && r.daysLeft >= 0 && r.daysLeft <= Number(payload.withinDays));
  return actionText({
    today: today(),
    count: rows.length,
    rules: rows.slice(0, 50).map((r) => ({
      id: r.id, title: r.title, agencies: r.agencies, topics: r.topics, type: r.type, status: r.status, reason: r.reason,
      keyDate: r.keyDate, daysLeft: r.daysLeft, owner: r.owner, workItems: r.workItems.map((w) => w.key), source: r.url,
      commentsCount: r.commentsCount, commentMood: r.mood, summary: r.summary.join(' ') || null, whoItAffects: impactLine(r.whoItAffects), lawsuitRisk: lawsuitLine(r.lawsuitRisk), courtStatus: courtLine(r.court), congress: congressLine(r.congress), organizationsThatCommented: (r.pulse?.organizations?.list || []).map((o) => o.name), finalizedAs: r.finalizedAs?.id || null, fromProposal: r.fromProposal?.id || null,
    })),
    statuses: Object.values(STATUS),
    note: 'Status, dates and owners come from Rule Watch and Jira, not from AI. Owner is the assignee of the linked work item; null means nobody owns it yet. Topics mean the words appear in the rule title or summary, not that the rule applies to any client. commentMood is an AI estimate from a sample of public comments on Regulations.gov; always say so. whoItAffects is an AI reading of the rule text: who it affects and how much; severity comes from a fixed table by effect (loses status = Severe, new fee or cost = High, longer process = Moderate, clarification = Low, gains = Benefit); say so. summary is an AI summary of the rule text (up to 3 sentences); call it a summary and link the Federal Register source. lawsuitRisk is a level (Low, Elevated, High) with its reasons in words, from the same signs on every rule (how much is at stake, organizations burdened, who commented and objected, comment volume, interim final rule): a prompt to look closer, never a probability or a prediction; give the level and the reasons in plain words, without scores, and say it does not check whether a suit has been filed and is not legal advice. congress says whether Congress is involved, from public records, not AI: disapproval resolutions under the Congressional Review Act that name the rule (with their latest step), members of Congress who filed comments, or a law the rule carries out; say an introduced resolution may not pass. courtStatus is for final rules: lawsuits found on CourtListener (federal dockets) that cite the rule, and the stage the docket entries show (Lawsuit filed, Motion to block it pending, Blocked by court order, Vacated, Case dismissed, On appeal), set by fixed text rules, not AI; it is an automatic match, so say to check the docket, and that no lawsuit found does not mean none was filed.',
  });
}

export async function explainRuleAction(payload = {}) {
  let id = payload.ruleId ? String(payload.ruleId).trim() : null;
  if (!id && payload.issueKey) {
    const key = String(payload.issueKey).trim().toUpperCase();
    const visible = await visibleWork([key]);
    if (!visible[key]) return `Work item ${key} was not found, or you cannot view it.`;
    id = (await getRuleProperty(key))[0];
    if (!id) return `${key} is not linked to a rule in Rule Watch.`;
  }
  const row = (await buildRows()).find((r) => r.rule.id === id);
  if (!row) return `Rule ${id || '(none given)'} is not in Rule Watch. Rules come from the Federal Register for the watch list in settings.`;
  const r = withNotes(publicRow(row), await pendingContext());
  const other = r.finalizedAs || r.fromProposal;
  const otherRule = other ? await getRule(other.id) : null;
  return actionText({
    ...r,
    abstract: row.rule.abstract,
    datesAsPublished: row.rule.datesText,
    hiddenLinkedWorkItems: row.hiddenLinks,
    otherStage: otherRule ? { id: otherRule.id, type: otherRule.type, title: otherRule.title, publishedOn: otherRule.publishedOn, abstract: otherRule.abstract, url: otherRule.url } : null,
    commentPulseNote: r.pulse ? r.pulse.method : (r.notes.comments || 'Public comments not read yet for this rule.'),
    commentSample: row.pulse?.sample || [],
    whoItAffectsNote: row.impact?.groups ? 'AI reading of the rule text. Severity comes from a fixed table by effect, not from the AI. Every number and cost is quoted from the rule and was checked against its text.' : r.notes.read,
  });
}

export const listRulesFn = async (payload) => listRulesAction(payload);
export const explainRuleFn = async (payload) => explainRuleAction(payload);
