# Vaultbrix Control Plane

The multi-tenant management API for Vaultbrix - Europe's first AI-native Database-as-a-Service platform.

## Features

- **Multi-Tenant Management**: Schema-based tenant isolation with RLS
- **JWT Authentication**: Secure token-based auth with role support
- **Database Operations**: SQL editor, table management, data CRUD
- **Edge Functions**: Deploy and manage serverless functions
- **Storage Management**: S3-compatible bucket management
- **User Management**: Team invitations, roles, permissions
- **Auth Configuration**: OAuth providers, SAML/OIDC (Enterprise)
- **Backup & Recovery**: Point-in-time recovery, scheduled backups
- **Database Branching**: Development branches with merge/reset
- **Custom Domains**: Bring your own domain with auto TLS
- **Snipara Integration**: AI context engine for LLM tools

## Quick Start

```bash
# Install dependencies
bun install

# Copy environment file
cp .env.example .env

# Configure your environment
nano .env

# Run development server
bun run dev

# Server starts at http://localhost:4100
```

## API Endpoints

| Endpoint | Description |
|----------|-------------|
| `GET /health` | Health check |
| `GET /api/v1/projects` | List projects |
| `POST /api/v1/projects` | Create project |
| `GET /api/v1/users` | List team members |
| `POST /api/v1/users/invite` | Invite user |
| `GET /api/v1/storage/buckets` | List buckets |
| `POST /api/v1/storage/buckets` | Create bucket |
| `GET /api/v1/functions` | List functions |
| `POST /api/v1/functions` | Deploy function |
| `GET /api/v1/database/tables` | List tables |
| `POST /api/v1/database/query` | Execute SQL |
| `GET /api/v1/auth` | Get auth settings |
| `PATCH /api/v1/auth/providers/:name` | Configure provider |

See [docs/API.md](docs/API.md) for complete API documentation.

## Authentication

### JWT Bearer Token

```bash
curl -H "Authorization: Bearer <token>" \
  http://localhost:4100/api/v1/projects
```

### API Key (Service)

```bash
curl -H "X-API-Key: <key>" \
  http://localhost:4100/api/v1/projects
```

### Tenant Context

```bash
curl -H "Authorization: Bearer <token>" \
  -H "X-Tenant-ID: <tenant-uuid>" \
  http://localhost:4100/api/v1/database/tables
```

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `JWT_SECRET` | Yes | JWT signing secret (64+ chars) |
| `JWT_ISSUER` | No | Token issuer (default: vaultbrix) |
| `JWT_AUDIENCE` | No | Token audience (default: vaultbrix-api) |
| `PORT` | No | Server port (default: 4100) |
| `STRIPE_SECRET_KEY` | No | Stripe API key for billing |
| `SENTRY_DSN` | No | Sentry error tracking |

See [docs/CONFIGURATION.md](docs/CONFIGURATION.md) for all variables.

## Project Structure

```
src/
├── index.ts              # Entry point
├── config/
│   ├── cors.ts           # CORS settings
│   ├── env.ts            # Environment validation
│   └── enterprise.ts     # Plan features
├── middleware/
│   ├── auth.ts           # JWT authentication
│   ├── rateLimit.ts      # Rate limiting
│   ├── securityHeaders.ts
│   └── logging.ts
├── routes/
│   ├── projects.ts       # Project CRUD
│   ├── users.ts          # User management
│   ├── storage.ts        # Storage buckets
│   ├── functions.ts      # Edge functions
│   ├── database.ts       # Database operations
│   ├── auth-settings.ts  # Auth configuration
│   ├── branches.ts       # Database branching
│   ├── backups.ts        # Backup management
│   └── ...
├── services/
│   ├── provisioner.ts    # Tenant provisioning
│   ├── users.ts          # User service
│   ├── storage.ts        # Storage service
│   ├── functions.ts      # Functions service
│   └── ...
├── db/
│   ├── queries.ts        # Database connection
│   └── migrations/       # SQL migrations
└── lib/
    ├── logger.ts         # Pino logging
    └── sentry.ts         # Error tracking
```

## Plan Features

| Feature | Free | Pro (25€) | Enterprise (99€) |
|---------|------|-----------|------------------|
| Databases | 1 | 3 | 10 |
| Storage | 500MB | 8GB | 100GB |
| Snipara Requests | 100/mo | 10K/mo | Unlimited |
| Backups | 3 days | 7 days | 30 days |
| PITR | - | 24h | 7 days |
| Branches | 1 | 5 | Unlimited |
| SSO (SAML/OIDC) | - | - | ✓ |
| Audit Logging | - | - | ✓ |
| Custom Domains | - | ✓ | ✓ |

## Development

```bash
# Run tests
bun test

# Type check
bun run typecheck

# Build for production
bun run build

# Start production server
bun run start
```

## Docker

```bash
# Build image
docker build -t vaultbrix-control-plane .

# Run container
docker run -p 4100:4100 --env-file .env vaultbrix-control-plane

# Or use docker-compose
docker-compose up -d
```

## Documentation

- [API Reference](docs/API.md) - Complete endpoint documentation
- [Architecture](docs/ARCHITECTURE.md) - System design and patterns
- [Configuration](docs/CONFIGURATION.md) - Environment setup

## Security

- JWT with HS256 signing
- Rate limiting per plan tier
- CORS with origin validation
- Security headers (HSTS, CSP, etc.)
- Row-level security on all tables
- Sensitive data redaction in logs
- Sentry error tracking (optional)

## License

Proprietary - Starbox Group GmbH
