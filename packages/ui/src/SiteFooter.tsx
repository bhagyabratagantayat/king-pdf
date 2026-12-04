import React from 'react';
import Link from 'next/link';
import { getBrandConfig } from '@pdf-platform/configuration';
import { CookiePreferencesButton } from './CookiePreferencesButton';

export function SiteFooter() {
  const brand = getBrandConfig();

  return (
    <footer className="border-t border-slate-200 bg-slate-950 text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <p className="text-base font-bold text-white">{brand.appName}</p>
            <p className="mt-2 text-sm text-slate-400">
              Independent online PDF tools platform built for speed, accurate output validation, and clear document privacy.
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Popular PDF Tools</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link href="/tools/merge-pdf" className="hover:text-white">Merge PDF</Link></li>
              <li><Link href="/tools/split-pdf" className="hover:text-white">Split PDF</Link></li>
              <li><Link href="/tools/compress-pdf" className="hover:text-white">Compress PDF</Link></li>
              <li><Link href="/tools/remove-pdf-pages" className="hover:text-white">Remove PDF Pages</Link></li>
              <li><Link href="/tools/extract-pdf-pages" className="hover:text-white">Extract PDF Pages</Link></li>
            </ul>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Converters &amp; AI</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link href="/tools/jpg-to-pdf" className="hover:text-white">JPG to PDF</Link></li>
              <li><Link href="/tools/png-to-pdf" className="hover:text-white">PNG to PDF</Link></li>
              <li><Link href="/tools/pdf-to-word" className="hover:text-white">PDF to Word</Link></li>
              <li><Link href="/tools/ocr-pdf" className="hover:text-white">OCR PDF</Link></li>
              <li><Link href="/tools/ai-pdf-summarizer" className="hover:text-white">AI PDF Summarizer</Link></li>
            </ul>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Platform &amp; Guides</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link href="/tools" className="hover:text-white">All 33 Tools Directory</Link></li>
              <li><Link href="/features" className="hover:text-white">Features &amp; Capabilities</Link></li>
              <li><Link href="/how-it-works" className="hover:text-white">How It Works</Link></li>
              <li><Link href="/blog" className="hover:text-white">PDF Guides &amp; Tutorials</Link></li>
              <li><Link href="/faq" className="hover:text-white">Frequently Asked Questions</Link></li>
            </ul>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Company &amp; Legal</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link href="/about" className="hover:text-white">About {brand.appName}</Link></li>
              <li><Link href="/security" className="hover:text-white">Security Architecture</Link></li>
              <li><Link href="/privacy" className="hover:text-white">Privacy Policy</Link></li>
              <li><Link href="/terms" className="hover:text-white">Terms of Service</Link></li>
              <li><Link href="/contact" className="hover:text-white">Contact &amp; Support</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-4 border-t border-slate-800 pt-6 text-xs text-slate-400 sm:flex-row sm:items-center">
          <p>{brand.legalEntityName} &bull; {brand.tagline}</p>
          <div className="flex flex-wrap items-center gap-4">
            <CookiePreferencesButton />
            <p>Contact: {brand.supportEmail}</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
