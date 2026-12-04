import React from 'react';
import Link from 'next/link';
import { getBrandConfig } from '@pdf-platform/configuration';

export function SiteFooter() {
  const brand = getBrandConfig();

  return (
    <footer className="border-t border-slate-200 bg-slate-950 text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="text-base font-bold text-white">{brand.appName}</p>
            <p className="mt-2 text-sm text-slate-400">
              Independent online PDF processing platform engineered with isolated execution workers, configurable TTL deletion, and verifiable output checks.
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Popular Tools</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link href="/tools/merge-pdf" className="hover:text-white">Merge PDF</Link></li>
              <li><Link href="/tools/split-pdf" className="hover:text-white">Split PDF</Link></li>
              <li><Link href="/tools/compress-pdf" className="hover:text-white">Compress PDF</Link></li>
              <li><Link href="/tools/ocr-pdf" className="hover:text-white">OCR PDF</Link></li>
              <li><Link href="/tools/redact-pdf" className="hover:text-white">Redact PDF</Link></li>
            </ul>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Conversions & Intelligence</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link href="/tools/word-to-pdf" className="hover:text-white">Word to PDF</Link></li>
              <li><Link href="/tools/pdf-to-word" className="hover:text-white">PDF to Word</Link></li>
              <li><Link href="/tools/pdf-to-excel" className="hover:text-white">PDF to Excel</Link></li>
              <li><Link href="/tools/ai-summarizer" className="hover:text-white">AI Summarizer</Link></li>
              <li><Link href="/tools/pdf-to-markdown" className="hover:text-white">PDF to Markdown</Link></li>
            </ul>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Security & Legal</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link href="/security" className="hover:text-white">Security Architecture</Link></li>
              <li><Link href="/privacy" className="hover:text-white">Privacy Policy (Draft)</Link></li>
              <li><Link href="/terms" className="hover:text-white">Terms & Conditions (Draft)</Link></li>
              <li><Link href="/tools" className="hover:text-white">All 32 Tools Directory</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-4 border-t border-slate-800 pt-6 text-xs text-slate-400 sm:flex-row sm:items-center">
          <p>{brand.legalEntityName} &bull; Pre-Deployment Candidate Build</p>
          <p>Configurable placeholder identity &bull; Contact: {brand.supportEmail}</p>
        </div>
      </div>
    </footer>
  );
}
