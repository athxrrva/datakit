# Architecture

React and TypeScript render a Vite application. Tailwind supplies the CSS foundation and shared styling is defined in `src/style.css`. Lucide and the Latin Inter fonts ship with the app. Hash-based navigation works on static hosts without rewrite rules.

`src/registry.ts` supplies discovery, routes, metadata, synthetic samples, and lazy entry points. The available tools share one editor and output workbench. The worker protocol accepts a tool ID, source/target inputs and configuration, then returns progress, results, or a user-facing error. Cancelling terminates the worker. ExcelJS and SQL Formatter load only when needed during execution. The production service worker precaches these chunks separately for offline use.

Papa Parse reads delimited files. Counting streams chunks and retains only column metadata and a pending row. Reconciliation uses an in-memory map of composite keys and compares only keys unique on both sides. Type differences use inferred text types. ExcelJS opens XLSX workbooks in memory. Header names are made unique using suffixes, and the final configured header row provides names. Excel worksheet values are read as displayed text. Workbook calculations are not evaluated.

Mapping combines case-insensitive exact comparison, normalized token equality, edit distance and token overlap. It can apply configurable synonym substitutions and type penalties. Target conflicts and similar candidates require review. Scores are similarity measures, and generated code requires confirmation of suggested matches. No semantic model is needed.

To add a utility, register its metadata, add its controls and handler, and add a synthetic sample and focused processing checks. Large joins, additional formats, richer report rendering and DuckDB are follow-on work.
