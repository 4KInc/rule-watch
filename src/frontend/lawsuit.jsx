import React from 'react';
import { Inline, Lozenge, Stack, Strong, Text, Em } from '@forge/react';

const APPEARANCE = { HIGH: 'removed', ELEVATED: 'moved', LOW: 'default' };

export function LawsuitLozenge({ risk }) {
  return <Lozenge appearance={APPEARANCE[risk.level] || 'default'} isBold>{risk.label}</Lozenge>;
}

// One line for the rules table.
export function LawsuitLine({ risk }) {
  if (!risk) return null;
  return (
    <Inline space="space.050" alignBlock="center" shouldWrap>
      <Text size="small">Lawsuit risk</Text>
      <LawsuitLozenge risk={risk} />
      <Text size="small">{risk.scope || ''}</Text>
    </Inline>
  );
}

// The level with every reason in words, strongest first, so it can be checked.
export function LawsuitCard({ risk }) {
  if (!risk) return null;
  return (
    <Stack space="space.050">
      <Inline space="space.100" alignBlock="center" shouldWrap>
        <Strong>Lawsuit risk</Strong><LawsuitLozenge risk={risk} />
        {risk.scope && <Text size="small">{risk.scope}</Text>}
      </Inline>
      <Text size="small">{risk.summary}</Text>
      {risk.factors.map((f) => <Text key={f.text} size="small">• {f.text}</Text>)}
      <Text size="small"><Em>{risk.method}</Em></Text>
    </Stack>
  );
}
