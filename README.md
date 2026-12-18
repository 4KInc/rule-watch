<p align="center"><img src="assets/icon.svg" width="72" alt="Rule Watch icon"></p>

# Rule Watch

**Every new federal rule gets a checkable owner: the Jira work item that answers it, and that item's assignee.**

Rule Watch is a Forge app for Jira. Every day it pulls new rules from the Federal Register for the regulators you pick, works out each rule's key date and status in plain code, and ties each rule to the Jira work item that answers it. The rules also go into Teamwork Graph, so Rovo Search, Rovo Chat and a Rovo agent can find them and quote their dates.

**Install:** [Install on your Jira site](https://developer.atlassian.com/console/install/fec4e947-5aa6-4717-a9ad-cf1c52496697?signature=AYABeLZ8bl8caC2BpyV%2BJCDwDRcAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBdZRwn1xBV9D%2BEsQ7VQdJlAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDJN3RU4Gr8%2FZV25mugIBEIA7DzAZhMhPx4xXCdTJQM9ylPQJIY%2BsVdFusofC2Jk7dT5fJBBiDWZgKla%2FoCf110gPeXXIRmH%2BW7pa9OwAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgEJoFHgcrQL44Ht1O06pNpUAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMqsIP9tOKOCgnTPk3AgEQgDvvodPQsoibc2J1CQn4diKYjMgu5kL4tT7fineYLA928w7%2Fb66ZWGClhdZ9XNbIDiXxxbHRRwGMiE9bmgAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAXA%2FiMfbm14HqRctalLoF7oAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAwpVMGvulJCIQqRKhMCARCAOxcIW8ubs55tMWktWVcD5tc7W8IsOv1%2F%2BaQVk99s66u8QU9Wr5%2BPR9JbtPKPxgy8NLMJTg5CIc7ZymB6AgAAAAAMAAAQAAAAAAAAAAAAAAAAAOPavfp1qEOgfbiYxpoN40z%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADKhDiEW58%2FKJeEgd49OPMYtnQnz0oV5OL0Sv2qwgy%2Bt4vDkNUaPr956mSGJkAlbXbXbFyMlW39TBy%2B2JPeYuQHk4w4%3D&product=jira)
**Video:** TODO YouTube link · **Category:** Apps for Business Teams (Codegeist 2026)

![The Rule Watch page in Jira: 13 real CFPB and OCC rules, each with a status, a key date, a work item and an owner](docs/images/rules-page.png)

## At a glance

| | |
|---|---|
| **Who it is for** | Compliance teams at US banks and fintechs that answer to the CFPB, OCC, FDIC, Federal Reserve, FinCEN or SEC |
| **The question it answers** | "Which new rules bite soon, and who owns each one?" Not a feed or a newsletter: each rule's status comes from the Jira work that answers it |
| **What a person still decides** | Whether a rule applies to you and what it requires. That is written in the work item; Rule Watch tracks the date and the owner |
| **Data** | Real rules from the Federal Register API, refreshed daily. No sample data in the app |
| **Who decides the status** | Plain code, from the rule's published dates and the linked work item. AI explains; it never sets a date or a status |
| **Who owns a rule** | The assignee of its Jira work item, and nobody else. No work item or no assignee means **NEEDS OWNER** |
| **Where it runs** | Entirely on Atlassian (Forge). No server of ours; the only outside call is to the public Federal Register API |

## The problem

A compliance team at a US bank or fintech has to notice every new rule from the CFPB, the OCC and the other regulators, work out when it takes effect, and make sure somebody owns the change before that date. Today that is a newsletter, a spreadsheet and a calendar reminder, kept apart from the Jira work that actually makes the change. When it slips, a rule takes effect and nobody owned it.

Rule Watch puts each rule next to the work that answers it, so "is anyone on this?" has a checkable answer.

## A rule, start to finish

Take a real rule from the page above: the CFPB's *Truth in Lending (Regulation Z) Annual Threshold Adjustments*, published 2026-12-10.

1. **Fetched.** The daily sync pulls it from the Federal Register with its agencies, type, dates and source link.
2. **Dated.** It is a final rule with no separate compliance date, so its key date is the effective date: **2027-01-01**.
3. **Flagged.** With no work item it shows **NEEDS OWNER**: "No work item yet; effective in 14 days."
4. **Owned.** One click on **Create work item** makes CLSD-21, due 2027-01-01, with the published dates and the source link in the description. Once it is assigned, the owner column shows the assignee.
5. **Tracked.** CLSD-21 is not done and the date is within 30 days, so the rule turns **AT RISK**. When CLSD-21 is resolved, it turns **DONE**.
6. **Visible where people work.** The work item shows the rule in its own panel:

   ![The Federal rule panel on CLSD-21: AT RISK, effective 2027-01-01, in 14 days](docs/images/work-item-panel.png)

7. **Askable.** The *Regulatory Change Analyst* Rovo agent answers "Which rules take effect in the next 90 days, and who owns them?" from the same data, with the same statuses and owners as the page:

   <img src="docs/images/rovo-agent.png" width="420" alt="The Regulatory Change Analyst agent listing rules, key dates, statuses and owners">

## How the key date and status are worked out

The **key date** is chosen in code, in this order:

- A **proposed rule**: its comment deadline.
- A **final rule** that states a mandatory compliance date: that date, read from the rule's published *Dates* text. For example, the CFPB's Regulation X rule in the test data is effective 2027-03-01, but compliance is mandatory from **2027-12-13**, and Rule Watch uses 2027-12-13.
- Any other final rule: its effective date.
- If a rule phases compliance in (several compliance dates), the **earliest** one.

If the published *Dates* text holds a date that this order does not account for, the rule keeps its key date but is flagged: *"The published text gives other dates too; check the source."* The app does not guess which date matters.

The **status** then follows from the key date and the linked work item:

| Status | When |
|---|---|
| OVERDUE | The key date has passed and the work is not done |
| AT RISK | The key date is within 30 days and the work is not done |
| NEEDS OWNER | No work item yet, or it has no assignee |
| ON TRACK | Someone owns it and the date is more than 30 days away |
| DONE | The linked work item is done |
| COMMENT PERIOD CLOSED | A proposed rule whose comment deadline has passed |
| NO DATE | The rule states no date |

When more than one could apply, the first match wins: DONE, then NO DATE, then OVERDUE (or COMMENT PERIOD CLOSED), then NEEDS OWNER, then AT RISK, then ON TRACK. So a rule 14 days out with no owner is NEEDS OWNER, and a rule past its date with no owner is OVERDUE.

Archived work items are ignored, so archiving a work item puts the rule back to "No work item yet".

## Architecture

```mermaid
flowchart TD
    FR["Federal Register API<br/>(public, daily)"] -->|"rules for chosen agencies"| SYNC

    subgraph Forge["Rule Watch on Forge"]
        SYNC["Daily sync<br/>(scheduledTrigger)"] --> CORE["Date and status logic<br/>(plain code, 15 tests)"]
        CORE --> KVS[("Forge KVS<br/>rules, links, settings")]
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

    SYNC -->|"graph:connector<br/>rules as documents"| TWG["Teamwork Graph"]
    TWG --> ROVO["Rovo Search and Chat"]
    ACTIONS --> AGENT["Regulatory Change Analyst<br/>(rovo:agent)"]
    ACTIONS --> MCP["Outside AI clients<br/>(rovo:mcp)"]
```

| Atlassian piece | Use in Rule Watch |
|---|---|
| `graph:connector` (Teamwork Graph) | Every rule is ingested as a document, so Rovo Search finds it and Rovo Chat can quote its dates |
| `scheduledTrigger` | Daily sync from the Federal Register |
| `jira:globalPage` | The Rule Watch page: every rule, its status, key date, work item and owner, plus a *Get started* tab |
| `jira:issuePanel` | The rule on its work item |
| `jira:adminPage` | Connector status, agencies, default project and look-back window (only Jira admins can save) |
| `rovo:agent` + 2 `action`s | *Regulatory Change Analyst*: answers from `list-rules` and `explain-rule`, both read-only |
| `rovo:mcp` | The same two actions for outside AI clients. Tested with Claude Code on 18 Dec 2026: the answers matched the page |
| Forge KVS | Rules, rule-to-work-item links, settings |

Work items are created and read as the signed-in user, so Rule Watch only shows work items that person can see.

## Proof you can check

- **Real data only.** Every rule on the page links to its Federal Register source. The screenshots above are from a live Jira site on 18 Dec 2026.
- **`npm test`: 15 tests** on the date and status logic, run against a saved Federal Register API response (13 CFPB and OCC rules, Sep to Dec 2026). They include the Regulation X case above, where the compliance date (2027-12-13) differs from the effective date (2027-03-01).
- **Same answer everywhere.** The page, the work item panel, the Rovo agent and the MCP tools all read the same stored rules and the same status logic, so they cannot disagree.

## Try it

1. Install the app with the link above, on a Jira site where you are an organization admin.
2. Open **Apps → Rule Watch** and press **Sync now**. The rules appear at once, even before the connector is connected.
3. Pick a project, press **Create work item** on a rule, assign it, and watch the status change. Open the work item and click **Federal rule** under its title to see the panel. If that button is missing, Jira is not offering app panels in that space (on our free test site they appeared in a Customer Service Management space but not in its default Jira Service Management space); pick a different project for new work items. The Rules page works either way.
4. Connect the connector for Rovo: admin.atlassian.com → Connectors → Add connector → *Federal Register (Rule Watch)* → name it → Connect.
5. Ask Rovo, or pick the *Regulatory Change Analyst* agent: "Which rules take effect in the next 90 days, and who owns them?"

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

Code layout: `src/core/rules.js` (dates and statuses, no I/O), `src/sync.js` (Federal Register fetch and Teamwork Graph ingest), `src/jira.js` (work items), `src/store.js` (KVS), `src/index.js` (resolvers and actions), `src/frontend/` (UI Kit page, panel, settings).

## Limits

- Rule Watch tracks dates and ownership; it does not tell you whether a rule applies to you or what it requires. A person decides that in the work item. Agency filters are coarse: a bank supervised by the OCC sees every OCC rule.
- Dates come from each rule as published. A later Federal Register document that delays, corrects or withdraws a rule is listed as its own rule; Rule Watch does not change the first rule's date to match. A compliance date written as "N days after publication" is not read from the text. Rules whose text holds dates the app cannot account for are flagged "check the source".
- One sync fetches up to 100 rules for the look-back window.
- The connector needs an organization whose admin shows **Connectors → All connectors**. On a test organization without that page it cannot be connected; the page, work items and sync still work there, but Rovo cannot search the rules.
- The Teamwork Graph link from a rule to its work item is sent, but Jira does not show it on the work item; the app's own panel does.

Privacy: [PRIVACY.md](PRIVACY.md). Licence: MIT.
