import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Link, Lozenge, SectionMessage, Spinner, Stack, Text, Strong } from '@forge/react';
import { invoke } from '@forge/bridge';
import { statusAppearance, dueText } from './shared.js';
import { PulseCard } from './pulse.jsx';
import { ImpactCard } from './impact.jsx';
import { LawsuitCard } from './lawsuit.jsx';
import { CourtCard } from './court.jsx';
import { CongressCard } from './congress.jsx';

function Panel() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => { invoke('getPanel').then(setData).catch((e) => setError(e.message)); }, []);
  if (error) return <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage>;
  if (!data) return <Spinner label="Loading" />;
  if (!data.rules.length) return <Text>This work item is not linked to a federal rule. Link one from the Rule Watch page in the Apps menu.</Text>;
  return (
    <Stack space="space.200">
      {data.rules.map((r) => (
        <Stack key={r.id} space="space.100">
          <Lozenge appearance={statusAppearance(r.status)} isBold>{r.status}</Lozenge>
          <Link href={r.url} openNewTab>{r.title}</Link>
          <Text size="small">{r.agencies.join(', ')} · {r.type} · published {r.publishedOn}</Text>
          {r.topics.length > 0 && <Text size="small">Topics: {r.topics.join(', ')}</Text>}
          {r.keyDate && <Text><Strong>{r.keyDate.kind}: {r.keyDate.date}</Strong> ({dueText(r.daysLeft)})</Text>}
          {r.effectiveOn && r.keyDate?.kind !== 'Effective' && <Text size="small">Effective: {r.effectiveOn}</Text>}
          <Text size="small">{r.reason}</Text>
          <ImpactCard impact={r.whoItAffects} />
          <LawsuitCard risk={r.lawsuitRisk} />
          <CourtCard court={r.court} />
          <CongressCard congress={r.congress} />
          {(r.commentsCount > 0 || r.finalizedAs || r.fromProposal) && <PulseCard row={r} compact />}
        </Stack>
      ))}
      <Text size="small">Dates from the Federal Register. Status and severity worked out by Rule Watch, not by AI.</Text>
    </Stack>
  );
}

ForgeReconciler.render(<React.StrictMode><Panel /></React.StrictMode>);
