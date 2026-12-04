import type { Metadata } from 'next';
import Link from 'next/link';
import { Mail, ShieldAlert, Wrench } from 'lucide-react';
import { getBrandConfig } from '@pdf-platform/configuration';

const brand = getBrandConfig();

export const metadata: Metadata = {
  title: 'Contact KING PDF — Support & Security Reporting',
  description: 'Reach KING PDF support for bug reports, feature inquiries, compliance questions, and responsible security disclosures.',
  alternates: { canonical: '/contact' },
};

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-8 px-4 py-12 sm:px-6 lg:px-8">
      <header>
        <p className="text-xs font-bold uppercase tracking-wider text-blue-700">Support &amp; Security</p>
        <h1 className="mt-2 text-3xl font-extrabold text-slate-900 sm:text-4xl">Contact {brand.appName}</h1>
        <p className="mt-3 text-base text-slate-600">
          Report a PDF formatting edge case, check tool capabilities, or report a security issue directly.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <Mail className="h-6 w-6 text-blue-700" aria-hidden="true" />
          <h2 className="mt-3 text-base font-bold text-slate-900">General Support Email</h2>
          <p className="mt-1.5 text-sm text-slate-600">
            Direct email inquiries: <code className="font-mono font-semibold text-slate-900">{brand.supportEmail}</code>
          </p>
          <a
            href={`mailto:${brand.supportEmail}?subject=${encodeURIComponent('KING PDF Support Inquiry')}`}
            className="mt-4 inline-block rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
          >
            Open Email Client
          </a>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <ShieldAlert className="h-6 w-6 text-blue-700" aria-hidden="true" />
          <h2 className="mt-3 text-base font-bold text-slate-900">Responsible Security Disclosure</h2>
          <p className="mt-1.5 text-sm text-slate-600">
            Found an input parser edge case or XSS/SSRF concern? Review our documented controls and send details privately to{' '}
            <code className="font-mono text-xs font-semibold text-slate-900">{brand.supportEmail}</code>.
          </p>
          <Link href="/security" className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline">
            <Wrench className="h-3.5 w-3.5" aria-hidden="true" /> Inspect Security Architecture
          </Link>
        </div>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-slate-50 p-6 text-xs text-slate-600">
        Never attach sensitive private documents via support email unless strictly anonymized or cleared through enterprise agreement.
      </section>
    </div>
  );
}
