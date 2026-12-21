import test from 'node:test';
import assert from 'node:assert/strict';
import { withCourtStatus, federalParty, namesRule, namesOtherRule, refersToRule, isProcedural, citationForms, titlePhrase, searchQuery, acceptDocket, entryStage, caseStage, courtSummary, courtLine, courtTargets } from '../src/core/court.js';

test('search uses the title phrase and both citation forms', () => {
  assert.deepEqual(citationForms('91 FR 41234'), ['91 FR 41234', '91 Fed. Reg. 41234']);
  assert.equal(titlePhrase('Visas: Visa Bond Program'), 'Visas: Visa Bond Program');
  assert.equal(titlePhrase('Establishing a Fixed Time Period of Admission; Correction'), 'Establishing a Fixed Time Period of Admission');
  assert.equal(searchQuery({ title: 'Signatures on Immigration Benefit Requests', citation: '91 FR 100' }), '"Signatures on Immigration Benefit Requests" OR "91 FR 100" OR "91 Fed. Reg. 100"');
});

test('a docket must be filed after publication and name a federal party', () => {
  const rule = { publishedOn: '2026-07-17' };
  assert.ok(acceptDocket({ caseName: "Presidents' Alliance v. Department of Homeland Security", dateFiled: '2026-08-01' }, rule));
  assert.ok(!acceptDocket({ caseName: "Presidents' Alliance v. Department of Homeland Security", dateFiled: '2026-06-01' }, rule));
  assert.ok(!acceptDocket({ caseName: 'Smith v. Acme Corp.', dateFiled: '2026-08-01' }, rule));
});

test('stages come from the entry text: motions are not rulings, denials do not block', () => {
  assert.equal(entryStage('COMPLAINT against Department of Homeland Security filed by Plaintiffs.'), 'FILED');
  assert.equal(entryStage('MOTION for Preliminary Injunction by Plaintiffs'), 'MOTION');
  assert.equal(entryStage('ORDER granting 15 Motion for Preliminary Injunction; the effective date of the rule is postponed under 5 U.S.C. 705'), 'BLOCKED');
  assert.equal(entryStage('ORDER denying 15 Motion for Preliminary Injunction'), null);
  assert.equal(entryStage('MEMORANDUM AND ORDER on cross-motions for summary judgment. Plaintiffs\' motion is GRANTED and the rule is VACATED.'), 'VACATED');
  assert.equal(entryStage('MOTION to Vacate by Plaintiffs'), 'MOTION');
  assert.equal(entryStage('NOTICE OF APPEAL as to 40 Order by Defendants'), 'APPEAL');
  assert.equal(entryStage('[Proposed] Order granting preliminary injunction'), null);
});

test('the case keeps its most advanced stage and the entry that shows it', () => {
  const s = caseStage([
    { number: 1, date: '2026-08-01', description: 'COMPLAINT against DHS' },
    { number: 30, date: '2026-09-14', description: 'ORDER granting motion for preliminary injunction' },
    { number: 52, date: '2026-11-16', description: 'MEMORANDUM AND ORDER granting summary judgment; the rule is hereby VACATED' },
    { number: 55, date: '2026-11-20', description: 'NOTICE OF APPEAL by Defendants' },
  ]);
  assert.equal(s.stage, 'VACATED');
  assert.equal(s.entry, 52);
  assert.equal(caseStage([]).stage, 'FILED');
});

test('summary and line; targets skip proposals and recent checks', () => {
  const sum = courtSummary({ checkedAt: '2026-12-20T00:00:00Z', query: 'q', cases: [
    { caseName: 'A v. DHS', court: 'D. Mass.', dateFiled: '2026-08-01', stage: { stage: 'VACATED', date: '2026-11-16', text: 'rule is VACATED' } },
    { caseName: 'B v. DHS', court: 'N.D. Cal.', dateFiled: '2026-08-05', stage: { stage: 'FILED', date: null, text: null } },
  ] });
  assert.equal(sum.status, 'VACATED');
  assert.match(courtLine(sum), /^Vacated: A v\. DHS \(D\. Mass\., filed 2026-08-01\); latest key entry 2026-11-16: "rule is VACATED"; 2 cases found/);
  assert.match(courtLine(courtSummary({ checkedAt: '2026-12-20T00:00:00Z', query: 'q', cases: [] })), /^No lawsuit found/);
  const now = Date.parse('2026-12-20T00:00:00Z');
  const rules = [{ id: 'p', type: 'Proposed Rule' }, { id: 'a', type: 'Rule', publishedOn: '2026-01-01' }, { id: 'b', type: 'Rule', publishedOn: '2026-02-01' }, { id: 'c', type: 'Proclamation', publishedOn: '2026-03-01' }];
  const courts = { c: { checkedAt: '2026-12-19T00:00:00Z' } };
  assert.deepEqual(courtTargets(rules, courts, { a: 9, b: 2 }, now, 3, 5).map((r) => r.id), ['a', 'b']);
});

test('a vacatur or block overrides the date status and names the case; other stages do not', () => {
  const base = { status: 'IN EFFECT', reason: 'In force since 2026-09-15; no work item was opened.', owner: null };
  const court = { status: 'VACATED', cases: [{ caseName: "Presidents' Alliance v. DHS", court: 'D. Mass.', stage: { date: '2026-11-16' } }] };
  const r = withCourtStatus(base, court);
  assert.equal(r.status, 'VACATED BY COURT');
  assert.match(r.reason, /^A federal court vacated this rule on 2026-11-16 \(Presidents' Alliance v\. DHS, D\. Mass\.\)\. Automatic match/);
  assert.equal(withCourtStatus(base, { ...court, status: 'FILED' }).status, 'IN EFFECT');
  assert.equal(withCourtStatus(base, null), base);
});

// Real entries from Presidents' Alliance v. DHS, D. Mass. No. 1:26-cv-13799 (CourtListener docket 74661796).
const DOS = { title: 'Establishing a Fixed Time Period of Admission and an Extension of Stay Procedure for Nonimmigrant Academic Students, Exchange Visitors, and Representatives of Foreign Information Media', citation: '91 FR 44976', publishedOn: '2026-07-17' };
const E73 = "District Judge F. Dennis Saylor, IV: MEMORANDUM AND ORDER entered. For the foregoing reasons, and the reasons set forth in the Memorandum and Order on Motion for Preliminary Injunction dated September 14, 2026, plaintiffs' ; motion for summary judgment is GRANTED and defendants' motion for summary judgment is DENIED. The Final Rule, entitled Establishing a Fixed Time Period of Admission and an Extension of Stay Procedure for Nonimmigrant Academic Students, Exch ange Visitors, and Representatives of Foreign Information Media, 91 Fed. Reg. 44976 (July 17, 2026), is hereby VACATED pursuant to the Administrative Procedure Act, 5 U.S.C. § 706, on the ground that it is arbitrary, capricious, an abuse of discretion, and otherwise not in accordance with law. The Clerk is directed to enter final judgment in favor of plaintiff.So Ordered. (CAM)";
const E50 = "District Judge F. Dennis Saylor, IV: MEMORANDUM AND ORDER ON MOTION FOR PRELIMINARY INJUNCTION. Plaintiffs' motion for APA § 705 relief, a preliminary injunction, or, in the alternative, summary judgment, is GRANTED to the extent that it seeks to postpone the effective date of the Final Rule pursuant to the Administrative Procedure Act, 5 U.S.C. § 705. To the extent that plaintiffs seek vacatur of the Final Rule, summary judgment, or other relief, the motion is DENIED without prejudice to its renewal.(MMM)";
const E51 = 'District Judge F. Dennis Saylor, IV: PRELIMINARY INJUNCTION ORDER POSTPONING EFFECTIVE DATE OF FINAL RULE. (MMM)';

test('true rulings against the rule count', () => {
  assert.equal(entryStage(E73, DOS), 'VACATED');
  assert.equal(entryStage(E50, DOS), 'BLOCKED'); // § 705 postponement; the "seek vacatur ... DENIED" sentence does not make it a vacatur
  assert.equal(entryStage(E51, DOS), 'BLOCKED');
  assert.equal(entryStage('ORDER granting 15 Motion for Preliminary Injunction. Defendants are enjoined from implementing or enforcing the Final Rule pending further order.', DOS), 'BLOCKED');
  assert.equal(entryStage('OPINION AND ORDER: the regulation at 8 CFR 214.2 as amended by 91 FR 44976 is set aside. So ordered.', DOS), 'VACATED');
});

test('case management and non-rulings never count', () => {
  assert.equal(entryStage('ORDER granting motion to vacate scheduling conference', DOS), null);
  assert.equal(entryStage('ELECTRONIC ORDER vacating the hearing set for 10/2/2026', DOS), null);
  assert.equal(entryStage('ORDER granting joint motion to vacate the scheduling order', DOS), null);
  assert.equal(entryStage('ORDER granting joint motion to stay proceedings', DOS), null);
  assert.equal(entryStage('ORDER granting motion to stay the case pending appeal in No. 26-2112', DOS), null);
  assert.equal(entryStage('ORDER: this action is hereby stayed pending the decision in Doe v. DHS', DOS), null);
  assert.equal(entryStage('MOTION to Stay the Final Rule by Plaintiffs', DOS), 'MOTION');
  assert.equal(entryStage('[Proposed] Order granting preliminary injunction against the Final Rule', DOS), null);
  assert.equal(entryStage('ORDER denying 15 Motion for Preliminary Injunction against the Final Rule', DOS), null);
  assert.equal(entryStage('District Judge F. Dennis Saylor, IV: ELECTRONIC ORDER entered GRANTING 33 Motion for Leave to Appear Pro Hac Vice Added Ishan K. Bhabha.', DOS), null);
  assert.equal(entryStage('District Judge F. Dennis Saylor, IV: ELECTRONIC ORDER entered granting 63 MOTION for Extension of Time to 10/30/26 to File Motions for Summary Judgment.', DOS), null);
});

test('a ruling that does not name the rule is only possible, and never changes the status', () => {
  assert.equal(entryStage('ORDER granting 15 Motion for Temporary Restraining Order under Rule 65', DOS), 'POSSIBLE');
  assert.equal(refersToRule('under Local Rule 7.1 and Federal Rule 65(b)', DOS), false);
  assert.equal(refersToRule('the Final Rule is vacated', DOS), true);
  assert.equal(refersToRule('91 Fed Reg 44976 is set aside', {}), false);
  assert.equal(refersToRule('91 Fed Reg 44976 is set aside', DOS), true);
  const base = { status: 'IN EFFECT', reason: 'In force.' };
  assert.equal(withCourtStatus(base, { status: 'POSSIBLE', cases: [{ caseName: 'A v. DHS', stage: {} }] }).status, 'IN EFFECT');
  assert.ok(isProcedural('status conference set for 10/2/2026'));
});

test('the real docket ends at the vacatur entry', () => {
  const s = caseStage([
    { number: 50, date: '2026-09-14', description: E50 },
    { number: 51, date: '2026-09-14', description: E51 },
    { number: 53, date: '2026-09-30', description: 'NOTICE OF APPEAL as to 50 Memorandum & ORDER,, by Mullin Markwayne, United States Department of Homeland Security' },
    { number: 73, date: '2026-11-16', description: E73 },
    { number: 74, date: '2026-11-16', description: 'District Judge F. Dennis Saylor, IV: ORDER entered. JUDGMENT in favor of Plaintiffs. (CAM)' },
  ], DOS);
  assert.equal(s.stage, 'VACATED');
  assert.equal(s.entry, 73);
  assert.equal(s.date, '2026-11-16');
});

test('federal parties are matched by agency or role, not by name', () => {
  assert.ok(federalParty(["Presidents' Alliance on Higher Education and Immigration v. Department of Homeland Security"]));
  assert.ok(federalParty(['Doe v. Director of U.S. Citizenship and Immigration Services']));
  assert.ok(federalParty(['Acme v. Secretary of Labor']));
  assert.ok(federalParty(['Roe v. ICE']));
  assert.ok(!federalParty(['United States v. Smith']));
  assert.ok(!federalParty(['Doe v. Secretary of the Treasury']));
  assert.ok(!federalParty(['Ice v. Smith Holdings']));
  assert.ok(!federalParty(['Doe v. Noem']));
  assert.ok(acceptDocket({ caseName: 'Doe v. Noem', dateFiled: '2026-08-01', party: ['Kristi Noem', 'U.S. Department of Homeland Security'] }, DOS));
  assert.ok(!acceptDocket({ caseName: 'United States v. Smith', dateFiled: '2026-08-01' }, DOS));
});

test('a docket about another rule does not change this rule, even when its orders say "the Final Rule"', () => {
  const other = { title: 'Adjustment of Status to Lawful Permanent Resident; Changes to Procedures', citation: '91 FR 70001', publishedOn: '2026-06-01' };
  assert.ok(namesRule(E73, DOS));
  assert.ok(namesOtherRule(E73, other));
  assert.equal(entryStage(E73, other), 'POSSIBLE');
  const entries = [{ number: 51, date: '2026-09-14', description: E51 }, { number: 73, date: '2026-11-16', description: E73 }];
  assert.equal(caseStage(entries, other).stage, 'POSSIBLE');
  assert.equal(caseStage(entries, DOS).stage, 'VACATED');
  assert.equal(caseStage([{ number: 51, date: '2026-09-14', description: E51 }], other).stage, 'BLOCKED'); // nothing names any rule: the generic words count
});

test('real entries from an unrelated visa case (Castillo v. Rubio, N.D. Ill.) do not block a rule', () => {
  const pc = { title: 'Public Charge Ground of Inadmissibility', citation: '91 FR 45500' };
  assert.equal(entryStage("MINUTE entry before the Honorable Sharon Johnson Coleman: Plaintiffs' motion for leave to file their reply instanter 21 is granted. Enter Order. No appearance necessary on 10/20/2026. The Court considers Plaintiffs' motion for a temporary restraining order and preliminary injunction 2 fully briefed with no need for further briefing. The Court takes the motion under advisement. Mailed notice. (ym)", pc), null);
  assert.equal(entryStage('MEMORANDUM Opinion and Order: The Court issues a preliminary injunction directing the State Department to schedule a visa interview for Mr. Rivera Castillo at the U.S. Embassy in El Salvador within seven (7) days.', pc), null);
  assert.equal(entryStage('MINUTE entry before the Honorable Sharon Johnson Coleman: Pursuant to Federal Rule of Civil Procedure 41(a)(1)(A)(i), this case is dismissed without prejudice. Status hearing set for 11/10/2026 is stricken. Civil case terminated.', pc), 'DISMISSED');
  assert.equal(entryStage('MINUTE ORDER. The 47 Motion for Extension of Time is GRANTED. It is hereby ORDERED that Defendants shall file their response by 12/15/2026.', pc), null);
});

test('court cases become one graph document per docket, citing every watched rule, marked automatic', async () => {
  const { courtDocuments } = await import('../src/core/court.js');
  const c = { caseName: "Presidents' Alliance v. DHS", court: 'D. Mass.', docketNumber: '1:26-cv-13799', dateFiled: '2026-08-18', url: 'https://www.courtlistener.com/docket/74661796/x/', stage: { stage: 'VACATED', date: '2026-11-16', text: 'The Final Rule ... is hereby VACATED.' } };
  const a = { id: '2026-14439', title: 'Fixed Time Period of Admission', type: 'Rule', url: 'https://fr/a' };
  const b = { id: '2026-00321', title: 'Premium processing fees', type: 'Rule', url: 'https://fr/b' };
  const docs = courtDocuments([{ rule: a, court: { cases: [c] }, keys: ['KAN-4'] }, { rule: b, court: { cases: [c] } }, { rule: b, court: { cases: [] } }], { now: new Date('2026-12-21T04:00:00Z') });
  assert.equal(docs.length, 1);
  const d = docs[0];
  assert.equal(d.id, 'court-74661796');
  assert.match(d.description, /^Vacated · 2026-14439, 2026-00321 · automatic match$/);
  assert.match(d['atlassian:document'].content.text, /Automatic match from CourtListener/);
  assert.ok(d['atlassian:document'].labels.includes('fr-2026-14439'));
  assert.deepEqual(d.associations.set[0].values, ['KAN-4']);
});

test('a court record from the older matching rules no longer says vacated', async () => {
  const { currentCourt, courtTargets, withCourtStatus } = await import('../src/core/court.js');
  const old = { checkedAt: '2026-12-20T18:00:00Z', status: 'VACATED', label: 'Vacated', cases: [
    { caseName: 'A v. DHS', dateFiled: '2026-08-18', stage: { stage: 'VACATED', date: '2026-11-16', history: [{ stage: 'VACATED', date: '2026-11-16' }, { stage: 'APPEAL', date: '2026-11-30' }] } },
    { caseName: 'B v. DHS', dateFiled: '2026-09-01', stage: { stage: 'MOTION', date: '2026-09-02', history: [] } },
  ] };
  const c = currentCourt(old, '2026-12-21T05:28:00Z');
  assert.equal(c.status, 'POSSIBLE');
  assert.equal(c.stale, true);
  assert.deepEqual(c.cases[0].stage.history.map((h) => h.stage), ['APPEAL']);
  const a = withCourtStatus({ status: 'IN EFFECT', reason: 'x' }, c);
  assert.equal(a.status, 'IN EFFECT');
  // newer records are left alone
  const fresh = { ...old, checkedAt: '2026-12-21T06:00:00Z' };
  assert.equal(currentCourt(fresh, '2026-12-21T05:28:00Z'), fresh);
  assert.equal(currentCourt(old, '2026-12-20T12:00:00Z'), old);
  assert.equal(currentCourt({ ...old, version: 2 }).status, 'VACATED');
  assert.equal(currentCourt(null), null);
  // stale records are checked again first, even when checked recently
  const rules = [{ id: 'a', type: 'Rule' }, { id: 'b', type: 'Rule' }];
  const now = Date.parse('2026-12-21T07:00:00Z');
  const t = courtTargets(rules, { a: { checkedAt: '2026-12-21T06:30:00Z', version: 2 }, b: c }, { a: 9, b: 1 }, now);
  assert.deepEqual(t.map((r) => r.id), ['b']);
});
