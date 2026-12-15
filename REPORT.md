# Cache Wake

Engineering and data · Product report · Version 0.2.0 · 15 December 2026

**Trace when corrected information can still be stale across layered refresh schedules.**

## Who would open it

An operations team corrected a source at tick 6. A cache refreshes every 5 ticks and its child every 7. With no delays, users can still see old data until tick 14.

## Choose one early refresh

Knowing the slowest refresh path does not tell an operator which manual refresh buys the most time. A downstream schedule can absorb a large upstream speedup or magnify it by nearly a full period. A fan-in can also leave the final time unchanged.

Added single-node early refresh trials across the full dependency graph.

Select `interventions` in **Results**. Rank one-time refreshes by the completion time of the last endpoint. Check endpointTicksSaved for improvements hidden by another slow branch. A work limit means a comparison was skipped.

**Worked example** — Forcing store as soon as its input is clean advances site from tick 14 to tick 7. Accelerating site alone finishes at 10.

## Research and comparison

* [Snowflake · Target lag and scheduling](https://docs.snowflake.com/user-guide/dynamic-tables-target-lag) — Target lag is measured from the root of a pipeline. Local hop time alone does not capture the delay visible to the end user.

* [PostgreSQL · Refresh materialized view](https://www.postgresql.org/docs/current/sql-refreshmaterializedview.html) — Refreshing recomputes and replaces the materialized contents. A refresh still has to wait for the inputs to contain the corrected values.

The current timeline computes scheduled arrival at each node. A manually triggered refresh is a distinct option. Its practical value depends on how all downstream schedules respond once upstream inputs become available sooner.

## Design and verification for version 0.2

Rank single early refreshes. For each non-source node report its waiting time removed, the projected final clean tick, how many endpoints improve and the cumulative endpoint time saved. Include zero-impact actions so operators see why a tempting intervention fails.

Reuse dependency order. For one candidate at a time remove its schedule wait, keep its processing delay, and recompute each other node at the first legal tick using all parents. Compare only sink completion times for the portfolio. Bound the total simulations on dense graphs and mark incomplete comparisons.

**Check this case** — The sample reaches the site at 14. Forcing store at 6 lets site refresh at 7. Forcing site after store at 10 finishes at 10. Add a second slow parent that prevents the earlier site slot and verify the store action loses its benefit.

Each reset is considered independently. Manual refresh availability, costs, partial input reads and overlap with an already running job must be checked in the actual system.

**Implementation limits** — The intervention removes the wait for a scheduled tick and retains processing delay. Dense graphs have a five-million-operation trial limit.

## Follow-up review

Each early-refresh trial lists the affected endpoints and their original and projected ticks.

Use endpointChanges to see exactly which branches advance. Check detailOmitted in interventions before treating the sample as complete.

**Regression case** — Adding a second site on the same schedule makes an early store refresh save seven ticks at each endpoint.

Endpoint detail is bounded to 50,000 rows and five million label characters. The summary includes all checked endpoints. Aggregate endpoint savings above the safe integer range appear as exact decimal strings.

## Alternate example · Align the site refresh

Set the site’s first scheduled tick to 3. Its next refresh at tick 10 now coincides with the store update, reducing the lag from 8 to 4 ticks.

Choose **Compare examples** in the app. It sets the built-in example as a baseline, loads the alternate inputs and selects the `timeline` result. Review the changed rows. Use Undo to return to the previous input or Restore example to start over.

**Review tip** — Enter the fix tick when the source becomes clean. Period, phase and delay affect dependent nodes only.

## Why build a separate tool

Compute the first clean refresh through a dependency graph with different phases and delays.

Try that task with [OpenLineage/OpenLineage](https://github.com/OpenLineage/OpenLineage) or your existing workflow as a benchmark. Include preparation time in the comparison. The specific question is whether the resulting decision is useful enough to repeat.

The GitHub screen used two queries. [`cache invalidation stars:>=1000`](https://github.com/search?type=repositories&q=cache+invalidation+stars%3A%3E%3D1000) returned 2 of up to 12 leads. [`cache simulator stars:1..999`](https://github.com/search?type=repositories&q=cache+simulator+stars%3A1..999) returned 5 of up to 5 leads. The counts include unrelated results and may change. The comparison project was selected separately. Similar work may exist elsewhere.

## What to bring

* **`nodes`** — id is unique, parents lists comma-separated dependencies or empty text for a source, period is positive, phase marks the first scheduled tick and delay is nonnegative publication time. The id field cannot contain commas or leading or trailing whitespace.

* **`fix`** — One row gives the source correction tick at.

Start with one small case that you can check by hand. Keep identifiers as text where the example uses text, including leading zeroes. Use consistent units throughout a case. Replace sample tables together so that references stay meaningful. Use aliases for personal records. When possible, work on copies with sensitive columns removed.

## How the decision works

Resolve parents before children, detecting cycles. Take the latest clean parent time, round up to the next scheduled refresh including equality and add the publication delay. Carry the slowest parent path forward.

## What to do with the result

Use the per-node clean times and critical paths to identify when to verify a correction. Test a changed phase and compare the delay to readers.

Keep a baseline before changing assumptions. Compare the rows affected by a single change and retain the original input with the decision. A reviewer should be able to reproduce the conclusion and point to the records behind it.

## Data reference

Input headers and cell types follow the bundled example.

* **`nodes`** — `id` (string), `parents` (string), `period` (number), `phase` (number), `delay` (number)

* **`fix`** — `at` (number)

The counts below compare the original example with the alternate case, in that order. Columns are those observed in the two runs. Other inputs can reveal additional diagnostics.

* **`timeline`** · 3 → 3 rows. `id`, `source`, `ignoredFields`, `ready`, `refresh`, `clean`, `lag`, `path`.

* **`interventions`** · 2 → 2 rows. `id`, `removedWait`, `status`, `finish`, `sooner`, `improvedEndpoints`, `listed`, `detailOmitted`, `endpointTicksSaved`.

* **`endpointChanges`** · 2 → 0 rows. `refresh`, `endpoint`, `prior`, `projected`, `saved`.

## Components and data flow

1. **Workspace.** An offline page opens with editable sample data. The table editor handles adding, duplicating and removing records. Whole-workspace JSON preserves data types and supports a repeatable handoff. Load a table from a matching CSV or paste cells copied from a spreadsheet. Use Match columns to map renamed headers, semicolon exports or tab-delimited data and skip unused columns. When pasting without a header, follow the displayed column order.
2. **Input checks.** The example defines table names, required columns and cell types. A shared validator rejects malformed records before the product rules run. The decision engine applies the domain rules above. Errors must leave the input available for correction.
3. **Calculation.** A standalone JavaScript module consumes the supplied records. It makes no calls to remote services. The same calculation powers the command line and the browser edition so the example can become an automated regression check.
4. **Review.** Output tables retain detail for inspection. Filter the rows to investigate a particular case. Select a result header to sort, reverse or reset its order. Set a baseline and review the added and removed rows before acting. An empty table may mean no matching evidence, so interpret it alongside the other results and the stated limitations.
5. **Handoff.** Save the source workspace separately from the result. JSON preserves the calculated values. A CSV supplies a single result table for a spreadsheet. Direct printing includes all result tables together, up to 10,000 rows, 60,000 cells and four million text characters. Larger cases need a file export. The plain-text and static HTML reports include every current output table with the limitations. HTML export supports up to 50,000 rows and 24 million characters of table body markup. Anyone receiving those files can read their contents.
6. **Recovery.** The browser works in memory. An explicit workspace download provides a checkpoint that survives closing the page. A file must fit within 8 MB in UTF-8. Oversized saves are blocked. Results have a separate conservative budget of 64 million UTF-16 code units for indented JSON, with a limit of eight million per value. Split calculations that exceed it. Store it privately. Edits to the working copy do not change the external source files.

## Boundaries and failure modes

Assumes deterministic schedules and immediate visibility on equality. Simultaneous failures and missed refreshes require a different model.

## Acceptance cases

Tick 6 reaches 10 then 14. Equality at a scheduled tick needs no extra period. Cycles are rejected.

Also check a malformed import, compare a repeated run with identical data and verify the saved result independently of screen formatting. Treat the cases above as a test specification. The automated test files define the checks actually run.

Product checks in `engine.test.mjs` include the following cases.

* Cascade
* Exact edge
* Cycle
* Source rows explicitly ignore schedule fields
* Forcing store early buys an entire downstream period
* A second parent can mask the early store
* Even manual runs retain processing delay and branch completion
* A negative phase cannot round a refresh earlier than its input
* Reported endpoint savings reconcile with each intervention
* Aggregate endpoint savings exceeding the safe range stay exact
* List references cannot silently select another nodes identifier

## Pilot before broader release

Compare predicted visibility times against observed refresh logs after a known correction.

Record setup time as well as time spent interpreting results. Ask a second person to work from the export without coaching. If the incumbent catches the same issues faster or the preparation cost exceeds the benefit, revisit the workflow before promotion. No pilot, adoption figure or future star count is implied.
