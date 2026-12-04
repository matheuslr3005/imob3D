import type { NextConfig } from "next";
import { tenantList } from "./lib/tenants";

const nextConfig: NextConfig = {
  /* config options here */
  // só em desenvolvimento: deixa abrir o site de cada cliente pelo domínio dele (ex.: via hosts/túnel)
  allowedDevOrigins: tenantList.flatMap((t) => t.domains ?? []),
  cacheComponents: true,
  partialPrefetching: true,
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
