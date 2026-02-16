# Database Migrations and Schema Changes

Database migrations are versioned SQL scripts that evolve your schema over time. Vaultbrix tracks every migration, allows rollback, and synchronizes schema changes to the Snipara Context Engine so AI agents always understand your current data model.

## Short Answer

Migrations are SQL files that modify your database schema (tables, columns, indexes, RLS policies). Write migrations locally, test them, then apply to staging/production. Vaultbrix maintains a migration history, validates changes, and automatically updates Snipara so AI agents remain aware of your schema.

## Supabase-Compatible Workflow

If you have used Supabase, the migration workflow is nearly identical:
- Migrations live in `supabase/migrations/` directory
- Named with timestamp prefixes: `20260209143215_add_users_table.sql`
- Applied with `supabase db push` or CLI commands
- Rollback with `supabase db reset`

Vaultbrix uses the same file format, naming convention, and CLI commands. Existing Supabase migrations can be imported directly.

## Vaultbrix-Specific Enhancements

### Automatic Snipara Synchronization

After each migration, Vaultbrix automatically:
1. Introspects new schema (tables, columns, relationships, indexes)
2. Updates Snipara Context Engine with schema metadata
3. Indexes table comments, column descriptions, enum values
4. Recalculates context compression ratio

This ensures AI agents using MCP always have current schema awareness without manual updates.

### Migration Validation

Vaultbrix validates migrations before applying them:
- **Breaking change detection**: Warns if dropping columns with data
- **RLS policy verification**: Ensures new tables have RLS enabled
- **Index recommendations**: Suggests indexes for foreign keys
- **Swiss compliance**: Checks for non-compliant data types (IP logging, geolocation)

### Multi-Tenant Safety

For projects with schema-based tenants, Vaultbrix:
- Applies migrations to all tenant schemas atomically
- Validates migrations in an isolated test schema first
- Rolls back all tenant schemas if any fail
- Logs per-tenant migration status

## Migration Workflow

### Step 1: Create Migration File

Use the CLI to generate a timestamped migration:

```bash
# Install Vaultbrix CLI
npm install -g @vaultbrix/cli

# Authenticate
vaultbrix login

# Create new migration
vaultbrix db migration create add_users_table

# Output:
# Created: supabase/migrations/20260209143215_add_users_table.sql
```

This creates an empty SQL file:

```sql
-- Migration: add_users_table
-- Created: 2026-02-09 14:32:15

-- Write your migration SQL here
```

### Step 2: Write Migration SQL

Add your schema changes:

```sql
-- Migration: add_users_table
-- Created: 2026-02-09 14:32:15

-- Create users table
CREATE TABLE public.users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  full_name TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add indexes
CREATE INDEX users_email_idx ON public.users (email);
CREATE INDEX users_created_at_idx ON public.users (created_at DESC);

-- Enable Row Level Security
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

-- RLS Policy: Users can read their own data
CREATE POLICY "Users can view own data"
  ON public.users
  FOR SELECT
  USING (auth.uid() = id);

-- RLS Policy: Users can update their own data
CREATE POLICY "Users can update own data"
  ON public.users
  FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Add table comment for Snipara
COMMENT ON TABLE public.users IS 'User profiles with authentication integration';

-- Add column comments for Snipara
COMMENT ON COLUMN public.users.email IS 'User email address (unique, required for auth)';
COMMENT ON COLUMN public.users.full_name IS 'Display name for user profile';

-- Create updated_at trigger
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER users_updated_at
  BEFORE UPDATE ON public.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();
```

### Step 3: Test Migration Locally

Apply migration to local development database:

```bash
# Start local Vaultbrix instance (uses Docker)
vaultbrix start

# Apply pending migrations
vaultbrix db push

# Output:
# Applying migration: 20260209143215_add_users_table.sql
# Migration applied successfully
# Snipara context updated
```

Verify the migration:

```bash
# Open SQL editor
vaultbrix db shell

# Check table exists
\d users

# Test RLS policies
SET ROLE authenticated;
SELECT * FROM users;
```

### Step 4: Test with Seed Data

Create a seed file for testing:

```bash
# Create seed file
vaultbrix db seed create test_users
```

Edit `supabase/seeds/test_users.sql`:

```sql
-- Seed: test_users

-- Insert test users
INSERT INTO public.users (id, email, full_name)
VALUES
  ('a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'alice@example.com', 'Alice Smith'),
  ('b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a22', 'bob@example.com', 'Bob Johnson');
```

Apply seeds:

```bash
vaultbrix db seed apply
```

### Step 5: Deploy to Staging

Push migration to staging environment:

```bash
# Connect to staging project
vaultbrix projects use staging-abc123

# Apply migrations
vaultbrix db push

# Output:
# Validating migration...
# ✓ No breaking changes detected
# ✓ RLS policies verified
# ✓ Index recommendations: None
# Applying migration to staging...
# Migration applied successfully
# Snipara context updated
```

### Step 6: Validate in Staging

Test migration in staging:

```bash
# Query Snipara to verify schema awareness
vaultbrix snipara query "Show me the users table schema"

# Output:
# Table: public.users
# Columns:
#   - id (UUID, primary key)
#   - email (TEXT, unique, not null)
#   - full_name (TEXT)
#   - avatar_url (TEXT)
#   - created_at (TIMESTAMPTZ)
#   - updated_at (TIMESTAMPTZ)
# RLS Enabled: Yes
# Policies:
#   - Users can view own data (SELECT)
#   - Users can update own data (UPDATE)
```

### Step 7: Deploy to Production

After staging validation, deploy to production:

```bash
# Connect to production project
vaultbrix projects use production-abc123

# Apply migrations (with backup checkpoint)
vaultbrix db push --create-backup

# Output:
# Creating backup checkpoint...
# Backup created: backup_20260209_143215
# Validating migration...
# ✓ No breaking changes detected
# Applying migration to production...
# Migration applied successfully
# Snipara context updated
```

## Migration Patterns

### Pattern 1: Adding a Column (Non-Breaking)

```sql
-- Migration: add_user_bio
ALTER TABLE public.users
  ADD COLUMN bio TEXT;

COMMENT ON COLUMN public.users.bio IS 'User biography (markdown supported)';
```

### Pattern 2: Renaming a Column (Breaking - Requires Transition)

Renaming columns breaks existing queries. Use a transition period:

```sql
-- Migration: rename_full_name_to_display_name (Step 1)

-- Add new column
ALTER TABLE public.users
  ADD COLUMN display_name TEXT;

-- Copy data from old column
UPDATE public.users
  SET display_name = full_name;

-- Update trigger to sync both columns during transition
CREATE OR REPLACE FUNCTION public.sync_user_names()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.full_name IS DISTINCT FROM OLD.full_name THEN
    NEW.display_name = NEW.full_name;
  END IF;
  IF NEW.display_name IS DISTINCT FROM OLD.display_name THEN
    NEW.full_name = NEW.display_name;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER sync_user_names
  BEFORE UPDATE ON public.users
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_user_names();

COMMENT ON COLUMN public.users.display_name IS 'User display name (replaces full_name)';
```

After all code updated:

```sql
-- Migration: rename_full_name_to_display_name (Step 2)

-- Drop sync trigger
DROP TRIGGER IF EXISTS sync_user_names ON public.users;
DROP FUNCTION IF EXISTS public.sync_user_names();

-- Drop old column
ALTER TABLE public.users
  DROP COLUMN full_name;
```

### Pattern 3: Adding RLS Policies to Existing Table

```sql
-- Migration: add_posts_rls

-- Enable RLS (if not already enabled)
ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;

-- Policy: Users can view published posts
CREATE POLICY "Anyone can view published posts"
  ON public.posts
  FOR SELECT
  USING (published = true);

-- Policy: Users can view own drafts
CREATE POLICY "Users can view own drafts"
  ON public.posts
  FOR SELECT
  USING (auth.uid() = author_id);

-- Policy: Users can create own posts
CREATE POLICY "Users can create own posts"
  ON public.posts
  FOR INSERT
  WITH CHECK (auth.uid() = author_id);

-- Policy: Users can update own posts
CREATE POLICY "Users can update own posts"
  ON public.posts
  FOR UPDATE
  USING (auth.uid() = author_id)
  WITH CHECK (auth.uid() = author_id);

-- Policy: Users can delete own posts
CREATE POLICY "Users can delete own posts"
  ON public.posts
  FOR DELETE
  USING (auth.uid() = author_id);
```

### Pattern 4: Creating Indexes for Performance

```sql
-- Migration: add_posts_indexes

-- Index for filtering by author
CREATE INDEX posts_author_id_idx ON public.posts (author_id);

-- Index for filtering by published status
CREATE INDEX posts_published_idx ON public.posts (published) WHERE published = true;

-- Composite index for common query pattern
CREATE INDEX posts_author_created_idx ON public.posts (author_id, created_at DESC);

-- GIN index for full-text search (if using tsvector)
CREATE INDEX posts_search_idx ON public.posts USING GIN (search_vector);
```

### Pattern 5: Creating Foreign Keys

```sql
-- Migration: add_posts_foreign_keys

-- Foreign key to users table
ALTER TABLE public.posts
  ADD CONSTRAINT posts_author_id_fkey
  FOREIGN KEY (author_id)
  REFERENCES public.users (id)
  ON DELETE CASCADE;

-- Foreign key to categories table
ALTER TABLE public.posts
  ADD CONSTRAINT posts_category_id_fkey
  FOREIGN KEY (category_id)
  REFERENCES public.categories (id)
  ON DELETE SET NULL;
```

### Pattern 6: Backfilling Data

```sql
-- Migration: backfill_user_roles

-- Add new column
ALTER TABLE public.users
  ADD COLUMN role TEXT DEFAULT 'user';

-- Backfill existing users
UPDATE public.users
  SET role = 'admin'
  WHERE email IN (
    'admin@example.com',
    'superadmin@example.com'
  );

-- Add constraint after backfill
ALTER TABLE public.users
  ADD CONSTRAINT users_role_check
  CHECK (role IN ('user', 'admin', 'moderator'));
```

### Pattern 7: Enabling Extensions

```sql
-- Migration: enable_pgvector

-- Enable pgvector extension for vector similarity search
CREATE EXTENSION IF NOT EXISTS vector;

-- Add vector column to posts
ALTER TABLE public.posts
  ADD COLUMN embedding vector(1536);

-- Create HNSW index for fast similarity search
CREATE INDEX posts_embedding_idx ON public.posts
  USING hnsw (embedding vector_cosine_ops);

COMMENT ON COLUMN public.posts.embedding IS 'OpenAI text-embedding-3-small vector (1536 dimensions)';
```

## Rollback Strategies

### Automatic Rollback (Failed Migration)

If a migration fails, Vaultbrix automatically rolls back:

```bash
vaultbrix db push

# Output:
# Applying migration: 20260209143215_broken_migration.sql
# Error: column "email" already exists
# Rolling back migration...
# Rollback complete. Database unchanged.
```

### Manual Rollback (Local Development)

Reset database to clean state:

```bash
# Reset to initial state (drops all data)
vaultbrix db reset

# Reset to specific migration
vaultbrix db reset --to 20260208120000

# Reapply migrations
vaultbrix db push
```

### Production Rollback (Restore from Backup)

For production, use Point-in-Time Recovery (see doc #14):

```bash
# Create restore point before migration
vaultbrix db backup create pre-migration-20260209

# If migration causes issues, restore
vaultbrix db restore pre-migration-20260209
```

### Down Migrations (Advanced)

Create reversible migrations with down scripts:

```sql
-- Migration: add_users_table (up)
CREATE TABLE public.users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL
);
```

```sql
-- Migration: add_users_table (down)
DROP TABLE IF EXISTS public.users;
```

Apply down migration:

```bash
vaultbrix db migrate down 20260209143215_add_users_table
```

## Multi-Tenant Migrations

For projects with schema-based tenants:

### Automatic Tenant Schema Propagation

```bash
# Apply migration to all tenant schemas
vaultbrix db push --tenants all

# Output:
# Validating migration in test schema...
# ✓ Validation passed
# Applying to tenant schemas...
# ✓ tenant_abc123 (1/50)
# ✓ tenant_def456 (2/50)
# ...
# ✓ All 50 tenant schemas updated
```

### Per-Tenant Migration Failures

If a tenant migration fails:

```bash
# Output:
# Applying to tenant schemas...
# ✓ tenant_abc123 (1/50)
# ✗ tenant_def456 (2/50) - Error: constraint violation
# Rolling back all tenant schemas...
# ✓ Rollback complete

# Fix data issue in failing tenant
vaultbrix db shell --tenant tenant_def456

# Retry migration
vaultbrix db push --tenants all
```

### Tenant-Specific Migrations

Apply migration to single tenant:

```bash
vaultbrix db push --tenant tenant_abc123
```

## Snipara Synchronization

### Automatic Sync After Migration

After each migration, Vaultbrix updates Snipara:

```bash
vaultbrix db push

# Output:
# Migration applied successfully
# Synchronizing with Snipara...
# ✓ Introspected 15 tables
# ✓ Indexed 87 columns
# ✓ Mapped 23 foreign keys
# ✓ Parsed 15 RLS policies
# Snipara context updated
```

### Manual Sync (After Bulk Changes)

```bash
# Force full schema sync
vaultbrix snipara sync

# Output:
# Synchronizing schema with Snipara...
# ✓ Tables: 15
# ✓ Columns: 87
# ✓ Indexes: 34
# ✓ RLS Policies: 15
# ✓ Context compression: 94.2% (500KB → 29KB)
```

### Query Snipara for Schema Awareness

Verify AI agents see updated schema:

```bash
vaultbrix snipara query "What columns exist in the users table?"

# Output:
# The users table has these columns:
# - id (UUID, primary key)
# - email (TEXT, unique, required for auth)
# - full_name (TEXT, display name for user profile)
# - avatar_url (TEXT)
# - created_at (TIMESTAMPTZ)
# - updated_at (TIMESTAMPTZ)
```

## Migration Best Practices

### 1. Always Add Comments

Comments improve Snipara context quality:

```sql
COMMENT ON TABLE public.orders IS 'Customer orders with payment status';
COMMENT ON COLUMN public.orders.total IS 'Order total in cents (USD)';
```

### 2. Use Transactions

Wrap migrations in transactions (automatic for single file):

```sql
BEGIN;

CREATE TABLE public.products (...);
CREATE INDEX products_name_idx ON public.products (name);
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

COMMIT;
```

### 3. Test RLS Policies

Always test policies before deploying:

```sql
-- Test as authenticated user
SET ROLE authenticated;
SET request.jwt.claims.sub TO 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';

SELECT * FROM users; -- Should only see own user

RESET ROLE;
```

### 4. Add Indexes for Foreign Keys

PostgreSQL doesn't auto-index foreign keys:

```sql
-- Add foreign key
ALTER TABLE posts ADD CONSTRAINT posts_author_id_fkey
  FOREIGN KEY (author_id) REFERENCES users (id);

-- Add index for foreign key (required for performance)
CREATE INDEX posts_author_id_idx ON posts (author_id);
```

### 5. Use Enums for Constrained Values

```sql
-- Create enum type
CREATE TYPE user_role AS ENUM ('user', 'admin', 'moderator');

-- Use in table
ALTER TABLE users ADD COLUMN role user_role DEFAULT 'user';
```

### 6. Validate Constraints Before Enforcing

```sql
-- Check for invalid data
SELECT * FROM users WHERE email IS NULL;

-- If found, fix data first
UPDATE users SET email = 'unknown@example.com' WHERE email IS NULL;

-- Now safe to add constraint
ALTER TABLE users ALTER COLUMN email SET NOT NULL;
```

## Migration Validation

Vaultbrix validates migrations before applying:

### Breaking Change Detection

```bash
vaultbrix db push

# Output:
# ⚠ Warning: Breaking changes detected
#
# The following operations may break existing queries:
# - DROP COLUMN users.full_name
# - RENAME COLUMN posts.title TO post_title
#
# Affected queries (estimated):
# - 15 PostgREST endpoints
# - 7 RLS policies
# - 3 functions
#
# Continue? [y/N]
```

### RLS Policy Verification

```bash
vaultbrix db push

# Output:
# ⚠ Warning: RLS not enabled
#
# The following tables have RLS disabled:
# - public.user_secrets
#
# This may expose sensitive data via PostgREST.
# Enable RLS with:
#   ALTER TABLE public.user_secrets ENABLE ROW LEVEL SECURITY;
#
# Continue? [y/N]
```

### Index Recommendations

```bash
vaultbrix db push

# Output:
# ℹ Recommendation: Add indexes
#
# The following foreign keys should have indexes:
# - posts.author_id (references users.id)
# - comments.post_id (references posts.id)
#
# Add with:
#   CREATE INDEX posts_author_id_idx ON posts (author_id);
#   CREATE INDEX comments_post_id_idx ON comments (post_id);
```

## Advanced: Programmatic Migrations

For complex data transformations, use procedural code:

```sql
-- Migration: normalize_user_emails

DO $$
DECLARE
  user_record RECORD;
BEGIN
  FOR user_record IN SELECT id, email FROM users LOOP
    UPDATE users
      SET email = LOWER(TRIM(user_record.email))
      WHERE id = user_record.id;
  END LOOP;
END $$;

-- Now safe to add unique constraint
ALTER TABLE users ADD CONSTRAINT users_email_unique UNIQUE (email);
```

## CI/CD Integration

### GitHub Actions

```yaml
# .github/workflows/migrate.yml
name: Database Migration

on:
  push:
    branches: [main]
    paths:
      - 'supabase/migrations/**'

jobs:
  migrate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3

      - name: Install Vaultbrix CLI
        run: npm install -g @vaultbrix/cli

      - name: Authenticate
        run: vaultbrix login --token ${{ secrets.VAULTBRIX_TOKEN }}

      - name: Migrate Staging
        run: |
          vaultbrix projects use staging-abc123
          vaultbrix db push

      - name: Run Tests
        run: npm run test:integration

      - name: Migrate Production
        if: success()
        run: |
          vaultbrix projects use production-abc123
          vaultbrix db push --create-backup
```

## Swiss Compliance Notes

### Data Type Restrictions

Avoid data types that may violate Swiss privacy laws:

```sql
-- ❌ Avoid storing IP addresses without consent
CREATE TABLE logs (
  ip_address INET -- Violates LPD Article 13 without explicit consent
);

-- ✅ Hash or anonymize
CREATE TABLE logs (
  ip_hash TEXT -- SHA-256 hash of IP address
);
```

### Audit Logging

Enable audit logging for schema changes (Business/Enterprise):

```sql
SELECT
  timestamp,
  migration_name,
  applied_by,
  schema_version
FROM _vaultbrix.migration_log
WHERE timestamp > NOW() - INTERVAL '30 days'
ORDER BY timestamp DESC;
```

## Summary

Vaultbrix migrations follow Supabase conventions with enhancements:
- Write SQL migrations in `supabase/migrations/`
- Test locally, apply to staging, deploy to production
- Automatic Snipara synchronization after each migration
- Validation catches breaking changes and missing RLS policies
- Multi-tenant migrations applied atomically
- PITR backups enable safe rollback

Migrations are the foundation of schema evolution. Write them carefully, test thoroughly, and document them well for AI agents and future developers.
