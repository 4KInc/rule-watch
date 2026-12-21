// One dated line of events for a rule: what the Federal Register says (published, comments close,
// finalized, effective, compliance), what courts did (from the docket entries' own text) and
// what Congress did (disapproval resolutions). Events from automatic matches carry a note so
// nobody mistakes them for checked facts. Pure; nothing here is AI.

const AUTO = 'Automatic match: check the source.';
const BLOCK_LABEL = (text) => (/postpon|705/i.test(text || '') ? 'Effective date postponed by court' : 'Blocked by court order');
const COURT_LABEL = { VACATED: 'Vacated by court', APPEAL: 'Appeal filed', DISMISSED: 'Case dismissed' };

export function ruleTimeline({ rule, stage = {}, court = null, congress = null, today }) {
  const ev = [];
  const add = (date, label, extra = {}) => { if (date) ev.push({ date: String(date).slice(0, 10), label, ...extra }); };
  add(rule.publishedOn, rule.type === 'Proposed Rule' ? 'Proposed' : 'Published', { url: rule.url });
  add(rule.commentsCloseOn, 'Comments close');
  if (stage.finalizedAs) add(stage.finalizedAs.publishedOn, `Finalized as ${stage.finalizedAs.id}`, { url: stage.finalizedAs.url, note: 'Matched by Regulation Identifier Number.' });
  add(rule.effectiveOn, 'Effective');
  if (rule.complianceOn && rule.complianceOn !== rule.effectiveOn) add(rule.complianceOn, 'Compliance date');
  for (const c of court?.cases || []) {
    add(c.dateFiled, 'Lawsuit filed', { url: c.url, note: `${c.caseName}${c.court ? `, ${c.court}` : ''}. ${AUTO}`, court: true });
    // Records saved before history was kept still name their most advanced stage and its date.
    const history = c.stage?.history || (c.stage?.date && (c.stage.stage in COURT_LABEL || c.stage.stage === 'BLOCKED') ? [c.stage] : []);
    for (const h of history) {
      add(h.date, h.stage === 'BLOCKED' ? BLOCK_LABEL(h.text) : COURT_LABEL[h.stage], { url: c.url, note: `${c.caseName}${h.entry != null ? `, docket entry ${h.entry}` : ''}. ${AUTO}`, court: true });
    }
  }
  for (const r of congress?.resolutions || []) {
    add(r.introducedOn, `${r.label} introduced`, { url: r.url, note: `A resolution to overturn the rule under the Congressional Review Act. ${AUTO}` });
    if (r.stage?.date && r.stage.label && !/^introduced$/i.test(r.stage.label) && r.stage.date !== r.introducedOn) add(r.stage.date, `${r.label}: ${r.stage.label.toLowerCase()}`, { url: r.url, note: AUTO });
  }
  // Same date and label once; then in date order, with today marked where it falls.
  const seen = new Set();
  const out = ev.filter((e) => { const k = `${e.date}|${e.label}`; if (seen.has(k)) return false; seen.add(k); return true; });
  if (today) out.push({ date: today, label: 'Today', today: true });
  return out.sort((a, b) => a.date.localeCompare(b.date) || (a.today ? 1 : 0) - (b.today ? 1 : 0));
}
