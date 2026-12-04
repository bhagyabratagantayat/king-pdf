/** @type {import('next').NextConfig} */
const isStaticExport = process.env.NEXT_OUTPUT_MODE === 'export';

const nextConfig = {
  distDir: isStaticExport ? '.next-export' : '.next',
  ...(isStaticExport ? { output: 'export' } : {}),
  trailingSlash: false,
  transpilePackages: [
    '@pdf-platform/shared',
    '@pdf-platform/configuration',
    '@pdf-platform/validation',
    '@pdf-platform/ui',
  ],
  compress: true,
  images: {
    unoptimized: true,
  },
  webpack: (config) => {
    config.resolve.alias.canvas = false;
    return config;
  },
  ...(isStaticExport
    ? {}
    : {
        async headers() {
          return [
            {
              source: '/admin/:path*',
              headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
            },
            {
              source: '/account/:path*',
              headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
            },
            {
              source: '/login/:path*',
              headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
            },
            {
              source: '/register/:path*',
              headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
            },
            {
              source: '/download/:path*',
              headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
            },
          ];
        },
        async redirects() {
          return [
            { source: '/merge-pdf', destination: '/tools/merge-pdf', permanent: true },
            { source: '/split-pdf', destination: '/tools/split-pdf', permanent: true },
            { source: '/compress-pdf', destination: '/tools/compress-pdf', permanent: true },
            { source: '/pdf-to-word', destination: '/tools/pdf-to-word', permanent: true },
            { source: '/tools/remove-pages', destination: '/tools/remove-pdf-pages', permanent: true },
            { source: '/tools/extract-pages', destination: '/tools/extract-pdf-pages', permanent: true },
            { source: '/tools/ai-summarizer', destination: '/tools/ai-pdf-summarizer', permanent: true },
          ];
        },
      }),
};

export default nextConfig;
