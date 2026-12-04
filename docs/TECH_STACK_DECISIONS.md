# TECH STACK DECISIONS — PDF_PLATFORM

**Project Identifier:** `PDF_PLATFORM` (configurable brand/domain metadata)  
**Decision Standard:** Commercial license safety (zero AGPLv3/GPLv3 viral obligations in runtime dependencies), Node.js v26 + Python 3.12 compatibility on Windows 11 & Linux Docker, and memory-bounded stability.

---

## 1. Decision Matrix Summary

| Subsystem | Selected Stack | License | Rejected Alternatives & Rationale |
| :--- | :--- | :--- | :--- |
| **Frontend Web App** | Next.js (App Router), React, TypeScript, Tailwind CSS, `lucide-react` | MIT / ISC | Pure SPA (CRA/Vite without SSR) rejected due to weak SEO crawlability for 32+ tool landing pages |
| **Client PDF Viewer** | `pdfjs-dist` (Mozilla PDF.js) + custom accessible overlay canvas | Apache-2.0 | Proprietary SDKs (PSPDFKit/Apryse) rejected on cost/redistribution grounds |
| **Browser-Side Helpers** | `jszip` (chosen under MIT option), `zod` | MIT | Heavy client-only WASM suites avoided on initial load budget so slow 3G/mobile pages stay small |
| **Backend REST API** | Fastify (Node.js TypeScript) + `@fastify/multipart` + `@fastify/cookie` + `@fastify/rate-limit` | MIT | Express considered; Fastify chosen for high throughput, low overhead, strict schema validation, and cleaner multipart streaming |
| **Database Layer** | Dual-driver repository: `node:sqlite` (Node v26 built-in) locally; PostgreSQL (`pg`) in container/prod | MIT / PostgreSQL | `better-sqlite3` rejected locally because MSVC `cl.exe`/`msbuild.exe` are absent and Node v26 ABI (147) would fail `node-gyp` rebuilds |
| **Job Queue & Concurrency** | Dual-driver queue: Durable SQLite Job Queue locally; `bullmq` + Redis in clustered deployment | MIT / Apache-2.0 | Unconditional hard dependency on Redis would prevent standalone dev execution where `redis-server` is missing |
| **PDF Structural Core** | `pikepdf` (wraps bundled `libqpdf`), `pypdf` | MPL-2.0 / BSD-3-Clause | `PyMuPDF` (`fitz`) rejected for platform runtime due to **AGPL-3.0** source-disclosure obligations for web SaaS; stock `pdf-lib` insufficient because it lacks AES-256 encryption/decryption |
| **PDF Rendering & Visual Diff** | `pypdfium2` (Google PDFium) + `Pillow` + `numpy` | Apache-2.0 / BSD-3-Clause / HPND | `PyMuPDF` (AGPL-3.0) and missing `poppler`/`pdftoppm` binaries |
| **Text, Coordinates & Table Extraction** | `pdfplumber` + `pdfminer.six` + `pypdf` | MIT / BSD-3-Clause | `pdf2docx` rejected because it imports AGPL-3.0 `PyMuPDF` |
| **PDF Generation & Vector Overlays** | `reportlab` + `pikepdf` | BSD | Raw string-concatenated PDF writers rejected for structural correctness and Unicode font embedding |
| **Office <-> PDF Conversion** | **Convert From PDF:** `python-docx`, `python-pptx`, `openpyxl` <br>**Convert To PDF:** Pluggable `LibreOffice` headless adapter (Docker/Linux) + pure open-source (`mammoth`/`python-docx`, `python-pptx`, `openpyxl` -> `@page` HTML -> Headless Chromium) | MIT / BSD-2-Clause / MPL-2.0 | Unattended MS Office COM automation rejected from production default due to Windows-only lock-in and Microsoft server licensing rules |
| **HTML to PDF** | Headless Chromium (`chrome.exe` / `msedge.exe` / Chromium in Docker) with SSRF pre-flight DNS/IP check | BSD-style | `wkhtmltopdf` missing and unmaintained (WebKit QT bugs); `WeasyPrint` GTK/Cairo runtime friction on Windows |
| **OCR Engine (EN + Indian Languages)** | Pluggable OCR adapter: `easyocr` (English + Devanagari `hi`/`mr`, `ta`, `te`, `bn`, etc.) + `rapidocr-onnxruntime` + optional `tesseract` CLI | Apache-2.0 | Missing native `tesseract` binary locally; pure Python/ONNX/PyTorch OCR works reproducibly without privileged OS installers |
| **Digital Signatures (PAdES)** | `pyhanko` + `pyhanko-certvalidator` + `cryptography` | MIT / Apache-2.0 | Canvas PNG paste alone cannot provide cryptographic integrity verification |
| **PDF/A Archival & Validation** | `pikepdf` OutputIntent/XMP builder + strict structural/font validator (+ optional `veraPDF` CLI in Docker) | MPL-2.0 (+ dual MPL/GPL if veraPDF invoked out-of-process) | Silently claiming PDF/A compliance without checking embedded font descriptors and transparency |
| **AI Summarizer & Translation** | Chunked local LexRank/TF-IDF (`scikit-learn`/`numpy`) + offline `argostranslate` (+ consented external LLM adapter) | BSD / MIT | Sending confidential PDF content to external AI APIs without explicit user consent violates privacy rules |
| **Testing & Performance** | `vitest`, `pytest`, `playwright` (reusing installed Chrome/Edge), `lighthouse` | MIT / Apache-2.0 | Custom ad-hoc scripts alone without real browser E2E, mobile viewport simulation, and CWV measurement |

---

## 2. Configurability & Decoupling Rules

All brand-identifying settings live inside `packages/configuration/src/brand.ts` and environment variables (`NEXT_PUBLIC_APP_NAME`, `NEXT_PUBLIC_SITE_URL`, `BRAND_TAGLINE`, `BRAND_PRIMARY_HEX`, `DEFAULT_RETENTION_MINUTES`):
- Default internal brand identifier: `PDF_PLATFORM`
- Default primary visual identity: Cobalt Blue (`#1D4ED8` / `#2563EB`) on Crisp White (`#FFFFFF` / `#F8FAFC`) surfaces with Sky (`#0EA5E9`) and Emerald (`#059669`) semantic accents.
- No hardcoded API keys, payment credentials, domain names, or proprietary third-party icons.
