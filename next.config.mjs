/** @type {import('next').NextConfig} */
const nextConfig = {
    images: {
        // Only Google profile pictures are loaded through next/image. A "**" wildcard
        // would turn the deployment into an open image proxy.
        remotePatterns: [{ protocol: "https", hostname: "lh3.googleusercontent.com" }],
    },
    // pdf-parse (pdf.js) and its native canvas polyfill must run as regular Node modules, not be bundled.
    serverExternalPackages: ["pdf-parse", "pdfjs-dist", "@napi-rs/canvas"],
    poweredByHeader: false,
    async headers() {
        return [
            {
                source: "/(.*)",
                headers: [
                    { key: "X-Content-Type-Options", value: "nosniff" },
                    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
                    { key: "X-Frame-Options", value: "SAMEORIGIN" },
                    { key: "X-Robots-Tag", value: "noindex, nofollow" },
                ],
            },
        ];
    },
};

export default nextConfig;
