# Database Branching (Dev, Preview, Production)

Database branching creates isolated copies of your production database for development and preview environments. Each branch has its own database, migrations, and API endpoints, allowing safe experimentation without affecting production data.

## Short Answer

Database branches are isolated database instances that share the same schema but have separate data. Use them to test migrations, develop features, and preview changes before production deployment. Branches are available on Pro tier and above.

## Supabase-Compatible Behavior

If you have used Supabase branching, the workflow is identical:
- Create branches with `supabase branches create`
- Each branch gets a unique project ref and API URL
- Migrations applied to branches independently
- Merge schema changes from branch to production
- Branches inherit schema from production at creation time

Vaultbrix maintains full compatibility with Supabase branching commands and workflows.

## Vaultbrix-Specific Enhancements

### Swiss Data Residency for Branches

All branches (dev, preview, production) are hosted in Swiss datacenters:
- Same legal protections as production (Swiss LPD, GDPR)
- No cross-border data transfer
- Branches subject to same encryption standards
- Audit trails for branch creation/deletion (Business/Enterprise)

### Automatic Snipara Branch Contexts

Each branch gets its own Snipara context:
- Schema changes in branches don't affect production context
- AI agents can query branch-specific schema via MCP
- Context compression optimized per branch
- Branch contexts merge into production on merge

### Preview Deployments with Vercel/Netlify

Vaultbrix branches integrate with preview deployments:
- Each pull request gets a preview branch
- Frontend preview environment connects to preview database
- Automatic cleanup when PR is closed
- Environment variables auto-configured

## Branch Types

| Branch Type | Use Case | Lifespan | Data |
|-------------|----------|----------|------|
| **Development** | Local feature development | Long-lived (weeks/months) | Seed data or empty |
| **Preview** | PR review, staging | Short-lived (days) | Copy of production or seed data |
| **Production** | Live application | Permanent | Real user data |

## Creating Branches

### Create Development Branch

```bash
# Create long-lived development branch
vaultbrix branches create development

# Output:
# Creating branch: development
# ✓ Database provisioned (PostgreSQL 17)
# ✓ Schema migrated (15 migrations applied)
# ✓ Snipara context initialized
#
# Branch Details:
# Name: development
# Project Ref: dev-abc123
# API URL: https://dev-abc123.vaultbrix.com
# Anon Key: eyJhbGci...
# Service Role Key: eyJhbGci... (use securely)
#
# Connect:
# export VAULTBRIX_URL="https://dev-abc123.vaultbrix.com"
# export VAULTBRIX_ANON_KEY="eyJhbGci..."
```

### Create Preview Branch from Pull Request

```bash
# Create preview branch from PR
vaultbrix branches create preview-pr-42 \
  --base production \
  --copy-data

# Output:
# Creating preview branch: preview-pr-42
# ✓ Forked from: production
# ✓ Copied schema (15 tables)
# ✓ Copying data... (this may take several minutes)
# ✓ Data copied (500 MB, 10,000 rows)
# ✓ Snipara context cloned
#
# Preview Branch Ready:
# Project Ref: preview-pr-42-abc123
# API URL: https://preview-pr-42-abc123.vaultbrix.com
# Expires: 7 days (auto-delete)
```

### Create Branch with Seed Data Only

```bash
# Create branch without production data
vaultbrix branches create testing \
  --base production \
  --seed-only

# Output:
# Creating branch: testing
# ✓ Schema migrated (15 migrations)
# ✓ Seed data applied (supabase/seeds/*.sql)
# ✓ No production data copied
```

## Branch Configuration

### Set Branch Retention

```bash
# Set branch to auto-delete after 7 days
vaultbrix branches update preview-pr-42 \
  --retention 7d

# Set branch to never auto-delete (long-lived)
vaultbrix branches update development \
  --retention never
```

### Configure Data Copy Behavior

```bash
# Create branch with schema only (no data)
vaultbrix branches create staging \
  --base production \
  --schema-only

# Create branch with partial data (last 30 days)
vaultbrix branches create recent-testing \
  --base production \
  --copy-data \
  --data-filter "created_at > NOW() - INTERVAL '30 days'"

# Create branch with anonymized data (Business/Enterprise)
vaultbrix branches create compliance-test \
  --base production \
  --copy-data \
  --anonymize
```

## Working with Branches

### List Branches

```bash
vaultbrix branches list

# Output:
# Branches for project: my-app
#
# NAME               STATUS    CREATED       EXPIRES    PROJECT_REF
# production         active    2025-12-01    never      prod-abc123
# development        active    2026-01-15    never      dev-abc123
# preview-pr-42      active    2026-02-09    7 days     preview-pr-42-abc123
# preview-pr-38      expired   2026-02-02    deleted    -
```

### Switch Branch Context

```bash
# Switch to development branch
vaultbrix branches use development

# Output:
# Switched to branch: development
# Project Ref: dev-abc123
# API URL: https://dev-abc123.vaultbrix.com

# Now all commands target development branch
vaultbrix db push  # Applies migrations to development
vaultbrix db shell # Opens development database
```

### Get Branch Details

```bash
vaultbrix branches info development

# Output:
# Branch: development
# Project Ref: dev-abc123
# Status: active
# Created: 2026-01-15 10:23:45 UTC
# Base Branch: production
# Schema Version: 20260209143215 (15 migrations)
# Storage Used: 2.3 GB
# Retention: never
#
# API Endpoints:
# REST: https://dev-abc123.vaultbrix.com/rest/v1
# Auth: https://dev-abc123.vaultbrix.com/auth/v1
# Realtime: wss://dev-abc123.vaultbrix.com/realtime/v1
# Storage: https://dev-abc123.vaultbrix.com/storage/v1
#
# Snipara:
# MCP Endpoint: https://api.snipara.com/mcp/dev-abc123
# Context Tokens: 28,500
```

## Migration Workflows

### Develop Migration in Branch

```bash
# Switch to development branch
vaultbrix branches use development

# Create new migration
vaultbrix db migration create add_comments_table

# Edit migration file
# supabase/migrations/20260209143215_add_comments_table.sql

# Apply to development branch
vaultbrix db push

# Output:
# Applying migration to branch: development
# ✓ Migration applied: 20260209143215_add_comments_table.sql
# ✓ Snipara context updated
```

### Test Migration with Seed Data

```bash
# Reset branch to clean state
vaultbrix db reset

# Reapply all migrations
vaultbrix db push

# Apply seed data
vaultbrix db seed apply

# Verify migration
vaultbrix db shell

> \d comments
> SELECT * FROM comments;
```

### Merge Migration to Production

After testing in development branch:

```bash
# Switch to production branch
vaultbrix branches use production

# Apply same migration to production
vaultbrix db push --create-backup

# Output:
# Creating backup checkpoint...
# Backup: backup_20260209_143215
# Applying migration to branch: production
# ✓ Migration applied: 20260209143215_add_comments_table.sql
# ✓ Snipara context updated
```

Alternatively, use branch merge:

```bash
# Merge schema changes from development to production
vaultbrix branches merge development production \
  --schema-only \
  --create-backup

# Output:
# Creating backup of production...
# Comparing schemas...
# New migrations in development:
#   - 20260209143215_add_comments_table.sql
# Applying to production...
# ✓ Migration applied
# ✓ Snipara context updated
```

## Preview Deployments

### Integrate with GitHub Actions

```yaml
# .github/workflows/preview.yml
name: Preview Deployment

on:
  pull_request:
    types: [opened, synchronize]

jobs:
  deploy-preview:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3

      - name: Install Vaultbrix CLI
        run: npm install -g @vaultbrix/cli

      - name: Authenticate
        run: vaultbrix login --token ${{ secrets.VAULTBRIX_TOKEN }}

      - name: Create Preview Branch
        id: branch
        run: |
          BRANCH_NAME="preview-pr-${{ github.event.pull_request.number }}"
          vaultbrix branches create $BRANCH_NAME \
            --base production \
            --seed-only \
            --retention 7d

          # Export branch URL for frontend deployment
          BRANCH_URL=$(vaultbrix branches info $BRANCH_NAME --json | jq -r '.url')
          echo "BRANCH_URL=$BRANCH_URL" >> $GITHUB_OUTPUT

      - name: Deploy Frontend to Vercel
        uses: amondnet/vercel-action@v20
        with:
          vercel-token: ${{ secrets.VERCEL_TOKEN }}
          vercel-org-id: ${{ secrets.VERCEL_ORG_ID }}
          vercel-project-id: ${{ secrets.VERCEL_PROJECT_ID }}
        env:
          NEXT_PUBLIC_VAULTBRIX_URL: ${{ steps.branch.outputs.BRANCH_URL }}

      - name: Comment on PR
        uses: actions/github-script@v6
        with:
          script: |
            github.rest.issues.createComment({
              issue_number: context.issue.number,
              owner: context.repo.owner,
              repo: context.repo.repo,
              body: '✅ Preview deployed!\n\n' +
                    `Frontend: https://preview-pr-${{ github.event.pull_request.number }}.vercel.app\n` +
                    `Database: ${{ steps.branch.outputs.BRANCH_URL }}`
            })
```

### Cleanup on PR Close

```yaml
# .github/workflows/cleanup-preview.yml
name: Cleanup Preview

on:
  pull_request:
    types: [closed]

jobs:
  cleanup:
    runs-on: ubuntu-latest
    steps:
      - name: Install Vaultbrix CLI
        run: npm install -g @vaultbrix/cli

      - name: Authenticate
        run: vaultbrix login --token ${{ secrets.VAULTBRIX_TOKEN }}

      - name: Delete Preview Branch
        run: |
          BRANCH_NAME="preview-pr-${{ github.event.pull_request.number }}"
          vaultbrix branches delete $BRANCH_NAME --force
```

## Branch Merge Strategies

### Schema-Only Merge (Recommended)

Merge schema changes without data:

```bash
vaultbrix branches merge development production \
  --schema-only \
  --create-backup

# Output:
# Comparing schemas...
# Changes to merge:
#   New tables: comments (4 columns)
#   New indexes: comments_post_id_idx
#   New policies: 2 RLS policies
#
# Creating backup of production...
# Applying schema changes...
# ✓ Merged successfully
```

### Data Merge (Dangerous - Use with Caution)

Merge specific data from branch to production:

```bash
# Merge new seed data from development
vaultbrix branches merge development production \
  --data \
  --tables categories,tags \
  --create-backup

# Output:
# ⚠ Warning: This will modify production data
# Tables to merge: categories, tags
# Strategy: INSERT (skip duplicates)
#
# Continue? [y/N] y
#
# Creating backup...
# Merging data...
# ✓ Inserted 15 rows into categories
# ✓ Inserted 42 rows into tags
```

### Destructive Merge (Reset Production to Branch State)

Replace production with branch state (rarely needed):

```bash
# ⚠ DANGEROUS: Replace production with staging
vaultbrix branches merge staging production \
  --replace \
  --create-backup

# Output:
# ⚠ WARNING: This will DELETE all production data and replace with staging
#
# Type "REPLACE PRODUCTION" to confirm: REPLACE PRODUCTION
#
# Creating backup...
# Dropping production schema...
# Copying staging schema...
# Copying staging data...
# ✓ Production replaced with staging
```

## Environment Variables

### Development Branch

```bash
# .env.development
VAULTBRIX_URL=https://dev-abc123.vaultbrix.com
VAULTBRIX_ANON_KEY=eyJhbGci...
VAULTBRIX_SERVICE_ROLE_KEY=eyJhbGci...
```

### Preview Branch (Vercel)

```bash
# Vercel environment variables (per preview deployment)
NEXT_PUBLIC_VAULTBRIX_URL=https://preview-pr-42-abc123.vaultbrix.com
NEXT_PUBLIC_VAULTBRIX_ANON_KEY=eyJhbGci...
```

### Production Branch

```bash
# .env.production
VAULTBRIX_URL=https://prod-abc123.vaultbrix.com
VAULTBRIX_ANON_KEY=eyJhbGci...
VAULTBRIX_SERVICE_ROLE_KEY=eyJhbGci...
```

## Branch Costs

### Pricing by Tier

| Tier | Branches Included | Additional Branches | Cost per Branch |
|------|-------------------|---------------------|-----------------|
| Free | 0 | Not available | - |
| Starter | 0 | Not available | - |
| Pro | 3 branches | Yes | €15/month per branch |
| Business | 10 branches | Yes | €10/month per branch |
| Enterprise | Unlimited | - | Included |

### Branch Cost Calculation

Branches consume:
- Compute resources (same as main database)
- Storage (schema + data copied)
- Backup storage (if PITR enabled)

**Example:**
- Production database: €79/month (Pro tier)
- 1 development branch: €79/month (Pro tier) + €15/month (branch cost) = €94/month
- 2 preview branches (7-day retention): €15/month × 2 = €30/month
- **Total: €94 + €30 = €124/month**

### Branch Storage Limits

Branches share storage quota with production:

| Tier | Total Storage | Shared Across |
|------|---------------|---------------|
| Pro | 20 GB | Production + all branches |
| Business | 100 GB | Production + all branches |
| Enterprise | Custom | Custom |

**Example:**
- Pro tier: 20 GB total storage
- Production uses 12 GB
- Available for branches: 8 GB
- Can create ~2 branches with 4 GB each

## Branch Monitoring

### Branch Status

```bash
vaultbrix branches status

# Output:
# Branch Health Status
#
# BRANCH         STATUS    CPU    MEMORY    STORAGE    QUERIES/SEC
# production     healthy   45%    2.1 GB    12 GB      150
# development    healthy   12%    512 MB    2.3 GB     5
# preview-pr-42  healthy   8%     256 MB    1.8 GB     2
```

### Branch Usage

```bash
vaultbrix branches usage --month 2026-02

# Output:
# Branch Usage (February 2026)
#
# BRANCH         COMPUTE HOURS    STORAGE AVG    COST
# production     720h             12 GB          €79.00
# development    720h             2.3 GB         €15.00
# preview-pr-42  168h (7 days)    1.8 GB         €3.50
#
# Total: €97.50
```

## Advanced: Branch Policies (Business/Enterprise)

### Auto-Delete Stale Branches

```yaml
# branch-policies.yml
policies:
  - name: "Delete stale preview branches"
    match:
      name_pattern: "preview-pr-*"
    conditions:
      - age_days: 7
      - no_activity_days: 3
    action: delete

  - name: "Delete branches from closed PRs"
    match:
      name_pattern: "preview-pr-*"
    conditions:
      - github_pr_status: closed
    action: delete
```

Apply policies:

```bash
vaultbrix branches apply-policies branch-policies.yml
```

### Branch Access Control

Restrict branch access to specific users (Business/Enterprise):

```bash
# Grant user access to development branch
vaultbrix branches grant development \
  --user alice@example.com \
  --role developer

# Revoke access
vaultbrix branches revoke development \
  --user alice@example.com
```

## Best Practices

### 1. Use Branches for All Schema Changes

Never apply untested migrations to production:

```
Development Branch → Test migrations → Preview Branch → Test with frontend → Production
```

### 2. Keep Branches Short-Lived

Long-lived branches diverge from production:
- Development branch: OK for weeks/months
- Preview branches: Delete after 7 days
- Feature branches: Delete after merge

### 3. Seed Data Instead of Copying Production

Copying production data to branches:
- Increases costs (storage)
- Slows branch creation
- May violate privacy laws (GDPR)

Use seed data:
```sql
-- supabase/seeds/test_data.sql
INSERT INTO users (email, full_name) VALUES
  ('test1@example.com', 'Test User 1'),
  ('test2@example.com', 'Test User 2');
```

### 4. Automate Preview Branches

Use CI/CD to create preview branches automatically:
- One preview branch per pull request
- Auto-delete on PR close
- Link preview URL in PR comments

### 5. Monitor Branch Costs

Track branch spending:
```bash
vaultbrix branches usage --month 2026-02
```

Delete unused branches:
```bash
vaultbrix branches delete unused-feature-branch
```

## Troubleshooting

### Branch Creation Fails

```bash
vaultbrix branches create testing

# Error: Insufficient storage quota
# Production: 12 GB used
# Total quota: 20 GB (Pro tier)
# Available: 8 GB
# Required: 12 GB (full data copy)
#
# Solutions:
# 1. Use --schema-only flag (no data copy)
# 2. Use --seed-only flag (seed data only)
# 3. Upgrade to Business tier (100 GB quota)
# 4. Delete unused branches
```

**Fix:**
```bash
# Create branch without data
vaultbrix branches create testing --schema-only
```

### Branch Merge Conflicts

```bash
vaultbrix branches merge development production --schema-only

# Error: Schema conflict detected
#
# Conflict: Column "users.email" type mismatch
# Development: TEXT
# Production: VARCHAR(255)
#
# Resolution required. Cannot auto-merge.
```

**Fix:**
```bash
# Manually align schemas before merge
vaultbrix branches use production
vaultbrix db migration create align_user_email_type

# Edit migration: ALTER TABLE users ALTER COLUMN email TYPE TEXT;
vaultbrix db push

# Retry merge
vaultbrix branches merge development production --schema-only
```

### Preview Branch Not Deleted

```bash
# Force delete branch (even if data exists)
vaultbrix branches delete preview-pr-42 --force

# Output:
# ⚠ Warning: Branch has 1.8 GB of data
# Delete anyway? [y/N] y
# ✓ Branch deleted
```

## Summary

Database branching enables safe development workflows:
- Create isolated branches for features, testing, and previews
- Test migrations in branches before production
- Merge schema changes atomically
- Integrate with CI/CD for automated preview deployments
- Available on Pro tier and above (€15/month per branch)

Branches maintain Swiss data residency, Snipara context isolation, and full Supabase compatibility. Use them to develop confidently without risking production data.
