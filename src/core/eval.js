// Agreement between Rule Watch's AI labels and a person's labels, and a confusion matrix.
// Pure. Rows without a human label are counted as not reviewed, never guessed.
export const LABELS = ['ADOPT', 'CHANGE_OR_WITHDRAW', 'NEITHER'];

export function agreement(rows) {
  const reviewed = rows.filter((r) => r.human);
  const matrix = Object.fromEntries(LABELS.map((h) => [h, Object.fromEntries(LABELS.map((a) => [a, 0]))]));
  let agree = 0;
  for (const r of reviewed) {
    if (matrix[r.human]?.[r.ai] !== undefined) matrix[r.human][r.ai] += 1;
    if (r.human === r.ai) agree += 1;
  }
  const aiCounts = Object.fromEntries(LABELS.map((a) => [a, rows.filter((r) => r.ai === a).length]));
  return { total: rows.length, reviewed: reviewed.length, pending: rows.length - reviewed.length, agree, rate: reviewed.length ? agree / reviewed.length : null, matrix, aiCounts };
}

export function figureStats(rules) {
  const kept = rules.reduce((n, r) => n + r.kept, 0);
  const dropped = rules.reduce((n, r) => n + r.dropped, 0);
  return { rules: rules.length, groups: rules.reduce((n, r) => n + r.groups, 0), kept, dropped, offered: kept + dropped };
}

export function evalReport({ rows, figures }) {
  const a = agreement(rows);
  const f = figureStats(figures);
  const pct = (x) => `${Math.round(x * 100)}%`;
  const lines = ['# Rule Watch eval', '', '## Comment stance labels', ''];
  lines.push(`${a.total} AI labels from real public comments; ${a.reviewed} reviewed by a person, ${a.pending} not reviewed yet.`);
  lines.push(`AI labels: ${LABELS.map((l) => `${l} ${a.aiCounts[l]}`).join(', ')}.`);
  if (a.reviewed) {
    lines.push('', `Agreement: ${a.agree} of ${a.reviewed} (${pct(a.rate)}).`, '', `| person \\ AI | ${LABELS.join(' | ')} |`, `|---|${LABELS.map(() => '---').join('|')}|`);
    for (const h of LABELS) lines.push(`| ${h} | ${LABELS.map((x) => a.matrix[h][x]).join(' | ')} |`);
  } else lines.push('', 'Agreement: not measured yet (no rows reviewed).');
  lines.push('', '## Who it affects: figures checked against the rule text', '');
  lines.push(`${f.rules} rules, ${f.groups} affected groups. The AI offered ${f.offered} figures; ${f.kept} ${f.kept === 1 ? "was" : "were"} found word for word in the rule and kept, ${f.dropped} could not be found and ${f.dropped === 1 ? "was" : "were"} dropped before anyone saw them.`);
  return { text: lines.join('\n') + '\n', agreement: a, figures: f };
}
