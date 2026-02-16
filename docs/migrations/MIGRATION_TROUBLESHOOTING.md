# Migration Troubleshooting Guide

This guide helps resolve common issues when using the Vaultbrix Migration feature to import databases from Supabase, Neon, PlanetScale, and other providers.

## Quick Reference

| Error | Cause | Solution |
|-------|-------|----------|
| Connection failed | Network/firewall blocking | [Whitelist Vaultbrix IP](#connection-failed) |
| Authentication failed | Wrong credentials | [Verify connection string](#authentication-failed) |
| SSL connection error | SSL requirements | [Configure SSL settings](#ssl-connection-error) |
| Database not found | Wrong database name | [Check database name](#database-not-found) |
| Invalid connection string | Format error | [Fix connection string format](#invalid-connection-string) |

---

## Connection Failed

**Error Message:**
```
Connection failed
Unable to connect to source database. Please check the connection string and ensure the database is accessible.
```

### Cause

The Vaultbrix migration service cannot reach your source database. This is typically due to:
1. **Network restrictions** - Your source database blocks connections from unknown IPs
2. **Firewall rules** - Your database is behind a firewall
3. **Wrong hostname** - The database hostname is incorrect or unresolvable

### Solution

#### For Supabase

Supabase projects have network restrictions that may block Vaultbrix connections.

1. Go to [Supabase Dashboard](https://supabase.com/dashboard)
2. Select your **source project**
3. Navigate to **Project Settings** → **Database** → **Network Restrictions**
4. Add the Vaultbrix VPS IP: `84.234.19.42`
5. Save changes
6. Wait 1-2 minutes for changes to propagate
7. Retry the migration

**Via Supabase CLI:**
```bash
supabase network-restrictions --project-ref YOUR_PROJECT_REF update \
  --db-allow-cidr 84.234.19.42/32 \
  --experimental
```

**Via Management API:**
```bash
curl -X POST "https://api.supabase.com/v1/projects/YOUR_PROJECT_REF/network-restrictions/apply" \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "db_allowed_cidrs": ["84.234.19.42/32"]
  }'
```

#### For Neon

Neon serverless databases accept connections from any IP by default. If you've configured IP restrictions:

1. Go to [Neon Console](https://console.neon.tech)
2. Select your project
3. Go to **Settings** → **IP Allow**
4. Add: `84.234.19.42`

#### For AWS RDS

1. Go to [AWS RDS Console](https://console.aws.amazon.com/rds)
2. Select your database
3. Click on the **Security Group**
4. Edit **Inbound Rules**
5. Add rule:
   - Type: PostgreSQL (or MySQL)
   - Port: 5432 (or 3306)
   - Source: `84.234.19.42/32`
6. Save rules

#### For Railway

Railway databases are accessible by default. If using private networking:

1. Go to [Railway Dashboard](https://railway.app/dashboard)
2. Select your project
3. Go to database service → **Settings** → **Networking**
4. Enable **Public Networking**
5. Use the public connection string

#### For Render

Render databases require IP allowlisting:

1. Go to [Render Dashboard](https://dashboard.render.com)
2. Select your database
3. Go to **Access Control**
4. Add IP: `84.234.19.42`

#### For Self-Hosted PostgreSQL

Update your `pg_hba.conf`:
```bash
# Add this line
host    all    all    84.234.19.42/32    scram-sha-256

# Reload PostgreSQL
sudo systemctl reload postgresql
```

Or update your firewall:
```bash
# UFW
sudo ufw allow from 84.234.19.42 to any port 5432

# iptables
sudo iptables -A INPUT -p tcp -s 84.234.19.42 --dport 5432 -j ACCEPT
```

---

## Authentication Failed

**Error Message:**
```
Authentication failed
Database credentials are incorrect. Please verify the username and password in your connection string.
```

### Cause

The username or password in your connection string is incorrect.

### Solution

1. **Verify credentials are correct**
   - Copy the password directly from your provider's dashboard
   - Don't manually type the password (may introduce typos)
   - Check for special characters that need URL encoding

2. **URL-encode special characters**

   If your password contains special characters, they must be URL-encoded:

   | Character | URL-Encoded |
   |-----------|-------------|
   | `@` | `%40` |
   | `:` | `%3A` |
   | `/` | `%2F` |
   | `?` | `%3F` |
   | `#` | `%23` |
   | `%` | `%25` |
   | `&` | `%26` |
   | `=` | `%3D` |
   | `+` | `%2B` |
   | ` ` (space) | `%20` |

   **Example:**
   ```
   # Password: P@ss:word/123
   # URL-encoded: P%40ss%3Aword%2F123

   # Connection string:
   postgresql://user:P%40ss%3Aword%2F123@host:5432/database
   ```

3. **For Supabase:**
   - Use the **database password** (not the project API key)
   - Find it in: Project Settings → Database → Database Password
   - Reset password if forgotten

4. **For Neon:**
   - Use the password from Connection Details
   - Go to: Dashboard → Your Project → Connection Details → Password

---

## SSL Connection Error

**Error Message:**
```
SSL connection error
SSL/TLS connection failed. The source database may require specific SSL settings.
```

### Cause

The database requires SSL but the connection isn't configured correctly.

### Solution

#### Add SSL parameter to connection string

**For PostgreSQL:**
```
postgresql://user:password@host:5432/database?sslmode=require
```

SSL modes:
- `sslmode=require` - Require SSL (recommended)
- `sslmode=verify-ca` - Verify CA certificate
- `sslmode=verify-full` - Verify CA + hostname

**For MySQL:**
```
mysql://user:password@host:3306/database?ssl={"rejectUnauthorized":true}
```

#### Provider-Specific SSL Settings

**Supabase:** SSL is required by default
```
postgresql://postgres.[project-ref]:[password]@aws-0-[region].pooler.supabase.com:6543/postgres?sslmode=require
```

**Neon:** SSL is required by default
```
postgresql://[user]:[password]@[endpoint].neon.tech/[database]?sslmode=require
```

**PlanetScale:** SSL is required
```
mysql://[user]:[password]@[host]/[database]?ssl={"rejectUnauthorized":true}
```

---

## Database Not Found

**Error Message:**
```
Database not found
The specified database does not exist. Please check the database name in your connection string.
```

### Cause

The database name in your connection string doesn't exist on the server.

### Solution

1. **Verify the database name**
   - Check your provider's dashboard for the exact database name
   - Database names are case-sensitive

2. **Common database names by provider:**
   - **Supabase:** `postgres`
   - **Neon:** Project-specific (check dashboard)
   - **Railway:** `railway`
   - **Render:** Check in dashboard
   - **Heroku:** Long random string (check `DATABASE_URL`)

3. **List available databases:**
   ```bash
   # PostgreSQL
   psql "postgresql://user:password@host:5432/postgres" -c "\l"

   # MySQL
   mysql -h host -u user -p -e "SHOW DATABASES;"
   ```

---

## Invalid Connection String

**Error Message:**
```
Invalid connection string format
```

### Cause

The connection string format is incorrect.

### Solution

#### PostgreSQL Format
```
postgresql://[user]:[password]@[host]:[port]/[database]
postgres://[user]:[password]@[host]:[port]/[database]  # Also valid
```

**Examples by provider:**

**Supabase:**
```
postgresql://postgres.[project-ref]:[password]@aws-0-[region].pooler.supabase.com:6543/postgres
```

**Neon:**
```
postgresql://[user]:[password]@[endpoint-id].neon.tech/[database]?sslmode=require
```

**Railway:**
```
postgresql://postgres:[password]@[host].railway.app:5432/railway
```

**AWS RDS:**
```
postgresql://[user]:[password]@[instance].rds.amazonaws.com:5432/[database]
```

#### MySQL Format
```
mysql://[user]:[password]@[host]:[port]/[database]
```

**Examples:**

**PlanetScale:**
```
mysql://[user]:[password]@[host].connect.psdb.cloud/[database]?ssl={"rejectUnauthorized":true}
```

**Generic MySQL:**
```
mysql://root:password@localhost:3306/mydb
```

---

## Common Mistakes

### 1. Using API Key Instead of Database Password

**Wrong:**
```
postgresql://postgres:eyJhbGciOiJIUzI1NiIs...@host/database
```
API keys (JWTs) are for the Supabase client, not database connections.

**Correct:**
```
postgresql://postgres:ActualDatabasePassword123@host/database
```

### 2. Missing Port Number

**Wrong:**
```
postgresql://user:password@host/database
```

**Correct:**
```
postgresql://user:password@host:5432/database
```

### 3. Wrong Port for Pooler vs Direct

**Supabase Pooler (Transaction mode):**
```
postgresql://...@....pooler.supabase.com:6543/postgres
```

**Supabase Direct:**
```
postgresql://...@db.[project-ref].supabase.co:5432/postgres
```

### 4. Spaces in Connection String

Connection strings cannot contain unencoded spaces.

**Wrong:**
```
postgresql://user:my password@host/database
```

**Correct:**
```
postgresql://user:my%20password@host/database
```

---

## Vaultbrix VPS IP Address

When configuring network restrictions on your source database, use:

| Region | IP Address |
|--------|------------|
| Switzerland (ch-gva-2) | `84.234.19.42` |

**CIDR notation:** `84.234.19.42/32`

---

## Still Having Issues?

### 1. Test Connection Locally

Before using Vaultbrix migration, test your connection string locally:

```bash
# PostgreSQL
psql "postgresql://user:password@host:5432/database"

# MySQL
mysql -h host -P 3306 -u user -p database
```

### 2. Check Provider Status

- [Supabase Status](https://status.supabase.com)
- [Neon Status](https://neonstatus.com)
- [AWS Status](https://health.aws.amazon.com)
- [Railway Status](https://status.railway.app)

### 3. Contact Support

If you've tried all the above and still have issues:

1. **Community Discord:** https://discord.gg/vaultbrix
2. **GitHub Issues:** https://github.com/alopez3006/vaultbrix/issues
3. **Email:** support@vaultbrix.com

When contacting support, include:
- Source provider (Supabase, Neon, etc.)
- Error message (redact credentials)
- Steps you've already tried
- Screenshots if applicable (redact sensitive info)

---

## FAQ

### Q: How long should I keep the IP whitelisted?

Keep the Vaultbrix IP (`84.234.19.42`) whitelisted until your migration is complete and verified. You can remove it afterward if you're not planning future migrations.

### Q: Can I migrate from multiple source databases?

Yes, you can run multiple migrations. Each migration is independent and tracked separately.

### Q: Will the migration affect my source database?

No. Vaultbrix migration is **read-only**. Your source database will not be modified.

### Q: How long does a migration take?

Migration time depends on database size:
- < 100 MB: 1-5 minutes
- 100 MB - 1 GB: 5-15 minutes
- 1 GB - 10 GB: 15-60 minutes
- > 10 GB: Contact support for large database migrations

### Q: Can I migrate while my app is running?

Yes, but for data consistency, we recommend:
1. Put your app in maintenance mode (or read-only)
2. Run the migration
3. Verify data integrity
4. Switch to Vaultbrix
5. Resume normal operations
