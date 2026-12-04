'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  CheckCircle2,
  Combine,
  Cpu,
  Edit3,
  FileCode2,
  FileSpreadsheet,
  FileText,
  FileUp,
  Image as ImageIcon,
  Layers,
  Lock,
  Minimize2,
  Presentation,
  ScanText,
  Scissors,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Stamp,
  Unlock,
  Wand2,
} from 'lucide-react';
import { TOOL_CATALOGUE, TOOL_CATEGORIES, type ToolCategory, type ToolDefinition } from '@pdf-platform/shared';

function getToolIcon(tool: ToolDefinition) {
  switch (tool.slug) {
    case 'merge-pdf':
      return <Combine className="h-5 w-5" />;
    case 'split-pdf':
    case 'extract-pages':
    case 'extract-pdf-pages':
    case 'remove-pages':
    case 'remove-pdf-pages':
      return <Scissors className="h-5 w-5" />;
    case 'organize-pdf':
      return <Layers className="h-5 w-5" />;
    case 'compress-pdf':
      return <Minimize2 className="h-5 w-5" />;
    case 'repair-pdf':
      return <Wand2 className="h-5 w-5" />;
    case 'ocr-pdf':
      return <ScanText className="h-5 w-5" />;
    case 'jpg-to-pdf':
    case 'png-to-pdf':
    case 'pdf-to-jpg':
      return <ImageIcon className="h-5 w-5" />;
    case 'word-to-pdf':
    case 'pdf-to-word':
      return <FileText className="h-5 w-5" />;
    case 'powerpoint-to-pdf':
    case 'pdf-to-powerpoint':
      return <Presentation className="h-5 w-5" />;
    case 'excel-to-pdf':
    case 'pdf-to-excel':
      return <FileSpreadsheet className="h-5 w-5" />;
    case 'html-to-pdf':
    case 'pdf-to-markdown':
      return <FileCode2 className="h-5 w-5" />;
    case 'protect-pdf':
      return <Lock className="h-5 w-5" />;
    case 'unlock-pdf':
      return <Unlock className="h-5 w-5" />;
    case 'redact-pdf':
      return <ShieldAlert className="h-5 w-5" />;
    case 'sign-pdf':
      return <Stamp className="h-5 w-5" />;
    case 'compare-pdf':
    case 'pdf-to-pdfa':
      return <ShieldCheck className="h-5 w-5" />;
    case 'ai-summarizer':
    case 'ai-pdf-summarizer':
    case 'translate-pdf':
      return <Sparkles className="h-5 w-5" />;
    default:
      return <Edit3 className="h-5 w-5" />;
  }
}

export function HomeToolDirectory() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<'all' | ToolCategory>('all');
  const [suggestedTool, setSuggestedTool] = useState<string | null>(null);

  const filteredTools = useMemo(() => {
    const q = query.trim().toLowerCase();
    return TOOL_CATALOGUE.filter((t) => {
      const catMatch = activeCategory === 'all' || t.category === activeCategory;
      const textMatch =
        !q ||
        t.name.toLowerCase().includes(q) ||
        t.shortDescription.toLowerCase().includes(q) ||
        t.categoryLabel.toLowerCase().includes(q);
      return catMatch && textMatch;
    });
  }, [query, activeCategory]);

  const handleQuickFileDetect = (file: File | undefined) => {
    if (!file) return;
    const ext = '.' + (file.name.split('.').pop()?.toLowerCase() || '');
    if (ext === '.docx' || ext === '.doc') return router.push('/tools/word-to-pdf');
    if (ext === '.pptx' || ext === '.ppt') return router.push('/tools/powerpoint-to-pdf');
    if (ext === '.xlsx' || ext === '.xls') return router.push('/tools/excel-to-pdf');
    if (ext === '.png') return router.push('/tools/png-to-pdf');
    if (ext === '.jpg' || ext === '.jpeg' || ext === '.webp') return router.push('/tools/jpg-to-pdf');
    if (ext === '.html' || ext === '.htm') return router.push('/tools/html-to-pdf');
    setSuggestedTool(file.name);
  };

  return (
    <div className="space-y-8">
      {/* Quick Upload Entry Point */}
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          handleQuickFileDetect(e.dataTransfer.files?.[0]);
        }}
        className="mx-auto max-w-3xl rounded-2xl border-2 border-dashed border-blue-300 bg-white p-5 shadow-sm transition hover:border-blue-500"
      >
        <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
          <div className="flex items-center gap-3.5 text-left">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
              <FileUp className="h-6 w-6" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-semibold text-slate-900">Quick Launch From a Document</p>
              <p className="text-xs text-slate-600">
                Drop a PDF, image, Word, PowerPoint, Excel, or HTML file to jump straight to the matching tool.
              </p>
            </div>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-800">
            <span>Select File</span>
            <input
              type="file"
              data-clarity-mask="true"
              aria-label="Quick detect file type and open matching tool"
              className="sr-only"
              accept=".pdf,.jpg,.jpeg,.png,.webp,.docx,.pptx,.xlsx,.html,.htm"
              onChange={(e) => handleQuickFileDetect(e.target.files?.[0])}
            />
          </label>
        </div>

        {suggestedTool && (
          <div data-clarity-mask="true" className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs">
            <span className="font-medium text-blue-950">
              PDF detected (<strong>{suggestedTool}</strong>) — pick a workflow:
            </span>
            <div className="flex flex-wrap gap-2">
              {['merge-pdf', 'compress-pdf', 'ocr-pdf', 'pdf-to-word', 'redact-pdf'].map((slug) => (
                <Link
                  key={slug}
                  href={`/tools/${slug}`}
                  className="rounded-lg bg-white px-2.5 py-1 font-semibold text-blue-700 shadow-sm hover:bg-blue-700 hover:text-white"
                >
                  {slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Search & Category Controls */}
      <div className="space-y-4">
        <div className="mx-auto max-w-xl">
          <label htmlFor="tool-search" className="sr-only">
            Search all {TOOL_CATALOGUE.length} PDF tools
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-slate-400" aria-hidden="true" />
            <input
              id="tool-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tools (e.g., merge, compress, OCR, Excel, redact, sign)..."
              className="w-full rounded-xl border border-slate-300 bg-white py-3 pl-11 pr-4 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2" role="tablist" aria-label="Filter PDF tools by category">
          <button
            type="button"
            role="tab"
            aria-selected={activeCategory === 'all'}
            onClick={() => setActiveCategory('all')}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              activeCategory === 'all'
                ? 'bg-blue-700 text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:text-blue-700'
            }`}
          >
            All Tools ({TOOL_CATALOGUE.length})
          </button>
          {TOOL_CATEGORIES.map((cat) => (
            <button
              key={cat.slug}
              type="button"
              role="tab"
              aria-selected={activeCategory === cat.slug}
              onClick={() => setActiveCategory(cat.slug)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                activeCategory === cat.slug
                  ? 'bg-blue-700 text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:text-blue-700'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tool Grid */}
      {filteredTools.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <p className="text-sm font-medium text-slate-700">No PDF tools matched &ldquo;{query}&rdquo;.</p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setActiveCategory('all');
            }}
            className="mt-3 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredTools.map((tool) => (
            <Link
              key={tool.slug}
              href={`/tools/${tool.slug}`}
              className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-400 hover:shadow-md"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700 transition group-hover:bg-blue-700 group-hover:text-white">
                    {getToolIcon(tool)}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {tool.popular && (
                      <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700">
                        Popular
                      </span>
                    )}
                    {tool.badge && (
                      <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700">
                        {tool.badge}
                      </span>
                    )}
                  </div>
                </div>
                <h2 className="mt-4 text-base font-bold text-slate-900 group-hover:text-blue-700">{tool.name}</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{tool.shortDescription}</p>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-semibold text-blue-700">
                <span>{tool.categoryLabel}</span>
                <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" aria-hidden="true" />
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* Popular Workflows Strip */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Featured High-Integrity Capabilities</h2>
            <p className="text-xs text-slate-600">Honest engineering: verifiable redaction, cryptographic signing, and local-first AI.</p>
          </div>
          <Link href="/security" className="text-xs font-semibold text-blue-700 hover:underline">
            Read Security Specs &rarr;
          </Link>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="flex items-start gap-3 rounded-xl bg-slate-50 p-4">
            <Cpu className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-slate-900">Isolated Process Workers</p>
              <p className="mt-1 text-xs text-slate-600">Each job runs in its own ephemeral directory purged automatically upon completion.</p>
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-xl bg-slate-50 p-4">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-slate-900">Independent Output Checks</p>
              <p className="mt-1 text-xs text-slate-600">Processed PDFs, DOCX, XLSX, ZIPs, and redactions are re-parsed and verified before download.</p>
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-xl bg-slate-50 p-4">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-slate-900">Immediate Delete Control</p>
              <p className="mt-1 text-xs text-slate-600">Delete uploaded inputs and output files immediately on completion or rely on automated TTL expiration.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
