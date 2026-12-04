import type { Metadata } from 'next';
import Link from 'next/link';
import { TOOL_CATALOGUE, TOOL_CATEGORIES } from '@pdf-platform/shared';
import { BrandEmblemIcon, ToolBadgeIcon } from '@pdf-platform/ui';
import { ArrowRight } from 'lucide-react';

export const metadata: Metadata = {
  title: 'All PDF Tools Online — Complete Directory of 33 Tools',
  description: 'Browse every KING PDF merge, split, compress, OCR, image/Office converter, editor, e-sign, security, and summarization tool cleanly by category.',
  alternates: { canonical: '/tools' },
};

export default function AllToolsDirectoryPage() {
  return (
    <div className="bg-white">
      <div className="border-b border-[#EAEAEA] bg-[#F7F7F7]">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <BrandEmblemIcon size={28} />
            <span className="text-xs font-bold uppercase tracking-wider text-[#E5322D]">KING PDF Suite</span>
          </div>
          <h1 className="mt-2 text-3xl font-extrabold text-[#171717]">All {TOOL_CATALOGUE.length} PDF Tools</h1>
          <p className="mt-2 max-w-3xl text-base text-[#666666]">
            Every workflow features tool-specific controls, independent output verification, and automatic file expiration across mobile and desktop.
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="space-y-12">
          {TOOL_CATEGORIES.map((cat) => {
            const items = TOOL_CATALOGUE.filter((t) => t.category === cat.slug);
            return (
              <section key={cat.slug} id={cat.slug} className="scroll-mt-24">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#EAEAEA] pb-3">
                  <div>
                    <h2 className="text-xl font-bold text-[#171717]">{cat.label}</h2>
                    <p className="text-sm text-[#666666]">{cat.description}</p>
                  </div>
                  <span className="rounded-full border border-red-200 bg-red-50 px-3 py-1 text-xs font-bold text-[#E5322D]">
                    {items.length} tools
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {items.map((tool) => (
                    <Link
                      key={tool.slug}
                      href={`/tools/${tool.slug}`}
                      className="group flex items-center justify-between gap-3 rounded-xl border border-[#EAEAEA] bg-white p-4 shadow-sm transition hover:border-[#E5322D] hover:shadow-md"
                    >
                      <div className="flex items-start gap-3">
                        <ToolBadgeIcon tool={tool} size="sm" />
                        <div>
                          <h3 className="text-sm font-bold text-[#171717] group-hover:text-[#E5322D]">{tool.name}</h3>
                          <p className="mt-1 text-xs text-[#666666]">{tool.shortDescription}</p>
                        </div>
                      </div>
                      <ArrowRight className="h-4 w-4 shrink-0 text-[#E5322D]" aria-hidden="true" />
                    </Link>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
