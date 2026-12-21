// Jira REST helpers. Everything a person triggers runs as that person (asUser), so Jira's
// own permissions decide what they can see, create or link.
import apiModule, { route } from '@forge/api';
import { isArchived } from './archived.js';
import { labelSlug } from './core/rules.js';

const api = apiModule.default ?? apiModule;
export const PROPERTY = 'rule-watch';

async function ok(res, what) {
  if (!res.ok) throw new Error(`${what}: ${res.status} ${(await res.text()).slice(0, 300)}`);
  return res;
}

// Linked work items the current user can see: { key -> { key, summary, statusCategory, status, assignee, duedate } }.
export async function visibleWork(keys) {
  const out = {};
  const unique = [...new Set(keys)].filter((k) => /^[A-Z][A-Z0-9_]+-\d+$/.test(k));
  for (let i = 0; i < unique.length; i += 100) {
    const batch = unique.slice(i, i + 100);
    const res = await api.asUser().requestJira(route`/rest/api/3/search/jql`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ jql: `key in (${batch.join(',')})`, fields: ['summary', 'status', 'assignee', 'duedate'], maxResults: 100 }),
    });
    if (!res.ok) continue; // a deleted key makes JQL fail; fall back to one by one
    for (const i2 of (await res.json()).issues || []) out[i2.key] = shape(i2);
  }
  for (const k of unique.filter((k) => !out[k])) {
    // Search leaves out archived items; reading one by key does not, so check its history.
    const res = await api.asUser().requestJira(route`/rest/api/3/issue/${k}?fields=summary,status,assignee,duedate&expand=changelog`);
    if (res.ok) { const i2 = await res.json(); if (!isArchived(i2)) out[i2.key] = shape(i2); }
  }
  return out;
}

const shape = (i) => ({
  key: i.key,
  summary: i.fields.summary,
  status: i.fields.status?.name,
  statusCategory: i.fields.status?.statusCategory?.key || 'new',
  assignee: i.fields.assignee?.displayName || null,
  duedate: i.fields.duedate || null,
});

export async function projectsForUser() {
  const res = await ok(await api.asUser().requestJira(route`/rest/api/3/project/search?maxResults=100&orderBy=name&action=create`), 'List projects');
  return ((await res.json()).values || []).map((p) => ({ id: p.id, key: p.key, name: p.name }));
}

async function taskTypeId(projectId, client = api.asUser()) {
  const res = await ok(await client.requestJira(route`/rest/api/3/issue/createmeta/${projectId}/issuetypes`), 'Read work types');
  const body = await res.json();
  const types = (body.issueTypes || body.values || []).filter((t) => !t.subtask);
  // Prefer a plain work type: Task, then any standard-level type that is not an Epic.
  const plain = types.filter((t) => (t.hierarchyLevel ?? 0) === 0 && !/epic/i.test(t.name));
  return (types.find((t) => t.name === 'Task') || plain.find((t) => /task|story|request/i.test(t.name)) || plain[0] || types[0])?.id;
}

const para = (...content) => ({ type: 'paragraph', content });
const txt = (text, marks) => (marks ? { type: 'text', text, marks } : { type: 'text', text });

// Creates the compliance work item as the current user (or as the app, for auto-create),
// due on the rule's key date.
export async function createWorkItem({ projectId, rule, due, auto = false }) {
  const client = auto ? api.asApp() : api.asUser();
  const issuetype = await taskTypeId(projectId, client);
  if (!issuetype) throw new Error('This project has no work type you can create.');
  const description = {
    type: 'doc', version: 1,
    content: [
      para(txt(`${rule.type} from ${rule.agencies.join(', ') || 'a federal agency'}, published ${rule.publishedOn}.`)),
      para(txt(due ? `${due.kind}: ${due.date}.` : 'The rule states no key date.')),
      para(txt(`Dates as published: ${rule.datesText || 'not stated'}`)),
      para(txt(rule.abstract || '')),
      para(txt('Source: '), txt(rule.url, [{ type: 'link', attrs: { href: rule.url } }])),
      para(txt(auto
        ? 'Created automatically by Rule Watch because this new rule matches a watched topic. Nobody owns it yet: decide whether it affects our clients or us and what we do about it, then assign an owner.'
        : 'Created by Rule Watch. Decide whether this rule affects our clients or us and what we do about it, then assign an owner.')),
    ],
  };
  const fields = {
    project: { id: projectId },
    issuetype: { id: issuetype },
    summary: `[${rule.agencies[0] || 'Federal Register'}] ${rule.title}`.slice(0, 250),
    description,
    labels: ['rule-watch', ...(auto ? ['rw-auto'] : []), ...(rule.topics || []).map((t) => `rw-${labelSlug(t)}`)],
  };
  if (due) fields.duedate = due.date;
  let res = await client.requestJira(route`/rest/api/3/issue`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fields }),
  });
  // Some projects refuse the due date (no "Schedule issues" permission, 403) or labels
  // (field not on the screen, 400). The dates are in the description, so retry without them.
  if ((res.status === 400 || res.status === 403) && (fields.duedate || fields.labels)) {
    const text = await res.text();
    if (!/duedate|labels/i.test(text)) throw new Error(`Create work item: ${res.status} ${text.slice(0, 300)}`);
    delete fields.duedate; delete fields.labels;
    res = await client.requestJira(route`/rest/api/3/issue`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fields }),
    });
  }
  await ok(res, 'Create work item');
  const { key } = await res.json();
  return key;
}

// Records the link on the work item itself, as the user (needs edit permission).
// asApp is used only right after the user created the work item themselves; some
// service spaces let a user create items they are not allowed to edit.
export async function setRuleProperty(issueKey, ruleIds, { asApp = false } = {}) {
  const client = asApp ? api.asApp() : api.asUser();
  await ok(await client.requestJira(route`/rest/api/3/issue/${issueKey}/properties/${PROPERTY}`, {
    method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ruleIds }),
  }), 'Link work item');
}

export async function getRuleProperty(issueKey) {
  const res = await api.asUser().requestJira(route`/rest/api/3/issue/${issueKey}/properties/${PROPERTY}`);
  if (res.status === 404) return [];
  await ok(res, 'Read link');
  return (await res.json()).value?.ruleIds || [];
}

export async function canEdit(issueKey) {
  const res = await api.asUser().requestJira(route`/rest/api/3/mypermissions?issueKey=${issueKey}&permissions=EDIT_ISSUES`);
  if (!res.ok) return false;
  return Boolean((await res.json()).permissions?.EDIT_ISSUES?.havePermission);
}

export async function isJiraAdmin() {
  const res = await api.asUser().requestJira(route`/rest/api/3/mypermissions?permissions=ADMINISTER`);
  if (!res.ok) return false;
  return Boolean((await res.json()).permissions?.ADMINISTER?.havePermission);
}

// Keeps one Rule Watch comment on a work item, as an internal note (in a service space a plain
// comment would be shown to the customer). Runs as the app. `prev` is what was stored last
// time: { id, internal }. A comment from before notes were internal is replaced, not edited.
const INTERNAL = [{ key: 'sd.public.comment', value: { internal: true } }];

export async function upsertAppComment(issueKey, prev, body) {
  const old = typeof prev === 'string' ? { id: prev, internal: false } : prev;
  if (old?.id && old.internal) {
    const res = await api.asApp().requestJira(route`/rest/api/3/issue/${issueKey}/comment/${old.id}`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ body }),
    });
    if (res.ok) return old;
    if (res.status !== 404) await ok(res, 'Update key findings');
  }
  const res = await ok(await api.asApp().requestJira(route`/rest/api/3/issue/${issueKey}/comment`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ body, properties: INTERNAL }),
  }), 'Add key findings');
  const { id } = await res.json();
  if (old?.id && !old.internal) {
    const del = await api.asApp().requestJira(route`/rest/api/3/issue/${issueKey}/comment/${old.id}`, { method: 'DELETE' });
    if (!del.ok && del.status !== 404) console.warn(`old public findings comment ${old.id} on ${issueKey} not removed: ${del.status}`);
  }
  return { id, internal: true };
}

// The assignee's account id, read as the app so background jobs can use it.
export async function assigneeIdOf(issueKey) {
  const res = await api.asApp().requestJira(route`/rest/api/3/issue/${issueKey}?fields=assignee`);
  if (!res.ok) return null;
  return (await res.json()).fields?.assignee?.accountId || null;
}

// A short internal comment that mentions the owner, so Jira notifies them of a change.
export async function addMentionComment(issueKey, accountId, lines, ruleTitle) {
  const body = { type: 'doc', version: 1, content: [
    { type: 'paragraph', content: [{ type: 'mention', attrs: { id: accountId } }, { type: 'text', text: ` Rule Watch: something changed on ${ruleTitle}.` }] },
    { type: 'bulletList', content: lines.map((l) => ({ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: l }] }] })) },
    { type: 'paragraph', content: [{ type: 'text', text: 'The Key findings note on this work item is updated.', marks: [{ type: 'em' }] }] },
  ] };
  await ok(await api.asApp().requestJira(route`/rest/api/3/issue/${issueKey}/comment`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ body, properties: INTERNAL }),
  }), 'Mention the owner');
}

// Assign a work item as the signed-in user (Jira checks their Assign permission). null unassigns.
export async function assignWorkItem(issueKey, accountId) {
  await ok(await api.asUser().requestJira(route`/rest/api/3/issue/${issueKey}/assignee`, {
    method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ accountId }),
  }), `Assign ${issueKey}`);
}
