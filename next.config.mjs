/** @type {import('next').NextConfig} */
const nextConfig = {
  // Maia doesn't use next/image, so turn off the Image Optimization API
  // (the source of several critical RCE advisories, e.g. CVE-2026-96889).
  images: { unoptimized: true },
};

export default nextConfig;
