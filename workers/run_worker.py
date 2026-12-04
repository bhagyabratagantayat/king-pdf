"""Unified isolated job runner entrypoint invoked by packages/pdf-engine with lazy per-module imports."""
import argparse
import json
import os
import sys
import traceback

WORKERS_ROOT = os.path.dirname(os.path.abspath(__file__))
if WORKERS_ROOT not in sys.path:
    sys.path.insert(0, WORKERS_ROOT)

from common.io_utils import emit_progress
from common.validator import validate_output_artifact


ORGANIZE_TOOLS = {"merge-pdf", "split-pdf", "remove-pages", "remove-pdf-pages", "extract-pages", "extract-pdf-pages", "organize-pdf"}
OPTIMIZE_TOOLS = {"compress-pdf", "repair-pdf"}
EDIT_TOOLS = {"rotate-pdf", "add-page-numbers", "add-watermark", "crop-pdf", "edit-pdf", "pdf-forms"}
SECURITY_TOOLS = {"unlock-pdf", "protect-pdf", "sign-pdf", "redact-pdf", "compare-pdf"}
TO_PDF_TOOLS = {"jpg-to-pdf", "png-to-pdf", "word-to-pdf", "powerpoint-to-pdf", "excel-to-pdf", "html-to-pdf"}
FROM_PDF_TOOLS = {"pdf-to-jpg", "pdf-to-word", "pdf-to-powerpoint", "pdf-to-excel", "pdf-to-pdfa"}
AI_TOOLS = {"ai-summarizer", "ai-pdf-summarizer", "translate-pdf", "pdf-to-markdown"}


def dispatch_job(spec: dict) -> dict:
    tool_slug = spec["toolSlug"]
    input_files = spec.get("inputFiles", [])
    output_dir = spec["outputDir"]
    work_dir = spec["workDir"]
    options = spec.get("options", {})
    hints = spec.get("runtimeHints", {})

    os.makedirs(output_dir, exist_ok=True)
    emit_progress(12, f"Starting {tool_slug}")

    if tool_slug in ORGANIZE_TOOLS:
        from pdf_worker.organize import run_organize_tool
        raw_outputs, meta = run_organize_tool(tool_slug, input_files, output_dir, options)
    elif tool_slug in OPTIMIZE_TOOLS:
        from pdf_worker.optimize import run_optimize_tool
        raw_outputs, meta = run_optimize_tool(tool_slug, input_files, output_dir, options)
    elif tool_slug == "ocr-pdf":
        from ocr_worker.engine import run_ocr_pdf
        raw_outputs, meta = run_ocr_pdf(input_files, output_dir, options)
    elif tool_slug in TO_PDF_TOOLS:
        from conversion_worker.to_pdf import run_to_pdf_tool
        raw_outputs, meta = run_to_pdf_tool(tool_slug, input_files, output_dir, work_dir, options, hints)
    elif tool_slug in FROM_PDF_TOOLS:
        from conversion_worker.from_pdf import run_from_pdf_tool
        raw_outputs, meta = run_from_pdf_tool(tool_slug, input_files, output_dir, options)
    elif tool_slug in EDIT_TOOLS:
        from pdf_worker.edit import run_edit_tool
        raw_outputs, meta = run_edit_tool(tool_slug, input_files, output_dir, options)
    elif tool_slug in SECURITY_TOOLS:
        from pdf_worker.security import run_security_tool
        raw_outputs, meta = run_security_tool(tool_slug, input_files, output_dir, options)
    elif tool_slug in AI_TOOLS:
        from ai_worker.engine import run_ai_tool
        raw_outputs, meta = run_ai_tool(tool_slug, input_files, output_dir, work_dir, options, hints)
    else:
        raise ValueError(f"Unknown toolSlug: {tool_slug}")

    emit_progress(92, "Running independent output validation")
    validated_outputs = []
    for out in raw_outputs:
        ok, val_summary = validate_output_artifact(out["tempPath"], out["mimeType"], tool_slug, options)
        if not ok:
            raise RuntimeError(f"Output validation failed for {out['filename']}: {val_summary}")
        validated_outputs.append({
            **out,
            "validationPassed": ok,
            "validationSummary": val_summary,
        })

    return {
        "success": True,
        "outputs": validated_outputs,
        "resultMeta": meta,
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--spec", required=True)
    args = parser.parse_args()

    with open(args.spec, "r", encoding="utf-8") as f:
        spec = json.load(f)

    result_path = spec["resultPath"]
    try:
        res = dispatch_job(spec)
    except Exception as exc:
        msg = str(exc)
        code = msg.split(":", 1)[0] if ":" in msg and msg.split(":", 1)[0].isupper() else "PROCESSING_FAILED"
        res = {
            "success": False,
            "outputs": [],
            "resultMeta": {"tracebackTail": traceback.format_exc()[-600:]},
            "errorCode": code,
            "errorMessage": msg,
        }

    with open(result_path, "w", encoding="utf-8") as rf:
        json.dump(res, rf)


if __name__ == "__main__":
    main()
