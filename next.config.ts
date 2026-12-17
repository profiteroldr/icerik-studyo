import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  serverExternalPackages: ["better-sqlite3", "sharp", "adm-zip"],
  poweredByHeader: false,
};

export default nextConfig;
