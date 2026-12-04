import base64
import io
import os
from PIL import Image
import pypdf
from pypdf.generic import ArrayObject, BooleanObject, NameObject
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas
from common.io_utils import emit_progress, parse_page_ranges_1based


def _decode_data_url_image(data_url: str) -> Image.Image:
    if "," in data_url:
        _, b64 = data_url.split(",", 1)
    else:
        b64 = data_url
    raw = base64.b64decode(b64)
    img = Image.open(io.BytesIO(raw))
    if img.mode not in ("RGBA", "RGB"):
        img = img.convert("RGBA")
    return img


def _make_overlay_page(width: float, height: float, draw_fn) -> pypdf.PageObject:
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=(width, height))
    draw_fn(c, width, height)
    c.save()
    buf.seek(0)
    return pypdf.PdfReader(buf).pages[0]


def _compute_anchor(position: str, w: float, h: float, obj_w: float, obj_h: float, margin: float = 28.0) -> tuple[float, float]:
    horiz = "center"
    vert = "middle"
    if "left" in position:
        horiz = "left"
    elif "right" in position:
        horiz = "right"
    if "top" in position:
        vert = "top"
    elif "bottom" in position:
        vert = "bottom"

    if horiz == "left":
        x = margin + obj_w / 2.0
    elif horiz == "right":
        x = w - margin - obj_w / 2.0
    else:
        x = w / 2.0

    if vert == "bottom":
        y = margin + obj_h / 2.0
    elif vert == "top":
        y = h - margin - obj_h / 2.0
    else:
        y = h / 2.0
    return x, y


def run_edit_tool(tool_slug: str, input_files: list[dict], output_dir: str, options: dict) -> tuple[list[dict], dict]:
    src = input_files[0]
    reader = pypdf.PdfReader(src["decryptedTempPath"], strict=False)
    if reader.is_encrypted and reader.decrypt("") == 0:
        raise ValueError("Document is password-protected. Unlock it first.")
    total_pages = len(reader.pages)

    if tool_slug == "rotate-pdf":
        angle = int(options.get("angle", 90)) % 360
        apply_to = options.get("applyTo", "all")
        if apply_to == "selected":
            target_set = set(parse_page_ranges_1based(str(options.get("ranges", "")), total_pages))
        else:
            target_set = set(range(1, total_pages + 1))

        writer = pypdf.PdfWriter()
        for idx, page in enumerate(reader.pages, start=1):
            emit_progress(15 + int((idx / total_pages) * 75), f"Rotating page {idx}/{total_pages}")
            writer.add_page(page)
            if idx in target_set and angle != 0:
                writer.pages[-1].rotate(angle)

        out_path = os.path.join(output_dir, "rotated.pdf")
        with open(out_path, "wb") as f:
            writer.write(f)
        return (
            [{"filename": "rotated.pdf", "mimeType": "application/pdf", "tempPath": out_path}],
            {"rotatedPages": sorted(target_set), "angleDegrees": angle},
        )

    if tool_slug == "add-page-numbers":
        position = str(options.get("position", "bottom-center"))
        fmt = str(options.get("format", "page_n_of_total"))
        font_name = str(options.get("font", "Helvetica"))
        font_size = float(options.get("fontSize", 10))
        start_num = int(options.get("startNumber", 1))
        skip_first = bool(options.get("skipFirstPage", False))
        margin_pt = float(options.get("marginPt", 24))

        writer = pypdf.PdfWriter()
        numbered = 0
        for idx, page in enumerate(reader.pages, start=1):
            emit_progress(15 + int((idx / total_pages) * 75), f"Numbering page {idx}/{total_pages}")
            if skip_first and idx == 1:
                writer.add_page(page)
                continue

            display_n = start_num + (idx - (2 if skip_first else 1))
            total_display = start_num + (total_pages - (2 if skip_first else 1))
            if fmt == "number_only":
                label = f"{display_n}"
            elif fmt == "page_n":
                label = f"Page {display_n}"
            elif fmt == "n_of_total":
                label = f"{display_n} / {total_display}"
            else:
                label = f"Page {display_n} of {total_display}"

            pw, ph = float(page.mediabox.width), float(page.mediabox.height)

            def draw_num(c: canvas.Canvas, w: float, h: float, text=label) -> None:
                c.setFont(font_name, font_size)
                c.setFillColorRGB(0.15, 0.2, 0.3)
                y = h - margin_pt - font_size if position.startswith("top") else margin_pt
                if position.endswith("left"):
                    c.drawString(margin_pt, y, text)
                elif position.endswith("right"):
                    c.drawRightString(w - margin_pt, y, text)
                else:
                    c.drawCentredString(w / 2.0, y, text)

            overlay = _make_overlay_page(pw, ph, draw_num)
            writer.add_page(page)
            writer.pages[-1].merge_page(overlay)
            numbered += 1

        out_path = os.path.join(output_dir, "numbered.pdf")
        with open(out_path, "wb") as f:
            writer.write(f)
        return (
            [{"filename": "numbered.pdf", "mimeType": "application/pdf", "tempPath": out_path}],
            {"numberedPageCount": numbered, "position": position, "format": fmt},
        )

    if tool_slug == "add-watermark":
        kind = str(options.get("kind", "text"))
        text = str(options.get("text", "CONFIDENTIAL"))
        font_size = float(options.get("fontSize", 40))
        color_hex = str(options.get("colorHex", "#1D4ED8"))
        opacity = float(options.get("opacity", 0.25))
        rotation = float(options.get("rotation", 45))
        position = str(options.get("position", "center"))
        layer = str(options.get("layer", "over"))
        raw_ranges = str(options.get("ranges", "")).strip()
        target_set = set(parse_page_ranges_1based(raw_ranges, total_pages)) if raw_ranges else set(range(1, total_pages + 1))

        pil_wm = None
        if kind == "image" and options.get("imageDataUrl"):
            pil_wm = _decode_data_url_image(str(options["imageDataUrl"]))

        writer = pypdf.PdfWriter()
        for idx, page in enumerate(reader.pages, start=1):
            emit_progress(15 + int((idx / total_pages) * 75), f"Watermarking page {idx}/{total_pages}")
            if idx not in target_set:
                writer.add_page(page)
                continue

            pw, ph = float(page.mediabox.width), float(page.mediabox.height)

            def draw_wm(c: canvas.Canvas, w: float, h: float) -> None:
                c.saveState()
                c.setFillAlpha(opacity)
                c.setStrokeAlpha(opacity)
                if kind == "image" and pil_wm is not None:
                    img_reader = ImageReader(pil_wm)
                    max_w = w * 0.35
                    ratio = pil_wm.height / max(1, pil_wm.width)
                    draw_w, draw_h = max_w, max_w * ratio
                    positions = [(w * 0.25, h * 0.25), (w * 0.75, h * 0.25), (w * 0.5, h * 0.5), (w * 0.25, h * 0.75), (w * 0.75, h * 0.75)] if position == "tile" else [_compute_anchor(position, w, h, draw_w, draw_h)]
                    for cx, cy in positions:
                        c.saveState()
                        c.translate(cx, cy)
                        c.rotate(rotation)
                        c.drawImage(img_reader, -draw_w / 2, -draw_h / 2, width=draw_w, height=draw_h, mask="auto")
                        c.restoreState()
                else:
                    c.setFillColor(HexColor(color_hex))
                    c.setFont("Helvetica-Bold", font_size)
                    positions = [(w * 0.25, h * 0.25), (w * 0.75, h * 0.25), (w * 0.5, h * 0.5), (w * 0.25, h * 0.75), (w * 0.75, h * 0.75)] if position == "tile" else [_compute_anchor(position, w, h, len(text) * font_size * 0.5, font_size)]
                    for cx, cy in positions:
                        c.saveState()
                        c.translate(cx, cy)
                        c.rotate(rotation)
                        c.drawCentredString(0, -font_size * 0.3, text)
                        c.restoreState()
                c.restoreState()

            overlay = _make_overlay_page(pw, ph, draw_wm)
            writer.add_page(page)
            writer.pages[-1].merge_page(overlay, over=(layer != "under"))

        out_path = os.path.join(output_dir, "watermarked.pdf")
        with open(out_path, "wb") as f:
            writer.write(f)
        return (
            [{"filename": "watermarked.pdf", "mimeType": "application/pdf", "tempPath": out_path}],
            {"watermarkedPages": sorted(target_set), "kind": kind, "layer": layer},
        )

    if tool_slug == "crop-pdf":
        apply_to = str(options.get("applyTo", "all"))
        target_set = set(parse_page_ranges_1based(str(options.get("ranges", "")), total_pages)) if apply_to == "selected" else set(range(1, total_pages + 1))
        lp = float(options.get("leftPct", 0.05))
        tp = float(options.get("topPct", 0.05))
        rp = float(options.get("rightPct", 0.05))
        bp = float(options.get("bottomPct", 0.05))
        if lp + rp >= 0.9 or tp + bp >= 0.9:
            raise ValueError("Crop margins leave less than 10% remaining page area.")

        writer = pypdf.PdfWriter()
        cropped_dims = []
        for idx, page in enumerate(reader.pages, start=1):
            emit_progress(15 + int((idx / total_pages) * 75), f"Cropping page {idx}/{total_pages}")
            if idx in target_set:
                box = page.cropbox if page.cropbox else page.mediabox
                llx, lly = float(box.lower_left[0]), float(box.lower_left[1])
                urx, ury = float(box.upper_right[0]), float(box.upper_right[1])
                bw, bh = urx - llx, ury - lly
                new_llx = llx + bw * lp
                new_lly = lly + bh * bp
                new_urx = urx - bw * rp
                new_ury = ury - bh * tp
                page.mediabox.lower_left = (new_llx, new_lly)
                page.mediabox.upper_right = (new_urx, new_ury)
                page.cropbox.lower_left = (new_llx, new_lly)
                page.cropbox.upper_right = (new_urx, new_ury)
                cropped_dims.append({"page": idx, "widthPt": round(new_urx - new_llx, 2), "heightPt": round(new_ury - new_lly, 2)})
            writer.add_page(page)

        out_path = os.path.join(output_dir, "cropped.pdf")
        with open(out_path, "wb") as f:
            writer.write(f)
        return (
            [{"filename": "cropped.pdf", "mimeType": "application/pdf", "tempPath": out_path}],
            {"croppedPages": sorted(target_set), "resultingDimensions": cropped_dims[:10]},
        )

    if tool_slug == "edit-pdf":
        elements = options.get("elements", [])
        by_page: dict[int, list[dict]] = {}
        for el in elements:
            by_page.setdefault(int(el["page"]), []).append(el)

        writer = pypdf.PdfWriter()
        for idx, page in enumerate(reader.pages, start=1):
            emit_progress(15 + int((idx / total_pages) * 75), f"Applying overlays on page {idx}/{total_pages}")
            page_elems = by_page.get(idx, [])
            if page_elems:
                pw, ph = float(page.mediabox.width), float(page.mediabox.height)

                def draw_edits(c: canvas.Canvas, w: float, h: float, elems=page_elems) -> None:
                    for item in elems:
                        c.saveState()
                        col = HexColor(item.get("colorHex", "#1D4ED8"))
                        alpha = float(item.get("opacity", 1.0))
                        c.setFillColor(col)
                        c.setStrokeColor(col)
                        c.setFillAlpha(alpha)
                        c.setStrokeAlpha(alpha)

                        x = float(item.get("xPct", 0.1)) * w
                        y_top = float(item.get("yPct", 0.1)) * h
                        ew = float(item.get("wPct", 0.2)) * w
                        eh = float(item.get("hPct", 0.06)) * h
                        y = h - y_top - eh
                        etype = item.get("type")

                        if etype == "text":
                            fs = float(item.get("fontSize", 14))
                            c.setFont("Helvetica-Bold", fs)
                            c.drawString(x, h - y_top - fs, str(item.get("text", "")))
                        elif etype == "highlight":
                            c.setFillAlpha(float(item.get("opacity", 0.35)))
                            c.rect(x, y, ew, eh, stroke=0, fill=1)
                        elif etype == "rect":
                            c.setLineWidth(2)
                            c.rect(x, y, ew, eh, stroke=1, fill=0)
                        elif etype == "circle":
                            c.setLineWidth(2)
                            c.ellipse(x, y, x + ew, y + eh, stroke=1, fill=0)
                        elif etype == "line":
                            c.setLineWidth(2)
                            c.line(x, h - y_top, x + ew, h - y_top - eh)
                        elif etype == "draw":
                            pts = item.get("points") or []
                            if len(pts) >= 2:
                                c.setLineWidth(2.2)
                                p_obj = c.beginPath()
                                p_obj.moveTo(float(pts[0]["xPct"]) * w, h - float(pts[0]["yPct"]) * h)
                                for pt in pts[1:]:
                                    p_obj.lineTo(float(pt["xPct"]) * w, h - float(pt["yPct"]) * h)
                                c.drawPath(p_obj, stroke=1, fill=0)
                        elif etype == "stamp":
                            label = str(item.get("text", "APPROVED"))
                            c.setLineWidth(2)
                            c.roundRect(x, y, max(80, ew), max(28, eh), 4, stroke=1, fill=0)
                            c.setFont("Helvetica-Bold", 12)
                            c.drawCentredString(x + max(80, ew) / 2, y + max(28, eh) / 2 - 4, label)
                        elif etype == "image" and item.get("imageDataUrl"):
                            img = _decode_data_url_image(str(item["imageDataUrl"]))
                            c.drawImage(ImageReader(img), x, y, width=ew, height=eh, mask="auto")

                        c.restoreState()

                overlay = _make_overlay_page(pw, ph, draw_edits)
                writer.add_page(page)
                writer.pages[-1].merge_page(overlay)
            else:
                writer.add_page(page)

        out_path = os.path.join(output_dir, "edited.pdf")
        with open(out_path, "wb") as f:
            writer.write(f)
        return (
            [{"filename": "edited.pdf", "mimeType": "application/pdf", "tempPath": out_path}],
            {
                "elementsAppliedCount": len(elements),
                "overlayEditDisclosure": "Annotations, drawings, highlights, stamps, and text boxes added as clean vector/image overlays; original embedded text streams were preserved.",
            },
        )

    if tool_slug == "pdf-forms":
        fields_input: dict = options.get("fields", {})
        flatten = bool(options.get("flatten", False))
        writer = pypdf.PdfWriter()
        writer.append(reader)

        detected = reader.get_fields() or {}
        if not detected:
            raise ValueError("NO_FORM_FIELDS: This PDF contains no interactive AcroForm fields. Use Edit PDF to overlay text onto non-interactive PDFs.")

        emit_progress(45, f"Updating {len(fields_input)} interactive form field(s)")
        normalized_values: dict[str, str] = {}
        for k, v in fields_input.items():
            if isinstance(v, bool):
                normalized_values[k] = "/Yes" if v else "/Off"
            else:
                normalized_values[k] = str(v)

        for p_idx, page in enumerate(writer.pages, start=1):
            if normalized_values:
                writer.update_page_form_field_values(page, normalized_values, auto_regenerate=False)

            if flatten:
                # Visually draw updated field values at widget rects and strip interactive widgets + AcroForm
                annots = list(page.get("/Annots") or [])
                pw, ph = float(page.mediabox.width), float(page.mediabox.height)
                draw_ops: list[tuple[float, float, float, float, str, bool]] = []
                kept_annots = []
                for a_ref in annots:
                    a_obj = a_ref.get_object()
                    if a_obj.get("/Subtype") == "/Widget":
                        t_name = str(a_obj.get("/T") or "")
                        if not t_name and a_obj.get("/Parent"):
                            t_name = str(a_obj["/Parent"].get_object().get("/T") or "")
                        rect = a_obj.get("/Rect")
                        ft = str(a_obj.get("/FT") or "/Tx")
                        if not ft and a_obj.get("/Parent"):
                            ft = str(a_obj["/Parent"].get_object().get("/FT") or "/Tx")
                        val = normalized_values.get(t_name, str(a_obj.get("/V") or ""))
                        if rect and len(rect) == 4:
                            x0, y0, x1, y1 = [float(x) for x in rect]
                            is_btn = ft == "/Btn"
                            draw_ops.append((x0, y0, x1, y1, val, is_btn))
                    else:
                        kept_annots.append(a_ref)

                if draw_ops:
                    def draw_flat(c: canvas.Canvas, _w: float, _h: float, ops=draw_ops) -> None:
                        for x0, y0, x1, y1, val, is_btn in ops:
                            c.saveState()
                            c.setFillColorRGB(0.05, 0.1, 0.2)
                            if is_btn:
                                if val in ("/Yes", "/On", "true", "True", "Yes"):
                                    c.setFont("Helvetica-Bold", max(8, min(14, y1 - y0)))
                                    c.drawCentredString((x0 + x1) / 2, y0 + 2, "X")
                            else:
                                fs = max(8.0, min(12.0, (y1 - y0) * 0.65))
                                c.setFont("Helvetica", fs)
                                c.drawString(x0 + 3, y0 + max(2.0, ((y1 - y0) - fs) / 2.0), val.lstrip("/"))
                            c.restoreState()

                    overlay = _make_overlay_page(pw, ph, draw_flat)
                    page.merge_page(overlay)
                page[NameObject("/Annots")] = ArrayObject(kept_annots)

        if flatten and "/AcroForm" in writer._root_object:
            del writer._root_object[NameObject("/AcroForm")]
        elif not flatten and "/AcroForm" in writer._root_object:
            acro = writer._root_object["/AcroForm"].get_object()
            acro[NameObject("/NeedAppearances")] = BooleanObject(True)

        out_name = "form_flattened.pdf" if flatten else "form_filled.pdf"
        out_path = os.path.join(output_dir, out_name)
        with open(out_path, "wb") as f:
            writer.write(f)
        return (
            [{"filename": out_name, "mimeType": "application/pdf", "tempPath": out_path}],
            {"detectedFieldCount": len(detected), "updatedFieldsCount": len(normalized_values), "flattened": flatten},
        )

    raise ValueError(f"Unsupported edit tool: {tool_slug}")
