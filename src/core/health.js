// The Get started health panel: each outside source's state, and how far the background reading
// has got. Pure; the caller passes the stored records and what it knows about keys.

export const SOURCES = [
  ['federalregister', 'Federal Register', 'Rules and their dates, every day'],
  ['regulations', 'Regulations.gov', 'Public comments for proposals'],
  ['courtlistener', 'CourtListener', 'Federal court dockets for final rules'],
  ['govinfo', 'GovInfo', 'Congressional disapproval resolutions'],
  ['llm', 'Forge LLM', 'Summaries, who it affects, comment labels'],
];

const HOUR = 3600000;

// One row per source. A rate limit counts for an hour after it was hit.
export function healthRows(records, { now = Date.now(), keys = {} } = {}) {
  return SOURCES.map(([key, label, use]) => {
    const h = records[key] || {};
    const noKey = keys[key] === false;
    const limited = Boolean(h.limitedAt) && now - Date.parse(h.limitedAt) < HOUR;
    const failing = h.lastError && (!h.lastOk || Date.parse(h.lastError.at) > Date.parse(h.lastOk));
    let state = 'OK';
    if (noKey) state = 'NO KEY';
    else if (limited) state = 'RATE LIMITED';
    else if (failing) state = 'ERROR';
    else if (!h.lastOk) state = 'NOT USED YET';
    return {
      key, label, use, state,
      lastOk: h.lastOk || null,
      lastError: h.lastError || null,
      note: noKey ? 'No key is set for this app, so this step is skipped.'
        : limited ? `Rate limit reached at ${h.limitedAt.slice(11, 16)} UTC; work resumes within the hour.`
          : null,
    };
  });
}

// How much of the reading is done: rules read (or declined by the AI filter), comment pulses for
// proposals with comments, court checks for final rules.
export function readingProgress(rules, { impacts = {}, pulses = {}, courts = {} } = {}) {
  const read = rules.filter((r) => impacts[r.id]?.groups || impacts[r.id]?.refused).length;
  const withComments = rules.filter((r) => r.type === 'Proposed Rule' && r.docket && (r.docket.commentsCount ?? 1) > 0);
  const finals = rules.filter((r) => r.type !== 'Proposed Rule');
  const p = { read, total: rules.length, pulsed: withComments.filter((r) => pulses[r.id]).length, pulseTotal: withComments.length, checked: finals.filter((r) => courts[r.id]).length, courtTotal: finals.length };
  return { ...p, text: `Rules read: ${p.read} of ${p.total} · comment pulses: ${p.pulsed} of ${p.pulseTotal} · court checks: ${p.checked} of ${p.courtTotal}` };
}
