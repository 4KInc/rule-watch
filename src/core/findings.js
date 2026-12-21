// The "Key findings" comment Rule Watch keeps on a rule's work item, as Atlassian Document
// Format. Pure: built from the stored rule, comment pulse and stage links.
import { STANCE_LABEL } from './pulse.js';
import { EFFECTS, SEVERITY_LABEL } from './impact.js';
import { lawsuitRisk, lawsuitHeading } from './lawsuit.js';

const t = (text, marks) => (marks ? { type: 'text', text, marks } : { type: 'text', text });
const link = (text, href) => t(text, [{ type: 'link', attrs: { href } }]);
const strong = (text) => t(text, [{ type: 'strong' }]);
const para = (...content) => ({ type: 'paragraph', content: content.filter(Boolean) });
const heading = (text) => ({ type: 'heading', attrs: { level: 3 }, content: [t(text)] });
const bullets = (items) => ({ type: 'bulletList', content: items.map((c) => ({ type: 'listItem', content: [para(...c)] })) });

export const FINDINGS_MARK = 'Rule Watch key findings';

export function orgStance(o) {
  if (o.attachmentOnly) return 'position is in an attached letter';
  return (STANCE_LABEL[o.label] || 'Not classified').toLowerCase();
}

function impactSection(impact) {
  const out = [];
  if (impact.summary?.length) out.push(heading('Summary (AI, from the rule text)'), bullets(impact.summary.map((x) => [t(x)])));
  out.push(heading(`Who it affects: ${SEVERITY_LABEL[impact.overall]}`));
  out.push(bullets(impact.groups.map((g) => [
    strong(`${SEVERITY_LABEL[g.severity]}: ${g.group}`),
    g.visaTypes.length ? t(` (${g.visaTypes.join(', ')})`) : null,
    t(`. ${EFFECTS[g.effect].label}. ${g.what}`),
    g.number ? t(` The rule says: "${g.number}".`) : null,
    g.cost ? t(` Cost: "${g.cost}".`) : null,
  ])));
  out.push(para(t(impact.method, [{ type: 'em' }])));
  return out;
}

export function findingsDoc({ rule, pulse = null, impact = null, court = null, congress = null, stage = {}, today, changes = [] }) {
  const content = [heading(FINDINGS_MARK)];
  if (changes.length) content.push(heading('What changed'), bullets(changes.map((c) => [strong(`${c.date}: `), t(c.text)])));
  if (impact?.groups?.length) content.push(...impactSection(impact));
  if (pulse) content.push(...pulseSection({ rule, pulse, stage }));
  if (court && court.status !== 'NONE') {
    content.push(heading(`Court status: ${court.label}`));
    content.push(bullets(court.cases.map((c) => [
      c.url ? link(c.caseName, c.url) : t(c.caseName),
      t(` (${[c.court, c.docketNumber && `No. ${c.docketNumber}`, c.dateFiled && `filed ${c.dateFiled}`].filter(Boolean).join(', ')}).`),
      c.stage.text ? t(` Docket entry${c.stage.date ? ` ${c.stage.date}` : ''}: "${c.stage.text}"`) : null,
    ])));
    content.push(para(t(court.method, [{ type: 'em' }])));
  }
  if (congress?.involved) {
    content.push(heading('Congress involved'));
    content.push(bullets(congress.reasons.map((r) => [t(r.text), r.url ? t(' ') : null, r.url ? link('(Congress.gov)', r.url) : null])));
    content.push(para(t(congress.method, [{ type: 'em' }])));
  }
  const risk = lawsuitRisk({ rule, impact, pulse, congress });
  if (risk) {
    content.push(heading(`Lawsuit risk: ${lawsuitHeading(risk)}`));
    content.push(para(t(risk.summary)));
    if (risk.factors.length) content.push(bullets(risk.factors.map((f) => [t(f.text)])));
    content.push(para(t(risk.method, [{ type: 'em' }])));
  }
  else if (stage.finalizedAs) content.push(para(strong('What happened next: '), t('finalized as '), link(stage.finalizedAs.id, stage.finalizedAs.url), t(` on ${stage.finalizedAs.publishedOn}.`)));
  content.push(para(t(`Posted by Rule Watch from the Federal Register${pulse ? ' and public Regulations.gov data' : ''} on ${today}, and updated when ${pulse ? 'the public comments or the rule reading refreshes' : 'the rule reading refreshes'}. Groups and effects are AI readings of the rule, and stances and reasons are AI estimates: check the rule and the linked comments before relying on them. Rule Watch never sets this work item's status, dates or owner from them, and none of this is legal advice.`, [{ type: 'em' }])));
  return { type: 'doc', version: 1, content };
}

function pulseSection({ rule, pulse, stage }) {
  const content = [heading('Public comments')];
  const total = pulse.totalComments ?? 0;
  content.push(para(
    strong(`${total.toLocaleString('en-US')} public comments`), t(' on Regulations.gov '),
    pulse.url ? link('(read them)', pulse.url) : null,
    t(pulse.sampled ? `. AI estimate from ${pulse.sampled}: ${pulse.percent.oppose}% oppose or ask for changes, ${pulse.percent.support}% support, ${pulse.percent.neutral}% neutral or unclear.` : '.'),
  ));
  const th = pulse.themes || { change: [], adopt: [] };
  if (th.change.length) content.push(para(strong('Main objections: '), t(th.change.join(' · '))));
  if (th.adopt.length) content.push(para(strong('Main support: '), t(th.adopt.join(' · '))));

  const orgs = pulse.organizations;
  if (orgs?.list?.length) {
    const scope = orgs.scanned < total ? ` (found in ${orgs.scanned.toLocaleString('en-US')} of ${total.toLocaleString('en-US')} comment titles)` : '';
    content.push(para(strong(`Organizations that commented${scope}:`)));
    content.push(bullets(orgs.list.map((o) => [
      link(o.name, `https://www.regulations.gov/comment/${o.id}`),
      t(o.known ? ' (well-known group)' : ''),
      o.filedAs && o.filedAs !== o.name ? t(` (filed as "${o.filedAs}")`) : null,
      t(`: ${orgStance(o)}`),
      o.why && !o.attachmentOnly ? t(`. ${o.why}`) : null,
    ])));
    if (orgs.more > 0) content.push(para(t(`…and ${orgs.more} more organizations in the scanned titles.`)));
  } else if (orgs) {
    content.push(para(t(`No organizations found in ${orgs.scanned.toLocaleString('en-US')} comment titles.`)));
  }

  if (stage.finalizedAs) content.push(para(strong('What happened next: '), t('finalized as '), link(stage.finalizedAs.id, stage.finalizedAs.url), t(` on ${stage.finalizedAs.publishedOn}.`)));
  else if (stage.fromProposal) content.push(para(strong('Came from: '), t('proposal '), link(stage.fromProposal.id, stage.fromProposal.url), t(` (${stage.fromProposal.publishedOn}); the comments above were filed on it.`)));
  else if (rule.type === 'Proposed Rule') content.push(para(strong('What happened next: '), t('not final yet.')));
  return content;
}
