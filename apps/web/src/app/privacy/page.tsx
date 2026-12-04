import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Privacy Policy (Pre-Launch Draft)',
  description: 'Draft privacy policy detailing transient file processing, metadata logging limits, AI consent disclosure, and Indian DPDP Act alignment.',
  alternates: { canonical: '/privacy' },
};

export default function PrivacyPage() {
  return (
    <article className="mx-auto max-w-3xl space-y-6 px-4 py-12 text-sm leading-relaxed text-slate-700 sm:px-6 lg:px-8">
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs font-medium text-amber-950">
        Draft Legal Notice: Pre-deployment technical policy draft. Qualified legal counsel must review compliance under India&apos;s DPDP Act 2023 and IT Act 2000 prior to public launch.
      </div>
      <h1 className="text-3xl font-extrabold text-slate-900">Privacy Policy (Draft)</h1>
      <section>
        <h2 className="text-lg font-bold text-slate-900">1. Uploaded Documents &amp; Outputs</h2>
        <p className="mt-1">
          Uploaded files and processed documents are held inside private storage strictly for executing the requested tool and delivering your download link,
          and expire automatically per configured retention rules unless manually deleted sooner using Delete Files Now.
        </p>
      </section>
      <section>
        <h2 className="text-lg font-bold text-slate-900">2. Metadata, Passwords &amp; Logs</h2>
        <p className="mt-1">
          Relational storage records file sizes, timestamps, SHA-256 digests, and job diagnostics. Raw document contents and document encryption/unlock passwords are never persisted in database columns or logs.
        </p>
      </section>
      <section>
        <h2 className="text-lg font-bold text-slate-900">3. Optional Account Data</h2>
        <p className="mt-1">
          Guest workflows require zero registration. Optional user accounts store email, display name, salted slow password hashes, and revocable session tokens.
        </p>
      </section>
    </article>
  );
}
