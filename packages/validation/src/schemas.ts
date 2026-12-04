import { z } from 'zod';

export const JobCreateRequestSchema = z.object({
  toolSlug: z.string().min(2).max(64),
  fileIds: z.array(z.string().uuid()).max(30).default([]),
  options: z.record(z.unknown()).default({}),
});

export const ToolOptionSchemas = {
  'merge-pdf': z.object({
    preserveBookmarks: z.boolean().default(true),
  }),
  'split-pdf': z.object({
    mode: z.enum(['ranges', 'every_page', 'interval']).default('every_page'),
    ranges: z.string().max(500).optional(),
    interval: z.number().int().min(1).max(500).default(1),
  }),
  'remove-pdf-pages': z.object({
    pagesToRemove: z.array(z.number().int().min(1)).min(1),
  }),
  'remove-pages': z.object({
    pagesToRemove: z.array(z.number().int().min(1)).min(1),
  }),
  'extract-pdf-pages': z.object({
    ranges: z.string().min(1).max(500),
    separateFiles: z.boolean().default(false),
    preserveDocumentOrder: z.boolean().default(false),
  }),
  'extract-pages': z.object({
    ranges: z.string().min(1).max(500),
    separateFiles: z.boolean().default(false),
    preserveDocumentOrder: z.boolean().default(false),
  }),
  'organize-pdf': z.object({
    pagePlan: z
      .array(
        z.object({
          sourcePage: z.number().int().min(1),
          rotation: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]).default(0),
        })
      )
      .min(1),
  }),
  'compress-pdf': z.object({
    level: z.enum(['low', 'medium', 'high']).default('medium'),
    targetSizeKb: z.number().int().min(20).max(51200).optional(),
  }),
  'repair-pdf': z.object({
    aggressiveSalvage: z.boolean().default(true),
  }),
  'ocr-pdf': z.object({
    languages: z.array(z.string().min(2).max(16)).min(1).default(['en']),
    mode: z.enum(['auto_scanned_only', 'all_pages']).default('auto_scanned_only'),
    dpi: z.number().int().min(100).max(300).default(180),
  }),
  'jpg-to-pdf': z.object({
    pageSize: z.enum(['A4', 'Letter', 'Fit']).default('A4'),
    orientation: z.enum(['auto', 'portrait', 'landscape']).default('auto'),
    marginPt: z.number().min(0).max(72).default(18),
  }),
  'png-to-pdf': z.object({
    pageSize: z.enum(['A4', 'Letter', 'Fit']).default('A4'),
    orientation: z.enum(['auto', 'portrait', 'landscape']).default('auto'),
    marginPt: z.number().min(0).max(72).default(18),
  }),
  'word-to-pdf': z.object({
    pageSize: z.enum(['A4', 'Letter']).default('A4'),
    orientation: z.enum(['portrait', 'landscape']).default('portrait'),
    marginMm: z.number().min(5).max(40).default(20),
  }),
  'powerpoint-to-pdf': z.object({
    includeNotes: z.boolean().default(false),
  }),
  'excel-to-pdf': z.object({
    pageSize: z.enum(['A4', 'Letter', 'A3']).default('A4'),
    orientation: z.enum(['landscape', 'portrait']).default('landscape'),
    showGridlines: z.boolean().default(true),
    fitToWidth: z.boolean().default(true),
    sheetName: z.string().max(100).optional(),
  }),
  'html-to-pdf': z.object({
    sourceType: z.enum(['file', 'html', 'url']).default('html'),
    htmlContent: z.string().max(1_000_000).optional(),
    url: z.string().max(2048).optional(),
    pageSize: z.enum(['A4', 'Letter', 'Legal']).default('A4'),
    orientation: z.enum(['portrait', 'landscape']).default('portrait'),
    marginMm: z.number().min(0).max(40).default(15),
    printBackground: z.boolean().default(true),
  }),
  'pdf-to-jpg': z.object({
    mode: z.enum(['all_pages', 'selected_pages', 'extract_images']).default('all_pages'),
    ranges: z.string().max(500).optional(),
    dpi: z.union([z.literal(72), z.literal(150), z.literal(300)]).default(150),
    quality: z.number().int().min(30).max(100).default(85),
  }),
  'pdf-to-word': z.object({
    enableOcrFallback: z.boolean().default(false),
    ocrLanguages: z.array(z.string()).default(['en']),
  }),
  'pdf-to-powerpoint': z.object({
    mode: z.enum(['editable_hybrid', 'high_fidelity_visual']).default('editable_hybrid'),
  }),
  'pdf-to-excel': z.object({
    sheetMode: z.enum(['combined', 'per_page']).default('combined'),
    parseNumbers: z.boolean().default(true),
  }),
  'pdf-to-pdfa': z.object({
    profile: z.enum(['1b', '2b', '3b']).default('2b'),
    rasterizeFallbackOnUnembeddedFonts: z.boolean().default(false),
  }),
  'rotate-pdf': z.object({
    angle: z.union([z.literal(90), z.literal(180), z.literal(270)]).default(90),
    applyTo: z.enum(['all', 'selected']).default('all'),
    ranges: z.string().max(500).optional(),
  }),
  'add-page-numbers': z.object({
    position: z
      .enum(['bottom-center', 'bottom-left', 'bottom-right', 'top-center', 'top-left', 'top-right'])
      .default('bottom-center'),
    format: z.enum(['number_only', 'page_n', 'n_of_total', 'page_n_of_total']).default('page_n_of_total'),
    font: z.enum(['Helvetica', 'Times-Roman', 'Courier']).default('Helvetica'),
    fontSize: z.number().min(6).max(36).default(10),
    startNumber: z.number().int().min(1).max(10000).default(1),
    skipFirstPage: z.boolean().default(false),
    marginPt: z.number().min(10).max(100).default(24),
  }),
  'add-watermark': z.object({
    kind: z.enum(['text', 'image']).default('text'),
    text: z.string().min(1).max(120).default('CONFIDENTIAL'),
    imageDataUrl: z.string().max(2_000_000).optional(),
    fontSize: z.number().min(8).max(120).default(40),
    colorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#1D4ED8'),
    opacity: z.number().min(0.05).max(1).default(0.25),
    rotation: z.number().min(-90).max(90).default(45),
    position: z
      .enum([
        'center', 'top-left', 'top-center', 'top-right',
        'middle-left', 'middle-right', 'bottom-left', 'bottom-center', 'bottom-right', 'tile',
      ])
      .default('center'),
    layer: z.enum(['over', 'under']).default('over'),
    ranges: z.string().max(500).optional(),
  }),
  'crop-pdf': z.object({
    applyTo: z.enum(['all', 'selected']).default('all'),
    ranges: z.string().max(500).optional(),
    leftPct: z.number().min(0).max(0.45).default(0.05),
    topPct: z.number().min(0).max(0.45).default(0.05),
    rightPct: z.number().min(0).max(0.45).default(0.05),
    bottomPct: z.number().min(0).max(0.45).default(0.05),
  }),
  'edit-pdf': z.object({
    elements: z
      .array(
        z.object({
          id: z.string(),
          page: z.number().int().min(1),
          type: z.enum(['text', 'highlight', 'rect', 'circle', 'line', 'draw', 'stamp', 'image']),
          xPct: z.number().min(0).max(1),
          yPct: z.number().min(0).max(1),
          wPct: z.number().min(0).max(1).optional(),
          hPct: z.number().min(0).max(1).optional(),
          text: z.string().max(2000).optional(),
          fontSize: z.number().min(6).max(96).optional(),
          colorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
          opacity: z.number().min(0.05).max(1).optional(),
          points: z.array(z.object({ xPct: z.number(), yPct: z.number() })).optional(),
          imageDataUrl: z.string().max(2_000_000).optional(),
        })
      )
      .min(1),
  }),
  'pdf-forms': z.object({
    action: z.enum(['inspect', 'fill']).default('fill'),
    fields: z.record(z.union([z.string(), z.boolean()])).default({}),
    flatten: z.boolean().default(false),
  }),
  'unlock-pdf': z.object({
    authorized: z.literal(true),
    password: z.string().max(256).default(''),
  }),
  'protect-pdf': z.object({
    userPassword: z.string().min(1).max(256),
    ownerPassword: z.string().max(256).optional(),
    algorithm: z.enum(['aes256', 'aes128']).default('aes256'),
    allowPrint: z.boolean().default(false),
    allowCopy: z.boolean().default(false),
    allowModify: z.boolean().default(false),
    allowAnnotate: z.boolean().default(false),
  }),
  'sign-pdf': z.object({
    mode: z.enum(['visual', 'cryptographic', 'verify']).default('visual'),
    page: z.number().int().min(1).default(1),
    xPct: z.number().min(0).max(0.95).default(0.6),
    yPct: z.number().min(0).max(0.95).default(0.8),
    wPct: z.number().min(0.05).max(0.9).default(0.28),
    hPct: z.number().min(0.03).max(0.5).default(0.1),
    signatureDataUrl: z.string().max(2_000_000).optional(),
    typedText: z.string().max(100).optional(),
    signerName: z.string().max(120).optional(),
    reason: z.string().max(200).optional(),
    location: z.string().max(120).optional(),
    p12Base64: z.string().max(2_000_000).optional(),
    passphrase: z.string().max(256).optional(),
    useTestSelfSignedCert: z.boolean().default(false),
  }),
  'redact-pdf': z.object({
    areas: z
      .array(
        z.object({
          page: z.number().int().min(1),
          xPct: z.number().min(0).max(1),
          yPct: z.number().min(0).max(1),
          wPct: z.number().min(0.005).max(1),
          hPct: z.number().min(0.005).max(1),
        })
      )
      .default([]),
    searchTerms: z.array(z.string().min(1).max(120)).max(20).default([]),
    sanitizeMetadata: z.boolean().default(true),
  }),
  'compare-pdf': z.object({
    highlightVisualDiffs: z.boolean().default(true),
    dpi: z.number().int().min(72).max(180).default(100),
  }),
  'ai-pdf-summarizer': z.object({
    length: z.enum(['short', 'medium', 'detailed']).default('medium'),
    engine: z.enum(['local_extractive', 'external_ai']).default('local_extractive'),
    enableOcrFallback: z.boolean().default(true),
    ocrLanguages: z.array(z.string()).default(['en']),
    aiConsentAccepted: z.boolean().default(false),
  }),
  'ai-summarizer': z.object({
    length: z.enum(['short', 'medium', 'detailed']).default('medium'),
    engine: z.enum(['local_extractive', 'external_ai']).default('local_extractive'),
    enableOcrFallback: z.boolean().default(true),
    ocrLanguages: z.array(z.string()).default(['en']),
    aiConsentAccepted: z.boolean().default(false),
  }),
  'translate-pdf': z.object({
    sourceLang: z.string().min(2).max(16).default('en'),
    targetLang: z.string().min(2).max(16).default('hi'),
    engine: z.enum(['offline_argos', 'external_ai']).default('offline_argos'),
    enableOcrFallback: z.boolean().default(true),
    aiConsentAccepted: z.boolean().default(false),
  }),
  'pdf-to-markdown': z.object({
    extractImages: z.boolean().default(true),
    includeTables: z.boolean().default(true),
    preserveLinks: z.boolean().default(true),
    enableOcrFallback: z.boolean().default(false),
  }),
} as const;
