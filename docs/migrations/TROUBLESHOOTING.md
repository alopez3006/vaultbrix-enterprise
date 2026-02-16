# Migration Troubleshooting Guide

This document covers common issues encountered when migrating databases to Vaultbrix and their solutions.

---

## Table of Contents

1. [SSL Certificate Errors](#ssl-certificate-errors)
2. [DNS Resolution Failures](#dns-resolution-failures)
3. [Connection Timeouts](#connection-timeouts)
4. [Authentication Failures](#authentication-failures)
5. [Provider-Specific Issues](#provider-specific-issues)

---

## SSL Certificate Errors

### Error: "self signed certificate in certificate chain"

**Symptoms:**
```
Error: self signed certificate in certificate chain
Code: SELF_SIGNED_CERT_IN_CHAIN
```

**Root Cause:**
Cloud database providers (Supabase, Neon, AWS RDS, etc.) use SSL certificates that may not validate against standard Certificate Authorities. This is especially common with connection poolers (e.g., Supabase's port 6543).

**Solution:**
The migration service uses `rejectUnauthorized: false` for cloud providers. This still encrypts the connection with TLS but doesn't strictly validate the certificate chain.

```typescript
// Cloud providers: encrypted but flexible cert validation
const sslConfig = {
  rejectUnauthorized: false,
  servername: originalHostname  // SNI for proper routing
};
```

**Security Note:**
This is safe for cloud providers because:
- Connection is still TLS encrypted
- We're connecting to known, trusted cloud infrastructure
- The servername (SNI) ensures routing to the correct server

**Reference Commit:** `4ada2a9` - fix(migrations): Allow self-signed certs for cloud providers

---

## DNS Resolution Failures

### Error: "ENOTFOUND" despite working DNS

**Symptoms:**
```
Error: getaddrinfo ENOTFOUND aws-0-eu-west-1.pooler.supabase.com
```
But manual DNS lookups work:
```bash
nslookup aws-0-eu-west-1.pooler.supabase.com
# Returns valid IP addresses
```

**Root Cause:**
Bun runtime has DNS resolution issues in Docker containers. The postgres-js library uses Bun's DNS resolver which can fail even when system DNS works correctly.

See: https://github.com/oven-sh/bun/issues/8520

**Solution:**
Pre-resolve the hostname using Node's DNS module before passing to postgres-js:

```typescript
// Pre-resolve hostname to work around Bun DNS issues in Docker
let resolvedHost = connInfo.host;
try {
  const { promises: dns } = await import('dns');
  const { address } = await dns.lookup(connInfo.host);
  console.log(`[Migration] Resolved ${connInfo.host} to ${address}`);
  resolvedHost = address;
} catch (dnsError) {
  console.warn(`[Migration] DNS pre-resolution failed, using hostname directly`);
}

// Use options object (NOT connection string) to bypass postgres-js URL parsing
const sql = postgres({
  host: resolvedHost,  // Use resolved IP
  port: connInfo.port,
  database: connInfo.database,
  username: connInfo.user,
  password: connInfo.password,
  ssl: {
    rejectUnauthorized: false,
    servername: connInfo.host  // Original hostname for SNI
  }
});
```

**Important:** You MUST use the options object format, not a connection string. If you pass a connection string, postgres-js will re-parse it and resolve the hostname internally, bypassing your pre-resolution.

**Reference Commits:**
- `6289014` - fix(migrations): Add DNS pre-resolution workaround
- `84c2828` - fix(migrations): Use options object instead of connection string

---

## Connection Timeouts

### Diagnosing Connection Issues

**Step 1: Verify TCP connectivity**
```bash
# Test if port is reachable (should connect and hang waiting for PostgreSQL protocol)
curl -v telnet://aws-0-eu-west-1.pooler.supabase.com:6543

# Expected output for working connection:
# * Connected to aws-0-eu-west-1.pooler.supabase.com (52.xxx.xxx.xxx) port 6543
# (hangs here - this is normal, PostgreSQL expects binary protocol)
```

**Step 2: Verify DNS resolution**
```bash
# Check DNS resolves
nslookup aws-0-eu-west-1.pooler.supabase.com

# Or using getent (respects /etc/hosts and nsswitch)
getent hosts aws-0-eu-west-1.pooler.supabase.com
```

**Step 3: Test with psql (if available)**
```bash
psql "postgresql://postgres.PROJECTREF:YOUR_PASSWORD@aws-0-eu-west-1.pooler.supabase.com:6543/postgres"
```

### IP Whitelist Requirements

Most cloud providers require IP whitelisting. Add Vaultbrix's IP:

**Vaultbrix Server IP:** `84.234.19.42`

| Provider | Where to Add IP |
|----------|-----------------|
| Supabase | Dashboard → Project Settings → Database → Network Restrictions |
| Neon | Console → Project → Settings → IP Allow |
| AWS RDS | Security Group → Inbound Rules → Add PostgreSQL for 84.234.19.42/32 |
| Railway | Dashboard → Database Settings → Enable Public Networking |
| Render | Dashboard → Database → Access Control |
| PlanetScale | Branch settings (if IP restrictions enabled) |

---

## Authentication Failures

### Error: "password authentication failed"

**Common Causes:**

1. **Wrong password type** (Supabase)
   - Use the database password from Project Settings → Database
   - NOT the API key or service role key

2. **Special characters in password**
   - URL-encode special characters:
     - `@` → `%40`
     - `:` → `%3A`
     - `/` → `%2F`
     - `#` → `%23`

3. **Wrong username** (Supabase)
   - Format: `postgres.[project-ref]`
   - Example: `postgres.abcdefghijklmnop`

**Reference Commit:** `d29fee7` - fix(migrations): URL-decode password to handle @ symbols

---

## Provider-Specific Issues

### Supabase

**Connection String Format:**
```
postgresql://postgres.PROJECTREF:YOUR_PASSWORD@aws-0-REGION.pooler.supabase.com:6543/postgres
```

**Ports:**
- `6543` - Connection pooler (recommended, uses Supavisor)
- `5432` - Direct connection (bypasses pooler)

**Common Issues:**
1. Network Restrictions enabled (check Dashboard → Database → Network Restrictions)
2. Using wrong password (API key vs database password)
3. SSL certificate validation (use `rejectUnauthorized: false`)

### Neon

**Connection String Format:**
```
postgresql://USER:YOUR_PASSWORD@ENDPOINT.neon.tech/DATABASE?sslmode=require
```

**Common Issues:**
1. IP restrictions in project settings
2. Serverless compute may have cold start delays (increase timeout)

### Railway

**Connection String Format:**
```
postgresql://postgres:YOUR_PASSWORD@HOST.railway.app:5432/railway
```

**Common Issues:**
1. Public networking must be enabled for external access
2. Database name is usually `railway`

---

## Debugging Checklist

When migration fails, check in this order:

1. **Network connectivity**
   ```bash
   curl -v telnet://[host]:[port]
   ```

2. **DNS resolution**
   ```bash
   nslookup [host]
   ```

3. **IP whitelist** - Add 84.234.19.42 to provider's allowlist

4. **Credentials**
   - Correct username format for provider
   - Database password (not API key)
   - Special characters URL-encoded

5. **SSL configuration**
   - Cloud providers need SSL
   - May need `rejectUnauthorized: false` for poolers

6. **Control plane logs**
   ```bash
   docker compose logs control-plane -f --tail 100
   ```

---

## Technical Implementation Details

### SSL Configuration Logic

```typescript
// In control-plane/src/services/migration.ts

// Cloud providers require SSL with flexible cert validation
const sslConfig = ['supabase', 'neon', 'aws_rds', 'railway', 'render', 'heroku'].includes(provider)
  ? { rejectUnauthorized: false, servername: connInfo.host }
  : 'prefer';
```

### DNS Pre-Resolution

```typescript
// Pre-resolve to work around Bun DNS issues
let resolvedHost = connInfo.host;
try {
  const { promises: dns } = await import('dns');
  const { address } = await dns.lookup(connInfo.host);
  resolvedHost = address;
} catch (dnsError) {
  // Fallback to original hostname
}
```

### Connection Options (NOT String)

```typescript
// Use options object to prevent postgres-js from re-resolving hostname
const sql = postgres({
  host: resolvedHost,      // Pre-resolved IP
  port: connInfo.port,
  database: connInfo.database,
  username: connInfo.user,
  password: connInfo.password,
  ssl: sslConfig,
  max: 1,
  connect_timeout: 30,
});
```

---

## Related Documentation

- [SWAPLOOM_MIGRATION_PLAN.md](./SWAPLOOM_MIGRATION_PLAN.md) - Example migration plan
- [Control Plane Migration Routes](../../control-plane/src/routes/migrations.ts) - API error handling
- [Migration Service](../../control-plane/src/services/migration.ts) - Core implementation

---

## Changelog

| Date | Issue | Fix |
|------|-------|-----|
| 2026-02-15 | Self-signed cert errors | Allow flexible cert validation for cloud providers |
| 2026-02-15 | ENOTFOUND in Docker/Bun | DNS pre-resolution workaround |
| 2026-02-15 | Password @ symbol issues | URL-decode passwords before parsing |
