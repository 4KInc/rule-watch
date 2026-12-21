<p align="center"><img src="assets/icon.png" width="72" alt="Rule Watch icon"></p>

# Rule Watch

**Every new immigration rule gets a deadline and a checkable owner: the Jira work item that answers it, and that item's assignee.**

Rule Watch is a Forge app for Jira, built first for immigration law firms. In one year the Federal Register carried a proposal to end the H-1B 60-day grace period, a new H-1B petition fee, OPT fees, a PERM overhaul, higher prevailing wages, the end of automatic EAD extensions and H-1B entry proclamations. Each one changes what a firm must tell its clients, and by when.

Every day Rule Watch pulls those documents from the Federal Register, works out each one's key date and status in plain code, tags it with the visa topics it mentions, and ties it to the Jira work item that answers it. For proposals it also reads what the public told the agency on Regulations.gov: how many comments, an AI estimate of how many support, oppose or are neutral, the main reasons on each side, the comments worth reading first, and whether the proposal has since become a final rule. The rules also go into Teamwork Graph, so Rovo Search, Rovo Chat and a Rovo agent can find them and quote their dates.

Immigration firms come first. Other firms (employment, securities, banking, competition, trade, health, environment) use the same engine with the **Pick agencies** watch list.

**Install:** [Install on your Jira site](https://developer.atlassian.com/console/install/fec4e947-5aa6-4717-a9ad-cf1c52496697?signature=AYABeLZ8bl8caC2BpyV%2BJCDwDRcAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBdZRwn1xBV9D%2BEsQ7VQdJlAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDJN3RU4Gr8%2FZV25mugIBEIA7DzAZhMhPx4xXCdTJQM9ylPQJIY%2BsVdFusofC2Jk7dT5fJBBiDWZgKla%2FoCf110gPeXXIRmH%2BW7pa9OwAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgEJoFHgcrQL44Ht1O06pNpUAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMqsIP9tOKOCgnTPk3AgEQgDvvodPQsoibc2J1CQn4diKYjMgu5kL4tT7fineYLA928w7%2Fb66ZWGClhdZ9XNbIDiXxxbHRRwGMiE9bmgAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAXA%2FiMfbm14HqRctalLoF7oAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAwpVMGvulJCIQqRKhMCARCAOxcIW8ubs55tMWktWVcD5tc7W8IsOv1%2F%2BaQVk99s66u8QU9Wr5%2BPR9JbtPKPxgy8NLMJTg5CIc7ZymB6AgAAAAAMAAAQAAAAAAAAAAAAAAAAAOPavfp1qEOgfbiYxpoN40z%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADKhDiEW58%2FKJeEgd49OPMYtnQnz0oV5OL0Sv2qwgy%2Bt4vDkNUaPr956mSGJkAlbXbXbFyMlW39TBy%2B2JPeYuQHk4w4%3D&product=jira)
**Video:** [Rule Watch demo (4:56)](https://youtu.be/iUBclsRE1Xo) · **Category:** Apps for Business Teams (Codegeist 2026)

![The top of the Rule Watch page on the dev site: "4 rules need you", most urgent first. The EB-5 fee rule is 21 days past its effective date with its work item CLSD-23 still open (OVERDUE, High); the rule ending duration of status was vacated by a federal court on 2026-11-16 (VACATED BY COURT, Severe), with the case named; the PERM proposal has 29 days of comments left and CLSD-22 has no assignee; the wage rule takes effect in 50 days and has no work item, with a Create work item button](docs/images/rules-page.png)

Below it, every rule in one table, with filter buttons (All, Needs you, Open for comment, In court or Congress, Final rules). Click a rule to open everything Rule Watch knows about it.

![The rules table filtered to Needs you: each rule with its one-line AI summary and topics, who it affects (severity, main group, lawsuit risk, court), key date, status and work item. The duration-of-status rule shows Severe, In court: Vacated, VACATED BY COURT and a Congress moving to overturn tag; the PERM proposal and the wage rule show 55% of comments oppose](docs/images/rules-table.png)

## At a glance

| | |
|---|---|
| **Who it is for** | Immigration law firms and in-house immigration teams first. Any other law firm or compliance team through **Pick agencies**: up to 8 of 25 agencies, for example Labor, EEOC and NLRB for employment; SEC, CFTC, CFPB and OCC for securities and banking; FTC and FCC; Commerce, BIS and OFAC for trade; EPA, FDA and HHS |
| **The question it answers** | "Which new rules bite soon, which visa types do they touch, and who at the firm owns each one?" Not a feed or a newsletter: each rule's status comes from the Jira work that answers it |
| **What it watches (immigration)** | DHS and USCIS rules (8 CFR), Labor's H-1B wage and PERM rules (20 CFR 655, 656), State Department visa rules (22 CFR 41, 42, 62), and presidential proclamations and orders on entry and visas. Final and proposed rules, one year back |
| **Summary** | Rules run to dozens of pages. Each one gets a plain-English summary of up to 3 sentences: what it does and what changes in practice. AI-written from the rule's full text and labelled as such, with the Federal Register link beside it |
| **Who it affects** | Who each rule affects and how much: up to 5 affected groups (H-1B workers between jobs, H-4 spouses, F-1 students on OPT, employers...), what changes for each, and the agency's own figures quoted from the rule. The groups are an AI reading of the rule's full text; the **severity is not AI**: it comes from a fixed table by effect, and every figure is checked word for word against the rule |
| **Public comments** | For each proposal with comments: the count (fact, from Regulations.gov), support / oppose / neutral and the main reasons (AI estimate on a sample of 40, labelled as one), which organizations commented and what they asked, comments to read first, and the final rule it became, if any. The same findings are posted to the rule's Jira work item as an internal note |
| **Lawsuit risk** | Low, Elevated or High, from the same signs on every rule, weighed by plain code: how severe the effects are, whether organizations are burdened, well-known organizations commenting and opposing, how many comments oppose, comment volume, Congress moving against it, and interim final rules. Each reason is given in plain words; it is a prompt to look closer, not a probability |
| **Congress** | A **Congress involved** tag, from public records, not AI: Congressional Review Act disapproval resolutions that name the rule (from GovInfo, with their latest step and a Congress.gov link), members of Congress who filed comments, and a law the rule carries out |
| **Rule PDF on the work item** | The rule's official Federal Register PDF, as printed (from govinfo.gov), is attached to each linked work item, so the team reads the rule where they work |
| **Court status** | For final rules: lawsuits found on CourtListener's federal dockets, and the stage their entries show (filed, motion pending, blocked, vacated, dismissed, on appeal). A block or vacatur changes the rule's status to BLOCKED BY COURT or VACATED BY COURT, with the case named |
| **Timeline** | At the top of every rule: its dated events in order (proposed, comments close, finalized, effective, lawsuit filed, postponed, appealed, vacated, resolutions in Congress) with today marked. For duration of status: published 2026-07-17, postponed by the court 2026-09-14, effective 2026-09-15, vacated 2026-11-16 |
| **Work items** | From the rule's own dialog: **Create work item**, **Assign to me** (or pick a person), open it: 3 clicks. Or automatic: with **auto-create** on, each new rule on the topics you pick gets an unassigned work item in your default project. It still shows NEEDS OWNER until someone is assigned |
| **When something changes** | When a rule is finalized, its comments close, a court blocks or vacates it, or a resolution in Congress is introduced or moves, the work item's Key findings note gets a dated *What changed* line and the assignee is @-mentioned once, so Jira notifies them |
| **How each AI result was made** | Under every summary, reading and comment estimate: the model, the prompt version, the number of calls, the SHA-256 of exactly what was sent, and when |
| **What a person still decides** | Whether a rule affects a client and what to do. An attorney writes that in the work item; Rule Watch tracks the date, the topics and the owner. It is not legal advice |
| **Data** | Real documents from the Federal Register API, refreshed daily. No sample data in the app |
| **Who decides the status** | Plain code, from the rule's published dates and the linked work item. AI explains; it never sets a date or a status |
| **Who owns a rule** | The assignee of its Jira work item, and nobody else. No work item or no assignee means **NEEDS OWNER** |
| **Where it runs** | Entirely on Atlassian (Forge). No server of ours. Outside calls go only to two public government APIs, the Federal Register and Regulations.gov, to CourtListener for public court dockets, and to govinfo.gov for each rule's official PDF and its disapproval-resolution search; the summaries, who-it-affects reading and comment labels come from an Atlassian-hosted model (Forge LLM) |

![The duration-of-status rule's dialog: VACATED BY COURT with the case named, then its timeline in order: published 2026-07-17, lawsuit filed 2026-08-18, S.J.Res. 213 and H.J.Res. 215 introduced 2026-09-14, effective 2026-09-15, S.J.Res. 213 placed on the calendar 2026-09-17, vacated by court 2026-11-16, and today. Events from court dockets or Congress records carry an asterisk: automatic match, check the source](docs/images/timeline.png)

## The problem

People on H-1B, H-4, F-1 and OPT, and the green-card queue, live by these rules, and the firms that represent them have to keep up. A rule can be proposed, open for comment, made final and in force within months, and it may arrive as a DHS rule, a Labor rule, a State Department rule or a presidential proclamation. Today a firm tracks that with email alerts, a spreadsheet and memory, kept apart from the work that answers each rule: client alerts, comment letters, filing before a fee takes effect. When it slips, a deadline passes and nobody at the firm owned it.

Rule Watch puts each rule next to the work that answers it, so "is anyone on this?" has a checkable answer.

**Where to find each rule from the last year in the Federal Register** (all on the page today):

| What people call it | Federal Register document | Key date in Rule Watch |
|---|---|---|
| PERM overhaul | Proposed rule 2026-23370, *Modernizing the Labor Market Test… PERM* | Comments close 2027-01-19 |
| Higher prevailing wages (H-1B, PERM) | Final rule 2026-25225, *Improving Wage Protections…* | Effective 2027-02-09 |
| Premium processing timeframe | Proposed rule 2026-25482 | Comments close 2027-02-16 |
| End of the H-1B 60-day grace period | Proposed rule 2026-18631 | Comments closed 2026-11-10 |
| H-1B petition fee | Proposed rule 2026-17324 (and its correction) | Comments closed |
| H-1B entry restriction | Proclamation 2026-19554 | No date in the Federal Register metadata; read the text |
| OPT fees | Proposed rule 2026-20660 | Comments closed 2026-11-09 |
| Fixed admission period for F and J (duration of status) | Final rule 2026-14439 | Vacated by a federal court on 2026-11-16 (it took effect 2026-09-15) |
| No more automatic EAD extensions | Final rule 2026-20955 | In effect since 2026-10-14 |

## How it differs from what firms use today

Compared by kind of tool, not by product. "Rule Watch" means what the app does today; the other columns describe what each kind of tool typically gives a firm on its own.

| | Federal Register email alerts | Law-firm newsletters and client alerts | Spreadsheet tracker | Commercial regulatory-change tools | Rule Watch |
|---|---|---|---|---|---|
| New rules arrive by themselves | Yes | Yes, chosen by the author | No, someone adds them | Yes | Yes, daily from the Federal Register |
| One owned work item per rule, in the firm's own Jira | No | No | A row with a name typed in | Usually in the tool's own task list | Yes: create or link, assign, 3 clicks from the rule |
| Status worked out from the work item and the rule's dates | No | No | By hand | Varies | Yes: overdue, at risk, needs owner, done |
| Who it affects, with figures checked against the rule text | No | In prose, when covered | No | Varies; often a summary | AI reading; every figure must appear word for word in the rule, else it is dropped |
| Public comments: sampled stances and which organizations commented | No | Sometimes, in prose | No | Rarely | AI estimate from 40 comments, with each label checkable at its link |
| Proposal linked to its final rule | No | When written up | By hand | Varies | Yes, by Regulation Identifier Number |
| Court and Congress status after the rule is final | No | When covered | By hand | Varies | Automatic matches from CourtListener and GovInfo, marked to check |
| Search and ask in Rovo, alongside the firm's other Atlassian work | No | No | No | No | Yes: Teamwork Graph connector, Rovo agent and MCP tools |

## A rule, start to finish

Take the PERM proposal from the page above, published by the Department of Labor on 2026-11-17.

1. **Fetched.** The daily sync finds it because it amends 20 CFR 656, the PERM rules. It comes with its agency, type, dates, summary and source link.
2. **Dated.** It is a proposed rule, so its key date is the comment deadline: **2027-01-19**.
3. **Tagged.** Its title and summary mention labor certification and prevailing wages, so it gets the topics **PERM / green card** and **Wages**. A topic is a word match, not a claim about any client.
4. **Read.** A background job reads its full text: a three-sentence AI summary (employers lose the Schedule A exemption, must run stronger recruitment and show a longer look-back at layoffs) and its who-it-affects reading, **Moderate**: employers filing PERM, Schedule A employers and the workers they sponsor face a longer process.
5. **Flagged.** With no work item it shows **NEEDS OWNER**: "No work item yet; comments close in 31 days."
6. **Owned.** One click on **Create work item** made CLSD-22 (with auto-create on, a new rule gets its work item at the next daily sync), due 2027-01-19, labelled `rw-perm-green-card` and `rw-wages`, with the summary and source in the description. Once an attorney is assigned, the owner column shows them; within 30 days of the deadline an open item turns **AT RISK**, and resolving it turns the rule **DONE**.
7. **Visible where people work.** Rule Watch adds the comment findings to the work item as an internal note (see *Key findings on the work item* below), and the work item shows the rule in its own panel:

   ![CLSD-22, the PERM proposal: the rule's official PDF attached, and the Federal rule panel below it with NEEDS OWNER, comments close 2027-01-19, the rule's timeline (proposed 2026-11-17, today, comments close 2027-01-19) and three tabs (Who it affects, Public comments (1,146), Courts and Congress), open on the AI summary](docs/images/work-item-panel.png)

8. **Askable.** The *Regulatory Change Analyst* Rovo agent, and any MCP client, answer "Which H-1B rules have a deadline in the next 90 days, and who owns them?" from the same data, with the same statuses, topics and owners as the page.

## How the key date and status are worked out

The **key date** is chosen in code, in this order:

- A **proposed rule**: its comment deadline.
- A **final rule** that states a mandatory compliance date: that date, read from the rule's published *Dates* text. For example, the CFPB's Regulation X rule in the test data is effective 2027-03-01, but compliance is mandatory from **2027-12-13**, and Rule Watch uses 2027-12-13.
- Any other final rule: its effective date.
- If a rule phases compliance in (several compliance dates), the **earliest** one.
- A **presidential proclamation or order**: none. The Federal Register lists no date for these, so they show **NO DATE** and say to read the text.

If the published *Dates* text holds a date that this order does not account for, the rule keeps its key date but is flagged: *"The published text gives other dates too; check the source."* The app does not guess which date matters.

The **status** then follows from the key date and the linked work item:

| Status | When |
|---|---|
| OVERDUE | The key date has passed and the linked work item is not done |
| AT RISK | The key date is within 30 days and the work is not done |
| NEEDS OWNER | No work item yet, or it has no assignee |
| ON TRACK | Someone owns it and the date is more than 30 days away |
| DONE | The linked work item is done |
| IN EFFECT | A final rule whose key date has passed with no work item |
| COMMENT PERIOD CLOSED | A proposed rule whose comment deadline has passed |
| NO DATE | The rule states no date |

When more than one could apply, the first match wins: DONE, then NO DATE, then a passed date (COMMENT PERIOD CLOSED for a proposed rule, IN EFFECT with no work item, OVERDUE with one), then NEEDS OWNER, then AT RISK, then ON TRACK. So a rule 14 days out with no owner is NEEDS OWNER. OVERDUE means someone took the work on and the date passed first; a year of rules that were already in force when nobody was watching shows as IN EFFECT, below the live deadlines.

**Topics** (H-1B, H-4, L-1, H-2A / H-2B, F-1 / OPT, J-1, PERM / green card, EAD, Grace period / stay, EB-5, Wages, Fees, Asylum / refugee, Naturalization, Entry restrictions) are matched in code against the rule's title and summary; for a proclamation, against the Federal Register's excerpt of its text. They become filters on the page, labels on the work item (`rw-h-1b`), labels in Teamwork Graph, and a `topic` filter for the agent and MCP. They never decide a status.

Archived work items are ignored, so archiving a work item puts the rule back to "No work item yet".

## Summary and who it affects

A firm's first question about a new rule is what it does, who it affects, and how much. Rules run to dozens of pages, so the same reading also writes a short plain-English summary (up to 3 sentences: what the rule does and what changes in practice; no dates, which Rule Watch shows from the Federal Register itself). The summary's first sentence shows under each rule on the Rules page, so the list can be read at a glance. Rule Watch reads each rule's full text from the Federal Register (most of these rules include the agency's own impact analysis, with population counts and cost tables) and lists up to five affected groups, most affected first.

![The PERM proposal's detail dialog: NEEDS OWNER, CLSD-22 with Assign to me and a person picker, the timeline, then the Who it affects tab: the three-sentence AI summary and each affected group with its severity from the fixed table, what changes for them, and a figure quoted from the rule (approximately 26,277 unique employers file PERM applications a year)](docs/images/summary-who-it-affects.png)

| | Where it comes from | Fact or AI |
|---|---|---|
| **Summary** | The same reading, up to 3 sentences | AI summary, labelled as one |
| **Affected groups and what changes for them** | The rule's full text, read by an Atlassian-hosted model (Forge LLM). Long rules are cut to the summary plus the sentences that name people and give figures | AI reading, labelled as one |
| **Effect** | The model picks one of five fixed effects per group | AI choice from a fixed list |
| **Severity** | A fixed table from the effect: **loses status, work permit or right to stay = Severe**; **new fee or cost = High**; **longer process, more paperwork or a lost exemption = Moderate**; **clarification = Low**; **gains a benefit = Benefit**. The rule's rating is its worst group's | Plain code, not AI |
| **Figures** ("approximately 5,178 … workers") | Copied from the rule. Rule Watch checks each one word for word against the full text and drops any it cannot find; a figure shown as a cost must also be a dollar amount the group pays, so a salary or a distance is dropped. The card says how many were dropped | Fact (quoted), checked by code |

The reading shows in each rule's detail dialog and the rules table (sortable by severity), on the work item panel, in the Key findings note, and to the Rovo agent and MCP clients. A background job reads two rules every five minutes: rules whose dates are still ahead first, then the most commented. It is a reading of what the rule says, not legal advice: whether a client is in an affected group is for an attorney.

## Lawsuit risk

Firms want to know which rules are likely to end up in court, because a challenged rule can be delayed or blocked. Rule Watch gives each read rule a level, **Low**, **Elevated** or **High**, with its reasons in plain words, strongest first: for example "Well-known organizations oppose it or ask for changes: … Objections raised in comments are what a later court challenge usually builds on." The reasons show on the Rules page, the work item panel, the Key findings note and in Rovo. Behind the level, plain code weighs the same signs on every rule:

| Sign | Weight |
|---|---|
| Who it affects is rated Severe / High / Moderate (fixed table by effect) | 3 / 2 / 1 |
| 3 or more groups rated severe or high | 1 |
| Burdens organizations, not only individuals (employers, schools, sponsors...) | 1 |
| Well-known organizations commented, whatever their position: 5 or more / 1 to 4 | 2 / 1 |
| Well-known organizations oppose or ask for changes: 3 or more / 1 to 2 (or 3+ other organizations oppose: 1) | 3 / 2 |
| Share of sampled comments opposing: 60% or more / 40% or more | 2 / 1 |
| Public comments: 10,000 or more / 1,000 or more | 2 / 1 |
| Issued as an interim final rule, before public comment | 2 |

High is 8 or more of 16, Elevated 4 to 7. A proposal is scored "if finalized as proposed". On the dev site today, rules scoring High include the grace-period proposal and the asylum work-permit proposal.

It is a signal to look closer, **not a probability**. There is no record of past lawsuits to calibrate a percentage against, so none is shown. It does not check whether a suit has been filed, and it is not legal advice.

## Congress

Lawyers also want to know whether Congress is involved. Rule Watch tags a rule **Congress involved**, or **Congress moving to overturn** when a disapproval resolution names it, and says why in words:

- **Disapproval resolutions** under the Congressional Review Act, found on GovInfo for each final rule. A resolution counts only if its title quotes the rule's title, and its latest step (introduced, reported, placed on the calendar, passed a chamber, passed both) comes from the bill versions GovInfo holds. On the dev site, the duration-of-status rule shows S.J.Res. 213 (placed on the Senate calendar 2026-09-17) and H.J.Res. 215.
- **Members of Congress who filed comments**, from the senders of comments on Regulations.gov.
- **A law the rule carries out**, named in the rule's own title or summary, such as the HR-1 reconciliation bill.

A resolution counts toward lawsuit risk, since the same objections often go to court. An introduced resolution may not pass, and the app says so. GovInfo uses the same api.data.gov key as Regulations.gov.

## Court status: after a rule is final

Final rules get challenged. A rule a court has blocked or vacated means something very different to a client than one in force. Rule Watch checks federal court dockets on [CourtListener](https://www.courtlistener.com) (the Free Law Project's archive of PACER filings) for lawsuits that cite each final rule's title or Federal Register citation. A case counts only if it was filed on or after the rule's publication and names a federal agency or official as a party.

Each case gets a stage from its docket entries' own text, by fixed rules, not AI: **Lawsuit filed**, **Motion to block it pending**, **Blocked by court order**, **Vacated**, **Case dismissed** or **On appeal**. A motion is never read as a ruling, and "ORDER denying…" never counts as blocked. The entry that set the stage is quoted with its date and number. When a court has blocked or vacated a rule, its status changes to **BLOCKED BY COURT** or **VACATED BY COURT**, with the case named.

On the dev site, the July 2026 rule ending duration of status for F, J and I visa holders shows **VACATED BY COURT**: *Presidents' Alliance on Higher Education and Immigration v. DHS*, D. Mass., No. 1:26-cv-13799, docket entry 73 on 2026-11-16 (summary judgment granted).

![The duration-of-status rule's Courts and Congress tab: Vacated, the CourtListener case Presidents' Alliance on Higher Education and Immigration v. DHS (D. Mass., No. 1:26-cv-13799, filed 2026-08-18) with docket entry 73 of 2026-11-16 quoted, how the match is made, and Congress moving to overturn it: S.J.Res. 213 placed on the calendar and H.J.Res. 215 introduced, each with a Congress.gov link](docs/images/court-and-congress.png)

Matches are automatic, so the app and the agent say to check the docket. Not every filing is on CourtListener, so "no lawsuit found" does not mean none was filed. Final rules are checked one every 15 minutes, highest lawsuit risk first, and again every three days, within CourtListener's free limits (50 requests an hour, 125 a day). It needs a free CourtListener API token: `forge variables set --encrypt COURTLISTENER_TOKEN`.

## Public comments: what the public said

Most of these rules start as proposals, and anyone can comment on them on Regulations.gov. The grace-period proposal drew **34,302** comments and the H-1B fee proposal **11,707**. A firm wants to know what that crowd said, before it advises clients or files its own comment letter. Reading thousands of comments isn't practical; counting them is.

![The PERM proposal's Public comments tab: 1,146 comments, one bar showing 55% oppose or ask for changes, 30% support and 15% neutral (AI estimate from 40 comments across the docket), the main objections and support, and the organizations that commented with what each asked, most asking to keep Schedule A for nurses](docs/images/comment-pulse.png)

For each proposal with comments, Rule Watch shows:

| | Where it comes from | Fact or estimate |
|---|---|---|
| **Comment count** | The Federal Register's link to the Regulations.gov docket | Fact |
| **Support / oppose or ask for changes / neutral** | 40 comments read from Regulations.gov, spread across the docket (a docket over 10,000 comments is read from both ends: half from the oldest 5,000 and half from the newest 5,000, because Regulations.gov lists at most 5,000 in each order), each labelled by an Atlassian-hosted model (Forge LLM) | **AI estimate on a sample**, always shown as one, with the sample size |
| **Main reasons on each side** | The same model, from the same sample, up to 3 per side | AI summary |
| **Organizations that commented** | Comment titles ("Comment from American Immigration Council"). On a docket over 5,000, about 45 well-known groups (AILA, the U.S. Chamber of Commerce, SHRM, NAFSA, the AFL-CIO...) are also looked up by name. Well-known groups first; each one's own comment is read and labelled, or shown as "letter attached" | Fact (who commented), AI label (what they asked) |
| **Comments to read first** | The two strongest letters on each side: organizations first, then letters that stand for many identical copies, then the longest; each with an excerpt and a link | Fact (the comments), ordering by plain rule |
| **What happened next** | A proposal and its final rule share a Regulation Identifier Number, so Rule Watch can show "finalized as 2026-25225 on 2026-12-11" | Fact |

How the labels work:
- **One narrow question per comment:** what does it ask the agency to do? **Adopt** (support, or go further), **Change or withdraw** (oppose any part, delay, narrow, exempt), or **Neither** (doesn't say). General views on immigration count as Neither, so a position is never guessed from someone's politics or a group's name.
- **Checkable:** temperature 0, and each label is stored with a reason under 12 words, the comment ID and an excerpt.
- **Never decides anything:** it never sets a rule's date, status or owner. A comment Atlassian's moderation refuses is counted as "not classified", not guessed.
- **Privacy:** individual commenters are never named. Organizations appear under the name the comment was filed under, with a link.

The agent can then answer "what are commenters saying about the PERM proposal, and is it final yet?". For a proposal that became final, it compares the two agency summaries and says what the final rule kept or changed, quoting them; it does not claim the comments caused the change.

### Key findings on the work item

When a rule has a work item, Rule Watch posts one comment on that work item and keeps it up to date: the who-it-affects reading, the comment count, the AI estimate with its sample size, the main reasons on each side, the organizations that commented with a link to each letter and what it asked, and whether the proposal became final. In a service space the comment is an **internal note**, so customers never see it. It ends by saying the figures are AI estimates and that Rule Watch never sets the status, date or owner. A final rule's work item gets the findings from the proposal it came from.

![The Key findings internal note on CLSD-22, the PERM proposal: the method line for the AI reading, then Public comments: 1,146 comments with the AI estimate from 40, the main objections and main support, and the organizations that commented, each with what it asked](docs/images/key-findings-note.png)

On the grace-period proposal on 20 Dec 2026, the scan read 4,556 comment titles and looked up each well-known group by name, and found 33 organizations. The 14 well-known groups among them span every side of the debate: the U.S. Chamber of Commerce, the National Association of Manufacturers, SHRM, Compete America and TechNet; the American Immigration Lawyers Association and the National Immigration Forum; the AFL-CIO and the Economic Policy Institute; the Federation for American Immigration Reform and U.S. Tech Workers; the American Medical Association and the Association of Public and Land-grant Universities. The Chamber's and AILA's letters were filed in the middle of the docket, past the 5,000 titles the scan can list, and were found only by the by-name lookup.

On the PERM proposal on 19 Dec 2026 the scan read every listed comment title (1,128 of 1,146; the rest were withdrawn or not yet listed) and found 7 organizations, among them Dhani Law, Immigration Law of Montana and Phelps Health. Four of the seven ask the Department of Labor to keep nurses on Schedule A; Immigration Law of Montana asks to keep the sheepherder procedure for rural employers. On the grace-period proposal it read 4,690 titles and found 68, including the Catholic Legal Immigration Network, the National Association of Manufacturers, the AFL-CIO, the Society for Human Resource Management and the Economic Policy Institute. All five filed their positions as attached letters, so Rule Watch shows "letter attached" for them, with the link, rather than guessing.

**Results on 19 Dec 2026, dev site, 40 comments each, with the labelling rules above:**

| Proposal | Comments on Regulations.gov | Change or withdraw | Adopt | Neither | What happened next |
|---|---|---|---|---|---|
| Grace period ([2026-18631](https://www.federalregister.gov/d/2026-18631)) | 34,301 | 32 | 5 | 3 | Not final yet |
| H-1B fee ([2026-17324](https://www.federalregister.gov/d/2026-17324)) | 11,707 | 20 | 13 | 7 | Not final yet |
| OPT fees ([2026-20660](https://www.federalregister.gov/d/2026-20660)) | 8,767 | 33 | 4 | 3 | Not final yet |
| Asylum work permits ([2026-03595](https://www.federalregister.gov/d/2026-03595)) | 7,108 | 36 | 1 | 3 | Not final yet |
| Naturalization fee ([2026-12542](https://www.federalregister.gov/d/2026-12542)) | 2,248 | 37 | 2 | 1 | Not final yet |
| Wages ([2026-06017](https://www.federalregister.gov/d/2026-06017)) | 1,298 | 22 | 13 | 5 | Finalized as [2026-25225](https://www.federalregister.gov/d/2026-25225), effective 2027-02-09 |
| PERM ([2026-23370](https://www.federalregister.gov/d/2026-23370)) | 1,146 | 22 | 12 | 6 | Comments open until 2027-01-19 |

Before 20 Dec, Rule Watch could reach only the oldest 5,000 comments of a docket. Since then, any docket over 5,000 comments is read from both ends (oldest 5,000 and newest 5,000). The grace-period, H-1B fee, OPT and asylum rows were re-run that way on 20 Dec (earlier oldest-only runs read 30 / 7 / 3, 24 / 13 / 3, 30 / 10 / 0 and 37 / 0 / 3). PERM, a docket small enough to sample evenly, was re-run on 20 Dec on a different 40 comments and read 22 / 12 / 6 against 27 / 9 / 4 the day before. Two runs on different comments can differ by a few labels, which is why every figure here is called an estimate. Comment totals are what Regulations.gov had posted that day, so they can differ slightly from the Federal Register's count. Atlassian's moderation sometimes refuses a batch of 10 comments as "Politics" (it did on 2 of 7 runs here); Rule Watch then sends each of those comments alone, and in these runs every one was labelled (0 not classified). If the summary of reasons is refused, Rule Watch retries it from the per-comment reasons, and says so on the card if that fails too.

## Architecture

```mermaid
flowchart TD
    FR["Federal Register API<br/>(public, daily)"] -->|"immigration: 8 CFR, 20 CFR 655/656,<br/>22 CFR 41/42/62, proclamations"| SYNC

    subgraph Forge["Rule Watch on Forge"]
        SYNC["Daily sync<br/>(scheduledTrigger)"] --> CORE["Date, status and topic logic<br/>(plain code, 107 tests)"]
        CORE --> KVS[("Forge KVS<br/>rules, links, settings, pulses")]
        PULSE["Summary, who it affects + comment pulse job<br/>(scheduledTrigger, every 5 min)"] --> KVS
        PULSE -->|"Key findings<br/>(internal note)"| JIRA
        SYNC -->|"auto-create<br/>(opt-in)"| JIRA
        PAGE["Rule Watch page<br/>(jira:globalPage)"]
        PANEL["Federal rule panel<br/>(jira:issuePanel)"]
        ADMIN["Get started / settings<br/>(jira:adminPage)"]
        ACTIONS["list-rules, explain-rule<br/>(read-only actions)"]
    end

    KVS --> PAGE
    KVS --> PANEL
    KVS --> ACTIONS
    ADMIN --> KVS

    PAGE <-->|"create or link work item,<br/>read status and assignee"| JIRA["Jira work items"]
    PANEL --> JIRA
    ACTIONS --> JIRA

    REGS["Regulations.gov API<br/>(public comments)"] -->|"40 comments per proposal"| PULSE
    FR -->|"full text of each rule"| PULSE
    PULSE <-->|"affected groups, stance + reasons"| LLM["Atlassian-hosted model<br/>(Forge LLM)"]
    SYNC -->|"graph:connector<br/>rules as documents"| TWG["Teamwork Graph"]
    TWG --> ROVO["Rovo Search and Chat"]
    ACTIONS --> AGENT["Regulatory Change Analyst<br/>(rovo:agent)"]
    ACTIONS --> MCP["Outside AI clients<br/>(rovo:mcp)"]
```

| Atlassian piece | Use in Rule Watch |
|---|---|
| `graph:connector` (Teamwork Graph) | Every rule is ingested as a document, so Rovo Search finds it and Rovo Chat can quote its dates |
| `scheduledTrigger` | Daily sync from the Federal Register, which also opens work items for new rules when auto-create is on; who-it-affects reading and comment pulse every five minutes (two rules' who-it-affects reading, then one proposal's pulse: requested ones first, then open comment periods, then the most commented) |
| `llm` (Forge LLM, Claude Sonnet 5.5) | Reads each rule for the groups it affects, labels each sampled comment's stance and each organization's comment, and summarizes the main reasons. The only place AI writes data in Rule Watch, and it is labelled as an estimate |
| `jira:globalPage` | The Rule Watch page: every rule, its status, key date, work item and owner, plus a *Get started* tab |
| `jira:issuePanel` | The rule on its work item |
| `jira:adminPage` | Connector status, watch list (Immigration or Pick agencies), the agencies to pick, default project, auto-create and its topics, and look-back window (only Jira admins can save) |
| `rovo:agent` + 2 `action`s | *Regulatory Change Analyst*: answers from `list-rules` and `explain-rule`, both read-only |
| `rovo:mcp` | The same two actions for outside AI clients. Tested with Claude Code on 18 Dec 2026: the answers matched the page |
| Jira comments | One Key findings internal note per linked work item, edited in place on each refresh |
| Forge KVS | Rules, rule-to-work-item links, settings, who-it-affects reading, comment pulses |

Work items are created and read as the signed-in user, so Rule Watch only shows work items that person can see. The two exceptions run as the app, because no one is signed in: auto-created work items (labelled `rw-auto`, with a line in the description saying so) and the Key findings note.

## Proof you can check

- **Real data only.** Every rule on the page links to its Federal Register source. The screenshots above are from a live Jira site (our dev site) on 21 Dec 2026, except the Rovo and Key findings images, from 20 Dec.
- **`npm test`: 107 tests** run against saved Federal Register API responses:
  - the immigration watch list, one year to 19 Dec 2026 (62 documents). The tests check the PERM comment deadline, the wage rule's effective date, the grace-period, OPT-fee and H-1B-fee topics, that the H-1B proclamation is kept while holiday proclamations are not, and that USCIS rules show as DHS, as the Federal Register files them;
  - 13 CFPB and OCC rules, Sep to Dec 2026, for the Pick agencies list, including the Regulation X case above;
  - plus the comment pulse logic: how the sample is spread over a docket, parsing the model's answers (malformed answers stay unclassified), the counts and percentages, that individuals are never named, which proposals run first, that the wage proposal links to its final rule, which comment titles count as organizations ("SUNRISE MEDICAL" does, "ASHWIN KUMAR Suresh" does not), that auto-create never opens work items in bulk, and the who-it-affects reading against the grace-period rule's real full text: severity from the fixed table, a real figure kept, a made-up figure dropped, and the order rules are read in.
- **Every comment label can be checked, and the labels repeat.** The stored sample keeps each comment's ID, label, the model's reason and an excerpt, and the `explain-rule` action (agent and MCP) returns all of it. On 19 Dec 2026 we read the labels in three samples (grace period, H-1B fee, premium processing; 120 comments) against the comment text. That read was a check, not a saved label-by-label review, so it gives no agreement figure; the scored review is the `npm run eval` fixture below, which is not filled in yet. That read is why the rules above exist: the first version let the model count comments that attacked the H-1B program in general, without mentioning the proposal, as support. The labelling rules now count those as neither. After that change, two runs of the PERM docket five minutes apart labelled the 35 comments that appeared in both samples identically (35 of 35). The other 5 differed only because the docket's comment pages had shifted between runs.
- **What dates alone miss** ([docs/date-gaps.md](docs/date-gaps.md), `node scripts/date-gaps.js`): of 61 watched documents on 21 Dec 2026, 23 have a status or date the Federal Register date fields alone get wrong or miss: 10 with a court stage (such as the duration-of-status rule, vacated on 16 Nov 2026 while its Federal Register entry still lists an effective date), 4 with a disapproval resolution in Congress, 10 that correct, extend, confirm or ratify an earlier document, and 9 whose text gives other dates.
- **`npm run eval`** ([docs/eval.md](docs/eval.md)): of 7 figures the AI offered for who two rules affect, 5 were found word for word in the rule text and kept; 2 were not found and were dropped before anyone saw them. The 80 comment stance labels from those two dockets are in `test/fixtures/label-review.json` with a `human` column for a person's label; agreement is reported once rows are reviewed.
- **Long rules and long comments:** for rules over 30,000 characters the model gets the agency's summary plus the sentences that give figures, and every figure is then checked against the full text; comments are read up to 1,500 characters, and labels from longer comments are marked. Details in [docs/long-rules.md](docs/long-rules.md).
- **Same answer everywhere.** The page, the work item panel, the Rovo agent and the MCP tools all read the same stored rules and the same status logic, so they cannot disagree.

## Try it

1. [Install Rule Watch on your Jira site](https://developer.atlassian.com/console/install/fec4e947-5aa6-4717-a9ad-cf1c52496697?signature=AYABeLZ8bl8caC2BpyV%2BJCDwDRcAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBdZRwn1xBV9D%2BEsQ7VQdJlAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDJN3RU4Gr8%2FZV25mugIBEIA7DzAZhMhPx4xXCdTJQM9ylPQJIY%2BsVdFusofC2Jk7dT5fJBBiDWZgKla%2FoCf110gPeXXIRmH%2BW7pa9OwAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgEJoFHgcrQL44Ht1O06pNpUAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMqsIP9tOKOCgnTPk3AgEQgDvvodPQsoibc2J1CQn4diKYjMgu5kL4tT7fineYLA928w7%2Fb66ZWGClhdZ9XNbIDiXxxbHRRwGMiE9bmgAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAXA%2FiMfbm14HqRctalLoF7oAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAwpVMGvulJCIQqRKhMCARCAOxcIW8ubs55tMWktWVcD5tc7W8IsOv1%2F%2BaQVk99s66u8QU9Wr5%2BPR9JbtPKPxgy8NLMJTg5CIc7ZymB6AgAAAAAMAAAQAAAAAAAAAAAAAAAAAOPavfp1qEOgfbiYxpoN40z%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADKhDiEW58%2FKJeEgd49OPMYtnQnz0oV5OL0Sv2qwgy%2Bt4vDkNUaPr956mSGJkAlbXbXbFyMlW39TBy%2B2JPeYuQHk4w4%3D&product=jira), on a site where you are an organization admin.
2. Open **Apps → Rule Watch** and press **Sync now**. A year of immigration rules appears at once, even before the connector is connected. Pick a topic such as H-1B to filter. (For another practice area, switch the watch list to **Pick agencies** on the *Get started* tab and choose up to 8 agencies.)
   **On a new install, the AI parts fill in over about 2 to 3 hours.** Dates, statuses, topics and owners appear at once. Summaries, who each rule affects and comment results are read in the background, two rules every five minutes, within Forge's $1 an hour AI limit for free apps: rules with dates ahead and the most-commented proposals first. To see one straight away, press **Summarize this rule now** under a rule (for example the PERM proposal) and reload after about five minutes; for comments, press **Read public comments** on its card.
3. Pick a project, press **Create work item** on a rule, assign it, and watch the status change. Its Key findings internal note appears on the work item within a few minutes if the rule has public comments. Open the work item and click **Federal rule** under its title to see the panel. If that button is missing, Jira is not offering app panels in that space (on our free test site they appeared in a Customer Service Management space but not in its default Jira Service Management space); pick a different project for new work items. The Rules page works either way.
4. Optional: on *Get started*, pick a default project, tick **Create work items automatically for new rules** and choose topics. Rules already listed are left alone; from the next sync, each new rule on those topics gets a work item.

   ![The Get started tab: Connector connected (last sync 61 rules), the Immigration watch list, the default project for new work items, and auto-create turned on for the EB-5 topic](docs/images/get-started.png)

5. Connect the connector for Rovo: admin.atlassian.com → Connectors → Add connector → *Federal Register (Rule Watch)* → name it → Connect. This needs Rovo turned on for the site; if the site shows "Not available: Rovo is disabled on this site", steps 5 and 6 and the MCP tools are not available there, and everything above still works. The Rovo screenshots here come from our Rovo-enabled dev site; our second test site has no Rovo, and on it the Rules page says "Rovo can't search these rules yet".
6. Ask Rovo, or pick the *Regulatory Change Analyst* agent: "Which H-1B rules have a deadline in the next 90 days, and who owns them?" or "Which proposed immigration rules are still open for comment?"

   ![Rovo Search for the grace-period rule, filtered to the Federal Register (Rule Watch) source: each result is a rule sent through the Teamwork Graph connector, with the Rule Watch icon, with the Regulatory Change Analyst agent beside it answering the H-1B question: one rule, the wage rule effective 9 February 2027, NEEDS OWNER, with its summary](docs/images/rovo-search-and-agent.png)

### From an outside AI client (MCP)

1. An admin turns the tools on: admin.atlassian.com → Apps → Sites → your site → Connected apps → Rule Watch → View app details → *Expose tools to MCP-compatible apps* → Enable tools.
2. Add the server, for example in Claude Code: `claude mcp add --transport http rule-watch https://mcp.atlassian.com/forge/fec4e947-5aa6-4717-a9ad-cf1c52496697`, then `/mcp` to sign in and pick your site.
3. Ask: "Which immigration rules have a deadline in the next 90 days, and who owns them?"

### Public comments on your own deployment

The pulse needs a free Regulations.gov API key from api.data.gov, stored as an encrypted Forge variable: `forge variables set --encrypt REGS_API_KEY` (you are prompted for the value). Without it, everything else works and the comment counts still show; the Public comments section says it is off.

## Run, test, deploy

```bash
npm install
npm test
forge deploy -e development
forge install -e development --site <your-site>.atlassian.net --product jira
```

Code layout: `src/core/rules.js` (dates and statuses, no I/O), `src/core/pulse.js` (comment sampling, prompts, parsing and counts, no I/O), `src/core/impact.js` (who-it-affects reading: passages, prompt, figure checks, severity table), `src/core/orgs.js`, `src/core/findings.js` and `src/core/auto.js` (organizations, the Key findings note, which rules to auto-create; no I/O), `src/impact.js`, `src/findings.js` and `src/auto.js` (reading rules, posting findings, creating work items), `src/pulse.js` (Regulations.gov and Forge LLM calls), `src/sync.js` (Federal Register fetch and Teamwork Graph ingest), `src/jira.js` (work items), `src/store.js` (KVS), `src/index.js` (resolvers and actions), `src/frontend/` (UI Kit page, panel, settings).

## Adopting Rule Watch

**What a firm sets up** (an org admin, about 15 minutes):
1. Install the app on the firm's Jira site and press **Sync now**. Dates, statuses, topics and owners need nothing else.
2. A free api.data.gov key, for public comments (Regulations.gov) and Congress (GovInfo): `forge variables set --encrypt REGS_API_KEY`. Without it those two sections say "no key" and the rest works.
3. A free CourtListener token, for court status: `forge variables set --encrypt COURTLISTENER_TOKEN`. Free accounts allow 50 requests an hour, so Rule Watch checks one rule every 15 minutes.
4. Pick the Jira or Jira Service Management project where rule work items go, on *Get started*, and whether new rules on chosen topics get a work item automatically.
5. Connect the *Federal Register (Rule Watch)* connector in admin.atlassian.com so Rovo search and the agent can find rules.
6. For a practice other than immigration, switch the watch list to **Pick agencies**.

**What the AI costs.** Forge charges AI use to the app and stops a free app at $1 an hour, so we measured against that limit on the development site (logs of 19 to 21 Dec 2026, immigration watch list, 61 documents):
- A rule reading (summary and who it affects, about 36,000 characters sent on average) costs about 4 to 6 cents: 18 readings used up the $1 in one hour, and 23 fitted in another.
- A public comments run (40 comments plus themes and organizations) costs at most about 25 cents: in the hour where 5 readings and 3 runs reached the limit, the runs took the rest.
- **First year's backfill:** 61 readings (about $3) and runs for the 16 proposals with public comments (at most about $4): **under $10, once**, spread over 2 to 3 hours by the hourly limit.
- **Steady state:** about 5 new documents a month (62 in the past year) is about 30 cents of readings. Proposals open for comment are re-read once a day, at most about $7.50 a month each, and once more after comments close. With two proposals open at a time, **about $15 a month at most**; less between comment periods.
- Court and Congress checks use no AI.

These are estimates from the hourly limit, not from an invoice; Forge does not show per-call prices to the app.

## Beyond immigration: a bank compliance team

The same app with the watch list set to **Pick agencies**, CFPB and OCC, on the development site on 21 Dec 2026 (120 days back): 13 rules, with dates, status and owners at once, and summaries filling in over the next half hour.

![The Rules page watching CFPB and OCC: 13 federal rules, 8 that need someone, year-end Regulation Z, FCRA, Regulation M and appraisal threshold rules effective in 11 days](docs/images/bank-rules-page.png)

What a bank's compliance team gets from it:
- **The deadline that matters, not the first one printed.** The CFPB's mortgage servicing rule (2026-25387, Regulation X) is effective 2027-03-01, but servicers must comply by 2027-12-13; Rule Watch keys the work item to the compliance date.
- **A batch of year-end threshold changes** (Regulation Z, Regulation M, higher-priced mortgage appraisal exemptions, FCRA disclosures), all effective 2027-01-01, each with its own owned work item and status.
- **Joint rules shown once,** with every agency that issued them (for example the appraisal threshold rule from OCC, the Federal Reserve and CFPB).
- **Proposals with their comment deadline** (OCC's *Violations of Laws or Regulations*, comments closed 2026-10-01) and, once final, the link from proposal to final rule.

Court status, Congress, public comments and lawsuit risk work the same way for any agency; the immigration topics simply do not apply.

## Limits

- Rule Watch tracks dates, topics and ownership; it does not tell you whether a rule affects a client or what it requires, and it is not legal advice. An attorney decides that in the work item. Topics are word matches, so a rule can mention H-1B without changing H-1B practice. Agency filters on the Pick agencies list are coarse: a bank supervised by the OCC sees every OCC rule.
- The comment pulse is an estimate from 40 comments, not a count of the whole docket; with 40 comments, any percentage can be off by about 15 points either way. The 40 comments are re-read on each run, so on a busy docket a few of them change as new comments are posted. It reads the comment text only, not attached files (a comment that is only "see attached" is neutral). Copies of a form letter are counted once, as Regulations.gov posts them. Some comments may be refused by Atlassian's AI moderation and are shown as not classified. It shows what commenters asked for, not whether the agency listened.
- The organizations list comes from comment titles, so it finds only commenters who filed under an organization's name: in up to 5,000 titles per docket, plus a by-name lookup of about 45 well-known groups on bigger dockets (about 45 extra Regulations.gov requests). A group outside that list that files in the middle of a very large docket can be missed. Most large groups file their position as an attached letter, which Rule Watch does not read; it shows "letter attached" with the link.
- Auto-create opens at most 10 work items per sync and never for rules already listed when it was turned on, so turning it on does not flood a project. It runs as the app, so the work items show Rule Watch as reporter.
- The AI part costs money: Forge LLM usage is billed to the app developer, and a free app may spend at most $1 of it per hour. So the job paces itself: one comment pulse and two rules' who-it-affects reading every five minutes, a pulse first so a Refresh someone pressed is not starved. When the hourly cap is reached, nothing is stored and the work waits for the next hour, so a capped run never shows up as unclassified comments. On a new install, the summaries and who-it-affects readings of a year of rules fill in over a few hours, rules with dates still ahead first. A closed comment period is not re-read once it has a pulse; an open one is refreshed at most once a day unless someone presses Refresh.
- Regulations.gov allows about 1,000 requests an hour per API key, and every install of this build shares one key. One comment pulse uses up to about 80 requests. When the limit is reached, nothing is stored and the pulse waits for the next hour.
- The who-it-affects reading lists groups the rule itself names, read by AI; it can miss a group or describe one loosely, and the agency's own numbers are often upper bounds or estimates. Severity is by effect type, not by size: a $10 fee and a $100,000 fee are both High. Long rules are read in part (summary plus sentences with figures), and the card says how much.
- Only what the Federal Register publishes. USCIS Policy Manual updates, policy alerts, form edition changes, the Visa Bulletin and court orders are not in it, so they are not in Rule Watch.
- The Federal Register files most USCIS rules under DHS, so they show as DHS. A few non-immigration rules amend 8 CFR (a port of entry, an airport designation) and appear too.
- Presidential proclamations carry no date in the Federal Register metadata, so they show NO DATE; when one applies is in its text.
- Dates come from each rule as published. A later Federal Register document that delays, corrects or withdraws a rule is listed as its own rule; Rule Watch does not change the first rule's date to match. A compliance date written as "N days after publication" is not read from the text. Rules whose text holds dates the app cannot account for are flagged "check the source".
- One sync fetches up to 300 documents per source for the look-back window (up to one year).
- The connector needs an organization whose admin shows **Connectors → All connectors**. On a test organization without that page it cannot be connected; the page, work items and sync still work there, but Rovo cannot search the rules.
- The Teamwork Graph link from a rule to its work item is sent, but Jira does not show it on the work item; the app's own panel does.

Privacy: [PRIVACY.md](PRIVACY.md). Licence: MIT.
