import type { NextConfig } from "next";

const apiOrigin = (process.env.API_URL ?? "http://127.0.0.1:8000").replace(/\/$/, "");
const desktopExport = process.env.DESKTOP_EXPORT === "1";
const desktopApp = desktopExport || process.env.NEXT_PUBLIC_DESKTOP === "1";

const apiRewrites = {
  fallback: [
    {
      source: "/api/:path*",
      destination: `${apiOrigin}/api/:path*`,
    },
  ],
};

const nextConfig: NextConfig = desktopExport
  ? {
      output: "export",
      images: {
        unoptimized: true,
      },
      turbopack: {
        rules: {
          "*.css": {
            loaders: ["@tailwindcss/turbopack"],
            as: "*.css",
          },
        },
      },
    }
  : desktopApp
    ? {
        images: {
          unoptimized: true,
        },
        async rewrites() {
          return apiRewrites;
        },
        turbopack: {
          rules: {
            "*.css": {
              loaders: ["@tailwindcss/turbopack"],
              as: "*.css",
            },
          },
        },
      }
    : {
        output: "standalone",
        cacheComponents: true,
        partialPrefetching: true,
        async redirects() {
          return [
            { source: "/days/anniversary", destination: "/days", permanent: false },
            { source: "/days/countdown", destination: "/days?section=countdown", permanent: false },
            { source: "/days/span", destination: "/days?section=span", permanent: false },
            { source: "/anniversary", destination: "/days", permanent: false },
            { source: "/countdown", destination: "/days?section=countdown", permanent: false },
            { source: "/span", destination: "/days?section=span", permanent: false },
            { source: "/mood", destination: "/diary", permanent: false },
            { source: "/calendar", destination: "/?view=calendar", permanent: false },
            { source: "/timer", destination: "/?view=timer", permanent: false },
            { source: "/guides", destination: "/memo?section=guide", permanent: false },
          ];
        },
        async rewrites() {
          return apiRewrites;
        },
        turbopack: {
          rules: {
            "*.css": {
              loaders: ["@tailwindcss/turbopack"],
              as: "*.css",
            },
          },
        },
      };

export default nextConfig;
