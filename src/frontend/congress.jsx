import React from 'react';
import { Inline, Link, Lozenge, Stack, Strong, Text, Em } from '@forge/react';

// The tag on a rule row: shown only when Congress is involved.
export function CongressTag({ congress }) {
  if (!congress?.involved) return null;
  const moving = (congress.resolutions || []).length > 0;
  return <Lozenge appearance={moving ? 'removed' : 'new'} isBold>{moving ? 'Congress moving to overturn' : 'Congress involved'}</Lozenge>;
}

// Each reason in words, with a link to the resolution on Congress.gov.
export function CongressCard({ congress }) {
  if (!congress?.involved) return null;
  return (
    <Stack space="space.050">
      <Inline space="space.100" alignBlock="center"><Strong>Congress</Strong><CongressTag congress={congress} /></Inline>
      {congress.reasons.map((r) => (
        <Inline key={r.text} space="space.050" shouldWrap>
          <Text size="small">• {r.text}</Text>
          {r.url && <Link href={r.url} openNewTab>Congress.gov</Link>}
        </Inline>
      ))}
      <Text size="small"><Em>{congress.method}</Em></Text>
    </Stack>
  );
}
