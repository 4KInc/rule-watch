// Pure logic: turn Federal Register documents into rules, pick each rule's deadline,
// and decide its status from the linked Jira work item. No AI, no I/O.

// Agencies a firm can pick from on the "Pick agencies" watch list, grouped by practice.
export const AGENCIES = {
  // Employment and labor
  'labor-department': 'Labor',
  'wage-and-hour-division': 'Wage and Hour',
  'employee-benefits-security-administration': 'EBSA',
  'occupational-safety-and-health-administration': 'OSHA',
  'equal-employment-opportunity-commission': 'EEOC',
  'national-labor-relations-board': 'NLRB',
  // Securities, banking and finance
  'securities-and-exchange-commission': 'SEC',
  'commodity-futures-trading-commission': 'CFTC',
  'consumer-financial-protection-bureau': 'CFPB',
  'comptroller-of-the-currency': 'OCC',
  'federal-deposit-insurance-corporation': 'FDIC',
  'federal-reserve-system': 'Federal Reserve',
  'financial-crimes-enforcement-network': 'FinCEN',
  'treasury-department': 'Treasury',
  'internal-revenue-service': 'IRS',
  // Competition, privacy and communications
  'federal-trade-commission': 'FTC',
  'federal-communications-commission': 'FCC',
  // Trade and sanctions
  'commerce-department': 'Commerce',
  'industry-and-security-bureau': 'BIS',
  'foreign-assets-control-office': 'OFAC',
  // Health, environment, energy
  'health-and-human-services-department': 'HHS',
  'food-and-drug-administration': 'FDA',
  'environmental-protection-agency': 'EPA',
  'energy-department': 'Energy',
  'federal-energy-regulatory-commission': 'FERC',
};
export const DEFAULT_AGENCIES = ['consumer-financial-protection-bureau', 'comptroller-of-the-currency'];

// Short names for every agency Rule Watch shows. The Federal Register files most USCIS
// rules under DHS, so DHS is what the source says and what we show.
const AGENCY_LABELS = {
  ...AGENCIES,
  'homeland-security-department': 'DHS',
  'u-s-citizenship-and-immigration-services': 'USCIS',
  'u-s-customs-and-border-protection': 'CBP',
  'u-s-immigration-and-customs-enforcement': 'ICE',
  'employment-and-training-administration': 'Labor',
  'state-department': 'State',
  'justice-department': 'Justice',
  'executive-office-for-immigration-review': 'EOIR',
  'executive-office-of-the-president': 'President',
};

// What each watch list fetches. Immigration is selected by the part of the Code of Federal
// Regulations a rule changes, which is exact; an agency filter would miss USCIS (filed
// under DHS) and pull in unrelated DHS rules (Coast Guard, customs).
export const WATCH_LISTS = {
  immigration: {
    label: 'Immigration',
    description: 'DHS and USCIS (8 CFR), Labor H-1B and PERM rules (20 CFR 655, 656), State visa rules (22 CFR 41, 42, 62), and presidential proclamations and orders on entry and visas',
    cfr: [
      { title: 8 }, { title: 20, part: 655 }, { title: 20, part: 656 },
      { title: 22, part: 41 }, { title: 22, part: 42 }, { title: 22, part: 62 },
    ],
    presidential: true,
    topics: true,
  },
  agencies: {
    label: 'Pick agencies',
    description: 'rules from the agencies picked in settings (employment, securities, banking, competition, trade, health, environment)',
    topics: false,
  },
};
export const DEFAULT_WATCH_LIST = 'immigration';

// A presidential document counts as an immigration document only if its title or summary
// is about entry, visas or immigration. The Federal Register term search alone also
// returns holiday proclamations.
const IMMIGRATION_PRESIDENTIAL = /\bnonimmigrant|\bimmigra|\bvisas?\b|\bH-1B\b|\bentry of\b|\bforeign nationals\b|\baliens?\b|birth tourism|\brefugee|\basylum/i;
export function isImmigrationPresidential(doc) {
  return IMMIGRATION_PRESIDENTIAL.test(`${doc.title || ''} ${doc.abstract || ''}`);
}

// Topics an immigration firm sorts its clients by. A topic is shown when its words appear
// in the rule's own title or summary: plain text matching, no AI, and no claim that the
// rule applies to any client. A person decides that.
export const TOPICS = [
  ['H-1B', /\bH-1B\b/i],
  ['H-4', /\bH-4\b/i],
  ['L-1', /\bL-1\b/i],
  ['H-2A / H-2B', /\bH-2[AB]\b/i],
  ['F-1 / OPT', /\bF-1\b|optional practical training|\bOPT\b|\bstudents?\b|duration of status/i],
  ['J-1', /\bJ-1\b|exchange visitor/i],
  ['PERM / green card', /\bPERM\b|labor certification|(?<!non)immigrant visa|employment-based|adjustment of status|lawful permanent resid|green card/i],
  ['EAD', /employment authorization/i],
  ['Grace period / stay', /grace period|period of (?:authorized )?stay|period of admission|extension of stay|change of status/i],
  ['EB-5', /\bEB-5\b|fifth preference/i],
  ['Wages', /prevailing wage|wage level|wage protection/i],
  ['Fees', /\bfees?\b/i],
  ['Asylum / refugee', /\basylum|\brefugee/i],
  ['Naturalization', /naturaliz/i],
  ['Entry restrictions', /restrict\w*\s+(?:and\s+limit\w*\s+)?(?:on\s+)?(?:the\s+)?entry|entry of certain/i],
];
export function topicsFor(rule) {
  const text = `${rule.title || ''}\n${rule.abstract || ''}`;
  return TOPICS.filter(([, re]) => re.test(text)).map(([name]) => name);
}
const squash = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
// "h1b", "H-1B" and "h-1b" all match the H-1B topic; "OPT" matches "F-1 / OPT".
export function topicMatches(topic, query) {
  const q = squash(query);
  return Boolean(q) && (squash(topic) === q || topic.split('/').some((part) => squash(part) === q));
}

export const STATUS = {
  OVERDUE: 'OVERDUE',
  AT_RISK: 'AT RISK',
  NEEDS_OWNER: 'NEEDS OWNER',
  ON_TRACK: 'ON TRACK',
  DONE: 'DONE',
  PASSED: 'COMMENT PERIOD CLOSED',
  IN_EFFECT: 'IN EFFECT',
  NO_DATE: 'NO DATE',
  VACATED: 'VACATED BY COURT',
  BLOCKED: 'BLOCKED BY COURT',
};
// Most urgent first; the overview sorts by this.
export const STATUS_ORDER = [STATUS.OVERDUE, STATUS.AT_RISK, STATUS.BLOCKED, STATUS.VACATED, STATUS.NEEDS_OWNER, STATUS.ON_TRACK, STATUS.NO_DATE, STATUS.IN_EFFECT, STATUS.PASSED, STATUS.DONE];
export const AT_RISK_DAYS = 30;

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const isoOrNull = (d) => (typeof d === 'string' && ISO.test(d) ? d : null);

const DATE_RE = /\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),\s+(\d{4})/gi;

function toIso(monthName, day, year) {
  const month = MONTHS.indexOf(monthName.toLowerCase()) + 1;
  const iso = `${year}-${String(month).padStart(2, '0')}-${String(Number(day)).padStart(2, '0')}`;
  const t = Date.parse(`${iso}T00:00:00Z`);
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === iso ? iso : null;
}

// Every valid calendar date written out in a piece of text, as ISO dates, sorted, no repeats.
export function datesIn(text) {
  const out = new Set();
  for (const m of String(text || '').matchAll(DATE_RE)) { const iso = toIso(m[1], m[2], m[3]); if (iso) out.add(iso); }
  return [...out].sort();
}

// "the mandatory compliance date is December 13, 2027" -> "2027-12-13". Only an explicit
// compliance date counts; anything else returns null rather than a guess. When a rule
// phases compliance in (several compliance dates), the earliest one is used.
export function parseComplianceDate(datesText) {
  if (!datesText) return null;
  const found = String(datesText).split(/(?<=\.)\s+/)
    .filter((sentence) => /compliance date/i.test(sentence))
    .flatMap((sentence) => datesIn(sentence));
  return found.length ? found.sort()[0] : null;
}

// True when the published Dates text holds a date that the key date logic does not account
// for (phased compliance, a second effective date, a delay). The rule is then flagged for a
// person to check against the source; the app does not guess which date matters.
export function hasOtherDates(rule) {
  const known = new Set([rule.effectiveOn, rule.complianceOn, rule.commentsCloseOn].filter(Boolean));
  return datesIn(rule.datesText).some((d) => !known.has(d));
}

const stripTags = (html) => String(html || '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();

export function normalizeRule(doc) {
  const slugs = (doc.agencies || []).map((a) => a.slug).filter(Boolean);
  const labels = [...new Set(slugs.map((s) => AGENCY_LABELS[s]).filter(Boolean))];
  let type = 'Rule';
  if (doc.type === 'Proposed Rule') type = 'Proposed Rule';
  else if (doc.type === 'Presidential Document') type = doc.subtype || 'Presidential document';
  return {
    id: String(doc.document_number),
    type,
    presidential: doc.type === 'Presidential Document',
    title: String(doc.title || '').trim(),
    // Presidential documents have no summary; the Federal Register's search excerpt of the
    // document's own text stands in for it.
    abstract: String(doc.abstract || stripTags(doc.excerpts) || '').trim(),
    agencies: labels,
    agencySlugs: slugs,
    url: doc.html_url,
    publishedOn: isoOrNull(doc.publication_date),
    effectiveOn: isoOrNull(doc.effective_on),
    commentsCloseOn: isoOrNull(doc.comments_close_on),
    complianceOn: parseComplianceDate(doc.dates),
    datesText: String(doc.dates || '').trim(),
    action: String(doc.action || '').trim(),
    citation: String(doc.citation || '').trim(),
    pdfUrl: doc.pdf_url || null,
    rins: (doc.regulation_id_numbers || []).map(String),
    docket: doc.regulations_dot_gov_info?.document_id ? {
      docketId: doc.regulations_dot_gov_info.docket_id || null,
      documentId: doc.regulations_dot_gov_info.document_id,
      commentsCount: Number(doc.regulations_dot_gov_info.comments_count) || 0,
      url: doc.regulations_dot_gov_info.comments_url || null,
    } : null,
    topics: [],
  };
}

// The one date a compliance team works to. Proposed rules: the comment deadline.
// Final rules: the mandatory compliance date if the rule states one, else the effective date.
export function keyDate(rule) {
  if (rule.type === 'Proposed Rule') return rule.commentsCloseOn ? { date: rule.commentsCloseOn, kind: 'Comments close' } : null;
  if (rule.complianceOn) return { date: rule.complianceOn, kind: 'Compliance date' };
  if (rule.effectiveOn) return { date: rule.effectiveOn, kind: 'Effective' };
  return null;
}

export function daysBetween(fromIso, toIso) {
  return Math.round((Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) / 86400000);
}

// work: null, or { key, statusCategory: 'new'|'indeterminate'|'done', assignee: string|null }
export function assess(rule, work, todayIso) {
  return withDateCheck(rule, assessDates(rule, work, todayIso));
}

const CHECK_SOURCE = 'The published text gives other dates too; check the source.';

function withDateCheck(rule, result) {
  if (!hasOtherDates(rule) || result.status === STATUS.DONE) return { ...result, checkSource: false };
  return { ...result, checkSource: true, reason: `${result.reason} ${CHECK_SOURCE}` };
}

function assessDates(rule, work, todayIso) {
  const due = keyDate(rule);
  const daysLeft = due ? daysBetween(todayIso, due.date) : null;
  const owner = work?.assignee || null;
  const done = work?.statusCategory === 'done';
  const base = { due, daysLeft, owner, workKey: work?.key || null };

  if (done) return { ...base, status: STATUS.DONE, reason: `${work.key} is done.` };
  if (!due) {
    const reason = rule.presidential
      ? 'The Federal Register lists no date for this presidential document; the text says when it applies.'
      : 'The rule states no effective, compliance or comment date.';
    return { ...base, status: STATUS.NO_DATE, reason };
  }
  if (daysLeft < 0) {
    if (rule.type === 'Proposed Rule') return { ...base, status: STATUS.PASSED, reason: `Comments closed on ${due.date}.` };
    // Overdue means someone took the work on and the date passed first. A rule already in
    // force that nobody opened work for is shown as in effect, below the live deadlines.
    if (!work) return { ...base, status: STATUS.IN_EFFECT, reason: `In force since ${due.date}; no work item was opened.` };
    return { ...base, status: STATUS.OVERDUE, reason: `${due.kind} ${due.date} has passed and ${work.key} is not done.` };
  }
  if (!work) return { ...base, status: STATUS.NEEDS_OWNER, reason: `No work item yet; ${due.kind.toLowerCase()} in ${daysLeft} days.` };
  if (!owner) return { ...base, status: STATUS.NEEDS_OWNER, reason: `${work.key} has no assignee; ${due.kind.toLowerCase()} in ${daysLeft} days.` };
  if (daysLeft <= AT_RISK_DAYS) return { ...base, status: STATUS.AT_RISK, reason: `${due.kind} in ${daysLeft} days and ${work.key} is not done.` };
  return { ...base, status: STATUS.ON_TRACK, reason: `${work.key} is with ${owner}; ${due.kind.toLowerCase()} in ${daysLeft} days.` };
}

// Proposal and final rule share a Regulation Identifier Number (RIN). For each rule, the
// other stage in the list: a proposal's final rule, or a final rule's proposal.
export function stageLinks(rules) {
  const byRin = {};
  for (const r of rules) for (const rin of r.rins || []) (byRin[rin] ||= []).push(r);
  const out = {};
  for (const r of rules) {
    const peers = (r.rins || []).flatMap((rin) => byRin[rin]).filter((p) => p.id !== r.id);
    if (r.type === 'Proposed Rule') {
      const final = peers.filter((p) => p.type === 'Rule' && String(p.publishedOn) >= String(r.publishedOn))
        .sort((a, b) => String(a.publishedOn).localeCompare(String(b.publishedOn)))[0];
      if (final) out[r.id] = { finalizedAs: { id: final.id, title: final.title, publishedOn: final.publishedOn, url: final.url } };
    } else if (r.type === 'Rule') {
      const prop = peers.filter((p) => p.type === 'Proposed Rule' && String(p.publishedOn) <= String(r.publishedOn))
        .sort((a, b) => String(b.publishedOn).localeCompare(String(a.publishedOn)))[0];
      if (prop) out[r.id] = { fromProposal: { id: prop.id, title: prop.title, publishedOn: prop.publishedOn, url: prop.url, commentsCount: prop.docket?.commentsCount ?? null, commentUrl: prop.docket?.url || null } };
    }
  }
  return out;
}

export function sortRows(rows) {
  const rank = (s) => STATUS_ORDER.indexOf(s);
  return [...rows].sort((a, b) => rank(a.status) - rank(b.status)
    || (a.daysLeft ?? 1e9) - (b.daysLeft ?? 1e9)
    || String(b.rule.publishedOn).localeCompare(String(a.rule.publishedOn)));
}

export function summarize(rows) {
  const counts = Object.fromEntries(Object.values(STATUS).map((s) => [s, 0]));
  for (const r of rows) counts[r.status] += 1;
  return { total: rows.length, counts };
}

export const labelSlug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// The rule as a Teamwork Graph document, so Rovo Search and Chat can find and cite it.
// Shown next to each rule in Rovo Search and on the connector.
export const ICON_URL = 'https://raw.githubusercontent.com/4KInc/rule-watch/main/assets/rule-watch-icon-v2.png';

export function toGraphDocument(rule, linkedKeys = [], now = new Date()) {
  const due = keyDate(rule);
  const text = [
    rule.title, '',
    `Federal Register document number: ${rule.id}`,
    `Agencies: ${rule.agencies.join(', ') || 'see source'}`,
    `Type: ${rule.type}`,
    ...(rule.topics?.length ? [`Topics (from the title and summary): ${rule.topics.join(', ')}`] : []),
    `Published: ${rule.publishedOn || 'not stated'}`,
    `Effective: ${rule.effectiveOn || 'not stated'}`,
    `Mandatory compliance date: ${rule.complianceOn || 'not stated'}`,
    `Comments close: ${rule.commentsCloseOn || 'not stated'}`,
    due ? `Key date for compliance teams: ${due.kind} ${due.date}` : 'Key date: none stated',
    '', `Dates (as published): ${rule.datesText || 'not stated'}`,
    '', rule.abstract,
    '', `Source: ${rule.url}`,
  ].join('\n');
  const iso = now.toISOString();
  const doc = {
    schemaVersion: '1.0',
    id: `fr-${rule.id}`,
    updateSequenceNumber: now.getTime(),
    displayName: `${rule.agencies[0] ? `${rule.agencies[0]}: ` : ''}${rule.title}`.slice(0, 255),
    description: due ? `${rule.type} · ${due.kind} ${due.date}` : rule.type,
    url: rule.url,
    createdAt: new Date(`${rule.publishedOn || iso.slice(0, 10)}T00:00:00Z`).toISOString(),
    lastUpdatedAt: iso,
    permissions: [{ accessControls: [{ principals: [{ type: 'ATLASSIAN_WORKSPACE' }] }] }],
    'atlassian:document': {
      type: { category: 'ARTICLE', mimeType: 'text/html', iconUrl: ICON_URL },
      content: { mimeType: 'text/plain', text },
      labels: ['federal-register', 'rule-watch', ...[...rule.agencies, ...(rule.topics || [])].map(labelSlug)],
    },
  };
  if (linkedKeys.length) doc.associations = { lastUpdatedAt: iso, set: [{ associationType: 'issueIdOrKeys', values: linkedKeys }] };
  return doc;
}

// On a new installation the first sync reads three rules before anything else, so a first-time
// user sees complete cards within minutes instead of waiting for the normal order. Each step is
// only planned where it applies (comments for proposals with a docket, courts for final rules),
// and rules this site did not sync are skipped.
export const KEY_RULES = ['2026-23370', '2026-18631', '2026-14439'];
export function firstReadPlan(rules, keys = KEY_RULES) {
  const byId = new Map(rules.map((r) => [r.id, r]));
  const present = keys.map((k) => byId.get(k)).filter(Boolean);
  return {
    impact: present.map((r) => r.id),
    pulse: present.filter((r) => r.type === 'Proposed Rule' && r.docket).map((r) => r.id),
    court: present.filter((r) => r.type !== 'Proposed Rule').map((r) => r.id),
  };
}
