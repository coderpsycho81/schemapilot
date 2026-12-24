import path from "node:path";
import type { NextConfig } from "next";

/** The Content Security Policy is set in `src/proxy.ts`, because it changes with every request. */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

const workspaceRoot = path.join(import.meta.dirname, "../..");

const config: NextConfig = {
  // The container image needs a server without the workspace. `next start` needs the default output.
  ...(process.env.NEXT_OUTPUT === "standalone" && { output: "standalone" }),
  outputFileTracingRoot: workspaceRoot,
  poweredByHeader: false,
  turbopack: { root: workspaceRoot },
  headers: async () => [{ source: "/:path*", headers: securityHeaders }],
};

export default config;
