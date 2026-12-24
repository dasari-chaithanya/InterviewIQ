import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ['localhost', '127.0.0.1', '192.168.56.1'],
  experimental: {
    // The default of 30 seconds cuts off voice turns, which run three models in a row.
    proxyTimeout: 300_000,
  },
  async rewrites() {
    return [
      {
        source: '/api/v1/:path*',
        destination: 'http://localhost:8000/api/v1/:path*', // Proxy to Backend
      },
    ];
  },
};

export default nextConfig;
