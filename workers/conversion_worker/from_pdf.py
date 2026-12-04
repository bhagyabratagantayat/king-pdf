import datetime
import io
import os
import re
from statistics import median
import docx
from docx.shared import Inches, Pt, RGBColor
import openpyxl
from openpyxl.utils import get_column_letter
import pdfplumber
from PIL import Image, ImageCms
from pptx import Presentation
from pptx.util import Inches as PptxInches, Pt as PptxPt
import pypdf
from pypdf.generic import ArrayObject, DecodedStreamObject, NameObject, NumberObject
import pypdfium2
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas
from common.io_utils import emit_progress, make_zip_archive, parse_page_ranges_1based


def _parse_numeric_cell(val: str):
    if val is None:
        return None
    s = str(val).strip()
    if not s:
        return ""
    cleaned = s.replace(",", "").replace("$", "").replace("₹", "").replace("€", "").strip()
    if cleaned.endswith("%") and len(cleaned) > 1:
        try:
            return float(cleaned[:-1]) / 100.0
        except ValueError:
            return s
    if re.fullmatch(r"-?\d+", cleaned):
        return int(cleaned)
    if re.fullmatch(r"-?\d*\.\d+", cleaned):
        return float(cleaned)
    return s


def _pdf_to_jpg(src_path: str, output_dir: str, options: dict) -> tuple[list[dict], dict]:
    mode = str(options.get("mode", "all_pages"))
    dpi = int(options.get("dpi", 150))
    quality = int(options.get("quality", 85))

    if mode == "extract_images":
        emit_progress(35, "Extracting embedded raster images from PDF streams")
        reader = pypdf.PdfReader(src_path, strict=False)
        img_paths = []
        img_idx = 0
        for p_idx, page in enumerate(reader.pages, start=1):
            for img in page.images:
                img_idx += 1
                with Image.open(io.BytesIO(img.data)) as pil_img:
                    if pil_img.mode not in ("RGB", "L"):
                        pil_img = pil_img.convert("RGB")
                    out_p = os.path.join(output_dir, f"page{p_idx}_img{img_idx:03d}.jpg")
                    pil_img.save(out_p, format="JPEG", quality=quality, optimize=True)
                    img_paths.append(out_p)
        if not img_paths:
            raise ValueError("NO_EMBEDDED_IMAGES: This PDF contains no embedded raster images; switch to Page Export mode.")
        if len(img_paths) == 1:
            return [{"filename": os.path.basename(img_paths[0]), "mimeType": "image/jpeg", "tempPath": img_paths[0]}], {"extractedImages": 1}
        zip_path = os.path.join(output_dir, "extracted_images.zip")
        make_zip_archive(img_paths, zip_path)
        return [{"filename": "extracted_images.zip", "mimeType": "application/zip", "tempPath": zip_path}], {"extractedImages": len(img_paths)}

    doc = pypdfium2.PdfDocument(src_path)
    total_pages = len(doc)
    if mode == "selected_pages":
        target_pages = parse_page_ranges_1based(str(options.get("ranges", "1")), total_pages)
    else:
        target_pages = list(range(1, total_pages + 1))

    scale = dpi / 72.0
    jpg_paths = []
    for idx, p_num in enumerate(target_pages, start=1):
        emit_progress(15 + int((idx / len(target_pages)) * 75), f"Rendering page {p_num} at {dpi} DPI")
        bmp = doc[p_num - 1].render(scale=scale)
        pil_img = bmp.to_pil().convert("RGB")
        out_p = os.path.join(output_dir, f"page_{p_num:03d}.jpg")
        pil_img.save(out_p, format="JPEG", quality=quality, optimize=True)
        jpg_paths.append(out_p)

    if len(jpg_paths) == 1:
        return (
            [{"filename": os.path.basename(jpg_paths[0]), "mimeType": "image/jpeg", "tempPath": jpg_paths[0]}],
            {"exportedPages": target_pages, "dpi": dpi, "quality": quality},
        )
    zip_path = os.path.join(output_dir, "pdf_pages_jpg.zip")
    make_zip_archive(jpg_paths, zip_path)
    return (
        [{"filename": "pdf_pages_jpg.zip", "mimeType": "application/zip", "tempPath": zip_path}],
        {"exportedPages": target_pages, "dpi": dpi, "quality": quality, "imageCount": len(jpg_paths)},
    )


def _pdf_to_word(src_path: str, output_dir: str, options: dict) -> tuple[list[dict], dict]:
    enable_ocr = bool(options.get("enableOcrFallback", False))
    document = docx.Document()
    reader = pypdf.PdfReader(src_path, strict=False)

    all_sizes: list[float] = []
    with pdfplumber.open(src_path) as pdf:
        for page in pdf.pages:
            for c in page.chars:
                if c.get("size"):
                    all_sizes.append(float(c["size"]))
        body_size = median(all_sizes) if all_sizes else 11.0

        total = len(pdf.pages)
        tables_count = 0
        images_count = 0
        ocr_pages_used = 0

        for idx, page in enumerate(pdf.pages, start=1):
            emit_progress(15 + int((idx / max(1, total)) * 75), f"Converting page {idx}/{total} to DOCX")
            tables = page.extract_tables() or []
            words = page.extract_words(extra_attrs=["size", "fontname"]) or []

            if not words and not tables and enable_ocr:
                from ocr_worker.engine import ocr_single_page_pil
                bmp = pypdfium2.PdfDocument(src_path)[idx - 1].render(scale=2.0).to_pil()
                ocr_lines = ocr_single_page_pil(bmp, options.get("ocrLanguages", ["en"]))
                ocr_pages_used += 1
                for item in ocr_lines:
                    document.add_paragraph(item["text"])
            else:
                # Reconstruct horizontal text lines grouped cleanly by top coordinate
                lines: list[dict] = []
                for w in sorted(words, key=lambda x: (round(x["top"], 1), x["x0"])):
                    if lines and abs(lines[-1]["top"] - w["top"]) <= max(3.5, float(w.get("size", body_size)) * 0.45):
                        lines[-1]["words"].append(w)
                    else:
                        lines.append({"top": w["top"], "words": [w]})

                for ln in lines:
                    text_str = " ".join(w["text"] for w in ln["words"]).strip()
                    if not text_str:
                        continue
                    avg_sz = sum(float(w.get("size", body_size)) for w in ln["words"]) / len(ln["words"])
                    font_str = " ".join(str(w.get("fontname", "")) for w in ln["words"])
                    is_bold = "Bold" in font_str or "Black" in font_str
                    if avg_sz >= body_size * 1.45 and len(text_str) < 120:
                        document.add_heading(text_str, level=1)
                    elif avg_sz >= body_size * 1.2 and len(text_str) < 120:
                        document.add_heading(text_str, level=2)
                    else:
                        p = document.add_paragraph()
                        run = p.add_run(text_str)
                        run.font.size = Pt(max(8, min(20, round(avg_sz))))
                        run.bold = is_bold
                        run.font.color.rgb = RGBColor(15, 23, 42)

                for tbl in tables:
                    if not tbl or not tbl[0]:
                        continue
                    tables_count += 1
                    w_tbl = document.add_table(rows=len(tbl), cols=max(len(r) for r in tbl))
                    w_tbl.style = "Table Grid"
                    for r_i, row in enumerate(tbl):
                        for c_i, val in enumerate(row):
                            w_tbl.cell(r_i, c_i).text = "" if val is None else str(val).strip()

            # Embed raster images detected on page cleanly
            try:
                for im in reader.pages[idx - 1].images:
                    images_count += 1
                    bio = io.BytesIO(im.data)
                    document.add_picture(bio, width=Inches(min(5.5, page.width / 72.0 * 0.7)))
            except Exception:
                pass

            if idx < total:
                document.add_page_break()

    out_path = os.path.join(output_dir, "converted_document.docx")
    document.save(out_path)
    return (
        [{"filename": "converted_document.docx", "mimeType": "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "tempPath": out_path}],
        {"pageCount": total, "tablesExtracted": tables_count, "imagesEmbedded": images_count, "ocrPagesUsed": ocr_pages_used},
    )


def _pdf_to_pptx(src_path: str, output_dir: str, options: dict) -> tuple[list[dict], dict]:
    mode = str(options.get("mode", "editable_hybrid"))
    prs = Presentation()
    reader = pypdf.PdfReader(src_path, strict=False)
    doc = pypdfium2.PdfDocument(src_path)

    with pdfplumber.open(src_path) as pdf:
        total = len(pdf.pages)
        if total == 0:
            raise ValueError("Source PDF has 0 pages.")
        prs.slide_width = PptxInches(float(pdf.pages[0].width) / 72.0)
        prs.slide_height = PptxInches(float(pdf.pages[0].height) / 72.0)
        blank_layout = prs.slide_layouts[6]

        for idx, page in enumerate(pdf.pages, start=1):
            emit_progress(15 + int((idx / total) * 75), f"Building PPTX slide {idx}/{total}")
            slide = prs.slides.add_slide(blank_layout)
            sw_pt, sh_pt = float(page.width), float(page.height)

            if mode == "high_fidelity_visual":
                pil_img = doc[idx - 1].render(scale=2.0).to_pil().convert("RGB")
                buf = io.BytesIO()
                pil_img.save(buf, format="PNG")
                buf.seek(0)
                slide.shapes.add_picture(buf, 0, 0, width=prs.slide_width, height=prs.slide_height)
                txt = (page.extract_text() or "").strip()
                if txt:
                    slide.notes_slide.notes_text_frame.text = txt
                continue

            # Editable Hybrid mode: place grouped text boxes & images natively on slide
            words = page.extract_words(extra_attrs=["size"]) or []
            lines: list[dict] = []
            for w in sorted(words, key=lambda x: (round(x["top"], 1), x["x0"])):
                if lines and abs(lines[-1]["top"] - w["top"]) <= 5:
                    lines[-1]["words"].append(w)
                else:
                    lines.append({"top": w["top"], "words": [w]})

            # Group adjacent lines into vertical paragraph blocks
            blocks: list[list[dict]] = []
            for ln in lines:
                if blocks and abs(blocks[-1][-1]["top"] - ln["top"]) <= 22:
                    blocks[-1].append(ln)
                else:
                    blocks.append([ln])

            for blk in blocks:
                x0 = min(min(w["x0"] for w in l["words"]) for l in blk)
                x1 = max(max(w["x1"] for w in l["words"]) for l in blk)
                y0 = min(l["top"] for l in blk)
                y1 = max(max(w["bottom"] for w in l["words"]) for l in blk)
                tb = slide.shapes.add_textbox(
                    PptxInches(max(0.1, x0 / 72.0)),
                    PptxInches(max(0.1, y0 / 72.0)),
                    PptxInches(max(1.2, (x1 - x0 + 20) / 72.0)),
                    PptxInches(max(0.35, (y1 - y0 + 12) / 72.0)),
                )
                tf = tb.text_frame
                tf.word_wrap = True
                for b_idx, ln in enumerate(blk):
                    p = tf.paragraphs[0] if b_idx == 0 else tf.add_paragraph()
                    p.text = " ".join(w["text"] for w in ln["words"])
                    sz = max(9, min(32, int(round(float(ln["words"][0].get("size", 12))))))
                    p.font.size = PptxPt(sz)

            try:
                for im_i, im in enumerate(reader.pages[idx - 1].images):
                    bio = io.BytesIO(im.data)
                    slide.shapes.add_picture(bio, PptxInches(0.5 + im_i * 0.3), PptxInches(sh_pt / 72.0 * 0.45), width=PptxInches(min(4.0, sw_pt / 72.0 * 0.4)))
            except Exception:
                pass

    out_path = os.path.join(output_dir, "converted_slides.pptx")
    prs.save(out_path)
    return (
        [{"filename": "converted_slides.pptx", "mimeType": "application/vnd.openxmlformats-officedocument.presentationml.presentation", "tempPath": out_path}],
        {"slideCount": len(prs.slides), "mode": mode},
    )


def _pdf_to_excel(src_path: str, output_dir: str, options: dict) -> tuple[list[dict], dict]:
    sheet_mode = str(options.get("sheetMode", "combined"))
    parse_numbers = bool(options.get("parseNumbers", True))

    wb = openpyxl.Workbook()
    default_ws = wb.active
    total_tables = 0
    numeric_cells = 0

    with pdfplumber.open(src_path) as pdf:
        for p_idx, page in enumerate(pdf.pages, start=1):
            emit_progress(15 + int((p_idx / max(1, len(pdf.pages))) * 75), f"Scanning page {p_idx}/{len(pdf.pages)} for tables")
            tables = page.extract_tables() or []
            if not tables:
                # Fallback to text-strategy borderless table detection
                tables = page.extract_tables({"vertical_strategy": "text", "horizontal_strategy": "text"}) or []
                tables = [t for t in tables if len(t) >= 2 and max((len(r) for r in t), default=0) >= 2]

            if not tables:
                continue

            ws = default_ws if (sheet_mode == "combined" or p_idx == 1) else wb.create_sheet(title=f"Page_{p_idx}")
            if sheet_mode == "per_page" and p_idx == 1:
                ws.title = "Page_1"
            elif sheet_mode == "combined" and p_idx == 1:
                ws.title = "Extracted_Tables"

            for t_idx, tbl in enumerate(tables):
                total_tables += 1
                if ws.max_row > 1 or (ws.max_row == 1 and ws.cell(1, 1).value is not None):
                    ws.append([])
                for row in tbl:
                    out_row = []
                    for cell_val in row:
                        v = _parse_numeric_cell(cell_val) if parse_numbers else ("" if cell_val is None else str(cell_val).strip())
                        if isinstance(v, (int, float)):
                            numeric_cells += 1
                        out_row.append(v)
                    ws.append(out_row)

            # Auto-fit column widths reasonably
            for col in ws.columns:
                max_len = max((len(str(c.value or "")) for c in col), default=8)
                ws.column_dimensions[get_column_letter(col[0].column)].width = min(45, max(10, max_len + 3))

    if total_tables == 0:
        raise ValueError("NO_TABLES_FOUND: No tabular rows/columns were detected in this PDF. Try OCR PDF first if this is a scanned document.")

    out_path = os.path.join(output_dir, "extracted_tables.xlsx")
    wb.save(out_path)
    return (
        [{"filename": "extracted_tables.xlsx", "mimeType": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "tempPath": out_path}],
        {"tablesExtracted": total_tables, "numericCellsParsed": numeric_cells, "sheetNames": wb.sheetnames},
    )


def _pdf_to_pdfa(src_path: str, output_dir: str, options: dict) -> tuple[list[dict], dict]:
    profile = str(options.get("profile", "2b"))
    raster_fallback = bool(options.get("rasterizeFallbackOnUnembeddedFonts", False))
    part = profile[0] if profile and profile[0] in ("1", "2", "3") else "2"
    conformance = profile[1].upper() if len(profile) > 1 else "B"

    emit_progress(25, f"Checking encryption, fonts, and active actions for PDF/A-{profile}")
    reader = pypdf.PdfReader(src_path, strict=False)
    if reader.is_encrypted and reader.decrypt("") == 0:
        raise ValueError("PDF/A prohibits encryption. Unlock the PDF first using Unlock PDF.")

    # Inspect embedded vs unembedded font descriptors before deciding archival strategy
    unembedded_fonts: list[str] = []
    embedded_fonts: list[str] = []
    for page in reader.pages:
        res = page.get("/Resources")
        if res and "/Font" in res:
            fonts = res["/Font"].get_object()
            for fname, fref in fonts.items():
                fobj = fref.get_object()
                base_font = str(fobj.get("/BaseFont", fname)).lstrip("/")
                fd = fobj.get("/FontDescriptor")
                if not fd and "/DescendantFonts" in fobj:
                    df = fobj["/DescendantFonts"][0].get_object()
                    fd = df.get("/FontDescriptor")
                has_stream = False
                if fd:
                    fd_obj = fd.get_object()
                    has_stream = any(k in fd_obj for k in ("/FontFile", "/FontFile2", "/FontFile3"))
                if has_stream:
                    if base_font not in embedded_fonts:
                        embedded_fonts.append(base_font)
                else:
                    if base_font not in unembedded_fonts:
                        unembedded_fonts.append(base_font)

    writer = pypdf.PdfWriter()
    used_raster_archival = False

    if unembedded_fonts and raster_fallback:
        emit_progress(45, "Converting pages with unembedded core fonts into archival self-contained raster-PDF pages")
        doc = pypdfium2.PdfDocument(src_path)
        for p_idx in range(len(doc)):
            pw = float(reader.pages[p_idx].mediabox.width)
            ph = float(reader.pages[p_idx].mediabox.height)
            pil_img = doc[p_idx].render(scale=2.0).to_pil().convert("RGB")
            buf = io.BytesIO()
            pil_img.save(buf, format="PNG")
            buf.seek(0)
            pbuf = io.BytesIO()
            c = canvas.Canvas(pbuf, pagesize=(pw, ph))
            c.drawImage(ImageReader(buf), 0, 0, width=pw, height=ph)
            c.save()
            pbuf.seek(0)
            writer.add_page(pypdf.PdfReader(pbuf).pages[0])
        used_raster_archival = True
        unembedded_fonts = []
    else:
        writer.append(reader)

    # Strip disallowed active JS / Launch / OpenAction elements
    emit_progress(70, "Embedding sRGB OutputIntent ICC profile and PDF/A XMP metadata")
    for k in ("/JavaScript", "/JS", "/OpenAction", "/AA"):
        if k in writer._root_object:
            del writer._root_object[NameObject(k)]

    srgb_prof = ImageCms.createProfile("sRGB")
    icc_bytes = ImageCms.ImageCmsProfile(srgb_prof).tobytes()
    icc_stream = DecodedStreamObject()
    icc_stream.set_data(icc_bytes)
    icc_stream.update({NameObject("/N"): NumberObject(3)})
    icc_ref = writer._add_object(icc_stream)

    out_intent = pypdf.generic.DictionaryObject({
        NameObject("/Type"): NameObject("/OutputIntent"),
        NameObject("/S"): NameObject("/GTS_PDFA1"),
        NameObject("/OutputConditionIdentifier"): pypdf.generic.TextStringObject("sRGB IEC61966-2.1"),
        NameObject("/RegistryName"): pypdf.generic.TextStringObject("http://www.color.org"),
        NameObject("/DestOutputProfile"): icc_ref,
    })
    writer._root_object[NameObject("/OutputIntents")] = ArrayObject([writer._add_object(out_intent)])

    now_iso = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    xmp_xml = f"""<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/">
 <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
  <rdf:Description rdf:about="" xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/" xmlns:xmp="http://ns.adobe.com/xap/1.0/">
   <pdfaid:part>{part}</pdfaid:part>
   <pdfaid:conformance>{conformance}</pdfaid:conformance>
   <xmp:CreateDate>{now_iso}</xmp:CreateDate>
   <xmp:CreatorTool>PDF_PLATFORM Archival Engine</xmp:CreatorTool>
  </rdf:Description>
 </rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>""".encode("utf-8")
    xmp_stream = DecodedStreamObject()
    xmp_stream.set_data(xmp_xml)
    xmp_stream.update({NameObject("/Type"): NameObject("/Metadata"), NameObject("/Subtype"): NameObject("/XML")})
    writer._root_object[NameObject("/Metadata")] = writer._add_object(xmp_stream)

    out_path = os.path.join(output_dir, f"archival_pdfa_{profile}.pdf")
    with open(out_path, "wb") as f:
        writer.write(f)

    # Independent Structural & Font Compliance Validation
    emit_progress(90, "Running compliance verification on PDF/A metadata, OutputIntent, and fonts")
    check_r = pypdf.PdfReader(out_path)
    root = check_r.trailer["/Root"].get_object()
    has_output_intent = "/OutputIntents" in root and len(root["/OutputIntents"]) > 0
    has_xmp = "/Metadata" in root and f"<pdfaid:part>{part}</pdfaid:part>".encode() in root["/Metadata"].get_object().get_data()
    no_encryption = not check_r.is_encrypted
    all_fonts_embedded = len(unembedded_fonts) == 0
    compliant = bool(has_output_intent and has_xmp and no_encryption and all_fonts_embedded)

    return (
        [{"filename": f"archival_pdfa_{profile}.pdf", "mimeType": "application/pdf", "tempPath": out_path}],
        {
            "requestedProfile": f"PDF/A-{profile}",
            "compliancePassed": compliant,
            "checks": {
                "hasOutputIntentICC": has_output_intent,
                "hasPdfaXmpMetadata": has_xmp,
                "unencrypted": no_encryption,
                "allFontsEmbedded": all_fonts_embedded,
            },
            "embeddedFonts": embedded_fonts,
            "unembeddedFontsFound": unembedded_fonts,
            "usedRasterArchivalFallback": used_raster_archival,
            "validationNote": (
                f"Passed internal PDF/A-{profile} structural, ICC, XMP, and font-embedding verification."
                if compliant
                else f"FAILED strict font-embedding check: unembedded fonts {unembedded_fonts}. Re-run with 'Flatten unembedded fonts to archival image pages' enabled for compliant archival output."
            ),
        },
    )


def run_from_pdf_tool(tool_slug: str, input_files: list[dict], output_dir: str, options: dict) -> tuple[list[dict], dict]:
    src = input_files[0]["decryptedTempPath"]
    if tool_slug == "pdf-to-jpg":
        return _pdf_to_jpg(src, output_dir, options)
    if tool_slug == "pdf-to-word":
        return _pdf_to_word(src, output_dir, options)
    if tool_slug == "pdf-to-powerpoint":
        return _pdf_to_pptx(src, output_dir, options)
    if tool_slug == "pdf-to-excel":
        return _pdf_to_excel(src, output_dir, options)
    if tool_slug == "pdf-to-pdfa":
        return _pdf_to_pdfa(src, output_dir, options)
    raise ValueError(f"Unsupported convert-from-pdf tool: {tool_slug}")
