import io
import os
import shutil
import subprocess
import numpy as np
import pdfplumber
from PIL import Image
import pypdf
import pypdfium2
from reportlab.pdfgen import canvas
from common.fonts import get_unicode_font_name
from common.io_utils import emit_progress

_RAPID_OCR_INSTANCE = None


def _get_rapid_ocr():
    global _RAPID_OCR_INSTANCE
    if _RAPID_OCR_INSTANCE is None:
        from rapidocr_onnxruntime import RapidOCR
        _RAPID_OCR_INSTANCE = RapidOCR()
    return _RAPID_OCR_INSTANCE


def _tesseract_available_langs() -> list[str]:
    tbin = shutil.which("tesseract") or (r"C:\Program Files\Tesseract-OCR\tesseract.exe" if os.path.exists(r"C:\Program Files\Tesseract-OCR\tesseract.exe") else None)
    if not tbin:
        return []
    try:
        out = subprocess.run([tbin, "--list-langs"], capture_output=True, text=True, timeout=5)
        lines = [l.strip() for l in out.stdout.splitlines()[1:] if l.strip()]
        return lines
    except Exception:
        return []


def ocr_single_page_pil(pil_img: Image.Image, languages: list[str] | None = None) -> list[dict]:
    """
    Runs real OCR on a PIL image and returns list of dicts:
    {"text": str, "box": [(x0,y0),(x1,y1),(x2,y2),(x3,y3)], "confidence": float, "engine": str}
    """
    req_langs = [l.lower() for l in (languages or ["en"])]
    tess_langs = _tesseract_available_langs()
    iso_map = {"en": "eng", "hi": "hin", "mr": "mar", "ta": "tam", "te": "tel", "bn": "ben", "es": "spa", "fr": "fra"}
    wanted_tess = [iso_map.get(l, l) for l in req_langs]

    if tess_langs and all(wt in tess_langs for wt in wanted_tess):
        tbin = shutil.which("tesseract") or r"C:\Program Files\Tesseract-OCR\tesseract.exe"
        tmp_buf = io.BytesIO()
        pil_img.convert("RGB").save(tmp_buf, format="PNG")
        proc = subprocess.run(
            [tbin, "stdin", "stdout", "-l", "+".join(wanted_tess), "tsv"],
            input=tmp_buf.getvalue(),
            capture_output=True,
            timeout=30,
        )
        if proc.returncode == 0:
            tsv_lines = proc.stdout.decode("utf-8", errors="replace").splitlines()
            results = []
            for row in tsv_lines[1:]:
                cols = row.split("\t")
                if len(cols) >= 12 and cols[11].strip():
                    x, y, bw, bh = int(cols[6]), int(cols[7]), int(cols[8]), int(cols[9])
                    conf = max(0.0, float(cols[10]) / 100.0)
                    results.append({
                        "text": cols[11].strip(),
                        "box": [(x, y), (x + bw, y), (x + bw, y + bh), (x, y + bh)],
                        "confidence": conf,
                        "engine": f"tesseract({'+'.join(wanted_tess)})",
                    })
            if results:
                return results

    # Primary ONNX offline engine (Apache-2.0) — works cleanly on Windows & Linux
    ocr = _get_rapid_ocr()
    arr = np.asarray(pil_img.convert("RGB"))
    raw_res, _ = ocr(arr)
    out = []
    for item in (raw_res or []):
        box, txt, conf = item[0], str(item[1]).strip(), float(item[2])
        if txt:
            out.append({"text": txt, "box": box, "confidence": conf, "engine": "rapidocr_onnxruntime"})
    return out


def run_ocr_pdf(input_files: list[dict], output_dir: str, options: dict) -> tuple[list[dict], dict]:
    src_path = input_files[0]["decryptedTempPath"]
    languages = list(options.get("languages") or ["en"])
    mode = str(options.get("mode", "auto_scanned_only"))
    dpi = max(100, min(300, int(options.get("dpi", 180))))

    reader = pypdf.PdfReader(src_path, strict=False)
    if reader.is_encrypted and reader.decrypt("") == 0:
        raise ValueError("Document is password-protected. Unlock it first.")

    doc_pdfium = pypdfium2.PdfDocument(src_path)
    total_pages = len(reader.pages)
    font_name = get_unicode_font_name()
    scale = dpi / 72.0

    # Detect existing text char count per page
    char_counts: list[int] = []
    with pdfplumber.open(src_path) as plumber_pdf:
        for p in plumber_pdf.pages:
            char_counts.append(len((p.extract_text() or "").strip()))

    writer = pypdf.PdfWriter()
    pages_ocred: list[int] = []
    pages_skipped: list[int] = []
    engines_used: set[str] = set()
    extracted_preview: list[str] = []
    total_chars_added = 0

    for idx, page in enumerate(reader.pages, start=1):
        emit_progress(10 + int((idx / max(1, total_pages)) * 80), f"Inspecting/OCR page {idx}/{total_pages}")
        has_native_text = char_counts[idx - 1] >= 25
        if mode == "auto_scanned_only" and has_native_text:
            pages_skipped.append(idx)
            writer.add_page(page)
            continue

        pil_img = doc_pdfium[idx - 1].render(scale=scale).to_pil().convert("RGB")
        ocr_items = ocr_single_page_pil(pil_img, languages)
        pages_ocred.append(idx)

        if not ocr_items:
            writer.add_page(page)
            continue

        pw, ph = float(page.mediabox.width), float(page.mediabox.height)
        iw, ih = pil_img.size

        # Create aligned invisible searchable text layer (PDF text rendering mode Tr = 3)
        overlay_buf = io.BytesIO()
        c = canvas.Canvas(overlay_buf, pagesize=(pw, ph))
        c.setFont(font_name, 10)
        page_lines = []
        for item in ocr_items:
            engines_used.add(item["engine"])
            txt = item["text"]
            page_lines.append(txt)
            total_chars_added += len(txt)
            box = item["box"]
            bx0 = min(pt[0] for pt in box) / max(1, iw) * pw
            bx1 = max(pt[0] for pt in box) / max(1, iw) * pw
            by_top = min(pt[1] for pt in box) / max(1, ih) * ph
            by_bot = max(pt[1] for pt in box) / max(1, ih) * ph
            box_h = max(6.0, by_bot - by_top)
            box_w = max(12.0, bx1 - bx0)
            y_pdf = max(2.0, ph - by_bot)

            t_obj = c.beginText(bx0, y_pdf)
            t_obj.setTextRenderMode(3)  # Invisible searchable text preserving original scan appearance
            font_sz = max(6.0, min(36.0, box_h * 0.85))
            t_obj.setFont(font_name, font_sz)
            w_est = max(1.0, c.stringWidth(txt, font_name, font_sz))
            t_obj.setHorizScale(max(25.0, min(200.0, (box_w / w_est) * 100.0)))
            t_obj.textOut(txt)
            c.drawText(t_obj)

        c.save()
        overlay_buf.seek(0)
        overlay_page = pypdf.PdfReader(overlay_buf).pages[0]
        page.merge_page(overlay_page)
        writer.add_page(page)
        extracted_preview.append(f"[Page {idx}] " + " ".join(page_lines))

    out_path = os.path.join(output_dir, "searchable_ocr.pdf")
    with open(out_path, "wb") as f:
        writer.write(f)

    indian_requested = [l for l in languages if l in ("hi", "mr", "ta", "te", "bn")]
    tess_present = bool(_tesseract_available_langs())
    lang_warning = None
    if indian_requested and not tess_present:
        lang_warning = (
            f"Requested Indian script code(s) {indian_requested} executed via RapidOCR ONNX fallback because Tesseract Indic traineddata "
            "is not installed on this local host. Install tesseract-ocr-hin/tam/tel/ben in production container for full Indic script recall."
        )

    return (
        [{"filename": "searchable_ocr.pdf", "mimeType": "application/pdf", "tempPath": out_path}],
        {
            "pagesTotal": total_pages,
            "pagesDetectedAsScannedAndOcred": pages_ocred,
            "pagesAlreadySearchableSkipped": pages_skipped,
            "ocrLanguagesRequested": languages,
            "ocrEnginesUsed": sorted(engines_used) or ["none_needed"],
            "extractedCharsAdded": total_chars_added,
            "textPreviewSample": "\n".join(extracted_preview)[:1200],
            "languageCoverageNote": lang_warning,
        },
    )
