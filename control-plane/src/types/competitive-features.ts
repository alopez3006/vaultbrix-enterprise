/**
 * Vaultbrix Competitive Features - TypeScript Types
 * ================================================
 * Types for Features 1-8: Branching, Preview Envs, Scale-to-Zero,
 * Schema Diff, PITR, Declarative Schema, Backup/Restore, Migrations
 */

// =============================================================================
// Feature 1: Database Branching
// =============================================================================

export type BranchStatus = 'creating' | 'ready' | 'merging' | 'resetting' | 'deleted';

export interface Branch {
  id: string;
  tenant_id: string;
  name: string;
  parent_branch_id: string | null;
  source_snapshot_at: Date | null;
  schema_name: string;
  status: BranchStatus;
  // CI/CD integration
  git_ref: string | null;
  pr_number: number | null;
  auto_delete: boolean;
  ttl_hours: number | null;
  // Timestamps
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
  metadata: Record<string, unknown>;
}

export interface CreateBranchInput {
  name: string;
  parent_branch_id?: string;
  git_ref?: string;
  pr_number?: number;
  auto_delete?: boolean;
  ttl_hours?: number;
  include_data?: boolean;
  metadata?: Record<string, unknown>;
}

export interface MergeBranchInput {
  target_branch_id?: string; // Default: parent branch
  delete_after_merge?: boolean;
}

export interface BranchDiff {
  source_branch_id: string;
  target_branch_id: string | null;
  tables_added: string[];
  tables_removed: string[];
  tables_modified: TableModification[];
  warnings: DiffWarning[];
}

export interface TableModification {
  table_name: string;
  columns_added: ColumnInfo[];
  columns_removed: string[];
  columns_modified: ColumnModification[];
  indexes_changed: IndexChange[];
}

export interface ColumnInfo {
  name: string;
  type: string;
  nullable: boolean;
  default_value?: string;
}

export interface ColumnModification {
  column_name: string;
  old_type?: string;
  new_type?: string;
  old_nullable?: boolean;
  new_nullable?: boolean;
  old_default?: string;
  new_default?: string;
}

export interface IndexChange {
  index_name: string;
  action: 'added' | 'removed' | 'modified';
  columns?: string[];
  unique?: boolean;
}

export interface DiffWarning {
  severity: 'info' | 'warning' | 'error';
  message: string;
  table_name?: string;
  column_name?: string;
  suggestion?: string;
}

// =============================================================================
// Feature 2: Preview Environment Integrations
// =============================================================================

export type IntegrationProvider = 'github' | 'vercel' | 'cloudflare' | 'gitlab' | 'fly';
export type IntegrationStatus = 'active' | 'inactive' | 'error' | 'pending';

export interface Integration {
  id: string;
  tenant_id: string;
  provider: IntegrationProvider;
  external_id: string | null;
  external_account: string | null;
  config: IntegrationConfig;
  status: IntegrationStatus;
  last_sync_at: Date | null;
  error_message: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface IntegrationConfig {
  // GitHub specific
  installation_id?: number;
  repository?: string;
  default_branch?: string;
  auto_branch_on_pr?: boolean;
  auto_diff_comment?: boolean;
  // Vercel specific
  project_id?: string;
  team_id?: string;
  sync_env_vars?: boolean;
  // Generic
  webhook_secret?: string;
}

export interface GitHubWebhookPayload {
  action: string;
  pull_request?: {
    number: number;
    head: { ref: string; sha: string };
    base: { ref: string };
    state: string;
  };
  repository: {
    full_name: string;
  };
  installation?: {
    id: number;
  };
}

export interface VercelWebhookPayload {
  type: string;
  payload: {
    deployment?: {
      id: string;
      url: string;
      name: string;
      meta?: { gitBranch?: string };
    };
    project?: { id: string };
    team?: { id: string };
  };
}

// =============================================================================
// Feature 3: Scale-to-Zero
// =============================================================================

export interface TenantActivity {
  tenant_id: string;
  last_activity_at: Date;
  auto_pause_enabled: boolean;
  idle_timeout_minutes: number;
  wake_up_count: number;
}

export interface ActivityLog {
  tenant_id: string;
  period_start: Date;
  query_count: number;
  last_query_at: Date | null;
  connection_count: number;
  bytes_transferred: number;
}

export interface ActivityStats {
  tenant_id: string;
  total_queries_24h: number;
  total_queries_7d: number;
  avg_queries_per_hour: number;
  peak_hour: string;
  last_activity: Date | null;
  is_idle: boolean;
  idle_duration_minutes: number | null;
}

export interface ScaleToZeroConfig {
  enabled: boolean;
  idle_timeout_minutes: number;
  wake_timeout_seconds: number;
  min_uptime_minutes?: number;
}

// =============================================================================
// Feature 4: Schema Diff
// =============================================================================

export interface SchemaDiff {
  id: string;
  source_branch_id: string | null;
  target_branch_id: string | null;
  tenant_id: string;
  diff_json: BranchDiff;
  diff_markdown: string | null;
  // Stats
  tables_added: number;
  tables_removed: number;
  tables_modified: number;
  columns_added: number;
  columns_removed: number;
  columns_modified: number;
  indexes_changed: number;
  // Warnings
  breaking_changes: BreakingChange[];
  warnings: DiffWarning[];
  // GitHub
  pr_number: number | null;
  pr_comment_id: number | null;
  created_at: Date;
}

export interface BreakingChange {
  type: 'column_removed' | 'type_changed' | 'not_null_added' | 'table_removed' | 'index_removed';
  table_name: string;
  column_name?: string;
  description: string;
  migration_required: boolean;
}

// =============================================================================
// Feature 5: Point-in-Time Recovery (PITR)
// =============================================================================

export type RecoveryPointType = 'auto' | 'manual' | 'pre_migration' | 'pre_merge';

export interface RecoveryPoint {
  id: string;
  tenant_id: string;
  name: string | null;
  description: string | null;
  timestamp: Date;
  wal_position: string | null;
  type: RecoveryPointType;
  created_at: Date;
  expires_at: Date | null;
  metadata: Record<string, unknown>;
}

export interface CreateRecoveryPointInput {
  name?: string;
  description?: string;
  type?: RecoveryPointType;
  expires_in_hours?: number;
}

export interface RestoreOptions {
  target_time?: Date;
  recovery_point_id?: string;
  create_branch?: boolean;
  branch_name?: string;
  tables?: string[]; // Restore specific tables only
}

export interface RestoreResult {
  branch_id: string;
  branch_name: string;
  schema_name: string;
  restored_to: Date;
  tables_restored: number;
  duration_ms: number;
}

// =============================================================================
// Feature 6: Declarative Schema Management
// =============================================================================

export interface SchemaDefinition {
  id: string;
  tenant_id: string;
  branch_id: string | null;
  version: string;
  yaml_content: string;
  yaml_hash: string;
  is_valid: boolean;
  validation_errors: ValidationError[];
  applied_at: Date | null;
  applied_by: string | null;
  previous_version_id: string | null;
  created_at: Date;
}

export interface ValidationError {
  path: string;
  message: string;
  severity: 'error' | 'warning';
}

export interface DeclarativeSchema {
  version: string;
  schema: {
    tables: Record<string, TableDefinition>;
    enums?: Record<string, string[]>;
    extensions?: string[];
  };
}

export interface TableDefinition {
  columns: Record<string, ColumnDefinition>;
  indexes?: IndexDefinition[];
  rls?: RLSConfig;
  constraints?: ConstraintDefinition[];
}

export interface ColumnDefinition {
  type: string;
  primary_key?: boolean;
  unique?: boolean;
  not_null?: boolean;
  default?: string;
  references?: string; // e.g., "users(id)"
  on_delete?: 'cascade' | 'set null' | 'restrict';
}

export interface IndexDefinition {
  columns: string[];
  unique?: boolean;
  where?: string; // Partial index condition
}

export interface RLSConfig {
  enabled: boolean;
  policies?: PolicyDefinition[];
}

export interface PolicyDefinition {
  name: string;
  for: 'ALL' | 'SELECT' | 'INSERT' | 'UPDATE' | 'DELETE';
  using?: string;
  with_check?: string;
  roles?: string[];
}

export interface ConstraintDefinition {
  name: string;
  type: 'check' | 'unique' | 'foreign_key';
  expression?: string;
  columns?: string[];
  references?: string;
}

export interface SchemaMigration {
  up: string; // SQL to apply
  down: string; // SQL to rollback
  description: string;
  breaking: boolean;
}

// =============================================================================
// Feature 7: Backup/Restore
// =============================================================================

export type BackupType = 'manual' | 'scheduled' | 'continuous' | 'pre_migration';
export type BackupStatus = 'in_progress' | 'completed' | 'failed' | 'expired' | 'deleted';
export type StorageBackend = 's3' | 'local' | 'exoscale_sos';
export type ScheduleType = 'hourly' | 'daily' | 'weekly' | 'custom';

export interface Backup {
  id: string;
  tenant_id: string;
  branch_id: string | null;
  backup_type: BackupType;
  storage_backend: StorageBackend;
  storage_path: string;
  size_bytes: number | null;
  compressed_size_bytes: number | null;
  compression_ratio: number | null;
  status: BackupStatus;
  started_at: Date;
  completed_at: Date | null;
  wal_start_position: string | null;
  wal_end_position: string | null;
  retention_until: Date | null;
  checksum: string | null;
  verified_at: Date | null;
  restore_tested: boolean;
  encrypted: boolean;
  encryption_key_id: string | null;
  error_message: string | null;
  metadata: Record<string, unknown>;
  created_at: Date;
}

export interface CreateBackupInput {
  backup_type?: BackupType;
  branch_id?: string;
  include_tables?: string[];
  exclude_tables?: string[];
  retention_hours?: number;
  compress?: boolean;
  encrypt?: boolean;
}

export interface BackupSchedule {
  id: string;
  tenant_id: string;
  schedule_type: ScheduleType;
  cron_expression: string | null;
  retention_hours: number;
  enabled: boolean;
  last_run_at: Date | null;
  next_run_at: Date | null;
  last_backup_id: string | null;
  consecutive_failures: number;
  last_error: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface UpdateScheduleInput {
  schedule_type?: ScheduleType;
  cron_expression?: string;
  retention_hours?: number;
  enabled?: boolean;
}

export interface BackupRetentionPolicy {
  plan: 'free' | 'pro' | 'enterprise';
  max_retention_hours: number;
  max_backups: number;
  continuous_backup: boolean;
  download_enabled: boolean;
}

// Plan-based retention policies
export const BACKUP_RETENTION: Record<string, BackupRetentionPolicy> = {
  free: {
    plan: 'free',
    max_retention_hours: 12,
    max_backups: 1,
    continuous_backup: false,
    download_enabled: false,
  },
  pro: {
    plan: 'pro',
    max_retention_hours: 168, // 7 days
    max_backups: 10,
    continuous_backup: true,
    download_enabled: true,
  },
  enterprise: {
    plan: 'enterprise',
    max_retention_hours: 720, // 30 days
    max_backups: -1, // Unlimited
    continuous_backup: true,
    download_enabled: true,
  },
};

// =============================================================================
// Feature 8: Migration Automation
// =============================================================================

export type MigrationProvider =
  | 'neon'
  | 'supabase'
  | 'planetscale'
  | 'aws_rds'
  | 'railway'
  | 'render'
  | 'heroku'
  | 'generic_postgres'
  | 'generic_mysql';

export type MigrationStatus =
  | 'pending'
  | 'analyzing'
  | 'migrating'
  | 'verifying'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface Migration {
  id: string;
  tenant_id: string;
  source_provider: MigrationProvider;
  source_connection_encrypted: string;
  source_version: string | null;
  // Options
  include_schema: boolean;
  include_data: boolean;
  include_auth: boolean;
  include_storage: boolean;
  include_rls: boolean;
  // Progress
  status: MigrationStatus;
  progress_percent: number;
  tables_total: number | null;
  tables_migrated: number;
  rows_total: number | null;
  rows_migrated: number;
  // Timing
  started_at: Date | null;
  completed_at: Date | null;
  // Errors
  errors: MigrationError[];
  warnings: MigrationWarning[];
  // Metadata
  metadata: Record<string, unknown>;
  created_at: Date;
  updated_at: Date;
}

export interface MigrationError {
  table?: string;
  row?: number;
  message: string;
  code?: string;
  recoverable: boolean;
}

export interface MigrationWarning {
  type: 'data_truncation' | 'type_conversion' | 'unsupported_feature' | 'rls_skipped' | 'permissions' | 'excluded_schemas';
  table?: string;
  column?: string;
  message: string;
}

export interface MigrationLog {
  id: string;
  migration_id: string;
  level: 'debug' | 'info' | 'warn' | 'error';
  message: string;
  table_name: string | null;
  details: Record<string, unknown>;
  created_at: Date;
}

export interface AnalyzeSourceInput {
  provider: MigrationProvider;
  connection_string: string;
}

export interface SourceAnalysis {
  provider: MigrationProvider;
  version: string;
  database_size_bytes: number;
  tables: TableAnalysis[];
  estimated_time_minutes: number;
  features_detected: string[];
  warnings: MigrationWarning[];
}

export interface TableAnalysis {
  name: string;
  schema: string;
  row_count: number;
  size_bytes: number;
  columns: number;
  indexes: number;
  has_foreign_keys: boolean;
  has_triggers: boolean;
}

export interface StartMigrationInput {
  provider: MigrationProvider;
  connection_string: string;
  options?: {
    include_auth?: boolean;
    include_storage?: boolean;
    include_rls?: boolean;
    tables?: string[]; // Specific tables to migrate
    exclude_tables?: string[];
  };
}

// Provider-specific features
export interface NeonMigrationFeatures {
  branches: boolean;
  roles: boolean;
  extensions: string[];
}

export interface SupabaseMigrationFeatures {
  auth_users: boolean;
  storage_objects: boolean;
  edge_functions: boolean;
  rls_policies: boolean;
  vault_secrets: boolean;
}

export interface PlanetScaleMigrationFeatures {
  branches: boolean;
  mysql_version: string;
  vitess_sharding: boolean;
}
