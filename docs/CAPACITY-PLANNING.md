# Vaultbrix Capacity Planning

## Current Infrastructure (CH-GVA-2)

| Resource | Specification |
|----------|---------------|
| Provider | Infomaniak VPS |
| Location | Geneva, Switzerland |
| CPU | 4 cores |
| RAM | 12 GB |
| Storage | 250 GB SSD |
| IP | 84.234.19.42 |

## Service Resource Allocation

| Service | Expected RAM | CPU Share | Notes |
|---------|--------------|-----------|-------|
| PostgreSQL 17 | 2-4 GB | 40% | Main database with pgvector |
| Supabase Stack | 3-4 GB | 30% | GoTrue, PostgREST, Realtime, Storage |
| Frontend (Next.js) | 512 MB | 15% | SSR and static serving |
| Control Plane (Bun) | 256 MB | 10% | API gateway |
| Caddy | 128 MB | 5% | TLS termination, reverse proxy |
| **Total** | **~6-9 GB** | 100% | **~3 GB headroom** |

## Capacity Estimates

### User Capacity by Usage Pattern

| Usage Pattern | Concurrent Users | Registered Users | Description |
|---------------|------------------|------------------|-------------|
| Light | 300-500 | 3,000-5,000 | Dashboards, occasional queries |
| Medium | 150-300 | 1,500-3,000 | Regular CRUD, some Realtime |
| Heavy | 50-150 | 500-1,500 | Realtime, AI/vectors, large datasets |

### Recommended Limits for POC/Beta

- **Beta users**: 500-1,000
- **Concurrent connections**: 100-200
- **Tenants (projects)**: 50-100
- **Database size per tenant**: 50-500 MB average

## Bottlenecks & Scaling Triggers

### Priority Order of Bottlenecks

1. **PostgreSQL connections** (~100 default)
   - Symptom: "too many connections" errors
   - Solution: Add Pgcat/Supavisor connection pooler

2. **RAM for connections**
   - Each PostgreSQL connection: ~5-10 MB
   - Symptom: OOM kills, slow queries
   - Solution: Upgrade to 16 GB RAM

3. **CPU for pgvector**
   - Vector similarity searches are CPU-intensive
   - Symptom: Slow AI context queries, high CPU
   - Solution: Upgrade to 8 cores or dedicated vector DB

4. **Storage growth**
   - Symptom: Disk > 80% full
   - Solution: Expand storage or archive old data

### Scaling Decision Matrix

| Signal | Threshold | Action |
|--------|-----------|--------|
| Connection errors | > 5/hour | Add connection pooler |
| RAM usage | > 10 GB sustained | Upgrade to 16 GB |
| CPU usage | > 80% sustained | Upgrade to 8 cores |
| Disk usage | > 80% | Expand to 500 GB |
| Tenant count | > 50 | Consider dedicated DB |
| P95 latency | > 500ms | Add Redis caching |

## Multi-Region Scaling Path

### Phase 1: Single Region (Current)
- CH-GVA-2 (Geneva)
- 4 CPU / 12 GB / 250 GB SSD
- Capacity: ~1,000 users

### Phase 2: Vertical Scaling
- Upgrade to 8 CPU / 32 GB / 500 GB SSD
- Add Pgcat connection pooler
- Add Redis for caching
- Capacity: ~5,000 users

### Phase 3: Horizontal Scaling
- Add read replicas for PostgreSQL
- Separate frontend and API to different instances
- Add DE-FRA-1 (Frankfurt) region
- Capacity: ~20,000 users

### Phase 4: Enterprise
- Dedicated PostgreSQL cluster
- Kubernetes orchestration
- Multi-region active-active
- Capacity: Unlimited (based on infra)

## Storage Planning

### Per-Tenant Storage Estimates

| Component | Size | Notes |
|-----------|------|-------|
| Schema overhead | 1-5 MB | Roles, policies, indexes |
| Profiles table | 1-10 KB/user | Depends on metadata |
| Application data | Varies | Customer dependent |
| Snipara context | 10-100 MB | Agent memory, embeddings |
| Storage objects | Varies | S3-compatible, not on VPS |

### Total Storage Calculation

```
250 GB SSD
- 20 GB OS and Docker
- 10 GB PostgreSQL WAL
- 10 GB Logs and temp
= 210 GB available for data

At 50 MB/tenant average:
210 GB / 50 MB = ~4,200 tenants (theoretical max)

Recommended safe limit: 500-1,000 tenants
```

## Monitoring Checklist

### Daily Checks
- [ ] Disk usage < 80%
- [ ] RAM usage < 85%
- [ ] No OOM kills in logs
- [ ] PostgreSQL connection count < 80

### Weekly Checks
- [ ] Review slow query log
- [ ] Check backup success
- [ ] Monitor tenant growth rate
- [ ] Review error rates in Sentry

### Monthly Checks
- [ ] Capacity forecast vs actual
- [ ] Cost optimization review
- [ ] Security patches applied
- [ ] Performance benchmark comparison

## Cost Projections (Infomaniak)

| Configuration | Monthly Cost | Users Supported |
|---------------|--------------|-----------------|
| 4 CPU / 12 GB (current) | ~€40/mo | 500-1,000 |
| 8 CPU / 32 GB | ~€80/mo | 2,000-5,000 |
| 16 CPU / 64 GB | ~€160/mo | 10,000-20,000 |

*Add ~€20/mo for managed PostgreSQL if needed*

---

Last updated: 2026-02-10
