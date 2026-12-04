# PERFORMANCE TEST REPORT — PDF_PLATFORM

**Measurement Timestamp:** `2026-12-04T16:19:52.355Z` (`task-506` & `task-511`)
**Host Hardware:** Intel Core i3-1305U (6C/8T), 8 GB RAM, Windows 11, Next.js 15.5.29 production server (`127.0.0.1:3000`), Fastify API (`127.0.0.1:4000`), Python `.venv` workers.

## 1. Bundle Footprint & Compression (`npm run build`)
- Shared First Load JS across all routes: **`103 kB`** (`chunks/18`: `46.6 kB`, `chunks/87c73c54`: `54.2 kB`, other `2.04 kB`)
- Homepage (`/`): **`5.93 kB`** route code / **`128 kB`** First Load JS
- Tool Workspace (`/tools/[slug]`): **`21.1 kB`** route code / **`127 kB`** First Load JS
- Static Tool Catalog (`/tools`): **`163 B`** / **`106 kB`** First Load JS
- Response compression verified via Chrome CDP (`contentEncoding: "gzip"`).

## 2. Network Profile & Web Vitals Telemetry (`tests/performance/benchmark.mjs`)
Measured via headless Chromium (`158.0.4370.45`) with CDP network emulation:

| Profile | Compression | Full Load (ms) | LCP (ms) | Interaction Latency (ms) | CLS | Verdict |
| --- | --- | --- | --- | --- | --- | --- |
| Broadband (unthrottled) | `gzip` | `209` | `0` (pre-paint/immediate) | `362` | `0` | **PASS** |
| 4G Mobile Emulation | `gzip` | `650` | `356` | `90` | `0` | **PASS** |
| Slow 3G (400 kbps, 400ms RTT, benchmark) | `gzip` | `4186` | `1428` | `91` | `0` | **PASS** |
| Cold Uncached Slow 3G (`/tools/compress-pdf`, cache disabled) | — | `4123` | — | — | — | **PASS** |
| Homepage DOM & CWV (`edge_and_a11y.spec.ts`) | — | `306` (`DCL: 138ms`) | `null` (fast paint) | — | `0` | **PASS** |

- **Interrupted Upload Auto-Retry:** Simulated interrupted upload attempt recovered automatically (`attemptsObserved: 2`, `recoveredAutomatically: true`).

## 3. Single-File Tier Processing Breakdown
| Tier | Tool | Input Size | Output Size | Upload (ms) | Worker Process (ms) | Download (ms) |
| --- | --- | --- | --- | --- | --- | --- |
| `small_2kb` | `rotate-pdf` | `1,949 B` | `1,540 B` | `335.1` | `359` | `16.8` |
| `medium_3pages` | `compress-pdf` | `31,733 B` | `31,098 B` | `374.5` | `527.9` | `19.9` |
| `large_raster_pdf` | `compress-pdf` | `103,362 B` | `44,326 B` (57.1% reduction) | `350.6` | `526.6` | `16.7` |

## 4. End-to-End Browser Execution Timings (32 Tools)
- Core PDF tools (`merge-pdf`, `split-pdf`, `remove-pages`, `extract-pages`, `organize-pdf`, `compress-pdf`, `repair-pdf`, `jpg-to-pdf`, `pdf-to-jpg`, `pdf-to-word`, `pdf-to-powerpoint`, `pdf-to-excel`, `pdf-to-pdfa`, `rotate-pdf`, `add-page-numbers`, `add-watermark`, `crop-pdf`, `edit-pdf`, `pdf-forms`, `unlock-pdf`, `protect-pdf`, `sign-pdf`, `redact-pdf`, `compare-pdf`, `pdf-to-markdown`): **`3.6s – 4.7s`** full browser cycle (upload + worker + poll + verified download + file delete).
- Headless Chromium / Office tools (`word-to-pdf`, `powerpoint-to-pdf`, `excel-to-pdf`, `html-to-pdf`): **`5.1s – 5.2s`**.
- AI Summarizer (`ai-summarizer`): **`6.0s`**.
- OCR (`ocr-pdf`, RapidOCR ONNX) & Offline Translation (`translate-pdf`, Argos + ReportLab): **`13.1s`** and **`14.7s`** cold subprocess execution.

## 5. Optimization Notes & Untested Targets
- Lazy per-category Python imports in `workers/run_worker.py` and `ARGOS_CHUNK_TYPE=MINISBD` cut subprocess cold-start latency well below timeouts.
- **Standalone Lighthouse CI (`npx lighthouse`) & >100 MB stress fixtures:** **NOT TESTED** locally due to 8 GB workstation bounds and missing global Lighthouse package.
