// Auto-create: after each sync, opens an unassigned work item for each new rule on a watched
// topic, in the default project, as the app. Off unless a Jira admin turns it on.
import { autoCreateTargets } from './core/auto.js';
import { keyDate } from './core/rules.js';
import { createWorkItem, setRuleProperty } from './jira.js';
import { getLinks, addLink, getAutoSeen, setAutoSeen } from './store.js';
import { postFindingsFor } from './findings.js';
import { requestPulse, hasRegsKey } from './pulse.js';
import { requestImpact } from './impact.js';
import { getImpact } from './store.js';

export async function autoCreate(settings, rules) {
  const a = settings.autoCreate || {};
  if (!a.enabled || !settings.projectId) return { created: [] };
  const seen = await getAutoSeen();
  const linked = Object.fromEntries(await Promise.all(rules.map(async (r) => [r.id, await getLinks(r.id)])));
  const targets = autoCreateTargets({ rules, seen, topics: a.topics, linked });
  const created = [];
  for (const rule of targets) {
    try {
      const key = await createWorkItem({ projectId: settings.projectId, rule, due: keyDate(rule), auto: true });
      await addLink(rule.id, key);
      await setRuleProperty(key, [rule.id], { asApp: true }).catch((e) => console.warn(`rule property on ${key}: ${e.message}`));
      const { posted, proposalId } = await postFindingsFor(rule.id);
      // No comment pulse yet: ask for one; its key findings are posted when it runs.
      if (!posted && rule.docket && hasRegsKey()) await requestPulse(proposalId).catch(() => {});
      if (!(await getImpact(rule.id))) await requestImpact(rule.id).catch(() => {});
      created.push(key);
    } catch (e) { console.warn(`auto-create for ${rule.id}: ${e.message}`); }
  }
  // Only ever grows: a rule that leaves the list (a shorter look-back) and comes back is not new.
  await setAutoSeen([...new Set([...(seen || []), ...rules.map((r) => r.id)])]);
  if (created.length || !seen) console.log('auto-create', JSON.stringify({ baseline: !seen, created }));
  return { created };
}
