# Health Monitoring

## Overview

The Vaultbrix Control Plane provides comprehensive health monitoring for all critical services. This enables:
- Kubernetes-style liveness/readiness probes
- External monitoring integration (Uptime Robot, Grafana)
- Quick diagnosis of service issues

## Endpoints

| Endpoint | Purpose | Response |
|----------|---------|----------|
| `GET /health` | Liveness probe | `200 OK` if process is running |
| `GET /health/ready` | Readiness probe | `200` if all required services healthy |
| `GET /health/metrics` | Prometheus metrics | Text format for scraping |

## Monitored Services

### Required Services (must be healthy for readiness)

| Service | Check URL | Description |
|---------|-----------|-------------|
| **PostgreSQL** | SQL query | Main database |
| **Supavisor** | `http://supabase-pooler:4000/api/health` | Connection pooler |
| **Kong** | `http://supabase-kong:8000/` | API gateway |
| **GoTrue Auth** | `http://supabase-auth:9999/health` | Authentication |

### Optional Services (logged but don't fail readiness)

| Service | Check URL | Description |
|---------|-----------|-------------|
| **Redis** | Ping/Pong | Rate limiting cache |
| **PostgREST** | `http://supabase-rest:3000/` | REST API |
| **Storage** | `http://supabase-storage:5000/status` | File storage |
| **Realtime** | `http://realtime-dev.supabase-realtime:4000/api/health` | WebSocket |

## Response Examples

### Liveness (`/health`)

```json
{
  "status": "ok",
  "service": "vaultbrix-control-plane",
  "version": "0.4.0",
  "timestamp": "2024-02-15T20:30:00.000Z",
  "uptime_seconds": 3600
}
```

### Readiness (`/health/ready`)

```json
{
  "ready": true,
  "status": "ready",
  "timestamp": "2024-02-15T20:30:00.000Z",
  "checks": {
    "postgres": {
      "status": "healthy",
      "latency_ms": 5,
      "timestamp": "2024-02-15T20:30:00.000Z"
    },
    "redis": {
      "status": "healthy",
      "latency_ms": 2,
      "timestamp": "2024-02-15T20:30:00.000Z"
    },
    "supavisor": {
      "status": "healthy",
      "latency_ms": 10,
      "timestamp": "2024-02-15T20:30:00.000Z",
      "details": { "httpStatus": 200 }
    },
    "kong": {
      "status": "healthy",
      "latency_ms": 8,
      "timestamp": "2024-02-15T20:30:00.000Z",
      "details": { "httpStatus": 200 }
    },
    "auth": {
      "status": "healthy",
      "latency_ms": 12,
      "timestamp": "2024-02-15T20:30:00.000Z",
      "details": { "httpStatus": 200 }
    },
    "rest": {
      "status": "healthy",
      "latency_ms": 6,
      "timestamp": "2024-02-15T20:30:00.000Z",
      "details": { "httpStatus": 200 }
    },
    "storage": {
      "status": "healthy",
      "latency_ms": 15,
      "timestamp": "2024-02-15T20:30:00.000Z",
      "details": { "httpStatus": 200 }
    },
    "realtime": {
      "status": "unhealthy",
      "latency_ms": 5000,
      "error": "Health check timeout",
      "timestamp": "2024-02-15T20:30:00.000Z"
    }
  }
}
```

### Unhealthy Response

When a required service is down:

```json
{
  "ready": false,
  "status": "not_ready",
  "timestamp": "2024-02-15T20:30:00.000Z",
  "checks": {
    "postgres": {
      "status": "healthy",
      "latency_ms": 5
    },
    "supavisor": {
      "status": "unhealthy",
      "latency_ms": 100,
      "error": "fetch failed"
    }
  }
}
```

## Prometheus Metrics (`/health/metrics`)

```prometheus
# HELP vaultbrix_uptime_seconds Service uptime in seconds
# TYPE vaultbrix_uptime_seconds counter
vaultbrix_uptime_seconds 3600

# HELP vaultbrix_health_ready Service readiness status (1=ready, 0=not ready)
# TYPE vaultbrix_health_ready gauge
vaultbrix_health_ready 1

# HELP vaultbrix_health_postgres_up PostgreSQL connection health
# TYPE vaultbrix_health_postgres_up gauge
vaultbrix_health_postgres_up 1

# HELP vaultbrix_health_postgres_latency_ms PostgreSQL query latency
# TYPE vaultbrix_health_postgres_latency_ms gauge
vaultbrix_health_postgres_latency_ms 5
```

## VPS Quick Health Check

SSH to VPS and run:

```bash
# All container health status
docker ps --format 'table {{.Names}}\t{{.Status}}' | sort

# Control plane readiness
curl -s http://localhost:4100/health/ready | jq

# Specific service logs
docker logs supabase-pooler --tail 20
docker logs supabase-kong --tail 20
```

## External Monitoring Setup

### Uptime Robot

1. Add HTTP(s) monitor
2. URL: `https://api.vaultbrix.com/health/ready`
3. Keyword: `"ready": true`
4. Interval: 5 minutes

### Grafana

1. Add Prometheus data source
2. Scrape endpoint: `https://api.vaultbrix.com/health/metrics`
3. Create dashboard with:
   - `vaultbrix_health_ready` (gauge)
   - `vaultbrix_health_postgres_latency_ms` (graph)
   - `vaultbrix_uptime_seconds` (counter)

## Configuration

### Environment Variables

```bash
# Health check timeout (ms)
HEALTH_CHECK_TIMEOUT_MS=5000

# Service URLs (override defaults)
SUPAVISOR_HEALTH_URL=http://supabase-pooler:4000/api/health
KONG_HEALTH_URL=http://supabase-kong:8000/
AUTH_HEALTH_URL=http://supabase-auth:9999/health
REST_HEALTH_URL=http://supabase-rest:3000/
STORAGE_HEALTH_URL=http://supabase-storage:5000/status
REALTIME_HEALTH_URL=http://realtime-dev.supabase-realtime:4000/api/health
```

### Caching

Health checks are cached for **5 seconds** to prevent probe storms. This means:
- Rapid requests return cached results
- Maximum check frequency: 12/minute

## Troubleshooting

### Service Shows Unhealthy

1. Check container is running:
   ```bash
   docker ps | grep <service-name>
   ```

2. Check container logs:
   ```bash
   docker logs <container-name> --tail 50
   ```

3. Test health endpoint directly:
   ```bash
   docker exec vaultbrix-control-plane curl -s http://supabase-pooler:4000/api/health
   ```

### High Latency

- PostgreSQL > 100ms: Check connection pool, slow queries
- Redis > 50ms: Check Upstash connection, network latency
- Services > 500ms: Container overloaded, restart needed

## Related Documentation

- [Database Connectivity](./DATABASE_CONNECTIVITY.md)
- [VPS Deployment](./VPS_DEPLOYMENT.md)
