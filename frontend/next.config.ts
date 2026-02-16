import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

const nextConfig: NextConfig = {
  output: "standalone",
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL || "http://localhost:4100",
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL || "https://vaultbrix.com",
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "vaultbrix.com",
      },
      {
        protocol: "https",
        hostname: "*.vaultbrix.com",
      },
    ],
    formats: ["image/avif", "image/webp"],
  },
  async headers() {
    // SOC 2 Compliant Security Headers
    // Reference: OWASP Security Headers, SOC 2 CC6.6/CC7.2
    const securityHeaders = [
      // HSTS - Force HTTPS for 1 year, include subdomains, preload ready
      {
        key: "Strict-Transport-Security",
        value: "max-age=31536000; includeSubDomains; preload",
      },
      // CSP - Restrict resource loading
      // Note: 'unsafe-inline' needed for Next.js styled-jsx and emotion
      // 'unsafe-eval' avoided - if needed, use nonces instead
      {
        key: "Content-Security-Policy",
        value: [
          "default-src 'self'",
          "script-src 'self' 'unsafe-inline' https://cloud.umami.is", // Next.js + Umami analytics
          "style-src 'self' 'unsafe-inline'", // Styled-jsx, Tailwind
          "img-src 'self' data: https: blob:", // Allow HTTPS images, data URIs, blobs
          "font-src 'self' data:", // Self-hosted fonts
          `connect-src 'self' https://api.vaultbrix.com https://api.snipara.com https://api.stripe.com https://cloud.umami.is https://api-gateway.umami.dev wss:${isDev ? " http://localhost:4100 http://localhost:8000 http://localhost:54321" : ""}`, // API + Umami analytics + local dev
          "frame-src 'self' https://js.stripe.com https://hooks.stripe.com", // Stripe checkout
          "frame-ancestors 'none'", // Prevent clickjacking
          "object-src 'none'", // Disable plugins
          "base-uri 'self'", // Restrict base tag
          "form-action 'self'", // Form submissions
          ...(isDev ? [] : ["upgrade-insecure-requests"]), // Upgrade HTTP to HTTPS (prod only)
        ].join("; "),
      },
      // Permissions Policy - Disable unnecessary browser features
      {
        key: "Permissions-Policy",
        value: "accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=(), interest-cohort=()",
      },
      // Prevent MIME type sniffing
      {
        key: "X-Content-Type-Options",
        value: "nosniff",
      },
      // Prevent clickjacking
      {
        key: "X-Frame-Options",
        value: "DENY",
      },
      // XSS Protection (legacy browsers)
      {
        key: "X-XSS-Protection",
        value: "1; mode=block",
      },
      // Control referrer information
      {
        key: "Referrer-Policy",
        value: "strict-origin-when-cross-origin",
      },
      // Cross-Origin policies
      {
        key: "Cross-Origin-Opener-Policy",
        value: "same-origin",
      },
      {
        key: "Cross-Origin-Resource-Policy",
        value: "same-origin",
      },
    ];

    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
