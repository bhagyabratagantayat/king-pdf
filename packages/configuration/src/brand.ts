export interface BrandConfig {
  appName: string;
  shortCode: string;
  tagline: string;
  siteUrl: string;
  legalEntityName: string;
  supportEmail: string;
  theme: {
    primaryHex: string;
    primaryHoverHex: string;
    accentSkyHex: string;
    successHex: string;
    warningHex: string;
    dangerHex: string;
  };
}

export function getBrandConfig(): BrandConfig {
  return {
    appName: process.env.NEXT_PUBLIC_APP_NAME || 'PDF_PLATFORM',
    shortCode: 'PP',
    tagline: process.env.NEXT_PUBLIC_APP_TAGLINE || 'Fast, private online PDF workspace',
    siteUrl: (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/+$/, ''),
    legalEntityName: process.env.BRAND_COMPANY_LEGAL_NAME || 'PDF_PLATFORM Software (Draft Entity)',
    supportEmail: process.env.BRAND_SUPPORT_EMAIL || 'security@pdf-platform.example.invalid',
    theme: {
      primaryHex: '#1D4ED8',
      primaryHoverHex: '#1E40AF',
      accentSkyHex: '#0EA5E9',
      successHex: '#059669',
      warningHex: '#D97706',
      dangerHex: '#DC2626',
    },
  };
}
