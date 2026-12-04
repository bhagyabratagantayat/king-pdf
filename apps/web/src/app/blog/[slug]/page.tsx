import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { BLOG_POSTS, TOOL_BY_SLUG } from '@pdf-platform/shared';
import { getBrandConfig } from '@pdf-platform/configuration';

export function generateStaticParams() {
  return BLOG_POSTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const post = BLOG_POSTS.find((p) => p.slug === slug);
  if (!post) return {};
  const brand = getBrandConfig();
  return {
    title: post.metaTitle,
    description: post.metaDescription,
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: {
      type: 'article',
      title: post.metaTitle,
      description: post.metaDescription,
      url: `${brand.siteUrl}/blog/${post.slug}`,
      publishedTime: post.publishedAt,
      modifiedTime: post.updatedAt,
    },
  };
}

export default async function BlogArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = BLOG_POSTS.find((p) => p.slug === slug);
  if (!post) notFound();

  const brand = getBrandConfig();
  const relatedTools = post.relatedToolSlugs.map((s) => TOOL_BY_SLUG[s]).filter(Boolean);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Article',
        headline: post.title,
        description: post.metaDescription,
        datePublished: post.publishedAt,
        dateModified: post.updatedAt,
        author: { '@type': 'Organization', name: brand.appName },
        publisher: { '@type': 'Organization', name: brand.appName, url: brand.siteUrl },
        mainEntityOfPage: `${brand.siteUrl}/blog/${post.slug}`,
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: brand.siteUrl },
          { '@type': 'ListItem', position: 2, name: 'Guides', item: `${brand.siteUrl}/blog` },
          { '@type': 'ListItem', position: 3, name: post.title, item: `${brand.siteUrl}/blog/${post.slug}` },
        ],
      },
    ],
  };

  return (
    <article className="mx-auto max-w-3xl space-y-8 px-4 py-12 sm:px-6 lg:px-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
        <Link href="/" className="hover:text-blue-700">Home</Link>
        <span aria-hidden="true">/</span>
        <Link href="/blog" className="hover:text-blue-700">Guides</Link>
        <span aria-hidden="true">/</span>
        <span className="font-semibold text-slate-900">{post.category}</span>
      </nav>

      <header>
        <div className="flex items-center gap-3 text-xs text-slate-500">
          <span className="rounded-full bg-blue-50 px-2.5 py-0.5 font-semibold text-blue-800">{post.category}</span>
          <span>Published {post.publishedAt}</span>
          <span>&bull; {post.readingMinutes} min read</span>
        </div>
        <h1 className="mt-3 text-3xl font-extrabold leading-tight text-slate-900 sm:text-4xl">{post.title}</h1>
        <p className="mt-3 text-base leading-relaxed text-slate-600">{post.summary}</p>
      </header>

      <div className="space-y-8">
        {post.sections.map((sec) => (
          <section key={sec.heading} className="space-y-3">
            <h2 className="text-xl font-bold text-slate-900">{sec.heading}</h2>
            {sec.paragraphs.map((p, i) => (
              <p key={i} className="text-sm leading-relaxed text-slate-700">
                {p}
              </p>
            ))}
            {sec.bullets && (
              <ul className="list-disc space-y-2 pl-5 text-sm text-slate-700">
                {sec.bullets.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>

      {relatedTools.length > 0 && (
        <section className="rounded-2xl border border-blue-200 bg-blue-50/60 p-6">
          <h2 className="text-base font-bold text-slate-900">Try Recommended Tools in {brand.appName}</h2>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {relatedTools.map((rt) => (
              <Link
                key={rt.slug}
                href={`/tools/${rt.slug}`}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 text-sm font-semibold text-slate-900 hover:border-blue-400 hover:text-blue-700"
              >
                <span>{rt.name}</span>
                <ArrowRight className="h-4 w-4 text-blue-700" aria-hidden="true" />
              </Link>
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
