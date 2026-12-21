// Which watched documents have a status that the Federal Register's own date fields would get
// wrong or miss: a court stage, a disapproval resolution in Congress, a later document that
// corrects, extends, confirms or ratifies it, or dates the text gives that the fields do not.
// Pure: works on the rows list-rules returns.

const COURT = /^(Vacated|Blocked by court order|On appeal|Lawsuit filed|Motion to block it pending)/;
const LATER = [
  [/^C\d+-/, 'a correction notice for an earlier document'],
  [/; Correction$/i, 'a correction to an earlier rule'],
  [/Extension of Comment Period/i, 'extends the comment period of an earlier rule'],
  [/Confirmation of Effective Date/i, 'confirms (and partly withdraws) an earlier rule\'s effective date'],
  [/^Ratification of Department Action$/i, 'ratifies an earlier rule'],
];

export function dateGaps(rules) {
  const out = [];
  const possible = [];
  for (const r of rules) {
    const reasons = [];
    const court = r.courtStatus || '';
    if (COURT.test(court)) reasons.push(`court: ${court.split(';')[0]}`);
    else if (/^Possible court action/.test(court)) possible.push({ id: r.id, title: r.title, reason: court.split(';')[0] });
    if (/moving to overturn/.test(r.congress || '')) reasons.push(`Congress: ${(r.congress.match(/(S|H)\.J\.Res\. \d+/) || ['a disapproval resolution'])[0]} introduced to overturn it`);
    for (const [re, why] of LATER) if (re.test(r.id) || re.test(r.title)) { reasons.push(`later document: ${why}`); break; }
    if (/check the source/.test(r.reason || '')) reasons.push('dates: the text gives other dates than the Federal Register date fields');
    if (reasons.length) out.push({ id: r.id, title: r.title, status: r.status, reasons });
  }
  const count = (prefix) => out.filter((g) => g.reasons.some((x) => x.startsWith(prefix))).length;
  return { total: rules.length, gaps: out, possible, byKind: { court: count('court'), congress: count('Congress'), later: count('later'), dates: count('dates') } };
}

export function dateGapsReport(g) {
  const lines = ['# What the Federal Register dates alone miss', ''];
  lines.push(`Of ${g.total} watched documents, **${g.gaps.length}** have a status or date that the Federal Register's date fields alone would get wrong or miss: ${g.byKind.court} with a court stage, ${g.byKind.congress} with a disapproval resolution in Congress, ${g.byKind.later} that correct, extend, confirm or ratify an earlier document, and ${g.byKind.dates} whose text gives other dates than the date fields (some have more than one).`, '');
  lines.push('| Document | Title | Rule Watch status | Why the dates alone miss it |', '|---|---|---|---|');
  for (const x of g.gaps) lines.push(`| [${x.id}](https://www.federalregister.gov/d/${x.id}) | ${x.title.replace(/\|/g, '/')} | ${x.status} | ${x.reasons.join('; ')} |`);
  if (g.possible.length) {
    lines.push('', `Not counted: ${g.possible.length} with possible court action that the docket text does not confirm (${g.possible.map((p) => p.id).join(', ')}).`);
  }
  lines.push('', 'Court stages come from CourtListener dockets and Congress from GovInfo; both are automatic matches, so check the source before relying on one. "No lawsuit found" does not mean none was filed.');
  return lines.join('\n') + '\n';
}
