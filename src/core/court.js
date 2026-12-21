// Court status: lawsuits against a rule after it is published, found on CourtListener (federal
// court dockets from PACER/RECAP). Pure helpers: how to search, which results count as a match,
// and which court stage the docket entries show. The stage comes from plain text rules on the
// entries' own descriptions, never from AI, and the entry that set it is kept so anyone can check.

export const STAGES = {
  VACATED: { label: 'Vacated', rank: 6 },
  BLOCKED: { label: 'Blocked by court order', rank: 5 },
  APPEAL: { label: 'On appeal', rank: 4 },
  DISMISSED: { label: 'Case dismissed', rank: 3 },
  POSSIBLE: { label: 'Possible court action: check the docket', rank: 2.5 },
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
// agency or office as a party (rules are challenged by suing the agency). Parties are matched by
// agency or role, never by an official's name, and anything else is left out, not guessed.
const FEDERAL = /department of homeland security|\bdhs\b|u\.?\s?s\.? citizenship and immigration services|\buscis\b|department of labor|\bdol\b|department of state|immigration and customs enforcement|customs and border protection|\bcbp\b|executive office for immigration review|\beoir\b|attorney general|secretary of (homeland security|labor|state)|director of (the )?(uscis|u\.?\s?s\.? citizenship)/i;
const ICE = /\bICE\b/; // capitals only, so a party named Ice is not taken for the agency
export const federalParty = (names) => (names || []).some((n) => FEDERAL.test(String(n || '')) || ICE.test(String(n || '')));
export function acceptDocket(d, rule) {
  if (!d?.caseName) return false;
  if (rule.publishedOn && d.dateFiled && String(d.dateFiled).slice(0, 10) < rule.publishedOn) return false;
  return federalParty([d.caseName, ...(Array.isArray(d.party) ? d.party : [])]);
}

const ORDER = /\b(order|opinion|judgment|memorandum|minute entry)\b/i;
const NOT_RULING = /\b(motion|proposed order|brief|memorandum in support|response|reply|notice of (?!appeal)|declaration|exhibit|stipulat|minute entry setting)/i;

// Abbreviations are folded first so sentences split cleanly ("91 Fed. Reg. 44976" stays whole).
const fold = (s) => String(s || '').replace(/\s+/g, ' ')
  .replace(/\bFed\.\s*Reg\./gi, 'Fed Reg').replace(/\bU\.\s?S\.\s?C\./g, 'USC').replace(/\bU\.\s?S\./g, 'US')
  .replace(/\b(v|vs|No|Nos|Inc|Corp|Dkt|ECF|Mr|Ms|Dr|al)\./g, '$1');
const sentences = (s) => fold(s).split(/(?<=[.;!?])\s+/).filter(Boolean);
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9§ ]+/g, ' ').replace(/\s+/g, ' ').trim();

// Does this sentence point at the rule itself? Its title phrase or Federal Register citation, or
// the words a court uses for it: rule, final rule, regulation, or its effective date (APA § 705).
export function refersToRule(sentence, rule = {}) {
  // Court rules ("Rule 65", "Local Rule 7.1", "Federal Rules of Civil Procedure") are not the rule.
  const n = norm(sentence).replace(/\b(local |federal )?rules? of (civil|appellate) procedure\b/g, '').replace(/\b(local |federal )?rules? \d+[a-z0-9 ]{0,6}/g, '');
  if (/\b(final rule|interim final rule|rule|regulations?|effective date)\b/.test(n)) return true;
  const phrase = norm(titlePhrase(rule.title));
  if (phrase && phrase.split(' ').length >= 4 && n.includes(phrase)) return true;
  return citationForms(rule.citation).some((c) => n.includes(norm(c)));
}

// Federal Register citations a text names, as "volume page" pairs ("91 Fed. Reg. 44976" -> "91 44976").
const CITE = /\b(\d{2,3})\s+(?:Fed\.?\s*Reg\.?|FR)\s+(\d{3,6})\b/gi;
export const citationsIn = (text) => [...String(text || '').matchAll(CITE)].map((m) => `${m[1]} ${m[2]}`);
const ownCitation = (rule) => { const m = String(rule.citation || '').match(/^(\d+)\s+FR\s+(\d+)$/); return m ? `${m[1]} ${m[2]}` : null; };
// Names this rule specifically: its citation or its title phrase.
export function namesRule(text, rule = {}) {
  const own = ownCitation(rule);
  if (own && citationsIn(text).includes(own)) return true;
  const phrase = norm(titlePhrase(rule.title));
  return Boolean(phrase && phrase.split(' ').length >= 4 && norm(text).includes(phrase));
}
// Names a different rule and not this one: then "the rule" in that text is the other rule.
export function namesOtherRule(text, rule = {}) {
  const own = ownCitation(rule);
  const cites = citationsIn(text);
  return cites.length > 0 && !cites.includes(own) && !namesRule(text, rule);
}

// Case-management orders use the same words ("vacate the hearing", "stay of proceedings") but say
// nothing about the rule. They never count.
const PROCEDURAL = /\b(hearing|conference|deadlines?|schedul\w*|discovery|briefing|status report|oral argument|extension of time|pro hac vice|leave to (file|appear)|excess pages|mediation|trial)\b|\bstay(ed|ing|s)?\b[^.;]{0,40}\b(proceedings|the case|this case|the action|this action|litigation|this matter)\b|\b(proceedings|case|action|matter)\b[^.;]{0,20}\b(is|are) (hereby )?stayed\b|\bstay(ed|ing)?\b[^.;]{0,60}\bpending\b/i;
export const isProcedural = (sentence) => PROCEDURAL.test(String(sentence || ''));

const DENIED = /\bden(y|ies|ied|ying)\b/i;
const GRANTED = /\b(grant(s|ed|ing)?|so ordered|hereby|allowed|(is|are) (vacated|set aside))\b/i;
const VACATE = /\b(vacate[ds]?|vacating|set aside)\b|\bvacatur\b/i;
const BLOCK = /\b(preliminary injunction|temporary restraining order|stay(ed)?|postpon\w*|705|enjoin\w*)\b/i;
const BLOCK_ACT = /\b(grant(s|ed|ing)?|so ordered|hereby|postponing|postponed|enjoined|is stayed|are stayed)\b/i;

// One sentence of a ruling: which way it cuts, and whether it is about the rule.
function sentenceSignal(sentence, rule) {
  if (isProcedural(sentence)) return null;
  if (DENIED.test(sentence) && !/\bgrant/i.test(sentence)) return null;
  const vac = VACATE.test(sentence) && GRANTED.test(sentence) && !/\bseek\w*\b[^.;]{0,30}\bvacatur\b/i.test(sentence);
  const blk = !vac && BLOCK.test(sentence) && BLOCK_ACT.test(sentence) && !DENIED.test(sentence);
  if (!vac && !blk) return null;
  return { kind: vac ? 'VACATED' : 'BLOCKED', aboutRule: refersToRule(sentence, rule) && !namesOtherRule(sentence, rule) };
}

// One docket entry's stage, or null. Entries are judged by their own text only. VACATED and
// BLOCKED need a ruling whose sentence names the rule and is not case management; a ruling that
// reads that way without naming the rule is only POSSIBLE, so it never changes a status.
export function entryStage(text, rule = {}) {
  const s = String(text || '').replace(/\s+/g, ' ');
  if (!s) return null;
  if (/notice of appeal/i.test(s)) return 'APPEAL';
  const ruling = ORDER.test(s) && !/^\s*(motion|brief|response|reply)/i.test(s) && !/proposed\]?\s*order/i.test(s);
  if (ruling) {
    const signals = sentences(s).map((x) => sentenceSignal(x, rule)).filter(Boolean);
    const sure = signals.filter((x) => x.aboutRule);
    if (sure.some((x) => x.kind === 'VACATED')) return 'VACATED';
    if (sure.some((x) => x.kind === 'BLOCKED')) return 'BLOCKED';
    if (sentences(s).some((x) => /\bdismiss(ed|al|ing)\b/i.test(x) && /\b(grant|so ordered|is dismissed|hereby)/i.test(x) && !isProcedural(x))) return 'DISMISSED';
    if (signals.length) return 'POSSIBLE';
  }
  if (/^\s*(emergency )?motion\b.*(preliminary injunction|temporary restraining order|stay|postpone|705|vacat|summary judgment)/i.test(s) && !isProcedural(s)) return 'MOTION';
  if (/\bcomplaint\b/i.test(s) && !NOT_RULING.test(s.replace(/complaint/i, ''))) return 'FILED';
  return null;
}

// The case's stage: the most advanced stage any entry reached, with the entry that shows it.
// A later dismissal or appeal does not erase an earlier vacatur; both are reported.
export function caseStage(entries, rule = {}) {
  let best = null;
  const firsts = {};
  for (const e of entries) {
    const stage = entryStage(e.description, rule);
    if (!stage) continue;
    const ev = { stage, date: e.date || null, text: clip(e.description, 300), entry: e.number ?? null };
    if (!best || STAGES[stage].rank > STAGES[best.stage].rank || (stage === best.stage && String(e.date) > String(best.date))) best = ev;
    if (HISTORY.includes(stage) && (!firsts[stage] || String(ev.date) < String(firsts[stage].date))) firsts[stage] = ev;
  }
  if (!best) return { stage: 'FILED', date: null, text: null, entry: null, history: [] };
  let history = Object.values(firsts).sort((a, b) => String(a.date).localeCompare(String(b.date)));
  // A docket that names another rule's citation and never this rule's is about that other rule:
  // its orders on "the Final Rule" do not change this rule's status.
  if (['VACATED', 'BLOCKED'].includes(best.stage)) {
    const texts = entries.map((e) => fold(e.description));
    if (texts.some((t) => namesOtherRule(t, rule)) && !texts.some((t) => namesRule(t, rule))) {
      best = { ...best, stage: 'POSSIBLE' };
      history = history.filter((h) => !['VACATED', 'BLOCKED'].includes(h.stage));
    }
  }
  return { ...best, history };
}

// Stages worth a dated event on the rule's timeline (first entry of each).
const HISTORY = ['BLOCKED', 'VACATED', 'APPEAL', 'DISMISSED'];

const clip = (s, n) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };

// The rule's court status across all matched cases: the most advanced stage wins.
// Bumped when the matching rules change. Records saved by older rules are shown by
// currentCourt below until they are checked again.
export const COURT_VERSION = 2;

export function courtSummary({ cases, checkedAt, query }) {
  const sorted = [...cases].sort((a, b) => STAGES[b.stage.stage].rank - STAGES[a.stage.stage].rank || String(b.dateFiled).localeCompare(String(a.dateFiled)));
  const top = sorted[0] || null;
  return {
    version: COURT_VERSION,
    checkedAt,
    query,
    status: top ? top.stage.stage : 'NONE',
    label: top ? STAGES[top.stage.stage].label : 'No lawsuit found',
    cases: sorted.slice(0, 5),
    method: `Federal court dockets on CourtListener (from PACER) that cite this rule's title or Federal Register citation, filed on or after its publication, with a federal agency or office as a party. The stage comes from the docket entries' own text by fixed rules, not AI, and the entry is shown. Vacated or blocked needs a court order whose words name the rule; an order that only might be about it shows as possible and does not change the status. A match is automatic: open the docket to confirm. Not every filing is on CourtListener, so "no lawsuit found" does not mean none was filed. Not legal advice.`,
  };
}

// A record saved by older matching rules cannot be trusted to say vacated or blocked: those
// stages become possible (no status change) until the rule is checked again, which happens first.
// Records without a version that were saved after the stricter rules reached production
// (2026-12-21 05:28 UTC) already used them.
const STRICT_SINCE = '2026-12-21T05:28:00Z';
export function currentCourt(court) {
  if (!court || (court.version || 1) >= COURT_VERSION || String(court.checkedAt) >= STRICT_SINCE) return court || null;
  const cases = (court.cases || []).map((c) => ['VACATED', 'BLOCKED'].includes(c.stage?.stage)
    ? { ...c, stage: { ...c.stage, stage: 'POSSIBLE', history: (c.stage.history || []).filter((h) => !['VACATED', 'BLOCKED'].includes(h.stage)) } }
    : c);
  const top = [...cases].sort((a, b) => STAGES[b.stage.stage].rank - STAGES[a.stage.stage].rank)[0];
  const status = top ? top.stage.stage : 'NONE';
  return { ...court, cases, status, label: top ? STAGES[status].label : 'No lawsuit found', stale: true };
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
    .filter((r) => { const c = courts[r.id]; return !c || c.stale || nowMs - Date.parse(c.checkedAt) > everyDays * 86400000; })
    .sort((a, b) => Number(Boolean(courts[b.id]?.stale)) - Number(Boolean(courts[a.id]?.stale)) || (scores[b.id] ?? -1) - (scores[a.id] ?? -1) || String(b.publishedOn).localeCompare(String(a.publishedOn)))
    .slice(0, n);
}

// Court cases as Teamwork Graph documents, so Rovo can answer "which immigration rules are in court?".
// One document per docket; a case that cites several watched rules lists them all. Marked as an
// automatic match everywhere it is shown.
export function courtDocuments(entries, { icon, now = new Date() } = {}) {
  const byDocket = new Map();
  for (const { rule, court, keys = [] } of entries) {
    for (const c of court?.cases || []) {
      const id = String(c.url || `${c.court}-${c.docketNumber}-${c.caseName}`);
      const cur = byDocket.get(id) || { c, rules: [], keys: new Set() };
      if (!cur.rules.some((r) => r.id === rule.id)) cur.rules.push(rule);
      keys.forEach((k) => cur.keys.add(k));
      byDocket.set(id, cur);
    }
  }
  const iso = now.toISOString();
  const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return [...byDocket.values()].map(({ c, rules, keys }) => {
    const stage = STAGES[c.stage?.stage]?.label || 'Lawsuit filed';
    const docketId = (String(c.url || '').match(/docket\/(\d+)/) || [])[1] || slug(`${c.court}-${c.docketNumber}`).slice(0, 60);
    const text = [
      `${c.caseName}: court case about ${rules.length === 1 ? 'a federal rule' : `${rules.length} federal rules`} Rule Watch tracks`, '',
      `Court: ${c.court || 'not stated'}`,
      `Docket number: ${c.docketNumber || 'not stated'}`,
      `Filed: ${c.dateFiled || 'not stated'}`,
      `Latest stage: ${stage}${c.stage?.date ? ` (${c.stage.date})` : ''}`,
      ...(c.stage?.text ? [`Docket entry: ${String(c.stage.text).slice(0, 600)}`] : []),
      '', 'Rules it cites:',
      ...rules.map((r) => `- ${r.title} (Federal Register ${r.id}, ${r.type}): ${r.url}`),
      '', 'Automatic match from CourtListener: Rule Watch found this docket citing the rule and set the stage from the docket entries with fixed text rules, not AI. Check the docket before relying on it.',
      `Docket: ${c.url || 'not available'}`,
    ].join('\n');
    const doc = {
      schemaVersion: '1.0',
      id: `court-${docketId}`,
      updateSequenceNumber: now.getTime(),
      displayName: `Court case: ${c.caseName}`.slice(0, 255),
      description: `${stage} · ${rules.map((r) => r.id).join(', ')} · automatic match`,
      url: c.url || rules[0].url,
      createdAt: new Date(`${c.dateFiled || iso.slice(0, 10)}T00:00:00Z`).toISOString(),
      lastUpdatedAt: iso,
      permissions: [{ accessControls: [{ principals: [{ type: 'ATLASSIAN_WORKSPACE' }] }] }],
      'atlassian:document': {
        type: { category: 'ARTICLE', mimeType: 'text/html', ...(icon ? { iconUrl: icon } : {}) },
        content: { mimeType: 'text/plain', text },
        labels: ['court-case', 'rule-watch', 'automatic-match', slug(stage), ...rules.map((r) => `fr-${r.id}`)],
      },
    };
    if (keys.size) doc.associations = { lastUpdatedAt: iso, set: [{ associationType: 'issueIdOrKeys', values: [...keys] }] };
    return doc;
  });
}
