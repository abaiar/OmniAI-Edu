import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  output: process.env.VERCEL ? undefined : 'standalone',
  transpilePackages: ['mathml2omml', 'pptxgenjs'],
  async rewrites() {
    const api = process.env.API_MGMT_BASE_URL || 'http://127.0.0.1:5010';
    return [{ source: '/api/portal-theme', destination: `${api}/api/theme` }];
  },
  serverExternalPackages: [],
  experimental: {
    proxyClientMaxBodySize: '200mb',
  },
};

export default nextConfig;
