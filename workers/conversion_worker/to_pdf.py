import base64
import html
import io
import os
import shutil
import subprocess
import mammoth
import openpyxl
from PIL import Image, ImageOps
from pptx import Presentation
from reportlab.lib.pagesizes import A4, letter
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas
from common.io_utils import emit_progress


def _find_chromium(hint: str = "") -> str | None:
    candidates = [
        hint,
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        "/usr/bin/chromium",
        "/usr/bin/chromium-browser",
        "/usr/bin/google-chrome",
    ]
    for c in candidates:
        if c and os.path.exists(c):
            return c
    for name in ("chromium", "google-chrome", "msedge"):
        found = shutil.which(name)
        if found:
            return found
    return None


def _find_libreoffice(hint: str = "") -> str | None:
    for c in (hint, r"C:\Program Files\LibreOffice\program\soffice.exe", "/usr/bin/soffice"):
        if c and os.path.exists(c):
            return c
    return shutil.which("soffice") or shutil.which("libreoffice")


def _chromium_html_to_pdf(html_or_url: str, is_url: bool, out_pdf: str, work_dir: str, options: dict, chromium_hint: str = "") -> None:
    chrome = _find_chromium(chromium_hint)
    if not chrome:
        raise RuntimeError("Headless Chromium / Edge binary not found for HTML/document rendering.")

    profile_dir = os.path.join(work_dir, "_chrome_profile")
    os.makedirs(profile_dir, exist_ok=True)
    target = html_or_url
    if not is_url:
        html_file = os.path.join(work_dir, "_render_input.html")
        with open(html_file, "w", encoding="utf-8") as f:
            f.write(html_or_url)
        target = f"file:///{html_file.replace(os.sep, '/')}"

    cmd = [
        chrome,
        "--headless=new",
        "--disable-gpu",
        "--no-first-run",
        "--no-default-browser-check",
        "--disable-extensions",
        f"--user-data-dir={profile_dir}",
        "--print-to-pdf=" + out_pdf,
        "--no-pdf-header-footer",
    ]
    if os.name != "nt":
        cmd.append("--no-sandbox")
    cmd.append(target)

    try:
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=45, check=False)
        if not os.path.exists(out_pdf) or os.path.getsize(out_pdf) == 0:
            raise RuntimeError(f"Chromium HTML-to-PDF produced no output: {proc.stderr[-300:]}")
    finally:
        shutil.rmtree(profile_dir, ignore_errors=True)


def _page_css(page_size: str = "A4", orientation: str = "portrait", margin_mm: float = 15, extra: str = "") -> str:
    return f"""
    @page {{
      size: {page_size} {orientation};
      margin: {margin_mm}mm;
    }}
    * {{ box-sizing: border-box; }}
    body {{
      font-family: 'Segoe UI', Arial, 'Nirmala UI', 'Noto Sans', sans-serif;
      color: #0f172a;
      line-height: 1.45;
      margin: 0;
      padding: 0;
      {' -webkit-print-color-adjust: exact; print-color-adjust: exact;' if True else ''}
    }}
    {extra}
    """


def _jpg_to_pdf(input_files: list[dict], output_dir: str, options: dict) -> tuple[list[dict], dict]:
    page_size_opt = str(options.get("pageSize", "A4"))
    orient_opt = str(options.get("orientation", "auto"))
    margin = float(options.get("marginPt", 18))

    base_map = {"A4": A4, "Letter": letter}
    out_path = os.path.join(output_dir, "images_converted.pdf")
    c = canvas.Canvas(out_path)

    total = len(input_files)
    for idx, item in enumerate(input_files, start=1):
        emit_progress(15 + int((idx / total) * 75), f"Placing image {idx}/{total}")
        with Image.open(item["decryptedTempPath"]) as raw_img:
            img = ImageOps.exif_transpose(raw_img)
            if img.mode not in ("RGB", "RGBA"):
                img = img.convert("RGB")
            iw, ih = img.size

            if page_size_opt == "Fit":
                pw, ph = float(iw) * 0.75 + 2 * margin, float(ih) * 0.75 + 2 * margin
            else:
                bw, bh = base_map.get(page_size_opt, A4)
                use_land = (orient_opt == "landscape") or (orient_opt == "auto" and iw > ih)
                pw, ph = (max(bw, bh), min(bw, bh)) if use_land else (min(bw, bh), max(bw, bh))

            c.setPageSize((pw, ph))
            avail_w = max(20.0, pw - 2 * margin)
            avail_h = max(20.0, ph - 2 * margin)
            scale = min(avail_w / max(1, iw), avail_h / max(1, ih))
            dw, dh = iw * scale, ih * scale
            dx = (pw - dw) / 2.0
            dy = (ph - dh) / 2.0

            img_buf = io.BytesIO()
            img.save(img_buf, format="PNG" if img.mode == "RGBA" else "JPEG", quality=92)
            img_buf.seek(0)
            c.drawImage(ImageReader(img_buf), dx, dy, width=dw, height=dh, mask="auto" if img.mode == "RGBA" else None)
            c.showPage()

    c.save()
    return (
        [{"filename": "images_converted.pdf", "mimeType": "application/pdf", "tempPath": out_path}],
        {"imageCount": total, "pageSize": page_size_opt},
    )


def _word_to_pdf(src: dict, output_dir: str, work_dir: str, options: dict, hints: dict) -> tuple[list[dict], dict]:
    ext = src["extension"].lower()
    in_path = src["decryptedTempPath"]
    soffice = _find_libreoffice(hints.get("libreofficeBin", ""))
    out_path = os.path.join(output_dir, "word_converted.pdf")

    if soffice:
        emit_progress(40, "Converting Word document via LibreOffice headless")
        subprocess.run([soffice, "--headless", "--convert-to", "pdf", "--outdir", output_dir, in_path], check=True, timeout=60)
        gen = os.path.join(output_dir, os.path.splitext(os.path.basename(in_path))[0] + ".pdf")
        if os.path.exists(gen):
            shutil.move(gen, out_path)
            return [{"filename": "word_converted.pdf", "mimeType": "application/pdf", "tempPath": out_path}], {"engine": "libreoffice"}

    if ext == ".doc":
        raise ValueError("Legacy binary .doc requires LibreOffice on server; please convert to .docx or run in LibreOffice Docker worker.")

    emit_progress(35, "Parsing DOCX markup and embedded media")
    with open(in_path, "rb") as df:
        res = mammoth.convert_to_html(df)
    css = _page_css(
        options.get("pageSize", "A4"),
        options.get("orientation", "portrait"),
        float(options.get("marginMm", 20)),
        extra="""
        h1, h2, h3 { color: #0f172a; margin-top: 1em; margin-bottom: 0.4em; }
        table { width: 100%; border-collapse: collapse; margin: 12px 0; }
        th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; font-size: 11pt; }
        img { max-width: 100%; height: auto; }
        p { margin: 0 0 8pt 0; font-size: 11pt; }
        """,
    )
    doc_html = f"<!doctype html><html><head><meta charset='utf-8'><style>{css}</style></head><body>{res.value}</body></html>"
    emit_progress(65, "Rendering styled document to PDF via Headless Chromium")
    _chromium_html_to_pdf(doc_html, False, out_path, work_dir, options, hints.get("chromiumExecutablePath", ""))
    return (
        [{"filename": "word_converted.pdf", "mimeType": "application/pdf", "tempPath": out_path}],
        {"engine": "mammoth+chromium", "warningsCount": len(res.messages)},
    )


def _pptx_to_pdf(src: dict, output_dir: str, work_dir: str, options: dict, hints: dict) -> tuple[list[dict], dict]:
    ext = src["extension"].lower()
    in_path = src["decryptedTempPath"]
    soffice = _find_libreoffice(hints.get("libreofficeBin", ""))
    out_path = os.path.join(output_dir, "presentation_converted.pdf")

    if soffice:
        emit_progress(40, "Converting PowerPoint presentation via LibreOffice headless")
        subprocess.run([soffice, "--headless", "--convert-to", "pdf", "--outdir", output_dir, in_path], check=True, timeout=60)
        gen = os.path.join(output_dir, os.path.splitext(os.path.basename(in_path))[0] + ".pdf")
        if os.path.exists(gen):
            shutil.move(gen, out_path)
            return [{"filename": "presentation_converted.pdf", "mimeType": "application/pdf", "tempPath": out_path}], {"engine": "libreoffice"}

    if ext == ".ppt":
        raise ValueError("Legacy binary .ppt requires LibreOffice on server; please save as .pptx.")

    emit_progress(35, "Extracting slides, layout boxes, tables, and images")
    prs = Presentation(in_path)
    sw_pt = prs.slide_width.pt
    sh_pt = prs.slide_height.pt
    include_notes = bool(options.get("includeNotes", False))

    slides_html: list[str] = []
    for idx, slide in enumerate(prs.slides, start=1):
        emit_progress(35 + int((idx / max(1, len(prs.slides))) * 35), f"Preparing slide {idx}/{len(prs.slides)}")
        items_html: list[str] = []
        for shape in slide.shapes:
            left_pt = getattr(shape, "left", 0) / 12700.0
            top_pt = getattr(shape, "top", 0) / 12700.0
            width_pt = getattr(shape, "width", 1270000) / 12700.0
            height_pt = getattr(shape, "height", 1270000) / 12700.0
            style = f"position:absolute;left:{left_pt:.1f}pt;top:{top_pt:.1f}pt;width:{width_pt:.1f}pt;height:{height_pt:.1f}pt;overflow:hidden;"

            if shape.has_text_frame:
                paras = []
                for p in shape.text_frame.paragraphs:
                    txt = html.escape(p.text.strip())
                    if txt:
                        font_pt = 16
                        if p.runs and p.runs[0].font.size:
                            font_pt = p.runs[0].font.size.pt
                        bold = "font-weight:700;" if (p.runs and p.runs[0].font.bold) else ""
                        paras.append(f"<div style='font-size:{font_pt:.1f}pt;{bold}margin-bottom:4pt;'>{txt}</div>")
                items_html.append(f"<div style='{style}'>{''.join(paras)}</div>")
            elif shape.has_table:
                rows_html = []
                for r in shape.table.rows:
                    cells = "".join(f"<td style='border:1px solid #cbd5e1;padding:4px 6px;font-size:11pt;'>{html.escape(c.text)}</td>" for c in r.cells)
                    rows_html.append(f"<tr>{cells}</tr>")
                items_html.append(f"<div style='{style}'><table style='width:100%;border-collapse:collapse;'>{''.join(rows_html)}</table></div>")
            elif hasattr(shape, "image"):
                try:
                    b64 = base64.b64encode(shape.image.blob).decode("ascii")
                    ct = shape.image.content_type
                    items_html.append(f"<img src='data:{ct};base64,{b64}' style='{style}object-fit:contain;' />")
                except Exception:
                    pass

        slides_html.append(
            f"<div class='slide' style='position:relative;width:{sw_pt:.1f}pt;height:{sh_pt:.1f}pt;background:#ffffff;overflow:hidden;'>"
            + "".join(items_html)
            + f"<div style='position:absolute;right:14pt;bottom:10pt;font-size:9pt;color:#64748b;'>Slide {idx}</div></div>"
        )
        if include_notes and slide.has_notes_slide:
            note_txt = slide.notes_slide.notes_text_frame.text.strip()
            if note_txt:
                slides_html.append(
                    f"<div class='slide-notes' style='box-sizing:border-box;width:{sw_pt:.1f}pt;height:{sh_pt:.1f}pt;padding:36pt;background:#f8fafc;overflow:hidden;'>"
                    f"<h3 style='margin-top:0;color:#1d4ed8;'>Speaker Notes — Slide {idx}</h3><p style='font-size:13pt;white-space:pre-wrap;'>{html.escape(note_txt)}</p></div>"
                )

    full_html = (
        "<!doctype html><html><head><meta charset='utf-8'><style>"
        f"@page {{ size: {sw_pt:.1f}pt {sh_pt:.1f}pt; margin: 0; }} body {{ margin:0; padding:0; font-family: 'Segoe UI', Arial, sans-serif; }} .slide, .slide-notes {{ page-break-after: always; }} .slide:last-child, .slide-notes:last-child {{ page-break-after: avoid; }}"
        "</style></head><body>"
        + "".join(slides_html)
        + "</body></html>"
    )
    _chromium_html_to_pdf(full_html, False, out_path, work_dir, options, hints.get("chromiumExecutablePath", ""))
    return (
        [{"filename": "presentation_converted.pdf", "mimeType": "application/pdf", "tempPath": out_path}],
        {"engine": "python-pptx+chromium", "slideCount": len(prs.slides), "includeNotes": include_notes},
    )


def _excel_to_pdf(src: dict, output_dir: str, work_dir: str, options: dict, hints: dict) -> tuple[list[dict], dict]:
    ext = src["extension"].lower()
    in_path = src["decryptedTempPath"]
    soffice = _find_libreoffice(hints.get("libreofficeBin", ""))
    out_path = os.path.join(output_dir, "spreadsheet_converted.pdf")

    if soffice:
        emit_progress(40, "Converting Excel workbook via LibreOffice headless")
        subprocess.run([soffice, "--headless", "--convert-to", "pdf", "--outdir", output_dir, in_path], check=True, timeout=60)
        gen = os.path.join(output_dir, os.path.splitext(os.path.basename(in_path))[0] + ".pdf")
        if os.path.exists(gen):
            shutil.move(gen, out_path)
            return [{"filename": "spreadsheet_converted.pdf", "mimeType": "application/pdf", "tempPath": out_path}], {"engine": "libreoffice"}

    if ext == ".xls":
        raise ValueError("Legacy binary .xls requires LibreOffice on server; please save as .xlsx.")

    emit_progress(35, "Reading sheets, cached cell values, and formatting")
    wb = openpyxl.load_workbook(in_path, data_only=True)
    target_sheet = str(options.get("sheetName", "")).strip()
    sheets = [wb[target_sheet]] if (target_sheet and target_sheet in wb.sheetnames) else wb.worksheets
    show_grid = bool(options.get("showGridlines", True))
    fit_width = bool(options.get("fitToWidth", True))

    sections: list[str] = []
    for ws in sheets:
        if ws.max_row == 0 or ws.max_column == 0:
            continue
        rows_html: list[str] = []
        for r_idx, row in enumerate(ws.iter_rows(values_only=False), start=1):
            cells_html: list[str] = []
            for cell in row:
                val = "" if cell.value is None else html.escape(str(cell.value))
                is_num = isinstance(cell.value, (int, float))
                bold = "font-weight:700;background:#eff6ff;" if (cell.font and cell.font.bold) or r_idx == 1 else ""
                align = "text-align:right;" if is_num else "text-align:left;"
                border = "border:1px solid #cbd5e1;" if show_grid else ""
                cells_html.append(f"<td style='{border}{bold}{align}padding:5px 8px;font-size:9.5pt;'>{val}</td>")
            rows_html.append(f"<tr>{''.join(cells_html)}</tr>")
        tbl_w = "width:100%;table-layout:auto;" if fit_width else ""
        sections.append(
            f"<section style='page-break-after:always;'><h2 style='color:#1d4ed8;font-size:13pt;margin:0 0 8pt 0;'>{html.escape(ws.title)}</h2>"
            f"<table style='{tbl_w}border-collapse:collapse;'>{''.join(rows_html)}</table></section>"
        )

    css = _page_css(options.get("pageSize", "A4"), options.get("orientation", "landscape"), 12)
    doc_html = f"<!doctype html><html><head><meta charset='utf-8'><style>{css}</style></head><body>{''.join(sections)}</body></html>"
    _chromium_html_to_pdf(doc_html, False, out_path, work_dir, options, hints.get("chromiumExecutablePath", ""))
    return (
        [{"filename": "spreadsheet_converted.pdf", "mimeType": "application/pdf", "tempPath": out_path}],
        {"engine": "openpyxl+chromium", "sheetsRendered": len(sections)},
    )


def _html_to_pdf(input_files: list[dict], output_dir: str, work_dir: str, options: dict, hints: dict) -> tuple[list[dict], dict]:
    source_type = str(options.get("sourceType", "html"))
    out_path = os.path.join(output_dir, "webpage.pdf")
    page_css = _page_css(
        options.get("pageSize", "A4"),
        options.get("orientation", "portrait"),
        float(options.get("marginMm", 15)),
    )

    if source_type == "url":
        url = str(options.get("url", "")).strip()
        if not url:
            raise ValueError("Public URL is required.")
        emit_progress(45, f"Rendering URL via Headless Chromium")
        _chromium_html_to_pdf(url, True, out_path, work_dir, options, hints.get("chromiumExecutablePath", ""))
        return [{"filename": "webpage.pdf", "mimeType": "application/pdf", "tempPath": out_path}], {"sourceType": "url"}

    if source_type == "file" and input_files:
        with open(input_files[0]["decryptedTempPath"], "r", encoding="utf-8", errors="replace") as f:
            raw_html = f.read()
    else:
        raw_html = str(options.get("htmlContent", "")).strip()
        if not raw_html:
            raise ValueError("Provide HTML code, an uploaded .html file, or a valid public URL.")

    wrapped = raw_html if "<html" in raw_html.lower() else f"<!doctype html><html><head><meta charset='utf-8'><style>{page_css}</style></head><body>{raw_html}</body></html>"
    if "<style>" not in wrapped:
        wrapped = wrapped.replace("</head>", f"<style>{page_css}</style></head>")
    emit_progress(55, "Printing HTML document to PDF")
    _chromium_html_to_pdf(wrapped, False, out_path, work_dir, options, hints.get("chromiumExecutablePath", ""))
    return [{"filename": "webpage.pdf", "mimeType": "application/pdf", "tempPath": out_path}], {"sourceType": source_type}


def run_to_pdf_tool(tool_slug: str, input_files: list[dict], output_dir: str, work_dir: str, options: dict, hints: dict) -> tuple[list[dict], dict]:
    if tool_slug in ("jpg-to-pdf", "png-to-pdf"):
        return _jpg_to_pdf(input_files, output_dir, options)
    if tool_slug == "word-to-pdf":
        return _word_to_pdf(input_files[0], output_dir, work_dir, options, hints)
    if tool_slug == "powerpoint-to-pdf":
        return _pptx_to_pdf(input_files[0], output_dir, work_dir, options, hints)
    if tool_slug == "excel-to-pdf":
        return _excel_to_pdf(input_files[0], output_dir, work_dir, options, hints)
    if tool_slug == "html-to-pdf":
        return _html_to_pdf(input_files, output_dir, work_dir, options, hints)
    raise ValueError(f"Unsupported convert-to-pdf tool: {tool_slug}")
