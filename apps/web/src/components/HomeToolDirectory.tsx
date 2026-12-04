'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, CheckCircle2, Cpu, FileUp, Search, ShieldCheck, Star } from 'lucide-react';
import { TOOL_CATALOGUE, type ToolCategory } from '@pdf-platform/shared';
import { ToolBadgeIcon } from '@pdf-platform/ui';

type FilterTab = 'all' | 'organize' | 'optimize' | 'convert' | 'edit' | 'security' | 'intelligence';

const HOMEPAGE_FILTER_TABS: Array<{ key: FilterTab; label: string; categories: ToolCategory[] }> = [
  { key: 'all', label: 'All', categories: ['organize', 'optimize', 'convert-to', 'convert-from', 'edit', 'security', 'intelligence'] },
  { key: 'organize', label: 'Organize PDF', categories: ['organize'] },
  { key: 'optimize', label: 'Optimize PDF', categories: ['optimize'] },
  { key: 'convert', label: 'Convert PDF', categories: ['convert-to', 'convert-from'] },
  { key: 'edit', label: 'Edit PDF', categories: ['edit'] },
  { key: 'security', label: 'PDF Security', categories: ['security'] },
  { key: 'intelligence', label: 'PDF Intelligence', categories: ['intelligence'] },
];

export function HomeToolDirectory() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [suggestedTool, setSuggestedTool] = useState<string | null>(null);

  const popularTools = useMemo(() => TOOL_CATALOGUE.filter((t) => t.popular).slice(0, 6), []);

  const filteredTools = useMemo(() => {
    const q = query.trim().toLowerCase();
    const tabMeta = HOMEPAGE_FILTER_TABS.find((t) => t.key === activeTab);
    const allowedCats = tabMeta ? new Set(tabMeta.categories) : null;

    return TOOL_CATALOGUE.filter((t) => {
      const catMatch = activeTab === 'all' || (allowedCats ? allowedCats.has(t.category) : true);
      const textMatch =
        !q ||
        t.name.toLowerCase().includes(q) ||
        t.shortDescription.toLowerCase().includes(q) ||
        t.categoryLabel.toLowerCase().includes(q);
      return catMatch && textMatch;
    });
  }, [query, activeTab]);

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
      {/* Quick Upload Launcher */}
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          handleQuickFileDetect(e.dataTransfer.files?.[0]);
        }}
        className="mx-auto max-w-3xl rounded-2xl border-2 border-dashed border-[#EAEAEA] bg-white p-4 shadow-sm transition hover:border-[#E5322D] sm:p-5"
      >
        <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
          <div className="flex items-center gap-3.5 text-left">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-50 text-[#E5322D]">
              <FileUp className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-bold text-[#171717]">Quick Launch From Your Document</p>
              <p className="text-xs text-[#666666]">
                Select or drop a PDF, JPG, PNG, Word, PowerPoint, Excel, or HTML file to open the matching tool.
              </p>
            </div>
          </div>
          <label className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#E5322D] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#C92520] sm:w-auto">
            <span>Select PDF or File</span>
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
          <div
            data-clarity-mask="true"
            className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50/70 px-4 py-3 text-xs"
          >
            <span className="font-medium text-[#171717]">
              Document detected (<strong>{suggestedTool}</strong>) — choose a tool:
            </span>
            <div className="flex flex-wrap gap-2">
              {['merge-pdf', 'compress-pdf', 'ocr-pdf', 'pdf-to-word', 'redact-pdf'].map((slug) => (
                <Link
                  key={slug}
                  href={`/tools/${slug}`}
                  className="rounded-lg border border-[#EAEAEA] bg-white px-2.5 py-1.5 font-semibold text-[#171717] shadow-sm transition hover:border-[#E5322D] hover:bg-[#E5322D] hover:text-white"
                >
                  {slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Search & Category Filter Pills */}
      <div className="space-y-4">
        <div className="mx-auto max-w-xl">
          <label htmlFor="tool-search" className="sr-only">
            Search PDF tools
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-[#666666]" aria-hidden="true" />
            <input
              id="tool-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tools (e.g., merge, compress, OCR, Excel, redact, sign)..."
              className="w-full rounded-xl border border-[#EAEAEA] bg-white py-3 pl-11 pr-4 text-sm text-[#171717] shadow-sm placeholder:text-[#666666]/80 focus:border-[#E5322D] focus:outline-none"
            />
          </div>
        </div>

        {/* Popular PDF Tools Quick Row (shown cleanly when unfiltered) */}
        {activeTab === 'all' && !query.trim() && (
          <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 font-bold text-[#171717]">
              <Star className="h-3.5 w-3.5 fill-[#E5322D] text-[#E5322D]" aria-hidden="true" />
              Popular:
            </span>
            {popularTools.map((pt) => (
              <Link
                key={pt.slug}
                href={`/tools/${pt.slug}`}
                className="rounded-full border border-[#EAEAEA] bg-white px-3 py-1 font-semibold text-[#171717] transition hover:border-[#E5322D] hover:text-[#E5322D]"
              >
                {pt.name}
              </Link>
            ))}
          </div>
        )}

        {/* Filter Tabs */}
        <div className="flex flex-wrap items-center justify-center gap-2" role="tablist" aria-label="Filter PDF tools by category">
          {HOMEPAGE_FILTER_TABS.map((tab) => {
            const selected = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.key)}
                className={`min-h-[38px] rounded-full px-4 py-1.5 text-xs font-bold transition ${
                  selected
                    ? 'bg-[#171717] text-white shadow-sm'
                    : 'border border-[#EAEAEA] bg-white text-[#171717] hover:border-[#E5322D] hover:text-[#E5322D]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Responsive Tool Grid: 1 col mobile (reference card style), 2 cols tablet, 3-4 cols desktop */}
      {filteredTools.length === 0 ? (
        <div className="rounded-2xl border border-[#EAEAEA] bg-white p-8 text-center">
          <p className="text-sm font-semibold text-[#171717]">No PDF tools matched &ldquo;{query}&rdquo;.</p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setActiveTab('all');
            }}
            className="mt-3 rounded-xl bg-[#E5322D] px-4 py-2 text-xs font-bold text-white hover:bg-[#C92520]"
          >
            Show All {TOOL_CATALOGUE.length} Tools
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredTools.map((tool) => (
            <Link
              key={tool.slug}
              href={`/tools/${tool.slug}`}
              className="group flex flex-row items-start gap-3.5 rounded-xl border border-[#EAEAEA] bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-[#E5322D] hover:shadow-md sm:flex-col sm:justify-between sm:p-5"
            >
              <div className="flex w-full items-start justify-between gap-2 sm:flex-col">
                <div className="flex w-full items-start justify-between gap-2">
                  <ToolBadgeIcon tool={tool} size="md" />
                  <div className="hidden items-center gap-1.5 sm:flex">
                    {tool.popular && (
                      <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-bold text-[#E5322D]">
                        Popular
                      </span>
                    )}
                    {tool.badge && (
                      <span className="rounded-full bg-[#F7F7F7] px-2.5 py-0.5 text-[11px] font-semibold text-[#171717]">
                        {tool.badge}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex-1 sm:mt-3.5">
                  <h2 className="text-base font-bold text-[#171717] transition group-hover:text-[#E5322D]">{tool.name}</h2>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#666666] sm:text-sm">
                    {tool.shortDescription}
                  </p>
                </div>
              </div>
              <div className="hidden w-full items-center justify-between border-t border-[#EAEAEA] pt-3 text-xs font-semibold text-[#171717] sm:flex">
                <span className="text-[#666666]">{tool.categoryLabel}</span>
                <span className="inline-flex items-center gap-1 text-[#E5322D]">
                  Open <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* Compact Why Choose KING PDF Strip */}
      <div className="rounded-2xl border border-[#EAEAEA] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#171717]">Why Choose KING PDF</h2>
            <p className="text-xs text-[#666666]">Honest capabilities, verified file structures, and instant delete controls.</p>
          </div>
          <Link href="/security" className="text-xs font-bold text-[#E5322D] hover:underline">
            Read Security Specs &rarr;
          </Link>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="flex items-start gap-3 rounded-xl border border-[#EAEAEA] bg-[#F7F7F7] p-4">
            <Cpu className="mt-0.5 h-5 w-5 shrink-0 text-[#E5322D]" aria-hidden="true" />
            <div>
              <p className="text-sm font-bold text-[#171717]">Private Browser &amp; Isolated Workers</p>
              <p className="mt-1 text-xs text-[#666666]">Core PDF tools execute locally inside your browser; server jobs isolate ephemeral directories.</p>
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-xl border border-[#EAEAEA] bg-[#F7F7F7] p-4">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
            <div>
              <p className="text-sm font-bold text-[#171717]">Independent Output Verification</p>
              <p className="mt-1 text-xs text-[#666666]">Every generated PDF, DOCX, XLSX, ZIP, and redaction is validated before delivery.</p>
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-xl border border-[#EAEAEA] bg-[#F7F7F7] p-4">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#E5322D]" aria-hidden="true" />
            <div>
              <p className="text-sm font-bold text-[#171717]">Mobile &amp; Slow Network Ready</p>
              <p className="mt-1 text-xs text-[#666666]">Zero mandatory signups, lazy-loaded PDF viewers, and retryable uploads on 3G connections.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
