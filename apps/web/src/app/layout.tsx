import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import { getBrandConfig } from '@pdf-platform/configuration';
import { SiteFooter, SiteHeader, SwRegister } from '@pdf-platform/ui';
import { MicrosoftClarity } from '../components/analytics/MicrosoftClarity';
import './globals.css';

const brand = getBrandConfig();
const validGaId = /^G-[A-Z0-9]{4,16}$/i.test(brand.gaMeasurementId) ? brand.gaMeasurementId : '';

export const metadata: Metadata = {
  metadataBase: new URL(brand.siteUrl),
  title: {
    default: `${brand.appName} – ${brand.tagline}`,
    template: `%s | ${brand.appName}`,
  },
  description:
    'Free online PDF tools by KING PDF: merge PDF, split pages, compress PDF to 100KB or 200KB, convert JPG/PNG/Word/Excel/PPT to PDF, OCR Indian scripts, digitally sign, redact, and summarize.',
  manifest: '/manifest.webmanifest',
  icons: { icon: '/icon.svg', apple: '/icon.svg' },
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: brand.siteUrl,
    siteName: brand.appName,
    title: `${brand.appName} – ${brand.tagline}`,
    description:
      '33 specialized PDF utilities built for fast browser workflows, clean mobile UX, and privacy-conscious document handling.',
  },
  twitter: {
    card: 'summary',
    title: `${brand.appName} – ${brand.tagline}`,
    description: 'Free online PDF merger, compressor, converter, editor, OCR, and redaction tools.',
  },
  verification: brand.gscVerificationToken ? { google: brand.gscVerificationToken } : undefined,
};

export const viewport: Viewport = {
  themeColor: '#1d4ed8',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
        {validGaId && (
          <>
            <Script src={`https://www.googletagmanager.com/gtag/js?id=${validGaId}`} strategy="afterInteractive" />
            <Script id="kingpdf-ga4" strategy="afterInteractive">
              {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${validGaId}');`}
            </Script>
          </>
        )}
        <MicrosoftClarity projectId={brand.clarityProjectId} />
        <SwRegister />
        <SiteHeader />
        <main className="flex-1">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
