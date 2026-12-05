# MVP tool guide

Choose a tool from the directory, load a synthetic sample or supply your own input, adjust configuration, and select **Run tool**. The results panel supports copying and downloading. Open each tool's help for supported inputs.

| Tool | Usage |
| --- | --- |
| Row Counter | Count data records separately from configured header and blank rows. |
| Column Counter | Inspect effective names and count in tabular data. |
| Text Case Converter | Convert pasted text to upper or lower case. |
| Naming Convention Converter | Convert one name per line to snake, camel, Pascal, kebab or title case. |
| Source-to-Target Mapper | Load names or schemas, review candidates and override mappings. Export JSON, CSV, XLSX, SQL SELECT or PySpark. |
| Schema Comparison | Compare exact column names and declared types. |
| Dataset Comparison | Reconcile on a shared key or comma-separated composite keys. Export detailed JSON. |
| Duplicate Record Finder | Group repeated rows or records with the same selected key. |
| Null Value Analyzer | Count blank cells, missing fields and configurable null markers. |
| SQL Formatter | Format Snowflake, SQL Server and Databricks SQL. |
| SQL IN Clause Generator | Paste one value per line and choose text or numeric literals. |
| SQL CREATE TABLE Generator | Supply one column or `name: type` per line and choose a dialect. |
| JSON Formatter & Validator | Check strict JSON syntax and format or compact the result. |
| JSON Flattener | Flatten nested records using escaped path separators and bracketed array indexes. |
| CSV to JSON Converter | Export rows as objects. Fields retain their text values, with missing cells as null. |

Use CSV, TSV, TXT and XLSX for tabular tools. Schema tools also accept JSON arrays of names, arrays of `{name,type}` objects, or JSON Schema with `properties`. TXT schema inputs support one column per line or a single delimited header. JSON tools accept JSON and TXT. SQL Formatter accepts SQL and TXT. XLSX tools let you select a single worksheet.

For mapping, exact names can be assigned directly, normalized or fuzzy matches can be confirmed, and ambiguous matches require manual selection or an explicit skip. Composite keys should use shared names and be unique. Reconciliation reports rows with incomplete keys separately and skips pairwise field comparison for duplicated keys.

The remaining catalogue is planned. Native JSON Lines, XML and Parquet ingestion are outside the MVP.

## Expansion catalogue

These groups organize the 100 requested capabilities. A single MVP utility can cover adjacent capabilities, such as JSON formatting and validation.

| Category | Capabilities |
| --- | --- |
| 1–10 · Files and datasets | Row counter, column counter, file size analyzer, CSV delimiter detector, file encoding detector, file splitter, file merger, file previewer, random data sampler, file checksum generator |
| 11–20 · Text and columns | Lowercase, uppercase, title case, snake case, camel case, whitespace remover, find and replace, duplicate line remover, text sorter, prefix and suffix generator |
| 21–30 · Comparison and reconciliation | Source-to-target mapper, schema comparison, CSV dataset comparison, column value comparison, missing record finder, duplicate record finder, row count reconciliation, primary key validator, data type comparison, checksum comparison |
| 31–40 · SQL | Formatter, minifier, INSERT generator, CREATE TABLE generator, IN clause generator, UPDATE generator, MERGE generator, column extractor, table name extractor, data type converter |
| 41–50 · JSON and API | Formatter, validator, flattener, JSON to CSV, CSV to JSON, comparison, JSON path extractor, schema generator, JWT decoder, payload batch splitter |
| 51–60 · Data quality | Null value analyzer, distinct value counter, data type detector, column statistics, value frequency analyzer, outlier detector, string length analyzer, completeness checker, referential integrity checker, regex-based validator |
| 61–70 · Transformation | Column renamer, reorderer and selector, data type caster, null replacer, dataset filter, dataset sorter, pivot, unpivot, dataset joiner |
| 71–80 · Date and time | Unix timestamp converter, date format converter, timezone converter, date difference calculator, date range generator, cron builder, cron explainer, epoch converter, fiscal year calculator, date validator |
| 81–90 · Developer and ETL | Regex tester, Base64 encoder/decoder, URL encoder/decoder, UUID generator, hash generator, YAML formatter, YAML to JSON, XML to JSON, mock dataset generator, ETL configuration generator |
| 91–100 · Cloud configuration | ADF expression builder, ADF pipeline analyzer, ADF parameter extractor, ADF dependency visualizer, PySpark schema generator, PySpark transformation generator, Databricks notebook comparison, dbt YAML generator, dbt source generator, Snowflake COPY INTO generator |
