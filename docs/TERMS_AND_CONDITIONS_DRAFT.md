# TERMS AND CONDITIONS (DRAFT — REQUIRES LEGAL REVIEW BEFORE PUBLIC LAUNCH)

> **IMPORTANT LEGAL NOTICE:** This is an original draft created for `PDF_PLATFORM`. Qualified legal counsel must review governing law, limitation of liability, intermediary safe-harbor clauses under the **Information Technology Act, 2000 (India)**, electronic signature validity under the **Second Schedule / Section 3A of the IT Act, 2000**, and consumer protection terms prior to public deployment.

**Platform Identifier:** `PDF_PLATFORM`  

---

## 1. Scope of Service

`PDF_PLATFORM` provides automated web-based document manipulation, conversion, optical character recognition (OCR), visual editing overlays, form handling, security utilities, and text analysis tools.

## 2. User Authorization & Lawful Use

You represent and warrant that you own or hold lawful authorization to upload, convert, inspect, redact, sign, compress, or unlock any document submitted to the platform.
- **Unlock PDF:** Password removal requires supplying a valid authorized password. `PDF_PLATFORM` does not attempt password cracking or brute-force bypasses.
- **Prohibited Content & Abuse:** Uploading malware, decompression bombs, automated scraping bots, SSRF/network probing payloads via HTML-to-PDF URLs, or excessive automated bulk loads violating tier quotas is strictly prohibited.

## 3. Technical Accuracy & Feature Disclosures

1. **Visual Signature vs. Digital Signature:** Drawing, typing, or pasting a signature image places a visual appearance onto a PDF page and **does not** constitute a cryptographic Certificate Authority (CA) digital signature or legally binding Aadhaar eSign / Digital Signature Certificate (DSC) under the Indian IT Act, 2000. Our separate PKCS#12 cryptographic signing tool creates standard CMS/PAdES signatures using certificates supplied by you (and test self-signed certificates carry a `[TEST SELF-SIGNED]` warning for evaluation only).
2. **Edit PDF Overlay Disclosure:** Annotation tools insert overlays (text, drawings, stamps, highlights, shapes) rather than reflowing underlying proprietary typesetting streams.
3. **PDF/A Conversion & Repair:** Malformed PDFs may be only partially recoverable. PDF/A conversion reports validation results candidly; failure to embed non-standard third-party fonts or verify strict archival conformance is disclosed when detected.
4. **AI Summaries & Translations:** Automated summaries and translations may contain inaccuracies and must be independently verified before relying on them for legal, financial, medical, or regulatory decisions.

## 4. Account & Usage Limits

Guest and registered usage may be subject to file size, daily job counts, concurrency, and timeout thresholds configurable by platform administrators.

## 5. Limitation of Liability & Service Availability

Services are provided on an "as-is" and "as-available" basis during pre-deployment engineering verification. Users remain solely responsible for maintaining independent backups of critical source documents before processing.
