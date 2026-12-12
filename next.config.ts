/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    // Allow optimized images from S3-compatible storage in future
    remotePatterns: [],
    // Allow local character placeholder images
    unoptimized: false,
  },
  // Prepare for future API proxy to Python FastAPI backend
  async rewrites() {
    const aiBackendUrl = process.env.AI_BACKEND_URL;
    if (!aiBackendUrl) return [];
    return [
      {
        source: '/api/ai/:path*',
        destination: `${aiBackendUrl}/:path*`,
      },
    ];
  },
};

export default nextConfig;
