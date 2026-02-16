# Vaultbrix Self-Hosted Enterprise

> European AI-Native Database Platform - Self-Hosted Distribution

[![License](https://img.shields.io/badge/License-Commercial-blue.svg)](LICENSE)
[![PostgreSQL 17](https://img.shields.io/badge/PostgreSQL-17-blue.svg)](https://www.postgresql.org/)
[![pgvector](https://img.shields.io/badge/pgvector-enabled-green.svg)](https://github.com/pgvector/pgvector)

## Overview

This repository contains the self-hosted distribution of Vaultbrix for enterprise on-premises deployments. It includes the full platform without cloud-specific billing components.

**For cloud-hosted Vaultbrix:** [vaultbrix.com](https://vaultbrix.com)

## License Tiers

| License | Annual | Perpetual | Features |
|---------|--------|-----------|----------|
| **Starter** | €2,999/yr | €9,999 | Core platform, email support |
| **Pro** | €7,999/yr | €24,999 | + MCP Server, Snipara, priority support |
| **Enterprise** | €14,999/yr | €49,999 | + Dedicated CSM, SLA, compliance docs |

## Quick Start

### 1. Clone the Repository

```bash
git clone https://github.com/alopez3006/vaultbrix-enterprise.git
cd vaultbrix-enterprise
```

### 2. System Requirements

| Component | Minimum | Recommended |
|-----------|---------|-------------|
| **vCPU** | 4 | 8+ |
| **RAM** | 16 GB | 32 GB |
| **Storage** | 200 GB SSD | 500 GB NVMe |
| **OS** | Ubuntu 22.04 LTS | Ubuntu 24.04 LTS |
| **Docker** | 24.0+ | Latest |

### 3. Configuration

```bash
# Copy environment template
cp .env.example .env

# Edit with your settings
nano .env
```

### 4. Start Services

```bash
# Start all services
docker compose up -d

# Check status
docker compose ps
```

### 5. Activate License

1. Navigate to `https://your-domain/dashboard/settings/license`
2. Enter your license key (sent via email after purchase)
3. Click "Activate License"

## 30-Day Trial

Start a free 30-day trial with full Enterprise features:

1. Start the services (step 4 above)
2. Navigate to Settings → License
3. Click "Start 30-Day Trial"

No credit card required. Full Enterprise features included.

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│  VAULTBRIX SELF-HOSTED                                          │
│                                                                 │
│  ┌─────────────────────────────────────────────────────────────┐│
│  │  Frontend (Next.js)          - Dashboard & Admin UI         ││
│  └─────────────────────────────────────────────────────────────┘│
│                           │                                     │
│  ┌─────────────────────────────────────────────────────────────┐│
│  │  Control Plane (Hono/Bun)    - API & Business Logic         ││
│  └─────────────────────────────────────────────────────────────┘│
│                           │                                     │
│  ┌─────────────────────────────────────────────────────────────┐│
│  │  Supabase Stack              - Auth, REST, Realtime, Storage││
│  │  ├── GoTrue (Auth)                                          ││
│  │  ├── PostgREST (REST API)                                   ││
│  │  ├── Realtime                                               ││
│  │  └── Storage                                                ││
│  └─────────────────────────────────────────────────────────────┘│
│                           │                                     │
│  ┌─────────────────────────────────────────────────────────────┐│
│  │  PostgreSQL 17 + pgvector    - Database                     ││
│  └─────────────────────────────────────────────────────────────┘│
│                                                                 │
│  ┌──────────────────────┐  ┌──────────────────────────────────┐│
│  │  MCP Server (Pro+)   │  │  Snipara Engine (Pro+)           ││
│  │  Claude Code/Cursor  │  │  Context Engineering             ││
│  └──────────────────────┘  └──────────────────────────────────┘│
└─────────────────────────────────────────────────────────────────┘
```

## Features by Tier

### Starter (€2,999/yr)
- ✅ Core Vaultbrix platform
- ✅ PostgreSQL 17 + pgvector
- ✅ Supabase-compatible API
- ✅ Email support (48h response)
- ✅ 1 year updates & security patches
- ❌ MCP Server
- ❌ Snipara Engine

### Pro (€7,999/yr)
- ✅ Everything in Starter
- ✅ **MCP Server** (Claude Code, Cursor integration)
- ✅ **Snipara Context Engine**
- ✅ Priority support (24h response)
- ✅ Quarterly security updates

### Enterprise (€14,999/yr)
- ✅ Everything in Pro
- ✅ Dedicated Customer Success Manager
- ✅ 99.9% SLA commitment
- ✅ SOC 2 / GDPR / LPD compliance documentation
- ✅ Quarterly security review calls
- ✅ Annual architecture review

## License Activation

All license validation is handled via the Vaultbrix cloud API to ensure:
- License authenticity
- Feature entitlement verification
- Maintenance status checking

Your self-hosted instance connects to `api.vaultbrix.com` for license validation only. No other data is transmitted.

### Offline Grace Period

| Duration | Behavior |
|----------|----------|
| 0-7 days | Full features continue |
| 7-14 days | Warning banners, features work |
| 14+ days | Read-only mode |

## Directory Structure

```
vaultbrix-enterprise/
├── frontend/              # Next.js dashboard
│   ├── src/app/           # App router pages
│   ├── src/components/    # React components
│   └── src/hooks/         # Custom hooks (incl. useLicense)
├── control-plane/         # Hono/Bun API
│   ├── src/routes/        # API endpoints
│   ├── src/services/      # Business logic
│   └── src/db/migrations/ # SQL migrations
├── infrastructure/        # Deployment configs
│   └── caddy/             # Reverse proxy
├── docs/                  # Documentation
├── scripts/               # Utility scripts
└── docker-compose.dev.yml # Development stack
```

## Documentation

- [Installation Guide](docs/INSTALLATION.md)
- [Configuration Reference](docs/CONFIGURATION.md)
- [Self-Hosted Licensing](docs/SELF_HOSTED_LICENSING.md)
- [Security](docs/SECURITY_AUDIT.md)
- [SOC 2 Compliance](docs/SOC2_COMPLIANCE.md)

## Support

| Tier | Channel | Response Time |
|------|---------|---------------|
| Starter | Email | 48 hours |
| Pro | Email | 24 hours |
| Enterprise | Email + Dedicated CSM | 4 hours |

**Email:** support@vaultbrix.com

## Purchase

Visit [vaultbrix.com/pricing](https://vaultbrix.com/pricing) to purchase a license.

Or contact us for enterprise pricing:
- **Email:** enterprise@vaultbrix.com
- **Web:** [vaultbrix.com/contact/enterprise](https://vaultbrix.com/contact/enterprise)

## Updates

This repository is synced from the main Vaultbrix codebase. To receive updates:

1. **Annual subscribers:** Pull latest changes anytime
2. **Perpetual licenses:** Pull during maintenance period

```bash
git pull origin main
docker compose up -d --build
```

## Security

Report security vulnerabilities to: security@vaultbrix.com

See [SECURITY.md](.github/SECURITY.md) for our security policy.

## License

Copyright © 2024-2026 Vaultbrix. All rights reserved.

This software is distributed under a commercial license. Unauthorized distribution, modification, or use without a valid license is prohibited.

See [LICENSE](LICENSE) for details.
