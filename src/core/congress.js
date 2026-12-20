// Congress and a rule, from public records only, worked out by plain code:
//  - Congressional Review Act disapproval resolutions that name the rule (GovInfo, bill texts),
//    with how far each got, from the bill versions GovInfo holds;
//  - members of Congress who filed comments (Regulations.gov comment titles);
//  - a recent law the rule says it carries out (the rule's own title and summary).
// Not AI. A resolution counts only if its title quotes the rule's title.

const norm = (s) => String(s || '').toLowerCase().replace(/[“”"'’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

// The search phrase: the first words of the rule title, which disapproval resolutions quote.
export function titlePhrase(rule, words = 8) {
  return String(rule.title || '').replace(/["“”]/g, '').split(/\s+/).filter(Boolean).slice(0, words).join(' ');
}
export const resolutionQuery = (rule) => `collection:BILLS AND "congressional disapproval" AND "${titlePhrase(rule)}"`;

// GovInfo bill version codes, furthest first.
const VERSIONS = [
  [/^enr$/, 6, 'Passed both chambers, sent to the President'],
  [/^(es|eas)$/, 5, 'Passed the Senate'],
  [/^(eh|eah)$/, 5, 'Passed the House'],
  [/^(pcs|pch)$/, 4, 'Placed on the calendar'],
  [/^(rs|rh|rcs|rch)$/, 3, 'Reported by committee'],
  [/^(is|ih|rfs|rfh|ats|ath)$/, 1, 'Introduced'],
];
const stageOf = (v) => { const hit = VERSIONS.find(([re]) => re.test(v)); return hit ? { rank: hit[1], label: hit[2] } : { rank: 1, label: 'Introduced' }; };

const LABEL = { sjres: 'S.J.Res.', hjres: 'H.J.Res.' };
const SLUG = { sjres: 'senate-joint-resolution', hjres: 'house-joint-resolution' };

// GovInfo search results -> one entry per resolution that names this rule, furthest stage first.
export function resolutionsFor(rule, results) {
  const want = norm(rule.title);
  const by = new Map();
  for (const r of results || []) {
    const m = String(r.packageId || '').match(/^BILLS-(\d+)(sjres|hjres)(\d+)([a-z]+)$/);
    if (!m) continue;
    const title = String(r.title || '');
    if (!/congressional disapproval/i.test(title)) continue;
    const quoted = (title.match(/"([^"]+)"|“([^”]+)”/) || []).slice(1).find(Boolean);
    if (!quoted || !(norm(quoted) === want || (want.length > 40 && norm(quoted).startsWith(want.slice(0, 40))) || (norm(quoted).length > 40 && want.startsWith(norm(quoted).slice(0, 40))))) continue;
    const [, congress, type, number, version] = m;
    const key = `${congress}${type}${number}`;
    const stage = stageOf(version);
    const date = String(r.dateIssued || '').slice(0, 10) || null;
    const cur = by.get(key) || { label: `${LABEL[type]} ${number}`, congress: Number(congress), url: `https://www.congress.gov/bill/${congress}th-congress/${SLUG[type]}/${number}`, introducedOn: null, stage: null };
    if (stage.rank === 1 && date && (!cur.introducedOn || date < cur.introducedOn)) cur.introducedOn = date;
    if (!cur.stage || stage.rank > cur.stage.rank || (stage.rank === cur.stage.rank && date > cur.stage.date)) cur.stage = { ...stage, date };
    by.set(key, cur);
  }
  return [...by.values()].sort((a, b) => b.stage.rank - a.stage.rank || String(b.stage.date).localeCompare(String(a.stage.date)));
}

// A comment filed by a member of Congress or a congressional office, from its title's sender.
const MEMBER = /^(?:the\s+)?(?:(?:u\.?s\.?|united states)\s+)?(?:senator|sen\.|representative|rep\.|congressman|congresswoman|congressmember|member of congress)\s+\S/i;
const BODY = /\b(?:united states senate|u\.?s\.? senate|(?:u\.?s\.? )?house of representatives|members? of (?:the )?(?:u\.?s\.? )?congress|congress of the united states|congressional [\w ]*caucus)\b/i;
export const isCongressSender = (name) => Boolean(name) && (MEMBER.test(String(name).trim()) || BODY.test(String(name)));

// A recent law the rule says it carries out, from its own title and summary.
export function lawCited(rule) {
  const text = `${rule.title || ''}. ${rule.abstract || ''}`;
  const out = new Set();
  for (const m of text.matchAll(/\b(?:H\.?\s?R\.?[\s-]?\d+|S\.\s?\d+)(?:\s+Reconciliation Bill)?|\bPublic Law\s+\d+-\d+|\bPub\.\s?L\.\s?(?:No\.\s?)?\d+-\d+|\b[A-Z][\w-]*(?:\s+(?:[A-Z][\w-]*|and|of|the|for))*\s+Act of (?:20[2-9]\d)\b/g)) out.add(m[0].replace(/\s+/g, ' ').trim());
  return [...out].slice(0, 3);
}

const list = (xs) => (xs.length > 3 ? `${xs.slice(0, 3).join(', ')} and ${xs.length - 3} more` : xs.length <= 2 ? xs.join(' and ') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

export function congressSummary({ rule, record = null, commenters = [] }) {
  const resolutions = record?.resolutions || [];
  const laws = lawCited(rule);
  const reasons = [];
  for (const r of resolutions) reasons.push({ kind: 'resolution', text: `Congress is moving to overturn it: ${r.label}, a disapproval resolution under the Congressional Review Act${r.introducedOn ? `, introduced ${r.introducedOn}` : ''}. Latest step: ${r.stage.label}${r.stage.date ? ` (${r.stage.date})` : ''}.`, url: r.url });
  if (commenters.length) reasons.push({ kind: 'comments', text: `Members of Congress filed comments: ${list(commenters)}.` });
  if (laws.length) reasons.push({ kind: 'law', text: `It carries out a law Congress passed: ${list(laws)}.` });
  if (!reasons.length) return record ? { involved: false, checkedAt: record.checkedAt, reasons: [], method: METHOD } : null;
  return { involved: true, label: 'Congress involved', checkedAt: record?.checkedAt || null, reasons, resolutions, method: METHOD };
}
const METHOD = 'From public records, not AI: disapproval resolutions on GovInfo whose title quotes this rule (checked every few days for final rules), members of Congress named as commenters on Regulations.gov, and a recent law named in the rule itself. A resolution being introduced does not mean it will pass.';

export function congressLine(c) {
  if (!c?.involved) return null;
  return `Congress involved. ${c.reasons.map((r) => r.text).join(' ')}`;
}

export function congressTargets(rules, records, nowMs, everyDays = 3, n = 1) {
  return rules
    .filter((r) => r.type !== 'Proposed Rule' && !r.presidential)
    .filter((r) => { const c = records[r.id]; return !c || nowMs - Date.parse(c.checkedAt) > everyDays * 86400000; })
    .sort((a, b) => String(b.publishedOn).localeCompare(String(a.publishedOn)))
    .slice(0, n);
}
