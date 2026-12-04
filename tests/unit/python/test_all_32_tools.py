"""Automated test harness validating ALL 32 PDF tools through unified workers/run_worker.py."""
import base64
import json
import os
import sys
import tempfile
import zipfile
import openpyxl
import pdfplumber
import pypdf
import pytest
from docx import Document
from pptx import Presentation

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
sys.path.insert(0, os.path.join(ROOT, "workers"))
sys.path.insert(0, os.path.join(ROOT, "tests", "fixtures"))

import generate_corpus
from run_worker import dispatch_job

CORPUS = generate_corpus.generate_all()


def _run(tool_slug: str, input_specs: list[tuple[str, str]], options: dict | None = None) -> dict:
    with tempfile.TemporaryDirectory() as tmp:
        out_dir = os.path.join(tmp, "out")
        os.makedirs(out_dir, exist_ok=True)
        in_files = []
        for idx, (path, mime) in enumerate(input_specs):
            in_files.append({
                "fileId": f"f-{idx}",
                "originalName": os.path.basename(path),
                "extension": os.path.splitext(path)[1].lower(),
                "detectedMime": mime,
                "decryptedTempPath": path,
            })
        spec = {
            "jobId": f"test-{tool_slug}",
            "toolSlug": tool_slug,
            "workDir": tmp,
            "outputDir": out_dir,
            "resultPath": os.path.join(tmp, "res.json"),
            "inputFiles": in_files,
            "options": options or {},
            "runtimeHints": {},
        }
        res = dispatch_job(spec)
        assert res["success"] is True
        assert len(res["outputs"]) >= 1
        # Copy primary output bytes into assertion payload so temp dir cleanup doesn't race
        for o in res["outputs"]:
            assert o["validationPassed"] is True
            with open(o["tempPath"], "rb") as f:
                o["_bytes"] = f.read()
        return res


def test_01_merge_pdf():
    res = _run("merge-pdf", [(CORPUS["single"], "application/pdf"), (CORPUS["multi3"], "application/pdf")])
    r = pypdf.PdfReader(sys.modules["io"].BytesIO(res["outputs"][0]["_bytes"]))
    assert len(r.pages) == 4


def test_02_split_pdf_every_page_zip():
    res = _run("split-pdf", [(CORPUS["multi3"], "application/pdf")], {"mode": "every_page"})
    assert res["outputs"][0]["mimeType"] == "application/zip"
    zf = zipfile.ZipFile(sys.modules["io"].BytesIO(res["outputs"][0]["_bytes"]))
    assert len(zf.namelist()) == 3


def test_03_remove_pages():
    res = _run("remove-pdf-pages", [(CORPUS["multi3"], "application/pdf")], {"pagesToRemove": [2]})
    r = pypdf.PdfReader(sys.modules["io"].BytesIO(res["outputs"][0]["_bytes"]))
    assert len(r.pages) == 2


def test_04_extract_pages():
    res = _run("extract-pdf-pages", [(CORPUS["multi3"], "application/pdf")], {"ranges": "3, 1"})
    r = pypdf.PdfReader(sys.modules["io"].BytesIO(res["outputs"][0]["_bytes"]))
    assert len(r.pages) == 2
    assert "Section 3" in r.pages[0].extract_text()


def test_05_organize_pdf():
    res = _run("organize-pdf", [(CORPUS["multi3"], "application/pdf")], {
        "pagePlan": [{"sourcePage": 3, "rotation": 90}, {"sourcePage": 1, "rotation": 0}, {"sourcePage": 1, "rotation": 180}]
    })
    r = pypdf.PdfReader(sys.modules["io"].BytesIO(res["outputs"][0]["_bytes"]))
    assert len(r.pages) == 3
    assert int(r.pages[0].get("/Rotate", 0)) % 360 == 90


def test_06_compress_pdf():
    res = _run("compress-pdf", [(CORPUS["heavy"], "application/pdf")], {"level": "high", "targetSizeKb": 50})
    meta = res["resultMeta"]
    assert meta["compressedSizeBytes"] < meta["originalSizeBytes"]
    assert meta["compressionPercent"] > 10.0
    assert meta["readableTextPreserved"] is True
    assert meta["targetSizeKb"] == 50
    assert meta["targetAchieved"] is True


def test_07_repair_pdf():
    res = _run("repair-pdf", [(CORPUS["corrupt_repairable"], "application/pdf")])
    assert res["resultMeta"]["recoveredPages"] == 1
    assert "leading_garbage" in "_".join(res["resultMeta"]["issuesDetected"])


def test_08_ocr_pdf():
    res = _run("ocr-pdf", [(CORPUS["scanned"], "application/pdf")], {"languages": ["en"], "mode": "auto_scanned_only", "dpi": 150})
    assert res["resultMeta"]["pagesDetectedAsScannedAndOcred"] == [1]
    assert res["resultMeta"]["extractedCharsAdded"] > 20
    with pdfplumber.open(sys.modules["io"].BytesIO(res["outputs"][0]["_bytes"])) as pdf:
        txt = pdf.pages[0].extract_text() or ""
        assert "SCANNED" in txt.upper() or "HORIZON" in txt.upper() or "2026" in txt


def test_09_jpg_to_pdf():
    res = _run("jpg-to-pdf", [(CORPUS["jpg"], "image/jpeg"), (CORPUS["png"], "image/png")], {"pageSize": "A4", "orientation": "auto"})
    r = pypdf.PdfReader(sys.modules["io"].BytesIO(res["outputs"][0]["_bytes"]))
    assert len(r.pages) == 2


def test_10_word_to_pdf():
    res = _run("word-to-pdf", [(CORPUS["docx"], "application/vnd.openxmlformats-officedocument.wordprocessingml.document")])
    r = pypdf.PdfReader(sys.modules["io"].BytesIO(res["outputs"][0]["_bytes"]))
    assert len(r.pages) >= 1
    assert "Proposal" in r.pages[0].extract_text()


def test_11_powerpoint_to_pdf():
    res = _run("powerpoint-to-pdf", [(CORPUS["pptx"], "application/vnd.openxmlformats-officedocument.presentationml.presentation")], {"includeNotes": True})
    r = pypdf.PdfReader(sys.modules["io"].BytesIO(res["outputs"][0]["_bytes"]))
    assert len(r.pages) == 2  # slide + notes page


def test_12_excel_to_pdf():
    res = _run("excel-to-pdf", [(CORPUS["xlsx"], "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")])
    r = pypdf.PdfReader(sys.modules["io"].BytesIO(res["outputs"][0]["_bytes"]))
    assert len(r.pages) >= 1
    assert "Mumbai" in r.pages[0].extract_text()


def test_13_html_to_pdf():
    res = _run("html-to-pdf", [(CORPUS["html"], "text/html")], {"sourceType": "file"})
    r = pypdf.PdfReader(sys.modules["io"].BytesIO(res["outputs"][0]["_bytes"]))
    assert "HTML Report" in r.pages[0].extract_text()


def test_14_pdf_to_jpg():
    res = _run("pdf-to-jpg", [(CORPUS["multi3"], "application/pdf")], {"mode": "all_pages", "dpi": 72, "quality": 80})
    zf = zipfile.ZipFile(sys.modules["io"].BytesIO(res["outputs"][0]["_bytes"]))
    assert len(zf.namelist()) == 3


def test_15_pdf_to_word():
    res = _run("pdf-to-word", [(CORPUS["table"], "application/pdf")])
    doc = Document(sys.modules["io"].BytesIO(res["outputs"][0]["_bytes"]))
    assert len(doc.paragraphs) >= 1
    assert len(doc.tables) >= 1


def test_16_pdf_to_powerpoint():
    res = _run("pdf-to-powerpoint", [(CORPUS["multi3"], "application/pdf")], {"mode": "editable_hybrid"})
    prs = Presentation(sys.modules["io"].BytesIO(res["outputs"][0]["_bytes"]))
    assert len(prs.slides) == 3


def test_17_pdf_to_excel():
    res = _run("pdf-to-excel", [(CORPUS["table"], "application/pdf")], {"sheetMode": "combined", "parseNumbers": True})
    wb = openpyxl.load_workbook(sys.modules["io"].BytesIO(res["outputs"][0]["_bytes"]))
    ws = wb.active
    vals = [c.value for row in ws.iter_rows() for c in row]
    assert "Engineering" in vals
    assert 42 in vals


def test_18_pdf_to_pdfa():
    res_strict = _run("pdf-to-pdfa", [(CORPUS["single"], "application/pdf")], {"profile": "2b", "rasterizeFallbackOnUnembeddedFonts": False})
    # single_page uses bare Helvetica Type1 core font; validator MUST honestly report unembedded font rather than lying
    assert res_strict["resultMeta"]["compliancePassed"] is False
    assert "Helvetica" in "_".join(res_strict["resultMeta"]["unembeddedFontsFound"])
    res_archival = _run("pdf-to-pdfa", [(CORPUS["single"], "application/pdf")], {"profile": "2b", "rasterizeFallbackOnUnembeddedFonts": True})
    assert res_archival["resultMeta"]["compliancePassed"] is True


def test_19_rotate_pdf():
    res = _run("rotate-pdf", [(CORPUS["single"], "application/pdf")], {"angle": 90, "applyTo": "all"})
    r = pypdf.PdfReader(sys.modules["io"].BytesIO(res["outputs"][0]["_bytes"]))
    assert int(r.pages[0].get("/Rotate", 0)) % 360 == 90


def test_20_add_page_numbers():
    res = _run("add-page-numbers", [(CORPUS["multi3"], "application/pdf")], {"position": "bottom-center", "format": "page_n_of_total"})
    with pdfplumber.open(sys.modules["io"].BytesIO(res["outputs"][0]["_bytes"])) as pdf:
        assert "Page 2 of 3" in (pdf.pages[1].extract_text() or "")


def test_21_add_watermark():
    with open(CORPUS["png"], "rb") as f:
        b64 = "data:image/png;base64," + base64.b64encode(f.read()).decode("ascii")
    res_txt = _run("add-watermark", [(CORPUS["single"], "application/pdf")], {"kind": "text", "text": "DRAFT COPY", "layer": "under"})
    r = pypdf.PdfReader(sys.modules["io"].BytesIO(res_txt["outputs"][0]["_bytes"]))
    assert "DRAFT COPY" in (r.pages[0].extract_text() or "")
    res_img = _run("add-watermark", [(CORPUS["single"], "application/pdf")], {"kind": "image", "imageDataUrl": b64})
    assert res_img["outputs"][0]["validationPassed"] is True


def test_22_crop_pdf():
    res = _run("crop-pdf", [(CORPUS["single"], "application/pdf")], {"leftPct": 0.1, "rightPct": 0.1, "topPct": 0.1, "bottomPct": 0.1})
    r = pypdf.PdfReader(sys.modules["io"].BytesIO(res["outputs"][0]["_bytes"]))
    assert float(r.pages[0].mediabox.width) < 550.0


def test_23_edit_pdf():
    res = _run("edit-pdf", [(CORPUS["single"], "application/pdf")], {
        "elements": [
            {"id": "1", "page": 1, "type": "text", "xPct": 0.1, "yPct": 0.2, "text": "REVIEWED OK"},
            {"id": "2", "page": 1, "type": "highlight", "xPct": 0.1, "yPct": 0.3, "wPct": 0.3, "hPct": 0.04, "colorHex": "#FACC15"},
            {"id": "3", "page": 1, "type": "draw", "xPct": 0.1, "yPct": 0.4, "points": [{"xPct": 0.1, "yPct": 0.4}, {"xPct": 0.3, "yPct": 0.45}]},
        ]
    })
    assert "overlay" in res["resultMeta"]["overlayEditDisclosure"].lower()
    with pdfplumber.open(sys.modules["io"].BytesIO(res["outputs"][0]["_bytes"])) as pdf:
        assert "REVIEWED OK" in (pdf.pages[0].extract_text() or "")


def test_24_pdf_forms():
    res = _run("pdf-forms", [(CORPUS["form"], "application/pdf")], {
        "action": "fill",
        "fields": {"full_name": "Aarav Sharma", "accept_terms": True, "country": "India", "submission_date": "2026-12-04"},
        "flatten": True,
    })
    with pdfplumber.open(sys.modules["io"].BytesIO(res["outputs"][0]["_bytes"])) as pdf:
        txt = pdf.pages[0].extract_text() or ""
        assert "Aarav Sharma" in txt
        assert "India" in txt
    r = pypdf.PdfReader(sys.modules["io"].BytesIO(res["outputs"][0]["_bytes"]))
    assert "/AcroForm" not in r.trailer["/Root"]


def test_25_unlock_pdf():
    res = _run("unlock-pdf", [(CORPUS["encrypted"], "application/pdf")], {"authorized": True, "password": "unlock-pass-2026"})
    r = pypdf.PdfReader(sys.modules["io"].BytesIO(res["outputs"][0]["_bytes"]))
    assert not r.is_encrypted


def test_26_protect_pdf():
    res = _run("protect-pdf", [(CORPUS["single"], "application/pdf")], {"userPassword": "open-xyz-99", "algorithm": "aes256", "allowPrint": True})
    r = pypdf.PdfReader(sys.modules["io"].BytesIO(res["outputs"][0]["_bytes"]))
    assert r.is_encrypted
    assert r.decrypt("") == 0
    assert r.decrypt("open-xyz-99") > 0


def test_27_sign_pdf_visual_and_crypto():
    res_vis = _run("sign-pdf", [(CORPUS["single"], "application/pdf")], {"mode": "visual", "typedText": "R. Kulkarni", "page": 1})
    assert res_vis["resultMeta"]["visualSignatureOnly"] is True

    res_sig = _run("sign-pdf", [(CORPUS["single"], "application/pdf")], {
        "mode": "cryptographic",
        "useTestSelfSignedCert": True,
        "signerName": "Platform QA Signer",
        "page": 1,
    })
    vals = res_sig["resultMeta"]["validationResults"]
    assert len(vals) == 1
    assert vals[0]["intact"] is True
    assert vals[0]["valid"] is True


def test_28_redact_pdf_verified():
    res = _run("redact-pdf", [(CORPUS["single"], "application/pdf")], {
        "searchTerms": ["SECRET-SSN-999-00-1234"],
        "sanitizeMetadata": True,
    })
    assert res["resultMeta"]["verifiedZeroExtractableTextInRedactions"] is True
    with pdfplumber.open(sys.modules["io"].BytesIO(res["outputs"][0]["_bytes"])) as pdf:
        txt = pdf.pages[0].extract_text() or ""
        assert "SECRET-SSN-999-00-1234" not in txt


def test_29_compare_pdf():
    res = _run("compare-pdf", [(CORPUS["multi3"], "application/pdf"), (CORPUS["revised"], "application/pdf")], {"dpi": 72})
    meta = res["resultMeta"]
    assert meta["pagesA"] == 3
    assert meta["pagesB"] == 4
    assert meta["pageAdditions"] == 1
    assert meta["pagesModified"] >= 3


def test_30_ai_summarizer():
    res = _run("ai-pdf-summarizer", [(CORPUS["single"], "application/pdf")], {"length": "medium", "engine": "local_extractive"})
    meta = res["resultMeta"]
    assert len(meta["extractedFactsVerbatim"]) >= 1
    assert "24.5%" in json.dumps(meta)


def test_31_translate_pdf():
    res = _run("translate-pdf", [(CORPUS["single"], "application/pdf")], {"sourceLang": "en", "targetLang": "hi"})
    meta = res["resultMeta"]
    assert meta["targetLang"] == "hi"
    assert len(meta["previewExcerpt"]) > 10


def test_32_pdf_to_markdown():
    res = _run("pdf-to-markdown", [(CORPUS["table"], "application/pdf")], {"extractImages": False, "includeTables": True, "preserveLinks": True})
    md_text = res["outputs"][0]["_bytes"].decode("utf-8")
    assert "# Quarterly Financial Summary" in md_text
    assert "| Department | Units | Revenue |" in md_text
    assert "https://example.org/ledger" in md_text


def test_33_png_to_pdf():
    res = _run("png-to-pdf", [(CORPUS["png"], "image/png")], {"pageSize": "A4", "orientation": "auto"})
    r = pypdf.PdfReader(sys.modules["io"].BytesIO(res["outputs"][0]["_bytes"]))
    assert len(r.pages) == 1
