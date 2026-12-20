// Lawsuit risk: a points score from facts Rule Watch already holds, worked out by plain code.
// It is a signal to look closer, not a probability: there is no record of past suits to
// calibrate a percentage against, so none is shown. It does not check whether a suit has been
// filed, and it is not legal advice. Every point comes with the reason it was given.

export const LEVELS = { HIGH: 'High', ELEVATED: 'Elevated', LOW: 'Low' };
export const MAX_POINTS = 16;

// Groups that are organizations rather than individuals: they have standing and the means to sue.
const ORG_GROUP = /employer|compan|business|school|universit|college|sponsor|petitioner|institution|hospital|carrier|firm|enterprise|regional center|organization/i;

const isInterimFinal = (rule) => /interim final rule/i.test(rule?.action || '');

export function lawsuitRisk({ rule, impact = null, pulse = null }) {
  if (!impact?.groups?.length && !pulse?.sampled && !isInterimFinal(rule)) return null;
  const factors = [];
  const add = (points, text) => { if (points > 0) factors.push({ points, text }); };

  if (impact?.groups?.length) {
    const sev = { SEVERE: 3, HIGH: 2, MODERATE: 1 }[impact.overall] || 0;
    add(sev, `Who it affects is rated ${impact.overall.toLowerCase()} (fixed table by effect)`);
    const hard = impact.groups.filter((g) => g.severity === 'SEVERE' || g.severity === 'HIGH');
    if (hard.length >= 3) add(1, `${hard.length} groups rated severe or high: ${hard.map((g) => g.group).join(', ')}`);
    const orgGroups = impact.groups.filter((g) => ORG_GROUP.test(g.group) && ['SEVERE', 'HIGH', 'MODERATE'].includes(g.severity));
    if (orgGroups.length) add(1, `Burdens organizations, not only individuals: ${orgGroups.map((g) => g.group).join(', ')}`);
  }

  const orgs = pulse?.organizations?.list || [];
  const opposing = orgs.filter((o) => o.label === 'CHANGE_OR_WITHDRAW');
  const knownOpposing = opposing.filter((o) => o.known);
  const known = orgs.filter((o) => o.known);
  if (known.length >= 5) add(2, `${known.length} well-known organizations commented, whatever their position`);
  else if (known.length) add(1, `${known.length} well-known organization${known.length > 1 ? 's' : ''} commented, whatever ${known.length > 1 ? 'their' : 'its'} position`);
  if (knownOpposing.length >= 3) add(3, `${knownOpposing.length} well-known organizations oppose or ask for changes: ${knownOpposing.slice(0, 5).map((o) => o.name).join(', ')}`);
  else if (knownOpposing.length) add(2, `Well-known organization${knownOpposing.length > 1 ? 's' : ''} oppose${knownOpposing.length > 1 ? '' : 's'} or ask${knownOpposing.length > 1 ? '' : 's'} for changes: ${knownOpposing.map((o) => o.name).join(', ')}`);
  else if (opposing.length >= 3) add(1, `${opposing.length} organizations oppose or ask for changes`);

  if (pulse?.sampled >= 20) {
    const o = pulse.percent.oppose;
    add(o >= 60 ? 2 : o >= 40 ? 1 : 0, `${o}% of sampled comments oppose or ask for changes (AI estimate, ${pulse.sampled} comments)`);
  }
  const total = pulse?.totalComments ?? rule?.docket?.commentsCount ?? 0;
  add(total >= 10000 ? 2 : total >= 1000 ? 1 : 0, `${Number(total).toLocaleString('en-US')} public comments`);

  if (isInterimFinal(rule)) add(2, 'Issued as an interim final rule, before public comment');

  const points = factors.reduce((s, f) => s + f.points, 0);
  const level = points >= 8 ? 'HIGH' : points >= 4 ? 'ELEVATED' : 'LOW';
  const missing = [!impact?.groups?.length && 'who it affects', !pulse?.sampled && rule?.type === 'Proposed Rule' && 'comment pulse'].filter(Boolean);
  return {
    level,
    label: LEVELS[level],
    points,
    max: MAX_POINTS,
    factors,
    missing,
    scope: rule?.type === 'Proposed Rule' ? 'if finalized as proposed' : null,
    method: `Points from fixed rules (High at 8 or more of ${MAX_POINTS}, Elevated at 4 to 7): severity of who it affects, organizations burdened, well-known organizations commenting and opposing, share of comments opposing, comment volume, interim final rule. A signal to look closer, not a probability or a prediction; it does not check whether a suit has been filed, and it is not legal advice.${missing.length ? ` Not yet counted: ${missing.join(', ')}.` : ''}`,
  };
}

export function lawsuitLine(risk) {
  if (!risk) return null;
  return `${risk.label} (${risk.points} of ${risk.max} points${risk.scope ? `, ${risk.scope}` : ''}): ${risk.factors.map((f) => `${f.text} +${f.points}`).join('; ') || 'no risk factors found'}`;
}
