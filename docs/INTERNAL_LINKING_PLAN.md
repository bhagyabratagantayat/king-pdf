# INTERNAL LINKING & INFORMATION ARCHITECTURE PLAN — PDF_PLATFORM

1. **Global Header Navigation:** Direct quick-access links (`Merge PDF`, `Split PDF`, `Compress PDF`, `Convert PDF` mega-dropdown, `All PDF Tools` -> `/tools`, `Security` -> `/security`).
2. **Homepage Category & Tool Cards (`/`):** Links directly to every canonical `/tools/<slug>` with clean anchor text matching tool purpose.
3. **Contextual Cross-Links Between Related Tools (3-4 per tool page):**
   - Bidirectional workflow pairs:
     - `Merge PDF` <-> `Split PDF`, `Organize PDF`, `Compress PDF`
     - `Word to PDF` <-> `PDF to Word`, `Compress PDF`, `Sign PDF`
     - `PowerPoint to PDF` <-> `PDF to PowerPoint`, `Compress PDF`
     - `Excel to PDF` <-> `PDF to Excel`, `OCR PDF`
     - `OCR PDF` <-> `AI Summarizer`, `Translate PDF`, `PDF to Markdown`
     - `Protect PDF` <-> `Unlock PDF`, `Redact PDF`, `Sign PDF`
     - `Edit PDF` <-> `Add Watermark`, `Add Page Numbers`, `Crop PDF`, `PDF Forms`
     - `Compress PDF` <-> `Repair PDF`, `PDF to PDF/A`
4. **Post-Completion "Next Action" Chips on Download Screen:** Suggest contextual next steps (e.g., after merging -> Compress or Protect; after OCR -> AI Summarize or Export Markdown) using client file re-handover or clean link navigation.
5. **Structured Breadcrumbs:** `Home > <Category Name> > <Tool Name>` rendered visibly + emitted as `BreadcrumbList` JSON-LD.
6. **Footer Silos:** Product Tools (top 8 tools + full directory), Security & Trust (`/security`), Legal Drafts (`/privacy`, `/terms`), Account/Status links.
