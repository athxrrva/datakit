# Benchmarks

The row counter streams CSV file chunks. Excel loading, reconciliation, profiling and JSON conversion retain data in memory. Text and workbook read paths limit uploaded input to 64 MiB each. Streaming row and column counts use bounded parser chunks, with memory usage still dependent on record width. Any input or workload can hit browser memory limits, especially on restricted enterprise devices.

## CSV row counter

Measured with the production build in headless Chromium 159.0.8154.6 on an Apple M1 Mac. Each file has four columns, a single header row, and repeated synthetic records. The median covers three runs at each size. Timings are worker processing time, excluding upload selection, startup and UI rendering.

| Data rows | Input size | Worker median | Worker range |
| ---: | ---: | ---: | ---: |
| 10,000 | 250,028 bytes | 7.2 ms | 6.9–7.8 ms |
| 100,000 | 2,500,028 bytes | 37.7 ms | 33.1–38.0 ms |
| 400,000 | 10,000,028 bytes | 109.9 ms | 107.4–118.1 ms |
| 1,000,000 | 25,000,028 bytes | 276.1 ms | 261.2–308.2 ms |

Each run verified the separate header and data counts. These measurements apply to the streaming CSV row counter on this host. They do not establish limits for wider records, mobile browsers, Excel, or reconciliation.

Run `node scripts/benchmark.mjs` with the production preview running on port 4173 and Playwright Chromium installed.
