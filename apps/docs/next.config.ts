import type { NextConfig } from "next";

const nextConfig: NextConfig = {
	transpilePackages: ["@hex-core/components", "@hex-core/registry", "@hex-core/tokens"],
	// The component index is /docs; people reach the parent path by trimming a component URL.
	redirects: async () => [{ source: "/docs/components", destination: "/docs", permanent: true }],
};

export default nextConfig;
