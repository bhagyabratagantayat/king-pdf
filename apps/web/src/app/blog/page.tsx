import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, BookOpen } from 'lucide-react';
import { BLOG_POSTS } from '@pdf-platform/shared';
import { getBrandConfig } from '@pdf-platform/configuration';

const brand = getBrandConfig();

export const metadata: Metadata = {
  title: 'PDF Guides, Tutorials & Technical Articles',
  description: 'Step-by-step technical guides on reducing PDF size to 100KB/200KB, searchable OCR, permanent redaction, and digital PDF signatures.',
  alternates: { canonical: '/blog' },
};

export default function BlogIndexPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-10 px-4 py-12 sm:px-6 lg:px-8">
      <header className="max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-wider text-blue-700">{brand.appName} Guides</p>
        <h1 className="mt-2 text-3xl font-extrabold text-slate-900 sm:text-4xl">PDF Workflow Guides &amp; Technical Tutorials</h1>
        <p className="mt-3 text-base text-slate-600">
          Accurate, practical explanations of how PDF compression, OCR layers, permanent redaction, and digital certificates behave in the real world.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {BLOG_POSTS.map((post) => (
          <article key={post.slug} className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-blue-400">
            <div>
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span className="rounded-full bg-blue-50 px-2.5 py-0.5 font-semibold text-blue-800">{post.category}</span>
                <span>{post.readingMinutes} min read</span>
              </div>
              <h2 className="mt-3 text-lg font-bold text-slate-900">
                <Link href={`/blog/${post.slug}`} className="hover:text-blue-700">
                  {post.title}
                </Link>
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{post.summary}</p>
            </div>
            <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" /> Updated {post.updatedAt}
              </span>
              <Link href={`/blog/${post.slug}`} className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline">
                Read article <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
