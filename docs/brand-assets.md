# VaultBrix Brand Assets

## Overview

The VaultBrix brand identity consists of a shield icon representing Swiss security (keyhole + Swiss cross) with "VaultBrix" text and "Swiss Data Sovereignty" tagline.

## Brand Colors

| Color | Hex | Usage |
|-------|-----|-------|
| Swiss Red | `#dc2626` | Logo accent, "Brix" text, CTAs, Swiss flag icon |
| Emerald | `#10b981` | Primary CTA buttons, success states |
| White | `#ffffff` | Logo text "Vault", keyhole, cross |
| Dark Background | `#1a1a1e` | Logo backgrounds, icon fills |
| Slate 950 | `#020617` | Page backgrounds |
| Gray | `#9ca3af` | Tagline text, secondary text |

## Icon System

### Lucide React Icons

The landing page uses [lucide-react](https://lucide.dev/) for consistent iconography:

```tsx
import {
  Menu,        // Mobile menu hamburger
  Flag,        // Swiss hosted badge (text-red-400)
  Landmark,    // LPD Compliant badge
  Brain,       // AI-Native badge (text-blue-400)
  Zap,         // Migration badge, Edge Functions
  Lock,        // GDPR & security
  GitBranch,   // Database branching feature
  Clock,       // Point-in-Time Recovery
  ShieldCheck, // Swiss backups
  Globe,       // Custom domains
  Bot,         // MCP Management Server
  Shield,      // SOC 2 compliance
  ClipboardList, // GDPR compliance
  Building2,   // Geneva Data Center
} from "lucide-react";
```

### Icon Color Mapping

| Icon | Color Class | Usage |
|------|-------------|-------|
| Flag | `text-red-400` | Swiss/Switzerland references |
| Brain | `text-blue-400` | AI/Snipara features |
| Zap | `text-yellow-400` | Speed/performance features |
| Lock | `text-emerald-400` | Security features |
| Bot | `text-emerald-400` | MCP/AI agent features |
| GitBranch | `text-violet-400` | Database branching |
| Clock | `text-cyan-400` | Time-based features |
| ShieldCheck | `text-green-400` | Backup/protection |
| Globe | `text-orange-400` | Domain/network features |

### Icon Sizes

| Context | Size Classes |
|---------|--------------|
| Badges | `w-3 h-3` |
| Security ribbon | `w-4 h-4` |
| Trust badges | `w-7 h-7 sm:w-8 sm:h-8` |
| Feature cards | `w-5 h-5 sm:w-6 sm:h-6` |
| Mobile menu | `h-6 w-6` |

## Logo Assets

### Asset Locations

All brand assets are stored in `frontend/public/brand/`:

```
frontend/public/brand/
├── favicon/
│   ├── favicon.ico         # Multi-size (16, 32, 48px)
│   ├── favicon-16x16.png
│   ├── favicon-32x32.png
│   └── favicon-48x48.png
├── icons/
│   ├── icon-master.png     # Source icon (shield only)
│   ├── vaultbrix-icon.svg  # SVG icon
│   ├── apple-touch-icon.png # 180x180
│   ├── apple-touch-icon-*.png # 57-180px (9 sizes)
│   ├── android-chrome-*.png # 36-512px (7 sizes)
│   ├── mstile-*.png        # 70, 150, 310px
│   └── maskable-icon-512x512.png # PWA safe zone
├── logo/
│   ├── vaultbrix-logo-full.png    # Cropped full logo
│   ├── vaultbrix-logo-padded.png  # With padding
│   ├── vaultbrix-logo.svg         # SVG (dark backgrounds)
│   ├── vaultbrix-logo-dark.svg    # SVG (light backgrounds)
│   └── og-image.png               # Social sharing (1200x630)
├── site.webmanifest        # PWA manifest
└── browserconfig.xml       # MS tile config
```

### Root Public Copies

For standard paths, copies exist at `frontend/public/`:
- `favicon.ico`
- `icon.svg`
- `apple-touch-icon.png`
- `logo.png`
- `og-image.png`
- `site.webmanifest`

## Usage in Code

### Next.js Layout (app/layout.tsx)

Metadata configuration:
```tsx
export const metadata: Metadata = {
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
  },
  manifest: "/site.webmanifest",
};
```

Session provider wrapping:
```tsx
import { SessionProvider } from "@/lib/auth/session-provider";

// In RootLayout body:
<SessionProvider>{children}</SessionProvider>
```

### Logo Component Usage

```tsx
import Image from "next/image";

// Icon only - Navigation (32x32)
<Image
  src="/brand/icons/icon-master.png"
  alt="Vaultbrix"
  width={32}
  height={32}
  className="rounded"
/>

// Icon only - Footer (24x24)
<Image
  src="/brand/icons/icon-master.png"
  alt="Vaultbrix"
  width={24}
  height={24}
  className="rounded"
/>

// Full logo
<Image
  src="/brand/logo/vaultbrix-logo-full.png"
  alt="Vaultbrix"
  width={200}
  height={46}
/>
```

### Landing Page Pattern

Navigation with logo + text:
```tsx
<div className="flex items-center gap-2">
  <Image
    src="/brand/icons/icon-master.png"
    alt="Vaultbrix"
    width={32}
    height={32}
    className="rounded"
  />
  <span className="text-white font-semibold text-xl">Vaultbrix</span>
</div>
```

Feature badge with icon:
```tsx
<Badge variant="outline" className="border-red-500/50 text-red-400 bg-red-500/10">
  <Flag className="w-3 h-3 mr-1" /> Swiss Hosted
</Badge>
```

## Processing Scripts

Located in `scripts/`:

- `process-logo.mjs` - Main processing pipeline (crop, extract, resize)
- `generate-ico-svg.mjs` - ICO and SVG generation

To regenerate assets from a new logo:
```bash
cd scripts
npm install  # if not done
node process-logo.mjs
node generate-ico-svg.mjs
```

## Files Using Brand Assets

| File | Usage |
|------|-------|
| `frontend/src/app/page.tsx` | Landing nav, footer, lucide icons throughout |
| `frontend/src/app/dashboard/layout.tsx` | Dashboard nav (mobile + desktop) |
| `frontend/src/app/layout.tsx` | Metadata icons/manifest, SessionProvider |

## Commits

| Hash | Description |
|------|-------------|
| `66890be` | feat(brand): Add VaultBrix logo and complete brand assets |
| `361431a` | refactor(frontend): Add lucide icons and SessionProvider |
| `13439ca` | docs: Add brand assets documentation |
