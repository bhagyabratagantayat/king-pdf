import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, CheckCircle2, Info, ShieldCheck } from 'lucide-react';
import { getBrandConfig } from '@pdf-platform/configuration';
import { BLOG_POSTS, TOOL_BY_SLUG, TOOL_CATALOGUE } from '@pdf-platform/shared';
import { ToolWorkspace } from '../../../components/ToolWorkspace';

export function generateStaticParams() {
  return TOOL_CATALOGUE.map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const tool = TOOL_BY_SLUG[slug];
  if (!tool) return {};
  const brand = getBrandConfig();
  return {
    title: tool.metaTitle,
    description: tool.metaDescription,
    alternates: { canonical: `/tools/${tool.slug}` },
    openGraph: {
      title: `${tool.metaTitle} | ${brand.appName}`,
      description: tool.metaDescription,
      url: `${brand.siteUrl}/tools/${tool.slug}`,
    },
  };
}

export default async function ToolPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const tool = TOOL_BY_SLUG[slug];
  if (!tool) notFound();

  const brand = getBrandConfig();
  const related = tool.relatedSlugs.map((s) => TOOL_BY_SLUG[s]).filter(Boolean);
  const matchingGuides = BLOG_POSTS.filter((p) => p.relatedToolSlugs.includes(tool.slug));

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'SoftwareApplication',
        name: `${tool.name} — ${brand.appName}`,
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'Any (Web Browser)',
        url: `${brand.siteUrl}/tools/${tool.slug}`,
        description: tool.metaDescription,
        browserRequirements: 'Requires HTML5 Canvas and JavaScript',
        publisher: {
          '@type': 'Organization',
          name: brand.appName,
          url: brand.siteUrl,
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: brand.siteUrl },
          { '@type': 'ListItem', position: 2, name: tool.categoryLabel, item: `${brand.siteUrl}/tools#${tool.category}` },
          { '@type': 'ListItem', position: 3, name: tool.name, item: `${brand.siteUrl}/tools/${tool.slug}` },
        ],
      },
      {
        '@type': 'FAQPage',
        mainEntity: tool.faqs.map((f) => ({
          '@type': 'Question',
          name: f.question,
          acceptedAnswer: { '@type': 'Answer', text: f.answer },
        })),
      },
    ],
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
        <Link href="/" className="hover:text-blue-700">Home</Link>
        <span aria-hidden="true">/</span>
        <Link href={`/tools#${tool.category}`} className="hover:text-blue-700">{tool.categoryLabel}</Link>
        <span aria-hidden="true">/</span>
        <span className="font-semibold text-slate-900">{tool.name}</span>
      </nav>

      {/* Tool Header */}
      <header className="mb-8">
        <span className="inline-block rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800">
          {tool.categoryLabel}
        </span>
        <h1 className="mt-2.5 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">{tool.heroTitle}</h1>
        <p className="mt-2 text-base text-slate-600">{tool.heroSubtitle}</p>
      </header>

      {/* Interactive Processing Workspace */}
      <ToolWorkspace tool={tool} />

      {/* Technical Details, How-To, Limitations, Privacy, FAQ */}
      <div className="mt-14 grid grid-cols-1 gap-8 md:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-bold text-slate-900">How to Use {tool.name}</h2>
          <ol className="mt-4 space-y-3 text-sm text-slate-700">
            {tool.howToSteps.map((step, i) => (
              <li key={i} className="flex gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-700 text-xs font-bold text-white">
                  {i + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex items-start gap-2.5">
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" aria-hidden="true" />
            <div>
              <h2 className="text-lg font-bold text-slate-900">Capabilities &amp; Known Limitations</h2>
              <ul className="mt-2 list-disc space-y-1.5 pl-4 text-sm text-slate-700">
                {tool.limitations.map((lim, idx) => (
                  <li key={idx}>{lim}</li>
                ))}
              </ul>
            </div>
          </div>
          <div className="flex items-start gap-2.5 rounded-xl bg-blue-50/70 p-4">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" aria-hidden="true" />
            <div className="space-y-1 text-xs leading-relaxed text-slate-700">
              <p>
                <strong>Supported Formats:</strong> {tool.supportedFormatsNote}
              </p>
              <p>{tool.privacyNote}</p>
            </div>
          </div>
        </section>
      </div>

      {matchingGuides.length > 0 && (
        <section className="mt-8 rounded-2xl border border-blue-100 bg-blue-50/40 p-6">
          <h2 className="text-base font-bold text-slate-900">Helpful Guide for {tool.name}</h2>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {matchingGuides.map((g) => (
              <Link
                key={g.slug}
                href={`/blog/${g.slug}`}
                className="flex items-center justify-between rounded-xl border border-blue-200 bg-white p-4 text-sm font-semibold text-blue-800 hover:border-blue-400"
              >
                <span>{g.title}</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Tool FAQ */}
      <section className="mt-10 rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-bold text-slate-900">{tool.name} Questions &amp; Answers</h2>
        <div className="mt-4 space-y-3">
          {tool.faqs.map((f) => (
            <details key={f.question} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-semibold text-slate-900">
                <span>{f.question}</span>
                <CheckCircle2 className="h-4 w-4 shrink-0 text-blue-700" aria-hidden="true" />
              </summary>
              <p className="mt-2 text-sm text-slate-600">{f.answer}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Related Tools */}
      {related.length > 0 && (
        <section className="mt-10">
          <h2 className="text-lg font-bold text-slate-900">Related PDF Tools</h2>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((rt) => (
              <Link
                key={rt.slug}
                href={`/tools/${rt.slug}`}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 text-sm font-semibold text-slate-900 hover:border-blue-400 hover:text-blue-700"
              >
                <span>{rt.name}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
