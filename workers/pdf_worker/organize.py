import os
import pypdf
from common.io_utils import emit_progress, make_zip_archive, parse_page_ranges_1based


def _open_unencrypted_reader(path: str, name: str) -> pypdf.PdfReader:
    reader = pypdf.PdfReader(path, strict=False)
    if reader.is_encrypted:
        if reader.decrypt("") == 0:
            raise ValueError(f"'{name}' is password-protected. Unlock it with Unlock PDF first.")
    return reader


def run_organize_tool(tool_slug: str, input_files: list[dict], output_dir: str, options: dict) -> tuple[list[dict], dict]:
    if tool_slug == "merge-pdf":
        if len(input_files) < 2:
            raise ValueError("Merge PDF requires at least 2 input PDF files.")
        writer = pypdf.PdfWriter()
        preserve_bookmarks = bool(options.get("preserveBookmarks", True))
        total = len(input_files)
        for idx, item in enumerate(input_files, start=1):
            emit_progress(15 + int((idx / total) * 70), f"Merging document {idx} of {total}")
            reader = _open_unencrypted_reader(item["decryptedTempPath"], item["originalName"])
            writer.append(reader, import_outline=preserve_bookmarks)

        out_path = os.path.join(output_dir, "merged.pdf")
        with open(out_path, "wb") as f:
            writer.write(f)
        return (
            [{"filename": "merged.pdf", "mimeType": "application/pdf", "tempPath": out_path}],
            {"mergedFileCount": total, "totalPages": len(writer.pages)},
        )

    if tool_slug == "split-pdf":
        src = input_files[0]
        reader = _open_unencrypted_reader(src["decryptedTempPath"], src["originalName"])
        total_pages = len(reader.pages)
        mode = options.get("mode", "every_page")
        groups: list[list[int]] = []

        if mode == "every_page":
            groups = [[p] for p in range(1, total_pages + 1)]
        elif mode == "interval":
            step = max(1, int(options.get("interval", 1)))
            for i in range(1, total_pages + 1, step):
                groups.append(list(range(i, min(i + step, total_pages + 1))))
        elif mode == "ranges":
            raw = str(options.get("ranges", "")).strip()
            if not raw:
                raise ValueError("Custom page ranges are required when split mode is 'ranges'.")
            for part in [x.strip() for x in raw.split(",") if x.strip()]:
                groups.append(parse_page_ranges_1based(part, total_pages))
        else:
            raise ValueError(f"Unsupported split mode: {mode}")

        part_paths: list[str] = []
        part_summaries: list[dict] = []
        for idx, grp in enumerate(groups, start=1):
            emit_progress(15 + int((idx / len(groups)) * 70), f"Writing split part {idx}/{len(groups)}")
            w = pypdf.PdfWriter()
            for p_num in grp:
                w.add_page(reader.pages[p_num - 1])
            p_path = os.path.join(output_dir, f"split_part_{idx:03d}.pdf")
            with open(p_path, "wb") as f:
                w.write(f)
            part_paths.append(p_path)
            part_summaries.append({"part": idx, "pages": grp, "pageCount": len(grp)})

        if len(part_paths) == 1:
            return (
                [{"filename": "split_part_001.pdf", "mimeType": "application/pdf", "tempPath": part_paths[0]}],
                {"partsCount": 1, "parts": part_summaries},
            )

        zip_path = os.path.join(output_dir, "split_pages.zip")
        make_zip_archive(part_paths, zip_path)
        return (
            [{"filename": "split_pages.zip", "mimeType": "application/zip", "tempPath": zip_path}],
            {"partsCount": len(part_paths), "parts": part_summaries},
        )

    if tool_slug in ("remove-pages", "remove-pdf-pages"):
        src = input_files[0]
        reader = _open_unencrypted_reader(src["decryptedTempPath"], src["originalName"])
        total_pages = len(reader.pages)
        remove_set = {int(p) for p in options.get("pagesToRemove", [])}
        invalid = [p for p in remove_set if p < 1 or p > total_pages]
        if invalid:
            raise ValueError(f"Page numbers out of bounds (1..{total_pages}): {invalid}")
        kept = [p for p in range(1, total_pages + 1) if p not in remove_set]
        if not kept:
            raise ValueError("Cannot remove every page; at least 1 page must remain.")

        emit_progress(55, f"Removing {len(remove_set)} page(s)")
        writer = pypdf.PdfWriter()
        for p in kept:
            writer.add_page(reader.pages[p - 1])
        out_path = os.path.join(output_dir, "pages_removed.pdf")
        with open(out_path, "wb") as f:
            writer.write(f)
        return (
            [{"filename": "pages_removed.pdf", "mimeType": "application/pdf", "tempPath": out_path}],
            {"originalPages": total_pages, "removedPages": sorted(remove_set), "remainingPages": len(kept)},
        )

    if tool_slug in ("extract-pages", "extract-pdf-pages"):
        src = input_files[0]
        reader = _open_unencrypted_reader(src["decryptedTempPath"], src["originalName"])
        total_pages = len(reader.pages)
        selected = parse_page_ranges_1based(str(options.get("ranges", "")), total_pages)
        if bool(options.get("preserveDocumentOrder", False)):
            seen: set[int] = set()
            dedup = []
            for p in selected:
                if p not in seen:
                    seen.add(p)
                    dedup.append(p)
            selected = sorted(dedup)

        separate = bool(options.get("separateFiles", False))
        if separate and len(selected) > 1:
            files = []
            for idx, p in enumerate(selected, start=1):
                w = pypdf.PdfWriter()
                w.add_page(reader.pages[p - 1])
                fp = os.path.join(output_dir, f"page_{p:03d}.pdf")
                with open(fp, "wb") as f:
                    w.write(f)
                files.append(fp)
            zip_path = os.path.join(output_dir, "extracted_pages.zip")
            make_zip_archive(files, zip_path)
            return (
                [{"filename": "extracted_pages.zip", "mimeType": "application/zip", "tempPath": zip_path}],
                {"extractedPages": selected, "exportedAsZip": True},
            )

        emit_progress(60, f"Extracting {len(selected)} page(s)")
        writer = pypdf.PdfWriter()
        for p in selected:
            writer.add_page(reader.pages[p - 1])
        out_path = os.path.join(output_dir, "extracted.pdf")
        with open(out_path, "wb") as f:
            writer.write(f)
        return (
            [{"filename": "extracted.pdf", "mimeType": "application/pdf", "tempPath": out_path}],
            {"extractedPages": selected, "outputPages": len(selected)},
        )

    if tool_slug == "organize-pdf":
        src = input_files[0]
        reader = _open_unencrypted_reader(src["decryptedTempPath"], src["originalName"])
        total_pages = len(reader.pages)
        plan = options.get("pagePlan", [])
        if not plan:
            raise ValueError("Page organization plan cannot be empty.")

        writer = pypdf.PdfWriter()
        for idx, step in enumerate(plan, start=1):
            emit_progress(15 + int((idx / len(plan)) * 75), f"Applying page plan item {idx}/{len(plan)}")
            src_page = int(step["sourcePage"])
            rot = int(step.get("rotation", 0)) % 360
            if src_page < 1 or src_page > total_pages:
                raise ValueError(f"Source page {src_page} out of bounds (1..{total_pages})")
            writer.add_page(reader.pages[src_page - 1])
            if rot != 0:
                writer.pages[-1].rotate(rot)

        out_path = os.path.join(output_dir, "organized.pdf")
        with open(out_path, "wb") as f:
            writer.write(f)
        return (
            [{"filename": "organized.pdf", "mimeType": "application/pdf", "tempPath": out_path}],
            {"originalPages": total_pages, "finalPages": len(writer.pages)},
        )

    raise ValueError(f"Unsupported organize tool: {tool_slug}")
