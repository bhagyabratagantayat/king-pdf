import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Terms & Conditions (Pre-Launch Draft)',
  description: 'Draft service terms, authorized document usage rules, electronic vs cryptographic signature disclosures, and AI accuracy notices.',
  alternates: { canonical: '/terms' },
};

export default function TermsPage() {
  return (
    <article className="mx-auto max-w-3xl space-y-6 px-4 py-12 text-sm leading-relaxed text-slate-700 sm:px-6 lg:px-8">
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs font-medium text-amber-950">
        Draft Legal Notice: Pre-deployment terms draft requiring qualified Indian &amp; target-jurisdiction legal review prior to commercial production launch.
      </div>
      <h1 className="text-3xl font-extrabold text-slate-900">Terms &amp; Conditions (Draft)</h1>
      <section>
        <h2 className="text-lg font-bold text-slate-900">1. Lawful Document Authorization</h2>
        <p className="mt-1">
          You must hold lawful rights or owner authorization to submit any document. Unlock PDF accepts valid user-supplied passwords only and never attempts brute-force password cracking.
        </p>
      </section>
      <section>
        <h2 className="text-lg font-bold text-slate-900">2. Technical Distinctions &amp; Disclosures</h2>
        <p className="mt-1">
          Visual signature overlays do not represent Certificate Authority PAdES cryptographic integrity or statutory Aadhaar eSign / DSC execution.
          Edit PDF adds non-destructive overlay annotations. AI summaries and automated translations must be verified against original sources before consequential reliance.
        </p>
      </section>
    </article>
  );
}
