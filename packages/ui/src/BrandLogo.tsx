import React from 'react';

type LogoSize = 'sm' | 'headerMobile' | 'headerDesktop' | 'md' | 'lg';

const SIZE_MAP: Record<LogoSize, { width: number; height: number; className: string; src: string }> = {
  sm: { width: 55, height: 40, className: 'h-10 w-auto shrink-0 select-none', src: '/brand/king-pdf-logo-sm.webp' },
  headerMobile: { width: 61, height: 44, className: 'h-11 w-auto shrink-0 select-none', src: '/brand/king-pdf-logo-sm.webp' },
  headerDesktop: { width: 72, height: 52, className: 'h-[52px] w-auto shrink-0 select-none', src: '/brand/king-pdf-logo-sm.webp' },
  md: { width: 88, height: 64, className: 'h-16 w-auto shrink-0 select-none', src: '/brand/king-pdf-logo.webp' },
  lg: { width: 121, height: 88, className: 'h-[88px] w-auto shrink-0 select-none', src: '/brand/king-pdf-logo.webp' },
};

export function BrandLogo({
  size = 'headerDesktop',
  priority = false,
  className = '',
}: {
  size?: LogoSize;
  priority?: boolean;
  className?: string;
}) {
  const dims = SIZE_MAP[size];
  return (
    <img
      src={dims.src}
      alt="King PDF - Online PDF Tools Platform"
      width={dims.width}
      height={dims.height}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      className={`${dims.className} ${className}`.trim()}
    />
  );
}

export function BrandEmblemIcon({ size = 36, className = '' }: { size?: number; className?: string }) {
  return (
    <img
      src="/brand/king-pdf-icon.webp"
      alt="King PDF - Online PDF Tools Platform"
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      className={`shrink-0 select-none object-contain ${className}`.trim()}
    />
  );
}
