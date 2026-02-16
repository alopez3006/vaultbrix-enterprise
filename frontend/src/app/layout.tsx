import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Geist, Geist_Mono } from "next/font/google";
import { SessionProvider } from "@/lib/auth/session-provider";
import { ThemeProvider } from "@/components/theme-provider";
import { CookieConsent } from "@/components/CookieConsent";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.vaultbrix.com";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Vaultbrix - The Swiss Database Vault | AI-Native DBaaS",
    template: "%s | Vaultbrix",
  },
  description:
    "The first European AI-native database platform. Swiss-hosted PostgreSQL with pgvector, built-in Snipara Context Engine, GDPR & LPD compliant. Your AI understands your schema natively.",
  keywords: [
    "swiss database",
    "database as a service",
    "DBaaS",
    "PostgreSQL",
    "Swiss hosting",
    "GDPR compliant",
    "LPD compliant",
    "AI-native database",
    "pgvector",
    "Supabase alternative",
    "Neon alternative",
    "European database",
    "context engineering",
    "MCP database",
    "Swiss data sovereignty",
  ],
  authors: [{ name: "Vaultbrix", url: siteUrl }],
  creator: "Starbox Group GmbH",
  publisher: "Vaultbrix",
  formatDetection: {
    email: false,
    telephone: false,
    address: false,
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: siteUrl,
    siteName: "Vaultbrix",
    title: "Vaultbrix - The Swiss Database Vault",
    description:
      "Swiss-hosted AI-native database platform. Your AI natively understands your schema. GDPR & LPD compliant. Migrate from Supabase, Neon, PlanetScale in minutes.",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "Vaultbrix - The Swiss Database Vault",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Vaultbrix - The Swiss Database Vault",
    description:
      "Swiss-hosted PostgreSQL with AI context engineering. Your AI understands your schema natively.",
    images: ["/og-image.png"],
    creator: "@vaultbrix",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
  },
  manifest: "/site.webmanifest",
  alternates: {
    canonical: siteUrl,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0f172a" },
  ],
};

const organizationSchema = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "Vaultbrix",
  url: siteUrl,
  logo: `${siteUrl}/logo.png`,
  description: "The first European AI-native database platform with Swiss data sovereignty.",
  address: {
    "@type": "PostalAddress",
    addressCountry: "CH",
    addressLocality: "Geneva",
  },
  sameAs: [
    "https://github.com/alopez3006/vaultbrix",
  ],
};

const softwareSchema = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Vaultbrix",
  applicationCategory: "DeveloperApplication",
  operatingSystem: "Web",
  offers: [
    {
      "@type": "Offer",
      name: "Free",
      price: "0",
      priceCurrency: "EUR",
      description: "1 database, 500 MB storage, 100 AI context requests/mo",
    },
    {
      "@type": "Offer",
      name: "Pro",
      price: "25",
      priceCurrency: "EUR",
      description: "3 databases, 8 GB storage, 10,000 AI context requests/mo",
    },
    {
      "@type": "Offer",
      name: "Enterprise",
      price: "99",
      priceCurrency: "EUR",
      description: "10 databases, 100 GB storage, Unlimited AI context",
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(organizationSchema),
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(softwareSchema),
          }}
        />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem
          disableTransitionOnChange
        >
          <SessionProvider>
            {children}
            <CookieConsent />
          </SessionProvider>
        </ThemeProvider>
        {/* Umami Analytics - Privacy-focused, GDPR compliant */}
        <Script
          src="https://cloud.umami.is/script.js"
          data-website-id="456d9060-8e39-4bd2-9223-edf920d73f08"
          strategy="afterInteractive"
        />
      </body>
    </html>
  );
}
