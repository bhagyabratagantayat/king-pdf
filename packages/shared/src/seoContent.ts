export interface BlogPostDefinition {
  slug: string;
  title: string;
  metaTitle: string;
  metaDescription: string;
  publishedAt: string;
  updatedAt: string;
  readingMinutes: number;
  category: string;
  summary: string;
  relatedToolSlugs: string[];
  sections: Array<{
    heading: string;
    paragraphs: string[];
    bullets?: string[];
  }>;
}

export interface GlobalFaqCategory {
  category: string;
  items: Array<{ question: string; answer: string }>;
}

export const BLOG_POSTS: BlogPostDefinition[] = [
  {
    slug: 'compress-pdf-to-100kb-200kb-without-blurry-text',
    title: 'How to Compress PDF Files to 100KB or 200KB Without Blurry Text',
    metaTitle: 'Compress PDF to 100KB or 200KB Without Losing Text Clarity',
    metaDescription:
      'Practical guide for Indian exam portals, KYC uploads, and email attachments: learn why text stays crisp while embedded scans shrink.',
    publishedAt: '2026-12-04',
    updatedAt: '2026-12-04',
    readingMinutes: 5,
    category: 'Optimize PDF',
    summary:
      'Government portals, academic admissions, and bank forms frequently enforce strict 100KB, 200KB, or 500KB limits. Here is how PDF object compression works without degrading selectable typography.',
    relatedToolSlugs: ['compress-pdf', 'jpg-to-pdf', 'png-to-pdf', 'pdf-to-jpg'],
    sections: [
      {
        heading: 'Why Some PDFs Shrink Easily and Vector Text PDFs Hit a Floor',
        paragraphs: [
          'A PDF size is determined mostly by raster images (camera scans, ID cards, certificates) and duplicate font subsets rather than plain vector text. When you run Compress PDF, selectable font streams stay vectorized and sharp while high-resolution bitmap photos inside the PDF are downsampled cleanly.',
          'If a 10-page document contains only compressed vector text and embedded fonts totaling 180 KB, losslessly removing redundant structures cannot push it below its structural font weight unless pages are rasterized intentionally.',
        ],
      },
      {
        heading: 'Recommended Presets for 100KB, 200KB, and 500KB Upload Portals',
        paragraphs: [
          'When targeting portal size limits, start by selecting the Target KB preset inside KING PDF Compress PDF rather than scanning blindly at blurry DPI settings.',
        ],
        bullets: [
          'Target 100KB–200KB (marksheets, single-page application forms): keep monochrome text at 150 DPI and re-encode color background layers cleanly.',
          'Target 500KB–1MB (multi-page visa packets or KYC sets): use Medium balanced compression or split oversized annexes with Split PDF first.',
          'Avoid taking blurry full-resolution smartphone photos of paper at 12 MP before converting; crop excess table margins via Crop PDF or JPG to PDF first.',
        ],
      },
      {
        heading: 'Verify Final File Size and Readability Honestly',
        paragraphs: [
          'Always verify the byte reduction readout and preview zoomed page text before submitting to an official portal. KING PDF displays original bytes, output bytes, and real percentage savings without ever downloading an inflated copy.',
        ],
      },
    ],
  },
  {
    slug: 'convert-scanned-pdf-to-searchable-text-ocr',
    title: 'How OCR Converts Scanned PDFs into Searchable, Selectable Text',
    metaTitle: 'Convert Scanned PDF to Searchable Text — OCR Architecture Guide',
    metaDescription:
      'Understand how Optical Character Recognition (OCR) detects image-only PDF pages and embeds invisible searchable text layers.',
    publishedAt: '2026-12-04',
    updatedAt: '2026-12-04',
    readingMinutes: 4,
    category: 'OCR & Intelligence',
    summary:
      'Flat image scans look readable to humans yet block Ctrl+F search, screen readers, and text selection. Embedding a transparent OCR layer fixes accessibility while keeping page pixels intact.',
    relatedToolSlugs: ['ocr-pdf', 'pdf-to-word', 'pdf-to-markdown', 'ai-pdf-summarizer'],
    sections: [
      {
        heading: 'Invisible Text Layers vs Converting Everything to Plain Text',
        paragraphs: [
          'Good OCR software detects pages containing zero extractable fonts, rasterizes each page at balanced DPI, locates bounding boxes for recognized words, and paints those words directly behind the scanned image using PDF text rendering mode 3 (invisible text).',
          'Because the original scan stays untouched visually, signatures, tables, seals, and handwriting marks remain identical while copy-paste and search start working seamlessly.',
        ],
      },
      {
        heading: 'Scanning Tips for High OCR Accuracy in English and Indian Scripts',
        paragraphs: [
          'OCR precision depends directly on contrast, page straightness, and lighting uniformity before running recognition.',
        ],
        bullets: [
          'Scan printed documents at 150–300 DPI with flat even lighting and avoid diagonal shadows across paragraph columns.',
          'Select the exact document script language before processing multilingual English and Hindi/Indic files.',
          'Follow OCR with PDF to Word or PDF to Markdown when you need editable reflowed paragraphs or structured study notes.',
        ],
      },
    ],
  },
  {
    slug: 'visual-pdf-signature-vs-cryptographic-pades',
    title: 'Visual PDF Signatures vs Cryptographic PAdES Digital Signatures Explained',
    metaTitle: 'Visual Signature vs Cryptographic PAdES Digital Signature in PDF',
    metaDescription:
      'Learn the technical and compliance difference between placing a drawn image signature on a PDF and cryptographically signing with X.509 certificates.',
    publishedAt: '2026-12-04',
    updatedAt: '2026-12-04',
    readingMinutes: 5,
    category: 'PDF Security',
    summary:
      'Drawing a name onto a PDF page and sealing a document digest with a PKCS#12 certificate are fundamentally different mechanisms. KING PDF separates them honestly so users know what is guaranteed.',
    relatedToolSlugs: ['sign-pdf', 'protect-pdf', 'unlock-pdf', 'redact-pdf'],
    sections: [
      {
        heading: 'What a Visual Signature Actually Does',
        paragraphs: [
          'A visual signature embeds a drawn stroke path, typed cursive graphic, or transparent signature PNG onto chosen coordinates of a page. It is convenient for informal acknowledgements and HR forms, yet anyone can inspect or copy graphics from an unsealed PDF unless protected.',
        ],
      },
      {
        heading: 'What Cryptographic PAdES Signing Adds',
        paragraphs: [
          'Cryptographic PDF signing computes a hash digest over the entire byte range of the PDF file and embeds an X.509 certificate signature inside a dedicated AcroForm `/Sig` dictionary via PKCS#12 (`.p12` / `.pfx`). Any single-byte modification afterward immediately invalidates the signature verification check.',
          'Test certificates allow engineering validation of intact digests, whereas regulated statutory workflows require an accredited Certificate Authority (such as licensed DSC providers).',
        ],
      },
    ],
  },
  {
    slug: 'permanent-pdf-redaction-vs-black-box-overlay',
    title: 'Why Black Box Overlays Leak Data — And How Permanent PDF Redaction Works',
    metaTitle: 'Permanent PDF Redaction vs Black Rectangle Overlays',
    metaDescription:
      'Covering confidential strings with dark rectangles still leaves text selectable underneath. Discover real content-stream redaction and metadata sanitization.',
    publishedAt: '2026-12-04',
    updatedAt: '2026-12-04',
    readingMinutes: 4,
    category: 'PDF Security',
    summary:
      'Countless public document leaks occurred because users placed black shape annotations over sensitive ID numbers without stripping underlying PDF text operators.',
    relatedToolSlugs: ['redact-pdf', 'protect-pdf', 'compare-pdf', 'remove-pdf-pages'],
    sections: [
      {
        heading: 'The Hidden Text Vulnerability in Cosmetic Redaction',
        paragraphs: [
          'In PDF syntax, drawing a black filled rectangle (`re f`) after a text operator (`Tj`) visually hides characters in viewers, but the UTF strings inside the uncompressed content stream remain extractable with Ctrl+A or simple command-line parsers.',
        ],
      },
      {
        heading: 'True Content-Stream Erasure & Verification',
        paragraphs: [
          'Proper redaction inspects bounding coordinates of every sensitive area or matched term, strips overlapping vector text and image objects inside those bounds, clears document info/XMP metadata properties, and runs automated extraction verification afterward to confirm targeted strings no longer exist in the output file.',
        ],
      },
    ],
  },
];

export const GLOBAL_FAQS: GlobalFaqCategory[] = [
  {
    category: 'General & Privacy',
    items: [
      {
        question: 'Are KING PDF tools free to use without creating an account?',
        answer: 'Yes. All public PDF tools work immediately in guest mode with zero forced registration walls.',
      },
      {
        question: 'How does KING PDF process files in browser mode vs server worker mode?',
        answer:
          'When connected to a KING PDF server backend, jobs execute inside isolated ephemeral worker sandboxes with automatic expiration. Core PDF manipulation and image conversions also support direct local in-browser processing where your document stays inside your own browser memory.',
      },
      {
        question: 'How long are uploaded files kept when server processing is used?',
        answer:
          'Server uploads and outputs follow configurable TTL expiration (default 120 minutes) and can be purged immediately using Delete Files Now.',
      },
    ],
  },
  {
    category: 'Compression, Size Limits & India Portal Formats',
    items: [
      {
        question: 'Can I compress a PDF to 100KB, 200KB, or 500KB for exam or government forms?',
        answer:
          'Yes. Compress PDF provides presets for 100KB, 200KB, 500KB, and 1MB alongside Low/Medium/High quality tiers. Vector text stays crisp while embedded images are optimized; if pure vector content exceeds the target floor without rasterizing, exact actual byte savings are reported honestly.',
      },
      {
        question: 'Can Unlock PDF bypass forgotten passwords?',
        answer:
          'No. KING PDF never attempts password cracking or brute-force recovery. Unlock PDF removes encryption strictly when you provide the authorized current document password.',
      },
    ],
  },
  {
    category: 'Editing, Signatures & Accessibility',
    items: [
      {
        question: 'What is the difference between visual signatures and digital certificates?',
        answer:
          'Visual signatures place an image/drawing onto a page. Cryptographic PAdES signatures seal document byte ranges with an X.509 certificate so tampering invalidates verification.',
      },
      {
        question: 'Do pages work on mobile Android and iOS browsers cleanly?',
        answer:
          'Yes. Responsive touch layouts support portrait and landscape phones without horizontal scrolling.',
      },
    ],
  },
];
