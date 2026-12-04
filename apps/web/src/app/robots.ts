import type { MetadataRoute } from 'next';
import { getBrandConfig } from '@pdf-platform/configuration';

export const dynamic = 'force-static';

export default function robots(): MetadataRoute.Robots {
  const base = getBrandConfig().siteUrl;
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/tools', '/tools/', '/features', '/how-it-works', '/faq', '/about', '/contact', '/blog', '/blog/', '/security', '/privacy', '/terms'],
        disallow: ['/api/', '/admin', '/account', '/login', '/register', '/download', '/jobs'],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
  };
}
