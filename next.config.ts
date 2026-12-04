import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  serverExternalPackages: ['pdfkit', 'sharp', 'dejavu-fonts-ttf'],
  // The production server is small (2 CPUs, 3.7 GB RAM, shared with Coolify
  // and MongoDB). By default the build starts one worker per CPU, each
  // loading the whole app, which ran the server out of memory. One worker
  // keeps the build's memory low; it is only slightly slower.
  experimental: {
    cpus: 1,
  },
  // The type check is the biggest memory spike of the build. On the server
  // it can be skipped by setting SKIP_BUILD_TYPECHECK=1 as a build variable
  // (run `npx tsc --noEmit` before pushing instead). Local builds still check.
  typescript: {
    ignoreBuildErrors: process.env.SKIP_BUILD_TYPECHECK === '1',
  },
  allowedDevOrigins: ['app.shahriarfardows.com'],
  images: {
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
    ],
  },
};

export default nextConfig;
