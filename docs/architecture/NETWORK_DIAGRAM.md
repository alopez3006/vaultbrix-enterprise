# Vaultbrix Network Architecture

> **Document Purpose:** Technical network architecture documentation for SOC 2 audit evidence
>
> **Last Updated:** 2026-02-14
>
> **Classification:** Internal

---

## High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                              VAULTBRIX ARCHITECTURE                             │
│                                 Production Environment                          │
└─────────────────────────────────────────────────────────────────────────────────┘

                                    INTERNET
                                        │
                                        │ HTTPS (443)
                                        ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│                              CLOUDFLARE (Optional)                              │
│                         DDoS Protection, WAF, CDN                               │
└─────────────────────────────────────────────────────────────────────────────────┘
                                        │
            ┌───────────────────────────┼───────────────────────────┐
            │                           │                           │
            ▼                           ▼                           ▼
    ┌───────────────┐           ┌───────────────┐           ┌───────────────┐
    │    VERCEL     │           │  INFOMANIAK   │           │   UPSTASH     │
    │               │           │     VPS       │           │               │
    │ status.       │           │ 84.234.19.42  │           │   Redis       │
    │ vaultbrix.com │           │               │           │ (Frankfurt)   │
    │               │           │ Switzerland   │           │               │
    │ (Status Page) │           │ (Geneva)      │           │ Rate Limiting │
    └───────────────┘           └───────┬───────┘           └───────────────┘
                                        │
                                        │
                    ┌───────────────────┴───────────────────┐
                    │                                       │
                    ▼                                       ▼
            ┌───────────────┐                       ┌───────────────┐
            │    CADDY      │                       │   FRONTEND    │
            │               │                       │               │
            │ Reverse Proxy │                       │   Next.js     │
            │ TLS 1.3       │                       │   Port 3001   │
            │ Auto HTTPS    │                       │               │
            │ Port 80/443   │                       │ app.vaultbrix │
            └───────┬───────┘                       └───────────────┘
                    │
                    │ Internal Network (Docker)
                    │
    ┌───────────────┼───────────────────────────────────────┐
    │               │                                       │
    ▼               ▼                                       ▼
┌─────────┐   ┌─────────────┐                       ┌───────────────┐
│  KONG   │   │  CONTROL    │                       │   SUPABASE    │
│         │   │   PLANE     │                       │    STACK      │
│   API   │   │             │                       │               │
│ Gateway │   │  Hono/Bun   │                       │ ┌───────────┐ │
│         │   │  Port 4100  │                       │ │  GoTrue   │ │
│ Port    │   │             │                       │ │  (Auth)   │ │
│ 8000    │   │ api.        │                       │ │ Port 9999 │ │
│         │   │ vaultbrix   │                       │ └───────────┘ │
└────┬────┘   └──────┬──────┘                       │               │
     │               │                               │ ┌───────────┐ │
     │               │                               │ │ PostgREST │ │
     │               │                               │ │  (REST)   │ │
     │               │                               │ │ Port 3000 │ │
     │               │                               │ └───────────┘ │
     │               │                               │               │
     │               │                               │ ┌───────────┐ │
     │               │                               │ │  Storage  │ │
     │               │                               │ │  (S3)     │ │
     │               │                               │ │ Port 5000 │ │
     │               │                               │ └───────────┘ │
     │               │                               │               │
     │               │                               │ ┌───────────┐ │
     │               │                               │ │ Realtime  │ │
     │               │                               │ │ (WS)      │ │
     │               │                               │ │ Port 4000 │ │
     │               │                               │ └───────────┘ │
     │               │                               └───────┬───────┘
     │               │                                       │
     └───────────────┴───────────────────┬───────────────────┘
                                         │
                                         ▼
                               ┌─────────────────┐
                               │   POSTGRESQL    │
                               │                 │
                               │   Port 5432     │
                               │   (internal)    │
                               │                 │
                               │ + pgvector      │
                               │ + pgcrypto      │
                               │ + pg_cron       │
                               │                 │
                               │ Schemas:        │
                               │ - public        │
                               │ - _vaultbrix    │
                               │ - tenant_*      │
                               └─────────────────┘
```

---

## Network Zones

### Zone 1: Public Internet

| Component | Purpose | Security |
|-----------|---------|----------|
| Cloudflare (optional) | DDoS, WAF, CDN | External service |
| Vercel | Status page hosting | SOC 2 certified |

### Zone 2: DMZ (Reverse Proxy)

| Component | IP/Port | Security |
|-----------|---------|----------|
| Caddy | 80, 443 | TLS 1.3, HSTS, security headers |

### Zone 3: Application Layer (Docker Network)

| Component | Internal Port | External Access |
|-----------|---------------|-----------------|
| Frontend (Next.js) | 3001 | Via Caddy |
| Control Plane (Hono) | 4100 | Via Caddy |
| Kong (API Gateway) | 8000 | Via Caddy |
| GoTrue (Auth) | 9999 | Via Kong |
| PostgREST | 3000 | Via Kong |
| Storage | 5000 | Via Kong |
| Realtime | 4000 | Via Kong |

### Zone 4: Data Layer (Internal Only)

| Component | Internal Port | External Access |
|-----------|---------------|-----------------|
| PostgreSQL | 5432 | None (internal only) |
| Supavisor (pooler) | 6543 | None (internal only) |

### Zone 5: External Services

| Service | Location | Data Flow |
|---------|----------|-----------|
| Upstash Redis | Frankfurt, DE | Outbound HTTPS |
| Stripe | US/EU | Outbound HTTPS |
| Resend | US | Outbound HTTPS |
| Sentry | US | Outbound HTTPS |
| Snipara | EU | Outbound HTTPS |
| GitHub | US | Outbound HTTPS |

---

## Data Flow Diagrams

### Authentication Flow

```
┌──────────┐     ┌─────────┐     ┌──────────┐     ┌──────────┐
│  User    │────▶│  Caddy  │────▶│ Frontend │────▶│ NextAuth │
│ Browser  │     │  (TLS)  │     │ (Next.js)│     │          │
└──────────┘     └─────────┘     └──────────┘     └────┬─────┘
                                                       │
                         ┌─────────────────────────────┘
                         │
                         ▼
              ┌─────────────────────┐
              │   OAuth Provider    │
              │ (GitHub/Google)     │
              │         OR          │
              │   Magic Link        │
              │   (Resend Email)    │
              └──────────┬──────────┘
                         │
                         ▼
              ┌─────────────────────┐
              │    Control Plane    │
              │   Token Exchange    │
              │   JWT Generation    │
              └──────────┬──────────┘
                         │
                         ▼
              ┌─────────────────────┐
              │     PostgreSQL      │
              │   Session Storage   │
              └─────────────────────┘
```

### API Request Flow

```
┌──────────┐     ┌─────────┐     ┌─────────┐     ┌───────────────┐
│  Client  │────▶│  Caddy  │────▶│  Kong   │────▶│ Control Plane │
│          │     │  (TLS)  │     │  (JWT)  │     │   (Hono/Bun)  │
└──────────┘     └─────────┘     └─────────┘     └───────┬───────┘
                                                         │
                      ┌──────────────────────────────────┘
                      │
         ┌────────────┼────────────┬────────────┐
         │            │            │            │
         ▼            ▼            ▼            ▼
   ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐
   │ Upstash  │ │PostgreSQL│ │  Stripe  │ │  Resend  │
   │ (Cache)  │ │  (Data)  │ │(Payments)│ │ (Email)  │
   └──────────┘ └──────────┘ └──────────┘ └──────────┘
```

### Tenant Data Isolation

```
┌─────────────────────────────────────────────────────────────────┐
│                         POSTGRESQL                              │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐             │
│  │   public    │  │ _vaultbrix  │  │   auth      │             │
│  │   schema    │  │   schema    │  │   schema    │             │
│  │             │  │             │  │             │             │
│  │ (shared)    │  │ (system)    │  │ (GoTrue)    │             │
│  └─────────────┘  └─────────────┘  └─────────────┘             │
│                                                                 │
│  ┌─────────────────────────────────────────────────────────────┤
│  │                    TENANT SCHEMAS                           │
│  │                                                             │
│  │  ┌───────────────┐  ┌───────────────┐  ┌───────────────┐   │
│  │  │  tenant_abc   │  │  tenant_def   │  │  tenant_xyz   │   │
│  │  │               │  │               │  │               │   │
│  │  │ RLS Policies  │  │ RLS Policies  │  │ RLS Policies  │   │
│  │  │ Own Tables    │  │ Own Tables    │  │ Own Tables    │   │
│  │  │ Own Data      │  │ Own Data      │  │ Own Data      │   │
│  │  └───────────────┘  └───────────────┘  └───────────────┘   │
│  │                                                             │
│  │  ISOLATION: Schema + RLS (Row Level Security)               │
│  └─────────────────────────────────────────────────────────────┤
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## Port Matrix

### External Ports (Internet-Facing)

| Port | Protocol | Service | Source |
|------|----------|---------|--------|
| 443 | HTTPS | Caddy | Internet |
| 80 | HTTP | Caddy (redirect) | Internet |
| 22 | SSH | VPS Admin | Admin IPs only |

### Internal Ports (Docker Network)

| Port | Service | Access |
|------|---------|--------|
| 3000 | PostgREST | Kong only |
| 3001 | Frontend | Caddy only |
| 4000 | Realtime | Kong only |
| 4100 | Control Plane | Caddy only |
| 5000 | Storage | Kong only |
| 5432 | PostgreSQL | Application layer only |
| 6543 | Supavisor | Application layer only |
| 8000 | Kong | Caddy only |
| 9999 | GoTrue | Kong only |

---

## Security Controls by Layer

### Network Layer

| Control | Implementation | SOC 2 |
|---------|----------------|-------|
| Firewall | UFW on VPS | CC6.6 |
| TLS Encryption | Caddy auto-HTTPS (TLS 1.3) | CC6.7 |
| DDoS Protection | Cloudflare (optional) | CC6.6 |
| Network Isolation | Docker internal network | CC6.1 |

### Application Layer

| Control | Implementation | SOC 2 |
|---------|----------------|-------|
| Authentication | JWT + OAuth | CC6.1, CC6.2 |
| Authorization | RBAC + RLS | CC6.1, CC6.5 |
| Rate Limiting | Upstash Redis | CC6.6 |
| Input Validation | Zod schemas | CC5.2 |
| Security Headers | CSP, HSTS, X-Frame | CC6.6 |

### Data Layer

| Control | Implementation | SOC 2 |
|---------|----------------|-------|
| Encryption at Rest | pgcrypto | CC6.7 |
| Tenant Isolation | Schema + RLS | CC6.5 |
| Access Control | Per-tenant credentials | CC6.6 |
| Audit Logging | _vaultbrix.audit_log | CC7.2 |

---

## External Service Connections

| Service | Endpoint | Protocol | Data Transmitted |
|---------|----------|----------|------------------|
| Upstash | eu1-*.upstash.io:443 | HTTPS/TLS | Rate limits, cache |
| Stripe | api.stripe.com:443 | HTTPS/TLS | Payment intents |
| Resend | api.resend.com:443 | HTTPS/TLS | Email content |
| Sentry | sentry.io:443 | HTTPS/TLS | Error reports |
| GitHub | api.github.com:443 | HTTPS/TLS | OAuth tokens |
| Google | oauth2.googleapis.com:443 | HTTPS/TLS | OAuth tokens |

---

## IP Addresses and Domains

### Production

| Resource | Domain/IP | Location |
|----------|-----------|----------|
| VPS | 84.234.19.42 | Geneva, CH |
| Frontend | app.vaultbrix.com | Via Caddy |
| API | api.vaultbrix.com | Via Caddy |
| Status | status.vaultbrix.com | Vercel |
| Main site | www.vaultbrix.com | Via Caddy |

### Development

| Resource | URL | Location |
|----------|-----|----------|
| Frontend | localhost:3000 | Local |
| Control Plane | localhost:4100 | Local |
| PostgreSQL | localhost:54322 | Docker |
| MailHog | localhost:8025 | Docker |

---

## Backup & Recovery Network

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│   PostgreSQL    │────▶│  Backup Script  │────▶│    S3/SOS       │
│   (Primary)     │     │  (pg_dump)      │     │  (Encrypted)    │
│                 │     │                 │     │                 │
│   Geneva, CH    │     │   VPS Local     │     │   Geneva, CH    │
└─────────────────┘     └─────────────────┘     └─────────────────┘
                                                        │
                                                        │ Restore
                                                        ▼
                                               ┌─────────────────┐
                                               │   PostgreSQL    │
                                               │   (Recovery)    │
                                               └─────────────────┘
```

---

## Network Segmentation Summary

| Segment | Components | Trust Level | Access Control |
|---------|------------|-------------|----------------|
| Internet | Users, attackers | Untrusted | Firewall, WAF |
| DMZ | Caddy | Semi-trusted | TLS termination |
| Application | Kong, Services | Trusted | JWT, API keys |
| Data | PostgreSQL | Highly trusted | Internal only |
| External SaaS | Stripe, etc. | Trusted (verified) | HTTPS, API keys |

---

## Document History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-02-14 | Claude | Initial network architecture document |

---

## Related Documents

- [SECURITY_AUDIT.md](../SECURITY_AUDIT.md) - Security controls detail
- [ENVIRONMENTS.md](../ENVIRONMENTS.md) - Environment separation
- [../CLAUDE.md](../../CLAUDE.md) - Development architecture
