# PROJECT DISCOVERY REPORT

**Project Identifier:** `PDF_PLATFORM` (configurable placeholder; final brand, domain, and visual assets decoupled in configuration)  
**Discovery Date:** 2026-12-04  
**Workspace Root:** `D:\TEST PROJECT\PDF SOFTWARE`  

---

## 1. Executive Summary

An initial audit of `D:\TEST PROJECT\PDF SOFTWARE` established that the repository starts from an empty software workspace containing only three supplied reference PDF captures (no application source code, package manifests, database schemas, or CI configuration). Hardware, OS, runtime, binary, font, and application-control checks were executed directly against the target Windows 11 development machine before selecting tools or writing code.

The environment provides Node.js `v26.4.0` (`npm 11.17.0` with native `node:sqlite`), Python `3.12.8`, pre-installed Google Chrome `158.0.4370.45` and Microsoft Edge `158.0.8127.108`, Oracle Java, SQLite CLI, Git, and FFmpeg. However, containerization (`docker`), Redis, PostgreSQL/MySQL, C++ build toolchains (`cl.exe`/`msbuild.exe`), LibreOffice (`soffice`), standalone `qpdf`, `ghostscript`, `tesseract`, `ocrmypdf`, `poppler`, `imagemagick`, and `wkhtmltopdf` are not installed on `PATH`. Additionally, standalone `pip.exe` is blocked by a Windows Application Control policy, whereas `python -m pip` and `python -m venv` operate normally.

---

## 2. Existing Workspace Inventory

Top-level inspection of `D:\TEST PROJECT\PDF SOFTWARE`:

| File | Size | PDF Pages | Embedded Text Chars | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `screencapture-ilovepdf-2026-12-04-20_02_21.pdf` | 2,877,799 bytes (2.74 MiB) | 3 | 0 (image-only capture) | Reference product catalogue and homepage layout expectations |
| `screencapture-ilovepdf-help-security-2026-12-04-20_07_37.pdf` | 7,566,054 bytes (7.22 MiB) | 7 | 0 (image-only capture) | Reference security communication structure (promises, retention, status, FAQ) |
| `screencapture-ilovepdf-help-terms-2026-12-04-20_09_14.pdf` | 67,205,416 bytes (64.09 MiB) | 31 | 0 (image-only capture) | Reference legal/terms/AI service boundary concepts |

### Key Takeaways from Supplied Reference Material
1. **Functional Catalogue:** Covers 32 user-facing capabilities across Organize, Optimize, Convert To PDF, Convert From PDF, Edit PDF, PDF Security, and PDF Intelligence.
2. **Original Identity Mandate:** `PDF_PLATFORM` must NOT replicate the reference red/heart branding, copyrighted copy, proprietary assets, or layout pixel-for-pixel. We adopt an original **blue-and-white visual system** with configurable branding, domain, SEO metadata, and theme tokens.
3. **Security & Legal Honesty:** Any security/retention statement exposed in the UI or policy drafts (e.g., automatic expiration, "Delete Now" controls, AI consent/disclosure, electronic appearance vs. cryptographic signatures) must strictly mirror enforced technical behavior rather than unverified marketing claims.

---

## 3. Development Hardware & OS Capabilities

Observed from `Win32_OperatingSystem`, `Win32_Processor`, and `Get-PSDrive`:

| Resource | Observed Value | Engineering Implication |
| :--- | :--- | :--- |
| OS | Microsoft Windows 11 Home Single Language (`10.0.26300`) | Native Windows paths, PowerShell 5.1 shell conventions, Win32 file locking behavior |
| CPU | 13th Gen Intel(R) Core(TM) i3-1305U (5 Cores / 6 Logical Processors) | Bound local worker concurrency (`MAX_CONCURRENT_JOBS=2` or `3`) to avoid CPU thrashing |
| RAM | 8,085,368 KB (~7.71 GiB total); ~716,596 KB (~700 MiB) free during desktop baseline | Avoid memory-heavy Docker VMs in local tests; enforce per-worker RSS monitoring and bounded rasterization DPI |
| Drive `D:` | ~118.48 GiB free (`127,221,006,336` bytes) | Ample workspace storage for virtual environments, fixtures, artifacts, and isolated test runs |
| Drive `C:` | ~37.27 GiB free (`40,014,966,784` bytes) | Keep heavy virtual environments and uploaded/temp blobs on `D:` rather than filling `C:` |

---

## 4. Runtime, Toolchain & Binary Audit

### 4.1 Available Runtimes & System Software
- **Node.js `v26.4.0`** & **`npm 11.17.0`**: Supports native ESM, TypeScript tooling, and built-in **`node:sqlite`** (`DatabaseSync`, `StatementSync`, `Session`, `backup`).
- **Python `3.12.8`**: Execution allowed (`python -m pip` works; `python -m venv` works). Note: direct `pip.exe` invocation is blocked by Windows Application Control policy; all Python tooling must invoke `python -m pip` or `.venv\Scripts\python.exe -m ...`.
- **Google Chrome `158.0.4370.45`** (`C:\Program Files\Google\Chrome\Application\chrome.exe`): Available for headless HTML-to-PDF rendering, Playwright E2E automation, responsive testing, network throttling tests, and Lighthouse performance auditing.
- **Microsoft Edge `158.0.8127.108`** (`C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`): Available for cross-browser compatibility testing.
- **Git**, **SQLite CLI (`sqlite3`)**, **Oracle Java (`java`)**, **FFmpeg `9.0.2`**: Present on `PATH`.
- **System Unicode & Indian-Script Fonts**: `Nirmala.ttc` (Devanagari/Hindi, Tamil, Telugu, Bengali, etc.), `arial.ttf`, `segoeui.ttf` confirmed present in `C:\Windows\Fonts`.
- **Microsoft Office 16 (`WINWORD.EXE`, `POWERPNT.EXE`, `EXCEL.EXE`)**: Detected on desktop host and responsive via local COM (`Version 16.0`), but **excluded from default server/production architecture** due to cross-platform portability and Microsoft unattended server licensing restrictions.

### 4.2 Missing CLI Binaries & Architecture Adaptations
| Missing CLI Tool | Traditional Role | Chosen Architecture Strategy |
| :--- | :--- | :--- |
| `qpdf` CLI | Encryption, decryption, linearization, structural repair | Use Python `pikepdf` (MPL-2.0), whose Windows/Linux binary wheels bundle `libqpdf` directly |
| `pdftoppm` / `pdftotext` / `pdfimages` / `mutool` / `gs` | PDF rendering, text/image extraction | Use `pypdfium2` (Apache-2.0/BSD-3-Clause) + `pdfplumber` (MIT) + `pdfminer.six` (MIT) — avoiding AGPL-3.0 `PyMuPDF` |
| `soffice` (LibreOffice) | Office (DOCX/PPTX/XLSX) to PDF conversion | Pluggable adapter: use `soffice --headless` in Docker/Linux where installed; use commercial-safe pure pipeline (`mammoth`/`python-docx`, `python-pptx`, `openpyxl` -> `@page` HTML -> Headless Chromium) locally and as cross-platform engine |
| `tesseract` / `ocrmypdf` | OCR on scanned PDFs (English + Indian scripts) | Pluggable OCR adapter: `easyocr` (Apache-2.0 via PyTorch, supporting `en` + Indian languages `hi`/`mr`/`ta`/`te`/`bn`) + `rapidocr-onnxruntime` (Apache-2.0) + `tesseract` adapter when available |
| `redis-server` / `psql` / `docker` | Queue broker, relational DB, container runtime | Dual-driver abstraction: `node:sqlite` + durable SQLite Job Queue locally; full PostgreSQL + Redis/BullMQ + Docker Compose configuration included under `infrastructure/docker/` |
| `cl.exe` / `msbuild.exe` | Compiling native Node.js C++ addons (`better-sqlite3`, etc.) | Avoid Node native C++ compilation requirements on Node v26 (`modules: 147`); rely on built-in `node:sqlite` locally, pure-JS `pg` for PostgreSQL, and prebuilt Python wheels inside `.venv` |
| `Get-WindowsCapability` | Checking WinRT OCR packs without admin rights | Requires OS elevation (failed as standard user); do not rely on privileged OS calls or WinRT capability installs |

---

## 5. Key Architectural Risks & Mitigations Discovered Early

1. **AGPL-3.0 Contamination Risk:** Pre-installed global Python `pymupdf` (`fitz`) is dual-licensed AGPL-3.0 / commercial (and `pdf2docx` depends on it). **Mitigation:** Prohibit importing `fitz`/`pymupdf` or `pdf2docx` anywhere inside the `PDF_PLATFORM` runtime; build all parsing, table extraction, and rendering on BSD/MIT/Apache-2.0/MPL-2.0 libraries.
2. **Stock `pdf-lib` Lacks Encryption:** Client/Node `pdf-lib` cannot read or write AES-256/AES-128 password-protected PDFs natively. **Mitigation:** Route Protect PDF, Unlock PDF, Repair PDF, and Redact PDF cleanly through Python `pikepdf` (`libqpdf`).
3. **Node v26 ABI & Missing MSVC Build Tools:** Installing Node packages requiring `node-gyp` compilation will fail on this host. **Mitigation:** Select pure-JS / N-API-free / prebuilt Next.js & Fastify packages and native `node:sqlite`.
4. **8 GB RAM Ceiling:** Concurrent Next.js builds + multiple heavy OCR/Chromium jobs can exhaust free memory. **Mitigation:** Enforce strict worker pool limits, sequential or capped `concurrency=2` execution, streaming file uploads/downloads, DPI caps based on page count/file size, and explicit cleanup of temp directories and spawned browser instances.
5. **Windows Application Control Blocking `pip.exe`:** Documented consistently in scripts and CI/dev runbooks to invoke `.venv\Scripts\python.exe -m pip` and `.venv\Scripts\python.exe` rather than bare `pip.exe`.
