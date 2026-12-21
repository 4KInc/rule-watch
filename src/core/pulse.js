// Comment pulse: what the public said about a proposed rule on Regulations.gov.
// Pure logic: which comments to sample, the prompt for the AI estimate, parsing its answer,
// and adding up the result. No I/O.
//
// What is fact and what is estimate:
// - The comment count, the comment text and who filed it come from Regulations.gov.
// - Whether a comment asks the agency to adopt the proposal, to change or withdraw it, or
//   neither, is an AI estimate made on a sample, and is always shown as one.

export const SAMPLE_SIZE = 40;

// Hourly limits: Forge LLM's spending cap for free apps, and Regulations.gov's request limit
// (about 1,000 an hour per API key, shared by every install that uses the key). Hitting one is
// not a refusal: the work waits instead of being stored as unclassified.
export const isQuota = (e) => /quota|rate limit/i.test(String(e?.message || e));
export const PAGE_SIZE = 250;
export const MAX_PAGE = 20; // Regulations.gov serves at most 20 pages of a list
export const BATCH = 10;

export const STANCE = { ADOPT: 'ADOPT', CHANGE: 'CHANGE_OR_WITHDRAW', NEITHER: 'NEITHER' };
export const STANCE_LABEL = {
  ADOPT: 'Support',
  CHANGE_OR_WITHDRAW: 'Oppose or ask for changes',
  NEITHER: 'Neutral or unclear',
  BLOCKED: 'Not classified',
};

// Which list pages to read. Regulations.gov serves at most 20 pages (5,000 comments) of a list
// in each order, so a small docket is spread over evenly, and a large one is read from both
// ends: half the pages oldest first, half newest first.
export const ASC = 'postedDate';
export const DESC = '-postedDate';
export function pagePlan(total, maxPages = 3) {
  const all = Math.ceil(total / PAGE_SIZE);
  const pages = Math.min(all, MAX_PAGE);
  if (pages <= 0) return [];
  const even = (n, k) => (n <= k ? Array.from({ length: n }, (_, i) => i + 1) : [...new Set(Array.from({ length: k }, (_, i) => 1 + Math.round((i * (n - 1)) / (k - 1))))]);
  if (all <= MAX_PAGE) return even(pages, maxPages).map((page) => ({ page, sort: ASC }));
  return [...even(pages, 2).map((page) => ({ page, sort: ASC })), ...even(pages, 2).map((page) => ({ page, sort: DESC }))];
}

// How far the sample can reach, in words, for the method line.
export function coverageText(total) {
  if (total <= PAGE_SIZE * MAX_PAGE * 2) return 'spread across the docket';
  const n = (PAGE_SIZE * MAX_PAGE).toLocaleString('en-US');
  return `half from the oldest ${n} and half from the newest ${n} (Regulations.gov lists at most ${n} in each order, so the middle of the docket is not sampled)`;
}

// Evenly spaced picks from a list, keeping order.
export function spread(items, n) {
  if (items.length <= n) return [...items];
  return Array.from({ length: n }, (_, i) => items[Math.floor((i * items.length) / n)]);
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", apos: "'", nbsp: ' ', mdash: '—', ndash: '–', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', hellip: '…', sect: '§', para: '¶', copy: '©', reg: '®', trade: '™', bull: '•', middot: '·', deg: '°', eacute: 'é', egrave: 'è', aacute: 'á', oacute: 'ó', iacute: 'í', uacute: 'ú', ntilde: 'ñ', ccedil: 'ç', euro: '€', pound: '£', cent: '¢' };
const decode = (t) => t.replace(/&(#?\w+);/g, (m, e) => ENTITIES[e] ?? (/^#\d+$/.test(e) ? String.fromCodePoint(Number(e.slice(1))) : /^#x[0-9a-f]+$/i.test(e) ? String.fromCodePoint(parseInt(e.slice(2), 16)) : m));
// Regulations.gov comment text is HTML; show it as plain text.
export function plainText(s) {
  return String(s || '')
    .replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, ' ')
    // Twice, because some comments arrive encoded twice ("&amp;sect;").
    .replace(/[\s\S]*/, (t) => decode(decode(t)));
}
// How much of each comment the model reads. Longer comments are labelled from their opening.
export const COMMENT_CHARS = 1500;
export const isTruncated = (text) => plainText(text).replace(/\s+/g, ' ').trim().length > COMMENT_CHARS;

const clip = (s, n) => {
  const t = plainText(s).replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
};

export const SYSTEM_PROMPT = 'You help a law firm sort public comments filed on a federal rulemaking docket. '
  + 'Label each comment by what it asks the agency to do with this proposal. '
  + 'ADOPT: it supports the proposal or part of it without asking to weaken anything, or asks the agency to go further in the same direction (for example a stricter limit or a higher fee). '
  + 'CHANGE_OR_WITHDRAW: it opposes the proposal, or asks to withdraw, delay, narrow, exempt, soften or revise any part of it. A comment that supports one part but asks to change another is CHANGE_OR_WITHDRAW. '
  + 'NEITHER: it does not say what should happen to this proposal. General views on immigration, workers or other topics that do not address the proposal or its subject are NEITHER, as are questions, off-topic text and "see attached". '
  + 'Do not infer a position from the commenter\'s general views; when unsure, use NEITHER. Judge only from the comment text. You do not give your own views. '
  + 'Reply with JSON only.';

export function stancePrompt(rule, comments) {
  const lines = comments.map((c, i) => `[${i + 1}] ${clip(c.text, COMMENT_CHARS) || '(no text; see attachment)'}`);
  return [
    `Proposal: ${rule.title}`,
    `What it does (agency summary): ${clip(rule.abstract, 1200)}`,
    '',
    'Comments:',
    ...lines,
    '',
    'Reply as JSON: {"labels":[{"n":1,"label":"ADOPT|CHANGE_OR_WITHDRAW|NEITHER","why":"under 12 words"}]}',
  ].join('\n');
}

// fromReasons: build it from the one-line reasons instead of the comment text (used when moderation refuses the text).
export function themesPrompt(rule, classified, { fromReasons = false } = {}) {
  const pick = (label) => classified.filter((c) => c.label === label).map((c, i) => `[${i + 1}] ${fromReasons ? (c.why || '') : clip(c.text, 600)}`);
  return [
    `Proposal: ${rule.title}`,
    '',
    'Comments asking to change or withdraw it:', ...pick(STANCE.CHANGE),
    '',
    'Comments asking to adopt it:', ...pick(STANCE.ADOPT),
    '',
    'List up to 3 main reasons given on each side, each under 15 words, using only what these comments say.',
    'Reply as JSON: {"change":["..."],"adopt":["..."]}',
  ].join('\n');
}

// The model's reply as text, whether it comes back as a string or as content parts.
export function replyText(response) {
  const content = response?.choices?.[0]?.message?.content;
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) return content.map((p) => (typeof p === 'string' ? p : p?.text || '')).join('');
  return '';
}

export function parseJson(text) {
  const s = String(text || '');
  const a = s.indexOf('{'); const b = s.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(s.slice(a, b + 1)); } catch { return null; }
}

// Labels for a batch, by position. Anything missing or malformed stays unclassified.
export function parseLabels(text, count) {
  const out = Array(count).fill(null);
  const labels = parseJson(text)?.labels;
  if (!Array.isArray(labels)) return out;
  for (const l of labels) {
    const i = Number(l?.n) - 1;
    if (i >= 0 && i < count && Object.values(STANCE).includes(l.label)) out[i] = { label: l.label, why: clip(l.why, 120) };
  }
  return out;
}

export function parseThemes(text) {
  const j = parseJson(text) || {};
  const list = (x) => (Array.isArray(x) ? x.map((t) => clip(t, 140)).filter(Boolean).slice(0, 3) : []);
  return { change: list(j.change), adopt: list(j.adopt) };
}

// Comments worth reading first: organizations, then letters that stand for many identical
// copies, then the longest. Individuals are shown without their names.
export function topComments(classified, n = 4) {
  const score = (c) => (c.organization ? 1e9 : 0) + (c.duplicates || 0) * 1e4 + String(c.text || '').length;
  // Both sides: the strongest letters asking for change and asking to adopt, then anything else.
  const ranked = [...classified].sort((a, b) => score(b) - score(a));
  const side = (label) => ranked.filter((c) => c.label === label).slice(0, Math.ceil(n / 2));
  const picked = [...side('CHANGE_OR_WITHDRAW'), ...side('ADOPT')];
  for (const c of ranked) if (picked.length < n && !picked.includes(c)) picked.push(c);
  return picked.slice(0, n).map((c) => ({
    id: c.id,
    who: c.organization || 'Individual commenter',
    label: c.label || 'BLOCKED',
    why: c.why || null,
    excerpt: clip(c.text, 240),
    duplicates: c.duplicates || 0,
    url: `https://www.regulations.gov/comment/${c.id}`,
  }));
}

const truncNote = (classified) => {
  const n = classified.filter((c) => isTruncated(c.text)).length;
  return n ? ` ${n} of the ${classified.length} were longer than ${COMMENT_CHARS.toLocaleString('en-US')} characters; their labels come from the first ${COMMENT_CHARS.toLocaleString('en-US')}.` : '';
};

export function summarizePulse({ total, classified, themes, docket, at, organizations = null }) {
  const counts = { ADOPT: 0, CHANGE_OR_WITHDRAW: 0, NEITHER: 0, BLOCKED: 0 };
  for (const c of classified) counts[c.label || 'BLOCKED'] += 1;
  const judged = counts.ADOPT + counts.CHANGE_OR_WITHDRAW + counts.NEITHER;
  const pct = (k) => (judged ? Math.round((100 * counts[k]) / judged) : 0);
  return {
    at,
    docketId: docket.docketId,
    documentId: docket.documentId,
    url: docket.url,
    totalComments: total,
    sampled: classified.length,
    counts,
    percent: { support: pct('ADOPT'), oppose: pct('CHANGE_OR_WITHDRAW'), neutral: pct('NEITHER') },
    campaigns: classified.filter((c) => c.duplicates > 0).length,
    themes: themes || { change: [], adopt: [] },
    themesMissing: !themes,
    organizations,
    top: topComments(classified),
    // The whole sample, so anyone can check a label against the comment. No names.
    sample: classified.map((c) => ({ id: c.id, label: c.label || 'BLOCKED', why: c.why || null, organization: c.organization || null, excerpt: clip(c.text, 240), ...(isTruncated(c.text) ? { truncated: true } : {}) })),
    truncated: classified.filter((c) => isTruncated(c.text)).length,
    method: `AI estimate from ${classified.length} of ${Number(total).toLocaleString('en-US')} comments, ${coverageText(total)}. Counts are not weighted by identical copies.${truncNote(classified)}`,
  };
}

// One line for tables and the agent.
export function moodLine(p) {
  if (!p || !p.sampled) return null;
  return `${p.percent.oppose}% oppose or ask for changes · ${p.percent.support}% support · ${p.percent.neutral}% neutral (AI estimate, ${p.sampled} of ${p.totalComments.toLocaleString('en-US')} comments)`;
}

// Proposals worth a pulse, most useful first: open for comment, then the most commented.
export function pulseTargets(rules, pulses, todayIso, nowMs, limit = 3) {
  const DAY = 86400000;
  const due = rules.filter((r) => r.type === 'Proposed Rule' && r.docket?.documentId && r.docket.commentsCount > 0).filter((r) => {
    const p = pulses[r.id];
    if (!p) return true;
    const open = r.commentsCloseOn && r.commentsCloseOn >= todayIso;
    if (open) return nowMs - Date.parse(p.at) > DAY;
    return r.commentsCloseOn && p.at.slice(0, 10) <= r.commentsCloseOn; // last pulse ran before comments closed
  });
  const open = (r) => (r.commentsCloseOn && r.commentsCloseOn >= todayIso ? 1 : 0);
  return due.sort((a, b) => open(b) - open(a) || b.docket.commentsCount - a.docket.commentsCount).slice(0, limit);
}
