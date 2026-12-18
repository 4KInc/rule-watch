# Rule Watch

**New federal rules for your compliance team, each tied to the Jira work that answers it.** A Forge app for Jira: it pulls new rules from the Federal Register every day, works out each rule's deadline and status in plain code, and puts the rules into Teamwork Graph so Rovo can find and cite them.

Built for Codegeist 2026, *Apps for Business Teams*.

**Install:** [Install on your Jira site](https://developer.atlassian.com/console/install/fec4e947-5aa6-4717-a9ad-cf1c52496697?signature=AYABeLZ8bl8caC2BpyV%2BJCDwDRcAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBdZRwn1xBV9D%2BEsQ7VQdJlAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDJN3RU4Gr8%2FZV25mugIBEIA7DzAZhMhPx4xXCdTJQM9ylPQJIY%2BsVdFusofC2Jk7dT5fJBBiDWZgKla%2FoCf110gPeXXIRmH%2BW7pa9OwAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgEJoFHgcrQL44Ht1O06pNpUAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMqsIP9tOKOCgnTPk3AgEQgDvvodPQsoibc2J1CQn4diKYjMgu5kL4tT7fineYLA928w7%2Fb66ZWGClhdZ9XNbIDiXxxbHRRwGMiE9bmgAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAXA%2FiMfbm14HqRctalLoF7oAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAwpVMGvulJCIQqRKhMCARCAOxcIW8ubs55tMWktWVcD5tc7W8IsOv1%2F%2BaQVk99s66u8QU9Wr5%2BPR9JbtPKPxgy8NLMJTg5CIc7ZymB6AgAAAAAMAAAQAAAAAAAAAAAAAAAAAOPavfp1qEOgfbiYxpoN40z%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADKhDiEW58%2FKJeEgd49OPMYtnQnz0oV5OL0Sv2qwgy%2Bt4vDkNUaPr956mSGJkAlbXbXbFyMlW39TBy%2B2JPeYuQHk4w4%3D&product=jira) · **Video:** TODO YouTube link

## The problem

A compliance team at a US bank or fintech has to notice every new rule from the CFPB, OCC and the other regulators, work out when it bites, and make sure somebody owns the change before that date. Today that is a newsletter, a spreadsheet and a reminder. When it slips, a rule takes effect and nobody owned it.

## What it does

1. **Fetches real rules daily** from the Federal Register API for the agencies you pick (CFPB and OCC by default; also FDIC, Federal Reserve, FinCEN, SEC).
2. **Works out the key date in code, not AI:** the comment deadline for a proposed rule; for a final rule, the mandatory compliance date if the rule states one (read from the published *Dates* text), otherwise the effective date.
3. **Gives each rule one status** from that date and the linked Jira work item:

   | Status | When |
   |---|---|
   | OVERDUE | The key date has passed and the work is not done |
   | AT RISK | The key date is within 30 days and the work is not done |
   | NEEDS OWNER | No work item yet, or it has no assignee |
   | ON TRACK | Someone owns it and the date is more than 30 days away |
   | DONE | The linked work item is done |
   | COMMENT PERIOD CLOSED | A proposed rule whose comment deadline has passed |
   | NO DATE | The rule states no date |

4. **One click creates the work item**, due on the key date, with the dates as published and the source link. Or link an existing one. The owner is that work item's assignee, nothing else.
5. **A panel on the work item** shows the rule, its key date, days left and status.
6. **Teamwork Graph connector:** every rule is ingested as a document, so Rovo Search finds it and Rovo Chat can quote its dates.
7. **Regulatory Change Analyst (Rovo agent)** answers "Which rules take effect in the next 90 days, and who owns them?" from two read-only actions. The same actions are exposed through **Rovo MCP**.

## Proof you can check

- Real data only: every rule on the page links to its Federal Register source. The tests run against a saved Federal Register API response (13 CFPB and OCC rules, Sep to Dec 2026), for example the CFPB's Regulation X rule: effective 2027-03-01, mandatory compliance 2027-12-13, both read from the published text.
- `npm test`: 12 tests on the date and status logic.

## Atlassian pieces

| Piece | Use |
|---|---|
| `graph:connector` (Teamwork Graph) | Rules as documents for Rovo Search and Chat |
| `scheduledTrigger` | Daily sync |
| `jira:globalPage` | Rule Watch page: every rule, its status, work item and owner |
| `jira:issuePanel` | The rule on its work item |
| `jira:adminPage` + *Get started* tab | Connector status, agencies, default project (only Jira admins can save) |
| `rovo:agent` + 2 `action`s | Regulatory Change Analyst |
| `rovo:mcp` | The same actions for outside AI clients. Tested with Claude Code (18 Dec 2026): `list-rules` (next 90 days) and `explain-rule` (by work item key) returned the same rules, dates, statuses and owners as the page |
| Forge KVS | Rules, links, settings |

## Try it

1. Install the app on a Jira site where you are an organization admin.
2. Connect the connector: admin.atlassian.com → Connectors → Add connector → *Federal Register (Rule Watch)* → name it → Connect. The first sync runs at once.
3. Open **Apps → Rule Watch** (the *Get started* tab shows the connector status and settings). Rules show and work even before the connector is connected: press **Sync now**. Pick a project, press **Create work item** on a rule, assign it, and watch its status change.
4. Ask Rovo (or pick the *Regulatory Change Analyst* agent): "Which rules take effect in the next 90 days, and who owns them?"

### From an outside AI client (MCP)

1. An admin turns the tools on: admin.atlassian.com → Apps → Sites → your site → Connected apps → Rule Watch → View app details → *Expose tools to MCP-compatible apps* → Enable tools.
2. Add the server, for example in Claude Code: `claude mcp add --transport http rule-watch https://mcp.atlassian.com/forge/fec4e947-5aa6-4717-a9ad-cf1c52496697`, then `/mcp` to sign in and pick your site.
3. Ask: "Which federal rules take effect in the next 90 days, and who owns them?"

## Run, test, deploy

```bash
npm install
npm test
forge deploy -e development
forge install -e development --site <your-site>.atlassian.net --product jira
```

## Limits

- Rule Watch tracks dates and ownership; it does not tell you what a rule requires. A person decides that.
- One sync fetches up to 100 rules per run for the look-back window.
- The connector needs an organization whose admin shows **Connectors → All connectors**. On a test organization without that page it cannot be connected; the Rules page, work items and sync still work there, but Rovo cannot search the rules.
- The Teamwork Graph link from a rule to its work item is sent, but Jira does not show it on the work item; the app's own panel does.

Privacy: [PRIVACY.md](PRIVACY.md). Licence: MIT.
