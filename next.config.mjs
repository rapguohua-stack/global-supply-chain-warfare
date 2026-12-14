/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export',
  basePath: '/global-supply-chain-warfare',
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: false,
  },
};

export default nextConfig;
