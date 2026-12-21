# How long rules and long comments reach the model

Federal rules run long: the PERM proposal (2026-23370) is 716,198 characters of text, and the grace-period proposal (2026-18631) is 160,583. Free Forge apps get $1 of AI an hour, so Rule Watch does not send whole rules. This page says exactly what it sends, and what that means for the results.

## Rule readings (summary and who it affects)

Code in `src/core/impact.js` (`pickPassages`), no AI:

1. Rule Watch downloads the rule's full text from the Federal Register and turns the HTML into plain text.
2. If the text is 30,000 characters or less, all of it is sent.
3. Otherwise it sends:
   - the first 9,000 characters, which hold the agency's summary, the dates and the background; then
   - sentences from the rest that state who is affected and how many: sentences with words such as "approximately", "an estimated", "population", "affected" or "would have to pay", or with a number of people or dollars. The highest-scoring sentences are kept until the 30,000-character limit, then put back in document order with "…" between them. Table rows (mostly digits) and very long or very short sentences are skipped.
4. Every figure the model gives (a count of people or a cost) is then searched for in the **full** text, not just the part that was sent. A figure that cannot be found word for word is dropped before it is stored. `npm run eval` reports how many were kept and dropped.

What this means:
- The method note under each reading says how much was sent, for example "29,946 of 716,198 characters".
- A group or effect described only deep in a long rule, without a figure, can be missed. The summary and who it affects say what the sent text supports; read the rule for the rest.
- The model never sees the regulatory text itself for long rules, only the preamble's summary and the figure sentences. It describes effects, not every changed paragraph.

## Public comments

Code in `src/core/pulse.js`:

1. Rule Watch takes 40 comments spread across the docket (Regulations.gov lists at most 5,000 comments in each sort order, so for dockets larger than 10,000 the middle is not sampled; the method note says so).
2. Each comment is sent up to its first 1,500 characters (`COMMENT_CHARS`). Comments that are only "See attached file(s)" are sent as such; the model labels them neither, and organizations whose position is only in an attached letter are shown as "position is in an attached letter", never guessed.
3. Comments longer than 1,500 characters are marked `truncated` in the stored sample, and the method note says how many there were, for example "12 of the 40 were longer than 1,500 characters; their labels come from the first 1,500". Long comments usually state their position at the start; when they do not, the label can be wrong, and the comment link is there to check.

## What is recorded

Each result records the model, a prompt version, the number of calls, the SHA-256 of exactly what was sent, and the time ("How this was made" in the rule dialog, and `provenance` in explain-rule). The same text and prompt give the same hash, so anyone can tell whether two results came from the same input.
