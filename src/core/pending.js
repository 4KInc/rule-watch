// What each part of a rule's card is waiting for, in words. Every empty or partial section says
// what is pending, why, and roughly when it fills, so nothing on the page is blank. Pure: the
// caller passes the queues (rule ids, oldest request first), when the hourly AI limit was last
// hit, and which keys are set.

const HOUR = 60 * 60 * 1000;
const hhmm = (ms) => new Date(ms).toISOString().slice(11, 16);

// The background job runs every five minutes: two readings, one comment pulse and one court
// check per run. A requested item waits for the ones ahead of it.
export function queueText(position, perRun) {
  const minutes = 5 * Math.ceil((position + 1) / perRun);
  return `Queued${position > 0 ? `, ${position} ahead of it` : ''}: about ${minutes} minutes.`;
}

// Forge LLM allows about $1 of AI an hour for a free app; when it is used up, AI work resumes at
// the top of the next hour.
export function aiWait(aiLimitedAt, now) {
  if (!aiLimitedAt || now - aiLimitedAt >= HOUR) return null;
  const resume = Math.floor(aiLimitedAt / HOUR) * HOUR + HOUR;
  return `Waiting for the hourly AI limit; resumes at ${hhmm(resume)} UTC.`;
}

export function sectionNotes({ row, queues = {}, aiLimitedAt = null, now = Date.now(), pulseEnabled = false, courtEnabled = false }) {
  const q = { impact: queues.impact || [], pulse: queues.pulse || [], court: queues.court || [] };
  const ai = aiWait(aiLimitedAt, now);
  const proposal = row.type === 'Proposed Rule';
  const presidential = Boolean(row.presidential) || /presidential/i.test(row.type || '');
  const notes = { read: null, comments: null, court: null, congress: null, lawsuit: null };

  if (!row.whoItAffects) {
    const pos = q.impact.indexOf(row.id);
    if (row.readRefused) notes.read = "Atlassian's AI content filter declined to read this rule. Rule Watch tries again in a week; the Federal Register link has the full text.";
    else if (ai) notes.read = `${ai}${pos >= 0 ? ' This rule is queued and reads first when it resumes.' : ''}`;
    else if (pos >= 0) notes.read = `Reading this rule. ${queueText(pos, 2)}`;
    else notes.read = 'Not read yet. Rule Watch reads two rules every five minutes, rules with dates ahead first. Press "Summarize this rule now" to read this one next.';
  }

  if (!row.lawsuitRisk) notes.lawsuit = 'Lawsuit risk is rated once the rule has been read: it needs who the rule affects.';

  const comments = row.pulse ? row.pulse.totalComments : row.commentsCount;
  const pulseRule = row.fromProposal ? row.fromProposal.id : row.id;
  if (comments > 0 && !row.pulse) {
    const pos = q.pulse.indexOf(pulseRule);
    if (!pulseEnabled) notes.comments = 'Reading the comments needs a Regulations.gov API key (see Get started).';
    else if (ai && pos >= 0) notes.comments = `${ai} This comment pulse is queued and runs first when it resumes.`;
    else if (pos >= 0) notes.comments = `Sampling the public comments. ${queueText(pos, 1)}`;
    else notes.comments = 'Not sampled yet. One comment pulse runs every five minutes, open comment periods first. Press "Run comment pulse" to run this one next.';
  } else if (!(comments > 0) && !row.finalizedAs && !row.fromProposal) {
    if (presidential) notes.comments = 'Presidential documents are not open for public comment.';
    else if (!proposal) notes.comments = 'Final rules take no new comments. No earlier proposal was found for this rule, so there are no comments to show.';
    else if (comments === 0) notes.comments = 'No public comments on Regulations.gov for this proposal yet.';
    else notes.comments = 'This proposal has no Regulations.gov docket, so there are no public comments to read.';
  }

  if (proposal) {
    notes.court = 'Not final yet, so nothing to challenge in court. Lawsuit risk says how likely a challenge is if it is finalized as proposed.';
  } else if (!row.court) {
    const pos = q.court.indexOf(row.id);
    if (!courtEnabled) notes.court = 'Court status needs a CourtListener token (see Get started).';
    else if (pos >= 0) notes.court = `Checking federal courts and Congress. ${queueText(pos, 1)}`;
    else notes.court = 'Federal courts not checked yet. One final rule is checked every 15 minutes, highest lawsuit risk first. Press "Check courts and Congress now" to check this one next.';
  }

  if (!row.congress) {
    notes.congress = proposal
      ? 'Congress can only overturn a final rule. Members of Congress who comment on this proposal appear here after the comment pulse.'
      : 'Congress not checked yet. It is checked with the courts, every few days for each final rule.';
  } else if (!row.congress.involved) {
    notes.congress = `No sign of Congress acting on this rule (checked ${String(row.congress.checkedAt || '').slice(0, 10) || 'recently'}): no disapproval resolution names it, and no member of Congress commented.`;
  }
  return notes;
}
