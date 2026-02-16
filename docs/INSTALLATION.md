# Vaultbrix Self-Hosted Installation Guide

## Prerequisites

### Hardware Requirements

| Component | Minimum | Recommended | Enterprise |
|-----------|---------|-------------|------------|
| **vCPU** | 4 | 8 | 16+ |
| **RAM** | 16 GB | 32 GB | 64 GB |
| **Storage** | 200 GB SSD | 500 GB NVMe | 1 TB NVMe |
| **Network** | 100 Mbps | 1 Gbps | 10 Gbps |

### Software Requirements

- **OS:** Ubuntu 22.04 LTS or 24.04 LTS (recommended)
- **Docker:** 24.0 or later
- **Docker Compose:** v2.20 or later
- **Git:** 2.x

### Network Requirements

- Public IP address (or private with NAT)
- DNS records configured
- Ports 80 and 443 open for HTTPS
- Outbound access to `api.vaultbrix.com` (license validation)

## Step 1: System Preparation

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Docker
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER

# Log out and back in, then verify
docker --version
docker compose version
```

## Step 2: Clone Repository

```bash
# Clone the enterprise distribution
git clone https://github.com/alopez3006/vaultbrix-enterprise.git
cd vaultbrix-enterprise
```

## Step 3: Configure Environment

```bash
# Copy example environment file
cp .env.example .env

# Generate secrets
JWT_SECRET=$(openssl rand -base64 64)
POSTGRES_PASSWORD=$(openssl rand -base64 32)

# Edit configuration
nano .env
```

### Required Environment Variables

```bash
# Database
POSTGRES_PASSWORD=<generated-password>
DATABASE_URL=postgresql://postgres:${POSTGRES_PASSWORD}@db:5432/postgres

# JWT Authentication
JWT_SECRET=<generated-64-byte-secret>

# Application URLs
NEXT_PUBLIC_APP_URL=https://app.yourdomain.com
NEXT_PUBLIC_API_URL=https://api.yourdomain.com
SITE_URL=https://yourdomain.com

# License Validation (do not change)
NEXT_PUBLIC_LICENSE_API=https://api.vaultbrix.com
```

## Step 4: Configure DNS

Create DNS A records pointing to your server:

| Record | Type | Value |
|--------|------|-------|
| `yourdomain.com` | A | Your server IP |
| `app.yourdomain.com` | A | Your server IP |
| `api.yourdomain.com` | A | Your server IP |
| `db.yourdomain.com` | A | Your server IP (optional) |

## Step 5: Start Services

```bash
# Start all services in background
docker compose up -d

# View logs
docker compose logs -f

# Check service status
docker compose ps
```

### Expected Services

| Service | Port | Description |
|---------|------|-------------|
| `frontend` | 3000 | Next.js dashboard |
| `control-plane` | 4100 | API server |
| `kong` | 8000 | API gateway |
| `postgres` | 5432 | Database |
| `gotrue` | 9999 | Authentication |
| `postgrest` | 3001 | REST API |
| `realtime` | 4000 | WebSocket |
| `storage` | 5000 | File storage |
| `caddy` | 80, 443 | Reverse proxy |

## Step 6: Configure TLS (Caddy)

Caddy automatically obtains Let's Encrypt certificates. Update `infrastructure/caddy/Caddyfile`:

```caddy
yourdomain.com {
    reverse_proxy frontend:3000
}

app.yourdomain.com {
    reverse_proxy frontend:3000
}

api.yourdomain.com {
    reverse_proxy control-plane:4100
}
```

Restart Caddy:
```bash
docker compose restart caddy
```

## Step 7: Initial Setup

1. **Access the dashboard:** `https://app.yourdomain.com`

2. **Create admin account:** Follow the setup wizard

3. **Activate license:**
   - Go to Settings → License
   - Enter your license key
   - Click "Activate"

## Step 8: Verify Installation

```bash
# Check API health
curl https://api.yourdomain.com/health

# Check database connection
docker compose exec postgres psql -U postgres -c "SELECT version();"

# Check license status
curl https://api.yourdomain.com/api/v1/health
```

## Troubleshooting

### Services won't start

```bash
# Check logs
docker compose logs <service-name>

# Common issues:
# - Port already in use: Check with `netstat -tlnp`
# - Permission denied: Ensure docker group membership
# - Out of memory: Check with `free -h`
```

### Database connection issues

```bash
# Verify PostgreSQL is running
docker compose exec postgres pg_isready

# Check connection string
docker compose exec control-plane env | grep DATABASE
```

### License validation fails

```bash
# Check outbound connectivity
curl -I https://api.vaultbrix.com/health

# Verify instance ID
cat /var/lib/vaultbrix/instance-id

# Check license status
curl https://api.yourdomain.com/api/v1/licenses/status
```

### TLS certificate issues

```bash
# Check Caddy logs
docker compose logs caddy

# Force certificate renewal
docker compose exec caddy caddy reload
```

## Upgrading

```bash
# Pull latest changes
git pull origin main

# Rebuild and restart
docker compose up -d --build

# Run migrations (if any)
docker compose exec control-plane bun run migrate
```

## Backup

```bash
# Backup database
docker compose exec postgres pg_dump -U postgres postgres > backup.sql

# Backup configuration
tar -czf config-backup.tar.gz .env infrastructure/
```

## Next Steps

- [Configuration Reference](CONFIGURATION.md)
- [Security Hardening](SECURITY_AUDIT.md)
- [SOC 2 Compliance](SOC2_COMPLIANCE.md)
- [MCP Server Setup](MCP_API_KEYS.md)
