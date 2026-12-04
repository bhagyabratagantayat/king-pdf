# PRIVACY POLICY (DRAFT — REQUIRES LEGAL REVIEW BEFORE PUBLIC LAUNCH)

> **IMPORTANT LEGAL NOTICE:** This is an original draft policy created for `PDF_PLATFORM`. Before public commercial launch in India or internationally, qualified Indian legal counsel must review and adapt this document for compliance with the **Digital Personal Data Protection Act, 2023 (DPDP Act)**, **Information Technology Act, 2000** (and SPDI Rules / CERT-In directives), and applicable international privacy laws (such as GDPR where EU users are served).

**Effective Status:** Pre-Launch Draft  
**Platform Identifier:** `PDF_PLATFORM`  
**Contact Placeholder:** `[SECURITY_OR_DPO_EMAIL]`

---

## 1. Information We Process

1. **Uploaded Documents (Transient Processing Data):** Files you submit to perform PDF operations (merge, split, compress, OCR, redact, sign, translate, summarize, convert). Files are stored privately solely for processing and download delivery according to our active retention setting (configurable; default 120 minutes unless deleted earlier via "Delete Now").
2. **Account Data (Optional):** Email address, display name, hashed password (`scrypt`), and workspace preferences if you voluntarily register an account. Guest users can process documents without creating an account.
3. **Operational Telemetry:** Request timestamps, tool identifiers, file sizes, HTTP error diagnostics, and anonymized IP hashes for rate limiting, abuse prevention, and quota enforcement. **Document contents and document encryption passwords are never recorded in application logs or relational database tables.**

## 2. AI Summarization & Translation Disclosure

- By default, `PDF_PLATFORM` performs extractive summarization and offline translation locally on our processing workers.
- Where optional third-party AI or translation providers are configured by an operator, document text is **never transmitted externally unless you view the processing disclosure and explicitly grant per-job consent**.

## 3. Data Retention & Deletion

- Uploaded and processed files remain stored privately only until the earlier of: (a) automatic expiry (`DEFAULT_RETENTION_MINUTES`), or (b) your manual click of **"Delete Files Now"**.
- Automated cleanup removes files from private object/local storage and records an empty deletion custody entry (`file_retention_records`) without retaining file content.

## 4. User Rights (DPDP Act 2023 / Data Principal Alignment)

Where you hold an account, you may request access to account profile metadata, correction of inaccurate profile attributes, withdrawal of optional external AI consent, and permanent account/session deletion.

## 5. Cookies

We use strictly essential cookies (`HttpOnly`, `SameSite=Lax`) for session authentication and CSRF/origin integrity when logged in. Non-essential advertising or cross-site tracking cookies are not active in this build.
