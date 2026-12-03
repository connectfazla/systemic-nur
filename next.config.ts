import type { NextConfig } from "next";

const root = __dirname;
const config: NextConfig = {
  turbopack: { root },
  outputFileTracingRoot: root,
  async redirects() {
    return ["", "/en"].map((prefix) => ({
      source: prefix + "/members/preview",
      has: [{ type: "query" as const, key: "view", value: "admin" }],
      destination: prefix + "/members/admin/preview",
      permanent: false,
    }));
  },
};
export default config;
