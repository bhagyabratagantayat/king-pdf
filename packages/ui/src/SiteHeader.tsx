'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Menu, X, ShieldCheck, Wrench, WifiOff, UserCircle2, LayoutGrid } from 'lucide-react';
import { TOOL_CATEGORIES } from '@pdf-platform/shared';
import { getBrandConfig } from '@pdf-platform/configuration';

export function SiteHeader({ currentUserEmail }: { currentUserEmail?: string | null }) {
  const brand = getBrandConfig();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(true);

  useEffect(() => {
    setIsOnline(navigator.onLine);
    const onUp = () => setIsOnline(true);
    const onDown = () => setIsOnline(false);
    window.addEventListener('online', onUp);
    window.addEventListener('offline', onDown);
    return () => {
      window.removeEventListener('online', onUp);
      window.removeEventListener('offline', onDown);
    };
  }, []);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      {!isOnline && (
        <div
          role="status"
          className="flex items-center justify-center gap-2 bg-amber-500 px-4 py-1.5 text-xs font-semibold text-white"
        >
          <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
          <span>You are offline. Static pages remain available; uploads and conversions will resume automatically on reconnect.</span>
        </div>
      )}
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-4">
          <Link href="/" className="flex shrink-0 items-center gap-2 text-slate-900 no-underline">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-700 text-white shadow-sm">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                <path d="M7 3h7l5 5v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" />
                <path d="M14 3v5h5" />
                <path d="M9 13h6M9 17h4" />
              </svg>
            </span>
            <span className="whitespace-nowrap text-lg font-bold tracking-tight text-slate-900">{brand.appName}</span>
          </Link>

          <nav aria-label="Primary Navigation" className="hidden items-center gap-0.5 md:flex">
            <Link href="/tools/merge-pdf" className="whitespace-nowrap rounded-lg px-2.5 py-2 text-sm font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700">
              Merge PDF
            </Link>
            <Link href="/tools/split-pdf" className="whitespace-nowrap rounded-lg px-2.5 py-2 text-sm font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700">
              Split PDF
            </Link>
            <Link href="/tools/compress-pdf" className="whitespace-nowrap rounded-lg px-2.5 py-2 text-sm font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700">
              Compress PDF
            </Link>
            <Link href="/tools/pdf-to-word" className="hidden whitespace-nowrap rounded-lg px-2.5 py-2 text-sm font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700 xl:inline-block">
              PDF to Word
            </Link>
            <Link href="/tools" className="inline-flex whitespace-nowrap items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50">
              <LayoutGrid className="h-4 w-4 shrink-0" aria-hidden="true" />
              All 33 Tools
            </Link>
            <Link href="/blog" className="whitespace-nowrap rounded-lg px-2.5 py-2 text-sm font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700">
              Guides
            </Link>
            <Link href="/faq" className="whitespace-nowrap rounded-lg px-2.5 py-2 text-sm font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700">
              FAQ
            </Link>
          </nav>
        </div>

        <div className="hidden shrink-0 items-center gap-2 md:flex">
          <Link
            href="/security"
            className="inline-flex whitespace-nowrap items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          >
            <ShieldCheck className="h-4 w-4 shrink-0 text-blue-700" aria-hidden="true" />
            Security
          </Link>
          <Link
            href="/admin"
            className="inline-flex whitespace-nowrap items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          >
            <Wrench className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
            Admin
          </Link>
          {currentUserEmail ? (
            <Link
              href="/account"
              className="inline-flex whitespace-nowrap items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-800 hover:bg-blue-100"
            >
              <UserCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="max-w-[140px] truncate">{currentUserEmail}</span>
            </Link>
          ) : (
            <div className="flex items-center gap-1.5">
              <Link href="/login" className="whitespace-nowrap rounded-lg px-2.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100">
                Sign in
              </Link>
              <Link href="/register" className="whitespace-nowrap rounded-lg bg-blue-700 px-3.5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-800">
                Create Account
              </Link>
            </div>
          )}
        </div>

        <button
          type="button"
          className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-100 md:hidden"
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((v) => !v)}
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
          <div className="grid grid-cols-2 gap-2 pb-3">
            {TOOL_CATEGORIES.map((cat) => (
              <Link
                key={cat.slug}
                href={`/tools#${cat.slug}`}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-800 hover:border-blue-300 hover:bg-blue-50"
              >
                {cat.label}
              </Link>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
            <Link href="/tools" onClick={() => setMobileOpen(false)} className="rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white">
              All 33 PDF Tools
            </Link>
            <Link href="/features" onClick={() => setMobileOpen(false)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700">
              Features
            </Link>
            <Link href="/how-it-works" onClick={() => setMobileOpen(false)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700">
              How It Works
            </Link>
            <Link href="/blog" onClick={() => setMobileOpen(false)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700">
              Guides
            </Link>
            <Link href="/faq" onClick={() => setMobileOpen(false)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700">
              FAQ
            </Link>
            <Link href="/security" onClick={() => setMobileOpen(false)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700">
              Security
            </Link>
            <Link href="/admin" onClick={() => setMobileOpen(false)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700">
              Admin
            </Link>
            <Link href={currentUserEmail ? '/account' : '/login'} onClick={() => setMobileOpen(false)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700">
              {currentUserEmail ? 'Account' : 'Sign in'}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
