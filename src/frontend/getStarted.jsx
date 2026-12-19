import React, { useEffect, useState } from 'react';
import {
  Box, Button, Heading, Inline, Label, SectionMessage, Select, Spinner, Stack, Text, Textfield, Strong, xcss,
} from '@forge/react';
import { invoke } from '@forge/bridge';

const WIDE = xcss({ width: '420px', maxWidth: '100%' });

export function GetStarted() {
  const [data, setData] = useState(null);
  const [agencies, setAgencies] = useState([]);
  const [list, setList] = useState(null);
  const [project, setProject] = useState(null);
  const [days, setDays] = useState('365');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const d = await invoke('getSettings');
    setData(d);
    setList({ label: d.watchLists[d.settings.watchList].label, value: d.settings.watchList });
    setAgencies(d.settings.agencies.map((a) => ({ label: d.agencyOptions[a] || a, value: a })));
    const p = d.projects.find((x) => x.id === d.settings.projectId);
    setProject(p ? { label: `${p.name} (${p.key})`, value: p.id } : null);
    setDays(String(d.settings.lookbackDays));
  };
  useEffect(() => { load().catch((e) => setMsg({ error: e.message })); }, []);
  if (!data) return msg?.error ? <SectionMessage appearance="error"><Text>{msg.error}</Text></SectionMessage> : <Spinner label="Loading" />;

  const save = async () => {
    setBusy(true); setMsg(null);
    try {
      await invoke('saveSettings', { watchList: list?.value, agencies: agencies.map((a) => a.value), projectId: project?.value, lookbackDays: Number(days) });
      const r = await invoke('syncNow');
      setMsg({ text: `Saved. Synced ${r.rules} rules${r.graph.connected ? ` and sent ${r.graph.accepted} to Teamwork Graph` : ''}.` });
      await load();
    } catch (e) { setMsg({ error: e.message }); }
    setBusy(false);
  };

  return (
    <Stack space="space.200">
      <Heading size="medium">Get started</Heading>
      <Text>Rule Watch fetches new federal rules from the Federal Register API every day (immigration rules by default, or rules from agencies you pick, for employment, securities, banking, competition, trade and other practices), shows each with the Jira work item that answers it, and sends the rules to Teamwork Graph so Rovo can search and cite them.</Text>
      <SectionMessage appearance={data.connected ? 'success' : 'warning'} title={data.connected ? 'Connector connected' : 'Step 1: connect the connector'}>
        <Text>{data.connected
          ? `Rules go to Teamwork Graph on every sync.${data.sync ? ` Last sync ${data.sync.at.slice(0, 16).replace('T', ' ')} UTC, ${data.sync.count} rules.` : ''}`
          : 'An organization admin opens admin.atlassian.com → Connectors → Add connector, picks Federal Register (Rule Watch), names it and presses Connect. The first sync runs straight away.'}</Text>
      </SectionMessage>
      <Heading size="small">Step 2: settings</Heading>
      <Stack space="space.100">
        <Label labelFor="list">Watch list</Label>
        <Box xcss={WIDE}><Select id="list" options={Object.entries(data.watchLists).map(([value, v]) => ({ label: v.label, value }))} value={list} onChange={setList} /></Box>
        {list && <Text size="small">{list.value === 'agencies' ? 'Rules from the agencies you pick below.' : `Watches ${data.watchLists[list.value].description}.`}</Text>}
        {list?.value === 'agencies' && (
          <Stack space="space.100">
            <Label labelFor="agencies">Agencies to watch</Label>
            <Box xcss={WIDE}><Select id="agencies" isMulti options={Object.entries(data.agencyOptions).map(([value, label]) => ({ label, value }))} value={agencies} onChange={setAgencies} /></Box>
          </Stack>
        )}
        <Label labelFor="project">Default project for new work items</Label>
        <Box xcss={WIDE}><Select id="project" options={data.projects.map((p) => ({ label: `${p.name} (${p.key})`, value: p.id }))} value={project} onChange={setProject} placeholder="Pick a project" /></Box>
        <Label labelFor="days">Look back (days, 30 to 365)</Label>
        <Box xcss={xcss({ width: '120px' })}><Textfield id="days" key={`d${data.settings.lookbackDays}`} type="number" defaultValue={days} onChange={(e) => setDays(e.target.value)} /></Box>
      </Stack>
      {data.isAdmin === false
        ? <Text size="small">Only Jira admins can change these settings.</Text>
        : <Inline space="space.100"><Button appearance="primary" onClick={save} isLoading={busy}>Save and sync</Button></Inline>}
      {msg && (msg.error ? <SectionMessage appearance="error"><Text>{msg.error}</Text></SectionMessage> : <SectionMessage appearance="success"><Text>{msg.text}</Text></SectionMessage>)}
      <Heading size="small">Step 3: use it</Heading>
      <Text>Open <Strong>Apps → Rule Watch</Strong>. Create a work item for each rule that applies to you and assign an owner. Ask Rovo: "Which H-1B rules have a deadline in the next 90 days, and who owns them?"</Text>
    </Stack>
  );
}

