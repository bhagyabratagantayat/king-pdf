/**
 * Parses 1-based page range strings like "1, 3-5, 2" into ordered 1-based page numbers
 * validated against totalPages.
 */
export function parsePageRanges(spec: string, totalPages: number): number[] {
  const trimmed = spec.trim();
  if (!trimmed) {
    throw new Error('Page range specification cannot be empty');
  }
  const pages: number[] = [];
  const tokens = trimmed.split(',').map((t) => t.trim()).filter(Boolean);
  if (tokens.length === 0) {
    throw new Error('No page numbers found in range specification');
  }
  for (const token of tokens) {
    if (/^\d+$/.test(token)) {
      const p = Number(token);
      if (p < 1 || p > totalPages) {
        throw new Error(`Page ${p} is out of bounds (document has ${totalPages} pages)`);
      }
      pages.push(p);
    } else if (/^(\d+)\s*-\s*(\d+)$/.test(token)) {
      const [, startStr, endStr] = token.match(/^(\d+)\s*-\s*(\d+)$/)!;
      const start = Number(startStr);
      const end = Number(endStr);
      if (start < 1 || end < 1 || start > totalPages || end > totalPages) {
        throw new Error(`Page range ${start}-${end} exceeds bounds (1..${totalPages})`);
      }
      if (start <= end) {
        for (let p = start; p <= end; p++) pages.push(p);
      } else {
        for (let p = start; p >= end; p--) pages.push(p);
      }
    } else {
      throw new Error(`Invalid page range token: "${token}"`);
    }
  }
  return pages;
}

/**
 * Parses split range groups like "1-3, 4-5, 6" into separate arrays of 1-based pages.
 */
export function parseSplitGroups(spec: string, totalPages: number): number[][] {
  const parts = spec.split(',').map((s) => s.trim()).filter(Boolean);
  if (parts.length === 0) {
    throw new Error('Split range expression cannot be empty');
  }
  return parts.map((group) => parsePageRanges(group, totalPages));
}
