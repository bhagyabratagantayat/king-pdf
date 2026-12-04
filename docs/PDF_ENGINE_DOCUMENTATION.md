# PDF ENGINE & WORKER DOCUMENTATION — PDF_PLATFORM

## 1. Execution Isolation Model

Workers execute out-of-process under `workers/run_worker.py` via `packages/pdf-engine/src/runner.ts` using `child_process.spawn(..., { shell: false })`. Inputs are copied cleanly from private storage into `runtime-storage/tmp/<jobId>/in`, job specs pass via `job_spec.json` (`0600` mode, never command-line arguments), progress events emit as `PROGRESS:{...}` lines, and temp directories are removed unconditionally inside `finally`.

## 2. Independent Output Validator (`workers/common/validator.py`)

No job is marked complete on process exit code alone. Every output artifact passes independent inspection:
- **PDFs:** `%PDF-` header check, `pypdf.PdfReader` structural parse, page count `>= 1`, encryption verification (`protect-pdf` validates unencrypted failure + valid password open; `unlock-pdf` confirms `not is_encrypted`), and `mediabox`/`Rotate` geometry check.
- **ZIP Archives:** `zipfile.is_zipfile` integrity + non-empty entry list check.
- **Office (`DOCX`, `PPTX`, `XLSX`) & Images (`JPG`) & Markdown (`MD`):** Re-opened cleanly via `python-docx`, `python-pptx`, `openpyxl`, `Pillow`, and UTF-8 text checks.

## 3. Tool-by-Tool Engine Mapping

- **Organize (`workers/pdf_worker/organize.py`):** `pypdf.PdfWriter` (`merge`, `split` + ZIP bundler, `remove-pages`, `extract-pages`, `organize-pdf` arbitrary plan with duplicate + per-page rotate).
- **Optimize (`workers/pdf_worker/optimize.py`):** `pypdf` stream deflation + duplicate/orphan stripping + `Pillow` bounded raster image optimization preserving vector text (`compress-pdf`); multi-pass header/EOF/page salvage (`repair-pdf`).
- **OCR (`workers/ocr_worker/engine.py`):** `pdfplumber` scanned-page detector + `pypdfium2` rendering + `rapidocr_onnxruntime` (or `tesseract` when installed in Docker) + `reportlab` invisible `Tr 3` Unicode text overlay (`Nirmala.ttc` / Noto).
- **Conversions (`workers/conversion_worker/`):**
  - **To PDF:** `Pillow` EXIF-normalized `jpg-to-pdf`; Headless Chromium (`--headless=new --print-to-pdf --no-pdf-header-footer`) fed by `mammoth` (`docx`), `python-pptx` (`pptx`), `openpyxl` (`xlsx`), or SSRF-verified HTML/URLs (plus automatic `soffice` LibreOffice adapter when installed).
  - **From PDF:** `pypdfium2` + `pypdf` embedded extractor (`pdf-to-jpg`), `pdfplumber` + `python-docx` (`pdf-to-word`), `pdfplumber` + `python-pptx` (`pdf-to-powerpoint`), `pdfplumber` + numeric parser + `openpyxl` (`pdf-to-excel`), and ICC sRGB `OutputIntent` + XMP `pdfaid` + embedded font descriptor validator (`pdf-to-pdfa`).
- **Edit & Forms (`workers/pdf_worker/edit.py`):** `reportlab` vector overlays merged on `pypdf.PdfWriter` (`rotate-pdf`, `add-page-numbers`, `add-watermark` over/under text & image, `edit-pdf` multi-shape/freehand/stamp overlays, `crop-pdf` box adjustment, `pdf-forms` AcroForm value update + visual flatten pass stripping `/AcroForm`).
- **Security (`workers/pdf_worker/security.py`):** `pypdf` AES-256/128 decrypt (`unlock-pdf`) & encrypt (`protect-pdf`), `pyHanko` CMS ByteRange PAdES signing + live validation + separate visual stamp (`sign-pdf`), `pypdfium2` + `Pillow` + `pdfplumber` verified permanent erasure + metadata scrub (`redact-pdf`), `difflib` + `Pillow` `ImageChops` diff report (`compare-pdf`).
- **Intelligence (`workers/ai_worker/engine.py`):** Word chunking + `scikit-learn` TF-IDF LexRank + verbatim fact extractor + optional consented LLM endpoint (`ai-summarizer`), offline `argostranslate` (`en<->hi`, `en->es`) + Headless Chromium HarfBuzz Unicode script PDF writer (`translate-pdf`), and `pdfplumber` heading/list/GFM-table/hyperlink/asset extractor (`pdf-to-markdown`).
