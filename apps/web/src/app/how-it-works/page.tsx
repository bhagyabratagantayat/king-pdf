import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, FileCheck2, Lock, Server, UploadCloud } from 'lucide-react';
import { getBrandConfig } from '@pdf-platform/configuration';

const brand = getBrandConfig();

export const metadata: Metadata = {
  title: 'How KING PDF Works — From File Selection to Verified Output',
  description: 'Understand how KING PDF validates inputs, executes client-side or isolated server PDF workers, checks output integrity, and removes temporary files.',
  alternates: { canonical: '/how-it-works' },
};

export default function HowItWorksPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-10 px-4 py-12 sm:px-6 lg:px-8">
      <header>
        <p className="text-xs font-bold uppercase tracking-wider text-blue-700">Architecture &amp; Lifecycle</p>
        <h1 className="mt-2 text-3xl font-extrabold text-slate-900 sm:text-4xl">How {brand.appName} Processes Documents Safely</h1>
        <p className="mt-3 text-base text-slate-600">
          Whether executing directly inside your web browser or through an isolated server worker backend, every stage verifies real binary structures.
        </p>
      </header>

      <div className="space-y-4">
        {[
          {
            icon: UploadCloud,
            step: 'Step 1 — Magic-Byte File Verification',
            desc: 'Extensions alone are never trusted. Files are checked against true `%PDF-`, JPEG, PNG, WebP, or ZIP OOXML headers before entering any processing queue.',
          },
          {
            icon: Server,
            step: 'Step 2 — Dual Execution Mode (Private Browser & Server Workers)',
            desc: 'Core manipulation and image-to-PDF tools can execute directly inside browser memory on static CDN mode, while OCR, Office conversions, Chromium HTML rendering, PKCS#12 PAdES signing, and content-stream redaction execute in isolated temporary server directories.',
          },
          {
            icon: FileCheck2,
            step: 'Step 3 — Independent Result Validation',
            desc: 'Before showing your download button, outputs are reopened and validated: protected files confirm cipher/unlock integrity, compress reports true before/after bytes, and redacted PDFs verify zero matching strings remain.',
          },
          {
            icon: Lock,
            step: 'Step 4 — Ephemeral Cleanup & Delete Files Now',
            desc: 'In browser mode nothing leaves your device. When server storage is active, links are HMAC-signed, secrets such as unlock passwords stay out of DB tables, and temporary artifacts purge on expiry or manual click.',
          },
        ].map((item) => (
          <div key={item.step} className="flex gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
              <item.icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-bold text-slate-900">{item.step}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{item.desc}</p>
            </div>
          </div>
        ))}
      </div>

      <section className="rounded-2xl border border-blue-100 bg-blue-50/70 p-6">
        <h2 className="text-lg font-bold text-slate-900">Ready to try a workflow?</h2>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href="/tools/merge-pdf" className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800">
            Merge PDF <ArrowRight className="h-4 w-4" />
          </Link>
          <Link href="/tools/compress-pdf" className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-100">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Compress PDF
          </Link>
          <Link href="/security" className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-100">
            Read Full Security Policy
          </Link>
        </div>
      </section>
    </div>
  );
}
