import React from 'react';
import Link from 'next/link';
import { Lock, Clock, CheckCircle2, ArrowRight, Cpu, FileCheck2 } from 'lucide-react';
import { getBrandConfig } from '@pdf-platform/configuration';
import { BLOG_POSTS, TOOL_CATALOGUE } from '@pdf-platform/shared';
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
        logo: `${brand.siteUrl}/icon.svg`,
        email: brand.supportEmail,
      },
      {
        '@type': 'WebSite',
        name: brand.appName,
        url: brand.siteUrl,
        description:
          'Free online PDF tools for merging, splitting, compressing, converting Word/JPG/PNG/Excel, OCR, editing, signing, and redacting documents.',
      },
    ],
  };

  return (
    <div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(homeJsonLd) }} />

      {/* Hero Section — Original Blue & White Identity */}
      <section className="border-b border-blue-100 bg-gradient-to-b from-blue-50/90 via-white to-slate-50 px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <div className="mx-auto max-w-7xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-white px-3.5 py-1 text-xs font-semibold text-blue-800 shadow-sm">
            <span>{TOOL_CATALOGUE.length} Purpose-Built PDF Tools</span>
            <span aria-hidden="true">&bull;</span>
            <span>Guest Ready</span>
            <span aria-hidden="true">&bull;</span>
            <span>Verified Output Checks</span>
          </div>
          <h1 className="mx-auto mt-4 max-w-4xl text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
            Every essential PDF tool engineered for speed, clarity, and control
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base text-slate-600 sm:text-lg">
            {brand.appName} helps you merge, split, compress PDFs for strict portal size limits, convert JPG/PNG/Office
            files, run searchable OCR, sign, permanently redact, and summarize documents cleanly without forced signups.
          </p>
        </div>

        <div className="mx-auto mt-10 max-w-7xl">
          <HomeToolDirectory />
        </div>
      </section>

      {/* How It Works */}
      <section className="border-b border-slate-200 bg-white px-4 py-14 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-wider text-blue-700">Transparent File Lifecycle</p>
            <h2 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">Four verified steps from upload to deletion</h2>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                step: '01 / Upload',
                title: 'Magic-Byte Verified Upload',
                desc: 'Files transfer via resumable retryable uploads and are validated by real header bytes under random internal IDs.',
              },
              {
                step: '02 / Process',
                title: 'Isolated Sandbox Worker',
                desc: 'Each job executes inside an isolated temp directory with bounded CPU/timeout guards and live step progress.',
              },
              {
                step: '03 / Verify & Download',
                title: 'Signed Expiring Delivery',
                desc: 'Outputs undergo automated structural/text verification and unlock exclusively via short-lived HMAC signed URLs.',
              },
              {
                step: '04 / Delete',
                title: 'TTL Expiry or Delete Now',
                desc: 'Delete source inputs and outputs immediately on completion or let our retention sweep purge them automatically.',
              },
            ].map((item) => (
              <div key={item.step} className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
                <p className="text-xs font-bold text-blue-700">{item.step}</p>
                <h3 className="mt-2 text-base font-bold text-slate-900">{item.title}</h3>
                <p className="mt-2 text-sm text-slate-600">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Security & Architecture Summary */}
      <section className="border-b border-slate-200 bg-slate-50 px-4 py-14 sm:px-6 lg:px-8">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-8 lg:grid-cols-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-blue-700">Security & Honesty First</p>
            <h2 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">
              Clear engineering boundaries, never exaggerated promises
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              We distinguish visual overlay edits from original typesetting edits, clearly separate graphic appearance signatures from
              cryptographic PKCS#12 PAdES signatures, and never transmit confidential documents to external AI APIs without explicit disclosure and consent.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/security"
                className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
              >
                Read Security Architecture
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/how-it-works"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                How It Works
              </Link>
              <Link
                href="/features"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                Full Features
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {[
              { icon: Lock, title: 'Zero Document Text in DB', text: 'Database tables track metadata, digests, and retention custody—never PDF contents or document passwords.' },
              { icon: Clock, title: 'Configurable Auto-Purge', text: 'Retention sweeper removes expired uploads & generated artifacts on schedule plus instant manual deletion.' },
              { icon: Cpu, title: 'Local-First AI & OCR', text: 'Default summarization, translation, and OCR run privately inside local processing workers.' },
              { icon: FileCheck2, title: 'Verified Redactions', text: 'Redact PDF strips content inside target bounds and verifies zero matching text remains extractable.' },
            ].map((card) => (
              <div key={card.title} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <card.icon className="h-6 w-6 text-blue-700" aria-hidden="true" />
                <h3 className="mt-3 text-sm font-bold text-slate-900">{card.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{card.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Recent Guides Section for Organic Discovery & Internal Linking */}
      <section className="border-b border-slate-200 bg-white px-4 py-14 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-blue-700">Guides &amp; Documentation</p>
              <h2 className="mt-1 text-2xl font-bold text-slate-900">Practical PDF Guides from {brand.appName}</h2>
            </div>
            <Link href="/blog" className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:underline">
              Browse all guides <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            {BLOG_POSTS.map((post) => (
              <Link
                key={post.slug}
                href={`/blog/${post.slug}`}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50 p-5 transition hover:border-blue-400 hover:bg-white"
              >
                <div>
                  <span className="inline-block rounded-full bg-blue-100 px-2.5 py-0.5 text-[11px] font-semibold text-blue-800">
                    {post.category}
                  </span>
                  <h3 className="mt-3 text-sm font-bold leading-snug text-slate-900">{post.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">{post.summary}</p>
                </div>
                <span className="mt-4 text-xs font-semibold text-blue-700">Read guide &rarr;</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Platform FAQ */}
      <section className="bg-slate-50 px-4 py-14 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-4xl">
          <div className="text-center">
            <h2 className="text-2xl font-bold text-slate-900">Frequently Asked Questions</h2>
            <p className="mt-2 text-sm text-slate-600">
              See more answers across our{' '}
              <Link href="/faq" className="font-semibold text-blue-700 hover:underline">
                complete FAQ hub
              </Link>
              .
            </p>
          </div>
          <div className="mt-8 space-y-3">
            {[
              {
                q: 'Do I have to create an account to use PDF tools?',
                a: 'No. All guest workflows operate cleanly without forced registration. Creating an account unlocks optional preference syncing and recent job history.',
              },
              {
                q: 'How does the platform remain usable on slow or unstable 3G connections?',
                a: 'Heavy PDF canvas bundles lazy-load only when you open a file, uploads retry automatically with exponential backoff, and the PWA service worker caches static shell assets while excluding private files.',
              },
              {
                q: 'Is my redacted text genuinely removed from the PDF?',
                a: 'Yes. Unlike drawing a black shape over text, our Redact PDF tool erases target page areas, scrubs metadata/annotations, and verifies zero extractable characters remain inside redacted regions.',
              },
              {
                q: 'Does Unlock PDF crack forgotten passwords?',
                a: 'No. We never bypass strong encryption or attempt password cracking. Unlock PDF decrypts documents solely when you confirm authorization and provide the valid password.',
              },
            ].map((item) => (
              <details key={item.q} className="group rounded-xl border border-slate-200 bg-slate-50 p-4">
                <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-semibold text-slate-900">
                  <span>{item.q}</span>
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-blue-700" aria-hidden="true" />
                </summary>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
