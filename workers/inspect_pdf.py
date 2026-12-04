"""Lightweight PDF metadata, form-field, and text-coordinate inspector."""
import argparse
import json
import sys
import pypdf
import pdfplumber


def inspect_pdf(file_path: str, terms: list[str] | None = None) -> dict:
    reader = pypdf.PdfReader(file_path, strict=False)
    is_encrypted = bool(reader.is_encrypted)
    if is_encrypted:
        try:
            res = reader.decrypt("")
            if res == 0:
                return {"pageCount": None, "isEncrypted": True, "pages": [], "formFields": [], "matches": []}
        except Exception:
            return {"pageCount": None, "isEncrypted": True, "pages": [], "formFields": [], "matches": []}

    pages = []
    for idx, page in enumerate(reader.pages, start=1):
        box = page.mediabox
        w = float(box.width)
        h = float(box.height)
        rot = int(page.get("/Rotate", 0) or 0) % 360
        pages.append({"page": idx, "widthPt": round(w, 2), "heightPt": round(h, 2), "rotation": rot})

    # Parse AcroForm interactive fields with page coordinates & types
    form_fields = []
    try:
        raw_fields = reader.get_fields() or {}
        # Also map widget annotations per page to attach page index + coords
        widget_coords: dict[str, dict] = {}
        for p_idx, page in enumerate(reader.pages, start=1):
            p_w = float(page.mediabox.width) or 612.0
            p_h = float(page.mediabox.height) or 792.0
            annots = page.get("/Annots") or []
            for a_ref in annots:
                a_obj = a_ref.get_object()
                if a_obj.get("/Subtype") == "/Widget":
                    t_name = str(a_obj.get("/T") or "")
                    parent = a_obj.get("/Parent")
                    if not t_name and parent:
                        t_name = str(parent.get_object().get("/T") or "")
                    rect = a_obj.get("/Rect")
                    if t_name and rect and len(rect) == 4:
                        x0, y0, x1, y1 = [float(v) for v in rect]
                        widget_coords[t_name] = {
                            "page": p_idx,
                            "xPct": max(0.0, min(1.0, x0 / p_w)),
                            "yPct": max(0.0, min(1.0, 1.0 - (y1 / p_h))),
                            "wPct": max(0.01, min(1.0, (x1 - x0) / p_w)),
                            "hPct": max(0.01, min(1.0, (y1 - y0) / p_h)),
                        }

        for name, info in raw_fields.items():
            ft = str(info.get("/FT") or "/Tx")
            ff_flags = int(info.get("/Ff") or 0)
            field_type = "text"
            if ft == "/Btn":
                if ff_flags & (1 << 15):
                    field_type = "radio"
                else:
                    field_type = "checkbox"
            elif ft == "/Ch":
                field_type = "dropdown"
            elif ft == "/Sig":
                field_type = "signature"
            elif "date" in name.lower():
                field_type = "date"

            opts = []
            if "/Opt" in info:
                for o in info["/Opt"]:
                    opts.append(str(o[0] if isinstance(o, (list, tuple)) else o))
            states = []
            if "/_States_" in info:
                states = [str(s) for s in info["/_States_"]]

            val = info.get("/V", "")
            form_fields.append(
                {
                    "name": name,
                    "type": field_type,
                    "value": "" if val is None else str(val).lstrip("/"),
                    "options": opts or states,
                    "coords": widget_coords.get(name),
                }
            )
    except Exception:
        pass

    matches = []
    if terms:
        lowered = [t.strip().lower() for t in terms if t.strip()]
        if lowered:
            with pdfplumber.open(file_path) as pdf:
                for p_idx, p in enumerate(pdf.pages, start=1):
                    words = p.extract_words(keep_blank_chars=False)
                    pw, ph = float(p.width or 612.0), float(p.height or 792.0)
                    for w in words:
                        txt = str(w.get("text", ""))
                        tl = txt.lower()
                        if any(term in tl for term in lowered):
                            matches.append(
                                {
                                    "page": p_idx,
                                    "xPct": max(0.0, (float(w["x0"]) - 2) / pw),
                                    "yPct": max(0.0, (float(w["top"]) - 2) / ph),
                                    "wPct": min(1.0, (float(w["x1"]) - float(w["x0"]) + 4) / pw),
                                    "hPct": min(1.0, (float(w["bottom"]) - float(w["top"]) + 4) / ph),
                                    "matchedText": txt,
                                }
                            )

    return {
        "pageCount": len(reader.pages),
        "isEncrypted": is_encrypted,
        "pages": pages,
        "formFields": form_fields,
        "matches": matches,
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--file", required=True)
    parser.add_argument("--terms", default="")
    args = parser.parse_args()
    terms = [t for t in args.terms.split("||") if t] if args.terms else None
    try:
        out = inspect_pdf(args.file, terms)
    except Exception as e:
        out = {"error": str(e), "pageCount": None, "isEncrypted": False, "pages": [], "formFields": [], "matches": []}
    sys.stdout.write(json.dumps(out))


if __name__ == "__main__":
    main()
