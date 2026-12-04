'use client';

import React, { useEffect, useState } from 'react';
import type { ProcessingJobDTO, ToolDefinition } from '@pdf-platform/shared';
import { Play } from 'lucide-react';
import { fetchWithRetry, getApiBaseUrl, isServerBackendConfigured, uploadFileWithBackoff } from '../lib/apiClient';
import {
  PdfCanvasPreview,
  PdfThumbnailGrid,
  type InteractiveOverlayElement,
  type OrganizePlanItem,
} from './PdfCanvasPreview';
import { UploadQueueCard, type QueuedClientFile } from './workspace/UploadQueueCard';
import { ToolOptionsPanel, type InspectedFormField } from './workspace/ToolOptionsPanel';
import { ResultDownloadPanel } from './workspace/ResultDownloadPanel';

export function ToolWorkspace({ tool }: { tool: ToolDefinition }) {
  const [files, setFiles] = useState<QueuedClientFile[]>([]);
  const [options, setOptions] = useState<Record<string, unknown>>(() => {
    if (tool.slug === 'protect-pdf') return { algorithm: 'aes256' };
    if (tool.slug === 'pdf-to-pdfa') return { profile: '2b', rasterizeFallbackOnUnembeddedFonts: true };
    if (tool.slug === 'sign-pdf') return { mode: 'visual', page: 1, xPct: 0.6, yPct: 0.78, wPct: 0.28, hPct: 0.1, useTestSelfSignedCert: true };
    if (tool.slug === 'html-to-pdf') return { sourceType: 'html', htmlContent: '<h1>Document Heading</h1>\n<p>Rendered cleanly via Headless Chromium.</p>' };
    return {};
  });

  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [selectedPages, setSelectedPages] = useState<number[]>([]);
  const [organizePlan, setOrganizePlan] = useState<OrganizePlanItem[]>([]);
  const [overlays, setOverlays] = useState<InteractiveOverlayElement[]>([]);
  const [redoStack, setRedoStack] = useState<InteractiveOverlayElement[]>([]);
  const [activeDrawTool, setActiveDrawTool] = useState<'text' | 'highlight' | 'rect' | 'circle' | 'line' | 'draw' | 'stamp'>('rect');
  const [formFields, setFormFields] = useState<InspectedFormField[]>([]);
  const [formsLoading, setFormsLoading] = useState(false);
  const [urlCheckStatus, setUrlCheckStatus] = useState<{ ok: boolean; reason?: string } | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [job, setJob] = useState<ProcessingJobDTO | null>(null);
  const [deletedNow, setDeletedNow] = useState(false);
  const [serverAvailable, setServerAvailable] = useState<boolean>(true);

  useEffect(() => {
    setServerAvailable(isServerBackendConfigured());
  }, []);

  const browserCapable = Boolean(tool.supportsBrowserFallback);
  const serverExclusiveOffline = !serverAvailable && !browserCapable;
  const primaryPdf = files.find((f) => f.file.name.toLowerCase().endsWith('.pdf')) ?? null;

  const startSingleUpload = async (localId: string, file: File) => {
    const ctrl = new AbortController();
    setFiles((prev) =>
      prev.map((item) =>
        item.localId === localId ? { ...item, uploadStatus: 'uploading', uploadProgress: 5, errorMessage: undefined, abortController: ctrl } : item
      )
    );
    try {
      if (!isServerBackendConfigured()) {
        if (!browserCapable) {
          throw new Error(`${tool.name} requires a connected KING PDF Server Backend (Cloud Run / Docker API).`);
        }
        const { inspectClientFile } = await import('../lib/localPdfEngine');
        const localInfo = await inspectClientFile(file, tool);
        setFiles((prev) =>
          prev.map((item) =>
            item.localId === localId
              ? {
                  ...item,
                  uploadStatus: 'uploaded',
                  uploadProgress: 100,
                  serverFileId: localInfo.fileId,
                  pageCount: localInfo.pageCount,
                  isEncrypted: localInfo.isEncrypted,
                }
              : item
          )
        );
        if (typeof localInfo.pageCount === 'number' && localInfo.pageCount > 0) {
          setTotalPages(localInfo.pageCount);
        }
        return;
      }

      const uploaded = await uploadFileWithBackoff(file, tool.slug, {
        signal: ctrl.signal,
        onProgress: (pct) => {
          setFiles((prev) => prev.map((it) => (it.localId === localId ? { ...it, uploadProgress: pct } : it)));
        },
      });
      setFiles((prev) =>
        prev.map((item) =>
          item.localId === localId
            ? {
                ...item,
                uploadStatus: 'uploaded',
                uploadProgress: 100,
                serverFileId: uploaded.fileId,
                pageCount: uploaded.pageCount,
                isEncrypted: uploaded.isEncrypted,
              }
            : item
        )
      );
      if (typeof uploaded.pageCount === 'number' && uploaded.pageCount > 0) {
        setTotalPages(uploaded.pageCount);
      }

      if (tool.slug === 'pdf-forms' && uploaded.fileId) {
        setFormsLoading(true);
        fetchWithRetry(`${getApiBaseUrl()}/api/v1/uploads/${uploaded.fileId}/inspect`)
          .then((r) => r.json())
          .then((info) => {
            setFormFields(info.formFields ?? []);
          })
          .catch(() => {})
          .finally(() => setFormsLoading(false));
      }
    } catch (err) {
      const msg = err instanceof DOMException && err.name === 'AbortError' ? 'Upload cancelled.' : err instanceof Error ? err.message : 'Upload failed';
      setFiles((prev) =>
        prev.map((item) => (item.localId === localId ? { ...item, uploadStatus: 'error', errorMessage: msg } : item))
      );
    }
  };

  const handleAddFiles = (incoming: FileList | File[]) => {
    const list = Array.from(incoming);
    setSubmitError(null);
    const items: QueuedClientFile[] = list.map((file, idx) => ({
      localId: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
      file,
      uploadProgress: 0,
      uploadStatus: 'pending',
    }));
    setFiles((prev) => {
      const next = tool.maxFiles === 1 ? items.slice(0, 1) : [...prev, ...items].slice(0, tool.maxFiles);
      return next;
    });
    for (const item of tool.maxFiles === 1 ? items.slice(0, 1) : items) {
      void startSingleUpload(item.localId, item.file);
    }
  };

  const handleSubmitJob = async () => {
    setSubmitError(null);
    setDeletedNow(false);

    const readyIds = files.filter((f) => f.uploadStatus === 'uploaded' && f.serverFileId).map((f) => f.serverFileId!);
    if (readyIds.length < tool.minFiles) {
      setSubmitError(`Please upload and wait for at least ${tool.minFiles} verified file(s).`);
      return;
    }

    const finalOptions = { ...options };
    if (tool.slug === 'remove-pages' || tool.slug === 'remove-pdf-pages') {
      finalOptions.pagesToRemove = selectedPages.length ? selectedPages : [1];
    } else if ((tool.slug === 'extract-pages' || tool.slug === 'extract-pdf-pages') && !finalOptions.ranges) {
      finalOptions.ranges = selectedPages.length ? selectedPages.join(',') : '1';
    } else if (tool.slug === 'organize-pdf') {
      finalOptions.pagePlan = organizePlan.map(({ sourcePage, rotation }) => ({ sourcePage, rotation }));
    } else if (tool.slug === 'rotate-pdf' && finalOptions.applyTo === 'selected') {
      finalOptions.ranges = selectedPages.length ? selectedPages.join(',') : '1';
    } else if (tool.slug === 'edit-pdf') {
      const elems = overlays.filter((o) => o.type !== 'redact' && o.type !== 'signature');
      if (elems.length === 0) {
        setSubmitError('Add at least one text note, highlight, shape, or drawing onto the PDF preview canvas first.');
        return;
      }
      finalOptions.elements = elems;
    } else if (tool.slug === 'redact-pdf') {
      finalOptions.areas = overlays
        .filter((o) => o.type === 'redact')
        .map((o) => ({ page: o.page, xPct: o.xPct, yPct: o.yPct, wPct: o.wPct ?? 0.2, hPct: o.hPct ?? 0.05 }));
    }

    setSubmitting(true);
    try {
      if (!isServerBackendConfigured()) {
        if (!browserCapable) {
          throw new Error(`${tool.name} requires a connected KING PDF Server Backend (Cloud Run / Docker API).`);
        }
        const { executeBrowserToolJob } = await import('../lib/localPdfEngine');
        const localJob = await executeBrowserToolJob(
          tool,
          files.filter((f) => f.uploadStatus === 'uploaded').map((f) => f.file),
          finalOptions
        );
        setJob(localJob);
        return;
      }
      const idemKey = typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
      const res = await fetchWithRetry(`${getApiBaseUrl()}/api/v1/jobs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idemKey },
        body: JSON.stringify({ toolSlug: tool.slug, fileIds: readyIds, options: finalOptions }),
      });
      const data = await res.json();
      if (!res.ok) {
        const detail = Array.isArray(data.issues) && data.issues[0]?.message ? `: ${data.issues[0].message}` : '';
        throw new Error((data.message || data.error || 'Unable to create job') + detail);
      }
      setJob(data as ProcessingJobDTO);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Job submission error');
    } finally {
      setSubmitting(false);
    }
  };

  // Adaptive SSE + redundant slow-network safety polling while job is active
  useEffect(() => {
    if (!job || ['completed', 'failed', 'cancelled', 'expired'].includes(job.status)) return;
    const url = `${getApiBaseUrl()}/api/v1/jobs/${job.jobId}/stream`;
    let es: EventSource | null = null;
    const safetyPoll = setInterval(async () => {
      try {
        const r = await fetchWithRetry(`${getApiBaseUrl()}/api/v1/jobs/${job.jobId}`);
        if (r.ok) {
          const fresh = (await r.json()) as ProcessingJobDTO;
          setJob(fresh);
        }
      } catch {
        // stay calm on intermittent network drop
      }
    }, 1500);

    try {
      es = new EventSource(url, { withCredentials: true });
      es.onmessage = (evt) => {
        try {
          setJob(JSON.parse(evt.data));
        } catch {
          // ignore
        }
      };
      es.onerror = () => {
        es?.close();
      };
    } catch {
      // safetyPoll handles fallback
    }

    return () => {
      es?.close();
      clearInterval(safetyPoll);
    };
  }, [job?.jobId, job?.status]);

  const showThumbnailSelector = ['remove-pages', 'remove-pdf-pages', 'extract-pages', 'extract-pdf-pages', 'rotate-pdf'].includes(tool.slug) && primaryPdf;
  const showOrganizeGrid = tool.slug === 'organize-pdf' && primaryPdf;
  const showCanvasViewer =
    primaryPdf && ['edit-pdf', 'redact-pdf', 'crop-pdf', 'sign-pdf', 'pdf-forms', 'add-watermark', 'add-page-numbers'].includes(tool.slug);

  const interactionMode =
    tool.slug === 'edit-pdf'
      ? 'edit'
      : tool.slug === 'redact-pdf'
      ? 'redact'
      : tool.slug === 'crop-pdf'
      ? 'crop'
      : tool.slug === 'sign-pdf'
      ? 'sign'
      : 'none';

  return (
    <div className="space-y-6">
      {!serverAvailable && browserCapable && (
        <div className="rounded-xl border border-[#EAEAEA] bg-[#F7F7F7] px-4 py-2.5 text-xs text-[#171717]">
          <strong className="text-[#E5322D]">Private Browser Mode Active:</strong> This tool executes locally inside your browser using verified PDF/image engines—your document bytes stay on your device.
        </div>
      )}
      {serverExclusiveOffline && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950">
          <strong>Server Backend Connection Required:</strong> {tool.name} executes via isolated server Python/Chromium workers (OCR, Office/HTML engines, PKCS#12 signing, deep redaction, or offline neural translation). Connect a deployed backend via <code className="font-mono">NEXT_PUBLIC_API_BASE_URL</code> (Cloud Run / Docker) to run this workflow remotely.
        </div>
      )}
      <UploadQueueCard
        tool={tool}
        files={files}
        onAddFiles={handleAddFiles}
        onRemoveFile={(id) => setFiles((prev) => prev.filter((f) => f.localId !== id))}
        onMoveFile={(idx, dir) => {
          setFiles((prev) => {
            const copy = [...prev];
            const [item] = copy.splice(idx, 1);
            copy.splice(idx + dir, 0, item);
            return copy;
          });
        }}
        onCancelUpload={(id) => files.find((f) => f.localId === id)?.abortController?.abort()}
        onRetryUpload={(id) => {
          const item = files.find((f) => f.localId === id);
          if (item) void startSingleUpload(item.localId, item.file);
        }}
      />

      {showThumbnailSelector && (
        <div data-clarity-mask="true" className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <p className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-600">Select Pages Visually</p>
          <PdfThumbnailGrid
            file={primaryPdf.file}
            mode="select"
            selectedPages={selectedPages}
            onTogglePage={(p) =>
              setSelectedPages((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]))
            }
          />
        </div>
      )}

      {showOrganizeGrid && (
        <div data-clarity-mask="true" className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <p className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-600">Arrange, Rotate, Duplicate or Delete Pages</p>
          <PdfThumbnailGrid
            file={primaryPdf.file}
            mode="organize"
            organizePlan={organizePlan}
            onChangeOrganizePlan={setOrganizePlan}
          />
        </div>
      )}

      {showCanvasViewer && (
        <PdfCanvasPreview
          file={primaryPdf.file}
          currentPage={currentPage}
          onPageChange={setCurrentPage}
          onTotalPages={setTotalPages}
          interactionMode={interactionMode}
          activeDrawTool={tool.slug === 'redact-pdf' ? 'redact' : activeDrawTool}
          drawText={String(options.drawText ?? 'Approved Note')}
          cropMargins={{
            leftPct: Number(options.leftPct ?? 0.05),
            topPct: Number(options.topPct ?? 0.05),
            rightPct: Number(options.rightPct ?? 0.05),
            bottomPct: Number(options.bottomPct ?? 0.05),
          }}
          overlays={overlays}
          onAddOverlay={(el) => {
            setOverlays((prev) => [...prev, el]);
            setRedoStack([]);
          }}
          onSetSignaturePos={({ page, xPct, yPct }) => {
            setOptions((prev) => ({ ...prev, page, xPct, yPct }));
            setOverlays((prev) => [
              ...prev.filter((o) => o.type !== 'signature'),
              { id: 'sig-box', page, type: 'signature', xPct, yPct, wPct: 0.28, hPct: 0.1, text: 'Signature Box' },
            ]);
          }}
        />
      )}

      {/* Configuration Panel */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-slate-500">Configuration</h2>
        <div data-clarity-mask="true">
          <ToolOptionsPanel
          tool={tool}
          options={options}
          setOptions={setOptions}
          totalPages={totalPages}
          selectedPages={selectedPages}
          onSelectAllPages={() => setSelectedPages(Array.from({ length: totalPages }, (_, i) => i + 1))}
          onDeselectAllPages={() => setSelectedPages([])}
          activeDrawTool={activeDrawTool}
          setActiveDrawTool={setActiveDrawTool}
          canUndo={overlays.length > 0}
          canRedo={redoStack.length > 0}
          onUndo={() => {
            const last = overlays[overlays.length - 1];
            if (last) {
              setOverlays((prev) => prev.slice(0, -1));
              setRedoStack((prev) => [...prev, last]);
            }
          }}
          onRedo={() => {
            const next = redoStack[redoStack.length - 1];
            if (next) {
              setRedoStack((prev) => prev.slice(0, -1));
              setOverlays((prev) => [...prev, next]);
            }
          }}
          onSearchRedactTerms={async (terms) => {
            if (!primaryPdf?.serverFileId || !terms.length) return;
            const r = await fetchWithRetry(`${getApiBaseUrl()}/api/v1/uploads/${primaryPdf.serverFileId}/search-text`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ terms }),
            });
            const data = await r.json();
            const hits: InteractiveOverlayElement[] = (data.matches ?? []).map((m: { page: number; xPct: number; yPct: number; wPct: number; hPct: number }, idx: number) => ({
              id: `hit-${idx}-${Date.now()}`,
              page: m.page,
              type: 'redact',
              xPct: m.xPct,
              yPct: m.yPct,
              wPct: m.wPct,
              hPct: m.hPct,
            }));
            setOverlays((prev) => [...prev, ...hits]);
          }}
          redactOverlays={overlays.filter((o) => o.type === 'redact')}
          formFields={formFields}
          formsLoading={formsLoading}
          onUrlPrecheck={async (url) => {
            const r = await fetchWithRetry(`${getApiBaseUrl()}/api/v1/utils/validate-url`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ url }),
            });
            setUrlCheckStatus(await r.json());
          }}
          urlCheckStatus={urlCheckStatus}
          />

          {submitError && (
            <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700">
              {submitError}
            </div>
          )}
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            data-testid="run-tool-button"
            disabled={submitting || serverExclusiveOffline || files.some((f) => f.uploadStatus === 'uploading')}
            onClick={handleSubmitJob}
            className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#E5322D] px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#C92520] disabled:opacity-50 sm:w-auto"
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            <span>Run {tool.name}</span>
          </button>
        </div>
      </div>

      <ResultDownloadPanel
        tool={tool}
        job={job}
        submitting={submitting}
        deletedNow={deletedNow}
        onCancelJob={async () => {
          if (!job) return;
          const r = await fetchWithRetry(`${getApiBaseUrl()}/api/v1/jobs/${job.jobId}/cancel`, { method: 'POST' });
          if (r.ok) setJob(await r.json());
        }}
        onRetryJob={async () => {
          if (!job) return;
          const r = await fetchWithRetry(`${getApiBaseUrl()}/api/v1/jobs/${job.jobId}/retry`, { method: 'POST' });
          if (r.ok) setJob(await r.json());
        }}
        onDeleteFilesNow={async () => {
          if (!job) return;
          if (job.jobId.startsWith('local-')) {
            setDeletedNow(true);
            return;
          }
          const r = await fetchWithRetry(`${getApiBaseUrl()}/api/v1/jobs/${job.jobId}/files`, { method: 'DELETE' });
          if (r.ok) setDeletedNow(true);
        }}
        onResetWorkspace={() => {
          setJob(null);
          setFiles([]);
          setOverlays([]);
          setSelectedPages([]);
          setOrganizePlan([]);
          setDeletedNow(false);
        }}
      />
    </div>
  );
}
