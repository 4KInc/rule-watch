import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Box, Button, DynamicTable, Heading, Inline, Link, Lozenge, SectionMessage, Select, Spinner, Stack, Strong, Tab, TabList, TabPanel, Tabs, Text, Textfield, Em, xcss,
} from '@forge/react';
import { invoke } from '@forge/bridge';
import { statusAppearance, dueText } from './shared.js';
import { GetStarted } from './getStarted.jsx';
import { PulseCard } from './pulse.jsx';
import { ImpactCard, ImpactLine } from './impact.jsx';
import { LawsuitCard, LawsuitLine } from './lawsuit.jsx';
import { CourtCard, CourtLine } from './court.jsx';
import { CongressCard, CongressTag } from './congress.jsx';

const SEVERITY_ORDER = ['SEVERE', 'HIGH', 'MODERATE', 'LOW', 'BENEFIT'];

const PICKER = xcss({ width: '320px', maxWidth: '100%' });
const KEYFIELD = xcss({ width: '140px' });
const TOPIC = xcss({ width: '220px', maxWidth: '100%' });

const POLL_MS = 30000;
const GIVE_UP_MS = 90 * 60 * 1000;
const pulseId = (r) => (r.fromProposal ? r.fromProposal.id : r.id);

// Has the result a person asked for arrived? at: when they asked (ms).
function arrived(kind, row, at) {
  if (!row) return true;
  if (kind === 'impact') return Date.parse(row.readAt || 0) >= at - 60000;
  if (kind === 'court') return Date.parse(row.court?.checkedAt || 0) >= at - 60000;
  if (kind === 'pulse') return Date.parse(row.pulse?.at || 0) >= at - 60000;
  return true;
}

// A small spinner with what is happening, shown in place of the button until the result arrives.
function Waiting({ text, aiLimited }) {
  return (
    <Inline space="space.075" alignBlock="center" shouldWrap>
      <Spinner size="small" label="Waiting for the background job" />
      <Text size="small">{text} The page updates by itself.{aiLimited ? ' The hourly AI limit was reached, so it may wait until the next hour.' : ''}</Text>
    </Inline>
  );
}

function Rules() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null);
  const [project, setProject] = useState(null);
  const [notice, setNotice] = useState(null);
  const [linkRule, setLinkRule] = useState(null);
  const [linkKey, setLinkKey] = useState('');
  const [linkReset, setLinkReset] = useState(0);
  const [topic, setTopic] = useState(null);
  const [asked, setAsked] = useState({}); // `${kind}:${ruleId}` -> when the person asked (ms)

  const load = async () => {
    try {
      const d = await invoke('getOverview');
      setData(d);
      const byId = Object.fromEntries(d.rows.map((r) => [r.id, r]));
      setAsked((prev) => Object.fromEntries(Object.entries(prev).filter(([k, at]) => {
        const [kind, id] = k.split(':');
        const row = kind === 'pulse' ? d.rows.find((r) => pulseId(r) === id) : byId[id];
        return Date.now() - at < GIVE_UP_MS && !arrived(kind, row, at);
      })));
      if (!project && d.projects.length) {
        const p = d.projects.find((x) => x.id === d.defaultProjectId) || d.projects[0];
        setProject({ label: `${p.name} (${p.key})`, value: p.id });
      }
    } catch (e) { setError(e.message); }
  };
  useEffect(() => { load(); }, []);
  // While anything is waiting for the background job, check again every 30 seconds.
  useEffect(() => {
    const q = data?.queued;
    if (!q || !(q.impact.length || q.pulse.length || q.court.length || Object.keys(asked).length)) return undefined;
    const t = setTimeout(load, POLL_MS);
    return () => clearTimeout(t);
  }, [data, asked]);

  if (error) return <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage>;
  if (!data) return <Spinner label="Loading rules" />;

  const waiting = (kind, id) => data.queued[kind].includes(id) || Boolean(asked[`${kind}:${id}`]);
  const ask = (kind, id) => setAsked((prev) => ({ ...prev, [`${kind}:${id}`]: Date.now() }));

  const run = async (label, fn) => {
    setBusy(label); setNotice(null); setError(null);
    try { setNotice(await fn()); await load(); } catch (e) { setNotice({ error: e.message }); }
    setBusy(null);
  };

  const sync = () => run('sync', async () => {
    const r = await invoke('syncNow');
    return { text: `Synced ${r.rules} rules from the Federal Register${r.graph.connected ? `; ${r.graph.accepted} sent to Teamwork Graph` : ''}.` };
  });
  const create = (row) => run(row.id, async () => {
    const r = await invoke('createWorkItem', { ruleId: row.id, projectId: project.value });
    return { text: `Created ${r.key}, due on the rule's key date.`, key: r.key };
  });
  const refreshPulse = (row) => run(`p${row.id}`, async () => {
    await invoke('refreshPulse', { ruleId: pulseId(row) });
    ask('pulse', pulseId(row));
    return { text: 'Comment pulse requested. A background job reads a sample of comments within about five minutes; the page updates by itself.' };
  });
  const refreshImpact = (row) => run(`i${row.id}`, async () => {
    await invoke('refreshImpact', { ruleId: row.id });
    ask('impact', row.id);
    return { text: 'Reading requested: this rule goes to the front of the queue and is read within about five minutes (later if the hourly AI limit is reached). The page updates by itself.' };
  });
  const refreshCourt = (row) => run(`c${row.id}`, async () => {
    await invoke('refreshCourt', { ruleId: row.id });
    ask('court', row.id);
    return { text: 'Check requested. A background job searches CourtListener and GovInfo within about five minutes; the page updates by itself.' };
  });
  const link = () => run('link', async () => {
    const r = await invoke('linkWorkItem', { ruleId: linkRule.value, issueKey: linkKey });
    setLinkKey(''); setLinkReset((x) => x + 1);
    return { text: `Linked ${r.key}.`, key: r.key };
  });

  const c = data.summary.counts;
  const head = { cells: [['Status', 13], ['Rule', 41], ['Key date', 16], ['Work item', 16], ['Owner', 14]].map(([content, width]) => ({ key: content, content, width })) };
  const shown = topic ? data.rows.filter((r) => r.topics.includes(topic.value)) : data.rows;
  const rows = shown.map((r) => ({
    key: r.id,
    cells: [
      { key: 's', content: <Stack space="space.050"><Lozenge appearance={statusAppearance(r.status)} isBold>{r.status}</Lozenge><Text size="small">{r.reason}</Text></Stack> },
      { key: 'r', content: (
        <Stack space="space.050">
          <Link href={r.url} openNewTab>{r.title}</Link>
          <Text size="small">{r.agencies.join(', ') || 'Other agency'} · {r.type} · published {r.publishedOn}</Text>
          {(r.topics.length > 0 || r.congress?.involved) && <Inline space="space.050" shouldWrap>{r.topics.map((t) => <Lozenge key={t}>{t}</Lozenge>)}<CongressTag congress={r.congress} /></Inline>}
          {r.summary.length > 0 && <Text size="small"><Em>AI summary:</Em> {r.summary[0]}</Text>}
          <ImpactLine impact={r.whoItAffects} />
          <LawsuitLine risk={r.lawsuitRisk} />
          <CourtLine court={r.court} />
          {r.whoItAffectsPending && (waiting('impact', r.id)
            ? <Waiting text="Reading this rule: the summary and who it affects appear here in about five minutes." aiLimited={data.aiLimited} />
            : <Stack space="space.050">
                {r.readRefused && <Text size="small"><Em>Atlassian's AI content filter declined to read this rule. Rule Watch tries again in a week; open the Federal Register link to read it.</Em></Text>}
                <Inline><Button spacing="compact" appearance="subtle" isDisabled={Boolean(busy)} isLoading={busy === `i${r.id}`} onClick={() => refreshImpact(r)}>Summarize this rule now</Button></Inline>
              </Stack>)}
          {r.commentsCount > 0 && <Text size="small">{r.commentsCount.toLocaleString('en-US')} public comments{r.fromProposal ? ' on the proposal' : ''}{r.pulse?.sampled ? ` · ${r.pulse.percent.oppose}% oppose, ${r.pulse.percent.support}% support (AI estimate)` : ''}</Text>}
          {r.finalizedAs && <Text size="small">Finalized as {r.finalizedAs.id} on {r.finalizedAs.publishedOn}</Text>}
        </Stack>
      ) },
      { key: 'd', content: (
        <Stack space="space.050">
          <Text>{r.keyDate ? `${r.keyDate.kind}: ${r.keyDate.date}` : 'No date stated'}</Text>
          {r.keyDate && <Text size="small">{dueText(r.daysLeft)}</Text>}
        </Stack>
      ) },
      { key: 'w', content: r.workItems.length
        ? <Stack space="space.050">{r.workItems.map((w) => <Text key={w.key}><Link href={`/browse/${w.key}`}>{w.key}</Link> · {w.status}</Text>)}</Stack>
        : (r.status === 'COMMENT PERIOD CLOSED' ? <Text size="small"><Em>Closed</Em></Text>
          : <Button spacing="compact" isDisabled={!project || Boolean(busy)} isLoading={busy === r.id} onClick={() => create(r)}>Create work item</Button>) },
      { key: 'o', content: <Text>{r.owner || (r.workItems.length ? 'Unassigned' : '—')}</Text> },
    ],
  }));

  const projectOptions = data.projects.map((p) => ({ label: `${p.name} (${p.key})`, value: p.id }));
  const ruleOptions = data.rows.map((r) => ({ label: `${r.agencies[0] || ''} ${r.title}`.trim().slice(0, 90), value: r.id }));

  return (
    <Stack space="space.200">
      <Text>
        <Strong>{data.watchList.label}</Strong>: new and proposed federal rules from the Federal Register
        ({data.watchList.key === 'agencies' ? data.agencies.join(', ') : data.watchList.description}), each with the Jira work that answers it.
        The status is worked out from the rule's own dates and the linked work item, not by AI. The owner is that work item's assignee.
      </Text>
      <Inline space="space.100" shouldWrap>
        <Lozenge appearance="removed" isBold>{c['OVERDUE']} overdue</Lozenge>
        <Lozenge appearance="moved" isBold>{c['AT RISK']} at risk</Lozenge>
        <Lozenge appearance="new" isBold>{c['NEEDS OWNER']} need an owner</Lozenge>
        <Lozenge appearance="inprogress" isBold>{c['ON TRACK']} on track</Lozenge>
        <Lozenge appearance="success" isBold>{c['DONE']} done</Lozenge>
        {(c['VACATED BY COURT'] + c['BLOCKED BY COURT']) > 0 && <Lozenge appearance="removed" isBold>{c['VACATED BY COURT'] + c['BLOCKED BY COURT']} blocked or vacated in court</Lozenge>}
        <Lozenge>{c['IN EFFECT']} in effect</Lozenge>
        <Text size="small">{data.summary.total} rules · {data.sync ? `synced ${data.sync.at.slice(0, 16).replace('T', ' ')} UTC` : 'not synced yet'}</Text>
      </Inline>
      {data.rows.filter((r) => r.whoItAffectsPending).length > 5 && (
        <SectionMessage appearance="information" title="Summaries are filling in">
          <Text>Rule Watch reads each rule in the background: {data.rows.filter((r) => r.whoItAffectsPending).length} of {data.rows.length} still to read. Summaries, who each rule affects, and comment results fill in over about 2 to 3 hours after the first sync, rules with dates ahead and the most-commented proposals first. To see one now, press Summarize this rule now on it (for example the PERM proposal); it goes to the front of the queue.</Text>
        </SectionMessage>
      )}
      {!data.connected && (
        <SectionMessage appearance="warning" title="Connect the Federal Register connector">
          <Text>Rules show here, but Rovo cannot search them until an organization admin connects the connector: admin.atlassian.com → Connectors → Add connector → Federal Register (Rule Watch).</Text>
        </SectionMessage>
      )}
      {notice && (notice.error
        ? <SectionMessage appearance="error"><Text>{notice.error}</Text></SectionMessage>
        : <SectionMessage appearance="success"><Text>{notice.text} {notice.key && <Link href={`/browse/${notice.key}`}>Open {notice.key}</Link>}</Text></SectionMessage>)}
      <Inline space="space.200" alignBlock="end" shouldWrap>
        <Stack space="space.050">
          <Text size="small">New work items go to</Text>
          <Box xcss={PICKER}><Select options={projectOptions} value={project} onChange={setProject} placeholder="Pick a project" /></Box>
        </Stack>
        {data.watchList.topics && (
          <Stack space="space.050">
            <Text size="small">Topic</Text>
            <Box xcss={TOPIC}><Select isClearable options={data.topics.filter((t) => data.rows.some((r) => r.topics.includes(t))).map((t) => ({ label: t, value: t }))} value={topic} onChange={setTopic} placeholder="All topics" /></Box>
          </Stack>
        )}
        <Button onClick={sync} isLoading={busy === 'sync'} isDisabled={Boolean(busy)}>Sync now</Button>
      </Inline>
      {data.watchList.topics && <Text size="small"><Em>A topic means its words appear in the rule's title or summary. It does not mean the rule applies to a client; a person decides that.</Em></Text>}
      {shown.length
        ? <DynamicTable head={head} rows={rows} rowsPerPage={25} />
        : <SectionMessage><Text>No rules yet. Press Sync now to fetch the last year of rules.</Text></SectionMessage>}
      <Heading size="small">Summary and who it affects</Heading>
      <Text size="small">A short AI summary of each rule, then who it affects and how much{topic ? `, for ${topic.value}` : ''}. The summary and the groups and what changes for them are an AI reading of the rule's own text, written in plain English so a long rule can be taken in at a glance; open the Federal Register link for the rule itself. The severity is not AI: it comes from a fixed table by effect (loses status, work permit or right to stay = Severe; new fee or cost = High; longer process or more paperwork = Moderate; clarification = Low; gains a benefit = Benefit). Every number and cost is quoted from the rule, and Rule Watch checks it word for word against the text. The 10 most severe are shown, each with a lawsuit risk level: points from fixed rules, with every point's reason listed. It is a signal to look closer, not a probability. Every rule's reading is on its work item panel and in Rovo.</Text>
      <Stack space="space.300">
        {shown.filter((r) => r.whoItAffects).sort((a, b) => SEVERITY_ORDER.indexOf(a.whoItAffects.overall) - SEVERITY_ORDER.indexOf(b.whoItAffects.overall) || (b.daysLeft ?? -9999) - (a.daysLeft ?? -9999)).slice(0, 10).map((r) => (
          <Stack key={`impact-${r.id}`} space="space.100">
            <Heading size="xsmall">{r.title}</Heading>
            <Text size="small">{r.agencies.join(', ') || 'Other agency'} · {r.type} · {r.keyDate ? `${r.keyDate.kind}: ${r.keyDate.date}` : 'no date stated'} · <Link href={r.url} openNewTab>Federal Register</Link></Text>
            <ImpactCard impact={r.whoItAffects} />
            <LawsuitCard risk={r.lawsuitRisk} />
            {waiting('impact', r.id)
              ? <Waiting text="Reading this rule again." aiLimited={data.aiLimited} />
              : <Inline><Button spacing="compact" isDisabled={Boolean(busy)} isLoading={busy === `i${r.id}`} onClick={() => refreshImpact(r)}>Read the rule again</Button></Inline>}
          </Stack>
        ))}
        {!shown.some((r) => r.whoItAffects) && <Text size="small"><Em>No readings yet. A background job reads two rules every five minutes, starting with rules whose dates are still ahead.</Em></Text>}
        {shown.some((r) => r.whoItAffects) && shown.some((r) => r.whoItAffectsPending) && <Text size="small"><Em>{shown.filter((r) => r.whoItAffectsPending).length} rules not read yet; a background job reads two every five minutes.</Em></Text>}
      </Stack>
      <Heading size="small">Comment pulse</Heading>
      <Text size="small">What the public told the agency on Regulations.gov, for each proposal with comments (and each final rule that came from one), and what happened next. The comment count and the comments are facts; support and opposition are an AI estimate on a sample.{data.pulseEnabled ? '' : ' Comment pulse is off until a Regulations.gov API key is set (see Get started).'}</Text>
      <Stack space="space.300">
        {data.rows.filter((r) => r.commentsCount > 0 && !(r.fromProposal && data.rows.some((p) => p.id === r.fromProposal.id))).sort((a, b) => (b.pulse ? 1 : 0) - (a.pulse ? 1 : 0) || (b.commentsCount - a.commentsCount)).slice(0, 12).map((r) => (
          <Stack key={`pulse-${r.id}`} space="space.100">
            <PulseCard row={r} />
            {data.pulseEnabled && (waiting('pulse', pulseId(r))
              ? <Waiting text="Reading a sample of public comments." aiLimited={data.aiLimited} />
              : <Inline><Button spacing="compact" isDisabled={Boolean(busy)} isLoading={busy === `p${r.id}`} onClick={() => refreshPulse(r)}>{r.pulse ? 'Refresh comment pulse' : 'Run comment pulse'}</Button></Inline>)}
          </Stack>
        ))}
      </Stack>
      <Heading size="small">Court status and Congress</Heading>
      <Text size="small">After a rule is final: lawsuits against it in federal court, found on CourtListener (federal dockets from PACER), and how far each has got, from lawsuit filed to blocked by a court order or vacated. The stage comes from the docket entries' own text by fixed rules, not AI, and the entry is quoted. Matches are automatic, so open the docket to confirm.{data.courtEnabled ? ' Final rules are checked one every 15 minutes, highest lawsuit risk first, and again every three days.' : ' Court status is off until a CourtListener API token is set (see the README).'} Congress: disapproval resolutions under the Congressional Review Act that name the rule (from GovInfo, with their latest step), members of Congress who filed comments, and a law the rule carries out. From public records, not AI.</Text>
      <Stack space="space.300">
        {data.rows.filter((r) => r.type !== 'Proposed Rule' && ((r.court || r.lawsuitRisk?.level !== 'LOW') && r.lawsuitRisk || r.congress?.involved)).sort((a, b) => (b.court && b.court.status !== 'NONE' ? 1 : 0) - (a.court && a.court.status !== 'NONE' ? 1 : 0) || (b.lawsuitRisk?.points ?? 0) - (a.lawsuitRisk?.points ?? 0)).slice(0, 10).map((r) => (
          <Stack key={`court-${r.id}`} space="space.100">
            <Heading size="xsmall">{r.title}</Heading>
            <Text size="small">{r.agencies.join(', ') || 'Other agency'} · {r.type} · published {r.publishedOn} · <Link href={r.url} openNewTab>Federal Register</Link></Text>
            {r.court ? <CourtCard court={r.court} /> : <Text size="small"><Em>Courts not checked yet.</Em></Text>}
            <CongressCard congress={r.congress} />
            {data.courtEnabled && (waiting('court', r.id)
              ? <Waiting text="Checking federal courts and Congress: about five minutes." />
              : <Inline><Button spacing="compact" isDisabled={Boolean(busy)} isLoading={busy === `c${r.id}`} onClick={() => refreshCourt(r)}>{r.court ? 'Check courts and Congress again' : 'Check courts and Congress now'}</Button></Inline>)}
          </Stack>
        ))}
      </Stack>
      <Heading size="small">Link an existing work item</Heading>
      <Inline space="space.100" alignBlock="end" shouldWrap>
        <Box xcss={PICKER}><Select options={ruleOptions} value={linkRule} onChange={setLinkRule} placeholder="Pick a rule" /></Box>
        <Box xcss={KEYFIELD}><Textfield key={`k${linkReset}`} onChange={(e) => setLinkKey(e.target.value)} placeholder="e.g. CMP-12" /></Box>
        <Button onClick={link} isDisabled={!linkRule || !linkKey || Boolean(busy)} isLoading={busy === 'link'}>Link</Button>
      </Inline>
      <Text size="small"><Em>Rule data: Federal Register API (federalregister.gov), public US government information. Rule Watch is not legal advice; a person decides what each rule means for you.</Em></Text>
    </Stack>
  );
}

function App() {
  return (
    <Tabs id="rule-watch-tabs">
      <TabList>
        <Tab>Rules</Tab>
        <Tab>Get started</Tab>
      </TabList>
      <TabPanel><Box paddingBlock="space.200"><Rules /></Box></TabPanel>
      <TabPanel><Box paddingBlock="space.200"><GetStarted /></Box></TabPanel>
    </Tabs>
  );
}

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
