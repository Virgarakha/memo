import type { NextConfig } from "next";
import os from "node:os";

// Automatically allow all active local IPv4 LAN addresses (e.g. 192.168.20.135) in `next dev`
const lanHosts = Object.values(os.networkInterfaces())
  .flat()
  .filter((iface) => iface && iface.family === "IPv4" && !iface.internal)
  .map((iface) => iface!.address);

const nextConfig: NextConfig = {
  allowedDevOrigins: Array.from(
    new Set(["192.168.20.135", "*.local", ...lanHosts])
  ),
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
