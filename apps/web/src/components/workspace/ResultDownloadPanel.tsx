'use client';

import React from 'react';
import Link from 'next/link';
import { AlertTriangle, CheckCircle2, Download, Loader2, RefreshCw, Trash2, XCircle } from 'lucide-react';
import type { ProcessingJobDTO, ToolDefinition } from '@pdf-platform/shared';
import { BrandEmblemIcon } from '@pdf-platform/ui';
import { getApiBaseUrl } from '../../lib/apiClient';

interface ResultDownloadPanelProps {
  tool: ToolDefinition;
  job: ProcessingJobDTO | null;
  submitting: boolean;
  deletedNow: boolean;
  onCancelJob: () => void;
  onRetryJob: () => void;
  onDeleteFilesNow: () => void;
  onResetWorkspace: () => void;
}

export function ResultDownloadPanel({
  tool,
  job,
  submitting,
  deletedNow,
  onCancelJob,
  onRetryJob,
  onDeleteFilesNow,
  onResetWorkspace,
}: ResultDownloadPanelProps) {
  if (!job && !submitting) return null;

  const formatBytes = (b: number) =>
    b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(2)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`;

  if (submitting && !job) {
    return (
      <div className="flex flex-col items-center rounded-2xl border border-[#EAEAEA] bg-[#F7F7F7] p-6 text-center">
        <div className="flex items-center gap-2.5">
          <BrandEmblemIcon size={28} />
          <Loader2 className="h-6 w-6 animate-spin text-[#E5322D]" aria-hidden="true" />
        </div>
        <p className="mt-2.5 text-sm font-bold text-[#171717]">Submitting job cleanly in KING PDF...</p>
      </div>
    );
  }

  if (!job) return null;

  if (job.status === 'queued' || job.status === 'processing') {
    const latestMsg = job.events?.[job.events.length - 1]?.message || 'Processing document...';
    return (
      <div className="rounded-2xl border border-[#EAEAEA] bg-white p-6 shadow-sm" role="status" aria-live="polite">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <BrandEmblemIcon size={26} />
            <Loader2 className="h-5 w-5 animate-spin text-[#E5322D]" aria-hidden="true" />
            <div>
              <p className="text-sm font-bold text-[#171717]">
                {job.status === 'queued' ? 'Queued for isolated worker...' : 'Processing your document'}
              </p>
              <p className="text-xs text-[#666666]">{latestMsg}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancelJob}
            className="inline-flex items-center gap-1 rounded-lg border border-[#EAEAEA] px-3 py-1.5 text-xs font-semibold text-[#171717] hover:bg-[#F7F7F7]"
          >
            <XCircle className="h-3.5 w-3.5" />
            Cancel
          </button>
        </div>

        <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-[#F7F7F7]">
          <div
            className="h-full rounded-full bg-[#E5322D] transition-all duration-300"
            style={{ width: `${Math.max(8, job.progressPercent)}%` }}
          />
        </div>
        <p className="mt-1.5 text-right text-xs font-bold text-[#E5322D]">{job.progressPercent}%</p>
      </div>
    );
  }

  if (job.status === 'failed' || job.status === 'cancelled') {
    return (
      <div data-clarity-mask="true" className="rounded-2xl border border-red-200 bg-red-50 p-6" role="alert">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-red-700" aria-hidden="true" />
          <div className="flex-1">
            <h3 className="text-base font-bold text-red-900">
              {job.status === 'cancelled' ? 'Processing Cancelled' : 'Processing Failed'}
            </h3>
            <p className="mt-1 text-sm text-red-800">{job.errorMessage || 'Operation did not complete.'}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onRetryJob}
                className="inline-flex items-center gap-1.5 rounded-xl bg-red-700 px-4 py-2 text-xs font-semibold text-white hover:bg-red-800"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry Job Safely
              </button>
              <button
                type="button"
                onClick={onResetWorkspace}
                className="rounded-xl border border-red-300 bg-white px-4 py-2 text-xs font-semibold text-red-900 hover:bg-red-100"
              >
                Start Over
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const meta = (job.resultMeta ?? {}) as Record<string, unknown>;

  return (
    <div data-clarity-mask="true" className="space-y-4 rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm" data-testid="job-completed-panel">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </span>
          <div>
            <h3 className="text-base font-bold text-slate-900">{tool.name} Completed &amp; Validated</h3>
            <p className="text-xs text-slate-600">
              Job ID: {job.jobId.slice(0, 8)} &bull;{' '}
              {meta.localBrowserMode ? 'Processed privately inside your browser' : 'Expires automatically per retention schedule'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {!deletedNow && (
            <button
              type="button"
              onClick={onDeleteFilesNow}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {meta.localBrowserMode ? 'Clear Output' : 'Delete Files Now'}
            </button>
          )}
          <button
            type="button"
            onClick={onResetWorkspace}
            className="rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Process Another
          </button>
        </div>
      </div>

      {deletedNow && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-medium text-slate-700">
          All uploaded source documents and generated output artifacts for this job have been permanently deleted from storage.
        </div>
      )}

      {/* Download Buttons */}
      {!deletedNow && job.outputs.length > 0 && (
        <div className="space-y-2">
          {job.outputs.map((out) => (
            <div
              key={out.fileId}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4"
            >
              <div>
                <p className="text-sm font-bold text-slate-900">{out.filename}</p>
                <p className="text-xs text-slate-600">
                  {formatBytes(out.sizeBytes)} &bull; {out.mimeType} &bull; Independent verification:{' '}
                  <span className="font-semibold text-emerald-700">{out.validationPassed ? 'PASSED' : 'CHECK WARNINGS'}</span>
                </p>
              </div>
              <a
                href={
                  out.downloadUrl.startsWith('blob:') || out.downloadUrl.startsWith('http')
                    ? out.downloadUrl
                    : `${getApiBaseUrl()}${out.downloadUrl}`
                }
                download={out.filename}
                data-testid="download-output-link"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#E5322D] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#C92520]"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Download Output
              </a>
            </div>
          ))}
        </div>
      )}

      {/* Rich Tool-Specific Honest Metrics */}
      {tool.slug === 'compress-pdf' && typeof meta.compressionPercent === 'number' && (
        <div className="space-y-2">
          <div className="grid grid-cols-3 gap-3 rounded-xl border border-[#EAEAEA] bg-[#F7F7F7] p-4 text-center">
            <div>
              <p className="text-xs text-[#666666]">Original Size</p>
              <p className="text-sm font-bold text-[#171717]">{formatBytes(Number(meta.originalSizeBytes))}</p>
            </div>
            <div>
              <p className="text-xs text-[#666666]">Compressed Size</p>
              <p className="text-sm font-bold text-[#E5322D]">{formatBytes(Number(meta.compressedSizeBytes))}</p>
            </div>
            <div>
              <p className="text-xs text-[#666666]">Actual Reduction</p>
              <p className="text-sm font-bold text-emerald-700">{String(meta.compressionPercent)}%</p>
            </div>
          </div>
          {typeof meta.targetSizeKb === 'number' && (
            <p className={`text-xs font-medium ${meta.targetAchieved ? 'text-emerald-700' : 'text-amber-700'}`}>
              {meta.targetAchieved
                ? `Target limit (${meta.targetSizeKb} KB) achieved.`
                : `Structural font/text floor prevented shrinking below ${formatBytes(Number(meta.compressedSizeBytes))} vs requested ${meta.targetSizeKb} KB target.`}
            </p>
          )}
        </div>
      )}

      {tool.slug === 'pdf-to-pdfa' && typeof meta.compliancePassed === 'boolean' && (
        <div
          className={`rounded-xl border p-4 text-xs ${
            meta.compliancePassed ? 'border-emerald-200 bg-emerald-50 text-emerald-950' : 'border-amber-200 bg-amber-50 text-amber-950'
          }`}
        >
          <p className="font-bold">
            PDF/A Compliance Check ({String(meta.requestedProfile)}): {meta.compliancePassed ? 'PASSED' : 'VALIDATION WARNING'}
          </p>
          <p className="mt-1">{String(meta.validationNote)}</p>
        </div>
      )}

      {tool.slug === 'redact-pdf' && meta.verifiedZeroExtractableTextInRedactions === true && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-900">
          Verified: Scrubbed {String(meta.redactedRegionsCount)} sensitive region(s), cleaned metadata, and confirmed zero matching text remains extractable.
        </div>
      )}

      {tool.slug === 'sign-pdf' && meta.visualSignatureOnly === true && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
          <strong>Disclosure:</strong> {String(meta.disclaimer)}
        </div>
      )}

      {tool.slug === 'sign-pdf' && Array.isArray(meta.validationResults) && (
        <div className="rounded-xl border border-[#EAEAEA] bg-[#F7F7F7] p-3 text-xs text-[#171717]">
          <p className="font-bold">Cryptographic PAdES Validation Summary:</p>
          <pre className="mt-1 overflow-x-auto whitespace-pre-wrap text-[11px]">{JSON.stringify(meta.validationResults, null, 2)}</pre>
        </div>
      )}

      {(tool.slug === 'ai-summarizer' || tool.slug === 'ai-pdf-summarizer') && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-red-200 bg-red-50/50 p-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#E5322D]">Generated Summary (Verify Independently)</h4>
            <p className="mt-2 text-xs leading-relaxed text-slate-800">{String(meta.generatedSummary || '')}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">Verbatim Extracted Facts &amp; Citations</h4>
            <ul className="mt-2 space-y-1.5 text-xs text-slate-700">
              {Array.isArray(meta.extractedFactsVerbatim) &&
                meta.extractedFactsVerbatim.map((f: { page?: number; verbatimExcerpt?: string }, idx) => (
                  <li key={idx}>
                    <strong>[Page {f.page}]</strong> &ldquo;{f.verbatimExcerpt}&rdquo;
                  </li>
                ))}
            </ul>
          </div>
        </div>
      )}

      {tool.slug === 'compare-pdf' && Array.isArray(meta.pageDiffs) && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
          <p className="font-bold text-slate-900">
            Comparison Metrics: Doc A ({String(meta.pagesA)} pages) vs. Doc B ({String(meta.pagesB)} pages) &bull; Modified pages:{' '}
            {String(meta.pagesModified)}
          </p>
        </div>
      )}

      {tool.slug === 'pdf-to-markdown' && typeof meta.markdownPreview === 'string' && (
        <div className="rounded-xl border border-slate-200 bg-slate-900 p-4 text-xs text-slate-100">
          <p className="mb-2 font-semibold text-sky-300">Markdown Preview</p>
          <pre className="max-h-56 overflow-auto whitespace-pre-wrap">{meta.markdownPreview}</pre>
        </div>
      )}

      {/* Contextual Next Step Links */}
      <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 text-xs">
        <span className="font-semibold text-slate-500">Related Workflows:</span>
        {tool.relatedSlugs.map((slug) => (
          <Link key={slug} href={`/tools/${slug}`} className="rounded-lg border border-[#EAEAEA] bg-[#F7F7F7] px-2.5 py-1 font-semibold text-[#171717] hover:border-[#E5322D] hover:text-[#E5322D]">
            {slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
          </Link>
        ))}
      </div>
    </div>
  );
}
