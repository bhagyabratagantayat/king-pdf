import json
import os
import zipfile


def emit_progress(percent: int, message: str) -> None:
    line = f"PROGRESS:{json.dumps({'percent': percent, 'message': message})}"
    print(line, flush=True)


def parse_page_ranges_1based(spec: str, total_pages: int) -> list[int]:
    if not spec or not spec.strip():
        raise ValueError("Page range cannot be empty")
    pages: list[int] = []
    for raw in spec.split(","):
        tok = raw.strip()
        if not tok:
            continue
        if tok.isdigit():
            p = int(tok)
            if p < 1 or p > total_pages:
                raise ValueError(f"Page {p} out of range (1..{total_pages})")
            pages.append(p)
        elif "-" in tok:
            parts = [x.strip() for x in tok.split("-", 1)]
            if len(parts) != 2 or not parts[0].isdigit() or not parts[1].isdigit():
                raise ValueError(f"Invalid range token: {tok}")
            s, e = int(parts[0]), int(parts[1])
            if s < 1 or e < 1 or s > total_pages or e > total_pages:
                raise ValueError(f"Range {s}-{e} out of bounds (1..{total_pages})")
            step = 1 if s <= e else -1
            for p in range(s, e + step, step):
                pages.append(p)
        else:
            raise ValueError(f"Unrecognized page token: {tok}")
    if not pages:
        raise ValueError("No valid pages matched specification")
    return pages


def make_zip_archive(file_paths: list[str], zip_output_path: str, arc_prefix: str = "") -> str:
    with zipfile.ZipFile(zip_output_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        used_names: set[str] = set()
        for fp in file_paths:
            base = os.path.basename(fp)
            arc = f"{arc_prefix}{base}" if arc_prefix else base
            if arc in used_names:
                stem, ext = os.path.splitext(base)
                i = 2
                while f"{arc_prefix}{stem}_{i}{ext}" in used_names:
                    i += 1
                arc = f"{arc_prefix}{stem}_{i}{ext}"
            used_names.add(arc)
            zf.write(fp, arcname=arc)
    return zip_output_path
