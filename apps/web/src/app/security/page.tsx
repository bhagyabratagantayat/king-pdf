import type { Metadata } from 'next';
import { Lock, Server, ShieldCheck, Trash2 } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Security & Document Protection Architecture',
  description: 'Technical details on file validation, isolated worker execution, signed expiring downloads, encryption options, and configurable retention.',
  alternates: { canonical: '/security' },
};

export default function SecurityPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-12 sm:px-6 lg:px-8">
      <header>
        <p className="text-xs font-bold uppercase tracking-wider text-[#E5322D]">Security Engineering</p>
        <h1 className="mt-2 text-3xl font-extrabold text-[#171717] sm:text-4xl">How Your Documents Are Handled</h1>
        <p className="mt-3 text-base text-slate-600">
          Every statement on this page reflects actual enforced controls built into the server API, file vault, and processing workers.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        {[
          {
            icon: ShieldCheck,
            title: 'Magic-Byte Upload Verification',
            body: 'Uploaded blobs are verified by true file headers and archive container structure on the server—never trusting browser MIME labels or file suffixes alone.',
          },
          {
            icon: Server,
            title: 'Isolated Per-Job Temp Sandboxes',
            body: 'Each processing job launches inside its own transient work directory via non-shell subprocess arguments and purges scratch folders immediately after execution.',
          },
          {
            icon: Lock,
            title: 'Private Storage & Signed Links',
            body: 'Files rest outside webroot under random UUID keys (supporting AES-256-GCM at-rest encryption when configured) and stream strictly through HMAC-signed expiring download links.',
          },
          {
            icon: Trash2,
            title: 'TTL Expiration & Immediate Delete',
            body: 'Both scheduled retention sweeps (configurable default 120 minutes) and immediate user Delete Files Now purge uploads and outputs and log an empty custody record.',
          },
        ].map((card) => (
          <div key={card.title} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <card.icon className="h-6 w-6 text-[#E5322D]" aria-hidden="true" />
            <h2 className="mt-3 text-lg font-bold text-slate-900">{card.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{card.body}</p>
          </div>
        ))}
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-bold text-slate-900">AI Processing &amp; Zero-Egress Boundary</h2>
        <p className="mt-2 text-sm text-slate-600">
          By default, AI Summarizer and Translate PDF execute locally on platform workers (extractive LexRank centrality and offline Argos neural translation).
          Forwarding extracted document text to external AI APIs is disabled unless explicitly enabled by an operator and consented to by the user.
        </p>
      </section>
    </div>
  );
}
