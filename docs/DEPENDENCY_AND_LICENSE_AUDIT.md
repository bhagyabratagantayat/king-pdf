# DEPENDENCY AND LICENSE AUDIT — PDF_PLATFORM

**Audit Date:** 2026-12-04  
**Compliance Standard:** Commercial-safe open-source licensing (permissive MIT/BSD/ISC/Apache-2.0 or file-level weak copyleft MPL-2.0 unmodified); zero runtime copyleft viral obligations (`AGPL-3.0`, `GPL-3.0`).

---

## 1. Rejected & Excluded Libraries (Critical License & Policy Findings)

| Library / Package | Version Observed | License | Disposition | Rationale |
| :--- | :--- | :--- | :--- | :--- |
| `PyMuPDF` (`fitz`) | 1.28.0 (global Python) | **AGPL-3.0 / Commercial** | **PROHIBITED** in `PDF_PLATFORM` runtime | AGPL-3.0 network interaction triggers mandatory source code disclosure for proprietary SaaS unless a paid Artifex license is held |
| `pdf2docx` | — | MIT wrapper -> imports AGPL `PyMuPDF` | **PROHIBITED** | Transitive AGPL-3.0 obligation through `PyMuPDF` |
| `pikepdf` | 10.18.3 (installed in `.venv`) | **MPL-2.0** | **OPTIONAL / DOCKER-ONLY** | Commercial-safe under MPL-2.0, **however** `_core.pyd` is blocked on this Windows 11 host by Application Control policy; runtime uses `pypdf 6.14.2` + `cryptography` cleanly across Windows & Docker |
| `easyocr` / `torchvision` | 1.7.2 / 0.28.0 | Apache-2.0 / BSD-3-Clause | **DEFERRED ON HOST** | Global `torch 2.13.0+cpu` vs. `torchvision 0.28.0` triggers `operator torchvision::nms does not exist` on this host; `rapidocr_onnxruntime` provides verified Apache-2.0 OCR cleanly on-host |
| `rollup` native addon (`vitest`) | `rollup-win32-x64-msvc.node` | MIT | **BLOCKED BY OS POLICY** | Windows Application Control blocks `.node` unsigned binary load; JS unit/integration tests run on native `node --test` + `tsx` cleanly |

---

## 2. Approved & Verified Runtime Dependencies (Python `.venv`, Python 3.12.8)

| Package | Version Verified | License | Purpose | Redistribution / Attribution Duty |
| :--- | :--- | :--- | :--- | :--- |
| `pypdf` | 6.14.2 | **BSD-3-Clause** | Merge, split, rotate, crop, repair salvage, AcroForm fill/flatten, AES-256/128 encrypt & decrypt | Retain BSD copyright notice |
| `cryptography` | 49.0.0 | **Apache-2.0 / BSD** | Cryptographic primitives backing `pypdf` AES-256 and `pyHanko` PKCS#12 | Retain Apache/BSD notices |
| `pdfplumber` | 0.11.11 | **MIT** | Word coordinates, character bounding boxes, table structure extraction, redaction verification | Retain MIT notice |
| `pdfminer.six` | 20260107 | **MIT** | Deep PDF layout/font/hyperlink coordinate engine under `pdfplumber` | Retain MIT notice |
| `pypdfium2` | 5.15.2 | **Apache-2.0 / BSD-3-Clause** | High-speed Google PDFium rasterization (PDF-to-JPG, Compare visual diffs, OCR inputs) | Retain Apache/BSD notices |
| `reportlab` | 5.1.3 | **BSD** | PDF synthesis, transparent watermarks, page numbers, invisible OCR text overlay, overlays, reports | Retain BSD notice |
| `Pillow` | 13.0.0 | **HPND (MIT-CMU)** | EXIF orientation, JPEG optimization, comparison diff rendering | Retain HPND notice |
| `python-docx` | 1.2.0 | **MIT** | DOCX generation (PDF-to-Word) and inspection | Retain MIT notice |
| `mammoth` | 1.13.0 | **BSD-2-Clause** | DOCX-to-HTML conversion for open-source Word-to-PDF fallback | Retain BSD notice |
| `python-pptx` | 1.0.2 | **MIT** | PPTX read/write for PowerPoint <-> PDF workflows | Retain MIT notice |
| `openpyxl` | 3.1.5 | **MIT** | XLSX read/write with numeric cell formatting for Excel <-> PDF workflows | Retain MIT notice |
| `pyhanko` & `pyhanko-certvalidator` | 0.38.2 / 0.33.0 | **MIT** | CMS/PAdES `/Sig` ByteRange digital signatures and post-sign cryptographic validation | Retain MIT notice |
| `rapidocr_onnxruntime` + `onnxruntime` | 1.4.4 / 1.32.0 | **Apache-2.0 / MIT** | Cross-platform offline OCR engine (clean on Windows without native Tesseract binary) | Retain Apache-2.0 / MIT notices |
| `argostranslate` + `ctranslate2` + `stanza` | 1.11.0 / 4.9.1 / 1.10.1 | **MIT / Apache-2.0** | Offline neural translation (`en<->hi`, `en->es` models verified) | Retain MIT / Apache-2.0 notices |
| `scikit-learn` / `numpy` | 1.9.0 / 2.2.2 | **BSD-3-Clause** | Local TF-IDF / LexRank graph centrality extractive summarizer | Retain BSD notices |
| `fastapi` / `uvicorn` | 0.139.0 / 0.50.2 | **MIT / BSD** | Optional worker service endpoints & structured schemas | Retain MIT / BSD notices |
| `pytest` | 9.2.0 | **MIT** | Python unit & worker test runner | Retain MIT notice |

---

## 3. Approved & Verified Runtime Dependencies (Node.js v26.4.0 Workspaces)

| Package | Version / Constraint | License | Purpose | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `next` & `react` / `react-dom` | `15.5.29` / `^19.1.0` | **MIT** | SSR SEO tool routes, PWA app shell, interactive workspaces | Verified `@next/swc-win32-x64-msvc` loads cleanly under OS policy |
| `tailwindcss` / `postcss` / `autoprefixer` | `^3.4.17` / `^8.5.3` | **MIT** | Pure-JS utility styling pipeline (blue-and-white design tokens) | Zero unsigned native Oxide DLL dependency |
| `fastify` + official plugins | `^5.3.2` | **MIT** | High-throughput REST API v1, multipart, cookies, CORS, Helmet, rate limits | Pure JS/TS |
| `zod` | `^3.24.2` | **MIT** | Shared runtime request/option validation across web & API | Zero dependencies |
| `pdfjs-dist` | `^4.10.38` | **Apache-2.0** | Client-side canvas PDF rendering, thumbnails, zoom, touch nav, encrypted view | Dynamically loaded on tool interaction |
| `lucide-react` | `^0.511.0` | **ISC** | Clean original UI icons | MIT/ISC permissive |
| `jszip` | `^3.10.1` | **Dual MIT / GPLv3** | Selected & used strictly under **MIT License** terms | Retain MIT notice |
| `bullmq` / `pg` | `^5.53.0` / `^8.15.6` | **MIT** | Production Redis queue & PostgreSQL client adapters | Optional runtime activation via env |
| `tsx` / `typescript` | `4.23.15` / `5.9.3` | **MIT / Apache-2.0** | TypeScript execution and strict typechecking | Verified functional on Node v26 |
| `@playwright/test` | `1.65.2` | **Apache-2.0** | Automated desktop/mobile browser E2E & Chrome throttling tests | Reuses verified system Chrome/Edge |

---

## 4. Attribution Requirement Summary

Prior to commercial distribution or deployment, generate a consolidated `THIRD_PARTY_NOTICES.txt` from lockfiles and surface open-source license acknowledgments cleanly under `/legal/licenses`.
