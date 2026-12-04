'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  Globe,
  HelpCircle,
  Info,
  LayoutGrid,
  Menu,
  ShieldCheck,
  Sparkles,
  UserCircle2,
  WifiOff,
  X,
} from 'lucide-react';
import { BLOG_POSTS, TOOL_CATALOGUE, TOOL_CATEGORIES } from '@pdf-platform/shared';
import { getBrandConfig } from '@pdf-platform/configuration';
import { BrandLogo } from './BrandLogo';
import { ToolBadgeIcon } from './ToolBadgeIcon';

type DesktopDropdown = 'convert' | 'mega' | null;

const CONVERT_TO_TOOLS = TOOL_CATALOGUE.filter((t) => t.category === 'convert-to');
const CONVERT_FROM_TOOLS = TOOL_CATALOGUE.filter((t) => t.category === 'convert-from');

export function SiteHeader({ currentUserEmail }: { currentUserEmail?: string | null }) {
  const brand = getBrandConfig();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [desktopMenu, setDesktopMenu] = useState<DesktopDropdown>(null);
  const [expandedToolCats, setExpandedToolCats] = useState<Record<string, boolean>>({ organize: false });
  const [expandedInfoGroups, setExpandedInfoGroups] = useState<Record<string, boolean>>({});
  const [isOnline, setIsOnline] = useState(true);
  const headerRef = useRef<HTMLElement | null>(null);
  const pushedHistoryRef = useRef(false);
  const hoverCloseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const desktopMenuModeRef = useRef<'hover' | 'click' | null>(null);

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

  // Close desktop dropdowns on outside click or Escape
  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        desktopMenuModeRef.current = null;
        setDesktopMenu(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        desktopMenuModeRef.current = null;
        setDesktopMenu(null);
        if (mobileOpen) {
          closeDrawer(false);
        }
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onClickOutside);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileOpen]);

  // Body scroll lock & Android Back button handling when mobile drawer is open
  useEffect(() => {
    if (!mobileOpen) {
      document.body.style.overflow = '';
      return;
    }
    document.body.style.overflow = 'hidden';

    try {
      if (!pushedHistoryRef.current) {
        window.history.pushState({ kingpdfDrawer: true }, '');
        pushedHistoryRef.current = true;
      }
    } catch {
      // Ignore history errors in restricted contexts
    }

    const onPopState = () => {
      pushedHistoryRef.current = false;
      setMobileOpen(false);
    };
    window.addEventListener('popstate', onPopState);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('popstate', onPopState);
    };
  }, [mobileOpen]);

  const closeDrawer = useCallback((fromLinkNavigation: boolean) => {
    setMobileOpen(false);
    if (!fromLinkNavigation && pushedHistoryRef.current) {
      pushedHistoryRef.current = false;
      try {
        if (window.history.state && window.history.state.kingpdfDrawer) {
          window.history.back();
        }
      } catch {
        // Ignore
      }
    } else if (fromLinkNavigation) {
      pushedHistoryRef.current = false;
    }
  }, []);

  const toggleToolCat = (slug: string) => {
    setExpandedToolCats((prev) => ({ ...prev, [slug]: !prev[slug] }));
  };

  const toggleInfoGroup = (key: string) => {
    setExpandedInfoGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const closeDesktopMenu = useCallback(() => {
    if (hoverCloseTimer.current) clearTimeout(hoverCloseTimer.current);
    desktopMenuModeRef.current = null;
    setDesktopMenu(null);
  }, []);

  const scheduleMenuOpen = (menu: Exclude<DesktopDropdown, null>) => {
    if (hoverCloseTimer.current) clearTimeout(hoverCloseTimer.current);
    setDesktopMenu((curr) => {
      if (curr !== menu) {
        desktopMenuModeRef.current = 'hover';
      }
      return menu;
    });
  };

  const scheduleMenuClose = () => {
    if (desktopMenuModeRef.current === 'click') return;
    if (hoverCloseTimer.current) clearTimeout(hoverCloseTimer.current);
    hoverCloseTimer.current = setTimeout(() => {
      desktopMenuModeRef.current = null;
      setDesktopMenu(null);
    }, 160);
  };

  const handleDesktopTriggerClick = (menu: Exclude<DesktopDropdown, null>) => {
    if (hoverCloseTimer.current) clearTimeout(hoverCloseTimer.current);
    if (desktopMenu === menu) {
      if (desktopMenuModeRef.current === 'hover') {
        desktopMenuModeRef.current = 'click';
        return;
      }
      closeDesktopMenu();
    } else {
      desktopMenuModeRef.current = 'click';
      setDesktopMenu(menu);
    }
  };

  return (
    <header ref={headerRef} className="sticky top-0 z-40 border-b border-[#EAEAEA] bg-white">
      {!isOnline && (
        <div
          role="status"
          className="flex items-center justify-center gap-2 bg-amber-600 px-4 py-1.5 text-xs font-semibold text-white"
        >
          <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>You are offline. Static pages remain available; uploads will resume on reconnect.</span>
        </div>
      )}

      {/* Desktop & Mobile Top Bar */}
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:px-6 lg:h-[72px] lg:px-8">
        {/* Mobile Hamburger + Logo Left */}
        <div className="flex items-center gap-2 lg:hidden">
          <button
            type="button"
            data-testid="mobile-menu-toggle"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            aria-controls="kingpdf-mobile-drawer"
            onClick={() => (mobileOpen ? closeDrawer(false) : setMobileOpen(true))}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#171717] transition hover:bg-[#F7F7F7]"
          >
            {mobileOpen ? <X className="h-6 w-6" aria-hidden="true" /> : <Menu className="h-6 w-6" aria-hidden="true" />}
          </button>
          <Link href="/" className="inline-flex items-center no-underline" onClick={() => setMobileOpen(false)}>
            <BrandLogo size="headerMobile" priority />
          </Link>
        </div>

        {/* Desktop Logo Left */}
        <div className="hidden items-center gap-5 lg:flex">
          <Link href="/" className="inline-flex shrink-0 items-center no-underline" onClick={closeDesktopMenu}>
            <BrandLogo size="headerDesktop" priority />
          </Link>

          {/* Desktop Center Navigation */}
          <nav aria-label="Primary Navigation" className="flex items-center gap-1">
            <Link
              href="/tools/merge-pdf"
              onClick={closeDesktopMenu}
              className="whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold text-[#171717] transition hover:bg-[#F7F7F7] hover:text-[#E5322D]"
            >
              Merge PDF
            </Link>
            <Link
              href="/tools/split-pdf"
              onClick={closeDesktopMenu}
              className="whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold text-[#171717] transition hover:bg-[#F7F7F7] hover:text-[#E5322D]"
            >
              Split PDF
            </Link>
            <Link
              href="/tools/compress-pdf"
              onClick={closeDesktopMenu}
              className="whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold text-[#171717] transition hover:bg-[#F7F7F7] hover:text-[#E5322D]"
            >
              Compress PDF
            </Link>

            {/* Convert PDF Dropdown Trigger */}
            <div
              className="relative"
              onMouseEnter={() => scheduleMenuOpen('convert')}
              onMouseLeave={scheduleMenuClose}
            >
              <button
                type="button"
                data-testid="desktop-convert-trigger"
                aria-expanded={desktopMenu === 'convert'}
                aria-haspopup="true"
                onClick={() => handleDesktopTriggerClick('convert')}
                className={`inline-flex whitespace-nowrap items-center gap-1 rounded-lg px-3 py-2 text-sm font-semibold transition ${
                  desktopMenu === 'convert' ? 'bg-red-50 text-[#E5322D]' : 'text-[#171717] hover:bg-[#F7F7F7] hover:text-[#E5322D]'
                }`}
              >
                <span>Convert PDF</span>
                <ChevronDown
                  className={`h-4 w-4 transition-transform ${desktopMenu === 'convert' ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>

              {desktopMenu === 'convert' && (
                <div
                  role="menu"
                  data-testid="desktop-convert-menu"
                  className="absolute left-0 top-full mt-1 w-[540px] rounded-2xl border border-[#EAEAEA] bg-white p-5 shadow-xl"
                >
                  <div className="grid grid-cols-2 gap-6">
                    <div>
                      <p className="mb-2.5 text-xs font-bold uppercase tracking-wider text-[#666666]">Convert to PDF</p>
                      <ul className="space-y-1">
                        {CONVERT_TO_TOOLS.map((t) => (
                          <li key={t.slug}>
                            <Link
                              href={`/tools/${t.slug}`}
                              onClick={closeDesktopMenu}
                              className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm font-semibold text-[#171717] transition hover:bg-[#F7F7F7] hover:text-[#E5322D]"
                            >
                              <ToolBadgeIcon tool={t} size="xs" />
                              <span>{t.name}</span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <p className="mb-2.5 text-xs font-bold uppercase tracking-wider text-[#666666]">Convert from PDF</p>
                      <ul className="space-y-1">
                        {CONVERT_FROM_TOOLS.map((t) => (
                          <li key={t.slug}>
                            <Link
                              href={`/tools/${t.slug}`}
                              onClick={closeDesktopMenu}
                              className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm font-semibold text-[#171717] transition hover:bg-[#F7F7F7] hover:text-[#E5322D]"
                            >
                              <ToolBadgeIcon tool={t} size="xs" />
                              <span>{t.name}</span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* All PDF Tools Mega Menu Trigger */}
            <div
              onMouseEnter={() => scheduleMenuOpen('mega')}
              onMouseLeave={scheduleMenuClose}
            >
              <button
                type="button"
                data-testid="desktop-mega-trigger"
                aria-expanded={desktopMenu === 'mega'}
                aria-haspopup="true"
                onClick={() => handleDesktopTriggerClick('mega')}
                className={`inline-flex whitespace-nowrap items-center gap-1 rounded-lg px-3 py-2 text-sm font-semibold transition ${
                  desktopMenu === 'mega' ? 'bg-red-50 text-[#E5322D]' : 'text-[#171717] hover:bg-[#F7F7F7] hover:text-[#E5322D]'
                }`}
              >
                <span>All PDF Tools</span>
                <ChevronDown
                  className={`h-4 w-4 transition-transform ${desktopMenu === 'mega' ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>
            </div>
          </nav>
        </div>

        {/* Desktop Right Utility & Auth Actions */}
        <div className="hidden shrink-0 items-center gap-2 lg:flex">
          <Link
            href="/security"
            className="inline-flex whitespace-nowrap items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-medium text-[#666666] transition hover:bg-[#F7F7F7] hover:text-[#171717]"
          >
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#E5322D]" aria-hidden="true" />
            <span>Security</span>
          </Link>
          <Link
            href="/blog"
            className="whitespace-nowrap rounded-lg px-2.5 py-2 text-sm font-medium text-[#666666] transition hover:bg-[#F7F7F7] hover:text-[#171717]"
          >
            Guides
          </Link>
          {currentUserEmail ? (
            <Link
              href="/account"
              className="inline-flex whitespace-nowrap items-center gap-1.5 rounded-lg border border-[#EAEAEA] bg-[#F7F7F7] px-3 py-2 text-sm font-semibold text-[#171717] hover:border-[#E5322D]"
            >
              <UserCircle2 className="h-4 w-4 shrink-0 text-[#E5322D]" aria-hidden="true" />
              <span className="max-w-[140px] truncate">{currentUserEmail}</span>
            </Link>
          ) : (
            <div className="flex items-center gap-2 pl-1">
              <Link
                href="/login"
                className="whitespace-nowrap rounded-xl px-3 py-2 text-sm font-semibold text-[#171717] transition hover:bg-[#F7F7F7]"
              >
                Login
              </Link>
              <Link
                href="/register"
                className="whitespace-nowrap rounded-xl bg-[#E5322D] px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#C92520]"
              >
                Sign up
              </Link>
            </div>
          )}
        </div>

        {/* Mobile Right Quick Grid Launcher */}
        <div className="flex items-center gap-1 lg:hidden">
          <Link
            href="/login"
            className="hidden rounded-lg px-3 py-2 text-sm font-semibold text-[#171717] hover:bg-[#F7F7F7] sm:inline-flex"
          >
            Login
          </Link>
          <Link
            href="/tools"
            aria-label="Browse all 33 PDF tools"
            onClick={() => setMobileOpen(false)}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#171717] transition hover:bg-[#F7F7F7] hover:text-[#E5322D]"
          >
            <LayoutGrid className="h-5 w-5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Desktop Wide Mega Menu Panel */}
      {desktopMenu === 'mega' && (
        <div
          role="region"
          aria-label="All PDF Tools Mega Menu"
          data-testid="desktop-mega-menu"
          onMouseEnter={() => scheduleMenuOpen('mega')}
          onMouseLeave={scheduleMenuClose}
          className="absolute inset-x-0 top-full hidden border-b border-[#EAEAEA] bg-white shadow-2xl lg:block"
        >
          <div className="mx-auto max-w-7xl px-6 py-6 lg:px-8">
            <div className="grid grid-cols-4 gap-6 xl:grid-cols-7">
              {TOOL_CATEGORIES.map((cat) => {
                const items = TOOL_CATALOGUE.filter((t) => t.category === cat.slug);
                return (
                  <div key={cat.slug} className="space-y-2.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#666666]">{cat.label}</p>
                    <ul className="space-y-1">
                      {items.map((tool) => (
                        <li key={tool.slug}>
                          <Link
                            href={`/tools/${tool.slug}`}
                            onClick={closeDesktopMenu}
                            className="flex items-center gap-2 rounded-lg px-1.5 py-1.5 text-xs font-semibold text-[#171717] transition hover:bg-[#F7F7F7] hover:text-[#E5322D]"
                          >
                            <ToolBadgeIcon tool={tool} size="xs" />
                            <span className="truncate">{tool.name}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#EAEAEA] pt-4 text-xs">
              <p className="text-[#666666]">
                {brand.appName}: {TOOL_CATALOGUE.length} verified PDF tools — guest ready on mobile and desktop.
              </p>
              <div className="flex items-center gap-4">
                <Link href="/tools" onClick={closeDesktopMenu} className="font-bold text-[#E5322D] hover:underline">
                  View All {TOOL_CATALOGUE.length} PDF Tools &rarr;
                </Link>
                <Link href="/features" onClick={closeDesktopMenu} className="font-semibold text-[#171717] hover:text-[#E5322D]">
                  Features
                </Link>
                <Link href="/faq" onClick={closeDesktopMenu} className="font-semibold text-[#171717] hover:text-[#E5322D]">
                  FAQ
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Full-Height Mobile Slide Navigation Drawer */}
      {mobileOpen && (
        <div
          id="kingpdf-mobile-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation"
          data-testid="mobile-nav-drawer"
          className="fixed inset-0 z-50 flex flex-col overflow-x-hidden bg-white lg:hidden"
        >
          {/* Drawer Header */}
          <div className="flex h-16 shrink-0 items-center justify-between border-b border-[#EAEAEA] px-4">
            <Link href="/" onClick={() => closeDrawer(true)} className="inline-flex items-center">
              <BrandLogo size="headerMobile" />
            </Link>
            <button
              type="button"
              data-testid="mobile-menu-close"
              aria-label="Close navigation menu"
              onClick={() => closeDrawer(false)}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#171717] hover:bg-[#F7F7F7]"
            >
              <X className="h-6 w-6" aria-hidden="true" />
            </button>
          </div>

          {/* Scrollable Drawer Content */}
          <nav aria-label="Mobile Menu" className="flex-1 overflow-y-auto px-4 py-4">
            {/* Expandable PDF Tool Categories */}
            <div className="space-y-1">
              <p className="px-2 pb-1 text-[11px] font-bold uppercase tracking-wider text-[#666666]">
                PDF Tools by Category
              </p>
              {TOOL_CATEGORIES.map((cat) => {
                const isOpen = Boolean(expandedToolCats[cat.slug]);
                const items = TOOL_CATALOGUE.filter((t) => t.category === cat.slug);
                const panelId = `mob-cat-${cat.slug}`;
                return (
                  <div key={cat.slug} className="rounded-xl border border-[#EAEAEA] bg-white">
                    <button
                      type="button"
                      data-testid={`mobile-cat-toggle-${cat.slug}`}
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleToolCat(cat.slug);
                      }}
                      className="flex min-h-[48px] w-full items-center justify-between px-3.5 py-2.5 text-left text-xs font-bold uppercase tracking-wider text-[#171717] transition hover:bg-[#F7F7F7]"
                    >
                      <span>
                        {cat.label} <span className="font-medium text-[#666666]">({items.length})</span>
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 text-[#666666] transition-transform ${isOpen ? 'rotate-180 text-[#E5322D]' : ''}`}
                        aria-hidden="true"
                      />
                    </button>
                    {isOpen && (
                      <ul id={panelId} className="space-y-1 border-t border-[#EAEAEA] bg-[#F7F7F7]/60 px-2 py-2">
                        {items.map((tool) => (
                          <li key={tool.slug}>
                            <Link
                              href={`/tools/${tool.slug}`}
                              onClick={() => closeDrawer(true)}
                              className="flex min-h-[44px] items-center gap-3 rounded-xl px-2.5 py-2 text-sm font-semibold text-[#171717] hover:bg-white hover:text-[#E5322D]"
                            >
                              <ToolBadgeIcon tool={tool} size="sm" />
                              <span>{tool.name}</span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Platform Groups (Products / Solutions / Workflows — strictly real existing routes) */}
            <div className="mt-5 space-y-1 border-t border-[#EAEAEA] pt-4">
              {[
                {
                  key: 'workflows',
                  label: 'WORKFLOWS & PRODUCTS',
                  links: [
                    { href: '/tools', text: `All ${TOOL_CATALOGUE.length} PDF Tools Directory` },
                    { href: '/tools/merge-pdf', text: 'Merge & Combine Documents' },
                    { href: '/tools/compress-pdf', text: 'Compress PDF (100KB / 200KB Presets)' },
                    { href: '/tools/ocr-pdf', text: 'Searchable OCR PDF' },
                  ],
                },
                {
                  key: 'solutions',
                  label: 'SOLUTIONS & GUIDES',
                  links: [
                    { href: '/how-it-works', text: 'How KING PDF Works' },
                    { href: '/blog', text: 'PDF Tutorials & Technical Guides' },
                    ...BLOG_POSTS.slice(0, 2).map((b) => ({ href: `/blog/${b.slug}`, text: b.title })),
                  ],
                },
                {
                  key: 'trust',
                  label: 'PRIVACY & APPLICATIONS',
                  links: [
                    { href: '/privacy', text: 'Privacy Policy' },
                    { href: '/terms', text: 'Terms & Conditions' },
                    { href: '/contact', text: 'Contact & Security Support' },
                    { href: '/admin', text: 'Admin & System Telemetry' },
                  ],
                },
              ].map((grp) => {
                const isOpen = Boolean(expandedInfoGroups[grp.key]);
                return (
                  <div key={grp.key}>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleInfoGroup(grp.key);
                      }}
                      className="flex min-h-[44px] w-full items-center justify-between px-2 py-2 text-left text-xs font-bold uppercase tracking-wider text-[#171717] hover:text-[#E5322D]"
                    >
                      <span>{grp.label}</span>
                      <ChevronDown
                        className={`h-4 w-4 text-[#666666] transition-transform ${isOpen ? 'rotate-180 text-[#E5322D]' : ''}`}
                        aria-hidden="true"
                      />
                    </button>
                    {isOpen && (
                      <ul className="mb-2 space-y-1 rounded-xl bg-[#F7F7F7] p-2">
                        {grp.links.map((item) => (
                          <li key={item.href}>
                            <Link
                              href={item.href}
                              onClick={() => closeDrawer(true)}
                              className="flex min-h-[40px] items-center rounded-lg px-3 py-1.5 text-sm font-medium text-[#171717] hover:bg-white hover:text-[#E5322D]"
                            >
                              {item.text}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Direct Navigation Rows */}
            <div className="mt-4 space-y-1 border-t border-[#EAEAEA] pt-3">
              <Link
                href="/security"
                onClick={() => closeDrawer(true)}
                className="flex min-h-[44px] items-center gap-3 rounded-xl px-2 text-sm font-semibold text-[#171717] hover:bg-[#F7F7F7] hover:text-[#E5322D]"
              >
                <ShieldCheck className="h-4 w-4 text-[#666666]" aria-hidden="true" />
                <span>Security</span>
              </Link>
              <Link
                href="/features"
                onClick={() => closeDrawer(true)}
                className="flex min-h-[44px] items-center gap-3 rounded-xl px-2 text-sm font-semibold text-[#171717] hover:bg-[#F7F7F7] hover:text-[#E5322D]"
              >
                <Sparkles className="h-4 w-4 text-[#666666]" aria-hidden="true" />
                <span>Features</span>
              </Link>
              <Link
                href="/blog"
                onClick={() => closeDrawer(true)}
                className="flex min-h-[44px] items-center gap-3 rounded-xl px-2 text-sm font-semibold text-[#171717] hover:bg-[#F7F7F7] hover:text-[#E5322D]"
              >
                <BookOpen className="h-4 w-4 text-[#666666]" aria-hidden="true" />
                <span>Guides</span>
              </Link>
              <Link
                href="/about"
                onClick={() => closeDrawer(true)}
                className="flex min-h-[44px] items-center gap-3 rounded-xl px-2 text-sm font-semibold text-[#171717] hover:bg-[#F7F7F7] hover:text-[#E5322D]"
              >
                <Info className="h-4 w-4 text-[#666666]" aria-hidden="true" />
                <span>About us</span>
              </Link>
            </div>
          </nav>

          {/* Sticky Drawer Footer Actions */}
          <div className="shrink-0 space-y-2.5 border-t border-[#EAEAEA] bg-white px-4 py-3.5">
            <div className="space-y-1 text-sm">
              <Link
                href="/faq"
                onClick={() => closeDrawer(true)}
                className="flex min-h-[40px] items-center justify-between rounded-lg px-1 font-medium text-[#171717] hover:text-[#E5322D]"
              >
                <span className="inline-flex items-center gap-2.5">
                  <HelpCircle className="h-4 w-4 text-[#666666]" aria-hidden="true" />
                  <span>Help &amp; FAQ</span>
                </span>
                <ChevronRight className="h-4 w-4 text-[#666666]" aria-hidden="true" />
              </Link>
              <div className="flex min-h-[36px] items-center justify-between px-1 text-xs text-[#666666]">
                <span className="inline-flex items-center gap-2.5">
                  <Globe className="h-4 w-4" aria-hidden="true" />
                  <span>Language</span>
                </span>
                <span className="font-semibold text-[#171717]">English</span>
              </div>
            </div>

            {currentUserEmail ? (
              <Link
                href="/account"
                onClick={() => closeDrawer(true)}
                className="flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#E5322D] text-sm font-bold text-white hover:bg-[#C92520]"
              >
                My Account
              </Link>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Link
                  href="/login"
                  onClick={() => closeDrawer(true)}
                  className="flex min-h-[44px] items-center justify-center rounded-xl border-2 border-[#E5322D] bg-white text-sm font-bold text-[#E5322D] hover:bg-red-50"
                >
                  Login
                </Link>
                <Link
                  href="/register"
                  onClick={() => closeDrawer(true)}
                  className="flex min-h-[44px] items-center justify-center rounded-xl bg-[#E5322D] text-sm font-bold text-white hover:bg-[#C92520]"
                >
                  Sign up
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
