// Posts the blast radius and comment pulse to Jira: one "Key findings" comment on every work item linked to the
// proposal, or to the final rule that came from it, updated in place when the pulse refreshes.
import { findingsDoc } from './core/findings.js';
import { stageLinks } from './core/rules.js';
import { upsertAppComment, assigneeIdOf, addMentionComment } from './jira.js';
import { changeFacts, reportChanges } from './core/changes.js';
import { getRules, getPulse, getImpact, getLinks, getFindingId, setFindingId, getNotified, setNotified } from './store.js';
import { getCourt } from './court.js';
import { getCongress } from './congress.js';
import { congressSummary } from './core/congress.js';

const today = () => new Date().toISOString().slice(0, 10);

// ruleId: the rule whose pulse just changed (a proposal), or any rule a work item was linked to.
export async function postFindingsFor(ruleId) {
  const rules = await getRules();
  const stages = stageLinks(rules);
  const proposalId = stages[ruleId]?.fromProposal?.id || ruleId;
  const pulse = await getPulse(proposalId);
  const targets = rules.filter((r) => r.id === proposalId || stages[r.id]?.fromProposal?.id === proposalId);
  let posted = 0;
  for (const rule of targets) {
    const keys = await getLinks(rule.id);
    if (!keys.length) continue;
    const impact = await getImpact(rule.id);
    const court = rule.type === 'Proposed Rule' ? null : await getCourt(rule.id);
    const congress = congressSummary({ rule, record: rule.type === 'Proposed Rule' ? null : await getCongress(rule.id), commenters: (pulse?.organizations?.congress || []).map((m) => m.name) });
    // What changed since the owner was last told; the first time is only a baseline.
    const report = reportChanges(await getNotified(rule.id), changeFacts({ rule, stage: stages[rule.id] || {}, court, congress, today: today() }), today());
    await setNotified(rule.id, report.record);
    if (!pulse && !impact?.groups?.length && !(court && court.status !== 'NONE') && !congress?.involved && !report.record.log.length) continue;
    for (const key of keys) {
      try {
        const body = findingsDoc({ rule, pulse, impact, court, congress, stage: stages[rule.id] || {}, today: today(), changes: report.record.log });
        const prev = await getFindingId(key, rule.id);
        const saved = await upsertAppComment(key, prev, body);
        await setFindingId(key, rule.id, saved);
        posted += 1;
        // Mention the owner once per change, never on the note's first post.
        if (report.fresh.length && prev) {
          const owner = await assigneeIdOf(key);
          if (owner) await addMentionComment(key, owner, report.fresh.map((f) => f.text), rule.title);
        }
      } catch (e) { console.warn(`key findings on ${key}: ${e.message}`); }
    }
  }
  if (posted) console.log('key findings', JSON.stringify({ rule: proposalId, posted }));
  return { posted, proposalId };
}

// After a sync or a Congress check: tell the work items of any linked rule whose facts changed.
export async function postChangedFindings() {
  const rules = await getRules();
  const stages = stageLinks(rules);
  let ran = 0;
  for (const rule of rules) {
    if (!(await getLinks(rule.id)).length) continue;
    const court = rule.type === 'Proposed Rule' ? null : await getCourt(rule.id);
    const congress = congressSummary({ rule, record: rule.type === 'Proposed Rule' ? null : await getCongress(rule.id) });
    const prev = await getNotified(rule.id);
    const facts = changeFacts({ rule, stage: stages[rule.id] || {}, court, congress, today: today() });
    if (prev && facts.every((f) => (prev.ids || []).includes(f.id))) continue;
    await postFindingsFor(rule.id);
    ran += 1;
  }
  return { ran };
}
