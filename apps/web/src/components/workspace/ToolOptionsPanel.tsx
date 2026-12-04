'use client';

import React, { useRef } from 'react';
import { Undo2, Redo2, Search, Eraser, ShieldAlert, AlertCircle } from 'lucide-react';
import type { ToolDefinition } from '@pdf-platform/shared';
import type { InteractiveOverlayElement } from '../PdfCanvasPreview';

export interface InspectedFormField {
  name: string;
  type: 'text' | 'checkbox' | 'radio' | 'dropdown' | 'date' | 'signature';
  value: string;
  options: string[];
}

interface ToolOptionsPanelProps {
  tool: ToolDefinition;
  options: Record<string, unknown>;
  setOptions: React.Dispatch<React.SetStateAction<Record<string, unknown>>>;
  totalPages: number;
  selectedPages: number[];
  onSelectAllPages: () => void;
  onDeselectAllPages: () => void;
  // Edit PDF Undo/Redo
  activeDrawTool: 'text' | 'highlight' | 'rect' | 'circle' | 'line' | 'draw' | 'stamp';
  setActiveDrawTool: (t: 'text' | 'highlight' | 'rect' | 'circle' | 'line' | 'draw' | 'stamp') => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  // Redact search
  onSearchRedactTerms: (terms: string[]) => void;
  redactOverlays: InteractiveOverlayElement[];
  // Forms
  formFields: InspectedFormField[];
  formsLoading: boolean;
  onUrlPrecheck?: (url: string) => void;
  urlCheckStatus?: { ok: boolean; reason?: string } | null;
}

export function ToolOptionsPanel({
  tool,
  options,
  setOptions,
  totalPages,
  selectedPages,
  onSelectAllPages,
  onDeselectAllPages,
  activeDrawTool,
  setActiveDrawTool,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onSearchRedactTerms,
  redactOverlays,
  formFields,
  formsLoading,
  onUrlPrecheck,
  urlCheckStatus,
}: ToolOptionsPanelProps) {
  const sigCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingSigRef = useRef(false);

  const patch = (key: string, value: unknown) => setOptions((prev) => ({ ...prev, [key]: value }));

  const handleSigPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const cvs = sigCanvasRef.current;
    if (!cvs) return;
    drawingSigRef.current = true;
    const rect = cvs.getBoundingClientRect();
    const ctx = cvs.getContext('2d');
    if (ctx) {
      ctx.strokeStyle = '#1e3a8a';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
    }
  };

  const handleSigPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingSigRef.current || !sigCanvasRef.current) return;
    const rect = sigCanvasRef.current.getBoundingClientRect();
    const ctx = sigCanvasRef.current.getContext('2d');
    if (ctx) {
      ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
      ctx.stroke();
    }
  };

  const handleSigPointerUp = () => {
    drawingSigRef.current = false;
    if (sigCanvasRef.current) {
      patch('signatureDataUrl', sigCanvasRef.current.toDataURL('image/png'));
    }
  };

  const handleImageRead = (file: File | undefined, optionKey: string) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => patch(optionKey, String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  switch (tool.slug) {
    case 'merge-pdf':
      return (
        <label className="flex items-center gap-2.5 text-sm text-slate-800">
          <input
            type="checkbox"
            checked={Boolean(options.preserveBookmarks ?? true)}
            onChange={(e) => patch('preserveBookmarks', e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-blue-700"
          />
          <span>Preserve source PDF outline bookmarks</span>
        </label>
      );

    case 'split-pdf':
      return (
        <div className="space-y-3 text-sm">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Split Mode</label>
            <select
              value={String(options.mode ?? 'every_page')}
              onChange={(e) => patch('mode', e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="every_page">Split every page into individual PDFs (ZIP)</option>
              <option value="ranges">Custom page ranges (comma-separated, e.g., 1-2, 3-4)</option>
              <option value="interval">Split by fixed page interval</option>
            </select>
          </div>
          {options.mode === 'ranges' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700">Page Ranges</label>
              <input
                type="text"
                placeholder="e.g., 1-2, 3"
                value={String(options.ranges ?? '')}
                onChange={(e) => patch('ranges', e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          )}
          {options.mode === 'interval' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700">Pages Per Split File</label>
              <input
                type="number"
                min={1}
                max={Math.max(1, totalPages)}
                value={Number(options.interval ?? 1)}
                onChange={(e) => patch('interval', Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          )}
        </div>
      );

    case 'remove-pdf-pages':
    case 'remove-pages':
      return (
        <div className="space-y-3 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-700">
              Selected to remove: {selectedPages.length} of {totalPages} page(s)
            </span>
            <div className="flex gap-2">
              <button type="button" onClick={onSelectAllPages} className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold hover:bg-slate-100">
                Select All
              </button>
              <button type="button" onClick={onDeselectAllPages} className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold hover:bg-slate-100">
                Deselect All
              </button>
            </div>
          </div>
          {selectedPages.length >= totalPages && totalPages > 0 && (
            <p className="text-xs font-semibold text-red-600">At least 1 page must remain in the document.</p>
          )}
        </div>
      );

    case 'extract-pdf-pages':
    case 'extract-pages':
      return (
        <div className="space-y-3 text-sm">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Pages or Custom Ranges</label>
            <input
              type="text"
              placeholder="e.g., 1, 3-5"
              value={String(options.ranges ?? selectedPages.join(', '))}
              onChange={(e) => patch('ranges', e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={Boolean(options.separateFiles ?? false)}
              onChange={(e) => patch('separateFiles', e.target.checked)}
            />
            <span>Export each extracted page as a separate PDF (ZIP)</span>
          </label>
          <label className="flex items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={Boolean(options.preserveDocumentOrder ?? false)}
              onChange={(e) => patch('preserveDocumentOrder', e.target.checked)}
            />
            <span>Sort extracted pages strictly in original document order</span>
          </label>
        </div>
      );

    case 'organize-pdf':
      return (
        <p className="text-xs leading-relaxed text-slate-600">
          Use the visual storyboard above to drag or nudge pages left/right, rotate clockwise, duplicate key sheets, or delete pages before saving.
        </p>
      );

    case 'compress-pdf':
      return (
        <div className="space-y-3 text-sm">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Compression Level</label>
            <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
              {[
                { id: 'low', label: 'Low', hint: 'Lossless streams & light' },
                { id: 'medium', label: 'Medium', hint: '150 DPI balanced quality' },
                { id: 'high', label: 'High', hint: 'Aggressive image shrink' },
              ].map((lvl) => (
                <button
                  key={lvl.id}
                  type="button"
                  onClick={() => patch('level', lvl.id)}
                  className={`rounded-xl border p-3 text-left transition ${
                    (options.level ?? 'medium') === lvl.id ? 'border-blue-600 bg-blue-50' : 'border-slate-200 bg-white hover:border-blue-300'
                  }`}
                >
                  <p className="text-sm font-bold text-slate-900">{lvl.label}</p>
                  <p className="text-xs text-slate-600">{lvl.hint}</p>
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Optional Target File Size Cap (Portal Uploads)</label>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {[
                { val: undefined, label: 'Auto Quality' },
                { val: 100, label: 'Aim <= 100 KB' },
                { val: 200, label: 'Aim <= 200 KB' },
                { val: 500, label: 'Aim <= 500 KB' },
                { val: 1024, label: 'Aim <= 1 MB' },
              ].map((preset) => {
                const active = (options.targetSizeKb ?? undefined) === preset.val;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => patch('targetSizeKb', preset.val)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                      active ? 'border-blue-600 bg-blue-50 text-blue-800' : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      );

    case 'repair-pdf':
      return (
        <label className="flex items-center gap-2.5 text-sm text-slate-800">
          <input
            type="checkbox"
            checked={Boolean(options.aggressiveSalvage ?? true)}
            onChange={(e) => patch('aggressiveSalvage', e.target.checked)}
            className="h-4 w-4"
          />
          <span>Attempt page-by-page structural salvage if xref tables are severely damaged</span>
        </label>
      );

    case 'ocr-pdf': {
      const langs = (options.languages as string[]) ?? ['en'];
      const toggleLang = (code: string) => {
        const next = langs.includes(code) ? langs.filter((c) => c !== code) : [...langs, code];
        patch('languages', next.length ? next : ['en']);
      };
      return (
        <div className="space-y-3 text-sm">
          <div>
            <p className="text-xs font-semibold text-slate-700">OCR Languages (English &amp; Indian Script Options)</p>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {[
                { code: 'en', label: 'English (en)' },
                { code: 'hi', label: 'Hindi (hi)' },
                { code: 'mr', label: 'Marathi (mr)' },
                { code: 'ta', label: 'Tamil (ta)' },
                { code: 'te', label: 'Telugu (te)' },
                { code: 'bn', label: 'Bengali (bn)' },
              ].map((l) => (
                <button
                  key={l.code}
                  type="button"
                  onClick={() => toggleLang(l.code)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                    langs.includes(l.code) ? 'border-blue-600 bg-blue-50 text-blue-800' : 'border-slate-200 bg-white text-slate-700'
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Detection Mode</label>
              <select
                value={String(options.mode ?? 'auto_scanned_only')}
                onChange={(e) => patch('mode', e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="auto_scanned_only">Auto-detect image-only pages</option>
                <option value="all_pages">Run OCR across all pages</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Render DPI</label>
              <select
                value={Number(options.dpi ?? 180)}
                onChange={(e) => patch('dpi', Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value={150}>150 DPI (Fast)</option>
                <option value={180}>180 DPI (Balanced)</option>
                <option value={240}>240 DPI (Fine print)</option>
              </select>
            </div>
          </div>
        </div>
      );
    }

    case 'jpg-to-pdf':
    case 'png-to-pdf':
    case 'word-to-pdf':
      return (
        <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Page Size</label>
            <select
              value={String(options.pageSize ?? 'A4')}
              onChange={(e) => patch('pageSize', e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
            >
              <option value="A4">A4</option>
              <option value="Letter">US Letter</option>
              {(tool.slug === 'jpg-to-pdf' || tool.slug === 'png-to-pdf') && <option value="Fit">Fit to Image Size</option>}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Orientation</label>
            <select
              value={String(options.orientation ?? (tool.slug === 'jpg-to-pdf' || tool.slug === 'png-to-pdf' ? 'auto' : 'portrait'))}
              onChange={(e) => patch('orientation', e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
            >
              {(tool.slug === 'jpg-to-pdf' || tool.slug === 'png-to-pdf') && <option value="auto">Auto (Match Image)</option>}
              <option value="portrait">Portrait</option>
              <option value="landscape">Landscape</option>
            </select>
          </div>
        </div>
      );

    case 'powerpoint-to-pdf':
      return (
        <label className="flex items-center gap-2.5 text-sm text-slate-800">
          <input
            type="checkbox"
            checked={Boolean(options.includeNotes ?? false)}
            onChange={(e) => patch('includeNotes', e.target.checked)}
          />
          <span>Include presenter speaker notes pages after slides</span>
        </label>
      );

    case 'excel-to-pdf':
      return (
        <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Orientation</label>
            <select
              value={String(options.orientation ?? 'landscape')}
              onChange={(e) => patch('orientation', e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
            >
              <option value="landscape">Landscape</option>
              <option value="portrait">Portrait</option>
            </select>
          </div>
          <div className="flex flex-col justify-center gap-2 pt-2">
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={Boolean(options.showGridlines ?? true)} onChange={(e) => patch('showGridlines', e.target.checked)} />
              <span>Show cell gridlines</span>
            </label>
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={Boolean(options.fitToWidth ?? true)} onChange={(e) => patch('fitToWidth', e.target.checked)} />
              <span>Fit columns cleanly to page width</span>
            </label>
          </div>
        </div>
      );

    case 'html-to-pdf':
      return (
        <div className="space-y-3 text-sm">
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'html', label: 'HTML Markup' },
              { id: 'url', label: 'Public URL' },
              { id: 'file', label: 'Uploaded .html File' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => patch('sourceType', m.id)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                  (options.sourceType ?? 'html') === m.id ? 'border-blue-600 bg-blue-50 text-blue-800' : 'border-slate-200 bg-white text-slate-700'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
          {(options.sourceType ?? 'html') === 'html' && (
            <textarea
              rows={5}
              value={String(options.htmlContent ?? '<h1>Sample HTML Document</h1>\n<p>Rendered via KING PDF Headless Chromium.</p>')}
              onChange={(e) => patch('htmlContent', e.target.value)}
              className="w-full rounded-xl border border-slate-300 p-3 font-mono text-xs"
            />
          )}
          {options.sourceType === 'url' && (
            <div className="space-y-2">
              <div className="flex gap-2">
                <input
                  type="url"
                  placeholder="https://example.org"
                  value={String(options.url ?? '')}
                  onChange={(e) => patch('url', e.target.value)}
                  className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                {onUrlPrecheck && (
                  <button
                    type="button"
                    onClick={() => onUrlPrecheck(String(options.url ?? ''))}
                    className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                  >
                    Verify URL
                  </button>
                )}
              </div>
              {urlCheckStatus && (
                <p className={`text-xs font-semibold ${urlCheckStatus.ok ? 'text-emerald-700' : 'text-red-600'}`}>
                  {urlCheckStatus.ok ? 'Public URL passed SSRF safety screening.' : urlCheckStatus.reason}
                </p>
              )}
            </div>
          )}
        </div>
      );

    case 'pdf-to-jpg':
      return (
        <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Export Mode</label>
            <select
              value={String(options.mode ?? 'all_pages')}
              onChange={(e) => patch('mode', e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
            >
              <option value="all_pages">Render all pages</option>
              <option value="selected_pages">Selected page ranges</option>
              <option value="extract_images">Extract embedded images</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Resolution (DPI)</label>
            <select
              value={Number(options.dpi ?? 150)}
              onChange={(e) => patch('dpi', Number(e.target.value))}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
            >
              <option value={72}>72 DPI (Screen)</option>
              <option value={150}>150 DPI (Standard)</option>
              <option value={300}>300 DPI (High)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">JPEG Quality</label>
            <input
              type="number"
              min={30}
              max={100}
              value={Number(options.quality ?? 85)}
              onChange={(e) => patch('quality', Number(e.target.value))}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
        </div>
      );

    case 'pdf-to-word':
      return (
        <label className="flex items-center gap-2.5 text-sm text-slate-800">
          <input
            type="checkbox"
            checked={Boolean(options.enableOcrFallback ?? false)}
            onChange={(e) => patch('enableOcrFallback', e.target.checked)}
          />
          <span>Automatically run OCR on scanned image-only pages</span>
        </label>
      );

    case 'pdf-to-powerpoint':
      return (
        <div>
          <label className="block text-xs font-semibold text-slate-700">Slide Conversion Mode</label>
          <select
            value={String(options.mode ?? 'editable_hybrid')}
            onChange={(e) => patch('mode', e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="editable_hybrid">Editable Text Boxes + Images</option>
            <option value="high_fidelity_visual">High-Fidelity Visual Slides + Extracted Notes</option>
          </select>
        </div>
      );

    case 'pdf-to-excel':
      return (
        <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Workbook Layout</label>
            <select
              value={String(options.sheetMode ?? 'combined')}
              onChange={(e) => patch('sheetMode', e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
            >
              <option value="combined">Combine tables onto main sheet</option>
              <option value="per_page">Separate worksheet per page</option>
            </select>
          </div>
          <label className="flex items-center gap-2 pt-5 text-xs">
            <input type="checkbox" checked={Boolean(options.parseNumbers ?? true)} onChange={(e) => patch('parseNumbers', e.target.checked)} />
            <span>Convert numeric strings into real Excel numeric cells</span>
          </label>
        </div>
      );

    case 'pdf-to-pdfa':
      return (
        <div className="space-y-3 text-sm">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Target Archival Profile</label>
            <select
              value={String(options.profile ?? '2b')}
              onChange={(e) => patch('profile', e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
            >
              <option value="1b">PDF/A-1b</option>
              <option value="2b">PDF/A-2b (Recommended)</option>
              <option value="3b">PDF/A-3b</option>
            </select>
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={Boolean(options.rasterizeFallbackOnUnembeddedFonts ?? true)}
              onChange={(e) => patch('rasterizeFallbackOnUnembeddedFonts', e.target.checked)}
            />
            <span>Flatten pages with unembedded core fonts so archival validation passes cleanly</span>
          </label>
        </div>
      );

    case 'rotate-pdf':
      return (
        <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Rotation Angle (Clockwise)</label>
            <select
              value={Number(options.angle ?? 90)}
              onChange={(e) => patch('angle', Number(e.target.value))}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
            >
              <option value={90}>90 degrees</option>
              <option value={180}>180 degrees</option>
              <option value={270}>270 degrees</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Page Selection</label>
            <select
              value={String(options.applyTo ?? 'all')}
              onChange={(e) => patch('applyTo', e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
            >
              <option value="all">All Pages</option>
              <option value="selected">Selected Pages ({selectedPages.join(', ') || 'click thumbnails'})</option>
            </select>
          </div>
        </div>
      );

    case 'add-page-numbers':
      return (
        <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Position</label>
            <select value={String(options.position ?? 'bottom-center')} onChange={(e) => patch('position', e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2">
              <option value="bottom-center">Bottom Center</option>
              <option value="bottom-left">Bottom Left</option>
              <option value="bottom-right">Bottom Right</option>
              <option value="top-center">Top Center</option>
              <option value="top-left">Top Left</option>
              <option value="top-right">Top Right</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Format</label>
            <select value={String(options.format ?? 'page_n_of_total')} onChange={(e) => patch('format', e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2">
              <option value="page_n_of_total">Page 1 of N</option>
              <option value="n_of_total">1 / N</option>
              <option value="page_n">Page 1</option>
              <option value="number_only">1</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Start Number</label>
            <input type="number" min={1} value={Number(options.startNumber ?? 1)} onChange={(e) => patch('startNumber', Number(e.target.value))} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2" />
          </div>
        </div>
      );

    case 'add-watermark':
      return (
        <div className="space-y-3 text-sm">
          <div className="flex gap-2">
            {['text', 'image'].map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => patch('kind', k)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${(options.kind ?? 'text') === k ? 'border-blue-600 bg-blue-50 text-blue-800' : 'border-slate-200 bg-white'}`}
              >
                {k === 'text' ? 'Text Watermark' : 'Image Stamp Watermark'}
              </button>
            ))}
          </div>
          {(options.kind ?? 'text') === 'text' ? (
            <input
              type="text"
              placeholder="Watermark text"
              value={String(options.text ?? 'CONFIDENTIAL')}
              onChange={(e) => patch('text', e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          ) : (
            <input type="file" accept=".png,.jpg,.jpeg" onChange={(e) => handleImageRead(e.target.files?.[0], 'imageDataUrl')} className="text-xs" />
          )}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Opacity ({String(options.opacity ?? 0.25)})</label>
              <input type="range" min={0.1} max={0.9} step={0.05} value={Number(options.opacity ?? 0.25)} onChange={(e) => patch('opacity', Number(e.target.value))} className="mt-1 w-full" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Position</label>
              <select value={String(options.position ?? 'center')} onChange={(e) => patch('position', e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-2 py-1.5 text-xs">
                <option value="center">Center</option>
                <option value="tile">Tiled Mosaic</option>
                <option value="top-left">Top Left</option>
                <option value="bottom-right">Bottom Right</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Layer</label>
              <select value={String(options.layer ?? 'over')} onChange={(e) => patch('layer', e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-2 py-1.5 text-xs">
                <option value="over">Over Page Content</option>
                <option value="under">Behind Page Content</option>
              </select>
            </div>
          </div>
        </div>
      );

    case 'crop-pdf':
      return (
        <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          {(['leftPct', 'topPct', 'rightPct', 'bottomPct'] as const).map((k) => (
            <div key={k}>
              <label className="block text-xs font-semibold text-slate-700">{k.replace('Pct', '')} %</label>
              <input
                type="number"
                min={0}
                max={40}
                value={Math.round(Number(options[k] ?? 0.05) * 100)}
                onChange={(e) => patch(k, Math.min(0.4, Math.max(0, Number(e.target.value) / 100)))}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-1.5"
              />
            </div>
          ))}
        </div>
      );

    case 'edit-pdf':
      return (
        <div className="space-y-3 text-sm">
          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              <strong>Overlay Editor Disclosure:</strong> Elements added here insert clean vector/image annotations onto pages without altering pre-existing embedded typesetting streams.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(['text', 'highlight', 'rect', 'circle', 'line', 'draw', 'stamp'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setActiveDrawTool(t)}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold capitalize ${
                  activeDrawTool === t ? 'border-blue-600 bg-blue-700 text-white' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                {t}
              </button>
            ))}
            <button type="button" onClick={onUndo} disabled={!canUndo} className="ml-auto inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold disabled:opacity-40">
              <Undo2 className="h-3.5 w-3.5" /> Undo
            </button>
            <button type="button" onClick={onRedo} disabled={!canRedo} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold disabled:opacity-40">
              <Redo2 className="h-3.5 w-3.5" /> Redo
            </button>
          </div>
          {(activeDrawTool === 'text' || activeDrawTool === 'stamp') && (
            <input
              type="text"
              placeholder={activeDrawTool === 'stamp' ? 'APPROVED' : 'Text to insert on click'}
              value={String(options.drawText ?? 'Approved Note')}
              onChange={(e) => patch('drawText', e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
          )}
        </div>
      );

    case 'pdf-forms': {
      const values = (options.fields as Record<string, string | boolean>) ?? {};
      return (
        <div className="space-y-3 text-sm">
          {formsLoading ? (
            <p className="text-xs text-slate-600">Inspecting interactive AcroForm fields...</p>
          ) : formFields.length === 0 ? (
            <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
              Upload an interactive AcroForm PDF above to inspect and fill its text inputs, checkboxes, dropdowns, and dates.
            </p>
          ) : (
            <div className="space-y-2.5">
              {formFields.map((f) => (
                <div key={f.name} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <label className="block text-xs font-bold text-slate-800">
                    {f.name} <span className="font-normal text-slate-500">({f.type})</span>
                  </label>
                  {f.type === 'checkbox' ? (
                    <input
                      type="checkbox"
                      checked={Boolean(values[f.name] ?? (f.value === 'Yes'))}
                      onChange={(e) => patch('fields', { ...values, [f.name]: e.target.checked })}
                      className="mt-1.5 h-4 w-4"
                    />
                  ) : f.type === 'dropdown' && f.options.length > 0 ? (
                    <select
                      value={String(values[f.name] ?? f.value)}
                      onChange={(e) => patch('fields', { ...values, [f.name]: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    >
                      {f.options.map((opt) => (
                        <option key={opt} value={opt}>{opt}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type={f.type === 'date' ? 'date' : 'text'}
                      value={String(values[f.name] ?? f.value)}
                      onChange={(e) => patch('fields', { ...values, [f.name]: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  )}
                </div>
              ))}
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                <input type="checkbox" checked={Boolean(options.flatten ?? false)} onChange={(e) => patch('flatten', e.target.checked)} />
                <span>Flatten filled form fields permanently (read-only)</span>
              </label>
            </div>
          )}
        </div>
      );
    }

    case 'unlock-pdf':
      return (
        <div className="space-y-3 text-sm">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Document Password</label>
            <input
              type="password"
              value={String(options.password ?? '')}
              onChange={(e) => patch('password', e.target.value)}
              placeholder="Enter authorized open password"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <label className="flex items-start gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={Boolean(options.authorized ?? false)}
              onChange={(e) => patch('authorized', e.target.checked)}
              className="mt-0.5 h-4 w-4"
            />
            <span>I confirm I am authorized to remove protection from this document (no password cracking is performed).</span>
          </label>
        </div>
      );

    case 'protect-pdf':
      return (
        <div className="space-y-3 text-sm">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Open Password (Required)</label>
              <input
                type="password"
                value={String(options.userPassword ?? '')}
                onChange={(e) => patch('userPassword', e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Encryption Algorithm</label>
              <select value={String(options.algorithm ?? 'aes256')} onChange={(e) => patch('algorithm', e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2">
                <option value="aes256">AES-256 (Recommended)</option>
                <option value="aes128">AES-128</option>
              </select>
            </div>
          </div>
          <div className="flex flex-wrap gap-4 text-xs">
            {[
              ['allowPrint', 'Allow Printing'],
              ['allowCopy', 'Allow Copy Text'],
              ['allowModify', 'Allow Modifications'],
              ['allowAnnotate', 'Allow Annotations'],
            ].map(([k, lbl]) => (
              <label key={k} className="flex items-center gap-1.5">
                <input type="checkbox" checked={Boolean(options[k] ?? false)} onChange={(e) => patch(k, e.target.checked)} />
                <span>{lbl}</span>
              </label>
            ))}
          </div>
        </div>
      );

    case 'sign-pdf':
      return (
        <div className="space-y-3 text-sm">
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'visual', label: 'Visual Signature' },
              { id: 'cryptographic', label: 'Cryptographic PAdES' },
              { id: 'verify', label: 'Verify Signatures' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => patch('mode', m.id)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${(options.mode ?? 'visual') === m.id ? 'border-blue-600 bg-blue-50 text-blue-800' : 'border-slate-200 bg-white'}`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {(options.mode ?? 'visual') === 'visual' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-600">Draw signature below or type name, then click anywhere on the PDF preview to position.</p>
              <div className="rounded-xl border border-slate-300 bg-slate-50 p-2">
                <canvas
                  ref={sigCanvasRef}
                  width={320}
                  height={95}
                  onPointerDown={handleSigPointerDown}
                  onPointerMove={handleSigPointerMove}
                  onPointerUp={handleSigPointerUp}
                  style={{ touchAction: 'none' }}
                  className="w-full max-w-[320px] cursor-crosshair rounded border border-slate-200 bg-white"
                />
                <button
                  type="button"
                  onClick={() => {
                    const ctx = sigCanvasRef.current?.getContext('2d');
                    if (ctx && sigCanvasRef.current) ctx.clearRect(0, 0, sigCanvasRef.current.width, sigCanvasRef.current.height);
                    patch('signatureDataUrl', '');
                  }}
                  className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900"
                >
                  <Eraser className="h-3.5 w-3.5" /> Clear Pad
                </button>
              </div>
              <input
                type="text"
                placeholder="Or type signature name (e.g., A. Mehta)"
                value={String(options.typedText ?? '')}
                onChange={(e) => patch('typedText', e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
          )}

          {options.mode === 'cryptographic' && (
            <div className="space-y-3 rounded-xl border border-blue-200 bg-blue-50/50 p-3 text-xs">
              <label className="flex items-center gap-2 font-semibold text-blue-950">
                <input
                  type="checkbox"
                  checked={Boolean(options.useTestSelfSignedCert ?? true)}
                  onChange={(e) => patch('useTestSelfSignedCert', e.target.checked)}
                />
                <span>Use Ephemeral [TEST SELF-SIGNED] Certificate for evaluation</span>
              </label>
              {!options.useTestSelfSignedCert && (
                <div className="space-y-2">
                  <input type="file" accept=".p12,.pfx" onChange={(e) => handleImageRead(e.target.files?.[0], 'p12Base64')} />
                  <input
                    type="password"
                    placeholder="PKCS#12 Passphrase"
                    value={String(options.passphrase ?? '')}
                    onChange={(e) => patch('passphrase', e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                  />
                </div>
              )}
              <input
                type="text"
                placeholder="Signer Common Name"
                value={String(options.signerName ?? 'Authorized Signer')}
                onChange={(e) => patch('signerName', e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
              />
            </div>
          )}
        </div>
      );

    case 'redact-pdf':
      return (
        <div className="space-y-3 text-sm">
          <div className="flex items-start gap-2 rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs text-blue-950">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>Drag boxes directly over sensitive regions in the preview canvas AND/OR search exact keywords below. Marked items: {redactOverlays.length}.</span>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Terms to locate & permanently erase (comma-separated)"
              value={String(options.rawSearchTerms ?? '')}
              onChange={(e) => {
                const raw = e.target.value;
                patch('rawSearchTerms', raw);
                patch('searchTerms', raw.split(',').map((s) => s.trim()).filter(Boolean));
              }}
              className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <button
              type="button"
              onClick={() => onSearchRedactTerms(String(options.rawSearchTerms ?? '').split(',').map((s) => s.trim()).filter(Boolean))}
              className="inline-flex items-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100"
            >
              <Search className="h-3.5 w-3.5" /> Locate
            </button>
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-700">
            <input type="checkbox" checked={Boolean(options.sanitizeMetadata ?? true)} onChange={(e) => patch('sanitizeMetadata', e.target.checked)} />
            <span>Scrub document metadata, hidden annotations, outlines &amp; verify zero text remains</span>
          </label>
        </div>
      );

    case 'ai-pdf-summarizer':
    case 'ai-summarizer':
    case 'translate-pdf':
      return (
        <div className="space-y-3 text-sm">
          {tool.slug === 'ai-summarizer' || tool.slug === 'ai-pdf-summarizer' ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Summary Length</label>
                <select value={String(options.length ?? 'medium')} onChange={(e) => patch('length', e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2">
                  <option value="short">Short Digest</option>
                  <option value="medium">Medium Executive Summary</option>
                  <option value="detailed">Detailed Multi-Point Summary</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Engine Mode</label>
                <select value={String(options.engine ?? 'local_extractive')} onChange={(e) => patch('engine', e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2">
                  <option value="local_extractive">Private On-Device (LexRank Zero-Egress)</option>
                  <option value="external_ai">External AI Provider (Requires Consent)</option>
                </select>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Source Language</label>
                <select value={String(options.sourceLang ?? 'en')} onChange={(e) => patch('sourceLang', e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2">
                  <option value="en">English (en)</option>
                  <option value="hi">Hindi (hi)</option>
                  <option value="es">Spanish (es)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Target Language</label>
                <select value={String(options.targetLang ?? 'hi')} onChange={(e) => patch('targetLang', e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2">
                  <option value="hi">Hindi (Devanagari - hi)</option>
                  <option value="es">Spanish (es)</option>
                  <option value="en">English (en)</option>
                </select>
              </div>
            </div>
          )}

          {options.engine === 'external_ai' && (
            <label className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
              <input type="checkbox" checked={Boolean(options.aiConsentAccepted ?? false)} onChange={(e) => patch('aiConsentAccepted', e.target.checked)} className="mt-0.5" />
              <span>I consent to transmitting extracted text to the configured external AI endpoint.</span>
            </label>
          )}
        </div>
      );

    case 'pdf-to-markdown':
      return (
        <div className="flex flex-wrap gap-4 text-xs text-slate-700">
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={Boolean(options.extractImages ?? true)} onChange={(e) => patch('extractImages', e.target.checked)} />
            <span>Extract embedded images (ZIP bundle if found)</span>
          </label>
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={Boolean(options.includeTables ?? true)} onChange={(e) => patch('includeTables', e.target.checked)} />
            <span>Reconstruct GFM Markdown tables</span>
          </label>
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={Boolean(options.preserveLinks ?? true)} onChange={(e) => patch('preserveLinks', e.target.checked)} />
            <span>Preserve hyperlink annotations</span>
          </label>
        </div>
      );

    default:
      return (
        <p className="text-xs text-slate-600">
          Upload your file(s) and click <strong>Run {tool.name}</strong> below.
        </p>
      );
  }
}
