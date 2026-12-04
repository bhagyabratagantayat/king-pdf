import type { Metadata } from 'next';
import Link from 'next/link';
import { TOOL_CATALOGUE, TOOL_CATEGORIES } from '@pdf-platform/shared';
import { ArrowRight } from 'lucide-react';

export const metadata: Metadata = {
  title: 'All PDF Tools Online — Complete Directory of 33 Tools',
  description: 'Browse every KING PDF merge, split, compress, OCR, image/Office converter, editor, e-sign, security, and summarization tool cleanly by category.',
  alternates: { canonical: '/tools' },
};

export default function AllToolsDirectoryPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="max-w-3xl">
        <h1 className="text-3xl font-extrabold text-slate-900">All {TOOL_CATALOGUE.length} PDF Tools</h1>
        <p className="mt-2 text-base text-slate-600">
          Every workflow features tool-specific controls, independent output verification, and automatic file expiration.
        </p>
      </div>

      <div className="mt-10 space-y-12">
        {TOOL_CATEGORIES.map((cat) => {
          const items = TOOL_CATALOGUE.filter((t) => t.category === cat.slug);
          return (
            <section key={cat.slug} id={cat.slug} className="scroll-mt-24">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 pb-3">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">{cat.label}</h2>
                  <p className="text-sm text-slate-600">{cat.description}</p>
                </div>
                <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                  {items.length} tools
                </span>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((tool) => (
                  <Link
                    key={tool.slug}
                    href={`/tools/${tool.slug}`}
                    className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-blue-400 hover:shadow"
                  >
                    <div className="pr-3">
                      <h3 className="text-sm font-bold text-slate-900">{tool.name}</h3>
                      <p className="mt-1 text-xs text-slate-600">{tool.shortDescription}</p>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-blue-700" aria-hidden="true" />
                  </Link>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
