import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Inline, SectionMessage, Spinner, Stack, Text, Em } from '@forge/react';
import { invoke } from '@forge/bridge';
import { RuleDetail } from './detail.jsx';

function Panel() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => { invoke('getPanel').then(setData).catch((e) => setError(e.message)); }, []);
  if (error) return <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage>;
  if (!data) return <Inline space="space.100" alignBlock="center"><Spinner size="small" label="Loading" /><Text>Loading the federal rule…</Text></Inline>;
  if (!data.rules.length) return <Text>This work item is not linked to a federal rule. Link one from the Rule Watch page in the Apps menu.</Text>;
  return (
    <Stack space="space.300">
      {data.rules.map((r) => <RuleDetail key={r.id} row={{ workItems: [], ...r }} tabsId={`panel-${r.id}`} inPanel />)}
      <Text size="small"><Em>Dates from the Federal Register. Status and severity worked out by Rule Watch from fixed rules, not by AI. Not legal advice.</Em></Text>
    </Stack>
  );
}

ForgeReconciler.render(<React.StrictMode><Panel /></React.StrictMode>);
