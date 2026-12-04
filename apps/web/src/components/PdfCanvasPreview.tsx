'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Lock,
  Maximize2,
  Minimize2,
  ZoomIn,
  ZoomOut,
  RotateCw,
  Copy,
  Trash2,
  ArrowLeft,
  ArrowRight,
  Check,
} from 'lucide-react';

export interface InteractiveOverlayElement {
  id: string;
  page: number;
  type: 'text' | 'highlight' | 'rect' | 'circle' | 'line' | 'draw' | 'stamp' | 'image' | 'redact' | 'signature';
  xPct: number;
  yPct: number;
  wPct?: number;
  hPct?: number;
  text?: string;
  fontSize?: number;
  colorHex?: string;
  opacity?: number;
  points?: Array<{ xPct: number; yPct: number }>;
  imageDataUrl?: string;
}

export interface OrganizePlanItem {
  id: string;
  sourcePage: number;
  rotation: 0 | 90 | 180 | 270;
}

interface PdfThumbnailGridProps {
  file: File;
  mode: 'select' | 'organize';
  selectedPages?: number[];
  onTogglePage?: (pageNum: number) => void;
  organizePlan?: OrganizePlanItem[];
  onChangeOrganizePlan?: (plan: OrganizePlanItem[]) => void;
}

export function PdfThumbnailGrid({
  file,
  mode,
  selectedPages = [],
  onTogglePage,
  organizePlan = [],
  onChangeOrganizePlan,
}: PdfThumbnailGridProps) {
  const [thumbUrls, setThumbUrls] = useState<Record<number, string>>({});
  const [numPages, setNumPages] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function loadThumbs() {
      try {
        const pdfjs = await import('pdfjs-dist');
        pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
        const data = new Uint8Array(await file.arrayBuffer());
        const doc = await pdfjs.getDocument({ data }).promise;
        if (cancelled) return;
        setNumPages(doc.numPages);

        if (mode === 'organize' && organizePlan.length === 0 && onChangeOrganizePlan) {
          onChangeOrganizePlan(
            Array.from({ length: doc.numPages }, (_, idx) => ({
              id: `p-${idx + 1}`,
              sourcePage: idx + 1,
              rotation: 0,
            }))
          );
        }

        const cap = Math.min(doc.numPages, 40);
        for (let p = 1; p <= cap; p++) {
          if (cancelled) return;
          const page = await doc.getPage(p);
          const vp = page.getViewport({ scale: 0.35 });
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(80, Math.floor(vp.width));
          canvas.height = Math.max(100, Math.floor(vp.height));
          const ctx = canvas.getContext('2d');
          if (ctx) {
            await page.render({ canvasContext: ctx, viewport: vp }).promise;
            const url = canvas.toDataURL('image/jpeg', 0.72);
            if (!cancelled) {
              setThumbUrls((prev) => ({ ...prev, [p]: url }));
            }
          }
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Unable to preview PDF thumbnails');
        }
      }
    }
    void loadThumbs();
    return () => {
      cancelled = true;
    };
  }, [file, mode]);

  if (errorMsg) {
    return <p data-clarity-mask="true" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">Thumbnail preview note: {errorMsg}</p>;
  }

  if (mode === 'select') {
    const pages = Array.from({ length: numPages }, (_, i) => i + 1);
    return (
      <div data-clarity-mask="true" className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-5">
        {pages.map((p) => {
          const isSel = selectedPages.includes(p);
          return (
            <button
              key={p}
              type="button"
              onClick={() => onTogglePage?.(p)}
              aria-pressed={isSel}
              className={`relative flex flex-col items-center rounded-xl border-2 p-2 text-center transition ${
                isSel ? 'border-[#E5322D] bg-red-50 shadow-sm' : 'border-[#EAEAEA] bg-white hover:border-[#E5322D]'
              }`}
            >
              <span
                className={`absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full text-xs font-bold ${
                  isSel ? 'bg-[#E5322D] text-white' : 'border border-[#EAEAEA] bg-white text-transparent'
                }`}
              >
                <Check className="h-3.5 w-3.5" />
              </span>
              {thumbUrls[p] ? (
                <img src={thumbUrls[p]} alt={`Page ${p}`} className="h-28 w-auto rounded border border-slate-200 object-contain" />
              ) : (
                <div className="flex h-28 w-20 items-center justify-center rounded bg-slate-100 text-xs text-slate-400">Page {p}</div>
              )}
              <span className="mt-1.5 text-xs font-semibold text-slate-800">Page {p}</span>
            </button>
          );
        })}
      </div>
    );
  }

  const moveItem = (idx: number, dir: -1 | 1) => {
    if (!onChangeOrganizePlan) return;
    const target = idx + dir;
    if (target < 0 || target >= organizePlan.length) return;
    const copy = [...organizePlan];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    onChangeOrganizePlan(copy);
  };

  return (
    <div data-clarity-mask="true" className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
      {organizePlan.map((item, idx) => (
        <div
          key={item.id}
          draggable
          onDragStart={() => setDragIndex(idx)}
          onDragOver={(e) => e.preventDefault()}
          onDrop={() => {
            if (dragIndex !== null && dragIndex !== idx && onChangeOrganizePlan) {
              const copy = [...organizePlan];
              const [moved] = copy.splice(dragIndex, 1);
              copy.splice(idx, 0, moved);
              onChangeOrganizePlan(copy);
            }
            setDragIndex(null);
          }}
          className="flex flex-col items-center rounded-xl border border-slate-200 bg-white p-2.5 shadow-sm"
        >
          <div className="mb-1 flex w-full items-center justify-between text-[11px] font-semibold text-slate-500">
            <span>#{idx + 1}</span>
            <span>Src p.{item.sourcePage}</span>
          </div>
          {thumbUrls[item.sourcePage] ? (
            <img
              src={thumbUrls[item.sourcePage]}
              alt={`Page ${item.sourcePage}`}
              style={{ transform: `rotate(${item.rotation}deg)` }}
              className="h-28 w-auto rounded border border-slate-200 object-contain transition"
            />
          ) : (
            <div className="flex h-28 w-20 items-center justify-center rounded bg-slate-100 text-xs text-slate-400">Loading</div>
          )}
          <div className="mt-2 flex flex-wrap items-center justify-center gap-1">
            <button
              type="button"
              aria-label={`Move page ${idx + 1} left`}
              onClick={() => moveItem(idx, -1)}
              disabled={idx === 0}
              className="rounded border border-slate-200 p-1 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-label={`Move page ${idx + 1} right`}
              onClick={() => moveItem(idx, 1)}
              disabled={idx === organizePlan.length - 1}
              className="rounded border border-slate-200 p-1 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
            >
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-label={`Rotate page ${idx + 1} clockwise`}
              onClick={() => {
                if (!onChangeOrganizePlan) return;
                const copy = [...organizePlan];
                copy[idx] = { ...item, rotation: ((item.rotation + 90) % 360) as 0 | 90 | 180 | 270 };
                onChangeOrganizePlan(copy);
              }}
              className="rounded border border-red-200 p-1 text-[#E5322D] hover:bg-red-50"
            >
              <RotateCw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-label={`Duplicate page ${idx + 1}`}
              onClick={() => {
                if (!onChangeOrganizePlan) return;
                const copy = [...organizePlan];
                copy.splice(idx + 1, 0, { ...item, id: `${item.id}-dup-${Date.now()}` });
                onChangeOrganizePlan(copy);
              }}
              className="rounded border border-slate-200 p-1 text-slate-700 hover:bg-slate-100"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-label={`Delete page ${idx + 1}`}
              disabled={organizePlan.length <= 1}
              onClick={() => {
                if (!onChangeOrganizePlan || organizePlan.length <= 1) return;
                onChangeOrganizePlan(organizePlan.filter((_, i) => i !== idx));
              }}
              className="rounded border border-slate-200 p-1 text-red-600 hover:bg-red-50 disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

interface PdfCanvasPreviewProps {
  file: File;
  currentPage: number;
  onPageChange: (page: number) => void;
  onTotalPages?: (total: number) => void;
  interactionMode?: 'none' | 'redact' | 'edit' | 'crop' | 'sign';
  activeDrawTool?: 'text' | 'highlight' | 'rect' | 'circle' | 'line' | 'draw' | 'stamp' | 'redact' | 'signature';
  drawColorHex?: string;
  drawText?: string;
  cropMargins?: { leftPct: number; topPct: number; rightPct: number; bottomPct: number };
  overlays?: InteractiveOverlayElement[];
  onAddOverlay?: (el: InteractiveOverlayElement) => void;
  onSetSignaturePos?: (coords: { page: number; xPct: number; yPct: number }) => void;
}

export function PdfCanvasPreview({
  file,
  currentPage,
  onPageChange,
  onTotalPages,
  interactionMode = 'none',
  activeDrawTool = 'rect',
  drawColorHex = '#1D4ED8',
  drawText = 'Annotation',
  cropMargins,
  overlays = [],
  onAddOverlay,
  onSetSignaturePos,
}: PdfCanvasPreviewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayLayerRef = useRef<HTMLDivElement | null>(null);

  const [numPages, setNumPages] = useState<number>(1);
  const [zoom, setZoom] = useState<number>(1.0);
  const [fitMode, setFitMode] = useState<'custom' | 'width' | 'page'>('width');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [passwordNeeded, setPasswordNeeded] = useState(false);
  const [previewPassword, setPreviewPassword] = useState('');
  const [loadingPage, setLoadingPage] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pdfDoc, setPdfDoc] = useState<unknown>(null);

  // Pointer drag state for drawing rectangles / freehand strokes
  const [dragStart, setDragStart] = useState<{ xPct: number; yPct: number } | null>(null);
  const [dragCurrent, setDragCurrent] = useState<{ xPct: number; yPct: number } | null>(null);
  const [freehandPts, setFreehandPts] = useState<Array<{ xPct: number; yPct: number }>>([]);

  useEffect(() => {
    let cancelled = false;
    async function openDoc() {
      setErrorMsg(null);
      setPasswordNeeded(false);
      try {
        const pdfjs = await import('pdfjs-dist');
        pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
        const data = new Uint8Array(await file.arrayBuffer());
        const doc = await pdfjs.getDocument({ data, password: previewPassword || undefined }).promise;
        if (cancelled) return;
        setPdfDoc(doc);
        setNumPages(doc.numPages);
        onTotalPages?.(doc.numPages);
      } catch (err: unknown) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.toLowerCase().includes('password')) {
          setPasswordNeeded(true);
        } else {
          setErrorMsg(msg);
        }
      }
    }
    void openDoc();
    return () => {
      cancelled = true;
    };
  }, [file, previewPassword]);

  useEffect(() => {
    let cancelled = false;
    async function renderPage() {
      if (!pdfDoc || !canvasRef.current) return;
      setLoadingPage(true);
      try {
        const doc = pdfDoc as { getPage: (n: number) => Promise<{ getViewport: (o: { scale: number }) => { width: number; height: number }; render: (o: unknown) => { promise: Promise<void> } }> };
        const safeP = Math.max(1, Math.min(numPages, currentPage));
        const page = await doc.getPage(safeP);
        const baseVp = page.getViewport({ scale: 1 });
        let effectiveScale = zoom;
        const containerWidth = Math.max(280, (containerRef.current?.clientWidth || 640) - 32);
        if (fitMode === 'width') {
          effectiveScale = containerWidth / Math.max(1, baseVp.width);
        } else if (fitMode === 'page') {
          effectiveScale = Math.min(containerWidth / Math.max(1, baseVp.width), 520 / Math.max(1, baseVp.height));
        }

        const vp = page.getViewport({ scale: Math.max(0.3, Math.min(2.5, effectiveScale)) });
        const cvs = canvasRef.current;
        cvs.width = Math.floor(vp.width);
        cvs.height = Math.floor(vp.height);
        const ctx = cvs.getContext('2d');
        if (ctx && !cancelled) {
          await page.render({ canvasContext: ctx, viewport: vp }).promise;
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Page render failed');
        }
      } finally {
        if (!cancelled) setLoadingPage(false);
      }
    }
    void renderPage();
    return () => {
      cancelled = true;
    };
  }, [pdfDoc, currentPage, zoom, fitMode, numPages]);

  const toPctCoords = (clientX: number, clientY: number) => {
    const rect = overlayLayerRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return { xPct: 0.1, yPct: 0.1 };
    return {
      xPct: Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)),
      yPct: Math.max(0, Math.min(1, (clientY - rect.top) / rect.height)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (interactionMode === 'none') return;
    const pt = toPctCoords(e.clientX, e.clientY);
    if (interactionMode === 'sign') {
      onSetSignaturePos?.({ page: currentPage, xPct: Math.min(0.72, pt.xPct), yPct: Math.min(0.88, pt.yPct) });
      return;
    }
    if (activeDrawTool === 'text' || activeDrawTool === 'stamp') {
      onAddOverlay?.({
        id: `el-${Date.now()}`,
        page: currentPage,
        type: activeDrawTool,
        xPct: pt.xPct,
        yPct: pt.yPct,
        wPct: 0.25,
        hPct: 0.06,
        text: drawText || (activeDrawTool === 'stamp' ? 'APPROVED' : 'Note'),
        colorHex: drawColorHex,
        fontSize: 14,
      });
      return;
    }
    setDragStart(pt);
    setDragCurrent(pt);
    if (activeDrawTool === 'draw') {
      setFreehandPts([pt]);
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragStart) return;
    const pt = toPctCoords(e.clientX, e.clientY);
    setDragCurrent(pt);
    if (activeDrawTool === 'draw') {
      setFreehandPts((prev) => [...prev, pt]);
    }
  };

  const handlePointerUp = () => {
    if (!dragStart || !dragCurrent) return;
    if (activeDrawTool === 'draw' && freehandPts.length >= 2) {
      onAddOverlay?.({
        id: `el-${Date.now()}`,
        page: currentPage,
        type: 'draw',
        xPct: dragStart.xPct,
        yPct: dragStart.yPct,
        points: freehandPts,
        colorHex: drawColorHex,
      });
    } else {
      const xPct = Math.min(dragStart.xPct, dragCurrent.xPct);
      const yPct = Math.min(dragStart.yPct, dragCurrent.yPct);
      const wPct = Math.max(0.03, Math.abs(dragCurrent.xPct - dragStart.xPct));
      const hPct = Math.max(0.025, Math.abs(dragCurrent.yPct - dragStart.yPct));
      onAddOverlay?.({
        id: `el-${Date.now()}`,
        page: currentPage,
        type: interactionMode === 'redact' ? 'redact' : activeDrawTool,
        xPct,
        yPct,
        wPct,
        hPct,
        colorHex: interactionMode === 'redact' ? '#000000' : drawColorHex,
        opacity: activeDrawTool === 'highlight' ? 0.35 : 1,
      });
    }
    setDragStart(null);
    setDragCurrent(null);
    setFreehandPts([]);
  };

  const pageOverlays = overlays.filter((o) => o.page === currentPage);

  return (
    <div ref={containerRef} data-clarity-mask="true" className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      {/* Viewer Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2 text-xs">
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Previous page"
            onClick={() => onPageChange(Math.max(1, currentPage - 1))}
            disabled={currentPage <= 1}
            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="px-2 font-semibold text-slate-800">
            Page {currentPage} / {numPages}
          </span>
          <button
            type="button"
            aria-label="Next page"
            onClick={() => onPageChange(Math.min(numPages, currentPage + 1))}
            disabled={currentPage >= numPages}
            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setFitMode('custom');
              setZoom((z) => Math.max(0.4, Number((z - 0.2).toFixed(2))));
            }}
            aria-label="Zoom out"
            className="rounded-lg border border-slate-200 bg-white p-1.5 hover:bg-slate-100"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setFitMode('width')}
            className={`rounded-lg border px-2 py-1 font-medium ${fitMode === 'width' ? 'border-[#E5322D] bg-red-50 text-[#E5322D]' : 'border-[#EAEAEA] bg-white text-[#171717]'}`}
          >
            Fit Width
          </button>
          <button
            type="button"
            onClick={() => setFitMode('page')}
            className={`rounded-lg border px-2 py-1 font-medium ${fitMode === 'page' ? 'border-[#E5322D] bg-red-50 text-[#E5322D]' : 'border-[#EAEAEA] bg-white text-[#171717]'}`}
          >
            Fit Page
          </button>
          <button
            type="button"
            onClick={() => {
              setFitMode('custom');
              setZoom((z) => Math.min(2.4, Number((z + 0.2).toFixed(2))));
            }}
            aria-label="Zoom in"
            className="rounded-lg border border-slate-200 bg-white p-1.5 hover:bg-slate-100"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen preview'}
            onClick={() => {
              if (!document.fullscreenElement) {
                containerRef.current?.requestFullscreen?.().catch(() => {});
                setIsFullscreen(true);
              } else {
                document.exitFullscreen?.().catch(() => {});
                setIsFullscreen(false);
              }
            }}
            className="rounded-lg border border-slate-200 bg-white p-1.5 hover:bg-slate-100"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {passwordNeeded ? (
        <div className="flex flex-col items-center gap-3 p-8 text-center">
          <Lock className="h-8 w-8 text-[#E5322D]" />
          <p className="text-sm font-semibold text-slate-800">This PDF is encrypted for viewing</p>
          <div className="flex gap-2">
            <input
              type="password"
              placeholder="Enter view password"
              value={previewPassword}
              onChange={(e) => setPreviewPassword(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>
        </div>
      ) : errorMsg ? (
        <div className="p-6 text-center text-xs text-red-700">{errorMsg}</div>
      ) : (
        <div className="relative flex justify-center overflow-auto bg-slate-100 p-4">
          <div
            ref={overlayLayerRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            style={{ touchAction: interactionMode !== 'none' ? 'none' : 'manipulation' }}
            className={`relative inline-block shadow-md ${interactionMode !== 'none' ? 'cursor-crosshair select-none' : ''}`}
          >
            <canvas ref={canvasRef} className="block max-w-full bg-white" />

            {/* Live Crop Mask Visualization */}
            {interactionMode === 'crop' && cropMargins && (
              <div
                aria-hidden="true"
                style={{
                  left: `${cropMargins.leftPct * 100}%`,
                  top: `${cropMargins.topPct * 100}%`,
                  right: `${cropMargins.rightPct * 100}%`,
                  bottom: `${cropMargins.bottomPct * 100}%`,
                }}
                className="pointer-events-none absolute border-2 border-dashed border-[#E5322D] bg-red-500/10"
              />
            )}

            {/* Interactive Overlays */}
            {pageOverlays.map((ov) => {
              if (ov.type === 'draw' && ov.points && ov.points.length > 1) {
                const pathD = ov.points.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.xPct * 100} ${pt.yPct * 100}`).join(' ');
                return (
                  <svg key={ov.id} viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full">
                    <path d={pathD} fill="none" stroke={ov.colorHex || '#1D4ED8'} strokeWidth="0.7" />
                  </svg>
                );
              }
              return (
                <div
                  key={ov.id}
                  style={{
                    left: `${ov.xPct * 100}%`,
                    top: `${ov.yPct * 100}%`,
                    width: `${(ov.wPct || 0.2) * 100}%`,
                    height: `${(ov.hPct || 0.05) * 100}%`,
                    borderColor: ov.type === 'redact' ? '#dc2626' : ov.colorHex || '#1D4ED8',
                    backgroundColor:
                      ov.type === 'redact'
                        ? 'rgba(15, 23, 42, 0.88)'
                        : ov.type === 'highlight'
                        ? 'rgba(250, 204, 21, 0.42)'
                        : ov.type === 'signature'
                        ? 'rgba(29, 78, 216, 0.14)'
                        : 'transparent',
                  }}
                  className={`pointer-events-none absolute flex items-center justify-center rounded border-2 text-[11px] font-bold ${
                    ov.type === 'circle' ? '!rounded-full' : ''
                  }`}
                >
                  {(ov.type === 'text' || ov.type === 'stamp' || ov.type === 'signature') && (
                    <span className="truncate px-1" style={{ color: ov.colorHex || '#1d4ed8' }}>
                      {ov.text}
                    </span>
                  )}
                </div>
              );
            })}

            {/* Active Drag Ghost */}
            {dragStart && dragCurrent && activeDrawTool !== 'draw' && (
              <div
                style={{
                  left: `${Math.min(dragStart.xPct, dragCurrent.xPct) * 100}%`,
                  top: `${Math.min(dragStart.yPct, dragCurrent.yPct) * 100}%`,
                  width: `${Math.abs(dragCurrent.xPct - dragStart.xPct) * 100}%`,
                  height: `${Math.abs(dragCurrent.yPct - dragStart.yPct) * 100}%`,
                }}
                className="pointer-events-none absolute border-2 border-[#E5322D] bg-red-500/20"
              />
            )}

            {loadingPage && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-white/60 text-xs font-semibold text-[#E5322D]">
                Rendering PDF page...
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
