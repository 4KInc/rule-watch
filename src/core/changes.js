// What changed on a rule since its owner was last told: finalized, comment period closed, blocked
// or vacated by a court, a disapproval resolution introduced or moved. Pure. Each change has a
// stable id; the caller keeps the ids already reported per rule, so each change is reported
// once, and nothing is reported the first time a rule is seen (that is the baseline).

const PASSED = /passed|agreed to|became|signed|enacted|vetoed/i;

export function changeFacts({ rule, stage = {}, court = null, congress = null, today }) {
  const out = [];
  if (stage.finalizedAs) out.push({ id: `final:${stage.finalizedAs.id}`, text: `Finalized as ${stage.finalizedAs.id}, published ${stage.finalizedAs.publishedOn}.` });
  if (rule.type === 'Proposed Rule' && rule.commentsCloseOn && rule.commentsCloseOn < today) out.push({ id: 'comments-closed', text: `The comment period closed on ${rule.commentsCloseOn}.` });
  if (court && ['VACATED', 'BLOCKED'].includes(court.status)) {
    const c = court.cases[0];
    out.push({ id: `court:${court.status}:${c.caseName}`, text: `${court.status === 'VACATED' ? 'Vacated' : 'Blocked'} by a federal court${c.stage?.date ? ` on ${c.stage.date}` : ''} (${c.caseName}). Automatic match from CourtListener; check the docket.` });
  }
  for (const r of congress?.resolutions || []) {
    out.push({ id: `res:${r.label}`, text: `${r.label}, a resolution to overturn the rule, was introduced${r.introducedOn ? ` on ${r.introducedOn}` : ''}.` });
    if (r.stage?.label && PASSED.test(r.stage.label)) out.push({ id: `res:${r.label}:${r.stage.label}`, text: `${r.label}: ${r.stage.label}${r.stage.date ? ` (${r.stage.date})` : ''}.` });
  }
  return out;
}

// prev: the stored record ({ ids, log }) or null. Returns what to report now and the record to save.
export function reportChanges(prev, facts, today, keep = 10) {
  const ids = facts.map((f) => f.id);
  if (!prev) return { fresh: [], record: { ids, log: [] }, baseline: true };
  const known = new Set(prev.ids || []);
  const fresh = facts.filter((f) => !known.has(f.id));
  const log = [...fresh.map((f) => ({ date: today, text: f.text })), ...(prev.log || [])].slice(0, keep);
  return { fresh, record: { ids: [...new Set([...(prev.ids || []), ...ids])], log }, baseline: false };
}
