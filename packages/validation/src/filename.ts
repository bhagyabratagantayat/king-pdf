import path from 'node:path';

/**
 * Strips path segments, control characters, quotes, and hazardous shells chars
 * from untrusted client filenames for safe UI display and Content-Disposition.
 */
export function sanitizeFilename(rawName: string, fallback = 'document.pdf'): string {
  const base = path.posix.basename(rawName.replace(/\\/g, '/'));
  const cleaned = base
    .replace(/[\x00-\x1f\x7f<>:"/\\|?*]/g, '_')
    .replace(/\.{2,}/g, '.')
    .replace(/^\.+/, '')
    .trim();
  if (!cleaned || cleaned === '.' || cleaned === '..') {
    return fallback;
  }
  return cleaned.slice(0, 180);
}

/**
 * Ensures resolved canonical target path stays strictly inside baseDir.
 */
export function assertInsideDirectory(baseDir: string, targetPath: string): string {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(baseDir, targetPath);
  const baseWithSep = resolvedBase.endsWith(path.sep) ? resolvedBase : resolvedBase + path.sep;
  if (resolvedTarget !== resolvedBase && !resolvedTarget.startsWith(baseWithSep)) {
    throw new Error('SECURITY_PATH_TRAVERSAL_BLOCKED');
  }
  return resolvedTarget;
}

export function buildContentDisposition(filename: string): string {
  const safe = sanitizeFilename(filename);
  const asciiFallback = safe.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
  const encoded = encodeURIComponent(safe);
  return `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encoded}`;
}
