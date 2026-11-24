import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // /shared (ABIs + addresses) lives one level above this app.
  turbopack: { root: path.join(__dirname, "..") },
  outputFileTracingRoot: path.join(__dirname, ".."),
};

export default nextConfig;
