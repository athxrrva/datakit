# DataKit enterprise POC

Data engineers routinely write temporary scripts or use spreadsheets to inspect delivery files, compare schemas and reconcile source with target. DataKit provides reusable workflows that teams can run on an approved static host with their inputs confined to the browser.

## Demonstration

1. Open **Row Counter**, load the sample, and distinguish data records from the header.
2. Open **Source-to-Target Mapper** and run the sample. Review the similarities, confirm the aliases and export the mapping.
3. Run **Dataset Comparison** with the sample. Inspect matched keys, row differences and missing records, then export the report.
4. Try **SQL Formatter** in a team dialect, then reopen the app offline from the production build.

## Evaluation

Use paired observations for the same synthetic or approved tasks. Record setup, execution and review time for the existing and DataKit workflows. Compare the median and record sample size and task mix. Track how many common workflows the MVP covers and how often participants need a script or an external website. Compare report consistency, explicit duplicate/null handling and review outcomes. Measure adoption through voluntary, aggregate team feedback outside the app. Keep notes free of sensitive payloads.

The initial rollout should collect repeatable task measurements and adverse cases. Prioritize the next utility or performance improvement using observed team needs and measured browser limits.
