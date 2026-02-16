/**
 * Vaultbrix Management MCP - Validation Schemas
 * ==============================================
 * Zod schemas for all MCP tool inputs.
 */

import { z } from 'zod';

// ============================================================================
// Common Schemas
// ============================================================================

export const projectIdSchema = z.string().uuid('Invalid project ID format');
export const confirmSchema = z.boolean().optional().default(false);

// Dangerous operation confirmation
export const dangerousOperationSchema = z.object({
  confirm: z.literal(true, {
    errorMap: () => ({ message: 'You must set confirm: true to execute this dangerous operation' }),
  }),
});

// ============================================================================
// Project Schemas
// ============================================================================

export const listProjectsSchema = z.object({
  status: z.enum(['active', 'paused', 'deleted']).optional(),
});

export const getProjectSchema = z.object({
  project_id: projectIdSchema,
});

export const createProjectSchema = z.object({
  name: z.string().min(1).max(255),
  owner_email: z.string().email(),
  slug: z.string().regex(/^[a-z0-9-]+$/).min(3).max(63).optional(),
  plan: z.enum(['free', 'pro', 'enterprise']).optional().default('free'),
});

export const pauseProjectSchema = z.object({
  project_id: projectIdSchema,
  confirm: z.literal(true, {
    errorMap: () => ({ message: 'Confirm pause by setting confirm: true' }),
  }),
});

export const resumeProjectSchema = z.object({
  project_id: projectIdSchema,
});

export const deleteProjectSchema = z.object({
  project_id: projectIdSchema,
  drop_schema: z.boolean().optional().default(false),
  confirm: z.literal(true, {
    errorMap: () => ({ message: 'Confirm deletion by setting confirm: true. This is irreversible!' }),
  }),
});

// ============================================================================
// Database Schemas
// ============================================================================

export const executeSqlSchema = z.object({
  project_id: projectIdSchema,
  query: z.string().min(1).max(10000),
  params: z.array(z.unknown()).optional(),
});

export const executeSqlWriteSchema = z.object({
  project_id: projectIdSchema,
  query: z.string().min(1).max(10000),
  params: z.array(z.unknown()).optional(),
  confirm: z.boolean().optional().default(false),
});

export const listTablesSchema = z.object({
  project_id: projectIdSchema,
});

export const getTableSchemaSchema = z.object({
  project_id: projectIdSchema,
  table_name: z.string().min(1).max(63),
});

export const listMigrationsSchema = z.object({
  project_id: projectIdSchema,
});

export const createMigrationSchema = z.object({
  project_id: projectIdSchema,
  name: z.string().min(1).max(100).regex(/^[a-z0-9_]+$/, 'Migration name must be snake_case'),
  sql_up: z.string().min(1).max(50000),
  sql_down: z.string().max(50000).optional(),
  description: z.string().max(500).optional(),
});

export const rollbackMigrationSchema = z.object({
  project_id: projectIdSchema,
  migration_id: z.string(),
  confirm: z.literal(true, {
    errorMap: () => ({ message: 'Confirm rollback by setting confirm: true' }),
  }),
});

// ============================================================================
// Backup Schemas
// ============================================================================

export const listBackupsSchema = z.object({
  project_id: projectIdSchema,
  limit: z.number().int().min(1).max(100).optional().default(20),
});

export const createBackupSchema = z.object({
  project_id: projectIdSchema,
  label: z.string().max(100).optional(),
  type: z.enum(['full', 'incremental']).optional().default('full'),
});

export const restoreBackupSchema = z.object({
  project_id: projectIdSchema,
  backup_id: z.string().uuid(),
  confirm: z.literal(true, {
    errorMap: () => ({ message: 'Confirm restore by setting confirm: true. Current data will be overwritten!' }),
  }),
});

export const deleteBackupSchema = z.object({
  project_id: projectIdSchema,
  backup_id: z.string().uuid(),
  confirm: z.literal(true, {
    errorMap: () => ({ message: 'Confirm deletion by setting confirm: true' }),
  }),
});

export const getRecoveryPointsSchema = z.object({
  project_id: projectIdSchema,
  start_time: z.string().datetime().optional(),
  end_time: z.string().datetime().optional(),
});

export const restoreToPointSchema = z.object({
  project_id: projectIdSchema,
  target_time: z.string().datetime(),
  confirm: z.literal(true, {
    errorMap: () => ({ message: 'Confirm PITR by setting confirm: true. Current data will be overwritten!' }),
  }),
});

export const getBackupScheduleSchema = z.object({
  project_id: projectIdSchema,
});

export const updateBackupScheduleSchema = z.object({
  project_id: projectIdSchema,
  schedule_type: z.enum(['hourly', 'daily', 'weekly']),
  retention_days: z.number().int().min(1).max(365).optional(),
  enabled: z.boolean().optional(),
});

// ============================================================================
// Branch Schemas
// ============================================================================

export const listBranchesSchema = z.object({
  project_id: projectIdSchema,
});

export const getBranchSchema = z.object({
  project_id: projectIdSchema,
  branch_id: z.string().uuid(),
});

export const createBranchSchema = z.object({
  project_id: projectIdSchema,
  name: z.string().min(1).max(63).regex(/^[a-z0-9-]+$/, 'Branch name must be lowercase alphanumeric with dashes'),
  from_branch: z.string().uuid().optional(), // Optional: branch from specific branch instead of main
});

export const diffBranchSchema = z.object({
  project_id: projectIdSchema,
  branch_id: z.string().uuid(),
  compare_to: z.string().uuid().optional(), // Defaults to main if not specified
});

export const mergeBranchSchema = z.object({
  project_id: projectIdSchema,
  branch_id: z.string().uuid(),
  target_branch: z.string().uuid().optional(), // Defaults to main
  confirm: z.literal(true, {
    errorMap: () => ({ message: 'Confirm merge by setting confirm: true' }),
  }),
});

export const resetBranchSchema = z.object({
  project_id: projectIdSchema,
  branch_id: z.string().uuid(),
  confirm: z.literal(true, {
    errorMap: () => ({ message: 'Confirm reset by setting confirm: true. Branch data will be lost!' }),
  }),
});

export const deleteBranchSchema = z.object({
  project_id: projectIdSchema,
  branch_id: z.string().uuid(),
  confirm: z.literal(true, {
    errorMap: () => ({ message: 'Confirm deletion by setting confirm: true' }),
  }),
});

// ============================================================================
// User Schemas
// ============================================================================

export const listUsersSchema = z.object({
  project_id: projectIdSchema,
});

export const inviteUserSchema = z.object({
  project_id: projectIdSchema,
  email: z.string().email(),
  role: z.enum(['viewer', 'developer', 'admin']),
});

export const updateUserRoleSchema = z.object({
  project_id: projectIdSchema,
  user_id: z.string().uuid(),
  role: z.enum(['viewer', 'developer', 'admin']),
  confirm: z.literal(true, {
    errorMap: () => ({ message: 'Confirm role change by setting confirm: true' }),
  }),
});

export const removeUserSchema = z.object({
  project_id: projectIdSchema,
  user_id: z.string().uuid(),
  confirm: z.literal(true, {
    errorMap: () => ({ message: 'Confirm removal by setting confirm: true' }),
  }),
});

export const transferOwnershipSchema = z.object({
  project_id: projectIdSchema,
  new_owner_id: z.string().uuid(),
  confirm: z.literal(true, {
    errorMap: () => ({ message: 'Confirm ownership transfer by setting confirm: true. This cannot be undone!' }),
  }),
});

// ============================================================================
// Auth Provider Schemas
// ============================================================================

export const listAuthProvidersSchema = z.object({
  project_id: projectIdSchema,
});

export const getAuthSettingsSchema = z.object({
  project_id: projectIdSchema,
});

export const configureAuthProviderSchema = z.object({
  project_id: projectIdSchema,
  provider: z.enum(['email', 'google', 'github', 'microsoft', 'apple', 'facebook', 'twitter', 'discord', 'slack', 'saml', 'oidc']),
  enabled: z.boolean(),
  config: z.record(z.string()).optional(),
  confirm: z.literal(true, {
    errorMap: () => ({ message: 'Confirm auth provider change by setting confirm: true' }),
  }),
});

export const updateSecuritySettingsSchema = z.object({
  project_id: projectIdSchema,
  settings: z.object({
    password_min_length: z.number().int().min(6).max(128).optional(),
    require_email_verification: z.boolean().optional(),
    enable_captcha: z.boolean().optional(),
    jwt_expiry_seconds: z.number().int().min(300).max(86400).optional(),
    refresh_token_expiry_seconds: z.number().int().min(3600).max(2592000).optional(),
    rate_limit_emails_per_hour: z.number().int().min(1).max(100).optional(),
  }),
  confirm: z.literal(true, {
    errorMap: () => ({ message: 'Confirm security settings change by setting confirm: true' }),
  }),
});

export const updateRedirectUrlsSchema = z.object({
  project_id: projectIdSchema,
  redirect_urls: z.array(z.string().url()).min(1).max(50),
});

// ============================================================================
// Storage Schemas
// ============================================================================

export const listBucketsSchema = z.object({
  project_id: projectIdSchema,
});

export const createBucketSchema = z.object({
  project_id: projectIdSchema,
  name: z.string().min(3).max(63).regex(/^[a-z0-9-]+$/, 'Bucket name must be lowercase alphanumeric with dashes'),
  public: z.boolean().optional().default(false),
  file_size_limit: z.number().int().positive().optional(),
  allowed_mime_types: z.array(z.string()).optional(),
});

export const updateBucketSchema = z.object({
  project_id: projectIdSchema,
  bucket_id: z.string(),
  public: z.boolean().optional(),
  file_size_limit: z.number().int().positive().optional(),
  allowed_mime_types: z.array(z.string()).optional(),
});

export const deleteBucketSchema = z.object({
  project_id: projectIdSchema,
  bucket_id: z.string(),
  confirm: z.literal(true, {
    errorMap: () => ({ message: 'Confirm bucket deletion by setting confirm: true. All files will be deleted!' }),
  }),
});

export const getBucketStatsSchema = z.object({
  project_id: projectIdSchema,
  bucket_id: z.string(),
});

// ============================================================================
// Functions Schemas
// ============================================================================

export const listFunctionsSchema = z.object({
  project_id: projectIdSchema,
});

export const getFunctionSchema = z.object({
  project_id: projectIdSchema,
  function_id: z.string(),
});

export const deployFunctionSchema = z.object({
  project_id: projectIdSchema,
  name: z.string().min(1).max(63).regex(/^[a-z0-9-]+$/, 'Function name must be lowercase alphanumeric with dashes'),
  code: z.string().min(1).max(1000000),
  verify_jwt: z.boolean().optional().default(true),
  import_map: z.string().optional(),
});

export const updateFunctionSchema = z.object({
  project_id: projectIdSchema,
  function_id: z.string(),
  code: z.string().min(1).max(1000000).optional(),
  verify_jwt: z.boolean().optional(),
  import_map: z.string().optional(),
});

export const deleteFunctionSchema = z.object({
  project_id: projectIdSchema,
  function_id: z.string(),
  confirm: z.literal(true, {
    errorMap: () => ({ message: 'Confirm function deletion by setting confirm: true' }),
  }),
});

export const getFunctionLogsSchema = z.object({
  project_id: projectIdSchema,
  function_id: z.string(),
  limit: z.number().int().min(1).max(1000).optional().default(100),
  since: z.string().datetime().optional(),
});

export const rollbackFunctionSchema = z.object({
  project_id: projectIdSchema,
  function_id: z.string(),
  version_id: z.string(),
  confirm: z.literal(true, {
    errorMap: () => ({ message: 'Confirm rollback by setting confirm: true' }),
  }),
});

// ============================================================================
// Domain Schemas
// ============================================================================

export const listDomainsSchema = z.object({
  project_id: projectIdSchema,
});

export const addDomainSchema = z.object({
  project_id: projectIdSchema,
  domain: z.string().min(4).max(253).regex(
    /^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/,
    'Invalid domain format. Must be a valid subdomain (e.g., api.example.com)'
  ),
});

export const verifyDomainSchema = z.object({
  project_id: projectIdSchema,
  domain_id: z.string().uuid(),
});

export const deleteDomainSchema = z.object({
  project_id: projectIdSchema,
  domain_id: z.string().uuid(),
  confirm: z.literal(true, {
    errorMap: () => ({ message: 'Confirm domain deletion by setting confirm: true' }),
  }),
});

export const getDomainStatusSchema = z.object({
  project_id: projectIdSchema,
  domain_id: z.string().uuid(),
});

// ============================================================================
// Export all schemas grouped by category
// ============================================================================

export const projectSchemas = {
  listProjects: listProjectsSchema,
  getProject: getProjectSchema,
  createProject: createProjectSchema,
  pauseProject: pauseProjectSchema,
  resumeProject: resumeProjectSchema,
  deleteProject: deleteProjectSchema,
};

export const databaseSchemas = {
  executeSql: executeSqlSchema,
  executeSqlWrite: executeSqlWriteSchema,
  listTables: listTablesSchema,
  getTableSchema: getTableSchemaSchema,
  listMigrations: listMigrationsSchema,
  createMigration: createMigrationSchema,
  rollbackMigration: rollbackMigrationSchema,
};

export const backupSchemas = {
  listBackups: listBackupsSchema,
  createBackup: createBackupSchema,
  restoreBackup: restoreBackupSchema,
  deleteBackup: deleteBackupSchema,
  getRecoveryPoints: getRecoveryPointsSchema,
  restoreToPoint: restoreToPointSchema,
  getBackupSchedule: getBackupScheduleSchema,
  updateBackupSchedule: updateBackupScheduleSchema,
};

export const branchSchemas = {
  listBranches: listBranchesSchema,
  getBranch: getBranchSchema,
  createBranch: createBranchSchema,
  diffBranch: diffBranchSchema,
  mergeBranch: mergeBranchSchema,
  resetBranch: resetBranchSchema,
  deleteBranch: deleteBranchSchema,
};

export const userSchemas = {
  listUsers: listUsersSchema,
  inviteUser: inviteUserSchema,
  updateUserRole: updateUserRoleSchema,
  removeUser: removeUserSchema,
  transferOwnership: transferOwnershipSchema,
};

export const authSchemas = {
  listAuthProviders: listAuthProvidersSchema,
  getAuthSettings: getAuthSettingsSchema,
  configureAuthProvider: configureAuthProviderSchema,
  updateSecuritySettings: updateSecuritySettingsSchema,
  updateRedirectUrls: updateRedirectUrlsSchema,
};

export const storageSchemas = {
  listBuckets: listBucketsSchema,
  createBucket: createBucketSchema,
  updateBucket: updateBucketSchema,
  deleteBucket: deleteBucketSchema,
  getBucketStats: getBucketStatsSchema,
};

export const functionSchemas = {
  listFunctions: listFunctionsSchema,
  getFunction: getFunctionSchema,
  deployFunction: deployFunctionSchema,
  updateFunction: updateFunctionSchema,
  deleteFunction: deleteFunctionSchema,
  getFunctionLogs: getFunctionLogsSchema,
  rollbackFunction: rollbackFunctionSchema,
};

export const domainSchemas = {
  listDomains: listDomainsSchema,
  addDomain: addDomainSchema,
  verifyDomain: verifyDomainSchema,
  deleteDomain: deleteDomainSchema,
  getDomainStatus: getDomainStatusSchema,
};
