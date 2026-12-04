import type { Metadata, Viewport } from 'next';
import { getBrandConfig } from '@pdf-platform/configuration';
import { SiteFooter, SiteHeader, SwRegister } from '@pdf-platform/ui';
import './globals.css';

const brand = getBrandConfig();

export const metadata: Metadata = {
  metadataBase: new URL(brand.siteUrl),
  title: {
    default: `${brand.appName} — ${brand.tagline}`,
    template: `%s | ${brand.appName}`,
  },
  description:
    'Complete privacy-first online PDF platform: merge, split, compress, repair, OCR with English & Indian scripts, convert Office/HTML/images, edit, digitally sign, redact permanently, and summarize PDFs.',
  manifest: '/manifest.webmanifest',
  icons: { icon: '/icon.svg', apple: '/icon.svg' },
  openGraph: {
    type: 'website',
    siteName: brand.appName,
    title: `${brand.appName} — Complete Online PDF Workspace`,
    description: '32 specialized PDF tools built with isolated server workers and configurable automatic file deletion.',
  },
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
        <SwRegister />
        <SiteHeader />
        <main className="flex-1">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
