import io
import os
import re
import pdfplumber
from PIL import Image
import pypdf
from pypdf.generic import DecodedStreamObject, NameObject, NumberObject
from common.io_utils import emit_progress


def _count_extracted_chars(pdf_path: str) -> int:
    total = 0
    try:
        with pdfplumber.open(pdf_path) as pdf:
            for p in pdf.pages:
                total += len((p.extract_text() or "").strip())
    except Exception:
        pass
    return total


def _run_compress_pass(src_path: str, out_path: str, max_dim: int | None, jpeg_q: int, strip_meta: bool) -> int:
    reader = pypdf.PdfReader(src_path, strict=False)
    if reader.is_encrypted:
        if reader.decrypt("") == 0:
            raise ValueError("Encrypted PDF must be unlocked with Unlock PDF before compression.")

    writer = pypdf.PdfWriter()
    writer.append(reader)

    images_optimized = 0
    total_pages = len(writer.pages)
    for idx, page in enumerate(writer.pages, start=1):
        emit_progress(25 + int((idx / max(1, total_pages)) * 55), f"Optimizing page {idx}/{total_pages}")
        page.compress_content_streams(level=9)

        if max_dim is not None:
            resources = page.get("/Resources")
            if resources and "/XObject" in resources:
                xobjs = resources["/XObject"].get_object()
                for key in list(xobjs.keys()):
                    obj = xobjs[key].get_object()
                    if obj.get("/Subtype") == "/Image" and "/SMask" not in obj:
                        try:
                            bpc = int(obj.get("/BitsPerComponent", 8))
                            if bpc == 1:
                                continue
                            w = int(obj.get("/Width", 0))
                            h = int(obj.get("/Height", 0))
                            if w * h < 4096:
                                continue
                            raw_bytes = obj.get_data()
                            if str(obj.get("/Filter")) == "/DCTDecode":
                                pil_img = Image.open(io.BytesIO(raw_bytes))
                            else:
                                color_space = str(obj.get("/ColorSpace", "/DeviceRGB"))
                                mode = "L" if "Gray" in color_space else "RGB"
                                expected = w * h * (1 if mode == "L" else 3)
                                if len(raw_bytes) < expected:
                                    continue
                                pil_img = Image.frombytes(mode, (w, h), raw_bytes[:expected])

                            if pil_img.mode not in ("RGB", "L"):
                                pil_img = pil_img.convert("RGB")
                            if max(pil_img.size) > max_dim:
                                pil_img.thumbnail((max_dim, max_dim), Image.Resampling.LANCZOS)

                            out_jpg = io.BytesIO()
                            pil_img.save(out_jpg, format="JPEG", quality=jpeg_q, optimize=True)
                            compressed_data = out_jpg.getvalue()
                            if len(compressed_data) < len(raw_bytes):
                                new_stream = DecodedStreamObject()
                                new_stream.set_data(compressed_data)
                                new_stream.update({
                                    NameObject("/Type"): NameObject("/XObject"),
                                    NameObject("/Subtype"): NameObject("/Image"),
                                    NameObject("/Width"): NumberObject(pil_img.width),
                                    NameObject("/Height"): NumberObject(pil_img.height),
                                    NameObject("/BitsPerComponent"): NumberObject(8),
                                    NameObject("/ColorSpace"): NameObject("/DeviceGray" if pil_img.mode == "L" else "/DeviceRGB"),
                                    NameObject("/Filter"): NameObject("/DCTDecode"),
                                })
                                xobjs[key] = writer._add_object(new_stream)
                                images_optimized += 1
                        except Exception:
                            continue

    writer.compress_identical_objects(remove_duplicates=True, remove_unreferenced=True)
    if strip_meta:
        writer.add_metadata({"/Producer": "KING PDF Optimizer"})

    with open(out_path, "wb") as f:
        writer.write(f)
    return images_optimized


def _compress_pdf_tool(src_path: str, output_dir: str, level: str, target_size_kb: int | None = None) -> tuple[list[dict], dict]:
    original_bytes = os.path.getsize(src_path)
    chars_before = _count_extracted_chars(src_path)
    emit_progress(20, "Reading PDF structure and image XObjects")

    out_path = os.path.join(output_dir, "compressed.pdf")
    max_dim_map = {"low": None, "medium": 1200, "high": 820}
    jpeg_q_map = {"low": 88, "medium": 70, "high": 45}
    images_optimized = _run_compress_pass(
        src_path,
        out_path,
        max_dim_map.get(level, 1200),
        jpeg_q_map.get(level, 70),
        level == "high",
    )

    if target_size_kb is not None and target_size_kb > 0:
        target_bytes = target_size_kb * 1024
        # Progressive adaptive sweeps when aiming for portal KB caps (e.g. 100KB / 200KB / 500KB)
        for dim_step, q_step in ((900, 52), (720, 38), (540, 28)):
            if os.path.getsize(out_path) <= target_bytes:
                break
            images_optimized = max(images_optimized, _run_compress_pass(src_path, out_path, dim_step, q_step, True))

    final_bytes = os.path.getsize(out_path)
    if final_bytes > original_bytes:
        # Honest guarantee: never force user to download an inflated output on already-tight vector PDFs
        with open(src_path, "rb") as rf, open(out_path, "wb") as wf:
            wf.write(rf.read())
        final_bytes = original_bytes

    chars_after = _count_extracted_chars(out_path)
    reduction_pct = round(max(0.0, ((original_bytes - final_bytes) / max(1, original_bytes)) * 100.0), 2)
    target_achieved = True if target_size_kb is None else final_bytes <= (target_size_kb * 1024)

    return (
        [{"filename": "compressed.pdf", "mimeType": "application/pdf", "tempPath": out_path}],
        {
            "level": level,
            "targetSizeKb": target_size_kb,
            "targetAchieved": target_achieved,
            "originalSizeBytes": original_bytes,
            "compressedSizeBytes": final_bytes,
            "compressionPercent": reduction_pct,
            "imagesOptimizedCount": images_optimized,
            "readableTextPreserved": chars_before == 0 or chars_after > 0,
            "textCharsBefore": chars_before,
            "textCharsAfter": chars_after,
        },
    )


def _repair_pdf_tool(src_path: str, output_dir: str, options: dict) -> tuple[list[dict], dict]:
    emit_progress(20, "Inspecting PDF header, cross-references, and trailer")
    with open(src_path, "rb") as f:
        raw = f.read()

    issues_detected: list[str] = []
    header_pos = raw.find(b"%PDF-")
    if header_pos == -1:
        raise ValueError("UNRECOVERABLE_PDF: Input file lacks a %PDF- structure header and cannot be repaired.")
    if header_pos > 0:
        issues_detected.append(f"leading_garbage_{header_pos}_bytes")
        raw = raw[header_pos:]

    if b"%%EOF" not in raw[-1024:]:
        issues_detected.append("missing_trailing_eof")
        if not raw.endswith(b"\n"):
            raw += b"\n"
        raw += b"%%EOF\n"

    if b"xref" not in raw and b"/XRef" not in raw:
        issues_detected.append("missing_or_corrupt_xref_table")

    sanitized_in = os.path.join(output_dir, "_repair_probe.pdf")
    with open(sanitized_in, "wb") as f:
        f.write(raw)

    emit_progress(50, "Attempting tolerant page-by-page structural salvage")
    try:
        reader = pypdf.PdfReader(sanitized_in, strict=False)
    except Exception as exc:
        os.remove(sanitized_in)
        raise ValueError(f"UNRECOVERABLE_PDF: Severe structural corruption prevented parsing ({exc})")

    if reader.is_encrypted and reader.decrypt("") == 0:
        os.remove(sanitized_in)
        raise ValueError("ENCRYPTED_UNRECOVERABLE: Encrypted document cannot be structurally rebuilt without password.")

    total_detected = len(reader.pages)
    if total_detected == 0:
        os.remove(sanitized_in)
        raise ValueError("UNRECOVERABLE_PDF: Zero recoverable pages found in document catalog.")

    writer = pypdf.PdfWriter()
    recovered = 0
    failed_pages: list[int] = []
    for idx in range(total_detected):
        try:
            page = reader.pages[idx]
            # Touch MediaBox and contents to verify page object integrity
            _ = float(page.mediabox.width)
            _ = page.get_contents()
            writer.add_page(page)
            recovered += 1
        except Exception:
            failed_pages.append(idx + 1)
            issues_detected.append(f"corrupt_page_{idx + 1}")

    os.remove(sanitized_in)
    if recovered == 0:
        raise ValueError("UNRECOVERABLE_PDF: All detected pages failed object integrity checks.")

    out_path = os.path.join(output_dir, "repaired.pdf")
    with open(out_path, "wb") as f:
        writer.write(f)

    status = "repaired" if recovered == total_detected else "partially_recovered"
    return (
        [{"filename": "repaired.pdf", "mimeType": "application/pdf", "tempPath": out_path}],
        {
            "recoveryStatus": status,
            "issuesDetected": issues_detected or ["minor_structural_normalization"],
            "totalDetectedPages": total_detected,
            "recoveredPages": recovered,
            "unrecoverablePageNumbers": failed_pages,
        },
    )


def run_optimize_tool(tool_slug: str, input_files: list[dict], output_dir: str, options: dict) -> tuple[list[dict], dict]:
    if tool_slug == "compress-pdf":
        raw_target = options.get("targetSizeKb")
        target_kb = int(raw_target) if raw_target is not None else None
        return _compress_pdf_tool(input_files[0]["decryptedTempPath"], output_dir, str(options.get("level", "medium")), target_kb)
    if tool_slug == "repair-pdf":
        return _repair_pdf_tool(input_files[0]["decryptedTempPath"], output_dir, options)
    raise ValueError(f"Unsupported optimize tool: {tool_slug}")
