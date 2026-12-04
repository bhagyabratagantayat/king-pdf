'use client';

import React, { useEffect, useState } from 'react';
import Script from 'next/script';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { ShieldCheck, X } from 'lucide-react';

declare global {
  interface Window {
    clarity?: {
      (...args: unknown[]): void;
      q?: unknown[][];
    };
  }
  interface Navigator {
    globalPrivacyControl?: boolean;
  }
}

export const ANALYTICS_CONSENT_STORAGE_KEY = 'kingpdf_analytics_consent';
type ConsentState = 'granted' | 'denied';

const PRIVATE_ROUTE_PREFIXES = ['/admin', '/account', '/login', '/register'];

function pushClarity(args: unknown[]) {
  if (typeof window === 'undefined') return;
  if (typeof window.clarity !== 'function') {
    const queueFn = function (...innerArgs: unknown[]) {
      (queueFn.q = queueFn.q || []).push(innerArgs);
    } as NonNullable<Window['clarity']>;
    queueFn.q = [];
    window.clarity = queueFn;
  }
  window.clarity(...args);
}

function purgeFirstPartyClarityCookies() {
  if (typeof document === 'undefined') return;
  const cookieNames = ['_clck', '_clsk'];
  const host = window.location.hostname;
  const domains = ['', host, `.${host}`];
  for (const name of cookieNames) {
    for (const domain of domains) {
      const domainAttr = domain ? `; domain=${domain}` : '';
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domainAttr}; SameSite=Lax`;
    }
  }
}

function isGpcOrDntEnabled(): boolean {
  if (typeof navigator === 'undefined') return false;
  return navigator.globalPrivacyControl === true || navigator.doNotTrack === '1';
}

export function MicrosoftClarity({ projectId }: { projectId: string }) {
  const cleanProjectId = /^[a-z0-9]{6,20}$/i.test(projectId) ? projectId : '';
  const pathname = usePathname() || '/';
  const [consent, setConsent] = useState<ConsentState | 'unset' | 'loading'>('loading');
  const [bannerOpen, setBannerOpen] = useState(false);
  const [scriptMounted, setScriptMounted] = useState(false);

  const isPrivateRoute = PRIVATE_ROUTE_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));

  useEffect(() => {
    if (!cleanProjectId) return;

    let initial: ConsentState | 'unset' = 'unset';
    try {
      const stored = window.localStorage.getItem(ANALYTICS_CONSENT_STORAGE_KEY);
      if (stored === 'granted' || stored === 'denied') {
        initial = stored;
      } else if (isGpcOrDntEnabled()) {
        initial = 'denied';
      }
    } catch {
      initial = isGpcOrDntEnabled() ? 'denied' : 'unset';
    }

    setConsent(initial);
    if (initial === 'unset' && !isPrivateRoute) {
      setBannerOpen(true);
    }
    if (initial === 'granted' && !isPrivateRoute) {
      setScriptMounted(true);
      pushClarity(['consentv2', { ad_Storage: 'denied', analytics_Storage: 'granted' }]);
    } else if (typeof window.clarity === 'function') {
      pushClarity(['consentv2', { ad_Storage: 'denied', analytics_Storage: 'denied' }]);
      purgeFirstPartyClarityCookies();
    }
  }, [cleanProjectId, isPrivateRoute]);

  useEffect(() => {
    if (!cleanProjectId || !scriptMounted) return;
    // Track App Router soft navigations without injecting duplicate <script> nodes.
    // Never forward query parameters, filenames, or document identifiers.
    const safeRoute = isPrivateRoute ? '/restricted-account-view' : pathname;
    pushClarity(['set', 'page_path', safeRoute]);
    if (pathname.startsWith('/tools/') && pathname !== '/tools/') {
      const toolSlug = pathname.slice('/tools/'.length).split('/')[0];
      if (toolSlug) {
        pushClarity(['set', 'tool_slug', toolSlug]);
      }
    }
  }, [cleanProjectId, pathname, isPrivateRoute, scriptMounted]);

  useEffect(() => {
    const onOpenPrefs = () => setBannerOpen(true);
    window.addEventListener('kingpdf:open-consent', onOpenPrefs);
    return () => window.removeEventListener('kingpdf:open-consent', onOpenPrefs);
  }, []);

  const applyConsentChoice = (choice: ConsentState) => {
    try {
      window.localStorage.setItem(ANALYTICS_CONSENT_STORAGE_KEY, choice);
    } catch {
      // Ignore storage restrictions cleanly
    }
    setConsent(choice);
    setBannerOpen(false);

    if (choice === 'granted') {
      setScriptMounted(true);
      pushClarity([
        'consentv2',
        {
          ad_Storage: 'denied',
          analytics_Storage: isPrivateRoute ? 'denied' : 'granted',
        },
      ]);
    } else {
      if (typeof window.clarity === 'function') {
        pushClarity(['consentv2', { ad_Storage: 'denied', analytics_Storage: 'denied' }]);
      }
      purgeFirstPartyClarityCookies();
    }
  };

  if (!cleanProjectId) return null;

  return (
    <>
      {scriptMounted && (
        <Script
          id="microsoft-clarity"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `
              (function(c,l,a,r,i,t,y){
                  c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
                  t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
                  y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
              })(window, document, "clarity", "script", "${cleanProjectId}");
            `,
          }}
        />
      )}

      {bannerOpen && consent !== 'loading' && (
        <aside
          aria-label="Analytics consent preference"
          data-testid="analytics-consent-banner"
          className="fixed bottom-3 right-3 z-40 w-[calc(100vw-1.5rem)] max-w-sm rounded-2xl border border-slate-200 bg-white/95 p-4 text-xs text-slate-700 shadow-lg backdrop-blur"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 font-bold text-[#171717]">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#E5322D]" aria-hidden="true" />
              <span>Analytics &amp; Document Privacy</span>
            </div>
            <button
              type="button"
              aria-label="Close and decline analytics cookies"
              onClick={() => applyConsentChoice(consent === 'granted' ? 'granted' : 'denied')}
              className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          <p className="mt-1.5 leading-relaxed text-slate-600">
            KING PDF only loads Microsoft Clarity UX analytics on public pages if you opt in. Zero ad cookies are used,
            and uploaded files, PDF previews, filenames, and passwords stay masked client-side.{' '}
            <Link href="/privacy" className="font-semibold text-[#E5322D] underline">
              Privacy Policy
            </Link>
            .
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="consent-accept-btn"
              onClick={() => applyConsentChoice('granted')}
              className="rounded-xl bg-[#E5322D] px-3.5 py-2 font-bold text-white hover:bg-[#C92520]"
            >
              Accept Analytics
            </button>
            <button
              type="button"
              data-testid="consent-decline-btn"
              onClick={() => applyConsentChoice('denied')}
              className="rounded-xl border border-[#EAEAEA] bg-white px-3.5 py-2 font-semibold text-[#171717] hover:bg-[#F7F7F7]"
            >
              Decline (No Cookies)
            </button>
          </div>
        </aside>
      )}
    </>
  );
}
