// Lawsuit risk: a level from facts Rule Watch already holds, worked out by plain code.
// It is a signal to look closer, not a probability: there is no record of past suits to
// calibrate a percentage against, so none is shown. It does not check whether a suit has been
// filed, and it is not legal advice. Every point comes with the reason it was given.

export const LEVELS = { HIGH: 'High', ELEVATED: 'Elevated', LOW: 'Low' };
export const MAX_POINTS = 16;

// Groups that are organizations rather than individuals: they have standing and the means to sue.
const ORG_GROUP = /employer|compan|business|school|universit|college|\bsponsors?\b|petitioner|institution|hospital|carrier|\bfirms?\b|enterprise|regional center|organization/i;

// The group's head noun decides: "Employers of F-1 students" is an organization, "Regional
// center investors" and "Designated School Officials" are people.
const PEOPLE = /^(investors?|officials?|administrators?|applicants?|workers?|students?|recipients?|beneficiar(y|ies)|individuals?|persons?|people|promoters?|members?|spouses?|dependents?|children)$/i;
const CONNECTOR = /\s+(?:of|with|for|who|whose|that|filing|seeking|using|affected|under|in|on|involved)\s+/i;
export function isOrgGroup(group) {
  const head = String(group).split(CONNECTOR)[0].replace(/\([^)]*\)/g, '').trim();
  const last = head.split(/[\s/]+/).filter(Boolean).pop() || '';
  return ORG_GROUP.test(head) && !PEOPLE.test(last);
}
const some = (xs, n = 3) => (xs.length > n ? `${xs.slice(0, n).join(', ')} and ${xs.length - n} more` : null);

const isInterimFinal = (rule) => /interim final rule/i.test(rule?.action || '');

const EFFECT = {
  SEVERE: 'people it covers could lose status, a work permit or the right to stay',
  HIGH: 'people or businesses it covers face a new fee or cost',
  MODERATE: 'people it covers face a longer process, more paperwork or a lost exemption',
};
const SUMMARY = {
  HIGH: 'Several strong signs point to a court challenge.',
  ELEVATED: 'Some signs point to a court challenge.',
  LOW: 'Few signs of a court challenge so far.',
};
const list = (xs) => some(xs) || (xs.length <= 2 ? xs.join(' and ') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

// Each sign carries a weight that sets the level; people see the reasons in words, strongest
// first, and the weights only through the level. The weights are in the README.
export function lawsuitRisk({ rule, impact = null, pulse = null, congress = null }) {
  const resolutions = congress?.resolutions || [];
  if (!impact?.groups?.length && !pulse?.sampled && !isInterimFinal(rule) && !resolutions.length) return null;
  const factors = [];
  const add = (points, text) => { if (points > 0) factors.push({ points, text }); };

  if (impact?.groups?.length) {
    const sev = { SEVERE: 3, HIGH: 2, MODERATE: 1 }[impact.overall] || 0;
    if (sev) add(sev, `What is at stake: ${EFFECT[impact.overall]}.`);
    const hard = impact.groups.filter((g) => g.severity === 'SEVERE' || g.severity === 'HIGH');
    if (hard.length >= 3) add(1, `It hits several groups hard: ${list(hard.map((g) => g.group))}.`);
    const orgGroups = impact.groups.filter((g) => isOrgGroup(g.group) && ['SEVERE', 'HIGH', 'MODERATE'].includes(g.severity));
    if (orgGroups.length) add(1, `It puts the burden on organizations, which have the standing and resources to sue: ${list(orgGroups.map((g) => g.group))}.`);
  }

  const orgs = pulse?.organizations?.list || [];
  const opposing = orgs.filter((o) => o.label === 'CHANGE_OR_WITHDRAW');
  const knownOpposing = opposing.filter((o) => o.known);
  const known = orgs.filter((o) => o.known);
  if (known.length) add(known.length >= 5 ? 2 : 1, `It is closely watched: ${known.length >= 5 ? `${known.length} well-known organizations` : list(known.map((o) => o.name))} filed comments.`);
  const record = 'Objections raised in comments are what a later court challenge usually builds on.';
  if (knownOpposing.length) add(knownOpposing.length >= 3 ? 3 : 2, `Well-known organizations oppose it or ask for changes: ${list(knownOpposing.map((o) => o.name))}. ${record}`);
  else if (opposing.length >= 3) add(1, `${opposing.length} organizations oppose it or ask for changes in their comments. ${record}`);

  if (pulse?.sampled >= 20) {
    const o = pulse.percent.oppose;
    add(o >= 60 ? 2 : o >= 40 ? 1 : 0, `${o >= 60 ? 'Most' : 'A large share of'} public comments oppose it or ask for changes (${o}% of ${pulse.sampled} read, an AI estimate).`);
  }
  const total = pulse?.totalComments ?? rule?.docket?.commentsCount ?? 0;
  const n = Number(total).toLocaleString('en-US');
  add(total >= 10000 ? 2 : total >= 1000 ? 1 : 0, total >= 10000 ? `An unusually large public response: ${n} comments.` : `More public attention than most rules: ${n} comments.`);

  if (resolutions.length) add(2, `Congress is moving to overturn it (${list(resolutions.map((r) => r.label))}). Opponents in Congress and in court often press the same objections.`);
  const members = pulse?.organizations?.congress || [];
  if (members.length) add(1, `Members of Congress filed comments: ${list(members.map((m) => m.name))}.`);

  if (isInterimFinal(rule)) add(2, 'It took effect as an interim final rule, before public comment. Skipping comment is a common ground for a challenge.');

  factors.sort((a, b) => b.points - a.points);
  const points = factors.reduce((s, f) => s + f.points, 0);
  const level = points >= 8 ? 'HIGH' : points >= 4 ? 'ELEVATED' : 'LOW';
  const missing = [!impact?.groups?.length && 'who it affects', !pulse?.sampled && rule?.type === 'Proposed Rule' && 'the public comments'].filter(Boolean);
  return {
    level,
    label: LEVELS[level],
    summary: SUMMARY[level],
    points,
    max: MAX_POINTS,
    factors,
    missing,
    scope: rule?.type === 'Proposed Rule' ? 'if finalized as proposed' : null,
    method: `How this is rated: Rule Watch looks for the same signs on every rule, from what it already holds: how much is at stake, whether it burdens organizations, who commented and who objected, whether Congress is moving against it, and whether comment was skipped. Stronger signs weigh more, and High needs several strong signs together. It is a prompt to look closer, not a prediction; it does not check whether a suit has been filed, and it is not legal advice.${missing.length ? ` Not counted yet: ${list(missing)}.` : ''}`,
  };
}

export const lawsuitHeading = (risk) => `${risk.label}${risk.scope ? `, ${risk.scope}` : ''}`;

export function lawsuitLine(risk) {
  if (!risk) return null;
  return `${lawsuitHeading(risk)}. ${risk.summary} ${risk.factors.map((f) => f.text).join(' ') || 'No signs found.'}`;
}
