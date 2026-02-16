# Caddy Health Endpoint Routing Fix

**Date:** 2026-02-16
**Type:** Infrastructure Decision
**SOC 2:** A1.1 (Availability Monitoring)

## Issue

- User reported 500 errors on `api.vaultbrix.com/api/v1/auth`
- Investigation revealed these were actually **502 Bad Gateway** errors from Caddy
- Root cause: Control-plane container was restarting, causing "connection reset by peer"
- Secondary issue: `/health`, `/ready`, `/metrics` endpoints were not routed correctly

## Root Cause Analysis

1. Caddy logs showed:
   ```
   "msg":"read tcp 127.0.0.1:45328->127.0.0.1:4100: read: connection reset by peer"
   "status":502
   ```
2. The control-plane container had restarted at 23:53:08
3. Health endpoints fell through to default handler (Kong) which returned 401 Unauthorized

## Fix Applied

Added explicit routing for health check endpoints in Caddyfile:

```caddy
# Health check endpoints (no auth required)
handle /health {
    reverse_proxy localhost:4100
}

handle /ready {
    reverse_proxy localhost:4100
}

handle /metrics {
    reverse_proxy localhost:4100
}
```

## Files Changed

| Location | File | Action |
|----------|------|--------|
| VPS | `/etc/caddy/Caddyfile` | Updated live, reloaded |
| Repo | `vaultbrix-infra/caddy/Caddyfile.ch-gva-2` | New file (synced from prod) |

## Commit

- **Repository:** vaultbrix-infra
- **Commit:** `87bd8c7`
- **Message:** fix(caddy): Add health check endpoints to api.vaultbrix.com routing

## Verification

```bash
curl https://api.vaultbrix.com/health  # {"status":"ok",...}
curl https://api.vaultbrix.com/ready   # {"ready":true,...}
```

## Lessons Learned

1. Browser 500 errors may actually be 502/503 from reverse proxy
2. Always check Caddy logs (`journalctl -u caddy` or `docker logs`) when investigating API errors
3. Health endpoints must be explicitly routed before catch-all handlers
4. Keep production Caddyfile synced to infra repo for disaster recovery
