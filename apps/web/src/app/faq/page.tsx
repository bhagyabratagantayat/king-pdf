import type { Metadata } from 'next';
import Link from 'next/link';
import { CheckCircle2 } from 'lucide-react';
import { GLOBAL_FAQS } from '@pdf-platform/shared';
import { getBrandConfig } from '@pdf-platform/configuration';

const brand = getBrandConfig();

export const metadata: Metadata = {
  title: 'Frequently Asked Questions — KING PDF Help Center',
  description: 'Answers about free PDF workflows, compressing PDFs to 100KB/200KB, file retention, OCR accuracy, signatures, and password handling.',
  alternates: { canonical: '/faq' },
};

export default function FaqPage() {
  const flatFaqs = GLOBAL_FAQS.flatMap((c) => c.items);
  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: flatFaqs.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: { '@type': 'Answer', text: item.answer },
    })),
  };

  return (
    <div className="mx-auto max-w-4xl space-y-10 px-4 py-12 sm:px-6 lg:px-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }} />

      <header>
        <p className="text-xs font-bold uppercase tracking-wider text-blue-700">{brand.appName} Documentation</p>
        <h1 className="mt-2 text-3xl font-extrabold text-slate-900 sm:text-4xl">Frequently Asked Questions</h1>
        <p className="mt-3 text-base text-slate-600">
          Clear technical answers covering capabilities, boundaries, compression size targets, privacy guarantees, and mobile browser support.
        </p>
      </header>

      <div className="space-y-8">
        {GLOBAL_FAQS.map((group) => (
          <section key={group.category} className="space-y-3">
            <h2 className="text-xl font-bold text-slate-900">{group.category}</h2>
            <div className="space-y-3">
              {group.items.map((item) => (
                <details key={item.question} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm" open>
                  <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-semibold text-slate-900">
                    <span>{item.question}</span>
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-blue-700" aria-hidden="true" />
                  </summary>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{item.answer}</p>
                </details>
              ))}
            </div>
          </section>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-700">
        Need further help or want to inspect security boundaries? Visit our{' '}
        <Link href="/security" className="font-semibold text-blue-700 hover:underline">
          Security page
        </Link>{' '}
        or{' '}
        <Link href="/contact" className="font-semibold text-blue-700 hover:underline">
          Contact page
        </Link>
        .
      </div>
    </div>
  );
}
