import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, CheckCircle2, Info, Layers, ShieldCheck, Wrench } from 'lucide-react';
import { getBrandConfig } from '@pdf-platform/configuration';
import { BLOG_POSTS, TOOL_BY_SLUG, TOOL_CATALOGUE, type ToolDefinition } from '@pdf-platform/shared';
import { BrandEmblemIcon, ToolBadgeIcon } from '@pdf-platform/ui';
import { ToolWorkspace } from '../../../components/ToolWorkspace';

function getToolUseCasesAndTroubles(tool: ToolDefinition): { useCases: string[]; commonProblems: string[] } {
  switch (tool.category) {
    case 'organize':
      return {
        useCases: [
          'Combining statements, identity proofs, and annexures into a single clean submission packet.',
          'Separating multi-chapter manuals or invoices into individual recipient-ready PDFs.',
          'Cleaning up duplicate covers, rotated scans, or blank pages prior to printing or archiving.',
        ],
        commonProblems: [
          'Password-protected PDFs fail structural merging unless unlocked first via Unlock PDF with valid authorization.',
          'Mixed portrait and landscape page dimensions are preserved cleanly; use Crop PDF or Rotate PDF if uniform alignment is required.',
        ],
      };
    case 'optimize':
      return {
        useCases: [
          'Shrinking high-DPI scanned certificates and academic forms to meet strict 100KB, 200KB, or 500KB portal caps.',
          'Making camera-captured flat PDF scans searchable and selectable with Ctrl+F text lookup and screen readers.',
          'Salvaging partially truncated or malformed PDF cross-reference tables cleanly before sharing.',
        ],
        commonProblems: [
          'PDFs built strictly from dense compressed vector fonts have a natural size floor; resizing below that floor requires scan rasterization.',
          'Skewed or blurry low-light scans reduce OCR accuracy; straighten rotated sheets first with Rotate PDF.',
        ],
      };
    case 'convert-to':
    case 'convert-from':
      return {
        useCases: [
          'Preparing fixed-layout invoices, slides, and spreadsheets cleanly as non-editable PDF attachments.',
          'Converting multi-page reports back into editable DOCX chapters, PowerPoint slides, or CSV/Excel tables.',
          'Archiving long-term legal or compliance records into validated PDF/A-1b, 2b, or 3b containers.',
        ],
        commonProblems: [
          'Image-only PDFs exported to Word or Excel contain no extractable characters unless OCR fallback is enabled.',
          'Complex multi-column tables convert cleanly when grid alignment is crisp; review spreadsheet totals before financial reliance.',
        ],
      };
    case 'edit':
      return {
        useCases: [
          'Adding confidentiality diagonal watermarks, custom footers, or Bates/page numbering to contracts and briefs.',
          'Fixing sideways camera-scanned sheets by 90, 180, or 270 degrees and trimming wide printer margins.',
          'Filling interactive AcroForm tax, onboarding, and government application fields cleanly across mobile or desktop.',
        ],
        commonProblems: [
          'Overlay annotations and CropBox trimming hide edges visually; to permanently destroy confidential content use Redact PDF.',
          'Scanned forms drawn as flat images rather than AcroForm fields require adding overlay text annotations via Edit PDF.',
        ],
      };
    case 'security':
      return {
        useCases: [
          'Permanently stripping bank details, government ID numbers, and personal metadata before publishing public disclosures.',
          'Locking sensitive agreements with AES-256 open passwords or signing documents visually and with PKCS#12 certificates.',
          'Checking line-by-line legal or contract changes cleanly between two PDF revisions.',
        ],
        commonProblems: [
          'Drawing black rectangles in a normal PDF editor does not erase underlying text strings; only verified redaction removes text bytes.',
          'Owner permission flags require compliant viewers; always require an Open/User password for confidential encryption.',
        ],
      };
    case 'intelligence':
      return {
        useCases: [
          'Distilling lengthy research papers, tenders, and manuals into verbatim-cited key takeaways.',
          'Converting technical PDF specifications into structured Markdown for documentation repositories and developer workflows.',
          'Translating reports cleanly into multilingual Unicode output while keeping tables and section hierarchy readable.',
        ],
        commonProblems: [
          'Scanned image PDFs require OCR text extraction before summarization, translation, or Markdown export can index sentences.',
          'Automated summaries and machine translations must be verified against source pages for binding legal or clinical figures.',
        ],
      };
  }
}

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
      images: [
        {
          url: '/og-image.png',
          width: 1200,
          height: 630,
          alt: `${tool.name} — King PDF - Online PDF Tools Platform`,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${tool.metaTitle} | ${brand.appName}`,
      description: tool.metaDescription,
      images: ['/og-image.png'],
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
  const { useCases, commonProblems } = getToolUseCasesAndTroubles(tool);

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
          logo: `${brand.siteUrl}/brand/king-pdf-logo.png`,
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
    <div className="bg-white">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      {/* Top Tool Hero Header */}
      <div className="border-b border-[#EAEAEA] bg-[#F7F7F7]">
        <div className="mx-auto max-w-5xl px-4 py-7 sm:px-6 lg:px-8">
          {/* Breadcrumbs */}
          <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-[#666666]">
            <Link href="/" className="font-medium hover:text-[#E5322D]">Home</Link>
            <span aria-hidden="true">/</span>
            <Link href={`/tools#${tool.category}`} className="font-medium hover:text-[#E5322D]">{tool.categoryLabel}</Link>
            <span aria-hidden="true">/</span>
            <span className="font-bold text-[#171717]">{tool.name}</span>
          </nav>

          {/* Branded Tool Intro Header */}
          <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3.5">
              <ToolBadgeIcon tool={tool} size="lg" />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#EAEAEA] bg-white px-3 py-0.5 text-xs font-bold text-[#171717]">
                    <BrandEmblemIcon size={16} />
                    <span>{tool.categoryLabel}</span>
                  </span>
                  <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-bold text-[#E5322D]">
                    {tool.acceptedExtensions.join(', ').toUpperCase()} &bull; Max {tool.maxFiles} file{tool.maxFiles > 1 ? 's' : ''}
                  </span>
                </div>
                <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-[#171717] sm:text-4xl">{tool.heroTitle}</h1>
                <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#666666] sm:text-base">{tool.heroSubtitle}</p>
              </div>
            </div>
          </header>
        </div>
      </div>

      {/* Main Tool Workspace + Educational SEO Details */}
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        <ToolWorkspace tool={tool} />

        {/* Instructions & Technical Capabilities */}
        <div className="mt-14 grid grid-cols-1 gap-6 md:grid-cols-2">
          <section className="rounded-2xl border border-[#EAEAEA] bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-[#171717]">How to Use {tool.name}</h2>
            <ol className="mt-4 space-y-3 text-sm text-[#171717]">
              {tool.howToSteps.map((step, i) => (
                <li key={i} className="flex gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#E5322D] text-xs font-bold text-white">
                    {i + 1}
                  </span>
                  <span className="leading-relaxed text-[#666666]">{step}</span>
                </li>
              ))}
            </ol>
          </section>

          <section className="space-y-4 rounded-2xl border border-[#EAEAEA] bg-white p-6 shadow-sm">
            <div className="flex items-start gap-2.5">
              <Info className="mt-0.5 h-5 w-5 shrink-0 text-[#E5322D]" aria-hidden="true" />
              <div>
                <h2 className="text-lg font-bold text-[#171717]">Capabilities &amp; Known Limitations</h2>
                <ul className="mt-2 list-disc space-y-1.5 pl-4 text-sm text-[#666666]">
                  {tool.limitations.map((lim, idx) => (
                    <li key={idx}>{lim}</li>
                  ))}
                </ul>
              </div>
            </div>
            <div className="flex items-start gap-2.5 rounded-xl border border-[#EAEAEA] bg-[#F7F7F7] p-4">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#E5322D]" aria-hidden="true" />
              <div className="space-y-1 text-xs leading-relaxed text-[#666666]">
                <p>
                  <strong className="text-[#171717]">Supported Formats:</strong> {tool.supportedFormatsNote}
                </p>
                <p>{tool.privacyNote}</p>
              </div>
            </div>
          </section>
        </div>

        {/* Practical Use Cases & Common Problems Resolved */}
        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
          <section className="rounded-2xl border border-[#EAEAEA] bg-[#F7F7F7] p-6">
            <div className="flex items-center gap-2">
              <Layers className="h-5 w-5 text-[#E5322D]" aria-hidden="true" />
              <h2 className="text-base font-bold text-[#171717]">Practical Use Cases for {tool.name}</h2>
            </div>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-[#666666]">
              {useCases.map((uc) => (
                <li key={uc}>{uc}</li>
              ))}
            </ul>
          </section>

          <section className="rounded-2xl border border-[#EAEAEA] bg-[#F7F7F7] p-6">
            <div className="flex items-center gap-2">
              <Wrench className="h-5 w-5 text-[#171717]" aria-hidden="true" />
              <h2 className="text-base font-bold text-[#171717]">Common Document Issues &amp; Tips</h2>
            </div>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-[#666666]">
              {commonProblems.map((cp) => (
                <li key={cp}>{cp}</li>
              ))}
            </ul>
          </section>
        </div>

        {matchingGuides.length > 0 && (
          <section className="mt-8 rounded-2xl border border-red-200 bg-red-50/50 p-6">
            <h2 className="text-base font-bold text-[#171717]">Helpful Technical Guide for {tool.name}</h2>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {matchingGuides.map((g) => (
                <Link
                  key={g.slug}
                  href={`/blog/${g.slug}`}
                  className="flex items-center justify-between rounded-xl border border-[#EAEAEA] bg-white p-4 text-sm font-bold text-[#171717] transition hover:border-[#E5322D] hover:text-[#E5322D]"
                >
                  <span>{g.title}</span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#E5322D]" aria-hidden="true" />
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Tool FAQ */}
        <section className="mt-10 rounded-2xl border border-[#EAEAEA] bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-[#171717]">{tool.name} Questions &amp; Answers</h2>
          <div className="mt-4 space-y-3">
            {tool.faqs.map((f) => (
              <details key={f.question} className="rounded-xl border border-[#EAEAEA] bg-[#F7F7F7] p-4">
                <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-bold text-[#171717]">
                  <span>{f.question}</span>
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#E5322D]" aria-hidden="true" />
                </summary>
                <p className="mt-2 text-sm leading-relaxed text-[#666666]">{f.answer}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Related Tools */}
        {related.length > 0 && (
          <section className="mt-10">
            <h2 className="text-lg font-bold text-[#171717]">Related PDF Tools</h2>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {related.map((rt) => (
                <Link
                  key={rt.slug}
                  href={`/tools/${rt.slug}`}
                  className="group flex items-center justify-between gap-2 rounded-xl border border-[#EAEAEA] bg-white p-4 text-sm font-bold text-[#171717] shadow-sm transition hover:border-[#E5322D] hover:text-[#E5322D]"
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <ToolBadgeIcon tool={rt} size="xs" />
                    <span className="truncate">{rt.name}</span>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#E5322D]" aria-hidden="true" />
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
