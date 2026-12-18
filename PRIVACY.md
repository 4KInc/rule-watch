# Privacy

Rule Watch is a Forge app. It runs on Atlassian's platform and stores its data in Forge app storage on your site.

## What the app stores

- **Federal rules:** public US government data from the Federal Register API: document number, title, summary, agencies, dates and link.
- **Links:** which Jira work item keys answer which rule. The same link is also written to each linked work item as an entity property (`rule-watch`).
- **Settings:** the agencies to watch, how far back to look, and a default project.
- **The Teamwork Graph connection ID**, so the daily sync can send rules to Teamwork Graph.

The app does not store Atlassian account IDs, names or email addresses, and it does not track usage. Owners and work item status are read live from Jira, as the person viewing the page, and are not stored.

## Where data goes

- **In:** the app calls `https://www.federalregister.gov/api/v1/` (public, no key, no personal data sent). This is its only outside call.
- **Teamwork Graph:** after an organization admin connects the *Federal Register (Rule Watch)* connector, each rule is sent to Teamwork Graph as a document readable by everyone on the site, so Rovo Search and Chat can find it. The document can carry the keys of linked work items. Disconnecting the connector removes this data.
- **Nothing else** leaves Atlassian.

## AI

The Rovo agent and the MCP tools only read what the app stores and what the caller can already see in Jira. They do not decide a rule's status, date or owner.
