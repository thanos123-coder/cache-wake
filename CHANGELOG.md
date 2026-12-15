# Changes

## 0.2.0 · 15 December 2026

Added single-node early refresh trials across the full dependency graph.

Forcing store as soon as its input is clean advances site from tick 14 to tick 7. Accelerating site alone finishes at 10.

Each early-refresh trial lists the affected endpoints and their original and projected ticks.

Adding a second site on the same schedule makes an early store refresh save seven ticks at each endpoint.

Added file column mapping, row-level comparisons, redo, sortable results, static HTML reports and CLI comparisons. The original workspace schema is unchanged.

## 0.1.0 · Initial local edition

Trace when corrected information can still be stale across layered refresh schedules. Includes offline editing, example inputs, CLI, result exports and automated checks.
