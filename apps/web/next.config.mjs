/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ["@finapp/shared"],
  experimental: {
    typedRoutes: true,
  },
};

export default nextConfig;
