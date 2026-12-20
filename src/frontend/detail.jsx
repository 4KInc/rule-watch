import React from 'react';
import {
  Box, Button, Inline, Link, Lozenge, Spinner, Stack, Strong, Tab, TabList, TabPanel, Tabs, Tag, TagGroup, Text, Em, xcss,
} from '@forge/react';
import { statusAppearance, dueText } from './shared.js';
import { ImpactCard } from './impact.jsx';
import { LawsuitCard } from './lawsuit.jsx';
import { CourtCard } from './court.jsx';
import { CongressCard, CongressTag } from './congress.jsx';
import { PulseCard } from './pulse.jsx';

export const kindOf = (r) => `${r.agencies.join(', ') || 'Other agency'} ${r.type === 'Proposed Rule' ? 'proposed rule' : r.type === 'Rule' ? 'final rule' : r.type.toLowerCase()}`;

// A spinner with what is happening, shown in place of a button until the background job is done.
export function Waiting({ text, aiLimited }) {
  return (
    <Inline space="space.075" alignBlock="center" shouldWrap>
      <Spinner size="small" label="Waiting for the background job" />
      <Text size="small">{text} The page updates by itself.{aiLimited ? ' The hourly AI limit was reached, so it may wait until the next hour.' : ''}</Text>
    </Inline>
  );
}

export function Topics({ row }) {
  if (!row.topics.length && !row.congress?.involved) return null;
  return (
    <Inline space="space.050" alignBlock="center" shouldWrap>
      {row.topics.length > 0 && <TagGroup>{row.topics.map((t) => <Tag key={t} text={t} />)}</TagGroup>}
      <CongressTag congress={row.congress} />
    </Inline>
  );
}

// One action under a tab: a spinner while queued, otherwise the button.
function Action({ actions, kind, id, label, waitText, onClick, ai = true }) {
  if (!actions) return null;
  if (actions.waiting(kind, id)) return <Waiting text={waitText} aiLimited={ai && actions.aiLimited} />;
  return <Inline><Button spacing="compact" isDisabled={Boolean(actions.busy)} isLoading={actions.busy === `${kind[0]}${id}`} onClick={onClick}>{label}</Button></Inline>;
}

const FACTS = xcss({ paddingBlockEnd: 'space.100' });

// Everything Rule Watch knows about one rule: the facts, then three tabs. Used in the page's
// detail dialog and in the work item panel. actions is optional (the panel is read-only).
export function RuleDetail({ row: r, actions, tabsId, inPanel = false }) {
  const pulseRule = r.fromProposal ? r.fromProposal.id : r.id;
  const comments = r.pulse ? r.pulse.totalComments : r.commentsCount;
  return (
    <Stack space="space.150">
      <Box xcss={FACTS}>
        <Stack space="space.075">
          {inPanel && <Text><Strong>{r.title}</Strong></Text>}
          <Inline space="space.100" alignBlock="center" shouldWrap>
            <Lozenge appearance={statusAppearance(r.status)} isBold>{r.status}</Lozenge>
            {r.keyDate && <Text><Strong>{r.keyDate.kind} {r.keyDate.date}</Strong>, {dueText(r.daysLeft)}</Text>}
          </Inline>
          <Text size="small">{r.reason}</Text>
          <Text size="small">{kindOf(r)}, published {r.publishedOn}. <Link href={r.url} openNewTab>Read it on the Federal Register</Link></Text>
          {!inPanel && r.workItems?.length > 0 && <Text size="small">Work item: {r.workItems.map((w, i) => <React.Fragment key={w.key}>{i ? ', ' : ''}<Link href={`/browse/${w.key}`}>{w.key}</Link> ({w.status})</React.Fragment>)}{r.owner ? `, owned by ${r.owner}` : ', no owner yet'}</Text>}
          <Topics row={r} />
        </Stack>
      </Box>
      <Tabs id={tabsId}>
        <TabList>
          <Tab>Who it affects</Tab>
          <Tab>{comments > 0 ? `Public comments (${Number(comments).toLocaleString('en-US')})` : 'Public comments'}</Tab>
          <Tab>Courts and Congress</Tab>
        </TabList>
        <TabPanel>
          <Box paddingBlock="space.150">
            <Stack space="space.200">
              {r.whoItAffects
                ? <ImpactCard impact={r.whoItAffects} />
                : <Text><Em>{r.readRefused ? "Atlassian's AI content filter declined to read this rule. Rule Watch tries again in a week; the Federal Register link has the full text." : 'Not read yet. Rule Watch reads rules in the background, two every five minutes.'}</Em></Text>}
              <LawsuitCard risk={r.lawsuitRisk} />
              <Action actions={actions} kind="impact" id={r.id} label={r.whoItAffects ? 'Read the rule again' : 'Summarize this rule now'}
                waitText="Reading this rule: about five minutes." onClick={() => actions.refreshImpact(r)} />
            </Stack>
          </Box>
        </TabPanel>
        <TabPanel>
          <Box paddingBlock="space.150">
            <Stack space="space.200">
              {comments > 0 || r.finalizedAs || r.fromProposal
                ? <PulseCard row={r} />
                : <Text><Em>No public comments on Regulations.gov for this rule.</Em></Text>}
              {actions?.pulseEnabled && comments > 0 && (
                <Action actions={actions} kind="pulse" id={pulseRule} label={r.pulse ? 'Refresh comment pulse' : 'Run comment pulse'}
                  waitText="Reading a sample of public comments." onClick={() => actions.refreshPulse(r)} />
              )}
            </Stack>
          </Box>
        </TabPanel>
        <TabPanel>
          <Box paddingBlock="space.150">
            <Stack space="space.200">
              {r.type === 'Proposed Rule'
                ? <Text><Em>Not final yet, so nothing to challenge in court. Lawsuit risk on the first tab says how likely a challenge is if it is finalized as proposed.</Em></Text>
                : (r.court ? <CourtCard court={r.court} /> : <Text><Em>Federal courts not checked yet.</Em></Text>)}
              {r.congress?.involved
                ? <CongressCard congress={r.congress} />
                : <Text size="small">No sign of Congress acting on this rule: no disapproval resolution names it, and no member of Congress commented.</Text>}
              {actions?.courtEnabled && r.type !== 'Proposed Rule' && (
                <Action actions={actions} kind="court" id={r.id} ai={false} label={r.court ? 'Check courts and Congress again' : 'Check courts and Congress now'}
                  waitText="Checking federal courts and Congress: about five minutes." onClick={() => actions.refreshCourt(r)} />
              )}
            </Stack>
          </Box>
        </TabPanel>
      </Tabs>
    </Stack>
  );
}
