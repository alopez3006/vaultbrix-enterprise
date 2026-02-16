# Debug Skill

Systematic debugging workflow for identifying and fixing issues in the Vaultbrix codebase.

## Debugging Workflow

### 1. Gather Context
- Read error messages/stack traces provided by user
- Check recent git changes: `git diff HEAD~5 --stat`
- Identify affected files and components

### 2. Check Logs
```bash
# Docker container logs
docker compose logs -f --tail 50

# Supabase specific services
docker compose logs db -f
docker compose logs rest -f
docker compose logs auth -f

# Build errors
pnpm build 2>&1

# Type errors
pnpm type-check 2>&1
```

### 3. Database Issues
```bash
# Check PostgreSQL connection
docker compose exec db psql -U postgres -c "SELECT version();"

# Check pgvector extension
docker compose exec db psql -U postgres -c "SELECT extversion FROM pg_extension WHERE extname = 'vector';"

# Check tenant schemas
docker compose exec db psql -U postgres -c "\dn tenant_*"

# Check migrations
docker compose exec db psql -U postgres -c "SELECT * FROM supabase_migrations.schema_migrations ORDER BY version DESC LIMIT 5;"
```

### 4. Environment Issues
```bash
# Check required env vars exist (without exposing values)
env | grep -E "^(POSTGRES_|JWT_|ANON_|SERVICE_|SITE_URL|API_)" | cut -d= -f1
```

### 5. Common Issues Checklist

| Symptom | Likely Cause | Fix |
|---------|--------------|-----|
| "Connection refused" | Docker not running | `docker compose up -d` |
| "Authentication failed" | Wrong JWT_SECRET | Regenerate with `openssl rand -base64 64` |
| "Schema not found" | Tenant not provisioned | Run tenant provisioning script |
| "pgvector not found" | Extension not installed | `CREATE EXTENSION IF NOT EXISTS vector;` |
| "CORS error" | Missing headers in Caddy | Check Caddyfile reverse_proxy config |
| "PostgREST 404" | Schema not exposed | Check PostgREST schema search_path |
| "RLS violation" | Missing policy | Check RLS policies on table |

### 6. Snipara MCP Issues
```bash
# Check MCP endpoint status
curl -s https://api.snipara.com/health

# Test MCP endpoint with your project
curl -s -X POST "https://api.snipara.com/mcp/vaulbrix" \
  -H "X-API-Key: $SNIPARA_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc": "2.0", "id": 1, "method": "tools/list"}'
```

### 7. Infrastructure Issues (Exoscale/Swiss)
```bash
# Check VM connectivity
ssh root@<IP_VM_EXOSCALE> "docker compose ps"

# Check Caddy TLS status
curl -I https://api.vaultbrix.com
curl -I https://app.vaultbrix.com

# Check Object Storage
aws s3 ls --endpoint-url https://sos-ch-gva-2.exo.io s3://vaultbrix-storage
```

## Task

When invoked with `/debug`, I will:
1. Ask for the error message or symptom
2. Identify the likely cause based on patterns
3. Read relevant files to understand context
4. Run diagnostic commands if needed
5. Propose a specific fix with code changes

$ARGUMENTS
