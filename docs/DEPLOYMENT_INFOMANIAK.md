# Vaultbrix Deployment - Infomaniak VPS

## Server Details

| Property | Value |
|----------|-------|
| Provider | Infomaniak |
| IP Address | 84.234.19.42 |
| SSH User | `ubuntu` (not root) |
| SSH Port | 22 |
| Project Path | `/opt/vaultbrix` |

## SSH Access

### Generate SSH Key (RSA 4096-bit)

```bash
ssh-keygen -t rsa -b 4096 -f ~/.ssh/infomaniak
```

- Enter a passphrase when prompted
- Add the public key to Infomaniak dashboard:

```bash
cat ~/.ssh/infomaniak.pub
```

Copy entire output (including email at the end).

### Connect

```bash
ssh -i ~/.ssh/infomaniak ubuntu@84.234.19.42
```

### SSH Config (optional)

Add to `~/.ssh/config` for easier access:

```
Host vaultbrix
    HostName 84.234.19.42
    User ubuntu
    IdentityFile ~/.ssh/infomaniak
```

Then connect with:

```bash
ssh vaultbrix
```

## Initial Server Setup

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Docker
curl -fsSL https://get.docker.com | sh

# Add ubuntu user to docker group
sudo usermod -aG docker ubuntu

# Install Docker Compose plugin
sudo apt install -y docker-compose-plugin

# Create project directory
sudo mkdir -p /opt/vaultbrix
sudo chown ubuntu:ubuntu /opt/vaultbrix
```

## Upload Code

From local Mac:

```bash
rsync -avz --progress \
  -e "ssh -i ~/.ssh/infomaniak" \
  --exclude 'node_modules' \
  --exclude '.git' \
  --exclude '.env' \
  /Users/alopez/Devs/Vaultbrix/ \
  ubuntu@84.234.19.42:/opt/vaultbrix/
```

## Deploy

On the server:

```bash
cd /opt/vaultbrix

# Copy environment template
cp .env.example .env

# Edit with your secrets
nano .env

# Start services
docker compose up -d

# Check status
docker compose ps

# View logs
docker compose logs -f
```

## Firewall Ports

Ensure these ports are open in Infomaniak dashboard:

| Port | Service |
|------|---------|
| 22 | SSH |
| 80 | HTTP (Caddy) |
| 443 | HTTPS (Caddy) |
| 5432 | PostgreSQL (optional, for external access) |

## Troubleshooting

### SSH Permission Denied

1. Verify public key in Infomaniak matches `~/.ssh/infomaniak.pub`
2. Ensure using correct username: `ubuntu` (not `root`)
3. Check key permissions: `chmod 600 ~/.ssh/infomaniak`

### Connection Timeout

1. Ensure VPS is activated/running in Infomaniak dashboard
2. Verify port 22 is open in firewall
3. Check IP address is correct

### Docker Permission Denied

```bash
# Add user to docker group
sudo usermod -aG docker ubuntu

# Re-login or run
newgrp docker
```

## Service URLs & Connections

### Web Access

| Service | URL | Description |
|---------|-----|-------------|
| **Studio Dashboard** | http://84.234.19.42:8000 | Main Supabase dashboard |
| **API Gateway (Kong)** | http://84.234.19.42:8000 | REST & Auth API |
| **Frontend** | http://84.234.19.42:3000 | Vaultbrix dashboard |

### Dashboard Login (Production)

- **Username:** `admin`
- **Password:** `VaultbrixAdmin2024`

> **Note:** Change these in `.env` (`DASHBOARD_USERNAME`, `DASHBOARD_PASSWORD`) after initial setup.

### Database Connection

| Property | Value |
|----------|-------|
| Host | 84.234.19.42 |
| Port | 5432 (direct) / 6543 (pooler) |
| Database | postgres |
| User | postgres |
| Password | Value of `POSTGRES_PASSWORD` in `.env` |

**Connection string:**
```
postgresql://postgres:<POSTGRES_PASSWORD>@84.234.19.42:5432/postgres
```

**Pooler connection string:**
```
postgresql://postgres.<POOLER_TENANT_ID>:<POSTGRES_PASSWORD>@84.234.19.42:6543/postgres
```

### API Endpoints

| Endpoint | URL |
|----------|-----|
| REST API | http://84.234.19.42:8000/rest/v1/ |
| Auth API | http://84.234.19.42:8000/auth/v1/ |
| Storage API | http://84.234.19.42:8000/storage/v1/ |
| Realtime | ws://84.234.19.42:8000/realtime/v1/ |
| Edge Functions | http://84.234.19.42:8000/functions/v1/ |

### API Keys

Located in `.env` file at `/opt/vaultbrix/supabase/docker/.env`:

- **ANON_KEY:** Public client-side key (safe to expose)
- **SERVICE_ROLE_KEY:** Server-side admin key (keep secret)

### SSH Access

```bash
ssh -i ~/.ssh/id_rsa_infomaniak ubuntu@84.234.19.42
```

## Essential Docker Commands

```bash
# Navigate to docker directory
cd /opt/vaultbrix/supabase/docker

# Start all services
docker compose up -d

# Start without analytics (faster)
docker compose up -d db kong auth rest realtime storage imgproxy studio meta edge-runtime

# Stop all services
docker compose down

# Reset all data (removes volumes)
docker compose down -v

# View logs
docker compose logs -f

# View specific service logs
docker compose logs -f studio
docker compose logs -f db

# Check service status
docker compose ps

# Restart a service
docker compose restart studio
```

## Environment File Location

```
/opt/vaultbrix/supabase/docker/.env
```

Edit with:
```bash
nano /opt/vaultbrix/supabase/docker/.env
```

## Troubleshooting

### Analytics Container Fails with Password Error

If `supabase-analytics` fails with:
```
FATAL 28P01 (invalid_password) password authentication failed for user "supabase_admin"
```

**Solution:** Ensure `volumes/db/roles.sql` includes:
```sql
ALTER USER supabase_admin WITH PASSWORD :'pgpass';
```

Then reset volumes and restart:
```bash
docker compose down -v
docker compose up -d
```

### Full Reset Procedure

If services won't start or have persistent issues:
```bash
cd /opt/vaultbrix/supabase/docker
docker compose down -v
sudo rm -rf volumes/db/data
cp .env.production .env
docker compose up -d
```

## DNS Configuration (Infomaniak)

**Location:** Infomaniak Manager → Domain → vaultbrix.com → DNS Zone

### Required DNS Records

| Type | Name | Value | TTL | Purpose |
|------|------|-------|-----|---------|
| **A** | `@` | `84.234.19.42` | 3600 | Root domain |
| **A** | `app` | `84.234.19.42` | 3600 | Dashboard |
| **A** | `api` | `84.234.19.42` | 3600 | Control plane API |
| **A** | `db` | `84.234.19.42` | 3600 | Database endpoint |
| **A** | `*` | `84.234.19.42` | 3600 | Project subdomains (`{slug}.vaultbrix.com`) |
| **A** | `*.db` | `84.234.19.42` | 3600 | Project DB endpoints (`{slug}.db.vaultbrix.com`) |

### Verify DNS Propagation

```bash
# Check wildcard
dig +short test-project.vaultbrix.com
# Should return: 84.234.19.42

# Check nested wildcard
dig +short test-project.db.vaultbrix.com
# Should return: 84.234.19.42

# Check app subdomain
dig +short app.vaultbrix.com
# Should return: 84.234.19.42
```

---

## Next Steps (Production)

1. **Configure Domain DNS** ✅ (see above)

2. **Set up Caddy for HTTPS** (see below)

3. **Update `.env` URLs**
   ```
   SITE_URL=https://app.vaultbrix.com
   API_EXTERNAL_URL=https://api.vaultbrix.com
   SUPABASE_PUBLIC_URL=https://api.vaultbrix.com
   ```

4. **Change Default Passwords**
   - Generate new secure passwords
   - Update `.env` and restart services
