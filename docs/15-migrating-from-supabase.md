# Migrating an Existing Supabase Project to Vaultbrix

Vaultbrix is built on a Supabase-compatible stack, allowing seamless migration of existing Supabase projects. This guide covers database migration, code adaptation, and service configuration for a smooth transition to Swiss-hosted infrastructure.

## Short Answer

Export your Supabase database schema and data, import to Vaultbrix, update environment variables with your new Vaultbrix project URL and keys, and deploy. Most Supabase client code works unchanged. The process typically takes 1-3 hours depending on database size.

## Why Migrate to Vaultbrix

| Feature | Supabase | Vaultbrix |
|---------|----------|-----------|
| **Data Residency** | US (AWS) | Switzerland only (Exoscale) |
| **Legal Jurisdiction** | US CLOUD Act applies | Swiss LPD, GDPR (no US CLOUD Act) |
| **AI Context Engine** | None | Snipara (95% compression, anti-hallucination) |
| **MCP Support** | None | Native MCP server for AI agents |
| **Persistent Agent Memory** | None | Included (stores conventions, decisions) |
| **Pricing** | US-centric | EU pricing (EUR) |
| **Support Hours** | US timezone | EU timezone (CET/CEST) |

## Prerequisites

Before starting migration:
- Supabase project credentials (database password, service role key)
- Access to Supabase dashboard
- Local development environment with PostgreSQL client tools
- Vaultbrix account (sign up at `https://app.vaultbrix.com`)

## Migration Overview

The migration process has 5 phases:

```
Phase 1: Preparation (30 min)
  └─ Audit current Supabase project
  └─ Create Vaultbrix project
  └─ Set up migration environment

Phase 2: Database Export (15-60 min)
  └─ Export schema from Supabase
  └─ Export data from Supabase
  └─ Validate export integrity

Phase 3: Database Import (15-60 min)
  └─ Import schema to Vaultbrix
  └─ Import data to Vaultbrix
  └─ Verify data integrity

Phase 4: Application Migration (30-120 min)
  └─ Update environment variables
  └─ Test authentication flow
  └─ Test RLS policies
  └─ Deploy updated application

Phase 5: Cutover (15-30 min)
  └─ Final data sync
  └─ Switch production to Vaultbrix
  └─ Monitor for issues
```

## Phase 1: Preparation

### Audit Current Supabase Project

Document your current setup:

```bash
# Connect to Supabase project
supabase login

supabase projects list
# Note your project ref

supabase db dump --project-ref abc-xyz-123 > audit.sql

# Review schema
grep "CREATE TABLE" audit.sql | wc -l  # Count tables
grep "CREATE POLICY" audit.sql | wc -l  # Count RLS policies
grep "CREATE FUNCTION" audit.sql | wc -l  # Count functions

# Check database size
supabase db size --project-ref abc-xyz-123
# Output: 2.5 GB
```

Document integrations:
- Auth providers (Google, GitHub, etc.)
- Storage buckets and policies
- Edge Functions
- Realtime subscriptions
- PostgREST API usage

### Create Vaultbrix Project

```bash
# Install Vaultbrix CLI
npm install -g @vaultbrix/cli

# Authenticate
vaultbrix login

# Create new project
vaultbrix projects create my-app-vaultbrix \
  --region ch-gva-2 \
  --plan pro

# Output:
# Creating project: my-app-vaultbrix
# Region: ch-gva-2 (Geneva, Switzerland)
# Plan: Pro (€79/month)
#
# Project Details:
# Project ID: vb-abc123
# API URL: https://vb-abc123.vaultbrix.com
# Database: PostgreSQL 17 + pgvector
# Anon Key: eyJhbGci...
# Service Role Key: eyJhbGci...
#
# Snipara MCP: https://api.snipara.com/mcp/vb-abc123
```

Save credentials:
```bash
# .env.vaultbrix
VAULTBRIX_URL=https://vb-abc123.vaultbrix.com
VAULTBRIX_ANON_KEY=eyJhbGci...
VAULTBRIX_SERVICE_ROLE_KEY=eyJhbGci...
```

### Set Up Migration Environment

```bash
# Install PostgreSQL client tools
# macOS
brew install postgresql

# Ubuntu/Debian
sudo apt-get install postgresql-client

# Verify pg_dump and psql
pg_dump --version  # PostgreSQL 17.x
psql --version     # PostgreSQL 17.x
```

## Phase 2: Database Export from Supabase

### Export Schema

```bash
# Export schema only (no data)
supabase db dump \
  --project-ref abc-xyz-123 \
  --schema-only \
  --file supabase-schema.sql

# Review schema
head -n 50 supabase-schema.sql

# Check for Supabase-specific extensions
grep "CREATE EXTENSION" supabase-schema.sql

# Output should include:
# CREATE EXTENSION IF NOT EXISTS pg_graphql;
# CREATE EXTENSION IF NOT EXISTS pg_stat_statements;
# CREATE EXTENSION IF NOT EXISTS pgcrypto;
# CREATE EXTENSION IF NOT EXISTS pgjwt;
# CREATE EXTENSION IF NOT EXISTS uuid-ossp;
# CREATE EXTENSION IF NOT EXISTS vector;  # If using pgvector

# All supported by Vaultbrix
```

### Export Data

```bash
# Export data only (no schema)
supabase db dump \
  --project-ref abc-xyz-123 \
  --data-only \
  --file supabase-data.sql

# Check data export size
ls -lh supabase-data.sql
# Output: 2.3 GB
```

### Export Storage Buckets (Optional)

```bash
# List storage buckets
supabase storage list --project-ref abc-xyz-123

# Download bucket contents
supabase storage download \
  --project-ref abc-xyz-123 \
  --bucket avatars \
  --output ./storage-export/avatars/

supabase storage download \
  --project-ref abc-xyz-123 \
  --bucket documents \
  --output ./storage-export/documents/
```

### Validate Export Integrity

```bash
# Verify schema SQL is valid
psql --dry-run -f supabase-schema.sql

# Count tables in export
grep "CREATE TABLE" supabase-schema.sql | wc -l

# Count rows in data export (approximate)
grep "COPY" supabase-data.sql | wc -l
```

## Phase 3: Database Import to Vaultbrix

### Import Schema

```bash
# Connect to Vaultbrix project
vaultbrix projects use vb-abc123

# Get database connection string
vaultbrix db connection-string

# Output:
# postgresql://postgres:[password]@db.vb-abc123.vaultbrix.com:5432/postgres

# Import schema
vaultbrix db import --file supabase-schema.sql

# Output:
# Importing schema...
# ✓ Extensions created (6)
# ✓ Tables created (15)
# ✓ Indexes created (23)
# ✓ RLS policies created (42)
# ✓ Functions created (8)
# ✓ Triggers created (5)
# Schema import complete
```

### Fix Schema Incompatibilities (If Any)

Some Supabase-specific features may need adjustment:

```sql
-- Remove Supabase-specific schemas (if present in dump)
-- These will error on Vaultbrix but are safe to ignore
DROP SCHEMA IF EXISTS _analytics CASCADE;
DROP SCHEMA IF EXISTS _realtime CASCADE;
DROP SCHEMA IF EXISTS supabase_functions CASCADE;

-- Replace Supabase auth helpers with compatible versions
-- (Usually no changes needed, but verify auth.uid() works)
```

### Import Data

```bash
# Import data
vaultbrix db import --file supabase-data.sql

# Output:
# Importing data...
# ✓ Copying to table: users (10,000 rows)
# ✓ Copying to table: posts (50,000 rows)
# ✓ Copying to table: comments (125,000 rows)
# ...
# Data import complete (185,000 total rows)
```

### Verify Data Integrity

```bash
# Connect to Vaultbrix database
vaultbrix db shell

-- Count rows in each table
SELECT
  schemaname,
  tablename,
  n_live_tup AS row_count
FROM pg_stat_user_tables
WHERE schemaname = 'public'
ORDER BY n_live_tup DESC;

-- Expected output (match against Supabase counts):
-- public | users     | 10000
-- public | posts     | 50000
-- public | comments  | 125000

-- Verify foreign key relationships
SELECT COUNT(*) FROM posts p
LEFT JOIN users u ON p.author_id = u.id
WHERE u.id IS NULL;
-- Expected: 0 (no orphaned records)

-- Test RLS policies
SET ROLE authenticated;
SET request.jwt.claims.sub TO 'test-user-uuid';
SELECT * FROM posts;
-- Should only return posts accessible to test user

RESET ROLE;
```

### Import Storage Buckets

```bash
# Create storage buckets in Vaultbrix
vaultbrix storage create-bucket avatars --public

vaultbrix storage create-bucket documents --private

# Upload files
vaultbrix storage upload avatars ./storage-export/avatars/

vaultbrix storage upload documents ./storage-export/documents/

# Verify upload
vaultbrix storage list avatars
```

### Synchronize Snipara Context

After schema import, sync to Snipara:

```bash
vaultbrix snipara sync

# Output:
# Synchronizing schema with Snipara...
# ✓ Introspected 15 tables
# ✓ Indexed 87 columns
# ✓ Mapped 23 foreign keys
# ✓ Parsed 42 RLS policies
# ✓ Context compression: 94.5% (500KB → 27KB)
# Snipara context ready for AI agents
```

## Phase 4: Application Migration

### Update Environment Variables

Replace Supabase credentials with Vaultbrix:

```bash
# .env.production (OLD - Supabase)
NEXT_PUBLIC_SUPABASE_URL=https://abc-xyz-123.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGci...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGci...

# .env.production (NEW - Vaultbrix)
NEXT_PUBLIC_VAULTBRIX_URL=https://vb-abc123.vaultbrix.com
NEXT_PUBLIC_VAULTBRIX_ANON_KEY=eyJhbGci...
VAULTBRIX_SERVICE_ROLE_KEY=eyJhbGci...
```

### Update Application Code

Most code works unchanged:

```typescript
// OLD (Supabase)
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

// NEW (Vaultbrix - same code, different env vars)
import { createClient } from '@supabase/supabase-js'

const vaultbrix = createClient(
  process.env.NEXT_PUBLIC_VAULTBRIX_URL!,
  process.env.NEXT_PUBLIC_VAULTBRIX_ANON_KEY!
)

// All queries, auth, storage calls work identically
const { data: users } = await vaultbrix.from('users').select('*')
```

### Update Auth Configuration

Match your Supabase auth settings in Vaultbrix:

```bash
# Get current Supabase auth settings
supabase auth settings --project-ref abc-xyz-123

# Configure Vaultbrix auth
vaultbrix auth configure \
  --site-url https://app.example.com \
  --redirect-urls "https://app.example.com/auth/callback" \
  --jwt-expiry 3600 \
  --enable-signups

# Configure OAuth providers
vaultbrix auth providers google \
  --client-id YOUR_GOOGLE_CLIENT_ID \
  --client-secret YOUR_GOOGLE_CLIENT_SECRET

vaultbrix auth providers github \
  --client-id YOUR_GITHUB_CLIENT_ID \
  --client-secret YOUR_GITHUB_CLIENT_SECRET
```

### Test Authentication Flow

```bash
# Start development server with Vaultbrix credentials
npm run dev

# Test sign-up flow
# 1. Visit http://localhost:3000/signup
# 2. Create account with email/password
# 3. Check email for verification link
# 4. Verify email works

# Test sign-in flow
# 1. Visit http://localhost:3000/login
# 2. Sign in with created account
# 3. Verify session persists

# Test OAuth flow
# 1. Click "Sign in with Google"
# 2. Complete OAuth flow
# 3. Verify user created in Vaultbrix
```

### Test RLS Policies

```typescript
// Test RLS policies match Supabase behavior
import { createClient } from '@supabase/supabase-js'

const vaultbrix = createClient(
  process.env.NEXT_PUBLIC_VAULTBRIX_URL!,
  process.env.NEXT_PUBLIC_VAULTBRIX_ANON_KEY!
)

// Sign in as user
await vaultbrix.auth.signInWithPassword({
  email: 'test@example.com',
  password: 'password123'
})

// Query data (RLS enforced)
const { data: myPosts } = await vaultbrix
  .from('posts')
  .select('*')
// Should only return posts by authenticated user

// Try to access another user's data (should fail)
const { data, error } = await vaultbrix
  .from('posts')
  .select('*')
  .eq('author_id', 'other-user-uuid')
// error: "Row level security policy violation"
```

### Migrate Edge Functions (If Used)

Vaultbrix uses Deno-compatible Edge Functions:

```bash
# List Supabase Edge Functions
supabase functions list --project-ref abc-xyz-123

# Download function code
supabase functions download send-email \
  --project-ref abc-xyz-123 \
  --output ./functions/send-email

# Deploy to Vaultbrix
vaultbrix functions deploy send-email \
  --file ./functions/send-email/index.ts \
  --env SENDGRID_API_KEY=xxx

# Test function
vaultbrix functions invoke send-email \
  --data '{"to":"test@example.com","subject":"Test"}'
```

## Phase 5: Cutover

### Pre-Cutover Checklist

- [ ] All schema imported and verified
- [ ] All data imported and row counts match
- [ ] Storage buckets migrated
- [ ] Auth providers configured
- [ ] RLS policies tested
- [ ] Edge Functions deployed (if applicable)
- [ ] Environment variables updated
- [ ] Application tested against Vaultbrix in staging
- [ ] Team trained on Vaultbrix dashboard
- [ ] Rollback plan documented

### Final Data Sync (Minimize Downtime)

If your Supabase project is still accepting writes, perform a final incremental sync:

```bash
# 1. Enable read-only mode on Supabase (prevent new writes)
# Via Supabase dashboard: Settings → Database → Enable read-only mode

# 2. Export only new data since initial export
supabase db dump \
  --project-ref abc-xyz-123 \
  --data-only \
  --file supabase-incremental.sql \
  --tables users,posts,comments \
  --where "updated_at > '2026-02-09 12:00:00'"

# 3. Import incremental data to Vaultbrix
vaultbrix db import --file supabase-incremental.sql

# 4. Verify counts match
vaultbrix db shell
> SELECT COUNT(*) FROM users;
> SELECT COUNT(*) FROM posts;
> SELECT COUNT(*) FROM comments;
```

### Switch Production Traffic

```bash
# Deploy application with Vaultbrix environment variables
vercel env add NEXT_PUBLIC_VAULTBRIX_URL production
vercel env add NEXT_PUBLIC_VAULTBRIX_ANON_KEY production

vercel deploy --prod

# Monitor deployment
vercel logs --follow
```

### Monitor Post-Cutover

Watch for issues in first 24 hours:

```bash
# Monitor Vaultbrix logs
vaultbrix logs --follow

# Watch for auth errors
vaultbrix logs --filter "auth error" --follow

# Monitor query performance
vaultbrix db stats

# Check database connections
vaultbrix db connections

# Monitor Snipara context usage
vaultbrix snipara stats
```

### Rollback Plan (If Needed)

If issues occur:

```bash
# 1. Revert environment variables to Supabase
vercel env add NEXT_PUBLIC_SUPABASE_URL production
vercel env add NEXT_PUBLIC_SUPABASE_ANON_KEY production

# 2. Redeploy previous version
vercel rollback

# 3. Disable read-only mode on Supabase
# Via Supabase dashboard: Settings → Database → Disable read-only mode

# 4. Resume writes to Supabase

# 5. Debug Vaultbrix issues offline
```

## Common Migration Issues

### Issue 1: Extension Not Found

```
Error: extension "pg_net" does not exist
```

**Cause:** Supabase includes `pg_net` for HTTP requests. Vaultbrix doesn't include it by default.

**Fix:** Use Edge Functions for HTTP requests instead:
```typescript
// OLD (Supabase with pg_net)
SELECT net.http_post(...)

// NEW (Vaultbrix Edge Function)
// Create function: supabase/functions/http-request/index.ts
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"

serve(async (req) => {
  const response = await fetch('https://api.example.com/webhook', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(await req.json())
  })
  return new Response(await response.text())
})
```

### Issue 2: Auth Callback URL Mismatch

```
Error: redirect_uri mismatch
```

**Cause:** OAuth providers still configured with Supabase callback URL.

**Fix:** Update OAuth provider settings:
- Google Cloud Console: Update authorized redirect URIs
  - OLD: `https://abc-xyz-123.supabase.co/auth/v1/callback`
  - NEW: `https://vb-abc123.vaultbrix.com/auth/v1/callback`
- GitHub OAuth App: Update callback URL
  - OLD: `https://abc-xyz-123.supabase.co/auth/v1/callback`
  - NEW: `https://vb-abc123.vaultbrix.com/auth/v1/callback`

### Issue 3: Storage Bucket Policies Not Working

```
Error: new row violates row-level security policy
```

**Cause:** Storage bucket RLS policies reference Supabase-specific functions.

**Fix:** Recreate storage policies in Vaultbrix:
```sql
-- Storage policies work identically
CREATE POLICY "Users can upload own avatars"
  ON storage.objects
  FOR INSERT
  WITH CHECK (
    bucket_id = 'avatars' AND
    auth.uid()::text = (storage.foldername(name))[1]
  );
```

### Issue 4: Realtime Subscriptions Not Working

```
Error: Realtime connection failed
```

**Cause:** Realtime URL changed from Supabase to Vaultbrix.

**Fix:** Environment variables should automatically update the URL:
```typescript
// No code changes needed if using env vars
const vaultbrix = createClient(
  process.env.NEXT_PUBLIC_VAULTBRIX_URL!, // Automatically uses correct Realtime URL
  process.env.NEXT_PUBLIC_VAULTBRIX_ANON_KEY!
)

// Subscription works identically
const channel = vaultbrix
  .channel('public:posts')
  .on('postgres_changes',
    { event: 'INSERT', schema: 'public', table: 'posts' },
    (payload) => console.log('New post:', payload)
  )
  .subscribe()
```

### Issue 5: JWT Secret Mismatch

```
Error: JWT verification failed
```

**Cause:** Existing JWTs signed with Supabase secret, but Vaultbrix has different secret.

**Fix:** Users must re-authenticate after migration:
```typescript
// Force logout all users on cutover
await vaultbrix.auth.signOut({ scope: 'global' })

// Display message: "Please sign in again to continue"
```

## Post-Migration Tasks

### 1. Decommission Supabase Project

After 30 days of stable Vaultbrix operation:

```bash
# 1. Create final Supabase backup (just in case)
supabase db dump --project-ref abc-xyz-123 --file supabase-final-backup.sql

# 2. Download all storage buckets
supabase storage download --project-ref abc-xyz-123 --all --output ./final-storage-backup/

# 3. Pause Supabase project (stops billing, keeps data for 30 days)
supabase projects pause abc-xyz-123

# 4. After 30 days, delete project
# Via Supabase dashboard: Project Settings → Danger Zone → Delete Project
```

### 2. Update Documentation

Document the migration for team:
```markdown
# Migration Complete: Supabase → Vaultbrix

## New URLs
- Production: https://vb-abc123.vaultbrix.com
- Dashboard: https://app.vaultbrix.com
- MCP Endpoint: https://api.snipara.com/mcp/vb-abc123

## Environment Variables
- NEXT_PUBLIC_VAULTBRIX_URL
- NEXT_PUBLIC_VAULTBRIX_ANON_KEY
- VAULTBRIX_SERVICE_ROLE_KEY

## Changes
- Data residency: Switzerland (was: US)
- MCP support: Now available for AI agents
- Snipara: Context engine enabled
```

### 3. Enable Snipara Features

Take advantage of Vaultbrix-exclusive features:

```bash
# Connect AI agent via MCP
# Add to .claude/settings.json or Cursor settings
{
  "mcpServers": {
    "vaultbrix": {
      "command": "vaultbrix",
      "args": ["mcp", "serve"]
    }
  }
}

# Query schema via AI
vaultbrix snipara query "What tables exist and how are they related?"

# Store project conventions
vaultbrix snipara remember \
  --type context \
  --content "All timestamps use UTC. User-facing dates display in user's timezone."
```

## Cost Comparison

### Supabase Pricing (Approximate)

- Pro Plan: $25/month (US East)
- Database: 8 GB storage
- Bandwidth: 50 GB/month
- **Total: $25/month + overages**

### Vaultbrix Pricing (Equivalent)

- Pro Plan: €79/month (Swiss hosting)
- Database: 20 GB storage (more included)
- Bandwidth: 100 GB/month (more included)
- Snipara Context Engine: Included
- MCP Support: Included
- **Total: €79/month (~$85 USD)**

**Cost difference:** ~$60/month more expensive

**What you get for the premium:**
- Swiss data residency (LPD/GDPR compliant, no US CLOUD Act)
- Snipara Context Engine (95% compression, anti-hallucination)
- Native MCP server for AI agents
- Persistent Agent Memory
- EU-based support (CET/CEST timezone)

## Supabase-to-Vaultbrix Feature Mapping

| Supabase Feature | Vaultbrix Equivalent | Notes |
|------------------|---------------------|-------|
| Database | PostgreSQL 17 + pgvector | Same |
| Auth | GoTrue (Supabase Auth) | Same |
| Storage | S3-compatible (Exoscale SOS) | Same API |
| Realtime | Realtime subscriptions | Same |
| Edge Functions | Deno Edge Functions | Same |
| PostgREST | PostgREST API | Same |
| `supabase-js` client | Works unchanged | Use same library |
| Dashboard | Vaultbrix dashboard | Similar UI |
| CLI | `vaultbrix` CLI | Same commands |
| Database Branching | Database branching | Same workflow |
| PITR | Point-in-Time Recovery | Same |
| Backups | Daily + manual backups | Same |
| **New: Snipara** | Context Engine | Vaultbrix-exclusive |
| **New: MCP** | Native MCP server | Vaultbrix-exclusive |
| **New: Agent Memory** | Persistent memory | Vaultbrix-exclusive |

## Migration Support

### Community Support

- Discord: https://discord.gg/vaultbrix
- GitHub Discussions: https://github.com/alopez3006/vaultbrix/discussions
- Documentation: https://docs.vaultbrix.com

### Professional Migration Services (Business/Enterprise)

For complex migrations or zero-downtime requirements:

```bash
# Contact migration team
vaultbrix support migration-request \
  --supabase-project abc-xyz-123 \
  --database-size 50GB \
  --monthly-active-users 10000

# Output:
# Migration Request Submitted
# Estimated timeline: 2-3 weeks
# Estimated cost: €2,500
# Next steps: Migration engineer will contact you within 48 hours
```

Services include:
- Pre-migration audit and planning
- Automated incremental data sync
- Zero-downtime cutover
- Post-migration monitoring (7 days)
- Rollback assistance if needed

## Summary

Migrating from Supabase to Vaultbrix is straightforward:
1. Export schema and data from Supabase
2. Import to Vaultbrix (PostgreSQL compatibility ensures smooth import)
3. Update environment variables (URLs and API keys)
4. Test authentication and RLS policies
5. Deploy to production

Most `@supabase/supabase-js` code works unchanged. The primary differences are:
- Swiss hosting (data residency)
- Snipara Context Engine (AI-native features)
- Native MCP support (AI agent integration)
- Persistent Agent Memory

Migration typically takes 1-3 hours for small projects, up to 1 day for large databases with complex storage and Edge Functions. Professional migration services are available for Business/Enterprise customers requiring zero-downtime cutover.
