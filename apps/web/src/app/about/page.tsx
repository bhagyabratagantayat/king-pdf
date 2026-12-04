import type { Metadata } from 'next';
import Link from 'next/link';
import { getBrandConfig } from '@pdf-platform/configuration';
import { TOOL_CATALOGUE } from '@pdf-platform/shared';

const brand = getBrandConfig();

export const metadata: Metadata = {
  title: 'About KING PDF — Independent Online PDF Engineering',
  description: 'Learn about KING PDF, our commitment to fast browser & server PDF tools, transparent technical limits, and zero deceptive practices.',
  alternates: { canonical: '/about' },
};

export default function AboutPage() {
  return (
    <article className="mx-auto max-w-3xl space-y-6 px-4 py-12 text-sm leading-relaxed text-slate-700 sm:px-6 lg:px-8">
      <header>
        <p className="text-xs font-bold uppercase tracking-wider text-blue-700">About Us</p>
        <h1 className="mt-2 text-3xl font-extrabold text-slate-900 sm:text-4xl">About {brand.appName}</h1>
      </header>

      <p>
        <strong>{brand.appName}</strong> is an independent online PDF software platform built to handle everyday document tasks cleanly across desktop,
        Android, tablet, and iOS browsers—starting with India and expanding cleanly for international English-language workflows.
      </p>

      <section>
        <h2 className="text-lg font-bold text-slate-900">Engineering Principles</h2>
        <ul className="mt-2 list-disc space-y-2 pl-5">
          <li>
            <strong>Honest capabilities:</strong> Visual signature overlays are labeled separately from PKCS#12 cryptographic PAdES signatures, overlay annotations never claim full original typesetting edits, and encrypted PDFs require authorized passwords rather than brute-force cracking.
          </li>
          <li>
            <strong>Permissive, commercially compliant stack:</strong> Built on Next.js, TypeScript, MIT/Apache-2.0 client libraries, and audited open-source server engines documented cleanly in our technical architecture.
          </li>
          <li>
            <strong>Accessible &amp; fast without signup friction:</strong> All {TOOL_CATALOGUE.length} tools load cleanly over slower connections without blocking core utility behind mandatory login walls.
          </li>
        </ul>
      </section>

      <div className="flex flex-wrap gap-3 pt-2">
        <Link href="/tools" className="rounded-xl bg-blue-700 px-4 py-2.5 font-semibold text-white hover:bg-blue-800">
          Explore All {TOOL_CATALOGUE.length} Tools
        </Link>
        <Link href="/features" className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 font-semibold text-slate-700 hover:bg-slate-100">
          Platform Features
        </Link>
        <Link href="/contact" className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 font-semibold text-slate-700 hover:bg-slate-100">
          Contact Support
        </Link>
      </div>
    </article>
  );
}
