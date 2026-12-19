import React from 'react';
import { Inline, Link, Lozenge, Stack, Strong, Text, Em, Heading } from '@forge/react';

const LABEL = {
  ADOPT: ['Support', 'success'],
  CHANGE_OR_WITHDRAW: ['Oppose or change', 'removed'],
  NEITHER: ['Neutral', 'default'],
  BLOCKED: ['Not classified', 'default'],
};

// The comment pulse for one rule: what the public said on Regulations.gov, and what happened next.
export function PulseCard({ row, compact = false }) {
  const p = row.pulse;
  const n = (x) => Number(x || 0).toLocaleString('en-US');
  return (
    <Stack space="space.100">
      {!compact && <Heading size="xsmall">{row.title}</Heading>}
      <Text>
        <Strong>{n(p ? p.totalComments : row.commentsCount)} public comments</Strong>
        {row.fromProposal ? ' on the proposal' : ''}
        {row.commentUrl ? ' · ' : null}
        {row.commentUrl ? <Link href={row.commentUrl} openNewTab>Read them on Regulations.gov</Link> : null}
      </Text>
      {p && p.sampled > 0 && (
        <Stack space="space.100">
          <Inline space="space.100" shouldWrap>
            <Lozenge appearance="removed" isBold>{p.percent.oppose}% oppose or ask for changes</Lozenge>
            <Lozenge appearance="success" isBold>{p.percent.support}% support</Lozenge>
            <Lozenge isBold>{p.percent.neutral}% neutral</Lozenge>
          </Inline>
          <Text size="small"><Em>AI estimate from {p.sampled} of {n(p.totalComments)} comments, spread across the docket{p.counts.BLOCKED ? `; ${p.counts.BLOCKED} could not be classified` : ''}. Updated {p.at.slice(0, 10)}.</Em></Text>
          {p.themesMissing && <Text size="small">Main reasons not available: Atlassian's AI moderation declined to summarize this docket. The counts above are unaffected.</Text>}
          {(p.themes.change.length > 0 || p.themes.adopt.length > 0) && (
            <Stack space="space.050">
              {p.themes.change.length > 0 && <Text size="small"><Strong>Main objections:</Strong> {p.themes.change.join(' · ')}</Text>}
              {p.themes.adopt.length > 0 && <Text size="small"><Strong>Main support:</Strong> {p.themes.adopt.join(' · ')}</Text>}
            </Stack>
          )}
          {p.organizations?.list?.length > 0 && (
            <Stack space="space.050">
              <Text size="small"><Strong>Organizations that commented</Strong>{p.organizations.scanned < p.totalComments ? ` (found in ${n(p.organizations.scanned)} of ${n(p.totalComments)} comment titles)` : ''}:</Text>
              {p.organizations.list.slice(0, compact ? 6 : 15).map((o) => (
                <Inline key={o.id} space="space.075" alignBlock="center" shouldWrap>
                  {o.attachmentOnly ? <Lozenge>Letter attached</Lozenge> : <Lozenge appearance={LABEL[o.label || 'BLOCKED'][1]}>{LABEL[o.label || 'BLOCKED'][0]}</Lozenge>}
                  <Link href={`https://www.regulations.gov/comment/${o.id}`} openNewTab>{o.name}</Link>
                  {o.known && <Lozenge appearance="new">well-known group</Lozenge>}
                  {!compact && o.why && !o.attachmentOnly && <Text size="small">{o.why}</Text>}
                </Inline>
              ))}
              {(p.organizations.more > 0 || (compact && p.organizations.list.length > 6)) && <Text size="small">…and more organizations; the Key findings comment on the work item lists them.</Text>}
            </Stack>
          )}
          {p.organizations && p.organizations.list.length === 0 && <Text size="small">No organizations found in {n(p.organizations.scanned)} comment titles.</Text>}
          {!compact && p.top.length > 0 && (
            <Stack space="space.050">
              <Text size="small"><Strong>Comments to read first</Strong> (organizations, letters with many identical copies, then the longest):</Text>
              {p.top.map((c) => (
                <Stack key={c.id} space="space.025">
                  <Inline space="space.075" alignBlock="center" shouldWrap>
                    <Lozenge appearance={LABEL[c.label][1]}>{LABEL[c.label][0]}</Lozenge>
                    <Link href={c.url} openNewTab>{c.who}</Link>
                    {c.duplicates > 0 && <Text size="small">stands for {n(c.duplicates)} identical comments</Text>}
                  </Inline>
                  <Text size="small">"{c.excerpt}"</Text>
                </Stack>
              ))}
            </Stack>
          )}
        </Stack>
      )}
      {!p && <Text size="small"><Em>No comment pulse yet.</Em></Text>}
      {row.finalizedAs && <Text size="small"><Strong>What happened next:</Strong> finalized as <Link href={row.finalizedAs.url} openNewTab>{row.finalizedAs.id}</Link> on {row.finalizedAs.publishedOn}. Ask the Regulatory Change Analyst what the final rule kept or changed.</Text>}
      {row.fromProposal && <Text size="small"><Strong>Came from:</Strong> proposal <Link href={row.fromProposal.url} openNewTab>{row.fromProposal.id}</Link> of {row.fromProposal.publishedOn}.</Text>}
      {row.type === 'Proposed Rule' && !row.finalizedAs && <Text size="small">Not final yet{row.keyDate && row.daysLeft >= 0 ? `; comments close ${row.keyDate.date}` : ''}.</Text>}
    </Stack>
  );
}
