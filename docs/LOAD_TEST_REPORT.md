# LOAD & CONCURRENCY TEST REPORT — PDF_PLATFORM

**Measurement Timestamp:** `2026-12-04T16:19:52.355Z` (`task-511`)
**Harness:** `tests/performance/run_live_audit.mjs` + `tests/performance/benchmark.mjs`
**Queue Configuration Under Test:** `queueDriver: "database"`, `maxConcurrentJobs: 2`, `maxQueueDepth: 40`, `maxUploadSizeMb: 50`, `maxFilesPerJob: 20`.

## 1. HTTP Concurrency Ladder (Zero Errors Across All Tiers)
| Endpoint | Concurrency | Requests | Errors | RPS | p50 Latency (ms) | p95 Latency (ms) | Max Latency (ms) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `GET /` (Next.js) | 1 | 20 | 0 | `61.99` | `16.57` | `27.46` | `27.46` |
| `GET /` (Next.js) | 10 | 20 | 0 | `224.18` | `47.16` | `48.21` | `48.21` |
| `GET /` (Next.js) | 25 | 50 | 0 | `382.12` | `63.99` | `71.92` | `73.50` |
| `GET /` (Next.js) | 50 | 100 | 0 | `445.52` | `98.45` | `127.73` | `135.84` |
| `GET /tools/merge-pdf` (SSG) | 1 | 20 | 0 | `66.62` | `15.73` | `23.32` | `23.32` |
| `GET /tools/merge-pdf` (SSG) | 10 | 20 | 0 | `407.00` | `27.27` | `27.71` | `27.71` |
| `GET /tools/merge-pdf` (SSG) | 25 | 50 | 0 | `489.48` | `54.91` | `56.38` | `56.47` |
| `GET /tools/merge-pdf` (SSG) | 50 | 100 | 0 | `552.16` | `87.39` | `96.34` | `96.73` |
| `GET /api/v1/health` (Fastify) | 1 | 20 | 0 | `99.86` | `11.91` | `18.37` | `18.37` |
| `GET /api/v1/health` (Fastify) | 10 | 20 | 0 | `985.71` | `7.54` | `12.18` | `12.18` |
| `GET /api/v1/health` (Fastify) | 25 | 50 | 0 | `939.00` | `19.98` | `25.79` | `26.24` |
| `GET /api/v1/health` (Fastify) | 50 | 100 | 0 | `921.75` | `41.65` | `63.81` | `66.56` |

## 2. Concurrent Worker Processing Saturation Test
- **Scenario:** `tenConcurrentPdfRotateJobs` — 10 simultaneous upload -> enqueue -> poll -> verify completion cycles for `rotate-pdf` against `maxConcurrentJobs: 2`.
- **Results:**
  - Total jobs completed: **`10 / 10` (`errors: 0`)**
  - Median wall-clock completion (`p50Ms`): **`2471.68 ms`**
  - 95th percentile (`p95Ms`): **`3242.01 ms`**
  - Maximum completion (`maxMs`): **`3242.01 ms`**
- **Queue Backpressure & Resource State Post-Load (`apiHealthAfterLoad`):**
  - Fastify API RSS memory after all E2E + concurrency tests: **`75 MB`**
  - Remaining queued jobs: **`0`** (`activeWorkers: 0`)
  - No worker hangs, memory leaks, or orphaned queue locks observed.

## 3. Scaling Boundary & Untested Multi-Node Scenarios
- Local verification is bounded cleanly to single-node SQLite + local queue (`maxConcurrentJobs: 2`) on an 8 GB RAM host.
- **Multi-Node PostgreSQL + Redis/BullMQ Horizontal Worker Cluster (`200+` concurrent OCR/Chromium jobs):** Architected and adapter-implemented (`apps/api/src/queue/bullmqAdapter.ts`, `infrastructure/docker/docker-compose.yml`), marked **NOT TESTED** in the single-machine local environment.
