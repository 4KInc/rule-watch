// Court status: lawsuits against a rule after it is published, found on CourtListener (federal
// court dockets from PACER/RECAP). Pure helpers: how to search, which results count as a match,
// and which court stage the docket entries show. The stage comes from plain text rules on the
// entries' own descriptions, never from AI, and the entry that set it is kept so anyone can check.

export const STAGES = {
  VACATED: { label: 'Vacated', rank: 6 },
  BLOCKED: { label: 'Blocked by court order', rank: 5 },
  APPEAL: { label: 'On appeal', rank: 4 },
  DISMISSED: { label: 'Case dismissed', rank: 3 },
  MOTION: { label: 'Motion to block it pending', rank: 2 },
  FILED: { label: 'Lawsuit filed', rank: 1 },
};

// "91 FR 12345" -> ["91 FR 12345", "91 Fed. Reg. 12345"]: how complaints cite a rule.
export function citationForms(citation) {
  const m = String(citation || '').match(/^(\d+)\s+FR\s+(\d+)$/);
  return m ? [`${m[1]} FR ${m[2]}`, `${m[1]} Fed. Reg. ${m[2]}`] : [];
}

// Long titles are cut at a clause so the exact phrase still appears in filings that shorten it.
export function titlePhrase(title) {
  const t = String(title || '').replace(/["“”]/g, '').trim();
  const cut = t.split(/[;:]/)[0].trim();
  return cut.split(/\s+/).length >= 4 ? cut : t;
}

export function searchQuery(rule) {
  const phrases = [titlePhrase(rule.title), ...citationForms(rule.citation)].filter(Boolean);
  return phrases.map((p) => `"${p.replace(/"/g, '')}"`).join(' OR ');
}

// A docket counts only if it was filed on or after the rule's publication and names a federal
// party (rules are challenged by suing the agency). Anything else is left out, not guessed.
const FEDERAL = /department of homeland security|homeland security|\bdhs\b|u\.?s\.? citizenship|uscis|department of labor|department of state|immigration and customs|\bice\b|customs and border|united states|secretary|executive office for immigration|attorney general|\bnoem\b|\brubio\b|\btrump\b/i;
export function acceptDocket(d, rule) {
  if (!d?.caseName) return false;
  if (rule.publishedOn && d.dateFiled && String(d.dateFiled).slice(0, 10) < rule.publishedOn) return false;
  return FEDERAL.test(d.caseName);
}

const ORDER = /\b(order|opinion|judgment|memorandum)\b/i;
const NOT_RULING = /\b(motion|proposed order|brief|memorandum in support|response|reply|notice of (?!appeal)|declaration|exhibit|stipulat|minute entry setting)/i;

// One docket entry's stage, or null. Entries are judged by their own text only.
export function entryStage(text) {
  const s = String(text || '').replace(/\s+/g, ' ');
  if (!s) return null;
  if (/notice of appeal/i.test(s)) return 'APPEAL';
  const ruling = ORDER.test(s) && !/^\s*(motion|brief|response|reply)/i.test(s) && !/proposed\]?\s*order/i.test(s);
  if (ruling && /\b(vacat(ed|es|ing|ur)|set aside)\b/i.test(s) && /\b(grant|allow|so ordered|is vacated|are vacated|hereby)/i.test(s)) return 'VACATED';
  if (ruling && /(preliminary injunction|temporary restraining order|\bstay(ed)?\b|postpon|705)/i.test(s) && /\bgrant(ed|ing|s)?\b/i.test(s) && !/\bden(y|ied|ying)\b/i.test(s)) return 'BLOCKED';
  if (ruling && /\bdismiss(ed|al|ing)\b/i.test(s) && /\b(grant|so ordered|is dismissed|hereby)/i.test(s)) return 'DISMISSED';
  if (/^\s*(emergency )?motion\b.*(preliminary injunction|temporary restraining order|stay|postpone|705|vacat|summary judgment)/i.test(s)) return 'MOTION';
  if (/\bcomplaint\b/i.test(s) && !NOT_RULING.test(s.replace(/complaint/i, ''))) return 'FILED';
  return null;
}

// The case's stage: the most advanced stage any entry reached, with the entry that shows it.
// A later dismissal or appeal does not erase an earlier vacatur; both are reported.
export function caseStage(entries) {
  let best = null;
  for (const e of entries) {
    const stage = entryStage(e.description);
    if (!stage) continue;
    if (!best || STAGES[stage].rank > STAGES[best.stage].rank || (stage === best.stage && String(e.date) > String(best.date))) {
      best = { stage, date: e.date || null, text: clip(e.description, 300), entry: e.number ?? null };
    }
  }
  return best || { stage: 'FILED', date: null, text: null, entry: null };
}

const clip = (s, n) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };

// The rule's court status across all matched cases: the most advanced stage wins.
export function courtSummary({ cases, checkedAt, query }) {
  const sorted = [...cases].sort((a, b) => STAGES[b.stage.stage].rank - STAGES[a.stage.stage].rank || String(b.dateFiled).localeCompare(String(a.dateFiled)));
  const top = sorted[0] || null;
  return {
    checkedAt,
    query,
    status: top ? top.stage.stage : 'NONE',
    label: top ? STAGES[top.stage.stage].label : 'No lawsuit found',
    cases: sorted.slice(0, 5),
    method: `Federal court dockets on CourtListener (from PACER) that cite this rule's title or Federal Register citation, filed on or after its publication, with a federal agency or official as a party. The stage comes from the docket entries' own text by fixed rules, not AI, and the entry is shown. A match is automatic: open the docket to confirm. Not every filing is on CourtListener, so "no lawsuit found" does not mean none was filed. Not legal advice.`,
  };
}

// A court order changes what a rule means today, so it overrides the date-based status. The
// owner and work items stay; the reason names the case and says the match is automatic.
export function withCourtStatus(assessment, court) {
  if (!court || !['VACATED', 'BLOCKED'].includes(court.status)) return assessment;
  const c = court.cases[0];
  const when = c.stage.date ? ` on ${c.stage.date}` : '';
  const what = court.status === 'VACATED' ? `A federal court vacated this rule${when}` : `A federal court blocked this rule${when}`;
  return {
    ...assessment,
    status: court.status === 'VACATED' ? 'VACATED BY COURT' : 'BLOCKED BY COURT',
    reason: `${what} (${c.caseName}, ${c.court || 'federal court'}). Automatic match from CourtListener; check the docket. Before: ${assessment.reason}`,
  };
}

export function courtLine(court) {
  if (!court) return null;
  if (court.status === 'NONE') return `No lawsuit found on CourtListener (checked ${String(court.checkedAt).slice(0, 10)})`;
  const c = court.cases[0];
  return `${court.label}: ${c.caseName} (${c.court || 'federal court'}, filed ${c.dateFiled})${c.stage.text ? `; latest key entry${c.stage.date ? ` ${c.stage.date}` : ''}: "${c.stage.text}"` : ''}; ${court.cases.length} case${court.cases.length > 1 ? 's' : ''} found; automatic match from CourtListener, check the docket`;
}

// Which final rules to check, highest lawsuit risk first; each again after `everyDays`.
export function courtTargets(rules, courts, scores, nowMs, everyDays = 3, n = 1) {
  return rules
    .filter((r) => r.type !== 'Proposed Rule')
    .filter((r) => { const c = courts[r.id]; return !c || nowMs - Date.parse(c.checkedAt) > everyDays * 86400000; })
    .sort((a, b) => (scores[b.id] ?? -1) - (scores[a.id] ?? -1) || String(b.publishedOn).localeCompare(String(a.publishedOn)))
    .slice(0, n);
}
