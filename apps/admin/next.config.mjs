import path from 'path';
import { fileURLToPath } from 'url';
import { PrismaPlugin } from '@prisma/nextjs-monorepo-workaround-plugin';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@repo/ui', '@repo/core'],
  experimental: {
    outputFileTracingRoot: path.join(__dirname, '../../'),
    serverComponentsExternalPackages: ['@react-pdf/renderer'],
    // Read from disk by app/lib/documents/fonts.ts. The key is a glob, so [id] can't be used.
    outputFileTracingIncludes: {
      '/api/**/pdf': [
        './public/voucher-image/plus-jakarta-sans-*.woff',
        './app/lib/documents/fonts/*.woff',
        // PDFKit's built-in fonts, such as Helvetica. It loads them in a way the build can't see.
        '../../node_modules/.pnpm/pdfkit@*/node_modules/pdfkit/js/standard-fonts/**/*.cjs'
      ]
    }
  },
  // Keep the whole admin app, including redirects and API responses, out of search results.
  headers: async () => [
    { source: '/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] }
  ],
  webpack: (config, { isServer }) => {
    if (isServer) {
      config.plugins = [...config.plugins, new PrismaPlugin()];
    }
    return config;
  },
  images: {
    loader: 'custom',
    loaderFile: './app/lib/cloudinary-loader.ts'
  }
};

export default nextConfig;
