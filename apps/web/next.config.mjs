/** @type {import('next').NextConfig} */
const nextConfig = {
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
    ];
  },
};

export default nextConfig;
