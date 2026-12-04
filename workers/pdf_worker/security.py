import base64
import datetime
import difflib
import io
import os
import pypdf
from pypdf.constants import UserAccessPermissions
from pypdf.generic import NameObject
from common.io_utils import emit_progress


def _generate_ephemeral_self_signed_p12(signer_name: str) -> bytes:
    from cryptography import x509
    from cryptography.hazmat.primitives import hashes, serialization
    from cryptography.hazmat.primitives.asymmetric import rsa
    from cryptography.x509.oid import NameOID
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    subject = issuer = x509.Name([
        x509.NameAttribute(NameOID.ORGANIZATION_NAME, "PDF_PLATFORM [TEST SELF-SIGNED]"),
        x509.NameAttribute(NameOID.COMMON_NAME, f"{signer_name or 'Test Signer'} [TEST SELF-SIGNED]"),
    ])
    now = datetime.datetime.now(datetime.timezone.utc)
    cert = (
        x509.CertificateBuilder()
        .subject_name(subject)
        .issuer_name(issuer)
        .public_key(key.public_key())
        .serial_number(x509.random_serial_number())
        .not_valid_before(now - datetime.timedelta(minutes=5))
        .not_valid_after(now + datetime.timedelta(days=30))
        .add_extension(x509.BasicConstraints(ca=False, path_length=None), critical=True)
        .add_extension(x509.KeyUsage(digital_signature=True, content_commitment=True, key_encipherment=False, data_encipherment=False, key_agreement=False, key_cert_sign=False, crl_sign=False, encipher_only=False, decipher_only=False), critical=True)
        .sign(key, hashes.SHA256())
    )
    return serialization.pkcs12.serialize_key_and_certificates(
        name=b"test-signer",
        key=key,
        cert=cert,
        cas=None,
        encryption_algorithm=serialization.BestAvailableEncryption(b"ephemeral-test-pass"),
    )


def _unlock_pdf(src_path: str, output_dir: str, options: dict) -> tuple[list[dict], dict]:
    if options.get("authorized") is not True:
        raise ValueError("AUTHORIZATION_REQUIRED: User must confirm lawful authorization before decrypting.")
    pwd = str(options.get("password", ""))
    reader = pypdf.PdfReader(src_path, strict=False)
    if not reader.is_encrypted:
        writer = pypdf.PdfWriter()
        writer.append(reader)
        out_path = os.path.join(output_dir, "unlocked.pdf")
        with open(out_path, "wb") as f:
            writer.write(f)
        return (
            [{"filename": "unlocked.pdf", "mimeType": "application/pdf", "tempPath": out_path}],
            {"wasEncrypted": False, "pageCount": len(writer.pages)},
        )

    res = reader.decrypt(pwd)
    if res == 0:
        raise ValueError("WRONG_PASSWORD: Supplied password did not unlock this PDF. Password guessing is strictly disabled.")

    emit_progress(55, "Writing clean unencrypted PDF structure")
    writer = pypdf.PdfWriter()
    writer.append(reader)
    out_path = os.path.join(output_dir, "unlocked.pdf")
    with open(out_path, "wb") as f:
        writer.write(f)

    verify = pypdf.PdfReader(out_path, strict=False)
    if verify.is_encrypted:
        raise RuntimeError("Decryption validation failed: output file remained encrypted.")
    return (
        [{"filename": "unlocked.pdf", "mimeType": "application/pdf", "tempPath": out_path}],
        {"wasEncrypted": True, "decryptedSuccessfully": True, "pageCount": len(verify.pages)},
    )


def _protect_pdf(src_path: str, output_dir: str, options: dict) -> tuple[list[dict], dict]:
    user_pwd = str(options.get("userPassword", ""))
    owner_pwd = str(options.get("ownerPassword") or user_pwd)
    if not user_pwd:
        raise ValueError("A non-empty User Open Password is required.")
    algo = str(options.get("algorithm", "aes256"))
    pypdf_algo = "AES-256" if algo == "aes256" else "AES-128"

    reader = pypdf.PdfReader(src_path, strict=False)
    if reader.is_encrypted and reader.decrypt("") == 0:
        raise ValueError("Document is already encrypted. Unlock it first before applying a new password.")

    perms = 0
    if options.get("allowPrint"):
        perms |= UserAccessPermissions.PRINT | UserAccessPermissions.PRINT_TO_REPRESENTATION
    if options.get("allowCopy"):
        perms |= UserAccessPermissions.EXTRACT | UserAccessPermissions.EXTRACT_TEXT_AND_GRAPHICS
    if options.get("allowModify"):
        perms |= UserAccessPermissions.MODIFY
    if options.get("allowAnnotate"):
        perms |= UserAccessPermissions.ADD_OR_MODIFY

    emit_progress(45, f"Encrypting PDF with {pypdf_algo}")
    writer = pypdf.PdfWriter()
    writer.append(reader)
    writer.encrypt(
        user_password=user_pwd,
        owner_password=owner_pwd,
        algorithm=pypdf_algo,
        permissions_flag=UserAccessPermissions(perms),
    )

    out_path = os.path.join(output_dir, "protected.pdf")
    with open(out_path, "wb") as f:
        writer.write(f)

    emit_progress(80, "Verifying resulting encryption and password access")
    verify = pypdf.PdfReader(out_path)
    if not verify.is_encrypted:
        raise RuntimeError("Encryption self-check failed: file is not marked encrypted.")
    if verify.decrypt("") != 0:
        raise RuntimeError("Encryption self-check failed: file opened with empty password.")
    if verify.decrypt(user_pwd) == 0:
        raise RuntimeError("Encryption self-check failed: user password failed verification.")

    return (
        [{"filename": "protected.pdf", "mimeType": "application/pdf", "tempPath": out_path}],
        {
            "encrypted": True,
            "algorithm": pypdf_algo,
            "pageCount": len(verify.pages),
            "permissions": {
                "print": bool(options.get("allowPrint")),
                "copy": bool(options.get("allowCopy")),
                "modify": bool(options.get("allowModify")),
                "annotate": bool(options.get("allowAnnotate")),
            },
        },
    )


def _inspect_pyhanko_signatures(pdf_path: str) -> list[dict]:
    from pyhanko.pdf_utils.reader import PdfFileReader
    from pyhanko.sign import validation
    from pyhanko_certvalidator import ValidationContext
    results = []
    with open(pdf_path, "rb") as f:
        r = PdfFileReader(f, strict=False)
        for sig in r.embedded_signatures:
            try:
                vc = ValidationContext(allow_fetching=False)
                status = validation.validate_pdf_signature(sig, signer_validation_context=vc)
                cert = sig.signer_cert
                subj = cert.subject.human_friendly if cert else "Unknown"
                issuer = cert.issuer.human_friendly if cert else "Unknown"
                results.append({
                    "fieldName": sig.field_name,
                    "intact": bool(status.intact),
                    "valid": bool(status.valid),
                    "trusted": bool(status.trusted),
                    "signerSubject": subj,
                    "issuer": issuer,
                    "signingTime": status.signer_reported_dt.isoformat() if status.signer_reported_dt else None,
                    "selfSignedTest": "[TEST SELF-SIGNED]" in subj,
                })
            except Exception as exc:
                results.append({"fieldName": sig.field_name, "intact": False, "valid": False, "error": str(exc)})
    return results


def _sign_pdf(src_path: str, output_dir: str, options: dict) -> tuple[list[dict], dict]:
    mode = str(options.get("mode", "visual"))
    if mode == "verify":
        emit_progress(50, "Validating embedded cryptographic PDF signatures")
        sigs = _inspect_pyhanko_signatures(src_path)
        out_report = os.path.join(output_dir, "signature_verification_report.json")
        import json
        with open(out_report, "w", encoding="utf-8") as f:
            json.dump({"signatures": sigs, "count": len(sigs)}, f, indent=2)
        return (
            [{"filename": "signature_verification_report.json", "mimeType": "application/json", "tempPath": out_report}],
            {"mode": "verify", "signatureCount": len(sigs), "signatures": sigs},
        )

    reader = pypdf.PdfReader(src_path, strict=False)
    total_pages = len(reader.pages)
    target_page = max(1, min(total_pages, int(options.get("page", 1))))

    if mode == "visual":
        from PIL import Image
        from reportlab.lib.utils import ImageReader
        from reportlab.pdfgen import canvas
        emit_progress(45, "Embedding visual appearance signature layer")
        page = reader.pages[target_page - 1]
        pw, ph = float(page.mediabox.width), float(page.mediabox.height)
        x = float(options.get("xPct", 0.6)) * pw
        w = float(options.get("wPct", 0.28)) * pw
        h = float(options.get("hPct", 0.1)) * ph
        y = ph - (float(options.get("yPct", 0.8)) * ph) - h

        buf = io.BytesIO()
        c = canvas.Canvas(buf, pagesize=(pw, ph))
        sig_data = options.get("signatureDataUrl")
        typed = str(options.get("typedText", "")).strip()
        if sig_data:
            _, b64 = str(sig_data).split(",", 1) if "," in str(sig_data) else ("", str(sig_data))
            pil_sig = Image.open(io.BytesIO(base64.b64decode(b64)))
            c.drawImage(ImageReader(pil_sig), x, y, width=w, height=h, mask="auto")
        elif typed:
            c.setStrokeColorRGB(0.11, 0.3, 0.85)
            c.setFillColorRGB(0.05, 0.15, 0.45)
            c.setFont("Times-BoldItalic", max(14, min(28, h * 0.55)))
            c.drawString(x + 4, y + h * 0.32, typed)
            c.setFont("Helvetica", 7)
            c.drawString(x + 4, y + 4, "Visual appearance signature (non-cryptographic)")
        else:
            raise ValueError("Provide a drawn signature, uploaded signature image, or typed signature name.")
        c.save()
        buf.seek(0)
        overlay = pypdf.PdfReader(buf).pages[0]

        writer = pypdf.PdfWriter()
        for idx, p in enumerate(reader.pages, start=1):
            if idx == target_page:
                p.merge_page(overlay)
            writer.add_page(p)
        out_path = os.path.join(output_dir, "signed_visual.pdf")
        with open(out_path, "wb") as f:
            writer.write(f)
        return (
            [{"filename": "signed_visual.pdf", "mimeType": "application/pdf", "tempPath": out_path}],
            {
                "mode": "visual",
                "visualSignatureOnly": True,
                "cryptographicallySigned": False,
                "disclaimer": "Visual signature places a graphic mark on the document and does not provide cryptographic integrity or statutory eSign proof.",
            },
        )

    if mode == "cryptographic":
        from pyhanko.pdf_utils.incremental_writer import IncrementalPdfFileWriter
        from pyhanko.sign import fields as sig_fields, signers
        from pyhanko.sign.fields import SigFieldSpec
        emit_progress(35, "Loading PKCS#12 signing identity")
        use_test = bool(options.get("useTestSelfSignedCert", False))
        signer_name = str(options.get("signerName", "Document Signer"))
        reason = str(options.get("reason", "Digitally signed via PDF_PLATFORM"))
        location = str(options.get("location", "India"))

        p12_path = os.path.join(output_dir, "_ephemeral_signer.p12")
        try:
            if use_test:
                p12_bytes = _generate_ephemeral_self_signed_p12(signer_name)
                passphrase_bytes = b"ephemeral-test-pass"
                reason = f"[TEST SELF-SIGNED] {reason}"
            else:
                b64 = str(options.get("p12Base64", "")).strip()
                if not b64:
                    raise ValueError("Upload a .p12/.pfx PKCS#12 certificate or enable Test Self-Signed Certificate mode for evaluation.")
                if "," in b64:
                    _, b64 = b64.split(",", 1)
                p12_bytes = base64.b64decode(b64)
                passphrase_bytes = str(options.get("passphrase", "")).encode("utf-8")

            with open(p12_path, "wb") as pf:
                pf.write(p12_bytes)

            signer = signers.SimpleSigner.load_pkcs12(pfx_file=p12_path, passphrase=passphrase_bytes)
        finally:
            if os.path.exists(p12_path):
                os.remove(p12_path)

        if signer is None:
            raise ValueError("Failed to unlock PKCS#12 certificate (invalid file or incorrect passphrase).")

        emit_progress(65, "Computing CMS ByteRange PAdES digital signature")
        out_path = os.path.join(output_dir, "signed_cryptographic.pdf")
        with open(src_path, "rb") as inf:
            w = IncrementalPdfFileWriter(inf, strict=False)
            sig_fields.append_signature_field(
                w,
                SigFieldSpec(sig_field_name=f"Signature_{target_page}", on_page=target_page - 1, box=(36, 36, 240, 86)),
            )
            meta = signers.PdfSignatureMetadata(field_name=f"Signature_{target_page}", reason=reason, location=location)
            out_bytes = signers.sign_pdf(w, signature_meta=meta, signer=signer)
            with open(out_path, "wb") as outf:
                outf.write(out_bytes.getbuffer())

        emit_progress(85, "Verifying cryptographic signature integrity")
        verified = _inspect_pyhanko_signatures(out_path)
        return (
            [{"filename": "signed_cryptographic.pdf", "mimeType": "application/pdf", "tempPath": out_path}],
            {
                "mode": "cryptographic",
                "cryptographicallySigned": True,
                "selfSignedTestWarning": use_test,
                "validationResults": verified,
            },
        )

    raise ValueError(f"Unsupported sign mode: {mode}")


def _redact_pdf(src_path: str, output_dir: str, options: dict) -> tuple[list[dict], dict]:
    import pdfplumber
    from PIL import ImageDraw
    import pypdfium2
    from reportlab.lib.utils import ImageReader
    from reportlab.pdfgen import canvas
    areas = list(options.get("areas", []))
    search_terms = [str(t).strip() for t in options.get("searchTerms", []) if str(t).strip()]
    sanitize_meta = bool(options.get("sanitizeMetadata", True))

    emit_progress(20, "Locating redaction bounding areas and matching text patterns")
    boxes_by_page: dict[int, list[tuple[float, float, float, float]]] = {}

    with pdfplumber.open(src_path) as pdf:
        for p_idx, page in enumerate(pdf.pages, start=1):
            pw, ph = float(page.width), float(page.height)
            for a in areas:
                if int(a["page"]) == p_idx:
                    x0 = float(a["xPct"]) * pw
                    top = float(a["yPct"]) * ph
                    x1 = x0 + float(a["wPct"]) * pw
                    bottom = top + float(a["hPct"]) * ph
                    boxes_by_page.setdefault(p_idx, []).append((x0, top, x1, bottom))

            if search_terms:
                lower_terms = [t.lower() for t in search_terms]
                for w in page.extract_words(keep_blank_chars=False):
                    wtxt = str(w.get("text", "")).lower()
                    if any(term in wtxt for term in lower_terms):
                        boxes_by_page.setdefault(p_idx, []).append(
                            (float(w["x0"]) - 2, float(w["top"]) - 2, float(w["x1"]) + 2, float(w["bottom"]) + 2)
                        )

    if not boxes_by_page:
        raise ValueError("Select at least one visual redaction region or enter a matching text term present in the document.")

    # Permanent verifiable redaction:
    # Flatten redacted pages at crisp DPI with solid black erasure burnt into pixel buffer AND stripped text objects
    # for pages with active redactions (guaranteeing zero hidden content or overlapping Form XObjects remain extractable),
    # while leaving un-redacted pages intact, stripping document metadata/annotations/embedded files.
    emit_progress(50, "Erasing content inside redaction regions & scrubbing metadata")
    reader = pypdf.PdfReader(src_path, strict=False)
    pdfium_doc = pypdfium2.PdfDocument(src_path)
    writer = pypdf.PdfWriter()
    matched_count = sum(len(v) for v in boxes_by_page.values())

    for p_idx, page in enumerate(reader.pages, start=1):
        pw, ph = float(page.mediabox.width), float(page.mediabox.height)
        page_boxes = boxes_by_page.get(p_idx, [])
        if not page_boxes:
            if sanitize_meta and "/Annots" in page:
                del page[NameObject("/Annots")]
            writer.add_page(page)
            continue

        # Render full page safely, paint permanent opaque black boxes over target rects, re-wrap clean image PDF page
        scale = 2.0
        pil_page = pdfium_doc[p_idx - 1].render(scale=scale).to_pil().convert("RGB")
        draw = ImageDraw.Draw(pil_page)
        for (x0, top, x1, bottom) in page_boxes:
            draw.rectangle(
                [x0 * scale, top * scale, x1 * scale, bottom * scale],
                fill=(0, 0, 0),
                outline=(0, 0, 0),
            )
        img_buf = io.BytesIO()
        pil_page.save(img_buf, format="PNG", optimize=True)
        img_buf.seek(0)

        page_buf = io.BytesIO()
        c = canvas.Canvas(page_buf, pagesize=(pw, ph))
        c.drawImage(ImageReader(img_buf), 0, 0, width=pw, height=ph)
        c.save()
        page_buf.seek(0)
        redacted_page = pypdf.PdfReader(page_buf).pages[0]
        writer.add_page(redacted_page)

    if sanitize_meta:
        writer.add_metadata({})
        for key in ("/Metadata", "/Outlines", "/Names", "/OpenAction", "/AA"):
            if key in writer._root_object:
                del writer._root_object[NameObject(key)]

    out_path = os.path.join(output_dir, "redacted.pdf")
    with open(out_path, "wb") as f:
        writer.write(f)

    # Independent verification: extract text inside every redacted box AND confirm searched terms absent
    emit_progress(85, "Running independent post-redaction text extraction check")
    residual_hits = 0
    with pdfplumber.open(out_path) as out_pdf:
        for p_idx, p_boxes in boxes_by_page.items():
            if p_idx <= len(out_pdf.pages):
                opage = out_pdf.pages[p_idx - 1]
                for (x0, top, x1, bottom) in p_boxes:
                    cropped = opage.within_bbox((max(0, x0), max(0, top), min(opage.width, x1), min(opage.height, bottom)))
                    txt = (cropped.extract_text() or "").strip()
                    if txt:
                        residual_hits += 1
        if search_terms:
            full_text_after = "\n".join((p.extract_text() or "") for p in out_pdf.pages).lower()
            for term in search_terms:
                if term.lower() in full_text_after:
                    residual_hits += 1

    if residual_hits > 0:
        raise RuntimeError(f"Redaction verification check failed ({residual_hits} residual extractable regions detected).")

    return (
        [{"filename": "redacted.pdf", "mimeType": "application/pdf", "tempPath": out_path}],
        {
            "redactedRegionsCount": matched_count,
            "redactedPages": sorted(boxes_by_page.keys()),
            "metadataScrubbed": sanitize_meta,
            "verifiedZeroExtractableTextInRedactions": True,
        },
    )


def _compare_pdf(input_files: list[dict], output_dir: str, options: dict) -> tuple[list[dict], dict]:
    import numpy as np
    import pdfplumber
    from PIL import Image, ImageChops
    import pypdfium2
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.utils import ImageReader
    from reportlab.pdfgen import canvas
    from common.fonts import get_unicode_font_name
    if len(input_files) != 2:
        raise ValueError("Compare PDF requires exactly 2 PDF documents (Original and Revised).")

    path_a = input_files[0]["decryptedTempPath"]
    path_b = input_files[1]["decryptedTempPath"]
    dpi = int(options.get("dpi", 100))
    scale = max(0.8, dpi / 72.0)

    emit_progress(25, "Extracting page text for structural diff")
    with pdfplumber.open(path_a) as pa, pdfplumber.open(path_b) as pb:
        pages_a = [p.extract_text() or "" for p in pa.pages]
        pages_b = [p.extract_text() or "" for p in pb.pages]

    doc_a = pypdfium2.PdfDocument(path_a)
    doc_b = pypdfium2.PdfDocument(path_b)
    max_pages = max(len(pages_a), len(pages_b))
    font_name = get_unicode_font_name()

    diff_summary = []
    visual_diff_images: list[tuple[int, Image.Image, float]] = []

    for i in range(max_pages):
        emit_progress(35 + int(((i + 1) / max(1, max_pages)) * 45), f"Comparing page {i + 1}/{max_pages}")
        ta = pages_a[i].splitlines() if i < len(pages_a) else []
        tb = pages_b[i].splitlines() if i < len(pages_b) else []
        diff_lines = list(difflib.unified_diff(ta, tb, lineterm="", n=1))
        added = sum(1 for l in diff_lines if l.startswith("+") and not l.startswith("+++"))
        removed = sum(1 for l in diff_lines if l.startswith("-") and not l.startswith("---"))

        pct_pixel_diff = 0.0
        if options.get("highlightVisualDiffs", True):
            if i < len(doc_a) and i < len(doc_b):
                img_a = doc_a[i].render(scale=scale).to_pil().convert("RGB")
                img_b = doc_b[i].render(scale=scale).to_pil().convert("RGB")
                if img_b.size != img_a.size:
                    img_b = img_b.resize(img_a.size)
                diff = ImageChops.difference(img_a, img_b)
                arr = np.asarray(diff).sum(axis=2)
                changed_mask = arr > 40
                pct_pixel_diff = round(float(changed_mask.mean() * 100.0), 2)
                # Build crisp annotated visual diff composite highlighting changed regions in red tint
                overlay = np.asarray(img_b).copy()
                overlay[changed_mask] = np.clip(overlay[changed_mask] * 0.35 + np.array([220, 38, 38]) * 0.65, 0, 255).astype(np.uint8)
                visual_diff_images.append((i + 1, Image.fromarray(overlay), pct_pixel_diff))

        diff_summary.append({
            "page": i + 1,
            "status": "added_in_b" if i >= len(pages_a) else ("removed_from_a" if i >= len(pages_b) else ("modified" if (added + removed > 0 or pct_pixel_diff > 0.05) else "unchanged")),
            "linesAdded": added,
            "linesRemoved": removed,
            "visualDiffPercent": pct_pixel_diff,
            "sampleDiffLines": [l for l in diff_lines if l.startswith(("+", "-")) and not l.startswith(("+++", "---"))][:8],
        })

    # Generate downloadable PDF Comparison Report
    report_path = os.path.join(output_dir, "comparison_report.pdf")
    c = canvas.Canvas(report_path, pagesize=A4)
    w, h = A4
    y = h - 54
    c.setFont(font_name, 16)
    c.setFillColorRGB(0.11, 0.3, 0.85)
    c.drawString(42, y, "PDF_PLATFORM — Document Comparison Report")
    y -= 24
    c.setFont(font_name, 10)
    c.setFillColorRGB(0.1, 0.15, 0.25)
    c.drawString(42, y, f"Document A: {input_files[0]['originalName']} ({len(pages_a)} pages)   |   Document B: {input_files[1]['originalName']} ({len(pages_b)} pages)")
    y -= 22

    for item in diff_summary:
        if y < 120:
            c.showPage()
            y = h - 54
        c.setFont(font_name, 11)
        c.drawString(42, y, f"Page {item['page']}: {item['status'].upper()} (+{item['linesAdded']} / -{item['linesRemoved']} lines, visual diff {item['visualDiffPercent']}%)")
        y -= 15
        c.setFont(font_name, 8.5)
        for dl in item["sampleDiffLines"]:
            if y < 72:
                c.showPage()
                y = h - 54
                c.setFont(font_name, 8.5)
            c.drawString(54, y, dl[:105])
            y -= 11
        y -= 6

    for p_num, d_img, pct in visual_diff_images[:12]:
        if pct <= 0.02 and len(visual_diff_images) > 3:
            continue
        c.showPage()
        c.setFont(font_name, 12)
        c.drawString(42, h - 42, f"Visual Diff Highlight — Page {p_num} ({pct}% pixels changed)")
        img_w, img_h = d_img.size
        avail_w, avail_h = w - 84, h - 100
        ratio = min(avail_w / max(1, img_w), avail_h / max(1, img_h))
        c.drawImage(ImageReader(d_img), 42, h - 60 - img_h * ratio, width=img_w * ratio, height=img_h * ratio)

    c.save()
    return (
        [{"filename": "comparison_report.pdf", "mimeType": "application/pdf", "tempPath": report_path}],
        {
            "pagesA": len(pages_a),
            "pagesB": len(pages_b),
            "pageAdditions": max(0, len(pages_b) - len(pages_a)),
            "pageDeletions": max(0, len(pages_a) - len(pages_b)),
            "pagesModified": sum(1 for d in diff_summary if d["status"] == "modified"),
            "pageDiffs": diff_summary,
        },
    )


def run_security_tool(tool_slug: str, input_files: list[dict], output_dir: str, options: dict) -> tuple[list[dict], dict]:
    if tool_slug == "unlock-pdf":
        return _unlock_pdf(input_files[0]["decryptedTempPath"], output_dir, options)
    if tool_slug == "protect-pdf":
        return _protect_pdf(input_files[0]["decryptedTempPath"], output_dir, options)
    if tool_slug == "sign-pdf":
        return _sign_pdf(input_files[0]["decryptedTempPath"], output_dir, options)
    if tool_slug == "redact-pdf":
        return _redact_pdf(input_files[0]["decryptedTempPath"], output_dir, options)
    if tool_slug == "compare-pdf":
        return _compare_pdf(input_files, output_dir, options)
    raise ValueError(f"Unsupported security tool: {tool_slug}")
