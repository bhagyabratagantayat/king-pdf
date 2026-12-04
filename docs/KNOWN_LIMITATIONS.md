# KNOWN LIMITATIONS & ENVIRONMENT CONSTRAINTS — PDF_PLATFORM

1. **Windows Application Control Policy on Native Unsigned Extensions (`pikepdf._core.pyd`, `rollup-win32-x64-msvc.node`, `pip.exe`):**
   - Verified on the host OS: unsigned third-party native DLLs/binaries downloaded post-OS install are blocked by Windows Smart App Control.
   - **Mitigation Implemented:** Core PDF workflows run on permitted commercial-safe libraries (`pypdf`, `pypdfium2`, `pdfplumber`, `reportlab`, `pyhanko`, `cryptography`), tests run via `node --test` + `tsx` + `pytest`, and Docker/Linux deployment configs (`infrastructure/docker/`) provision `pikepdf` cleanly.
2. **Legacy Binary Office Formats (`.doc`, `.ppt`, `.xls`) When LibreOffice Is Not Installed:**
   - The pure open-source Office pipeline supports `.docx`, `.pptx`, and `.xlsx` natively via `mammoth`/`python-pptx`/`openpyxl` + Headless Chromium. Legacy binary OLE formats (`.doc`, `.ppt`, `.xls`) require LibreOffice (`soffice --headless`); when absent locally, conversions return an explicit actionable message rather than silently garbling bytes.
3. **OCR Indian Language Packs on Windows Local Host:**
   - Default local host lacks native `tesseract-ocr` language packs (`hin`, `tam`, `tel`, `ben`), and pre-installed system `torchvision 0.28.0` mismatches `torch 2.13.0+cpu` for `easyocr`. `rapidocr_onnxruntime` (Apache-2.0) runs cleanly out-of-the-box for English/Latin and digits, while `ocr_worker/engine.py` automatically engages `tesseract` + Indic traineddata when running inside the Linux Docker worker image.
4. **Offline Translation Model Pairs (`argostranslate`):**
   - Verified offline neural packs pre-installed in `.venv`: `en -> hi`, `hi -> en`, and `en -> es`. Uninstalled target language pairs raise an honest `UNAVAILABLE_TRANSLATION_PAIR` error listing installed pairs rather than returning untranslated text.
5. **PDF/A Archival Without Rasterizing Unembedded Type1 Core Fonts:**
   - Legacy PDFs using unembedded base Type1 fonts fail strict ISO font-embedding checks unless the user keeps `'Flatten unembedded fonts'` enabled; the validator honestly distinguishes `PASS` from unembedded-font warnings.
6. **External Commercial Payment Collection & Malware Antivirus Daemon:**
   - Monetization tables (`subscription_plans`, `subscriptions`, `payment_transactions`) are provisioned cleanly with live payment collection intentionally unactivated during dev phase per instructions. Server-side magic-byte, zip-bomb, SSRF, and non-shell worker isolation run actively; external ClamAV daemon integration belongs in target production Docker deployment.
7. **Concurrent Load Scale Bounds on 8 GB Development Laptop:**
   - Benchmarks reflect single-machine capacity on Intel i3-1305U (8 GB total RAM) bounded to `MAX_CONCURRENT_JOBS=2`. Higher throughput targets (200+ concurrent heavy OCR jobs) require horizontal Redis/BullMQ worker nodes.
