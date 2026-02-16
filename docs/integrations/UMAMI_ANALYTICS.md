# Umami Analytics Integration

## Overview

Vaultbrix uses **Umami Cloud** for website analytics, a privacy-focused alternative to Google Analytics that is fully GDPR compliant without requiring cookie consent.

## Configuration

| Setting | Value |
|---------|-------|
| Provider | Umami Cloud |
| Website ID | `456d9060-8e39-4bd2-9223-edf920d73f08` |
| Script URL | `https://cloud.umami.is/script.js` |
| Dashboard | https://cloud.umami.is |

## Implementation

### Frontend Integration

Location: `frontend/src/app/layout.tsx`

```tsx
import Script from "next/script";

// In the body, after ThemeProvider
<Script
  src="https://cloud.umami.is/script.js"
  data-website-id="456d9060-8e39-4bd2-9223-edf920d73f08"
  strategy="afterInteractive"
/>
```

### CSP Configuration

Location: `frontend/next.config.ts`

```typescript
// Added to Content-Security-Policy
"script-src 'self' 'unsafe-inline' https://cloud.umami.is",
"connect-src 'self' ... https://cloud.umami.is wss:",
```

## Privacy & GDPR Compliance

### Why Umami is GDPR Compliant

| Feature | Description |
|---------|-------------|
| **No Cookies** | Does not use cookies - no cookie consent banner required |
| **No Personal Data** | Does not collect IP addresses, fingerprints, or PII |
| **No Cross-Site Tracking** | Data is isolated per website |
| **Anonymous by Design** | All data is aggregated and anonymized |
| **EU Hosting** | Umami Cloud data is processed in EU data centers |

### Data Collected

| Data Type | Description | Personal Data? |
|-----------|-------------|----------------|
| Page Views | Which pages are visited | ❌ No |
| Referrers | Where traffic comes from | ❌ No |
| Browser | Browser type/version | ❌ No |
| Device | Desktop/Mobile/Tablet | ❌ No |
| Country | Country-level geolocation | ❌ No |
| Screen Size | Viewport dimensions | ❌ No |

### Data NOT Collected

- ❌ IP addresses
- ❌ Cookies
- ❌ User identifiers
- ❌ Cross-site tracking
- ❌ Fingerprinting
- ❌ Personal information
- ❌ Session recordings
- ❌ Heatmaps

## SOC 2 Compliance

### Relevant Controls

| Control | Description | Status |
|---------|-------------|--------|
| CC6.1 | Logical access controls | ✅ Umami dashboard access controlled |
| CC6.6 | External threats | ✅ No PII collected = minimal risk |
| CC7.2 | System monitoring | ✅ Analytics provide availability insights |
| P3.1 | Privacy notice | ✅ Documented in Privacy Policy |
| P6.1 | Third-party processing | ✅ Listed in Sub-processors |

### Audit Evidence

1. **Privacy Policy** - Updated to include Umami analytics
   - Section 3.3: Analytics (Cookie-Free)
   - Section 6.1: Sub-processors list

2. **Sub-processors Page** - Umami listed publicly
   - Location: `/security/subprocessors`
   - Data processed: "Anonymous page views, referrers, browser info"

3. **CSP Headers** - Minimal permissions granted
   - Only `script-src` and `connect-src` for cloud.umami.is

4. **No Cookie Banner Required** - Reduces friction while maintaining compliance

## Comparison: Umami vs Google Analytics

| Feature | Umami | Google Analytics |
|---------|-------|------------------|
| Cookie Consent Required | ❌ No | ✅ Yes (GDPR) |
| Personal Data Collected | ❌ No | ✅ Yes |
| Cross-Site Tracking | ❌ No | ✅ Yes |
| EU Data Residency | ✅ Yes | ⚠️ Questionable |
| Open Source | ✅ Yes | ❌ No |
| GDPR Compliant | ✅ Native | ⚠️ Requires configuration |
| Swiss LPD Compliant | ✅ Yes | ⚠️ Requires DPA |

## Dashboard Access

- **URL**: https://cloud.umami.is
- **Access**: Founder account (secure credentials in password manager)
- **Metrics Available**:
  - Real-time visitors
  - Page views & unique visitors
  - Traffic sources & referrers
  - Top pages
  - Geographic distribution
  - Device & browser breakdown
  - Event tracking (if configured)

## Maintenance

### Quarterly Review

- [ ] Verify analytics are tracking correctly
- [ ] Review data retention settings
- [ ] Update sub-processor documentation if Umami changes terms
- [ ] Check for Umami security advisories

### Annual Compliance Check

- [ ] Verify Umami's GDPR compliance status
- [ ] Review and update Privacy Policy if needed
- [ ] Confirm no new personal data collection features enabled

## Document History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-02-15 | Claude | Initial integration documentation |

---

**Contact**: privacy@starbox-group.com for analytics-related privacy questions.
