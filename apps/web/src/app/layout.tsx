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
    default: `${brand.appName} – Free Online PDF Tools, Converter and Editor`,
    template: `%s | ${brand.appName}`,
  },
  description:
    'Merge, split, compress, convert, edit and protect your PDF files with KING PDF. Simple, fast and accessible from any device across 33 specialized tools.',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
      { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
    shortcut: ['/favicon.ico'],
  },
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: brand.siteUrl,
    siteName: brand.appName,
    title: `${brand.appName} – Every PDF Tool You Need. All in One Place.`,
    description:
      '33 specialized PDF utilities built for fast mobile & desktop workflows: merge, split, compress to 100KB/200KB, convert JPG/Word/Excel/PPT, OCR, sign & redact.',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'King PDF - Online PDF Tools Platform',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: `${brand.appName} – Free Online PDF Tools, Converter and Editor`,
    description: 'Merge, split, compress, convert, edit, OCR, digitally sign & permanently redact PDFs cleanly on any device.',
    images: ['/og-image.png'],
  },
  verification: brand.gscVerificationToken ? { google: brand.gscVerificationToken } : undefined,
};

export const viewport: Viewport = {
  themeColor: '#E5322D',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col bg-white text-[#171717]">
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
        <main className="flex-1 bg-white">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
