import React from 'react';
import {
  Box, Button, Inline, Link, Lozenge, Spinner, Stack, Strong, Tab, TabList, TabPanel, Tabs, Tag, TagGroup, Text, Em, Tooltip, UserPicker, xcss,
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

// A queued note ("Reading this rule. Queued: about 10 minutes.") is the best spinner text; any other
// note is shown as text instead, so the spinner never repeats it.
const queuedNote = (note) => (note && /^(Reading|Sampling|Checking|Waiting)/.test(note) ? note : null);
const Note = ({ text }) => (text ? <Text size="small"><Em>{text}</Em></Text> : null);

// One action under a tab: a spinner while queued, otherwise the button.
function Action({ actions, kind, id, label, waitText, onClick, ai = true }) {
  if (!actions) return null;
  if (actions.waiting(kind, id)) return <Waiting text={waitText} aiLimited={ai && actions.aiLimited && !/^Waiting/.test(waitText)} />;
  return <Inline><Button spacing="compact" isDisabled={Boolean(actions.busy)} isLoading={actions.busy === `${kind[0]}${id}`} onClick={onClick}>{label}</Button></Inline>;
}

const FACTS = xcss({ paddingBlockEnd: 'space.100' });
const PICKER = xcss({ width: '260px' });

// Each linked work item, with who owns it and a way to change that without leaving the dialog.
function Owners({ row, actions }) {
  return (
    <Stack space="space.100">
      {row.workItems.map((w) => (
        <Inline key={w.key} space="space.100" alignBlock="center" shouldWrap>
          <Text><Strong><Link href={`/browse/${w.key}`} openNewTab>{w.key}</Link></Strong> {w.status} · {w.assignee ? `owned by ${w.assignee}` : 'no owner yet'}</Text>
          {!w.assignee && <Button spacing="compact" appearance="primary" isDisabled={Boolean(actions.busy)} isLoading={actions.busy === `a${w.key}`} onClick={() => actions.assign(w.key, 'me')}>Assign to me</Button>}
          <Box xcss={PICKER}><UserPicker name={`assignee-${w.key}`} label="" placeholder={w.assignee ? 'Reassign to…' : 'Or assign to…'} onChange={(u) => u?.id && actions.assign(w.key, u.id)} /></Box>
        </Inline>
      ))}
    </Stack>
  );
}
const STEP = xcss({ borderLeftWidth: 'border.width.outline', borderLeftStyle: 'solid', borderLeftColor: 'color.border', paddingInlineStart: 'space.100', paddingInlineEnd: 'space.050' });
const NOW_STEP = xcss({ borderLeftWidth: 'border.width.outline', borderLeftStyle: 'solid', borderLeftColor: 'color.border.brand', paddingInlineStart: 'space.100', paddingInlineEnd: 'space.050' });

// The rule's dated events left to right, today marked where it falls. Events from automatic
// matches (courts, Congress) carry an asterisk and say so on hover.
export function Timeline({ events }) {
  if (!events?.length) return null;
  const auto = events.some((e) => e.note && /Automatic/.test(e.note));
  return (
    <Stack space="space.075">
      <Inline space="space.100" alignBlock="start" shouldWrap>
        {events.map((e) => {
          const label = e.url ? <Link href={e.url} openNewTab>{e.label}</Link> : e.label;
          const body = (
            <Box xcss={e.today ? NOW_STEP : STEP}>
              <Stack space="space.0">
                <Text size="small">{e.date}</Text>
                {e.today ? <Lozenge appearance="inprogress">Today</Lozenge> : <Text size="small"><Strong>{label}{e.note && /Automatic/.test(e.note) ? ' *' : ''}</Strong></Text>}
              </Stack>
            </Box>
          );
          return e.note ? <Tooltip key={`${e.date}${e.label}`} content={e.note}>{body}</Tooltip> : <React.Fragment key={`${e.date}${e.label}`}>{body}</React.Fragment>;
        })}
      </Inline>
      {auto && <Text size="small"><Em>* Automatic match from court dockets or Congress records: check the source.</Em></Text>}
    </Stack>
  );
}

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
          <Text size="small">{kindOf(r)}, published {r.publishedOn}.{'\u00a0'}<Link href={r.url} openNewTab>Read it on the Federal Register</Link></Text>
          {!inPanel && r.workItems?.length > 0 && (actions?.assign ? <Owners row={r} actions={actions} /> : <Text size="small">Work item: {r.workItems.map((w, i) => <React.Fragment key={w.key}>{i ? ', ' : ''}<Link href={`/browse/${w.key}`}>{w.key}</Link> ({w.status})</React.Fragment>)}{r.owner ? `, owned by ${r.owner}` : ', no owner yet'}</Text>)}
          <Topics row={r} />
        </Stack>
      </Box>
      <Timeline events={r.timeline} />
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
                : !(actions?.waiting('impact', r.id)) && <Text><Em>{r.notes?.read || 'Not read yet.'}</Em></Text>}
              {r.lawsuitRisk ? <LawsuitCard risk={r.lawsuitRisk} /> : <Note text={r.notes?.lawsuit} />}
              <Action actions={actions} kind="impact" id={r.id} label={r.whoItAffects ? 'Read the rule again' : 'Summarize this rule now'}
                waitText={queuedNote(r.notes?.read) || 'Reading this rule: about five minutes.'} onClick={() => actions.refreshImpact(r)} />
            </Stack>
          </Box>
        </TabPanel>
        <TabPanel>
          <Box paddingBlock="space.150">
            <Stack space="space.200">
              {comments > 0 || r.finalizedAs || r.fromProposal
                ? <PulseCard row={r} hideQueued={Boolean(actions?.waiting('pulse', pulseRule))} />
                : <Text><Em>{r.notes?.comments || 'No public comments on Regulations.gov for this rule.'}</Em></Text>}
              {actions?.pulseEnabled && comments > 0 && (
                <Action actions={actions} kind="pulse" id={pulseRule} label={r.pulse ? 'Read public comments again' : 'Read public comments'}
                  waitText={queuedNote(r.notes?.comments) || 'Sampling the public comments: about five minutes.'} onClick={() => actions.refreshPulse(r)} />
              )}
            </Stack>
          </Box>
        </TabPanel>
        <TabPanel>
          <Box paddingBlock="space.150">
            <Stack space="space.200">
              {r.court
                ? <CourtCard court={r.court} />
                : !(actions?.waiting('court', r.id)) && <Text><Em>{r.notes?.court || 'Federal courts not checked yet.'}</Em></Text>}
              {r.congress?.involved ? <CongressCard congress={r.congress} /> : <Note text={r.notes?.congress} />}
              {actions?.courtEnabled && r.type !== 'Proposed Rule' && (
                <Action actions={actions} kind="court" id={r.id} ai={false} label={r.court ? 'Check courts and Congress again' : 'Check courts and Congress now'}
                  waitText={queuedNote(r.notes?.court) || 'Checking federal courts and Congress: about five minutes.'} onClick={() => actions.refreshCourt(r)} />
              )}
            </Stack>
          </Box>
        </TabPanel>
      </Tabs>
    </Stack>
  );
}
