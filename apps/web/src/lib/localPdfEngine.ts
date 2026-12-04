import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import { zipSync } from 'fflate';
import type { ProcessingJobDTO, ToolDefinition } from '@pdf-platform/shared';
import type { InteractiveOverlayElement } from '../components/PdfCanvasPreview';

function hexToRgbValues(hex = '#1D4ED8'): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [0.11, 0.3, 0.85];
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return [Number.isFinite(r) ? r : 0.1, Number.isFinite(g) ? g : 0.3, Number.isFinite(b) ? b : 0.85];
}

function parsePageRanges(rangeStr: string, totalPages: number): number[] {
  const tokens = rangeStr
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (tokens.length === 0) throw new Error('Enter at least one valid page number or range.');
  const pages: number[] = [];
  for (const tok of tokens) {
    if (tok.includes('-')) {
      const [aStr, bStr] = tok.split('-').map((x) => x.trim());
      const a = Number(aStr);
      const b = Number(bStr);
      if (!Number.isInteger(a) || !Number.isInteger(b) || a < 1 || b < 1 || a > totalPages || b > totalPages || a > b) {
        throw new Error(`Invalid range "${tok}" for ${totalPages}-page PDF.`);
      }
      for (let p = a; p <= b; p++) pages.push(p);
    } else {
      const p = Number(tok);
      if (!Number.isInteger(p) || p < 1 || p > totalPages) {
        throw new Error(`Page "${tok}" is out of range (1..${totalPages}).`);
      }
      pages.push(p);
    }
  }
  return pages;
}

export async function inspectClientFile(
  file: File,
  tool: ToolDefinition
): Promise<{
  fileId: string;
  pageCount?: number;
  isEncrypted?: boolean;
  detectedMime: string;
}> {
  const ext = `.${(file.name.split('.').pop() || '').toLowerCase()}`;
  if (!tool.acceptedExtensions.includes(ext)) {
    throw new Error(`Unsupported file extension "${ext}". Accepted: ${tool.acceptedExtensions.join(', ')}`);
  }

  const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const ascii = String.fromCharCode(...Array.from(head));

  if (ext === '.pdf') {
    if (!ascii.startsWith('%PDF-')) {
      throw new Error('File does not carry a valid %PDF- magic header.');
    }
    const buf = await file.arrayBuffer();
    try {
      const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
      return {
        fileId: `local-${crypto.randomUUID()}`,
        pageCount: doc.getPageCount(),
        isEncrypted: doc.isEncrypted,
        detectedMime: 'application/pdf',
      };
    } catch {
      throw new Error('Unable to parse PDF structure locally.');
    }
  }

  if (['.jpg', '.jpeg'].includes(ext)) {
    if (head[0] !== 0xff || head[1] !== 0xd8 || head[2] !== 0xff) {
      throw new Error('Invalid JPEG file signature.');
    }
    return { fileId: `local-${crypto.randomUUID()}`, pageCount: 1, isEncrypted: false, detectedMime: 'image/jpeg' };
  }

  if (ext === '.png') {
    if (head[0] !== 0x89 || head[1] !== 0x50 || head[2] !== 0x4e || head[3] !== 0x47) {
      throw new Error('Invalid PNG file signature.');
    }
    return { fileId: `local-${crypto.randomUUID()}`, pageCount: 1, isEncrypted: false, detectedMime: 'image/png' };
  }

  if (ext === '.webp') {
    if (!(ascii.startsWith('RIFF') && ascii.slice(8, 12) === 'WEBP')) {
      throw new Error('Invalid WebP file signature.');
    }
    return { fileId: `local-${crypto.randomUUID()}`, pageCount: 1, isEncrypted: false, detectedMime: 'image/webp' };
  }

  return {
    fileId: `local-${crypto.randomUUID()}`,
    detectedMime: file.type || 'application/octet-stream',
  };
}

async function computeSha256Hex(bytes: Uint8Array): Promise<string> {
  const hashBuf = await crypto.subtle.digest('SHA-256', new Uint8Array(bytes).buffer);
  return Array.from(new Uint8Array(hashBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function toJpegOrPngForPdfLib(file: File): Promise<{ kind: 'jpg' | 'png'; bytes: Uint8Array }> {
  const raw = new Uint8Array(await file.arrayBuffer());
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) {
    return { kind: 'jpg', bytes: raw };
  }
  if (lower.endsWith('.png')) {
    return { kind: 'png', bytes: raw };
  }
  // Convert WebP cleanly via browser canvas to JPEG
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable for image decoding');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0);
  const blob = await new Promise<Blob>((res, rej) =>
    canvas.toBlob((b) => (b ? res(b) : rej(new Error('Image encode failed'))), 'image/jpeg', 0.9)
  );
  return { kind: 'jpg', bytes: new Uint8Array(await blob.arrayBuffer()) };
}

async function extractPdfTextPagesBrowser(file: File): Promise<Array<{ page: number; text: string }>> {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const pages: Array<{ page: number; text: string }> = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const tc = await page.getTextContent();
    const strings = tc.items
      .map((item) => ('str' in item ? String(item.str) : ''))
      .filter(Boolean);
    pages.push({ page: p, text: strings.join(' ').replace(/\s+/g, ' ').trim() });
  }
  return pages;
}

async function renderPdfRasterCompressionBrowser(file: File, maxDim: number, jpegQuality: number): Promise<Uint8Array> {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
  const srcDoc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const outDoc = await PDFDocument.create();
  for (let p = 1; p <= srcDoc.numPages; p++) {
    const page = await srcDoc.getPage(p);
    const baseVp = page.getViewport({ scale: 1 });
    const longest = Math.max(baseVp.width, baseVp.height);
    const scale = Math.min(2, maxDim / Math.max(1, longest));
    const vp = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(100, Math.floor(vp.width));
    canvas.height = Math.max(100, Math.floor(vp.height));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable during browser compression');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
    const blob = await new Promise<Blob>((res, rej) =>
      canvas.toBlob((b) => (b ? res(b) : rej(new Error('JPEG encode failed'))), 'image/jpeg', jpegQuality)
    );
    const jpg = await outDoc.embedJpg(await blob.arrayBuffer());
    const outPage = outDoc.addPage([baseVp.width, baseVp.height]);
    outPage.drawImage(jpg, { x: 0, y: 0, width: baseVp.width, height: baseVp.height });
  }
  return outDoc.save({ useObjectStreams: true });
}

export async function executeBrowserToolJob(
  tool: ToolDefinition,
  inputFiles: File[],
  options: Record<string, unknown>
): Promise<ProcessingJobDTO> {
  const jobId = `local-${crypto.randomUUID()}`;
  const nowIso = new Date().toISOString();
  let outputFilename = 'output.pdf';
  let outputMime = 'application/pdf';
  let outputBytes: Uint8Array;
  let resultMeta: Record<string, unknown> = { localBrowserMode: true };

  if (tool.slug === 'merge-pdf') {
    const merged = await PDFDocument.create();
    for (const f of inputFiles) {
      const src = await PDFDocument.load(await f.arrayBuffer());
      const copied = await merged.copyPages(src, src.getPageIndices());
      copied.forEach((p) => merged.addPage(p));
    }
    outputBytes = await merged.save({ useObjectStreams: true });
    outputFilename = 'merged.pdf';
    resultMeta = { localBrowserMode: true, mergedPages: merged.getPageCount(), mergedFiles: inputFiles.length };
  } else if (tool.slug === 'split-pdf') {
    const src = await PDFDocument.load(await inputFiles[0].arrayBuffer());
    const total = src.getPageCount();
    const mode = String(options.mode ?? 'every_page');
    let groups: number[][] = [];
    if (mode === 'every_page') {
      groups = Array.from({ length: total }, (_, i) => [i + 1]);
    } else if (mode === 'interval') {
      const iv = Math.max(1, Number(options.interval ?? 1));
      for (let i = 0; i < total; i += iv) {
        const g: number[] = [];
        for (let k = i + 1; k <= Math.min(total, i + iv); k++) g.push(k);
        groups.push(g);
      }
    } else {
      const rawGroups = String(options.ranges ?? '1')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      groups = rawGroups.map((tok) => parsePageRanges(tok, total));
    }

    if (groups.length === 1) {
      const singleDoc = await PDFDocument.create();
      const copied = await singleDoc.copyPages(
        src,
        groups[0].map((p) => p - 1)
      );
      copied.forEach((p) => singleDoc.addPage(p));
      outputBytes = await singleDoc.save({ useObjectStreams: true });
      outputFilename = 'split_part_1.pdf';
    } else {
      const entries: Record<string, Uint8Array> = {};
      for (let i = 0; i < groups.length; i++) {
        const partDoc = await PDFDocument.create();
        const copied = await partDoc.copyPages(
          src,
          groups[i].map((p) => p - 1)
        );
        copied.forEach((p) => partDoc.addPage(p));
        entries[`split_part_${String(i + 1).padStart(3, '0')}.pdf`] = await partDoc.save({ useObjectStreams: true });
      }
      outputBytes = zipSync(entries);
      outputFilename = 'split_parts.zip';
      outputMime = 'application/zip';
    }
    resultMeta = { localBrowserMode: true, splitPartsCount: groups.length };
  } else if (tool.slug === 'remove-pdf-pages' || tool.slug === 'remove-pages') {
    const src = await PDFDocument.load(await inputFiles[0].arrayBuffer());
    const total = src.getPageCount();
    const removeSet = new Set<number>(
      Array.isArray(options.pagesToRemove) ? (options.pagesToRemove as number[]) : [1]
    );
    const keepIndices = Array.from({ length: total }, (_, i) => i + 1)
      .filter((p) => !removeSet.has(p))
      .map((p) => p - 1);
    if (keepIndices.length === 0) throw new Error('At least 1 page must remain in the PDF.');
    const outDoc = await PDFDocument.create();
    const copied = await outDoc.copyPages(src, keepIndices);
    copied.forEach((p) => outDoc.addPage(p));
    outputBytes = await outDoc.save({ useObjectStreams: true });
    outputFilename = 'pages_removed.pdf';
    resultMeta = { localBrowserMode: true, originalPages: total, remainingPages: keepIndices.length };
  } else if (tool.slug === 'extract-pdf-pages' || tool.slug === 'extract-pages') {
    const src = await PDFDocument.load(await inputFiles[0].arrayBuffer());
    const total = src.getPageCount();
    let selected = parsePageRanges(String(options.ranges || '1'), total);
    if (options.preserveDocumentOrder) {
      selected = Array.from(new Set(selected)).sort((a, b) => a - b);
    }
    if (options.separateFiles && selected.length > 1) {
      const entries: Record<string, Uint8Array> = {};
      for (const p of selected) {
        const part = await PDFDocument.create();
        const [cp] = await part.copyPages(src, [p - 1]);
        part.addPage(cp);
        entries[`page_${String(p).padStart(3, '0')}.pdf`] = await part.save({ useObjectStreams: true });
      }
      outputBytes = zipSync(entries);
      outputFilename = 'extracted_pages.zip';
      outputMime = 'application/zip';
    } else {
      const outDoc = await PDFDocument.create();
      const copied = await outDoc.copyPages(
        src,
        selected.map((p) => p - 1)
      );
      copied.forEach((p) => outDoc.addPage(p));
      outputBytes = await outDoc.save({ useObjectStreams: true });
      outputFilename = 'extracted.pdf';
    }
    resultMeta = { localBrowserMode: true, extractedPages: selected };
  } else if (tool.slug === 'organize-pdf') {
    const src = await PDFDocument.load(await inputFiles[0].arrayBuffer());
    const plan = Array.isArray(options.pagePlan)
      ? (options.pagePlan as Array<{ sourcePage: number; rotation: number }>)
      : [];
    const indices = plan.map((s) => s.sourcePage - 1);
    const outDoc = await PDFDocument.create();
    const copied = await outDoc.copyPages(src, indices.length ? indices : src.getPageIndices());
    copied.forEach((page, idx) => {
      const rot = Number(plan[idx]?.rotation ?? 0) % 360;
      if (rot !== 0) {
        const prev = page.getRotation().angle;
        page.setRotation(degrees((prev + rot) % 360));
      }
      outDoc.addPage(page);
    });
    outputBytes = await outDoc.save({ useObjectStreams: true });
    outputFilename = 'organized.pdf';
    resultMeta = { localBrowserMode: true, finalPages: outDoc.getPageCount() };
  } else if (tool.slug === 'rotate-pdf') {
    const doc = await PDFDocument.load(await inputFiles[0].arrayBuffer());
    const angle = Number(options.angle ?? 90);
    const applyAll = String(options.applyTo ?? 'all') === 'all';
    const selectedSet = new Set(applyAll ? [] : parsePageRanges(String(options.ranges ?? '1'), doc.getPageCount()));
    doc.getPages().forEach((page, i) => {
      if (applyAll || selectedSet.has(i + 1)) {
        const cur = page.getRotation().angle;
        page.setRotation(degrees((cur + angle) % 360));
      }
    });
    outputBytes = await doc.save({ useObjectStreams: true });
    outputFilename = 'rotated.pdf';
    resultMeta = { localBrowserMode: true, angleRotated: angle };
  } else if (tool.slug === 'crop-pdf') {
    const doc = await PDFDocument.load(await inputFiles[0].arrayBuffer());
    const applyAll = String(options.applyTo ?? 'all') === 'all';
    const selectedSet = new Set(applyAll ? [] : parsePageRanges(String(options.ranges ?? '1'), doc.getPageCount()));
    const lPct = Math.min(0.45, Math.max(0, Number(options.leftPct ?? 0.05)));
    const tPct = Math.min(0.45, Math.max(0, Number(options.topPct ?? 0.05)));
    const rPct = Math.min(0.45, Math.max(0, Number(options.rightPct ?? 0.05)));
    const bPct = Math.min(0.45, Math.max(0, Number(options.bottomPct ?? 0.05)));
    doc.getPages().forEach((page, i) => {
      if (!applyAll && !selectedSet.has(i + 1)) return;
      const mb = page.getMediaBox();
      const nx = mb.x + mb.width * lPct;
      const ny = mb.y + mb.height * bPct;
      const nw = Math.max(40, mb.width * (1 - lPct - rPct));
      const nh = Math.max(40, mb.height * (1 - tPct - bPct));
      page.setCropBox(nx, ny, nw, nh);
      page.setMediaBox(nx, ny, nw, nh);
    });
    outputBytes = await doc.save({ useObjectStreams: true });
    outputFilename = 'cropped.pdf';
  } else if (tool.slug === 'add-page-numbers') {
    const doc = await PDFDocument.load(await inputFiles[0].arrayBuffer());
    const fontName = String(options.font ?? 'Helvetica');
    const font = await doc.embedFont(
      fontName === 'Times-Roman'
        ? StandardFonts.TimesRoman
        : fontName === 'Courier'
        ? StandardFonts.Courier
        : StandardFonts.Helvetica
    );
    const fontSize = Number(options.fontSize ?? 10);
    const startNumber = Number(options.startNumber ?? 1);
    const marginPt = Number(options.marginPt ?? 24);
    const skipFirst = Boolean(options.skipFirstPage ?? false);
    const position = String(options.position ?? 'bottom-center');
    const format = String(options.format ?? 'page_n_of_total');
    const pages = doc.getPages();
    const total = pages.length;

    pages.forEach((page, idx) => {
      if (skipFirst && idx === 0) return;
      const num = startNumber + idx;
      const label =
        format === 'number_only'
          ? `${num}`
          : format === 'page_n'
          ? `Page ${num}`
          : format === 'n_of_total'
          ? `${num} / ${total + startNumber - 1}`
          : `Page ${num} of ${total + startNumber - 1}`;
      const { width, height } = page.getSize();
      const textWidth = font.widthOfTextAtSize(label, fontSize);
      const y = position.startsWith('top-') ? height - marginPt : marginPt;
      const x = position.endsWith('-left')
        ? marginPt
        : position.endsWith('-right')
        ? width - marginPt - textWidth
        : (width - textWidth) / 2;
      page.drawText(label, { x, y, size: fontSize, font, color: rgb(0.15, 0.2, 0.3) });
    });
    outputBytes = await doc.save({ useObjectStreams: true });
    outputFilename = 'numbered.pdf';
  } else if (tool.slug === 'add-watermark') {
    const doc = await PDFDocument.load(await inputFiles[0].arrayBuffer());
    const font = await doc.embedFont(StandardFonts.HelveticaBold);
    const text = String(options.text ?? 'CONFIDENTIAL');
    const fontSize = Number(options.fontSize ?? 40);
    const opacity = Math.min(1, Math.max(0.05, Number(options.opacity ?? 0.25)));
    const rotationDeg = Number(options.rotation ?? 45);
    const [r, g, b] = hexToRgbValues(String(options.colorHex ?? '#1D4ED8'));
    const pages = doc.getPages();
    const targetSet = options.ranges
      ? new Set(parsePageRanges(String(options.ranges), pages.length))
      : new Set(pages.map((_, idx) => idx + 1));

    pages.forEach((page, idx) => {
      if (!targetSet.has(idx + 1)) return;
      const { width, height } = page.getSize();
      const tw = font.widthOfTextAtSize(text, fontSize);
      page.drawText(text, {
        x: Math.max(24, (width - tw) / 2),
        y: height / 2,
        size: fontSize,
        font,
        color: rgb(r, g, b),
        opacity,
        rotate: degrees(rotationDeg),
      });
    });
    outputBytes = await doc.save({ useObjectStreams: true });
    outputFilename = 'watermarked.pdf';
  } else if (tool.slug === 'edit-pdf') {
    const doc = await PDFDocument.load(await inputFiles[0].arrayBuffer());
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const elements = Array.isArray(options.elements) ? (options.elements as InteractiveOverlayElement[]) : [];
    const pages = doc.getPages();
    for (const el of elements) {
      const page = pages[(el.page || 1) - 1];
      if (!page) continue;
      const { width, height } = page.getSize();
      const [r, g, b] = hexToRgbValues(el.colorHex ?? '#1D4ED8');
      const opacity = el.opacity ?? 1;
      const x = el.xPct * width;
      const topY = height - el.yPct * height;
      const boxW = (el.wPct ?? 0.2) * width;
      const boxH = (el.hPct ?? 0.06) * height;
      if (el.type === 'text' || el.type === 'stamp') {
        page.drawText(el.text || 'Note', { x, y: Math.max(12, topY - 14), size: el.fontSize ?? 14, font, color: rgb(r, g, b), opacity });
      } else if (el.type === 'highlight') {
        page.drawRectangle({ x, y: topY - boxH, width: boxW, height: boxH, color: rgb(0.99, 0.88, 0.28), opacity: 0.35 });
      } else if (el.type === 'rect') {
        page.drawRectangle({ x, y: topY - boxH, width: boxW, height: boxH, borderColor: rgb(r, g, b), borderWidth: 1.5, opacity });
      } else if (el.type === 'circle') {
        page.drawEllipse({ x: x + boxW / 2, y: topY - boxH / 2, xScale: boxW / 2, yScale: boxH / 2, borderColor: rgb(r, g, b), borderWidth: 1.5, opacity });
      } else if (el.type === 'line') {
        page.drawLine({ start: { x, y: topY }, end: { x: x + boxW, y: topY - boxH }, thickness: 1.8, color: rgb(r, g, b), opacity });
      } else if (el.type === 'draw' && Array.isArray(el.points) && el.points.length > 1) {
        for (let k = 1; k < el.points.length; k++) {
          page.drawLine({
            start: { x: el.points[k - 1].xPct * width, y: height - el.points[k - 1].yPct * height },
            end: { x: el.points[k].xPct * width, y: height - el.points[k].yPct * height },
            thickness: 1.8,
            color: rgb(r, g, b),
            opacity,
          });
        }
      }
    }
    outputBytes = await doc.save({ useObjectStreams: true });
    outputFilename = 'edited.pdf';
  } else if (tool.slug === 'jpg-to-pdf' || tool.slug === 'png-to-pdf') {
    const outDoc = await PDFDocument.create();
    const pageSizePref = String(options.pageSize ?? 'A4');
    const orientationPref = String(options.orientation ?? 'auto');
    const margin = Number(options.marginPt ?? 18);

    for (const imgFile of inputFiles) {
      const prepared = await toJpegOrPngForPdfLib(imgFile);
      const embedded =
        prepared.kind === 'png' ? await outDoc.embedPng(prepared.bytes) : await outDoc.embedJpg(prepared.bytes);
      const iw = embedded.width;
      const ih = embedded.height;

      let pw = 595.28;
      let ph = 841.89;
      if (pageSizePref === 'Letter') {
        pw = 612;
        ph = 792;
      } else if (pageSizePref === 'Fit') {
        pw = iw + margin * 2;
        ph = ih + margin * 2;
      }
      if (pageSizePref !== 'Fit') {
        const wantLandscape = orientationPref === 'landscape' || (orientationPref === 'auto' && iw > ih);
        if (wantLandscape && pw < ph) [pw, ph] = [ph, pw];
        if (!wantLandscape && pw > ph) [pw, ph] = [ph, pw];
      }

      const page = outDoc.addPage([pw, ph]);
      const availW = Math.max(20, pw - margin * 2);
      const availH = Math.max(20, ph - margin * 2);
      const scale = Math.min(availW / iw, availH / ih);
      const drawW = iw * scale;
      const drawH = ih * scale;
      page.drawImage(embedded, {
        x: (pw - drawW) / 2,
        y: (ph - drawH) / 2,
        width: drawW,
        height: drawH,
      });
    }
    outputBytes = await outDoc.save({ useObjectStreams: true });
    outputFilename = tool.slug === 'png-to-pdf' ? 'png_converted.pdf' : 'images_converted.pdf';
    resultMeta = { localBrowserMode: true, pagesCreated: outDoc.getPageCount() };
  } else if (tool.slug === 'pdf-to-jpg') {
    const pdfjs = await import('pdfjs-dist');
    pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
    const doc = await pdfjs.getDocument({ data: new Uint8Array(await inputFiles[0].arrayBuffer()) }).promise;
    const dpi = Number(options.dpi ?? 150);
    const quality = Number(options.quality ?? 85) / 100;
    const scale = dpi / 72;
    const total = doc.numPages;
    const selected =
      options.mode === 'selected_pages' && options.ranges ? parsePageRanges(String(options.ranges), total) : Array.from({ length: total }, (_, i) => i + 1);

    const rendered: Array<{ name: string; bytes: Uint8Array }> = [];
    for (const p of selected) {
      const page = await doc.getPage(p);
      const vp = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(64, Math.floor(vp.width));
      canvas.height = Math.max(64, Math.floor(vp.height));
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D unavailable');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport: vp }).promise;
      const blob = await new Promise<Blob>((res, rej) =>
        canvas.toBlob((b) => (b ? res(b) : rej(new Error('JPEG render failed'))), 'image/jpeg', quality)
      );
      rendered.push({ name: `page_${String(p).padStart(3, '0')}.jpg`, bytes: new Uint8Array(await blob.arrayBuffer()) });
    }
    if (rendered.length === 1) {
      outputBytes = rendered[0].bytes;
      outputFilename = rendered[0].name;
      outputMime = 'image/jpeg';
    } else {
      const map: Record<string, Uint8Array> = {};
      for (const r of rendered) map[r.name] = r.bytes;
      outputBytes = zipSync(map);
      outputFilename = 'pdf_pages_jpg.zip';
      outputMime = 'application/zip';
    }
    resultMeta = { localBrowserMode: true, imagesExported: rendered.length, dpi };
  } else if (tool.slug === 'compress-pdf') {
    const raw = new Uint8Array(await inputFiles[0].arrayBuffer());
    const origBytes = raw.byteLength;
    const level = String(options.level ?? 'medium');
    const targetKb = options.targetSizeKb ? Number(options.targetSizeKb) : null;

    const loaded = await PDFDocument.load(raw);
    let bestBytes = await loaded.save({ useObjectStreams: true, addDefaultPage: false });

    const steps: Array<[number, number]> =
      targetKb !== null
        ? [
            [1200, 0.72],
            [950, 0.55],
            [720, 0.38],
            [560, 0.25],
          ]
        : level === 'high'
        ? [[820, 0.45]]
        : level === 'medium'
        ? [[1150, 0.68]]
        : [];

    for (const [maxDim, q] of steps) {
      if (targetKb !== null && bestBytes.byteLength <= targetKb * 1024) break;
      const cand = await renderPdfRasterCompressionBrowser(inputFiles[0], maxDim, q);
      if (cand.byteLength < bestBytes.byteLength) {
        bestBytes = cand;
      }
    }

    if (bestBytes.byteLength > origBytes) {
      bestBytes = raw;
    }

    const finalBytes = bestBytes.byteLength;
    const reductionPct = Number(Math.max(0, ((origBytes - finalBytes) / Math.max(1, origBytes)) * 100).toFixed(2));
    outputBytes = bestBytes;
    outputFilename = 'compressed.pdf';
    resultMeta = {
      localBrowserMode: true,
      originalSizeBytes: origBytes,
      compressedSizeBytes: finalBytes,
      compressionPercent: reductionPct,
      targetSizeKb: targetKb,
      targetAchieved: targetKb === null ? true : finalBytes <= targetKb * 1024,
    };
  } else if (tool.slug === 'pdf-to-markdown') {
    const pages = await extractPdfTextPagesBrowser(inputFiles[0]);
    const md = pages
      .map((p) => `## Page ${p.page}\n\n${p.text || '_[No extractable vector text on this page — use OCR PDF for scanned pages]_'}`)
      .join('\n\n---\n\n');
    outputBytes = new TextEncoder().encode(md + '\n');
    outputFilename = 'document.md';
    outputMime = 'text/markdown';
    resultMeta = { localBrowserMode: true, pagesExtracted: pages.length, markdownPreview: md.slice(0, 1500) };
  } else if (tool.slug === 'ai-pdf-summarizer' || tool.slug === 'ai-summarizer') {
    const pages = await extractPdfTextPagesBrowser(inputFiles[0]);
    const sentences: Array<{ page: number; text: string; score: number }> = [];
    const wordFreq = new Map<string, number>();
    for (const p of pages) {
      const words = p.text.toLowerCase().match(/[a-z0-9]{4,}/g) ?? [];
      for (const w of words) wordFreq.set(w, (wordFreq.get(w) ?? 0) + 1);
    }
    for (const p of pages) {
      for (const s of p.text.split(/(?<=[.!?])\s+/)) {
        const clean = s.trim();
        if (clean.length < 25) continue;
        const tokens = clean.toLowerCase().match(/[a-z0-9]{4,}/g) ?? [];
        const score = tokens.reduce((acc, w) => acc + (wordFreq.get(w) ?? 0), 0) / Math.max(1, Math.sqrt(tokens.length));
        sentences.push({ page: p.page, text: clean, score });
      }
    }
    const topN = options.length === 'short' ? 3 : options.length === 'detailed' ? 10 : 6;
    const ranked = [...sentences].sort((a, b) => b.score - a.score).slice(0, topN);
    const summaryText = ranked.length
      ? ranked.map((s) => s.text).join(' ')
      : 'No selectable text detected in this PDF. Run Server OCR PDF for scanned documents.';
    const facts = ranked.map((s) => ({ page: s.page, verbatimExcerpt: s.text }));
    const mdReport = `# PDF Summary Report (Local Browser Extractive)\n\n## Generated Key Points\n\n${summaryText}\n\n## Verbatim Extracted Excerpts\n\n${facts
      .map((f) => `- **[Page ${f.page}]** "${f.verbatimExcerpt}"`)
      .join('\n')}\n`;
    outputBytes = new TextEncoder().encode(mdReport);
    outputFilename = 'summary.md';
    outputMime = 'text/markdown';
    resultMeta = {
      localBrowserMode: true,
      generatedSummary: summaryText,
      extractedFactsVerbatim: facts,
    };
  } else {
    throw new Error(`${tool.name} requires a connected KING PDF Server Backend (Cloud Run / Docker API) to execute isolated Python/Chromium processing.`);
  }

  const blob = new Blob([new Uint8Array(outputBytes).buffer], { type: outputMime });
  const blobUrl = URL.createObjectURL(blob);
  const sha256 = await computeSha256Hex(outputBytes);

  return {
    jobId,
    toolSlug: tool.slug,
    status: 'completed',
    progressPercent: 100,
    resultMeta,
    outputs: [
      {
        fileId: `out-${crypto.randomUUID()}`,
        filename: outputFilename,
        mimeType: outputMime,
        sizeBytes: outputBytes.byteLength,
        sha256Digest: sha256,
        downloadUrl: blobUrl,
        validationPassed: true,
        expiresAt: new Date(Date.now() + 7200_000).toISOString(),
      },
    ],
    queuedAt: nowIso,
    completedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 7200_000).toISOString(),
  };
}
