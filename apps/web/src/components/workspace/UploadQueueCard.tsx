'use client';

import React, { useRef, useState } from 'react';
import { ArrowDown, ArrowUp, FileText, RefreshCw, Trash2, UploadCloud, XCircle } from 'lucide-react';
import type { ToolDefinition } from '@pdf-platform/shared';

export interface QueuedClientFile {
  localId: string;
  file: File;
  uploadProgress: number;
  uploadStatus: 'pending' | 'uploading' | 'uploaded' | 'error';
  serverFileId?: string;
  pageCount?: number;
  isEncrypted?: boolean;
  errorMessage?: string;
  abortController?: AbortController;
}

interface UploadQueueCardProps {
  tool: ToolDefinition;
  files: QueuedClientFile[];
  onAddFiles: (incoming: FileList | File[]) => void;
  onRemoveFile: (localId: string) => void;
  onMoveFile: (index: number, dir: -1 | 1) => void;
  onCancelUpload: (localId: string) => void;
  onRetryUpload: (localId: string) => void;
}

export function UploadQueueCard({
  tool,
  files,
  onAddFiles,
  onRemoveFile,
  onMoveFile,
  onCancelUpload,
  onRetryUpload,
}: UploadQueueCardProps) {
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const acceptAttr = tool.acceptedExtensions.join(',');
  const allowMultiple = tool.maxFiles > 1;
  const formatKb = (bytes: number) =>
    bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(2)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          if (e.dataTransfer.files?.length) {
            onAddFiles(e.dataTransfer.files);
          }
        }}
        className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition sm:p-8 ${
          dragOver ? 'border-[#E5322D] bg-red-50/70' : 'border-[#EAEAEA] bg-white hover:border-[#E5322D]'
        }`}
      >
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-[#E5322D]">
          <UploadCloud className="h-7 w-7" aria-hidden="true" />
        </span>
        <p className="mt-3 text-base font-bold text-[#171717]">
          {allowMultiple ? `Select up to ${tool.maxFiles} files` : `Select a ${tool.acceptedExtensions.join(' / ')} file`}
        </p>
        <p className="mt-1 text-xs text-[#666666]">{tool.supportedFormatsNote}</p>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="min-h-[44px] rounded-xl bg-[#E5322D] px-6 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#C92520]"
          >
            Choose File{allowMultiple ? 's' : ''}
          </button>
          <input
            ref={inputRef}
            type="file"
            data-testid="tool-file-input"
            data-clarity-mask="true"
            aria-label={`Upload files for ${tool.name}`}
            accept={acceptAttr}
            multiple={allowMultiple}
            className="sr-only"
            onChange={(e) => {
              if (e.target.files?.length) {
                onAddFiles(e.target.files);
                e.target.value = '';
              }
            }}
          />
        </div>
      </div>

      {files.length > 0 && (
        <ul className="space-y-2" aria-label="Selected files queue" data-clarity-mask="true">
          {files.map((item, idx) => (
            <li
              key={item.localId}
              className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm sm:flex-row sm:items-center"
            >
              <div className="flex min-w-0 items-center gap-3">
                <FileText className="h-5 w-5 shrink-0 text-[#E5322D]" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {idx + 1}. {item.file.name}
                  </p>
                  <p className="text-xs text-slate-500">
                    {formatKb(item.file.size)}
                    {typeof item.pageCount === 'number' && ` · ${item.pageCount} page(s)`}
                    {item.isEncrypted && ' · Encrypted'}
                    {item.uploadStatus === 'uploaded' && ' · Verified & Ready'}
                    {item.uploadStatus === 'uploading' && ` · Uploading ${item.uploadProgress}%`}
                  </p>
                  {item.uploadStatus === 'uploading' && (
                    <div className="mt-1.5 h-1.5 w-48 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full bg-[#E5322D] transition-all" style={{ width: `${item.uploadProgress}%` }} />
                    </div>
                  )}
                  {item.uploadStatus === 'error' && (
                    <p className="mt-1 text-xs font-medium text-red-600" role="alert">
                      {item.errorMessage}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                {allowMultiple && files.length > 1 && (
                  <>
                    <button
                      type="button"
                      aria-label={`Move ${item.file.name} up`}
                      disabled={idx === 0}
                      onClick={() => onMoveFile(idx, -1)}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Move ${item.file.name} down`}
                      disabled={idx === files.length - 1}
                      onClick={() => onMoveFile(idx, 1)}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                  </>
                )}
                {item.uploadStatus === 'uploading' && (
                  <button
                    type="button"
                    aria-label="Cancel upload"
                    onClick={() => onCancelUpload(item.localId)}
                    className="rounded-lg border border-amber-300 bg-amber-50 p-1.5 text-amber-800 hover:bg-amber-100"
                  >
                    <XCircle className="h-4 w-4" />
                  </button>
                )}
                {item.uploadStatus === 'error' && (
                  <button
                    type="button"
                    aria-label="Retry upload"
                    onClick={() => onRetryUpload(item.localId)}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-[#E5322D] hover:bg-red-100"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Retry
                  </button>
                )}
                <button
                  type="button"
                  aria-label={`Remove ${item.file.name}`}
                  onClick={() => onRemoveFile(item.localId)}
                  className="rounded-lg border border-slate-200 p-1.5 text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
