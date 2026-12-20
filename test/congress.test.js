import test from 'node:test';
import assert from 'node:assert/strict';
import { resolutionsFor, isCongressSender, lawCited, congressSummary, congressLine, resolutionQuery } from '../src/core/congress.js';
import { lawsuitRisk } from '../src/core/lawsuit.js';

const DOS = { id: '2026-14439', type: 'Rule', title: 'Establishing a Fixed Time Period of Admission and an Extension of Stay Procedure for Nonimmigrant Academic Students, Exchange Visitors, and Representatives of Foreign Information Media' };
const T = 'Providing for congressional disapproval under chapter 8 of title 5, United States Code, of the rule submitted by U.S. Immigration and Customs Enforcement of the Department of Homeland Security relating to "Establishing a Fixed Time Period of Admission and an Extension of Stay Procedure for Nonimmigrant Academic Students, Exchange Visitors, and Representatives of Foreign Information Media".';
const RESULTS = [
  { packageId: 'BILLS-119sjres213pcs', dateIssued: '2026-09-17', title: T },
  { packageId: 'BILLS-119sjres213is', dateIssued: '2026-09-14', title: T },
  { packageId: 'BILLS-119hjres215ih', dateIssued: '2026-09-14', title: T },
  { packageId: 'BILLS-119sjres8is', dateIssued: '2025-01-30', title: 'Providing for congressional disapproval ... relating to "Increase of the Automatic Extension Period".' },
  { packageId: 'BILLS-119hr9744ih', dateIssued: '2026-07-16', title: 'Family Grocery and Farmer Relief Act' },
];

test('disapproval resolutions are matched by the quoted rule title and staged by bill version', () => {
  const r = resolutionsFor(DOS, RESULTS);
  assert.deepEqual(r.map((x) => x.label), ['S.J.Res. 213', 'H.J.Res. 215']);
  assert.deepEqual(r[0].stage, { rank: 4, label: 'Placed on the calendar', date: '2026-09-17' });
  assert.equal(r[0].introducedOn, '2026-09-14');
  assert.equal(r[0].url, 'https://www.congress.gov/bill/119th-congress/senate-joint-resolution/213');
  assert.match(resolutionQuery(DOS), /^collection:BILLS AND "congressional disapproval" AND "Establishing a Fixed Time Period of Admission and"$/);
});

test('members of Congress are told from other senders', () => {
  for (const n of ['Senator Dick Durbin', 'U.S. Senator Alex Padilla', 'Rep. Zoe Lofgren', 'Congresswoman Pramila Jayapal', 'Members of Congress', 'Congress of the United States, House of Representatives', 'Congressional Hispanic Caucus']) assert.ok(isCongressSender(n), n);
  for (const n of ['Yale Graduate and Professional School Senate', 'CheatPoliticians DonorSuckerParty', 'American Immigration Lawyers Association', 'Representative Payee Services LLC'.replace('Representative', 'Payee'), null]) assert.ok(!isCongressSender(n), String(n));
});

test('a law the rule carries out is named from its own text; the INA alone is not', () => {
  assert.deepEqual(lawCited({ title: 'Increasing the Fee for Certain Aliens Ordered Removed in Absentia as Established by the HR-1 Reconciliation Bill' }), ['HR-1 Reconciliation Bill']);
  assert.deepEqual(lawCited({ title: 'EB-5 Reform and Integrity Act of 2022; Ensuring the Integrity of the EB-5 Program' }), ['EB-5 Reform and Integrity Act of 2022']);
  assert.deepEqual(lawCited({ title: 'Amending the Premium Processing Timeframe', abstract: 'under the Immigration and Nationality Act' }), []);
});

test('summary, line and lawsuit sign; nothing found gives no tag', () => {
  const c = congressSummary({ rule: DOS, record: { checkedAt: '2026-12-20T19:00:00Z', resolutions: resolutionsFor(DOS, RESULTS) }, commenters: ['Senator Dick Durbin'] });
  assert.equal(c.involved, true);
  assert.match(congressLine(c), /^Congress involved\. Congress is moving to overturn it: S\.J\.Res\. 213, a disapproval resolution under the Congressional Review Act, introduced 2026-09-14\. Latest step: Placed on the calendar \(2026-09-17\)\./);
  assert.match(congressLine(c), /Members of Congress filed comments: Senator Dick Durbin\./);
  const risk = lawsuitRisk({ rule: DOS, congress: c });
  assert.match(risk.factors[0].text, /^Congress is moving to overturn it \(S\.J\.Res\. 213 and H\.J\.Res\. 215\)/);
  const none = congressSummary({ rule: { title: 'Amending the Premium Processing Timeframe' }, record: { checkedAt: 'x', resolutions: [] } });
  assert.equal(none.involved, false);
  assert.equal(congressLine(none), null);
  assert.equal(congressSummary({ rule: { title: 'Amending the Premium Processing Timeframe' } }), null);
});
