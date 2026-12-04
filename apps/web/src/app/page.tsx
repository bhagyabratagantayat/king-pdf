import React from 'react';
import Link from 'next/link';
import { Lock, Clock, CheckCircle2, ArrowRight, Cpu, FileCheck2 } from 'lucide-react';
import { getBrandConfig } from '@pdf-platform/configuration';
import { BLOG_POSTS, TOOL_CATALOGUE, TOOL_CATEGORIES } from '@pdf-platform/shared';
import { BrandEmblemIcon } from '@pdf-platform/ui';
import { HomeToolDirectory } from '../components/HomeToolDirectory';

export default function HomePage() {
  const brand = getBrandConfig();

  const homeJsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        name: brand.appName,
        url: brand.siteUrl,
        logo: `${brand.siteUrl}/brand/king-pdf-logo.png`,
        email: brand.supportEmail,
      },
      {
        '@type': 'WebSite',
        name: brand.appName,
        url: brand.siteUrl,
        description:
          'Merge, split, compress, convert, edit and protect your PDF files with KING PDF. Simple, fast and accessible from any device.',
      },
    ],
  };

  return (
    <div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(homeJsonLd) }} />

      {/* Hero Section — KING PDF White, Surface #F7F7F7, Ink #171717, Red #E5322D */}
      <section className="border-b border-[#EAEAEA] bg-[#F7F7F7] px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        <div className="mx-auto max-w-7xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#EAEAEA] bg-white px-3.5 py-1 text-xs font-bold text-[#171717] shadow-sm">
            <BrandEmblemIcon size={20} />
            <span>{TOOL_CATALOGUE.length} Verified PDF Tools</span>
            <span aria-hidden="true" className="text-[#E5322D]">&bull;</span>
            <span>Guest Ready</span>
            <span aria-hidden="true" className="text-[#E5322D]">&bull;</span>
            <span>Mobile &amp; Desktop</span>
          </div>
          <h1 className="mx-auto mt-4 max-w-4xl text-3xl font-extrabold tracking-tight text-[#171717] sm:text-5xl">
            Every PDF Tool You Need. All in One Place.
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-[#666666] sm:text-lg">
            Merge, split, compress, convert, edit and protect your PDF files with {brand.appName}. Simple, fast and
            accessible from any device.
          </p>
        </div>

        <div className="mx-auto mt-8 max-w-7xl">
          <HomeToolDirectory />
        </div>
      </section>

      {/* Crawl & Quick-Browse by Tool Category */}
      <section className="border-b border-[#EAEAEA] bg-white px-4 py-12 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-wider text-[#E5322D]">Complete PDF Suites</p>
              <h2 className="mt-1 text-2xl font-bold text-[#171717] sm:text-3xl">Explore All {TOOL_CATALOGUE.length} Tools by Category</h2>
            </div>
            <Link href="/tools" className="inline-flex items-center gap-1.5 text-sm font-bold text-[#E5322D] hover:underline">
              Open Full Directory <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {TOOL_CATEGORIES.map((cat) => {
              const items = TOOL_CATALOGUE.filter((t) => t.category === cat.slug);
              return (
                <div key={cat.slug} className="rounded-xl border border-[#EAEAEA] bg-[#F7F7F7] p-5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#171717]">{cat.label}</h3>
                    <span className="rounded-full border border-[#EAEAEA] bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#E5322D]">
                      {items.length}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-[#666666]">{cat.description}</p>
                  <ul className="mt-3 space-y-1">
                    {items.map((tool) => (
                      <li key={tool.slug}>
                        <Link
                          href={`/tools/${tool.slug}`}
                          className="text-xs font-semibold text-[#171717] hover:text-[#E5322D] hover:underline"
                        >
                          {tool.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="border-b border-[#EAEAEA] bg-[#F7F7F7] px-4 py-14 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-wider text-[#E5322D]">Transparent File Lifecycle</p>
            <h2 className="mt-1 text-2xl font-bold text-[#171717] sm:text-3xl">Four verified steps from upload to deletion</h2>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                step: '01 / Upload',
                title: 'Magic-Byte Verified Upload',
                desc: 'Files transfer via retryable uploads and validate true file signatures rather than file suffixes alone.',
              },
              {
                step: '02 / Process',
                title: 'Client or Isolated Worker',
                desc: 'Core operations execute in your browser; OCR, Office conversions, signing, and redaction run in isolated workspaces.',
              },
              {
                step: '03 / Verify & Download',
                title: 'Verified Structure Output',
                desc: 'Generated PDFs, DOCX, XLSX, Markdown, and ZIP outputs undergo automated integrity checks before download.',
              },
              {
                step: '04 / Delete',
                title: 'TTL Expiry or Delete Now',
                desc: 'Clear browser state or click Delete Files Now immediately while server retention sweeps expire uploads on schedule.',
              },
            ].map((item) => (
              <div key={item.step} className="rounded-xl border border-[#EAEAEA] bg-white p-5 shadow-sm">
                <p className="text-xs font-bold text-[#E5322D]">{item.step}</p>
                <h3 className="mt-2 text-base font-bold text-[#171717]">{item.title}</h3>
                <p className="mt-2 text-sm text-[#666666]">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Security & Privacy Information */}
      <section className="border-b border-[#EAEAEA] bg-white px-4 py-14 sm:px-6 lg:px-8">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-8 lg:grid-cols-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#E5322D]">Security &amp; Privacy Architecture</p>
            <h2 className="mt-1 text-2xl font-bold text-[#171717] sm:text-3xl">
              Built for document confidentiality and honest engineering boundaries
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#666666]">
              {brand.appName} clearly distinguishes visual annotation overlays from native typesetting edits, separates
              graphic signature marks from cryptographic PKCS#12 PAdES signatures, and masks PDF uploads, previews,
              filenames, and passwords from analytics recordings.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/security"
                className="inline-flex items-center gap-2 rounded-xl bg-[#E5322D] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#C92520]"
              >
                Read Security Architecture
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/how-it-works"
                className="inline-flex items-center gap-2 rounded-xl border border-[#EAEAEA] bg-white px-4 py-2.5 text-sm font-semibold text-[#171717] hover:bg-[#F7F7F7]"
              >
                How It Works
              </Link>
              <Link
                href="/features"
                className="inline-flex items-center gap-2 rounded-xl border border-[#EAEAEA] bg-white px-4 py-2.5 text-sm font-semibold text-[#171717] hover:bg-[#F7F7F7]"
              >
                Full Features
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {[
              { icon: Lock, title: 'Zero Document Text in DB', text: 'Database records store timestamps, byte sizes, and SHA-256 digests—never PDF contents or document passwords.' },
              { icon: Clock, title: 'Configurable Auto-Purge', text: 'Scheduled retention sweeps remove expired uploads & generated outputs automatically plus one-click immediate removal.' },
              { icon: Cpu, title: 'Local-First AI & OCR', text: 'Default summarization, offline neural translation, and OCR stay inside isolated platform execution environments.' },
              { icon: FileCheck2, title: 'Verified Redactions', text: 'Redact PDF strips targeted text objects and verifies zero matching characters remain extractable.' },
            ].map((card) => (
              <div key={card.title} className="rounded-xl border border-[#EAEAEA] bg-[#F7F7F7] p-5">
                <card.icon className="h-6 w-6 text-[#E5322D]" aria-hidden="true" />
                <h3 className="mt-3 text-sm font-bold text-[#171717]">{card.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-[#666666]">{card.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Practical PDF Guides */}
      <section className="border-b border-[#EAEAEA] bg-[#F7F7F7] px-4 py-14 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#E5322D]">Guides &amp; Tutorials</p>
              <h2 className="mt-1 text-2xl font-bold text-[#171717]">Practical PDF Guides from {brand.appName}</h2>
            </div>
            <Link href="/blog" className="inline-flex items-center gap-1.5 text-sm font-bold text-[#E5322D] hover:underline">
              Browse all guides <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            {BLOG_POSTS.map((post) => (
              <Link
                key={post.slug}
                href={`/blog/${post.slug}`}
                className="flex flex-col justify-between rounded-xl border border-[#EAEAEA] bg-white p-5 shadow-sm transition hover:border-[#E5322D]"
              >
                <div>
                  <span className="inline-block rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-bold text-[#E5322D]">
                    {post.category}
                  </span>
                  <h3 className="mt-3 text-sm font-bold leading-snug text-[#171717]">{post.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#666666]">{post.summary}</p>
                </div>
                <span className="mt-4 text-xs font-bold text-[#E5322D]">Read guide &rarr;</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Frequently Asked Questions */}
      <section className="bg-white px-4 py-14 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-4xl">
          <div className="text-center">
            <h2 className="text-2xl font-bold text-[#171717]">Frequently Asked Questions</h2>
            <p className="mt-2 text-sm text-[#666666]">
              Read detailed documentation across our{' '}
              <Link href="/faq" className="font-bold text-[#E5322D] hover:underline">
                complete FAQ center
              </Link>
              .
            </p>
          </div>
          <div className="mt-8 space-y-3">
            {[
              {
                q: 'Do I have to create an account to use PDF tools?',
                a: 'No. Guest workflows operate directly without mandatory registration. Optional accounts support saved defaults and job history when a server API backend is connected.',
              },
              {
                q: 'How does KING PDF stay fast on mobile and 3G connections?',
                a: 'Heavy PDF canvas and browser processing libraries lazy-load only when you select a file, uploads use automatic retry backoff, and core shell assets cache cleanly via service worker.',
              },
              {
                q: 'Is my redacted text genuinely removed from the PDF?',
                a: 'Yes. Redact PDF strips underlying page content inside target areas, scrubs hidden annotations and metadata, and checks that no matching text remains extractable.',
              },
              {
                q: 'Does Unlock PDF crack forgotten passwords?',
                a: 'No. Unlock PDF decrypts protected documents strictly when you confirm lawful authorization and enter the valid password.',
              },
            ].map((item) => (
              <details key={item.q} className="group rounded-xl border border-[#EAEAEA] bg-[#F7F7F7] p-4">
                <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-bold text-[#171717]">
                  <span>{item.q}</span>
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#E5322D]" aria-hidden="true" />
                </summary>
                <p className="mt-2.5 text-sm leading-relaxed text-[#666666]">{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
