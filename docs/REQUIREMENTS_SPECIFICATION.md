# REQUIREMENTS SPECIFICATION — PDF_PLATFORM

**Project Identifier:** `PDF_PLATFORM` (configurable placeholder across branding, domain, theme, and SEO config)  
**Target Release Scope:** Complete Pre-Deployment Production Candidate (Local Development + Docker-Ready Production Blueprint)  
**Legal Compliance Note:** Draft policies and security controls prepared for technical alignment and legal counsel review under Indian DPDP Act 2023, IT Act 2000 (Section 43A / IT Rules), and GDPR baseline principles prior to public launch.

---

## 1. Functional Scope — Complete 32-Tool Catalogue

Every tool below MUST have a dedicated Next.js SEO landing/workspace route (`/tools/<slug>`), unique backend execution pipeline, schema-validated job parameters, real binary processing, automated unit/integration/E2E verification, and post-execution output validation. No placeholder or simulated results are permitted.

### Category A — Organize PDF
1. **Merge PDF** (`/tools/merge-pdf`)
   - Multiple file selection (PDF), drag-and-drop + accessible button reordering, page-count & first-page thumbnail preview prior to merge, merge into one validated PDF preserving total page count.
2. **Split PDF** (`/tools/split-pdf`)
   - Split by custom page ranges (`1-3, 4-5`), split every single page, split into fixed N-page intervals; return single ZIP bundle when >1 PDF or list individual downloadable files.
3. **Remove Pages** (`/tools/remove-pages`)
   - Page thumbnail grid selection, click-to-toggle multi-selection, Select All / Deselect All, explicit validation preventing removal of all pages, output new PDF with exact remaining pages.
4. **Extract Pages** (`/tools/extract-pages`)
   - Extract specific pages and custom ranges preserving user-specified or document page order, option to merge extracted pages into one PDF or export separate PDFs in ZIP.
5. **Organize PDF** (`/tools/organize-pdf`)
   - Interactive visual page thumbnails supporting drag-and-drop / keyboard reordering, per-page rotation (90/180/270 deg), page deletion, page duplication, live plan preview before rebuild.

### Category B — Optimize PDF
6. **Compress PDF** (`/tools/compress-pdf`)
   - Compression levels (`low`, `medium`, `high`), stream deflation + unused object pruning + bounded raster image downsampling/JPEG re-encoding, preserve readable text, display original vs. final byte size and real compression percentage (including honest reporting when an already compact document shrinks marginally or 0%).
7. **Repair PDF** (`/tools/repair-pdf`)
   - Structural anomaly detection (broken xref, missing/offset `%%EOF`, truncated trailers, trailing garbage, corrupt page references), multi-pass safe QPDF/pypdf salvage, structured recovery report, honest failure reporting for irrecoverable files.
8. **OCR PDF** (`/tools/ocr-pdf`)
   - Automatic detection of image-only / low-text pages, selectable OCR language(s) including English (`en`) and Indian scripts (Hindi/Devanagari `hi`, Marathi `mr`, Bengali `bn`, Tamil `ta`, Telugu `te` where supported by installed models), preserves original visual page appearance while embedding an invisible searchable Unicode text layer (`Tr 3`).

### Category C — Convert to PDF
9. **JPG to PDF** (`/tools/jpg-to-pdf`): Multi-image (JPG/PNG/WebP), reorder, EXIF orientation correction, page size (`A4`, `Letter`, `Fit`), orientation, margins, lossless-ratio scaling.
10. **Word to PDF** (`/tools/word-to-pdf`): `.docx` (and `.doc` where LibreOffice is active), page size/orientation/margin controls, formatting/table/image preservation, meaningful errors.
11. **PowerPoint to PDF** (`/tools/powerpoint-to-pdf`): `.pptx` (and `.ppt` where LibreOffice is active), slide-to-page fidelity, orientation/notes/scaling options, meaningful errors.
12. **Excel to PDF** (`/tools/excel-to-pdf`): `.xlsx`, orientation/page size/margins/gridlines/fit-to-width options, numeric & formatted cell table layout, meaningful errors.
13. **HTML to PDF** (`/tools/html-to-pdf`): HTML file/code or SSRF-screened public HTTP/HTTPS URL, page size, orientation, margins, background graphics option, Headless Chromium rendering with timeout/memory guards.

### Category D — Convert from PDF
14. **PDF to JPG** (`/tools/pdf-to-jpg`): Export all pages or selected pages as JPG (plus embedded image extraction option), selectable DPI (`72`, `150`, `300`) and quality (`60`, `80`, `95`), ZIP archive for multi-image outputs.
15. **PDF to Word** (`/tools/pdf-to-word`): DOCX generation using layout/paragraph grouping, headings, bold/italic hints, table extraction, and embedded images; explicitly documents layout reconstruction bounds on complex multi-column graphic PDFs.
16. **PDF to PowerPoint** (`/tools/pdf-to-powerpoint`): PPTX generation (`page_to_slide`), preserving exact PDF aspect ratio with selectable High-Fidelity Visual + Extracted Notes or Editable Text/Image Blocks mode.
17. **PDF to Excel** (`/tools/pdf-to-excel`): Structural table extraction across pages into `.xlsx` sheets with numeric value parsing and formatting preservation; honest error/warning if no tabular structure is detected.
18. **PDF to PDF/A** (`/tools/pdf-to-pdfa`): Selectable profiles (`PDF/A-1b`, `PDF/A-2b`, `PDF/A-3b`), embedded sRGB OutputIntent ICC profile, XMP PDF/A schema, disallowed-feature scrubbing, font-embedding & metadata compliance verification reporting exact PASS/FAIL validation breakdown.

### Category E — Edit PDF
19. **Rotate PDF** (`/tools/rotate-pdf`): Rotate all pages or selected page ranges by 90, 180, or 270 degrees clockwise with live preview.
20. **Add Page Numbers** (`/tools/add-page-numbers`): 6 margin positions, facing/mirror toggle, font family/size/color, format templates (`1`, `Page 1`, `1 / N`, `Page 1 of N`), start number, page range/skip cover, margins.
21. **Add Watermark** (`/tools/add-watermark`): Text or uploaded image watermark, opacity, rotation angle, 3x3 position grid or tiled mosaic, font/size/color, over/under layer choice, page range selection.
22. **Crop PDF** (`/tools/crop-pdf`): Interactive visual drag-crop box over live PDF canvas + numeric dimensions (`pt`/`%`), apply to selected or all pages, preserve valid `MediaBox`/`CropBox` geometry.
23. **Edit PDF** (`/tools/edit-pdf`): Interactive multi-page canvas overlay editor with text insertion/annotations, highlight rectangles, geometric shapes/arrows, freehand ink drawings, uploaded images & stamps, full Undo/Redo history stack, transparent disclosure distinguishing visual overlay additions from native stream text reflow.
24. **PDF Forms** (`/tools/pdf-forms`): Detect real `/AcroForm` fields (text, checkbox, radio, dropdown, date, signature status), accessible fill UI + canvas coordinate indicators, Save Editable Form OR Flatten Form fields into page content.

### Category F — PDF Security
25. **Unlock PDF** (`/tools/unlock-pdf`): Authorization confirmation + user-supplied password only, rate-limited, no password guessing/brute-forcing, clear honest limits on strong unknown encryption, zero password persistence in DB/logs.
26. **Protect PDF** (`/tools/protect-pdf`): User open password + optional owner permission password, AES-256 (`R=6`) and AES-128 (`R=4`) algorithm options, print/copy/modify/annotate permissions, post-encrypt verification check, zero password persistence.
27. **Sign PDF** (`/tools/sign-pdf`):
    - **Visual Appearance Mode:** Canvas-drawn signature (desktop mouse + mobile touch), styled typed signature, uploaded image signature, multi-page placement; labeled explicitly as visual appearance (not cryptographic or statutory eSign proof).
    - **Cryptographic Digital Signature Mode:** Separate workflow using user-provided PKCS#12 (`.p12`/`.pfx`) + passphrase (or clearly badged Test Self-Signed Certificate generator for QA/evaluation), creating standards-compliant CMS/PAdES `/Sig` ByteRange signature via `pyHanko` plus automated post-signing validation & existing-signature inspector.
28. **Redact PDF** (`/tools/redact-pdf`): Interactive visual area boxes AND regex/text match region finder, permanently strips underlying content-stream glyphs/images/objects intersecting redaction rects, strips metadata/hidden annotations/attachments/outlines, and verifies zero extractable text inside redacted bounds (invoking secure pixel raster-burn fallback on affected pages if stubborn stream text remains).
29. **Compare PDF** (`/tools/compare-pdf`): Dual-upload comparison returning page count delta, metadata diffs, structured line/word text diff, visual pixel-diff overlays highlighted in accent red/blue, and downloadable PDF comparison report.

### Category G — PDF Intelligence
30. **AI Summarizer** (`/tools/ai-summarizer`): Extracts readable text (+ OCR on scanned PDFs), long-document token/word chunking, separates **Verbatim Extracted Facts & Citations (with Page Numbers)** from **Generated Summaries & Key Points**. Works 100% locally via extractive LexRank/TF-IDF centrality without external data transmission, and supports optional configurable external AI provider ONLY after explicit informed user consent.
31. **Translate PDF** (`/tools/translate-pdf`): Source/target language selector, OCR fallback on scanned pages, preserves heading/paragraph/table layout cleanly in translated PDF + parallel Markdown output, embeds multilingual Unicode fonts (`Nirmala.ttc`/Noto) to prevent missing glyphs, supports offline Argos Translate language packs + optional consented external provider, and reports unavailable offline language pairs honestly.
32. **PDF to Markdown** (`/tools/pdf-to-markdown`): Headings by typographic scale hierarchy, paragraphs, bullet/numbered lists, GFM Markdown tables, preserved PDF link annotations, extracted image assets packaged in ZIP alongside `.md`.

---

## 2. Platform-Wide Non-Functional & Architectural Requirements

- **Upload System:** Drag-and-drop + mobile-compatible file picker (`accept` hints, gallery/camera friendly on Android/iOS), chunked/resumable or retryable XHR upload with real byte progress, cancellation (`AbortController`), duplicate handling, server-side magic-byte & MIME validation, zip-bomb ratio limits, configurable `MAX_FILE_SIZE_BYTES` and `MAX_FILES_PER_JOB`.
- **Processing System:** Job IDs, persistent statuses (`queued`, `processing`, `completed`, `failed`, `cancelled`, `expired`), step progress & event trail, safe retry/cancellation, wall-clock timeout enforcement, concurrency throttling, queue backpressure (`503 Service Unavailable` + `Retry-After`), worker RSS/CPU telemetry, clean temp workspace purge.
- **Download System:** Non-enumerable random download tokens with HMAC-SHA256 TTL expiration, `Content-Disposition` sanitized ASCII + RFC 5987 filenames, exact MIME types, streaming download progress headers (`Content-Length`), explicit immediate `"Delete Now"` endpoint.
- **UI/UX & Responsive:** Original cobalt-blue & crisp-white light visual palette (`PDF_PLATFORM` design tokens), full keyboard accessibility & ARIA labels (WCAG 2.2 AA target), zero horizontal overflow verified at `1440px`, `1280px`, `768px`, `390px`, `375px`, and mobile landscape (`667x375`).
- **Low-Internet & PWA:** Route-based code splitting, lazy PDF.js viewer loading, Brotli/Gzip compression, upload exponential-backoff retry, offline banner & auto-reconnect, Service Worker caching static shell assets ONLY (strictly zero caching of `/api/*`, uploads, or downloads), valid Web App Manifest (`installable` metadata).
- **Security & Retention:** Argon2/bcrypt hashed user passwords, HttpOnly/SameSite/Secure session cookies, CSRF double-submit/Origin enforcement, per-IP/user rate limits, RBAC (`guest`, `user`, `admin`), admin audit trails, security event telemetry, automated TTL deletion sweep + explicit user delete, SSRF URL blocklist, subprocess sanitization (no shell interpolation).
- **SEO & Monetization Readiness:** Clean `/tools/<slug>` SSR HTML pages, unique `<title>`/`<meta description>`/Open Graph/canonical/breadcrumbs/`FAQ` + accurate `SoftwareApplication` schema where eligible, XML `sitemap.xml`, `robots.txt`, `noindex` on `/api`, `/download`, `/account`, `/admin`; configurable tier quotas (`guest`, `free`, `pro`, `business`), `subscription_plans`, `subscriptions`, `payment_transactions` (no live gateway active), `usage_records`, `api_keys`.
