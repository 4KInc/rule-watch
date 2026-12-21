import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Box, Button, ButtonGroup, Pressable, DynamicTable, Heading, Inline, Link, Lozenge, Modal, ModalBody, ModalFooter, ModalHeader, ModalTitle, ModalTransition,
  SectionMessage, Select, Spinner, Stack, Strong, Tab, TabList, TabPanel, Tabs, Text, Textfield, Tooltip, Em, xcss,
} from '@forge/react';
import { invoke } from '@forge/bridge';
import { statusAppearance, dueText } from './shared.js';
import { GetStarted } from './getStarted.jsx';
import { SeverityLozenge } from './impact.jsx';
import { LawsuitLozenge } from './lawsuit.jsx';
import { CourtLozenge } from './court.jsx';
import { RuleDetail, Topics, Waiting, kindOf } from './detail.jsx';

const PICKER = xcss({ width: '320px', maxWidth: '100%' });
const KEYFIELD = xcss({ width: '140px' });
const TOPIC = xcss({ width: '220px', maxWidth: '100%' });

const POLL_MS = 30000;
const GIVE_UP_MS = 90 * 60 * 1000;
const pulseId = (r) => (r.fromProposal ? r.fromProposal.id : r.id);

const ATTENTION = ['OVERDUE', 'VACATED BY COURT', 'BLOCKED BY COURT', 'AT RISK', 'NEEDS OWNER'];
const BORDER = { OVERDUE: 'color.border.danger', 'VACATED BY COURT': 'color.border.danger', 'BLOCKED BY COURT': 'color.border.warning', 'AT RISK': 'color.border.warning', 'NEEDS OWNER': 'color.border.discovery' };
const VIEWS = [
  ['all', 'All', () => true],
  ['needs', 'Needs you', (r) => ATTENTION.includes(r.status)],
  ['open', 'Open for comment', (r) => r.type === 'Proposed Rule' && r.keyDate?.kind === 'Comments close' && r.daysLeft >= 0],
  ['court', 'In court or Congress', (r) => (r.court && r.court.status !== 'NONE') || r.congress?.involved],
  ['final', 'Final rules', (r) => r.type !== 'Proposed Rule'],
];
const CLOCK = xcss({ width: '76px', flexShrink: 0 });
const ITEM = (status) => xcss({ borderInlineStartWidth: '3px', borderInlineStartStyle: 'solid', borderColor: BORDER[status] || 'color.border', paddingInlineStart: 'space.150', paddingBlock: 'space.075' });
const GROW = xcss({ flexGrow: 1, flexShrink: 1, minWidth: '0px', width: '100%' });
const TITLE = xcss({ backgroundColor: 'color.background.neutral.subtle', padding: 'space.0', textAlign: 'start', borderRadius: 'border.radius', ':hover': { textDecoration: 'underline' } });

// The clock for one rule: days to its deadline, days past it, or what the court did.
function clock(r) {
  if (r.status === 'VACATED BY COURT') return ['Vacated', 'by a court'];
  if (r.status === 'BLOCKED BY COURT') return ['Blocked', 'by a court'];
  if (r.daysLeft == null) return ['No date', 'stated'];
  if (r.daysLeft < 0) return [String(-r.daysLeft), r.daysLeft === -1 ? 'day late' : 'days late'];
  return [String(r.daysLeft), r.daysLeft === 1 ? 'day left' : 'days left'];
}

// Has the result a person asked for arrived? at: when they asked (ms).
function arrived(kind, row, at) {
  if (!row) return true;
  if (kind === 'impact') return Date.parse(row.readAt || 0) >= at - 60000;
  if (kind === 'court') return Date.parse(row.court?.checkedAt || 0) >= at - 60000;
  if (kind === 'pulse') return Date.parse(row.pulse?.at || 0) >= at - 60000;
  return true;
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
  const [view, setView] = useState('all');
  const [openId, setOpenId] = useState(null);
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
  if (!data) return <Inline space="space.100" alignBlock="center"><Spinner size="small" label="Loading rules" /><Text>Loading rules and their readings…</Text></Inline>;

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
  const refreshPulse = (row) => run(`p${pulseId(row)}`, async () => {
    await invoke('refreshPulse', { ruleId: pulseId(row) });
    ask('pulse', pulseId(row));
    return { text: 'Public comments requested. A background job reads a sample of comments within about five minutes; the page updates by itself.' };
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
  const assign = (issueKey, accountId) => run(`a${issueKey}`, async () => {
    await invoke('assignWorkItem', { issueKey, accountId });
    return { text: `${issueKey} assigned. The rule now has an owner.`, key: issueKey };
  });
  const link = () => run('link', async () => {
    const r = await invoke('linkWorkItem', { ruleId: linkRule.value, issueKey: linkKey });
    setLinkKey(''); setLinkReset((x) => x + 1);
    return { text: `Linked ${r.key}.`, key: r.key };
  });


  const c = data.summary.counts;
  const actions = { busy, waiting, aiLimited: data.aiLimited, pulseEnabled: data.pulseEnabled, courtEnabled: data.courtEnabled, refreshImpact, refreshPulse, refreshCourt, assign };
  const byTopic = topic ? data.rows.filter((r) => r.topics.includes(topic.value)) : data.rows;
  const viewTest = (VIEWS.find(([k]) => k === view) || VIEWS[0])[2];
  const shown = byTopic.filter(viewTest);
  const open = openId && data.rows.find((r) => r.id === openId);
  const pending = data.rows.filter((r) => r.whoItAffectsPending).length;

  const needs = byTopic.filter((r) => ATTENTION.includes(r.status))
    .sort((a, b) => ATTENTION.indexOf(a.status) - ATTENTION.indexOf(b.status) || (a.daysLeft ?? 9999) - (b.daysLeft ?? 9999));

  const workItemCell = (r) => (r.workItems.length
    ? <Stack space="space.025">{r.workItems.map((w) => <Text key={w.key}><Link href={`/browse/${w.key}`}>{w.key}</Link> {w.status}</Text>)}<Text size="small">{r.owner || 'No owner'}</Text></Stack>
    : (r.status === 'COMMENT PERIOD CLOSED'
      ? <Text size="small">Comments closed</Text>
      : <Button spacing="compact" isDisabled={!project || Boolean(busy)} isLoading={busy === r.id} onClick={() => create(r)}>Create work item</Button>));

  const SEV = ['SEVERE', 'HIGH', 'MODERATE', 'LOW', 'BENEFIT'];
  const head = { cells: [
    { key: 'rule', content: 'Rule', width: 40 },
    { key: 'sev', content: 'Who it affects', width: 22, isSortable: true },
    { key: 'date', content: 'Key date', width: 14, isSortable: true },
    { key: 'status', content: 'Status', width: 12 },
    { key: 'work', content: 'Work item', width: 12 },
  ] };
  const rows = shown.map((r) => ({
    key: r.id,
    cells: [
      { key: `rule-${r.id}`, content: (
        <Stack space="space.050">
          <Pressable xcss={TITLE} onClick={() => setOpenId(r.id)}><Text><Strong>{r.title}</Strong></Text></Pressable>
          <Text size="small">{kindOf(r)}, published {r.publishedOn}</Text>
          {r.summary.length > 0 && <Text size="small">{r.summary[0]}</Text>}
          <Topics row={r} />
          {r.whoItAffectsPending && (waiting('impact', r.id)
            ? <Waiting text={/^(Reading|Waiting)/.test(r.notes?.read || '') ? r.notes.read : 'Reading this rule: about five minutes.'} aiLimited={data.aiLimited && !/^Waiting/.test(r.notes?.read || '')} />
            : !r.readRefused && <Inline><Button spacing="compact" appearance="subtle" isDisabled={Boolean(busy)} isLoading={busy === `i${r.id}`} onClick={() => refreshImpact(r)}>Summarize this rule now</Button></Inline>)}
        </Stack>
      ) },
      { key: r.whoItAffects ? SEV.indexOf(r.whoItAffects.overall) : 9, content: r.whoItAffects ? (
        <Stack space="space.050">
          <Inline><SeverityLozenge severity={r.whoItAffects.overall} /></Inline>
          <Text size="small">{r.whoItAffects.groups[0]?.group}{r.whoItAffects.groups.length > 1 ? `, and ${r.whoItAffects.groups.length - 1} more group${r.whoItAffects.groups.length > 2 ? 's' : ''}` : ''}</Text>
          {r.lawsuitRisk && <Inline space="space.050" alignBlock="center"><Text size="small">Lawsuit risk</Text><LawsuitLozenge risk={r.lawsuitRisk} /></Inline>}
          {r.court && r.court.status !== 'NONE' && <Inline space="space.050" alignBlock="center"><Text size="small">In court</Text><CourtLozenge court={r.court} /></Inline>}
          {r.pulse?.sampled > 0 && <Text size="small">{r.pulse.percent.oppose}% of comments oppose</Text>}
        </Stack>
      ) : <Text size="small">{r.readRefused ? 'Not read: declined by the AI filter' : (/^Reading/.test(r.notes?.read || '') ? 'Queued for reading' : (/^Waiting/.test(r.notes?.read || '') ? 'Waiting for the hourly AI limit' : 'Not read yet'))}</Text> },
      { key: r.daysLeft ?? 99999, content: (
        <Stack space="space.025">
          <Text>{r.keyDate ? r.keyDate.date : 'None stated'}</Text>
          {r.keyDate && <Text size="small">{r.keyDate.kind}, {dueText(r.daysLeft)}</Text>}
        </Stack>
      ) },
      { key: `status-${r.id}`, content: <Tooltip content={r.reason}><Lozenge appearance={statusAppearance(r.status)} isBold>{r.status}</Lozenge></Tooltip> },
      { key: `work-${r.id}`, content: workItemCell(r) },
    ],
  }));

  const projectOptions = data.projects.map((p) => ({ label: `${p.name} (${p.key})`, value: p.id }));
  const ruleOptions = data.rows.map((r) => ({ label: `${r.agencies[0] || ''} ${r.title}`.trim().slice(0, 90), value: r.id }));
  const source = data.watchList.key === 'agencies' ? data.agencies.join(', ') : data.watchList.description;

  return (
    <Stack space="space.300">
      <Inline space="space.200" alignBlock="center" spread="space-between" shouldWrap>
        <Text><Strong>{data.watchList.label}</Strong>: {data.summary.total} federal rules, {data.sync ? `synced ${data.sync.at.slice(0, 16).replace('T', ' ')} UTC` : 'not synced yet'}</Text>
        <Button onClick={sync} isLoading={busy === 'sync'} isDisabled={Boolean(busy)}>Sync now</Button>
      </Inline>

      {notice && (notice.error
        ? <SectionMessage appearance="error"><Text>{notice.error}</Text></SectionMessage>
        : <SectionMessage appearance="success"><Text>{notice.text} {notice.key && <Link href={`/browse/${notice.key}`}>Open {notice.key}</Link>}</Text></SectionMessage>)}
      {!data.connected && (
        <SectionMessage appearance="warning" title="Rovo can't search these rules yet">
          <Text>An organization admin connects the Federal Register connector at admin.atlassian.com, under Connectors. Everything on this page works without it.</Text>
        </SectionMessage>
      )}

      <Stack space="space.150">
        <Heading size="medium">{needs.length ? `${needs.length} rule${needs.length === 1 ? '' : 's'} need${needs.length === 1 ? 's' : ''} you` : 'Nothing needs you right now'}</Heading>
        {needs.length === 0 && <Text>Every rule with a date ahead has a work item with an owner, and no court has blocked a rule you watch.</Text>}
        {needs.slice(0, 5).map((r) => {
          const [big, small] = clock(r);
          return (
            <Box key={`need-${r.id}`} xcss={ITEM(r.status)}>
              <Inline space="space.200" alignBlock="center">
                <Box xcss={CLOCK}><Stack space="space.0"><Heading size={/^\d+$/.test(big) ? 'large' : 'small'}>{big}</Heading><Text size="small">{small}</Text></Stack></Box>
                <Box xcss={GROW}>
                  <Stack space="space.050">
                    <Inline space="space.100" alignBlock="center" shouldWrap>
                      <Lozenge appearance={statusAppearance(r.status)} isBold>{r.status}</Lozenge>
                      {r.whoItAffects && <SeverityLozenge severity={r.whoItAffects.overall} />}
                    </Inline>
                    <Text><Strong>{r.title}</Strong></Text>
                    <Text size="small">{r.reason.length > 220 ? `${r.reason.slice(0, 217)}…` : r.reason}</Text>
                    <Inline space="space.100">
                      <Button spacing="compact" onClick={() => setOpenId(r.id)}>Open</Button>
                      {!r.workItems.length && r.status === 'NEEDS OWNER' && <Button spacing="compact" appearance="primary" isDisabled={!project || Boolean(busy)} isLoading={busy === r.id} onClick={() => create(r)}>Create work item</Button>}
                    </Inline>
                  </Stack>
                </Box>
              </Inline>
            </Box>
          );
        })}
        {needs.length > 5 && <Inline><Button appearance="link" onClick={() => setView('needs')}>Show all {needs.length} in the table</Button></Inline>}
      </Stack>

      <Stack space="space.150">
        <Heading size="small">All rules</Heading>
        <Inline space="space.200" alignBlock="end" spread="space-between" shouldWrap>
          <ButtonGroup label="Filter rules">
            {VIEWS.map(([k, label, test]) => (
              <Button key={k} spacing="compact" isSelected={view === k} onClick={() => setView(k)}>{`${label} ${byTopic.filter(test).length}`}</Button>
            ))}
          </ButtonGroup>
          <Inline space="space.150" alignBlock="end" shouldWrap>
            {data.watchList.topics && (
              <Stack space="space.050">
                <Text size="small">Topic</Text>
                <Box xcss={TOPIC}><Select isClearable options={data.topics.filter((t) => data.rows.some((r) => r.topics.includes(t))).map((t) => ({ label: t, value: t }))} value={topic} onChange={setTopic} placeholder="All topics" /></Box>
              </Stack>
            )}
            <Stack space="space.050">
              <Text size="small">New work items go to</Text>
              <Box xcss={PICKER}><Select options={projectOptions} value={project} onChange={setProject} placeholder="Pick a project" /></Box>
            </Stack>
          </Inline>
        </Inline>
        {pending > 5 && <Text size="small"><Em>{pending} of {data.rows.length} rules still to read. Rule Watch reads two every five minutes, rules with dates ahead first; press Summarize this rule now to read one next.</Em></Text>}
        {shown.length
          ? <DynamicTable head={head} rows={rows} rowsPerPage={20} />
          : <SectionMessage><Text>{data.rows.length ? 'No rules match this filter.' : 'No rules yet. Press Sync now to fetch the last year of rules.'}</Text></SectionMessage>}
        <Text size="small"><Em>From the Federal Register ({source}). Status and severity come from the rule's dates and fixed rules, not AI. Summaries and who it affects are an AI reading of the rule's text, and every figure is checked word for word against it. A topic means its words appear in the rule; a person decides whether it applies to a client. Not legal advice.</Em></Text>
      </Stack>

      <Stack space="space.100">
        <Heading size="xsmall">Link an existing work item</Heading>
        <Inline space="space.100" alignBlock="end" shouldWrap>
          <Box xcss={PICKER}><Select options={ruleOptions} value={linkRule} onChange={setLinkRule} placeholder="Pick a rule" /></Box>
          <Box xcss={KEYFIELD}><Textfield key={`k${linkReset}`} onChange={(e) => setLinkKey(e.target.value)} placeholder="e.g. CMP-12" /></Box>
          <Button onClick={link} isDisabled={!linkRule || !linkKey || Boolean(busy)} isLoading={busy === 'link'}>Link</Button>
        </Inline>
      </Stack>

      <ModalTransition>
        {open && (
          <Modal onClose={() => { setOpenId(null); setNotice(null); }} width="x-large">
            <ModalHeader><ModalTitle>{open.title}</ModalTitle></ModalHeader>
            <ModalBody>
              <Stack space="space.150">
                {notice && (notice.error
                  ? <SectionMessage appearance="error"><Text>{notice.error}</Text></SectionMessage>
                  : <SectionMessage appearance="success"><Text>{notice.text} {notice.key && <Link href={`/browse/${notice.key}`} openNewTab>Open {notice.key}</Link>}</Text></SectionMessage>)}
                <RuleDetail row={open} actions={actions} tabsId={`detail-${open.id}`} />
              </Stack>
            </ModalBody>
            <ModalFooter>
              {!open.workItems.length && open.status !== 'COMMENT PERIOD CLOSED' && <Button isDisabled={!project || Boolean(busy)} isLoading={busy === open.id} onClick={() => create(open)}>Create work item</Button>}
              <Button appearance="primary" onClick={() => { setOpenId(null); setNotice(null); }}>Close</Button>
            </ModalFooter>
          </Modal>
        )}
      </ModalTransition>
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
