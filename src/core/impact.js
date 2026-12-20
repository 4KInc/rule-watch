// Summary and who it affects: a short summary of a rule, who it affects and how much. Pure logic, no I/O.
// The summary is AI-written from the rule text and always labelled as an AI summary.
//
// What is fact and what is AI:
// - The groups and what changes for each are read from the rule's own text by an
//   Atlassian-hosted model, and shown as an AI reading.
// - The model picks each group's effect from a fixed list. Severity comes from that effect
//   by the fixed table below (plain code), so the model never picks a rating.
// - Numbers and costs must be copied word for word from the rule. Code checks every one
//   against the full text and drops any it cannot find, so no figure is made up.

export const EFFECTS = {
  LOSES_STATUS: { label: 'Loses status, work permit or right to stay', severity: 'SEVERE' },
  NEW_COST: { label: 'New fee or cost', severity: 'HIGH' },
  MORE_PROCESS: { label: 'Longer process or more paperwork', severity: 'MODERATE' },
  CLARIFICATION: { label: 'Clarification, little practical change', severity: 'LOW' },
  GAINS: { label: 'Gains a benefit or relief', severity: 'BENEFIT' },
};
export const SEVERITIES = ['SEVERE', 'HIGH', 'MODERATE', 'LOW', 'BENEFIT'];
export const SEVERITY_LABEL = { SEVERE: 'Severe', HIGH: 'High', MODERATE: 'Moderate', LOW: 'Low', BENEFIT: 'Benefit' };
export const MAX_GROUPS = 5;
export const PASSAGE_CHARS = 30000; // keeps one reading to a few cents; free apps get $1 of AI an hour
export const IMPACT_VERSION = 5;

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", apos: "'", nbsp: ' ', mdash: '—', ndash: '–', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', hellip: '…', sect: '§', para: '¶' };

// The Federal Register's full-text HTML as plain text.
export function htmlToText(html) {
  return String(html || '')
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(#?\w+);/g, (m, e) => ENTITIES[e] ?? (/^#\d+$/.test(e) ? String.fromCharCode(Number(e.slice(1))) : m))
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^Document Headings .{0,700}?for more details\.\s*/, ''); // the site's help box above every rule
}

// For checking quotes: case, quote marks, dashes, spacing and the "(printed page N)" markers
// the Federal Register puts mid-sentence are ignored.
export function normalize(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/\(\s*printed page \d+\s*\)/g, ' ')
    .replace(/[‘’`]/g, "'").replace(/[“”]/g, '"').replace(/[–—‐]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}

const PEOPLE = /(workers?|employees?|employers?|petitioners?|beneficiar|applicants?|students?|spouses?|dependents?|children|families|nonimmigrants?|aliens?|entities|businesses|schools?|universit|institutions?|physicians?|nurses?|asylum|refugees?|population|individuals|persons)/i;
const FIGURE = /(\d[\d,.]*\s*(percent|million|billion)?|\$\s?\d)/i;

// The parts of a long rule worth reading for who it affects: the opening (summary and
// executive summary) and every sentence that names a group of people and gives a figure.
export function pickPassages(text, max = PASSAGE_CHARS) {
  const t = String(text || '');
  if (t.length <= max) return t;
  const head = t.slice(0, 9000);
  const sentences = t.slice(9000).split(/(?<=[.;:])\s+(?=[A-Z[(])/);
  const scored = [];
  sentences.forEach((s, i) => {
    if (s.length > 900 || s.length < 40) return;
    const digits = (s.match(/\d/g) || []).length;
    if (digits / s.length > 0.2) return; // rows of a table, not a sentence
    let score = 0;
    if (/\b(approximately|an estimated|estimates? (that|there)|population|affected|impacted|would (lose|pay|need|have to)|must (leave|depart|pay))\b/i.test(s)) score += 3;
    if (FIGURE.test(s)) score += 2;
    if (PEOPLE.test(s)) score += 1;
    if (score >= 3) scored.push({ i, s, score });
  });
  scored.sort((a, b) => b.score - a.score || a.i - b.i);
  const picked = [];
  let used = head.length;
  for (const c of scored) {
    if (used + c.s.length + 3 > max) continue;
    picked.push(c); used += c.s.length + 3;
  }
  picked.sort((a, b) => a.i - b.i);
  return [head, ...picked.map((c) => c.s)].join(' … ');
}

export const IMPACT_SYSTEM = 'You read a US federal rule for an immigration law firm and list who it affects. '
  + 'Use only the rule text given to you. You describe what the rule itself does to each group; you never judge whether the rule is good or bad, and you never give legal advice. '
  + 'Reply with JSON only.';

export function impactPrompt(rule, passages) {
  return [
    `Rule: ${rule.title}`,
    `Type: ${rule.type}. Agency: ${(rule.agencies || []).join(', ') || 'unknown'}. Published ${rule.publishedOn}.`,
    rule.abstract ? `Summary: ${rule.abstract}` : '',
    '',
    'First, summarize the rule for a busy immigration attorney in up to 3 short plain-English sentences (under 30 words each): what the rule does, and what changes in practice compared with today. Do not state dates (they are shown separately), and do not say whether the rule is good or bad.',
    '',
    `Then list up to ${MAX_GROUPS} groups this rule affects, most affected first. A group can be a visa category (for example H-1B workers who lose their jobs, H-4 spouses, F-1 students on OPT), employers, schools, or another set of people the rule names. Never list the government or the issuing agency itself as a group.`,
    'For each group pick exactly one effect, from what the rule does to that group:',
    '- LOSES_STATUS: the group can lose lawful status, a work permit or the right to stay in the US, or must leave the US sooner. Only these count.',
    '- NEW_COST: the group must pay a new or higher fee or bear a new cost.',
    '- MORE_PROCESS: the group faces a longer process, extra requirements, more paperwork or more scrutiny, or loses an exemption or a faster path, without losing status.',
    '- CLARIFICATION: the rule mostly restates or clarifies, with little practical change for the group.',
    '- GAINS: the group gains a benefit, relief or more time.',
    'For "number", copy a short phrase (under 200 characters) word for word from the rule text that states how many in this group are affected. For "cost", copy a short phrase that states a dollar amount this group must pay because of the rule (a fee, or the agency\'s estimate of their cost); wages, salaries, compensation, distances and hours are not costs. Copy exactly, including the figure. If the text gives no such figure, use null. Never calculate, round or estimate a figure yourself.',
    'Reply with JSON only, in this shape:',
    '{"summary":["sentence","sentence"],"groups":[{"group":"short name, under 60 characters","visaTypes":["H-1B"],"effect":"LOSES_STATUS","what":"what changes for them, under 20 words","number":"phrase copied from the text, or null","cost":"phrase copied from the text, or null"}]}',
    '',
    'Rule text (long rules are cut to the summary and the sentences that give figures; " … " marks a cut):',
    passages,
  ].filter((x) => x !== '').join('\n');
}

const clip = (s, n) => {
  const t = String(s ?? '').replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
};

function jsonFrom(reply) {
  const s = String(reply || '');
  const a = s.indexOf('{'); const b = s.lastIndexOf('}');
  if (a < 0 || b <= a) throw new Error('No JSON in the reply');
  return JSON.parse(s.slice(a, b + 1));
}

// A quote is kept only if it holds a figure and appears in the rule text. A cost must also be
// a dollar amount, and not a wage or salary.
function checkedQuote(q, fullNorm, kind = 'number') {
  if (q == null || q === 'null') return { value: null, dropped: false };
  const s = clip(q, 240).replace(/^["'“]+|["'”]+$/g, '').replace(/…$/, '');
  if (s.length < 6 || !/\d/.test(s)) return { value: null, dropped: true };
  if (kind === 'cost' && (!/\$\s?\d/.test(s) || /\b(wages?|salar(y|ies)|compensation|earnings|income)\b/i.test(s))) return { value: null, dropped: true };
  return fullNorm.includes(normalize(s)) ? { value: s, dropped: false } : { value: null, dropped: true };
}

export function worstSeverity(groups) {
  const idx = groups.map((g) => SEVERITIES.indexOf(g.severity)).filter((i) => i >= 0);
  return idx.length ? SEVERITIES[Math.min(...idx)] : null;
}

// Parses the model's reply and checks it against the rule's full text.
export function parseImpact(reply, fullText) {
  const fullNorm = normalize(fullText);
  const data = jsonFrom(reply);
  let dropped = 0;
  const groups = [];
  for (const g of Array.isArray(data.groups) ? data.groups : []) {
    const effect = String(g?.effect || '').toUpperCase().trim();
    if (!EFFECTS[effect] || !g.group) continue;
    const number = checkedQuote(g.number, fullNorm);
    const cost = checkedQuote(g.cost, fullNorm, 'cost');
    dropped += (number.dropped ? 1 : 0) + (cost.dropped ? 1 : 0);
    groups.push({
      group: clip(g.group, 80),
      visaTypes: (Array.isArray(g.visaTypes) ? g.visaTypes : []).map((v) => clip(v, 20)).filter(Boolean).slice(0, 6),
      effect,
      severity: EFFECTS[effect].severity,
      what: clip(g.what, 160),
      number: number.value,
      cost: cost.value,
    });
    if (groups.length === MAX_GROUPS) break;
  }
  const summary = (Array.isArray(data.summary) ? data.summary : [data.summary]).filter((x) => typeof x === 'string' && x.trim()).map((x) => clip(x, 240)).slice(0, 3);
  return { summary, groups, overall: worstSeverity(groups), droppedFigures: dropped };
}

export function summarizeImpact({ parsed, rule, at, textChars, passageChars }) {
  return {
    v: IMPACT_VERSION,
    at,
    ruleId: rule.id,
    summary: parsed.summary || [],
    overall: parsed.overall,
    groups: parsed.groups,
    droppedFigures: parsed.droppedFigures,
    method: `AI reading of the rule's text${passageChars < textChars ? ` (summary plus the sentences that give figures, ${passageChars.toLocaleString('en-US')} of ${textChars.toLocaleString('en-US')} characters)` : ''}. Severity comes from a fixed table by effect, not from the AI. Every figure is quoted from the rule${parsed.droppedFigures ? `; ${parsed.droppedFigures} figure${parsed.droppedFigures === 1 ? '' : 's'} the AI gave could not be found in the text and ${parsed.droppedFigures === 1 ? 'was' : 'were'} dropped` : ''}.`,
  };
}

// One line for lists and the agent: "Severe: H-1B workers who lose their jobs (loses status) · …"
export function impactLine(impact) {
  if (!impact?.groups?.length) return null;
  return `${SEVERITY_LABEL[impact.overall]}: ${impact.groups.map((g) => `${g.group} (${SEVERITY_LABEL[g.severity].toLowerCase()})`).join(' · ')} (AI reading of the rule text; severity from a fixed table)`;
}

const DAY = 86400000;
// Which rules to read next: every rule once (refused ones again after a week), rules with a
// date still ahead first (open comment periods, then upcoming effective dates), then the most
// commented, then the newest.
export function impactTargets(rules, impacts, todayIso, nowMs, limit = 2) {
  const due = rules.filter((r) => {
    const i = impacts[r.id];
    if (!i) return true;
    if (i.v !== IMPACT_VERSION) return true;
    if (i.refused && i.reason === 'moderation') return nowMs - Date.parse(i.at) > 7 * DAY;
    if (i.refused) return nowMs - Date.parse(i.at) > DAY / 24; // older records did not say why
    if (i.failed) return nowMs - Date.parse(i.at) > DAY / 24; // a bad reply or a network error: try again in an hour
    return false;
  });
  const ahead = (r) => {
    if (r.commentsCloseOn && r.commentsCloseOn >= todayIso) return 2;
    const d = r.complianceOn || r.effectiveOn;
    return d && d >= todayIso ? 1 : 0;
  };
  const comments = (r) => r.docket?.commentsCount || 0;
  return due.sort((a, b) => ahead(b) - ahead(a) || comments(b) - comments(a) || String(b.publishedOn).localeCompare(String(a.publishedOn))).slice(0, limit);
}
