"""Generates a deterministic synthetic test corpus for all 32 PDF tools and security suites."""
import io
import os
import docx
import openpyxl
from PIL import Image, ImageDraw, ImageFont
from pptx import Presentation
from pptx.util import Inches
import pypdf
import pypdfium2
from reportlab.lib.pagesizes import A4
from reportlab.lib.colors import HexColor, black, white
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas

FIXTURE_DIR = os.path.dirname(os.path.abspath(__file__))


def _make_sample_images() -> tuple[str, str]:
    jpg_p = os.path.join(FIXTURE_DIR, "sample_photo.jpg")
    png_p = os.path.join(FIXTURE_DIR, "sample_badge.png")

    img = Image.new("RGB", (800, 500), (240, 248, 255))
    d = ImageDraw.Draw(img)
    d.rectangle([40, 40, 760, 460], outline=(29, 78, 216), width=8)
    d.ellipse([100, 110, 320, 330], fill=(14, 165, 233))
    d.text((360, 200), "PDF_PLATFORM IMAGE FIXTURE", fill=(15, 23, 42))
    img.save(jpg_p, format="JPEG", quality=92)

    badge = Image.new("RGBA", (300, 120), (0, 0, 0, 0))
    db = ImageDraw.Draw(badge)
    db.rounded_rectangle([4, 4, 296, 116], radius=16, fill=(29, 78, 216, 200))
    db.text((65, 50), "VERIFIED STAMP", fill=(255, 255, 255, 255))
    badge.save(png_p, format="PNG")
    return jpg_p, png_p


def generate_all() -> dict[str, str]:
    os.makedirs(FIXTURE_DIR, exist_ok=True)
    jpg_p, png_p = _make_sample_images()
    paths: dict[str, str] = {"jpg": jpg_p, "png": png_p}

    # 1. single_page.pdf (with hyperlink + headings)
    p_single = os.path.join(FIXTURE_DIR, "single_page.pdf")
    c = canvas.Canvas(p_single, pagesize=A4)
    c.setFont("Helvetica-Bold", 20)
    c.drawString(50, 780, "Architecture Verification Whitepaper")
    c.setFont("Helvetica", 11)
    c.drawString(50, 745, "Confidential Token: SECRET-SSN-999-00-1234 belongs strictly to internal audit.")
    c.drawString(50, 725, "Revenue increased by 24.5% in 2026 across 14 regional deployments totaling $450,000.")
    c.drawString(50, 700, "Visit Example Portal for public documentation.")
    c.linkURL("https://example.org/docs", (50, 695, 220, 712))
    c.save()
    paths["single"] = p_single

    # 2. multi_page_3.pdf + revised copy
    p_multi = os.path.join(FIXTURE_DIR, "multi_page_3.pdf")
    c = canvas.Canvas(p_multi, pagesize=A4)
    for idx in range(1, 4):
        c.setFont("Helvetica-Bold", 18)
        c.drawString(50, 780, f"Multi-Page Section {idx}")
        c.setFont("Helvetica", 12)
        c.drawString(50, 740, f"Body text line on page {idx}. Budget target in 2026 is 18.2% efficiency gain.")
        c.drawString(50, 715, f"Page marker #{idx} stays stable unless modified in revision B.")
        c.drawImage(jpg_p, 50, 480, width=240, height=150)
        c.showPage()
    c.save()
    paths["multi3"] = p_multi

    p_rev = os.path.join(FIXTURE_DIR, "multi_page_revised.pdf")
    c = canvas.Canvas(p_rev, pagesize=A4)
    for idx in range(1, 5):
        c.setFont("Helvetica-Bold", 18)
        c.drawString(50, 780, f"Multi-Page Section {idx} Revised")
        c.setFont("Helvetica", 12)
        c.drawString(50, 740, f"Updated text line on page {idx}. New budget target in 2026 is 22.8% efficiency gain.")
        if idx <= 3:
            c.drawImage(jpg_p, 50, 480, width=240, height=150)
        c.showPage()
    c.save()
    paths["revised"] = p_rev

    # 3. heavy uncompressed image PDF for Compress PDF
    p_heavy = os.path.join(FIXTURE_DIR, "heavy_images.pdf")
    hi_img = Image.new("RGB", (2400, 1800), (225, 238, 255))
    hd = ImageDraw.Draw(hi_img)
    for x in range(0, 2400, 120):
        hd.line([(x, 0), (2400 - x, 1800)], fill=(37, 99, 235), width=5)
    hd.text((200, 200), "High Resolution Raster Diagram", fill=(15, 23, 42))
    hi_png = os.path.join(FIXTURE_DIR, "_tmp_heavy.png")
    hi_img.save(hi_png, format="PNG")
    c = canvas.Canvas(p_heavy, pagesize=A4)
    c.setFont("Helvetica-Bold", 14)
    c.drawString(50, 790, "Compressible Document Text Heading Preserved")
    c.drawImage(hi_png, 50, 200, width=480, height=360)
    c.save()
    os.remove(hi_png)
    paths["heavy"] = p_heavy

    # 4. table_invoice.pdf (bordered rows/columns + bullet list + Markdown link)
    p_table = os.path.join(FIXTURE_DIR, "table_invoice.pdf")
    c = canvas.Canvas(p_table, pagesize=A4)
    c.setFont("Helvetica-Bold", 18)
    c.drawString(50, 785, "Quarterly Financial Summary")
    c.setFont("Helvetica", 11)
    c.drawString(50, 755, "- Verified ledger totals below match Q1 accounting exports.")
    c.drawString(50, 738, "- Supporting reference link available online.")
    c.linkURL("https://example.org/ledger", (50, 734, 240, 750))
    # Draw crisp grid table
    x_cols = [50, 200, 340, 480]
    y_rows = [700, 675, 650, 625, 600]
    for y in y_rows:
        c.line(x_cols[0], y, x_cols[-1], y)
    for x in x_cols:
        c.line(x, y_rows[-1], x, y_rows[0])
    rows = [
        ["Department", "Units", "Revenue"],
        ["Engineering", "42", "12500.50"],
        ["Operations", "19", "8400"],
        ["Support", "11", "3250.25"],
    ]
    for r_i, r in enumerate(rows):
        y_txt = y_rows[r_i] - 17
        c.setFont("Helvetica-Bold" if r_i == 0 else "Helvetica", 10.5)
        for c_i, val in enumerate(r):
            c.drawString(x_cols[c_i] + 8, y_txt, val)
    c.save()
    paths["table"] = p_table

    # 5. scanned_only.pdf (bitmap scan image only — 0 native PDF text chars!)
    p_scan = os.path.join(FIXTURE_DIR, "scanned_only.pdf")
    scan_img = Image.new("RGB", (1240, 1754), (255, 255, 255))
    sd = ImageDraw.Draw(scan_img)
    try:
        ttf = ImageFont.truetype(r"C:\Windows\Fonts\arial.ttf", 44)
        ttf_sm = ImageFont.truetype(r"C:\Windows\Fonts\arial.ttf", 32)
    except Exception:
        ttf = ttf_sm = ImageFont.load_default()
    sd.text((90, 140), "SCANNED CONTRACT INVOICE 2026", fill=(10, 15, 30), font=ttf)
    sd.text((90, 240), "Client Organization: Horizon Analytics Ltd", fill=(20, 30, 50), font=ttf_sm)
    sd.text((90, 310), "Total Verified Payment: USD 1950.00 Due May 2026", fill=(20, 30, 50), font=ttf_sm)
    scan_buf = io.BytesIO()
    scan_img.save(scan_buf, format="PNG")
    scan_buf.seek(0)
    c = canvas.Canvas(p_scan, pagesize=A4)
    c.drawImage(ImageReader(scan_buf), 0, 0, width=A4[0], height=A4[1])
    c.save()
    paths["scanned"] = p_scan

    # 6. acroform_sample.pdf (interactive TextField, Checkbox, Choice/Dropdown)
    p_form = os.path.join(FIXTURE_DIR, "acroform_sample.pdf")
    c = canvas.Canvas(p_form, pagesize=A4)
    c.setFont("Helvetica-Bold", 15)
    c.drawString(50, 775, "Interactive Registration Form")
    form = c.acroForm
    c.setFont("Helvetica", 11)
    c.drawString(50, 730, "Full Name:")
    form.textfield(name="full_name", x=140, y=720, width=250, height=22, value="", borderWidth=1)
    c.drawString(50, 685, "Accept Terms:")
    form.checkbox(name="accept_terms", x=140, y=682, size=18, checked=False)
    c.drawString(50, 640, "Country:")
    form.choice(name="country", x=140, y=632, width=180, height=22, options=["India", "United States", "Germany"], value="India")
    c.drawString(50, 595, "Submission Date:")
    form.textfield(name="submission_date", x=140, y=585, width=140, height=22, value="", borderWidth=1)
    c.save()
    paths["form"] = p_form

    # 7. unusual_size_square.pdf
    p_sq = os.path.join(FIXTURE_DIR, "unusual_square.pdf")
    c = canvas.Canvas(p_sq, pagesize=(400, 400))
    c.setFont("Helvetica", 14)
    c.drawString(40, 200, "Square 400x400 Page")
    c.save()
    paths["square"] = p_sq

    # 8. Corrupted PDFs + Empty PDF
    with open(p_single, "rb") as f:
        single_bytes = f.read()
    p_corrupt = os.path.join(FIXTURE_DIR, "corrupted_prefix_no_eof.pdf")
    with open(p_corrupt, "wb") as f:
        f.write(b"JUNK_GARBAGE_PREFIX_BYTES\n" + single_bytes.replace(b"%%EOF", b""))
    paths["corrupt_repairable"] = p_corrupt

    p_unrec = os.path.join(FIXTURE_DIR, "unrecoverable_binary.pdf")
    with open(p_unrec, "wb") as f:
        f.write(b"NOT_A_PDF_RANDOM_CORRUPT_HEADER_00001111")
    paths["corrupt_unrecoverable"] = p_unrec

    p_empty = os.path.join(FIXTURE_DIR, "empty_0bytes.pdf")
    with open(p_empty, "wb") as f:
        pass
    paths["empty"] = p_empty

    # 9. Encrypted AES-256 PDF
    p_enc = os.path.join(FIXTURE_DIR, "encrypted_aes256.pdf")
    r_enc = pypdf.PdfReader(p_single)
    w_enc = pypdf.PdfWriter()
    w_enc.append(r_enc)
    w_enc.encrypt("unlock-pass-2026", owner_password="owner-pass", algorithm="AES-256")
    with open(p_enc, "wb") as f:
        w_enc.write(f)
    paths["encrypted"] = p_enc

    # 10. Office & HTML Fixtures
    p_docx = os.path.join(FIXTURE_DIR, "sample_doc.docx")
    d = docx.Document()
    d.add_heading("Project Proposal Specification", level=1)
    d.add_paragraph("Prepared automatically for DOCX to PDF verification testing.")
    tbl = d.add_table(rows=2, cols=2)
    tbl.cell(0, 0).text = "Milestone"
    tbl.cell(0, 1).text = "Status"
    tbl.cell(1, 0).text = "Core Engine"
    tbl.cell(1, 1).text = "Verified"
    d.save(p_docx)
    paths["docx"] = p_docx

    p_pptx = os.path.join(FIXTURE_DIR, "sample_deck.pptx")
    prs = Presentation()
    slide1 = prs.slides.add_slide(prs.slide_layouts[0])
    slide1.shapes.title.text = "PDF Platform Quarterly Review"
    slide1.placeholders[1].text = "Automated PPTX to PDF Conversion Check"
    slide1.notes_slide.notes_text_frame.text = "Presenter speaker note check."
    prs.save(p_pptx)
    paths["pptx"] = p_pptx

    p_xlsx = os.path.join(FIXTURE_DIR, "sample_sheet.xlsx")
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Metrics"
    ws.append(["Region", "Tasks", "LatencyMs"])
    ws.append(["Mumbai", 1200, 42.5])
    ws.append(["Bengaluru", 1850, 38.2])
    wb.save(p_xlsx)
    paths["xlsx"] = p_xlsx

    p_html = os.path.join(FIXTURE_DIR, "sample_page.html")
    with open(p_html, "w", encoding="utf-8") as hf:
        hf.write("<!doctype html><html><head><title>HTML Test</title></head><body><h1>HTML Report</h1><p>Rendered cleanly via Headless Chromium.</p></body></html>")
    paths["html"] = p_html

    return paths


if __name__ == "__main__":
    out = generate_all()
    for k, v in out.items():
        print(f"{k}: {v} ({os.path.getsize(v)} bytes)")
