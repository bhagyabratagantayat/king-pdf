export interface MagicCheckResult {
  valid: boolean;
  detectedMime: string;
  detectedExt: string;
  reason?: string;
}

const OOXML_MARKERS: Record<string, { mime: string; entryHint: string }> = {
  '.docx': {
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    entryHint: 'word/',
  },
  '.pptx': {
    mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    entryHint: 'ppt/',
  },
  '.xlsx': {
    mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    entryHint: 'xl/',
  },
};

function hasZipBombsOrInvalidContainer(buffer: Buffer, requiredHint: string): { ok: boolean; reason?: string } {
  // Parse ZIP End of Central Directory / Central Directory headers purely in JS
  // to bound uncompressed entry sums and compression ratios without inflating untrusted streams.
  if (buffer.length < 22 || buffer[0] !== 0x50 || buffer[1] !== 0x4b) {
    return { ok: false, reason: 'Invalid ZIP/OOXML magic header' };
  }

  let eocdOffset = -1;
  const searchStart = Math.max(0, buffer.length - 65557);
  for (let i = buffer.length - 22; i >= searchStart; i--) {
    if (buffer[i] === 0x50 && buffer[i + 1] === 0x4b && buffer[i + 2] === 0x05 && buffer[i + 3] === 0x06) {
      eocdOffset = i;
      break;
    }
  }

  // Scan Local File Headers as a fast structural guard too
  let foundContentTypes = false;
  let foundHint = false;
  let totalUncompressed = 0;
  let totalCompressed = 0;
  let entryCount = 0;

  if (eocdOffset !== -1) {
    const cdSize = buffer.readUInt32LE(eocdOffset + 12);
    const cdOffset = buffer.readUInt32LE(eocdOffset + 16);
    const maxEntries = buffer.readUInt16LE(eocdOffset + 10);
    if (maxEntries > 5000) {
      return { ok: false, reason: 'Archive entry limit exceeded (potential zip bomb)' };
    }
    let pos = cdOffset;
    const cdEnd = Math.min(buffer.length, cdOffset + cdSize);
    while (pos + 46 <= cdEnd) {
      if (buffer.readUInt32LE(pos) !== 0x02014b50) break;
      const compSize = buffer.readUInt32LE(pos + 20);
      const uncompSize = buffer.readUInt32LE(pos + 24);
      const nameLen = buffer.readUInt16LE(pos + 28);
      const extraLen = buffer.readUInt16LE(pos + 30);
      const commentLen = buffer.readUInt16LE(pos + 32);
      if (pos + 46 + nameLen > buffer.length) break;
      const entryName = buffer.toString('utf8', pos + 46, pos + 46 + nameLen);
      if (entryName.includes('..') || entryName.startsWith('/') || entryName.startsWith('\\')) {
        return { ok: false, reason: 'Archive contains unsafe ZipSlip path entry' };
      }
      if (entryName === '[Content_Types].xml') foundContentTypes = true;
      if (entryName.startsWith(requiredHint)) foundHint = true;
      totalCompressed += compSize;
      totalUncompressed += uncompSize;
      entryCount += 1;
      if (totalUncompressed > 512 * 1024 * 1024) {
        return { ok: false, reason: 'Uncompressed archive payload exceeds 512 MB safety ceiling' };
      }
      pos += 46 + nameLen + extraLen + commentLen;
    }
    if (totalCompressed > 0 && totalUncompressed / Math.max(1, totalCompressed) > 150 && totalUncompressed > 20 * 1024 * 1024) {
      return { ok: false, reason: 'Suspicious compression ratio detected (potential zip bomb)' };
    }
    if (entryCount === 0 || !foundContentTypes || !foundHint) {
      return { ok: false, reason: `ZIP container does not match expected OOXML structure (${requiredHint})` };
    }
    return { ok: true };
  }

  return { ok: false, reason: 'Malformed ZIP directory structure' };
}

export function verifyFileMagicSignature(
  buffer: Buffer,
  expectedExtension: string,
  options?: { allowMalformedPdf?: boolean }
): MagicCheckResult {
  const ext = expectedExtension.toLowerCase();
  if (buffer.length === 0) {
    return { valid: false, detectedMime: 'application/octet-stream', detectedExt: ext, reason: 'File is empty (0 bytes)' };
  }

  // Explicit reject common executable signatures
  if (buffer.length >= 2 && buffer[0] === 0x4d && buffer[1] === 0x5a) {
    return { valid: false, detectedMime: 'application/x-msdownload', detectedExt: '.exe', reason: 'Executable PE/MZ binaries are strictly forbidden' };
  }
  if (buffer.length >= 4 && buffer[0] === 0x7f && buffer[1] === 0x45 && buffer[2] === 0x4c && buffer[3] === 0x46) {
    return { valid: false, detectedMime: 'application/x-elf', detectedExt: '.elf', reason: 'ELF executables are strictly forbidden' };
  }

  if (ext === '.pdf') {
    const headStr = buffer.subarray(0, Math.min(1024, buffer.length)).toString('latin1');
    if (headStr.includes('%PDF-')) {
      return { valid: true, detectedMime: 'application/pdf', detectedExt: '.pdf' };
    }
    if (options?.allowMalformedPdf && buffer.subarray(0, Math.min(4096, buffer.length)).toString('latin1').includes('%PDF')) {
      return { valid: true, detectedMime: 'application/pdf', detectedExt: '.pdf' };
    }
    return {
      valid: false,
      detectedMime: 'application/octet-stream',
      detectedExt: ext,
      reason: 'Missing %PDF- header signature; uploaded file is not a valid PDF',
    };
  }

  if (ext === '.jpg' || ext === '.jpeg') {
    if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
      return { valid: true, detectedMime: 'image/jpeg', detectedExt: ext };
    }
    return { valid: false, detectedMime: 'application/octet-stream', detectedExt: ext, reason: 'Invalid JPEG signature' };
  }

  if (ext === '.png') {
    const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    if (buffer.length >= 8 && buffer.subarray(0, 8).equals(sig)) {
      return { valid: true, detectedMime: 'image/png', detectedExt: '.png' };
    }
    return { valid: false, detectedMime: 'application/octet-stream', detectedExt: ext, reason: 'Invalid PNG signature' };
  }

  if (ext === '.webp') {
    if (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    ) {
      return { valid: true, detectedMime: 'image/webp', detectedExt: '.webp' };
    }
    return { valid: false, detectedMime: 'application/octet-stream', detectedExt: ext, reason: 'Invalid WebP signature' };
  }

  if (ext in OOXML_MARKERS) {
    const spec = OOXML_MARKERS[ext];
    const check = hasZipBombsOrInvalidContainer(buffer, spec.entryHint);
    if (!check.ok) {
      return { valid: false, detectedMime: 'application/zip', detectedExt: ext, reason: check.reason };
    }
    return { valid: true, detectedMime: spec.mime, detectedExt: ext };
  }

  if (ext === '.doc' || ext === '.ppt' || ext === '.xls') {
    const ole = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
    if (buffer.length >= 8 && buffer.subarray(0, 8).equals(ole)) {
      const mimeMap: Record<string, string> = {
        '.doc': 'application/msword',
        '.ppt': 'application/vnd.ms-powerpoint',
        '.xls': 'application/vnd.ms-excel',
      };
      return { valid: true, detectedMime: mimeMap[ext], detectedExt: ext };
    }
    return { valid: false, detectedMime: 'application/octet-stream', detectedExt: ext, reason: 'Invalid legacy Office OLE2 header' };
  }

  if (ext === '.html' || ext === '.htm') {
    if (buffer.includes(0x00)) {
      return { valid: false, detectedMime: 'application/octet-stream', detectedExt: ext, reason: 'Binary NUL bytes rejected in HTML file' };
    }
    const sample = buffer.subarray(0, Math.min(4096, buffer.length)).toString('utf8').toLowerCase();
    if (sample.includes('<html') || sample.includes('<!doctype') || sample.includes('<body') || sample.includes('<div') || sample.includes('<p')) {
      return { valid: true, detectedMime: 'text/html', detectedExt: ext };
    }
    return { valid: false, detectedMime: 'text/plain', detectedExt: ext, reason: 'File does not contain valid HTML markup tags' };
  }

  if (ext === '.p12' || ext === '.pfx') {
    if (buffer.length >= 4 && buffer[0] === 0x30) {
      return { valid: true, detectedMime: 'application/x-pkcs12', detectedExt: ext };
    }
    return { valid: false, detectedMime: 'application/octet-stream', detectedExt: ext, reason: 'Invalid ASN.1 PKCS#12 certificate header' };
  }

  return {
    valid: false,
    detectedMime: 'application/octet-stream',
    detectedExt: ext,
    reason: `Unsupported file extension ${ext}`,
  };
}
