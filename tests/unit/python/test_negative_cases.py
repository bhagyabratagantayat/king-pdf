"""Negative, error-handling, and strict-failure tests across PDF workers."""
import os
import sys
import tempfile
import pytest

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
sys.path.insert(0, os.path.join(ROOT, "workers"))
sys.path.insert(0, os.path.join(ROOT, "tests", "fixtures"))

import generate_corpus
from run_worker import dispatch_job

CORPUS = generate_corpus.generate_all()


def _exec(tool_slug: str, files: list[tuple[str, str]], options: dict | None = None) -> dict:
    with tempfile.TemporaryDirectory() as tmp:
        out_dir = os.path.join(tmp, "out")
        os.makedirs(out_dir, exist_ok=True)
        return dispatch_job({
            "jobId": f"neg-{tool_slug}",
            "toolSlug": tool_slug,
            "workDir": tmp,
            "outputDir": out_dir,
            "resultPath": os.path.join(tmp, "res.json"),
            "inputFiles": [
                {
                    "fileId": f"nf-{i}",
                    "originalName": os.path.basename(p),
                    "extension": os.path.splitext(p)[1].lower(),
                    "detectedMime": m,
                    "decryptedTempPath": p,
                }
                for i, (p, m) in enumerate(files)
            ],
            "options": options or {},
            "runtimeHints": {},
        })


def test_repair_rejects_unrecoverable_binary_honestly():
    with pytest.raises(ValueError, match="UNRECOVERABLE_PDF"):
        _exec("repair-pdf", [(CORPUS["corrupt_unrecoverable"], "application/pdf")])


def test_repair_rejects_empty_zero_byte_file():
    with pytest.raises(ValueError, match="UNRECOVERABLE_PDF"):
        _exec("repair-pdf", [(CORPUS["empty"], "application/pdf")])


def test_unlock_rejects_wrong_password_honestly():
    with pytest.raises(ValueError, match="WRONG_PASSWORD"):
        _exec("unlock-pdf", [(CORPUS["encrypted"], "application/pdf")], {"authorized": True, "password": "wrong-guess"})


def test_pdf_forms_reports_no_fields_honestly():
    with pytest.raises(ValueError, match="NO_FORM_FIELDS"):
        _exec("pdf-forms", [(CORPUS["single"], "application/pdf")], {"action": "fill", "fields": {}})


def test_pdf_to_excel_reports_no_tables_on_plain_text():
    with pytest.raises(ValueError, match="NO_TABLES_FOUND"):
        _exec("pdf-to-excel", [(CORPUS["single"], "application/pdf")])


def test_translate_pdf_reports_unavailable_offline_pair_honestly():
    with pytest.raises(ValueError, match="UNAVAILABLE_TRANSLATION_PAIR"):
        _exec("translate-pdf", [(CORPUS["single"], "application/pdf")], {"sourceLang": "en", "targetLang": "ta"})


def test_merge_rejects_encrypted_input():
    with pytest.raises(ValueError, match="password-protected"):
        _exec("merge-pdf", [(CORPUS["encrypted"], "application/pdf"), (CORPUS["single"], "application/pdf")])
