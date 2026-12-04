import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, Cpu, ShieldCheck, Smartphone, WifiOff } from 'lucide-react';
import { TOOL_CATALOGUE, TOOL_CATEGORIES } from '@pdf-platform/shared';
import { getBrandConfig } from '@pdf-platform/configuration';

const brand = getBrandConfig();

export const metadata: Metadata = {
  title: 'Features & PDF Processing Architecture',
  description: `Explore all ${TOOL_CATALOGUE.length} KING PDF tools, adaptive KB compression, Indian OCR languages, offline browser mode, and security guarantees.`,
  alternates: { canonical: '/features' },
};

export default function FeaturesPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-12 px-4 py-12 sm:px-6 lg:px-8">
      <header className="max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-wider text-[#E5322D]">{brand.appName} Platform Capabilities</p>
        <h1 className="mt-2 text-3xl font-extrabold text-[#171717] sm:text-4xl">
          Purpose-Built PDF Engineering Across {TOOL_CATALOGUE.length} Specialized Tools
        </h1>
        <p className="mt-3 text-base text-slate-600">
          Every workflow in {brand.appName} distinguishes real binary processing, transparent technical limits, mobile ergonomics, and strict security controls.
        </p>
      </header>

      <section className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
        {[
          {
            icon: Smartphone,
            title: 'Desktop & Mobile First',
            desc: 'Responsive workspace tested on desktop 1280/1440 and mobile 375/390/667 portrait & landscape viewports without horizontal scroll.',
          },
          {
            icon: WifiOff,
            title: 'Slow 3G & Browser Fallback',
            desc: 'Lazy-loaded PDF.js canvas rendering, retryable uploads, plus local browser execution for core PDF/image tools.',
          },
          {
            icon: Cpu,
            title: 'Verified Engine Outputs',
            desc: 'Automated structure, magic-byte, redaction text-erasure, and PAdES certificate ByteRange checks run before download.',
          },
          {
            icon: ShieldCheck,
            title: 'Zero Forced Signups',
            desc: 'All tools execute seamlessly in guest mode with automatic TTL purge or instant manual deletion.',
          },
        ].map((item) => (
          <div key={item.title} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <item.icon className="h-6 w-6 text-[#E5322D]" aria-hidden="true" />
            <h2 className="mt-3 text-base font-bold text-slate-900">{item.title}</h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">{item.desc}</p>
          </div>
        ))}
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-bold text-slate-900">Complete Capability Breakdown by Category</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {TOOL_CATEGORIES.map((cat) => {
            const catTools = TOOL_CATALOGUE.filter((t) => t.category === cat.slug);
            return (
              <div key={cat.slug} className="rounded-2xl border border-slate-200 bg-white p-6">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold text-slate-900">{cat.label}</h3>
                  <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-bold text-[#E5322D]">{catTools.length} tools</span>
                </div>
                <p className="mt-1 text-xs text-slate-600">{cat.description}</p>
                <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {catTools.map((t) => (
                    <li key={t.slug}>
                      <Link href={`/tools/${t.slug}`} className="inline-flex items-center gap-1.5 text-sm font-medium text-[#171717] hover:text-[#E5322D] hover:underline">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                        <span>{t.name}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      <div className="flex flex-wrap gap-3">
        <Link href="/tools" className="inline-flex items-center gap-2 rounded-xl bg-[#E5322D] px-5 py-3 text-sm font-bold text-white hover:bg-[#C92520]">
          Open All {TOOL_CATALOGUE.length} Tools <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
        <Link href="/how-it-works" className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-100">
          Read How Processing Works
        </Link>
      </div>
    </div>
  );
}
