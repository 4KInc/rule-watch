import React from 'react';
import { Inline, Link, Lozenge, Stack, Strong, Text, Em } from '@forge/react';

const LABELS = { VACATED: 'Vacated', BLOCKED: 'Blocked by court order', APPEAL: 'On appeal', DISMISSED: 'Case dismissed', MOTION: 'Motion to block it pending', FILED: 'Lawsuit filed' };
const APPEARANCE = { VACATED: 'removed', BLOCKED: 'moved', APPEAL: 'inprogress', MOTION: 'inprogress', DISMISSED: 'success', FILED: 'new', NONE: 'default' };

export function CourtLozenge({ court }) {
  return <Lozenge appearance={APPEARANCE[court.status] || 'default'} isBold>{court.label}</Lozenge>;
}

// One line for the rules table: only when a lawsuit was found.
export function CourtLine({ court }) {
  if (!court || court.status === 'NONE') return null;
  return (
    <Inline space="space.050" alignBlock="center" shouldWrap>
      <Text size="small">In court</Text>
      <CourtLozenge court={court} />
      <Text size="small">{court.cases[0].caseName}</Text>
    </Inline>
  );
}

export function CourtCard({ court }) {
  if (!court) return null;
  return (
    <Stack space="space.075">
      <Inline space="space.100" alignBlock="center" shouldWrap>
        <Strong>Court status</Strong><CourtLozenge court={court} />
        <Text size="small">checked {String(court.checkedAt).slice(0, 10)}</Text>
      </Inline>
      {court.cases.map((c) => (
        <Stack key={c.url || c.caseName} space="space.025">
          <Inline space="space.075" alignBlock="center" shouldWrap>
            <CourtLozenge court={{ status: c.stage.stage, label: LABELS[c.stage.stage] || c.stage.stage }} />
            {c.url ? <Link href={c.url} openNewTab>{c.caseName}</Link> : <Text>{c.caseName}</Text>}
          </Inline>
          <Text size="small">{[c.court, c.docketNumber && `No. ${c.docketNumber}`, c.dateFiled && `filed ${c.dateFiled}`].filter(Boolean).join(' · ')}</Text>
          {c.stage.text && <Text size="small">Docket entry{c.stage.entry != null ? ` ${c.stage.entry}` : ''}{c.stage.date ? `, ${c.stage.date}` : ''}: “{c.stage.text}”</Text>}
        </Stack>
      ))}
      <Text size="small"><Em>{court.method}</Em></Text>
    </Stack>
  );
}
