import os
import zipfile
import pypdf


def validate_output_artifact(path: str, mime_type: str, tool_slug: str, options: dict | None = None) -> tuple[bool, dict]:
    """
    Independently opens and verifies the generated artifact rather than trusting
    merely that the file exists on disk.
    """
    if not os.path.exists(path):
        return False, {"reason": "Output file missing on disk"}
    size = os.path.getsize(path)
    if size <= 0:
        return False, {"reason": "Output file is empty (0 bytes)"}

    summary: dict = {"sizeBytes": size, "mimeType": mime_type}

    if mime_type == "application/pdf":
        with open(path, "rb") as f:
            head = f.read(1024)
        if b"%PDF-" not in head:
            return False, {"reason": "Missing %PDF- signature"}
        reader = pypdf.PdfReader(path, strict=False)
        summary["isEncrypted"] = bool(reader.is_encrypted)
        if tool_slug == "protect-pdf":
            if not reader.is_encrypted:
                return False, {"reason": "Protected PDF output is not marked encrypted"}
            pwd = (options or {}).get("userPassword", "")
            if pwd and reader.decrypt(pwd) == 0:
                return False, {"reason": "Encrypted PDF failed password unlock self-check"}
            summary["pageCount"] = len(reader.pages)
            return True, summary

        if reader.is_encrypted:
            summary["pageCount"] = None
            return True, summary

        page_count = len(reader.pages)
        if page_count <= 0:
            return False, {"reason": "Generated PDF has 0 pages"}
        summary["pageCount"] = page_count

        if tool_slug == "unlock-pdf" and reader.is_encrypted:
            return False, {"reason": "Unlocked PDF is still encrypted"}

        first_box = reader.pages[0].mediabox
        summary["firstPageWidthPt"] = round(float(first_box.width), 2)
        summary["firstPageHeightPt"] = round(float(first_box.height), 2)
        summary["firstPageRotate"] = int(reader.pages[0].get("/Rotate", 0) or 0) % 360
        return True, summary

    if mime_type == "application/zip":
        if not zipfile.is_zipfile(path):
            return False, {"reason": "Invalid ZIP archive"}
        with zipfile.ZipFile(path, "r") as zf:
            names = zf.namelist()
            if not names:
                return False, {"reason": "ZIP archive has zero entries"}
            summary["entryCount"] = len(names)
            summary["entries"] = names[:20]
        return True, summary

    if mime_type == "image/jpeg":
        from PIL import Image
        with Image.open(path) as img:
            img.verify()
        with Image.open(path) as img:
            summary["dimensions"] = list(img.size)
            summary["format"] = img.format
        return True, summary

    if mime_type == "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
        from docx import Document
        doc = Document(path)
        summary["paragraphCount"] = len(doc.paragraphs)
        summary["tableCount"] = len(doc.tables)
        return True, summary

    if mime_type == "application/vnd.openxmlformats-officedocument.presentationml.presentation":
        from pptx import Presentation
        prs = Presentation(path)
        summary["slideCount"] = len(prs.slides)
        return len(prs.slides) > 0, summary

    if mime_type == "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":
        from openpyxl import load_workbook
        wb = load_workbook(path, read_only=True)
        summary["sheetNames"] = list(wb.sheetnames)
        wb.close()
        return len(summary["sheetNames"]) > 0, summary

    if mime_type in ("text/markdown", "text/plain", "application/json"):
        with open(path, "r", encoding="utf-8") as f:
            txt = f.read()
        summary["charCount"] = len(txt)
        return len(txt.strip()) > 0, summary

    return True, summary
