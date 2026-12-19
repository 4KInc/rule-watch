// Which rules the daily sync creates work items for when auto-create is on. Pure.
// Only rules that were not listed at the last sync (so never the back history), that mention
// a watched topic (or any rule, if no topics are picked), and that have no work item yet.
export const AUTO_LIMIT = 10;

export function autoCreateTargets({ rules, seen, topics = [], linked = {} }) {
  if (!seen) return []; // first sync after turning it on: remember what is there, create nothing
  const seenSet = new Set(seen);
  const want = new Set(topics);
  return rules
    .filter((r) => !seenSet.has(r.id))
    .filter((r) => !want.size || (r.topics || []).some((t) => want.has(t)))
    .filter((r) => !(linked[r.id] || []).length)
    .slice(0, AUTO_LIMIT);
}
