import html
import json
import os
import re
from statistics import median
import urllib.request
import pdfplumber
import pypdf
from common.io_utils import emit_progress


def _extract_pages_text_with_ocr(src_path: str, enable_ocr: bool, ocr_langs: list[str]) -> tuple[list[dict], list[int]]:
    reader = pypdf.PdfReader(src_path, strict=False)
    if reader.is_encrypted and reader.decrypt("") == 0:
        raise ValueError("Document is encrypted. Unlock PDF before running AI/translation/Markdown analysis.")

    pages_out: list[dict] = []
    ocr_pages: list[int] = []
    pdfium_doc = None

    with pdfplumber.open(src_path) as pdf:
        total = len(pdf.pages)
        for idx, page in enumerate(pdf.pages, start=1):
            emit_progress(10 + int((idx / max(1, total)) * 35), f"Extracting text page {idx}/{total}")
            txt = (page.extract_text() or "").strip()
            if len(txt) < 20 and enable_ocr:
                import pypdfium2
                from ocr_worker.engine import ocr_single_page_pil
                if pdfium_doc is None:
                    pdfium_doc = pypdfium2.PdfDocument(src_path)
                pil = pdfium_doc[idx - 1].render(scale=2.0).to_pil()
                ocr_lines = ocr_single_page_pil(pil, ocr_langs)
                txt = "\n".join(item["text"] for item in ocr_lines).strip()
                if txt:
                    ocr_pages.append(idx)
            pages_out.append({"page": idx, "text": txt})
    return pages_out, ocr_pages


def _split_sentences(text: str) -> list[str]:
    cleaned = re.sub(r"\s+", " ", text).strip()
    if not cleaned:
        return []
    sents = re.split(r"(?<=[.!?।])\s+", cleaned)
    return [s.strip() for s in sents if len(s.strip()) >= 20]


def _lexrank_summarize(sentences_with_pages: list[tuple[int, str]], target_count: int) -> list[tuple[int, str]]:
    import numpy as np
    from sklearn.feature_extraction.text import TfidfVectorizer
    if len(sentences_with_pages) <= target_count:
        return sentences_with_pages
    texts = [s for _, s in sentences_with_pages]
    vec = TfidfVectorizer(max_features=3000, stop_words="english")
    try:
        mat = vec.fit_transform(texts)
        sim = (mat * mat.T).toarray()
    except Exception:
        return sentences_with_pages[:target_count]

    np.fill_diagonal(sim, 0.0)
    row_sums = sim.sum(axis=1, keepdims=True)
    row_sums[row_sums == 0] = 1.0
    trans = sim / row_sums
    scores = np.ones(len(texts)) / len(texts)
    for _ in range(18):
        scores = 0.15 / len(texts) + 0.85 * (trans.T @ scores)

    top_indices = sorted(np.argsort(scores)[-target_count:].tolist())
    return [sentences_with_pages[i] for i in top_indices]


def _extract_verbatim_facts(sentences_with_pages: list[tuple[int, str]], limit: int = 8) -> list[dict]:
    facts: list[dict] = []
    pattern = re.compile(r"(\d+(?:\.\d+)?%|\$\d+|\₹\d+|\b\d{4}\b|\b\d+(?:,\d{3})+\b|MUST|SHALL|REQUIRED|TOTAL)", re.IGNORECASE)
    for p_num, sent in sentences_with_pages:
        if pattern.search(sent):
            facts.append({"page": p_num, "verbatimExcerpt": sent[:320]})
            if len(facts) >= limit:
                break
    if not facts and sentences_with_pages:
        for p_num, sent in sentences_with_pages[:min(3, len(sentences_with_pages))]:
            facts.append({"page": p_num, "verbatimExcerpt": sent[:320]})
    return facts


def _run_ai_summarizer(src_path: str, output_dir: str, options: dict, hints: dict) -> tuple[list[dict], dict]:
    length = str(options.get("length", "medium"))
    engine = str(options.get("engine", "local_extractive"))
    enable_ocr = bool(options.get("enableOcrFallback", True))
    ocr_langs = list(options.get("ocrLanguages") or ["en"])

    pages_data, ocr_pages = _extract_pages_text_with_ocr(src_path, enable_ocr, ocr_langs)
    all_text = "\n\n".join(p["text"] for p in pages_data if p["text"]).strip()
    if not all_text:
        raise ValueError("NO_READABLE_TEXT: Document contains no extractable text even after OCR.")

    # Token-bounded word chunking for long PDFs (~400 words per chunk)
    chunks: list[dict] = []
    sentences_with_pages: list[tuple[int, str]] = []
    for p in pages_data:
        words = p["text"].split()
        for start in range(0, max(1, len(words)), 380):
            seg = " ".join(words[start : start + 380]).strip()
            if seg:
                chunks.append({"page": p["page"], "wordCount": len(seg.split()), "text": seg})
        for s in _split_sentences(p["text"]):
            sentences_with_pages.append((p["page"], s))

    count_map = {"short": 4, "medium": 7, "detailed": 12}
    target_n = count_map.get(length, 7)

    emit_progress(60, f"Summarizing {len(chunks)} document chunk(s)")
    verbatim_facts = _extract_verbatim_facts(sentences_with_pages, limit=8)

    if not sentences_with_pages:
        sentences_with_pages = [(c["page"], c["text"][:280]) for c in chunks]

    selected_summary_sents = _lexrank_summarize(sentences_with_pages, target_n)
    generated_points = [f"[Page {p}] {s}" for p, s in selected_summary_sents]
    summary_text = " ".join(s for _, s in selected_summary_sents)
    engine_label = "local_extractive_lexrank"

    if engine == "external_ai" and hints.get("enableExternalAi") and options.get("aiConsentAccepted") is True:
        base_url = str(hints.get("aiProviderBaseUrl", "")).rstrip("/")
        api_key = str(hints.get("aiProviderApiKey", ""))
        model = str(hints.get("aiProviderModel", "gpt-4o-mini"))
        if base_url and api_key:
            payload = json.dumps({
                "model": model,
                "messages": [
                    {"role": "system", "content": "Summarize document chunks concisely and separate verbatim facts from summary."},
                    {"role": "user", "content": "\n\n".join(f"[Page {c['page']}] {c['text']}" for c in chunks[:10])[:12000]},
                ],
            }).encode("utf-8")
            req = urllib.request.Request(
                f"{base_url}/chat/completions",
                data=payload,
                headers={"Content-Type": "application/json", "Authorization": f"Bearer {api_key}"},
            )
            with urllib.request.urlopen(req, timeout=30) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                summary_text = data["choices"][0]["message"]["content"]
                engine_label = f"external_ai ({model})"

    md_lines = [
        "# Document Summary Report",
        "",
        f"**Engine:** `{engine_label}` | **Pages:** {len(pages_data)} | **Chunks:** {len(chunks)} | **OCR Pages:** {ocr_pages or 'None'}",
        "",
        "## Generated Summary (Synthesized Overview — Verify Against Source)",
        "",
        summary_text,
        "",
        "### Key Points",
        "",
        *[f"- {pt}" for pt in generated_points],
        "",
        "## Verbatim Extracted Facts & Citations (Unaltered From PDF)",
        "",
        *[f"- **[Page {f['page']}]** \"{f['verbatimExcerpt']}\"" for f in verbatim_facts],
        "",
    ]
    out_md = os.path.join(output_dir, "summary_report.md")
    with open(out_md, "w", encoding="utf-8") as f:
        f.write("\n".join(md_lines))

    return (
        [{"filename": "summary_report.md", "mimeType": "text/markdown", "tempPath": out_md}],
        {
            "engineUsed": engine_label,
            "chunksProcessed": len(chunks),
            "ocrPagesUsed": ocr_pages,
            "generatedSummary": summary_text,
            "keyPoints": generated_points,
            "extractedFactsVerbatim": verbatim_facts,
            "disclaimer": "Generated Summary reflects automated sentence ranking/synthesis. Extracted Facts quote source text directly with page numbers.",
        },
    )


def _run_translate_pdf(src_path: str, output_dir: str, work_dir: str, options: dict, hints: dict) -> tuple[list[dict], dict]:
    os.environ.setdefault("ARGOS_CHUNK_TYPE", "MINISBD")
    import argostranslate.translate
    from conversion_worker.to_pdf import _chromium_html_to_pdf, _find_chromium, _page_css
    src_lang = str(options.get("sourceLang", "en")).lower()
    tgt_lang = str(options.get("targetLang", "hi")).lower()
    enable_ocr = bool(options.get("enableOcrFallback", True))

    installed = {l.code: l for l in argostranslate.translate.get_installed_languages()}
    if src_lang not in installed:
        raise ValueError(f"UNAVAILABLE_TRANSLATION_PAIR: Source language '{src_lang}' is not installed locally. Available offline codes: {sorted(installed.keys())}")
    src_obj = installed[src_lang]
    translation = next((t for t in src_obj.translations_from if t.to_lang.code == tgt_lang), None)
    # Also allow automatic pivot via English if installed (e.g. hi -> en -> es)
    pivot = None
    if translation is None and src_lang != "en" and "en" in installed:
        leg1 = next((t for t in src_obj.translations_from if t.to_lang.code == "en"), None)
        leg2 = next((t for t in installed["en"].translations_from if t.to_lang.code == tgt_lang), None)
        if leg1 and leg2:
            pivot = (leg1, leg2)

    if translation is None and pivot is None:
        avail_pairs = [f"{t.from_lang.code}->{t.to_lang.code}" for l in installed.values() for t in l.translations_from]
        raise ValueError(
            f"UNAVAILABLE_TRANSLATION_PAIR: Offline translation model '{src_lang}->{tgt_lang}' is not installed locally. "
            f"Installed offline pairs: {sorted(set(avail_pairs))}."
        )

    pages_data, ocr_pages = _extract_pages_text_with_ocr(src_path, enable_ocr, [src_lang, "en"])
    if not any(p["text"] for p in pages_data):
        raise ValueError("NO_READABLE_TEXT: Document contains no readable text to translate.")

    translated_pages: list[dict] = []
    for idx, p in enumerate(pages_data, start=1):
        emit_progress(45 + int((idx / max(1, len(pages_data))) * 40), f"Translating page {idx}/{len(pages_data)} ({src_lang} -> {tgt_lang})")
        raw_paras = [para.strip() for para in re.split(r"\n{2,}", p["text"]) if para.strip()]
        if not raw_paras and p["text"]:
            raw_paras = [p["text"]]
        out_paras = []
        for para in raw_paras:
            if translation is not None:
                out_paras.append(translation.translate(para))
            elif pivot is not None:
                mid = pivot[0].translate(para)
                out_paras.append(pivot[1].translate(mid))
        translated_pages.append({"page": p["page"], "paragraphs": out_paras})

    # Render translated output with full HarfBuzz Unicode complex-script shaping via Headless Chromium HTML-to-PDF
    out_pdf = os.path.join(output_dir, f"translated_{src_lang}_to_{tgt_lang}.pdf")
    chrome = _find_chromium(hints.get("chromiumExecutablePath", ""))
    if chrome:
        css = _page_css("A4", "portrait", 18, extra="p { margin: 0 0 10pt 0; font-size: 11.5pt; } h2 { color: #1d4ed8; font-size: 13pt; border-bottom: 1px solid #e2e8f0; padding-bottom: 4pt; }")
        body_parts = []
        for tp in translated_pages:
            paras_html = "".join(f"<p>{html.escape(par)}</p>" for par in tp["paragraphs"])
            body_parts.append(f"<section style='page-break-after:always;'><h2>Page {tp['page']} ({html.escape(tgt_lang.upper())})</h2>{paras_html}</section>")
        full_html = f"<!doctype html><html><head><meta charset='utf-8'><style>{css}</style></head><body>{''.join(body_parts)}</body></html>"
        _chromium_html_to_pdf(full_html, False, out_pdf, work_dir, options, hints.get("chromiumExecutablePath", ""))
    else:
        # Unicode TTF ReportLab fallback
        from reportlab.lib.pagesizes import A4
        from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer
        from reportlab.lib.styles import ParagraphStyle
        from common.fonts import get_unicode_font_name
        uf = get_unicode_font_name()
        doc = SimpleDocTemplate(out_pdf, pagesize=A4)
        st = ParagraphStyle("Body", fontName=uf, fontSize=11, leading=15)
        story = []
        for tp in translated_pages:
            for par in tp["paragraphs"]:
                story.append(Paragraph(html.escape(par), st))
                story.append(Spacer(1, 8))
        doc.build(story)

    return (
        [{"filename": os.path.basename(out_pdf), "mimeType": "application/pdf", "tempPath": out_pdf}],
        {
            "sourceLang": src_lang,
            "targetLang": tgt_lang,
            "engine": "argostranslate_offline",
            "pagesTranslated": len(translated_pages),
            "ocrPagesUsed": ocr_pages,
            "previewExcerpt": " ".join(translated_pages[0]["paragraphs"])[:500] if translated_pages else "",
        },
    )


def _run_pdf_to_markdown(src_path: str, output_dir: str, options: dict) -> tuple[list[dict], dict]:
    extract_imgs = bool(options.get("extractImages", True))
    include_tables = bool(options.get("includeTables", True))
    preserve_links = bool(options.get("preserveLinks", True))

    reader = pypdf.PdfReader(src_path, strict=False)
    if reader.is_encrypted and reader.decrypt("") == 0:
        raise ValueError("Document is encrypted. Unlock PDF first.")

    assets_dir = os.path.join(output_dir, "assets")
    os.makedirs(assets_dir, exist_ok=True)
    extracted_asset_paths: list[str] = []

    all_sizes: list[float] = []
    with pdfplumber.open(src_path) as pdf:
        for p in pdf.pages:
            for ch in p.chars:
                if ch.get("size"):
                    all_sizes.append(float(ch["size"]))
        body_size = median(all_sizes) if all_sizes else 11.0

        md_sections: list[str] = []
        links_count = 0
        tables_count = 0
        total = len(pdf.pages)

        for idx, page in enumerate(pdf.pages, start=1):
            emit_progress(15 + int((idx / max(1, total)) * 75), f"Converting page {idx}/{total} to Markdown")
            page_links: list[tuple[tuple[float, float, float, float], str]] = []
            if preserve_links:
                for hlink in (page.hyperlinks or []):
                    uri = hlink.get("uri")
                    if uri:
                        page_links.append(((float(hlink["x0"]), float(hlink["top"]), float(hlink["x1"]), float(hlink["bottom"])), str(uri)))
                        links_count += 1

            words = page.extract_words(extra_attrs=["size"]) or []
            lines: list[dict] = []
            for w in sorted(words, key=lambda x: (round(x["top"], 1), x["x0"])):
                if lines and abs(lines[-1]["top"] - w["top"]) <= max(3.5, float(w.get("size", body_size)) * 0.45):
                    lines[-1]["words"].append(w)
                else:
                    lines.append({"top": w["top"], "words": [w]})

            page_md: list[str] = [f"<!-- Page {idx} -->"]
            for ln in lines:
                line_words = []
                matched_uris: set[str] = set()
                for w in ln["words"]:
                    wt = w["text"]
                    for (lx0, ltop, lx1, lbot), uri in page_links:
                        if w["x0"] >= lx0 - 3 and w["x1"] <= lx1 + 3 and w["top"] >= ltop - 3 and w["bottom"] <= lbot + 3 and uri not in matched_uris:
                            wt = f"[{wt}]({uri})"
                            matched_uris.add(uri)
                            break
                    line_words.append(wt)
                line_str = " ".join(line_words).strip()
                if not line_str:
                    continue
                avg_sz = sum(float(w.get("size", body_size)) for w in ln["words"]) / len(ln["words"])
                if avg_sz >= body_size * 1.5 and len(line_str) < 120:
                    page_md.append(f"# {line_str}")
                elif avg_sz >= body_size * 1.25 and len(line_str) < 120:
                    page_md.append(f"## {line_str}")
                elif re.match(r"^([•\-*]|\d+\.)\s+", line_str):
                    page_md.append(re.sub(r"^[•]\s*", "- ", line_str))
                else:
                    page_md.append(line_str)

            if include_tables:
                for tbl in (page.extract_tables() or []):
                    if not tbl or not tbl[0]:
                        continue
                    tables_count += 1
                    col_count = max(len(r) for r in tbl)
                    norm_rows = [[(c or "").replace("\n", " ").strip() for c in (r + [""] * (col_count - len(r)))] for r in tbl]
                    page_md.append("")
                    page_md.append("| " + " | ".join(norm_rows[0]) + " |")
                    page_md.append("| " + " | ".join("---" for _ in range(col_count)) + " |")
                    for r in norm_rows[1:]:
                        page_md.append("| " + " | ".join(r) + " |")
                    page_md.append("")

            if extract_imgs:
                from PIL import Image
                try:
                    for im_i, im in enumerate(reader.pages[idx - 1].images, start=1):
                        asset_name = f"page{idx}_img{im_i}.png"
                        asset_path = os.path.join(assets_dir, asset_name)
                        with Image.open(io.BytesIO(im.data)) as pil_im:
                            pil_im.save(asset_path, format="PNG")
                        extracted_asset_paths.append(asset_path)
                        page_md.append(f"![Embedded image p{idx}](assets/{asset_name})")
                except Exception:
                    pass

            md_sections.append("\n\n".join(page_md))

    md_content = "\n\n---\n\n".join(md_sections).strip() + "\n"
    md_path = os.path.join(output_dir, "document.md")
    with open(md_path, "w", encoding="utf-8") as f:
        f.write(md_content)

    if extracted_asset_paths:
        zip_path = os.path.join(output_dir, "markdown_bundle.zip")
        import zipfile
        with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
            zf.write(md_path, arcname="document.md")
            for ap in extracted_asset_paths:
                zf.write(ap, arcname=f"assets/{os.path.basename(ap)}")
        return (
            [{"filename": "markdown_bundle.zip", "mimeType": "application/zip", "tempPath": zip_path}],
            {
                "exportedAsZip": True,
                "imagesExtracted": len(extracted_asset_paths),
                "tablesExtracted": tables_count,
                "linksPreserved": links_count,
                "markdownPreview": md_content[:1500],
            },
        )

    return (
        [{"filename": "document.md", "mimeType": "text/markdown", "tempPath": md_path}],
        {
            "exportedAsZip": False,
            "imagesExtracted": 0,
            "tablesExtracted": tables_count,
            "linksPreserved": links_count,
            "markdownPreview": md_content[:1500],
        },
    )


def run_ai_tool(tool_slug: str, input_files: list[dict], output_dir: str, work_dir: str, options: dict, hints: dict) -> tuple[list[dict], dict]:
    src_path = input_files[0]["decryptedTempPath"]
    if tool_slug in ("ai-summarizer", "ai-pdf-summarizer"):
        return _run_ai_summarizer(src_path, output_dir, options, hints)
    if tool_slug == "translate-pdf":
        return _run_translate_pdf(src_path, output_dir, work_dir, options, hints)
    if tool_slug == "pdf-to-markdown":
        return _run_pdf_to_markdown(src_path, output_dir, options)
    raise ValueError(f"Unsupported AI/intelligence tool: {tool_slug}")
