import type { NextConfig } from "next";

const root = __dirname;
const config: NextConfig = { turbopack: { root }, outputFileTracingRoot: root };
export default config;
