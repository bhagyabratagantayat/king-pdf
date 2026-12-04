import React from 'react';
import {
  Combine,
  Crop,
  Edit3,
  FileCheck2,
  FileCode2,
  FileDiff,
  FileSearch,
  FileSpreadsheet,
  FileText,
  Hash,
  Image as ImageIcon,
  Languages,
  Layers,
  Lock,
  Minimize2,
  Presentation,
  RotateCw,
  ScanText,
  Scissors,
  ShieldAlert,
  Sparkles,
  Stamp,
  Unlock,
  Wand2,
} from 'lucide-react';
import type { ToolDefinition } from '@pdf-platform/shared';

function getIconGlyph(slug: string, iconSizeClass: string) {
  switch (slug) {
    case 'merge-pdf':
      return <Combine className={iconSizeClass} />;
    case 'split-pdf':
    case 'remove-pages':
    case 'remove-pdf-pages':
    case 'extract-pages':
    case 'extract-pdf-pages':
      return <Scissors className={iconSizeClass} />;
    case 'organize-pdf':
      return <Layers className={iconSizeClass} />;
    case 'compress-pdf':
      return <Minimize2 className={iconSizeClass} />;
    case 'repair-pdf':
      return <Wand2 className={iconSizeClass} />;
    case 'ocr-pdf':
      return <ScanText className={iconSizeClass} />;
    case 'jpg-to-pdf':
    case 'png-to-pdf':
    case 'pdf-to-jpg':
      return <ImageIcon className={iconSizeClass} />;
    case 'word-to-pdf':
    case 'pdf-to-word':
      return <FileText className={iconSizeClass} />;
    case 'powerpoint-to-pdf':
    case 'pdf-to-powerpoint':
      return <Presentation className={iconSizeClass} />;
    case 'excel-to-pdf':
    case 'pdf-to-excel':
      return <FileSpreadsheet className={iconSizeClass} />;
    case 'html-to-pdf':
    case 'pdf-to-markdown':
      return <FileCode2 className={iconSizeClass} />;
    case 'pdf-to-pdfa':
      return <FileCheck2 className={iconSizeClass} />;
    case 'rotate-pdf':
      return <RotateCw className={iconSizeClass} />;
    case 'add-page-numbers':
      return <Hash className={iconSizeClass} />;
    case 'add-watermark':
      return <Stamp className={iconSizeClass} />;
    case 'crop-pdf':
      return <Crop className={iconSizeClass} />;
    case 'pdf-forms':
      return <FileSearch className={iconSizeClass} />;
    case 'unlock-pdf':
      return <Unlock className={iconSizeClass} />;
    case 'protect-pdf':
      return <Lock className={iconSizeClass} />;
    case 'sign-pdf':
      return <Stamp className={iconSizeClass} />;
    case 'redact-pdf':
      return <ShieldAlert className={iconSizeClass} />;
    case 'compare-pdf':
      return <FileDiff className={iconSizeClass} />;
    case 'ai-summarizer':
    case 'ai-pdf-summarizer':
      return <Sparkles className={iconSizeClass} />;
    case 'translate-pdf':
      return <Languages className={iconSizeClass} />;
    default:
      return <Edit3 className={iconSizeClass} />;
  }
}

function getBadgeTone(tool: Pick<ToolDefinition, 'slug' | 'category'>): string {
  if (tool.slug.includes('word')) return 'bg-sky-50 text-sky-700 border-sky-200';
  if (tool.slug.includes('excel')) return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (tool.slug.includes('powerpoint')) return 'bg-orange-50 text-orange-700 border-orange-200';
  if (tool.slug.includes('jpg') || tool.slug.includes('png') || tool.slug.includes('html')) {
    return 'bg-amber-50 text-amber-700 border-amber-200';
  }
  switch (tool.category) {
    case 'organize':
      return 'bg-red-50 text-[#E5322D] border-red-200';
    case 'optimize':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'convert-to':
    case 'convert-from':
      return 'bg-neutral-100 text-[#171717] border-[#EAEAEA]';
    case 'edit':
      return 'bg-rose-50 text-rose-700 border-rose-200';
    case 'security':
      return 'bg-neutral-900 text-white border-neutral-800';
    case 'intelligence':
      return 'bg-red-50 text-[#E5322D] border-red-200';
    default:
      return 'bg-red-50 text-[#E5322D] border-red-200';
  }
}

export function ToolBadgeIcon({
  tool,
  size = 'md',
}: {
  tool: Pick<ToolDefinition, 'slug' | 'category'>;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}) {
  const boxClass =
    size === 'xs'
      ? 'h-7 w-7 rounded-lg'
      : size === 'sm'
      ? 'h-8 w-8 rounded-lg'
      : size === 'lg'
      ? 'h-12 w-12 rounded-xl'
      : 'h-10 w-10 rounded-xl';
  const iconClass =
    size === 'xs'
      ? 'h-3.5 w-3.5'
      : size === 'sm'
      ? 'h-4 w-4'
      : size === 'lg'
      ? 'h-6 w-6'
      : 'h-5 w-5';

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center border ${boxClass} ${getBadgeTone(tool)}`}
      aria-hidden="true"
    >
      {getIconGlyph(tool.slug, iconClass)}
    </span>
  );
}
