import React from 'react';
import { Inline, Lozenge, Stack, Strong, Text, Em } from '@forge/react';

export const SEVERITY = {
  SEVERE: ['Severe', 'removed'],
  HIGH: ['High', 'moved'],
  MODERATE: ['Moderate', 'inprogress'],
  LOW: ['Low', 'default'],
  BENEFIT: ['Benefit', 'success'],
};
const EFFECT = {
  LOSES_STATUS: 'Loses status, work permit or right to stay',
  NEW_COST: 'New fee or cost',
  MORE_PROCESS: 'Longer process or more paperwork',
  CLARIFICATION: 'Clarification, little practical change',
  GAINS: 'Gains a benefit or relief',
};

export function SeverityLozenge({ severity }) {
  const [label, appearance] = SEVERITY[severity] || ['Unknown', 'default'];
  return <Lozenge appearance={appearance} isBold>{label}</Lozenge>;
}

// One line for the rules table.
export function ImpactLine({ impact }) {
  if (!impact?.groups?.length) return null;
  return (
    <Inline space="space.050" alignBlock="center" shouldWrap>
      <Text size="small">Who it affects</Text>
      <SeverityLozenge severity={impact.overall} />
      <Text size="small">{impact.groups.slice(0, 3).map((g) => g.group).join(' · ')}</Text>
    </Inline>
  );
}

// Who a rule affects and how much: groups from an AI reading of the rule text, severity from
// a fixed table by effect, figures quoted from the rule and checked against it.
export function ImpactCard({ impact, compact = false }) {
  if (!impact?.groups?.length) return null;
  const groups = compact ? impact.groups.slice(0, 3) : impact.groups;
  return (
    <Stack space="space.100">
      {impact.summary?.length > 0 && (
        <Stack space="space.050">
          <Text><Strong>Summary</Strong> <Em>(AI, from the rule's text)</Em></Text>
          {impact.summary.map((x) => <Text key={x}>• {x}</Text>)}
        </Stack>
      )}
      <Inline space="space.100" alignBlock="center"><Strong>Who it affects</Strong><SeverityLozenge severity={impact.overall} /></Inline>
      {groups.map((g) => (
        <Stack key={g.group} space="space.025">
          <Inline space="space.075" alignBlock="center" shouldWrap>
            <SeverityLozenge severity={g.severity} />
            <Text><Strong>{g.group}</Strong>{g.visaTypes?.length ? ` (${g.visaTypes.join(', ')})` : ''}</Text>
          </Inline>
          <Text size="small">{EFFECT[g.effect]}. {g.what}</Text>
          {g.number && <Text size="small">The rule says: “{g.number}”</Text>}
          {g.cost && <Text size="small">Cost: “{g.cost}”</Text>}
        </Stack>
      ))}
      {compact && impact.groups.length > groups.length && <Text size="small">…and {impact.groups.length - groups.length} more groups.</Text>}
      <Text size="small"><Em>{impact.method}</Em></Text>
      {impact.howMade && <Text size="small">{impact.howMade}</Text>}
    </Stack>
  );
}
