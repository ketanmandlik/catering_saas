/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@caterly/contracts', '@caterly/ui-tokens'],
};

module.exports = nextConfig;

