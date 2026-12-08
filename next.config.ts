import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // The assistant's tools read the crash files from disk at request time.
  outputFileTracingIncludes: { "/api/chat": ["./public/data/**/*"] },
};

export default nextConfig;
