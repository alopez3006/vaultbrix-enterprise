# CDN Integration Plan

**Status:** Planned (not yet implemented)
**Priority:** Low (implement when scaling)
**Date:** 2026-02-12

## Overview

This document outlines the CDN integration strategy for Vaultbrix, prioritizing Swiss data sovereignty while improving global performance.

---

## Architecture

### Current (No CDN)

```
┌─────────────────────────────────────────────────────────────────┐
│                                                                 │
│  User (Zurich) ─────────► VPS (Geneva) ─── 20ms                │
│  User (Paris)  ─────────► VPS (Geneva) ─── 50ms                │
│  User (London) ─────────► VPS (Geneva) ─── 80ms                │
│  User (NYC)    ─────────► VPS (Geneva) ─── 150ms               │
│                                                                 │
│  All requests hit origin directly                              │
└─────────────────────────────────────────────────────────────────┘
```

### Target (With CDN)

```
┌─────────────────────────────────────────────────────────────────┐
│                                                                 │
│  STATIC ASSETS (cached at edge)                                │
│  ────────────────────────────────                              │
│  User ──► CDN Edge ──► (cache hit) ──► Response (~10-30ms)     │
│                   └──► (cache miss) ──► Origin ──► Response    │
│                                                                 │
│  Cached: JS, CSS, images, fonts, public assets                 │
│                                                                 │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  DYNAMIC/API (always origin)                                   │
│  ──────────────────────────                                    │
│  User ──► CDN Edge ──► Origin (Geneva) ──► Response            │
│                                                                 │
│  Passthrough: /api/*, authenticated requests, real-time        │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## CDN Selection

### Recommended: KeyCDN (Swiss)

| Criteria | KeyCDN | Bunny CDN | Cloudflare |
|----------|--------|-----------|------------|
| **Headquarters** | Switzerland 🇨🇭 | Slovenia 🇸🇮 | USA 🇺🇸 |
| **GDPR** | ✅ Native | ✅ EU-based | ⚠️ US company |
| **Swiss POPs** | ✅ Zurich | ✅ Zurich | ✅ Zurich |
| **Pricing** | $0.04/GB | $0.01/GB | Free tier |
| **Brand alignment** | ✅ Perfect | ✅ Good | ⚠️ Neutral |
| **DDoS protection** | ✅ Yes | ✅ Yes | ✅ Best |

**Decision:** KeyCDN for brand alignment (Swiss company for Swiss DBaaS)

**Alternative:** Bunny CDN if cost is priority

---

## Implementation Plan

### Phase 1: Static Asset CDN

**Scope:** Frontend static files only

```
app.vaultbrix.com (Next.js)
├── /_next/static/* → CDN cached (immutable)
├── /images/* → CDN cached (1 day)
├── /fonts/* → CDN cached (1 year)
├── /favicon.ico → CDN cached (1 week)
└── /* (HTML pages) → Origin (no cache or short cache)
```

**KeyCDN Configuration:**

```
Zone Name: vaultbrix-static
Origin URL: https://app.vaultbrix.com
Zone Type: Pull
SSL: Let's Encrypt (auto)

Cache Settings:
- Default TTL: 86400 (1 day)
- Ignore Query String: No
- Strip Cookies: Yes (for static)

Custom Rules:
- /_next/static/*: Cache 1 year (immutable hashes)
- /api/*: No cache, passthrough
- /*.html: No cache or 60s
```

**DNS Changes:**

```
# Before
app.vaultbrix.com → 84.234.19.42 (direct to VPS)

# After
app.vaultbrix.com → CNAME vaultbrix-static-xxxx.kxcdn.com
# KeyCDN fetches from origin: origin.vaultbrix.com → 84.234.19.42
```

### Phase 2: API Passthrough (Optional)

**Scope:** Route API through CDN for DDoS protection

```
api.vaultbrix.com
└── /* → CDN passthrough (no cache, DDoS shield)
```

**KeyCDN Configuration:**

```
Zone Name: vaultbrix-api
Origin URL: https://api.vaultbrix.com
Zone Type: Pull

Cache Settings:
- Default TTL: 0 (no caching)
- Forward Host Header: Yes
- Forward Cookies: Yes
- Forward Authorization: Yes
```

### Phase 3: Storage CDN (Future)

**Scope:** Vaultbrix Storage buckets via CDN

```
storage.vaultbrix.com
└── /tenant_*/public/* → CDN cached
```

---

## Configuration Files

### Next.js (frontend/next.config.js)

```javascript
/** @type {import('next').NextConfig} */
const nextConfig = {
  // Enable CDN asset prefix in production
  assetPrefix: process.env.CDN_URL || '',

  // Optimize images via CDN
  images: {
    loader: 'custom',
    loaderFile: './lib/cdn-image-loader.js',
    domains: ['vaultbrix-static-xxxx.kxcdn.com'],
  },

  // Cache headers for static assets
  async headers() {
    return [
      {
        source: '/_next/static/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        source: '/images/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=86400, stale-while-revalidate=604800',
          },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
```

### CDN Image Loader (frontend/lib/cdn-image-loader.js)

```javascript
export default function cdnImageLoader({ src, width, quality }) {
  const cdnUrl = process.env.NEXT_PUBLIC_CDN_URL;
  if (!cdnUrl) return src;

  // KeyCDN image processing
  return `${cdnUrl}${src}?width=${width}&quality=${quality || 75}`;
}
```

### Environment Variables

```bash
# frontend/.env.production
NEXT_PUBLIC_CDN_URL=https://vaultbrix-static-xxxx.kxcdn.com
CDN_URL=https://vaultbrix-static-xxxx.kxcdn.com
```

---

## Caddyfile Changes

### Before (Direct)

```caddyfile
app.vaultbrix.com {
    reverse_proxy frontend:3001
}
```

### After (CDN Origin)

```caddyfile
# CDN pulls from this origin
origin.vaultbrix.com {
    reverse_proxy frontend:3001

    # CORS for CDN
    header Access-Control-Allow-Origin "https://app.vaultbrix.com"

    # Cache headers (CDN respects these)
    @static path /_next/static/* /images/* /fonts/*
    header @static Cache-Control "public, max-age=31536000, immutable"
}

# Direct access (fallback)
app.vaultbrix.com {
    # Option 1: Redirect to CDN
    redir https://cdn.vaultbrix.com{uri} permanent

    # Option 2: Serve directly (if CDN fails)
    # reverse_proxy frontend:3001
}
```

---

## Cache Invalidation

### KeyCDN API

```bash
# Purge single URL
curl -X DELETE "https://api.keycdn.com/zones/purgeurl/ZONE_ID.json" \
  -u "API_KEY:" \
  -H "Content-Type: application/json" \
  -d '{"urls":["https://app.vaultbrix.com/path/to/file"]}'

# Purge entire zone (use sparingly)
curl -X GET "https://api.keycdn.com/zones/purge/ZONE_ID.json" \
  -u "API_KEY:"
```

### Deployment Script

```bash
#!/bin/bash
# scripts/deploy-with-cdn-purge.sh

# Deploy frontend
docker compose -f frontend/docker-compose.yml up -d --build

# Purge CDN cache
if [ -n "$KEYCDN_API_KEY" ] && [ -n "$KEYCDN_ZONE_ID" ]; then
  echo "Purging CDN cache..."
  curl -X GET "https://api.keycdn.com/zones/purge/$KEYCDN_ZONE_ID.json" \
    -u "$KEYCDN_API_KEY:"
  echo "CDN cache purged"
fi
```

---

## Monitoring

### KeyCDN Dashboard Metrics

- Bandwidth (origin vs edge)
- Cache hit ratio (target: >80%)
- Request latency by region
- Error rates (4xx, 5xx)

### Alerts

```yaml
# Alert if cache hit ratio drops
- alert: CDNCacheHitRatioLow
  condition: cache_hit_ratio < 0.7
  for: 15m
  action: Check origin headers, verify cache rules

# Alert if origin errors spike
- alert: CDNOriginErrors
  condition: origin_5xx_rate > 0.01
  for: 5m
  action: Check VPS health, investigate logs
```

---

## Cost Estimation

### KeyCDN Pricing

| Traffic/Month | Cost | Notes |
|---------------|------|-------|
| 100 GB | ~$4 | Early stage |
| 500 GB | ~$20 | Growing |
| 1 TB | ~$40 | Scale |
| 5 TB | ~$150 | High traffic |

**Minimum:** $4/month (100 GB included in base plan)

### ROI Calculation

| Benefit | Value |
|---------|-------|
| Reduced origin bandwidth | -30% VPS egress |
| Faster page loads | +10% conversion (estimated) |
| DDoS protection | Priceless for uptime |
| Global reach | New markets accessible |

---

## Rollback Plan

If CDN causes issues:

1. **DNS rollback** (immediate):
   ```bash
   # Point directly to origin
   app.vaultbrix.com → A 84.234.19.42
   ```

2. **Remove asset prefix** (deploy):
   ```bash
   # frontend/.env.production
   NEXT_PUBLIC_CDN_URL=
   CDN_URL=
   ```

3. **Redeploy frontend**:
   ```bash
   docker compose -f frontend/docker-compose.yml up -d --build
   ```

---

## Implementation Checklist

### Pre-Implementation

- [ ] Create KeyCDN account
- [ ] Generate API credentials
- [ ] Set up zone with origin
- [ ] Test with staging subdomain

### Implementation

- [ ] Update Next.js config with asset prefix
- [ ] Add CDN environment variables
- [ ] Update Caddyfile for origin
- [ ] Deploy frontend changes
- [ ] Update DNS (CNAME to CDN)
- [ ] Verify cache headers
- [ ] Test cache hit ratio

### Post-Implementation

- [ ] Monitor cache hit ratio (target >80%)
- [ ] Set up alerts
- [ ] Document purge procedure
- [ ] Update deployment scripts
- [ ] Train team on CDN management

---

## Timeline

| Phase | When | Trigger |
|-------|------|---------|
| Phase 1 (Static) | When needed | >1000 daily users OR latency complaints |
| Phase 2 (API) | When needed | DDoS attempt OR global expansion |
| Phase 3 (Storage) | When needed | Heavy file serving load |

**Current recommendation:** Defer until product-market fit achieved.
