# Cache Wake

Trace when corrected information can still be stale across layered refresh schedules.

An operations team corrected a source at tick 6. A cache refreshes every 5 ticks and its child every 7. With no delays, users can still see old data until tick 14.

## Choose one early refresh

Added single-node early refresh trials across the full dependency graph. Forcing store as soon as its input is clean advances site from tick 14 to tick 7. Accelerating site alone finishes at 10.

Each early-refresh trial lists the affected endpoints and their original and projected ticks.

![Cache Wake offline decision workspace](preview.png)

## Try it locally

Download and extract the source. Open [index.html](index.html) directly in a modern desktop browser. The example runs immediately. It needs no account, server or package installation.

1. Choose **Set baseline** below the inputs. Change one value in the sample and press **Calculate**. Compare the rows in each result tab.
2. Use **Open JSON** for a whole case, or replace individual tables with **Import CSV**. Choose **Paste cells** for tab-separated rows copied from a spreadsheet. Use the displayed headers or uncheck the header box and keep the exact order. The arrow buttons move rows when sequence or tie-breaking matters. Export CSV headers from the selected input tab. Match the displayed column names and the example’s cell types. Boolean fields use true or false. An imported table replaces the whole active table.
3. If your headers differ, choose **Match columns**. Load a comma, tab or semicolon file. Assign each field once using the preview of the first row. Extra columns are ignored. Press **Replace table** to apply the mapping. Undo and Redo step through up to twelve edits.
4. Save a workspace before closing the page. A results download contains computed tables only. Use JSON for exact values, or filter a table and export matches as CSV. Formula-like text in CSV receives a protective apostrophe. Direct printing includes all result tables up to 10,000 rows, 60,000 cells and four million text characters. Use a file export for larger runs.

## Read the decision

Select `interventions` in Results. Rank one-time refreshes by the completion time of the last endpoint. Check endpointTicksSaved for improvements hidden by another slow branch. A work limit means a comparison was skipped.

Use endpointChanges to see exactly which branches advance. Check detailOmitted in interventions before treating the sample as complete.

The intervention removes the wait for a scheduled tick and retains processing delay. Dense graphs have a five-million-operation trial limit. Endpoint detail is bounded to 50,000 rows and five million label characters. The summary includes all checked endpoints. Aggregate endpoint savings above the safe integer range appear as exact decimal strings.

Click a result header once to sort, again to reverse, and a third time to restore the calculated order. With a baseline set, use the row menu to inspect additions, removals or the previous table. CSV exports follow the selected view and include matches across all pages. **Save HTML report** writes a script-free, printable copy of the complete current results, up to 50,000 rows and 24 million characters of table body markup. Results can contain private values. Check the report before sharing.

## Compare two cases

**Align the site refresh** — Set the site’s first scheduled tick to 3. Its next refresh at tick 10 now coincides with the store update, reducing the lag from 8 to 4 ticks.

Choose **Compare examples** to load the second case and inspect `timeline`. The [scenario file](scenario.json) includes the changed input and expected rows. **Undo** brings your previous input back. **Start blank** clears all tables and removes the baseline. For a printable handoff choose **Save text report**. The report includes all results and limits. It can contain private information.

Enter the fix tick when the source becomes clean. Period, phase and delay affect dependent nodes only.

## Input reference

- **`nodes`** · id is unique, parents lists comma-separated dependencies or empty text for a source, period is positive, phase marks the first scheduled tick and delay is nonnegative publication time. The id field cannot contain commas or leading or trailing whitespace.
  
  Headers — `id`, `parents`, `period`, `phase`, `delay`
- **`fix`** · One row gives the source correction tick at.
  
  Headers — `at`

The shared reader accepts up to 20,000 rows per table and 20,000 characters per text field. Imports and saved workspaces are limited to 8,000,000 bytes in UTF-8. Use a smaller case if a save fails. Results have a separate conservative limit of 64 million UTF-16 code units of indented JSON, with up to eight million per value. Product limits may be tighter. Start from [example.json](example.json). Keep personal data outside this repository.

## Example result

- `timeline` · 3 sample rows
- `interventions` · 2 sample rows
- `endpointChanges` · 2 sample rows

First row of `interventions` from the included example

```json
{
  "id": "store",
  "removedWait": 4,
  "status": "checked",
  "finish": 7,
  "sooner": 7,
  "improvedEndpoints": 1,
  "listed": 1,
  "detailOmitted": 0,
  "endpointTicksSaved": 7
}
```

Use the per-node clean times and critical paths to identify when to verify a correction. Test a changed phase and compare the delay to readers.

## Command line

Node.js 22 or newer is sufficient. There are no package dependencies.

```sh
node cli.mjs example.json
node cli.mjs --scenario --text
node cli.mjs --demo --csv interventions
node cli.mjs --scenario --compare --demo
node cli.mjs --demo --html > results.html
node cli.mjs --example > my-case.json
node cli.mjs my-case.json --replace nodes=records.csv
npm test
```

Use `node cli.mjs revised.json --compare original.json` for row differences between saved cases. The last data command expects your own matching CSV file. Substitute `-` for the workspace path to read JSON from standard input. Use `--scenario --input` for the alternate workspace. Add `--input` to save a type-checked combined input instead of the results. For an optional local command, run `npm install --global .` in a trusted, extracted copy and use `cache-wake --demo`. Remove it with `npm uninstall --global cache-wake`.

## Method and limits

Resolve parents before children, detecting cycles. Take the latest clean parent time, round up to the next scheduled refresh including equality and add the publication delay. Carry the slowest parent path forward.

Assumes deterministic schedules and immediate visibility on equality. Simultaneous failures and missed refreshes require a different model.

Read the [product report](REPORT.md) for examples, adjacent projects and acceptance cases. This is an early local release. Validate recommendations independently.

## Development

Edit the decision logic in engine.mjs. The workspace module handles types, CSV and result validation. The CLI and standalone page share that calculation. Regenerate index.html and example.json with `npm run build`. The tests check generated artifacts and calculation behavior.

[Contributing](CONTRIBUTING.md) · [Conduct](CODE_OF_CONDUCT.md) · [Security](SECURITY.md) · [Support](SUPPORT.md) · [MIT license](LICENSE)
