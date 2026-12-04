import os
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont

_REGISTERED_UNICODE_FONT: str | None = None


def get_unicode_font_name() -> str:
    """
    Registers and returns a Unicode TrueType font covering Latin, Devanagari (Hindi/Marathi),
    Tamil, Telugu, and Bengali glyphs when available on Windows/Linux so rendered PDFs avoid
    missing glyph tofu boxes. Falls back to Helvetica if system fonts are unavailable.
    """
    global _REGISTERED_UNICODE_FONT
    if _REGISTERED_UNICODE_FONT is not None:
        return _REGISTERED_UNICODE_FONT

    candidates = [
        # Windows 11 system UI & Indic multi-script TrueType collection
        ("PlatformUnicode", r"C:\Windows\Fonts\Nirmala.ttc"),
        ("PlatformUnicode", r"C:\Windows\Fonts\arial.ttf"),
        ("PlatformUnicode", r"C:\Windows\Fonts\segoeui.ttf"),
        # Linux / Docker Noto Sans paths
        ("PlatformUnicode", "/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf"),
        ("PlatformUnicode", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"),
    ]

    for font_name, font_path in candidates:
        if os.path.exists(font_path):
            try:
                if font_path.lower().endswith(".ttc"):
                    pdfmetrics.registerFont(TTFont(font_name, font_path, subfontIndex=0))
                else:
                    pdfmetrics.registerFont(TTFont(font_name, font_path))
                _REGISTERED_UNICODE_FONT = font_name
                return font_name
            except Exception:
                continue

    _REGISTERED_UNICODE_FONT = "Helvetica"
    return _REGISTERED_UNICODE_FONT
