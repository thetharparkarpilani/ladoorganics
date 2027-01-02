import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  { key: "Cross-Origin-Resource-Policy", value: "same-site" },
  // HSTS is enabled for this host. Add includeSubDomains only after every subdomain is HTTPS.
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      "base-uri 'self'",
      "object-src 'none'",
      "frame-ancestors 'none'",
      "form-action 'self'",
      "worker-src 'self' blob:",
      "img-src 'self' data: blob: https://*.supabase.co https://www.google-analytics.com https://www.googletagmanager.com https://www.facebook.com https://apis.google.com https://www.gstatic.com https://lh3.googleusercontent.com https://checkout.razorpay.com https://i.ytimg.com https://cdn.simpleicons.org https://ladoorganics.in https://*.vercel.app",
      "frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com https://checkout.razorpay.com https://api.razorpay.com https://apis.google.com https://www.google.com",
      "font-src 'self' data: https://fonts.gstatic.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://cloud.umami.is https://www.googletagmanager.com https://connect.facebook.net https://va.vercel-scripts.com https://checkout.razorpay.com https://apis.google.com",
      "connect-src 'self' https://cloud.umami.is https://gateway.umami.is https://*.supabase.co wss://*.supabase.co https://www.google-analytics.com https://region1.google-analytics.com https://www.facebook.com https://vitals.vercel-insights.com https://va.vercel-scripts.com https://lumberjack.razorpay.com https://api.razorpay.com https://apis.google.com",
      ...(process.env.VERCEL_ENV === "production" ? ["upgrade-insecure-requests"] : []),
    ].join("; "),
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: {
    formats: ["image/avif", "image/webp"],
    qualities: [58, 75],
    remotePatterns: [
      { protocol: "https", hostname: "**.supabase.co" },
    ],
  },
  async headers() {
    const headers =
      process.env.VERCEL_ENV === "preview"
        ? [...securityHeaders, { key: "X-Robots-Tag", value: "noindex, nofollow" }]
        : securityHeaders;
    return [
      {
        source: "/:path*",
        headers,
      },
    ];
  },
};

export default nextConfig;
