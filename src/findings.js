// Posts the comment pulse to Jira: one "Key findings" comment on every work item linked to the
// proposal, or to the final rule that came from it, updated in place when the pulse refreshes.
import { findingsDoc } from './core/findings.js';
import { stageLinks } from './core/rules.js';
import { upsertAppComment } from './jira.js';
import { getRules, getPulse, getLinks, getFindingId, setFindingId } from './store.js';

const today = () => new Date().toISOString().slice(0, 10);

// ruleId: the rule whose pulse just changed (a proposal), or any rule a work item was linked to.
export async function postFindingsFor(ruleId) {
  const rules = await getRules();
  const stages = stageLinks(rules);
  const proposalId = stages[ruleId]?.fromProposal?.id || ruleId;
  const pulse = await getPulse(proposalId);
  if (!pulse) return { posted: 0, proposalId };
  const targets = rules.filter((r) => r.id === proposalId || stages[r.id]?.fromProposal?.id === proposalId);
  let posted = 0;
  for (const rule of targets) {
    for (const key of await getLinks(rule.id)) {
      try {
        const body = findingsDoc({ rule, pulse, stage: stages[rule.id] || {}, today: today() });
        const saved = await upsertAppComment(key, await getFindingId(key, rule.id), body);
        await setFindingId(key, rule.id, saved);
        posted += 1;
      } catch (e) { console.warn(`key findings on ${key}: ${e.message}`); }
    }
  }
  if (posted) console.log('key findings', JSON.stringify({ rule: proposalId, posted }));
  return { posted, proposalId };
}
