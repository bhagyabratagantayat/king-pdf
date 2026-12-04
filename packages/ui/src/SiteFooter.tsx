import React from 'react';
import Link from 'next/link';
import { getBrandConfig } from '@pdf-platform/configuration';
import { BrandLogo } from './BrandLogo';
import { CookiePreferencesButton } from './CookiePreferencesButton';

export function SiteFooter() {
  const brand = getBrandConfig();

  return (
    <footer className="border-t border-[#EAEAEA] bg-[#171717] text-neutral-300">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-5">
          <div className="space-y-3">
            <Link
              href="/"
              className="inline-flex rounded-xl border border-[#EAEAEA] bg-white px-3.5 py-2 shadow-sm"
            >
              <BrandLogo size="sm" />
            </Link>
            <p className="text-sm leading-relaxed text-neutral-400">
              Fast, transparent online PDF tools built for desktop, Android, tablet, and iOS devices without mandatory account signups.
            </p>
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-white">Popular PDF Tools</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link href="/tools/merge-pdf" className="hover:text-[#E5322D]">Merge PDF</Link></li>
              <li><Link href="/tools/split-pdf" className="hover:text-[#E5322D]">Split PDF</Link></li>
              <li><Link href="/tools/compress-pdf" className="hover:text-[#E5322D]">Compress PDF</Link></li>
              <li><Link href="/tools/remove-pdf-pages" className="hover:text-[#E5322D]">Remove PDF Pages</Link></li>
              <li><Link href="/tools/extract-pdf-pages" className="hover:text-[#E5322D]">Extract PDF Pages</Link></li>
            </ul>
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-white">Converters &amp; AI</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link href="/tools/jpg-to-pdf" className="hover:text-[#E5322D]">JPG to PDF</Link></li>
              <li><Link href="/tools/png-to-pdf" className="hover:text-[#E5322D]">PNG to PDF</Link></li>
              <li><Link href="/tools/pdf-to-word" className="hover:text-[#E5322D]">PDF to Word</Link></li>
              <li><Link href="/tools/ocr-pdf" className="hover:text-[#E5322D]">OCR PDF</Link></li>
              <li><Link href="/tools/ai-pdf-summarizer" className="hover:text-[#E5322D]">AI PDF Summarizer</Link></li>
            </ul>
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-white">Platform &amp; Guides</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link href="/tools" className="hover:text-[#E5322D]">All 33 Tools Directory</Link></li>
              <li><Link href="/features" className="hover:text-[#E5322D]">Features &amp; Capabilities</Link></li>
              <li><Link href="/how-it-works" className="hover:text-[#E5322D]">How It Works</Link></li>
              <li><Link href="/blog" className="hover:text-[#E5322D]">PDF Guides &amp; Tutorials</Link></li>
              <li><Link href="/faq" className="hover:text-[#E5322D]">Frequently Asked Questions</Link></li>
            </ul>
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-white">Company &amp; Trust</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link href="/about" className="hover:text-[#E5322D]">About {brand.appName}</Link></li>
              <li><Link href="/security" className="hover:text-[#E5322D]">Security Architecture</Link></li>
              <li><Link href="/privacy" className="hover:text-[#E5322D]">Privacy Policy</Link></li>
              <li><Link href="/terms" className="hover:text-[#E5322D]">Terms of Service</Link></li>
              <li><Link href="/contact" className="hover:text-[#E5322D]">Contact &amp; Support</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-4 border-t border-neutral-800 pt-6 text-xs text-neutral-400 sm:flex-row sm:items-center">
          <p>{brand.legalEntityName} &bull; Every PDF Tool You Need. All in One Place.</p>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/admin" className="hover:text-white">Admin</Link>
            <CookiePreferencesButton />
            <p>Contact: {brand.supportEmail}</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
