# TOOL IMPLEMENTATION MATRIX — PDF_PLATFORM

Complete engineering inventory of all 32 required modules across `packages/shared`, `packages/validation`, `apps/api`, `apps/web`, and `workers/`.

| # | Tool Name | Route | Worker Engine & Core Libraries | Input / Output Contracts | Validation Check |
|---:|:---|:---|:---|:---|:---|
| 1 | Merge PDF | `/tools/merge-pdf` | `workers/pdf_worker/organize.py` (`pypdf`) | 2..20 `.pdf` -> `merged.pdf` | Combined page count sum + valid PDF structure |
| 2 | Split PDF | `/tools/split-pdf` | `workers/pdf_worker/organize.py` (`pypdf`, `zipfile`) | 1 `.pdf` -> `split_pages.zip` or 1 PDF | Part count & page counts across archive |
| 3 | Remove Pages | `/tools/remove-pages` | `workers/pdf_worker/organize.py` (`pypdf`) | 1 `.pdf` -> `pages_removed.pdf` | Remaining pages = original - removed |
| 4 | Extract Pages | `/tools/extract-pages` | `workers/pdf_worker/organize.py` (`pypdf`, `zipfile`) | 1 `.pdf` -> `extracted.pdf` / ZIP | Exact selection order preserved |
| 5 | Organize PDF | `/tools/organize-pdf` | `workers/pdf_worker/organize.py` (`pypdf`) | 1 `.pdf` -> `organized.pdf` | Reorder, rotate, duplicate, delete plan verified |
| 6 | Compress PDF | `/tools/compress-pdf` | `workers/pdf_worker/optimize.py` (`pypdf`, `Pillow`, `pdfplumber`) | 1 `.pdf` -> `compressed.pdf` | Real byte delta + readable text preservation |
| 7 | Repair PDF | `/tools/repair-pdf` | `workers/pdf_worker/optimize.py` (`pypdf`) | 1 `.pdf` (tolerant sniff) -> `repaired.pdf` | Structural diagnosis + honest failure if fatal |
| 8 | OCR PDF | `/tools/ocr-pdf` | `workers/ocr_worker/engine.py` (`rapidocr_onnxruntime` / `tesseract`, `pypdfium2`, `reportlab`) | 1 `.pdf` -> `searchable_ocr.pdf` | Invisible `Tr 3` Unicode layer searchable |
| 9 | JPG to PDF | `/tools/jpg-to-pdf` | `workers/conversion_worker/to_pdf.py` (`Pillow`, `reportlab`) | 1..20 `.jpg/.png/.webp` -> `images_converted.pdf` | EXIF normalize + A4/Letter/Fit scaling |
| 10 | Word to PDF | `/tools/word-to-pdf` | `workers/conversion_worker/to_pdf.py` (`mammoth`+Chromium / `soffice`) | `.docx`/`.doc` -> `word_converted.pdf` | Readable pages & text verification |
| 11 | PowerPoint to PDF | `/tools/powerpoint-to-pdf` | `workers/conversion_worker/to_pdf.py` (`python-pptx`+Chromium / `soffice`) | `.pptx`/`.ppt` -> `presentation_converted.pdf` | Exact slide page dimensions + notes option |
| 12 | Excel to PDF | `/tools/excel-to-pdf` | `workers/conversion_worker/to_pdf.py` (`openpyxl`+Chromium / `soffice`) | `.xlsx`/`.xls` -> `spreadsheet_converted.pdf` | Landscape/gridline/fit-columns verification |
| 13 | HTML to PDF | `/tools/html-to-pdf` | `workers/conversion_worker/to_pdf.py` (Headless Chromium + SSRF guard) | `.html` / HTML / URL -> `webpage.pdf` | SSRF pre-check + headless print clean margin |
| 14 | PDF to JPG | `/tools/pdf-to-jpg` | `workers/conversion_worker/from_pdf.py` (`pypdfium2`, `pypdf`, `Pillow`) | `.pdf` -> JPG or `pdf_pages_jpg.zip` | Image dimensions + JPEG verify |
| 15 | PDF to Word | `/tools/pdf-to-word` | `workers/conversion_worker/from_pdf.py` (`pdfplumber`, `python-docx`) | `.pdf` -> `converted_document.docx` | Paragraphs, headings, tables, images parsed |
| 16 | PDF to PowerPoint | `/tools/pdf-to-powerpoint` | `workers/conversion_worker/from_pdf.py` (`pdfplumber`, `python-pptx`, `pypdfium2`) | `.pdf` -> `converted_slides.pptx` | Slide count matches pages cleanly |
| 17 | PDF to Excel | `/tools/pdf-to-excel` | `workers/conversion_worker/from_pdf.py` (`pdfplumber`, `openpyxl`) | `.pdf` -> `extracted_tables.xlsx` | Worksheets, rows, numeric cell parsing |
| 18 | PDF to PDF/A | `/tools/pdf-to-pdfa` | `workers/conversion_worker/from_pdf.py` (`pypdf`, `PIL.ImageCms`, `pypdfium2`) | `.pdf` -> `archival_pdfa_*.pdf` | sRGB OutputIntent + XMP + font check |
| 19 | Rotate PDF | `/tools/rotate-pdf` | `workers/pdf_worker/edit.py` (`pypdf`) | `.pdf` -> `rotated.pdf` | `/Rotate` angle 90/180/270 verified |
| 20 | Add Page Numbers | `/tools/add-page-numbers` | `workers/pdf_worker/edit.py` (`reportlab`, `pypdf`) | `.pdf` -> `numbered.pdf` | Stamped sequence numbers verified in text |
| 21 | Add Watermark | `/tools/add-watermark` | `workers/pdf_worker/edit.py` (`reportlab`, `pypdf`, `Pillow`) | `.pdf` (+ image) -> `watermarked.pdf` | Over/under transparency & angle |
| 22 | Crop PDF | `/tools/crop-pdf` | `workers/pdf_worker/edit.py` (`pypdf`) | `.pdf` -> `cropped.pdf` | `MediaBox`/`CropBox` dimensions reduced |
| 23 | Edit PDF | `/tools/edit-pdf` | `workers/pdf_worker/edit.py` (`reportlab`, `pypdf`) | `.pdf` -> `edited.pdf` | Undo/redo overlays + explicit overlay disclosure |
| 24 | PDF Forms | `/tools/pdf-forms` | `workers/pdf_worker/edit.py` (`pypdf`, `reportlab`) | `.pdf` -> `form_filled.pdf` / `form_flattened.pdf` | Text/checkbox/dropdown fill + visual flatten |
| 25 | Unlock PDF | `/tools/unlock-pdf` | `workers/pdf_worker/security.py` (`pypdf`) | Encrypted `.pdf` -> `unlocked.pdf` | Auth check + wrong password fails cleanly |
| 26 | Protect PDF | `/tools/protect-pdf` | `workers/pdf_worker/security.py` (`pypdf`, `cryptography`) | `.pdf` -> `protected.pdf` | AES-256/128 verified unopenable without password |
| 27 | Sign PDF | `/tools/sign-pdf` | `workers/pdf_worker/security.py` (`pyhanko`, `reportlab`, `cryptography`) | `.pdf` (+ `.p12`) -> `signed_*.pdf` / report | Visual vs PAdES CMS integrity verified |
| 28 | Redact PDF | `/tools/redact-pdf` | `workers/pdf_worker/security.py` (`pypdfium2`, `Pillow`, `pdfplumber`) | `.pdf` -> `redacted.pdf` | Post-redaction text extraction == empty |
| 29 | Compare PDF | `/tools/compare-pdf` | `workers/pdf_worker/security.py` (`pdfplumber`, `difflib`, `pypdfium2`, `Pillow`) | 2 `.pdf` -> `comparison_report.pdf` | Line diff + page delta + pixel highlight report |
| 30 | AI Summarizer | `/tools/ai-summarizer` | `workers/ai_worker/engine.py` (`scikit-learn`, `numpy` + optional consented endpoint) | `.pdf` -> `summary_report.md` | Verbatim facts separated from generated summary |
| 31 | Translate PDF | `/tools/translate-pdf` | `workers/ai_worker/engine.py` (`argostranslate` + Headless Chromium Unicode) | `.pdf` -> `translated_*_*.pdf` | Offline translation + Unicode Indic/Latin script |
| 32 | PDF to Markdown | `/tools/pdf-to-markdown` | `workers/ai_worker/engine.py` (`pdfplumber`, `pypdf`, `zipfile`) | `.pdf` -> `document.md` / `markdown_bundle.zip` | Headings, lists, GFM tables, links & assets |
