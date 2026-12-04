export interface BrandConfig {
  appName: string;
  shortCode: string;
  tagline: string;
  siteUrl: string;
  legalEntityName: string;
  supportEmail: string;
  gscVerificationToken: string;
  gaMeasurementId: string;
  clarityProjectId: string;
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
    appName: process.env.NEXT_PUBLIC_APP_NAME || 'KING PDF',
    shortCode: 'KP',
    tagline: process.env.NEXT_PUBLIC_APP_TAGLINE || 'Free Online PDF Tools, Converter and Editor',
    siteUrl: (process.env.NEXT_PUBLIC_SITE_URL || 'https://kingpdf.web.app').replace(/\/+$/, ''),
    legalEntityName: process.env.BRAND_COMPANY_LEGAL_NAME || 'KING PDF',
    supportEmail: process.env.BRAND_SUPPORT_EMAIL || 'support@kingpdf.web.app',
    gscVerificationToken: process.env.NEXT_PUBLIC_GSC_VERIFICATION || '',
    gaMeasurementId: process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || '',
    clarityProjectId: process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID || 'znwza9zcym',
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
