/**
 * Vaultbrix Management MCP - Type Definitions
 * ============================================
 * Types for the MCP server that allows LLMs to manage databases.
 */

import { z } from 'zod';

// Tool categories for rate limiting and permissions
export type ToolCategory = 'read' | 'write' | 'dangerous';

// User roles
export type MCPRole = 'viewer' | 'developer' | 'admin' | 'service';

// Tool definition structure
export interface MCPToolDefinition {
  name: string;
  description: string;
  category: ToolCategory;
  inputSchema: z.ZodSchema;
  requiredRoles: MCPRole[];
}

// Tool execution result
export interface MCPToolResult {
  success: boolean;
  result?: unknown;
  error?: string;
  errorCode?: string;
  affectedResources?: string[];
}

// Authentication context from JWT/API key
export interface MCPAuthContext {
  userId: string;
  userEmail: string;
  role: MCPRole;
  tenantAccess: string[]; // Project IDs user can access
  scopes: string[];       // API key scopes if using service auth
  // Extended fields for database API keys
  apiKeyId?: string;      // Database API key ID (for usage tracking)
  tenantId?: string;      // Tenant ID from API key
  environment?: 'live' | 'test'; // API key environment
}

// MCP server info response
export interface MCPServerInfo {
  name: string;
  version: string;
  protocol: string;
  capabilities: {
    tools: boolean;
    resources: boolean;
    prompts: boolean;
  };
  toolCount: number;
}

// Tool list response
export interface MCPToolListItem {
  name: string;
  description: string;
  category: ToolCategory;
  inputSchema: {
    type: 'object';
    properties: Record<string, unknown>;
    required?: string[];
  };
}

// Tool execution request
export interface MCPToolCallRequest {
  toolName: string;
  arguments: Record<string, unknown>;
}

// Dangerous operation confirmation
export interface DangerousOperationInput {
  confirm: boolean;
  confirmation_message?: string;
}

// Permission matrix for tools
export const TOOL_PERMISSIONS: Record<string, MCPRole[]> = {
  // Projects - read
  list_projects: ['viewer', 'developer', 'admin', 'service'],
  get_project: ['viewer', 'developer', 'admin', 'service'],
  // Projects - write
  create_project: ['admin', 'service'],
  // Projects - dangerous
  pause_project: ['admin', 'service'],
  resume_project: ['admin', 'service'],
  delete_project: ['admin'],

  // Database - read
  execute_sql: ['viewer', 'developer', 'admin', 'service'],
  list_tables: ['viewer', 'developer', 'admin', 'service'],
  get_table_schema: ['viewer', 'developer', 'admin', 'service'],
  list_migrations: ['viewer', 'developer', 'admin', 'service'],
  // Database - write/dangerous
  execute_sql_write: ['developer', 'admin', 'service'],
  create_migration: ['developer', 'admin', 'service'],
  rollback_migration: ['admin'],

  // Backups - read
  list_backups: ['viewer', 'developer', 'admin', 'service'],
  get_recovery_points: ['viewer', 'developer', 'admin', 'service'],
  get_backup_schedule: ['viewer', 'developer', 'admin', 'service'],
  // Backups - write
  create_backup: ['developer', 'admin', 'service'],
  update_backup_schedule: ['admin', 'service'],
  // Backups - dangerous
  restore_backup: ['admin'],
  delete_backup: ['admin'],
  restore_to_point: ['admin'],

  // Branches - read
  list_branches: ['viewer', 'developer', 'admin', 'service'],
  get_branch: ['viewer', 'developer', 'admin', 'service'],
  diff_branch: ['viewer', 'developer', 'admin', 'service'],
  // Branches - write
  create_branch: ['developer', 'admin', 'service'],
  // Branches - dangerous
  merge_branch: ['admin'],
  reset_branch: ['admin'],
  delete_branch: ['admin'],

  // Users - read
  list_users: ['admin', 'service'],
  // Users - write
  invite_user: ['admin'],
  // Users - dangerous
  update_user_role: ['admin'],
  remove_user: ['admin'],
  transfer_ownership: ['admin'],

  // Auth - read
  list_auth_providers: ['viewer', 'developer', 'admin', 'service'],
  get_auth_settings: ['admin', 'service'],
  // Auth - write
  update_redirect_urls: ['admin'],
  // Auth - dangerous
  configure_auth_provider: ['admin'],
  update_security_settings: ['admin'],

  // Storage - read
  list_buckets: ['viewer', 'developer', 'admin', 'service'],
  get_bucket_stats: ['viewer', 'developer', 'admin', 'service'],
  // Storage - write
  create_bucket: ['developer', 'admin', 'service'],
  update_bucket: ['developer', 'admin', 'service'],
  // Storage - dangerous
  delete_bucket: ['admin'],

  // Functions - read
  list_functions: ['viewer', 'developer', 'admin', 'service'],
  get_function: ['viewer', 'developer', 'admin', 'service'],
  get_function_logs: ['developer', 'admin', 'service'],
  // Functions - write
  deploy_function: ['developer', 'admin', 'service'],
  update_function: ['developer', 'admin', 'service'],
  // Functions - dangerous
  delete_function: ['admin'],
  rollback_function: ['admin'],

  // Domains - read
  list_domains: ['viewer', 'developer', 'admin', 'service'],
  get_domain_status: ['viewer', 'developer', 'admin', 'service'],
  // Domains - write
  add_domain: ['admin', 'service'],
  verify_domain: ['admin', 'service'],
  // Domains - dangerous
  delete_domain: ['admin'],
};

// Tool categories for rate limiting
export const TOOL_CATEGORIES: Record<string, ToolCategory> = {
  // Read operations
  list_projects: 'read',
  get_project: 'read',
  execute_sql: 'read',
  list_tables: 'read',
  get_table_schema: 'read',
  list_migrations: 'read',
  list_backups: 'read',
  get_recovery_points: 'read',
  get_backup_schedule: 'read',
  list_branches: 'read',
  get_branch: 'read',
  diff_branch: 'read',
  list_users: 'read',
  list_auth_providers: 'read',
  get_auth_settings: 'read',
  list_buckets: 'read',
  get_bucket_stats: 'read',
  list_functions: 'read',
  get_function: 'read',
  get_function_logs: 'read',
  list_domains: 'read',
  get_domain_status: 'read',

  // Write operations
  create_project: 'write',
  execute_sql_write: 'write',
  create_migration: 'write',
  create_backup: 'write',
  update_backup_schedule: 'write',
  create_branch: 'write',
  invite_user: 'write',
  update_redirect_urls: 'write',
  create_bucket: 'write',
  update_bucket: 'write',
  deploy_function: 'write',
  update_function: 'write',
  add_domain: 'write',
  verify_domain: 'write',

  // Dangerous operations
  pause_project: 'dangerous',
  resume_project: 'dangerous',
  delete_project: 'dangerous',
  rollback_migration: 'dangerous',
  restore_backup: 'dangerous',
  delete_backup: 'dangerous',
  restore_to_point: 'dangerous',
  merge_branch: 'dangerous',
  reset_branch: 'dangerous',
  delete_branch: 'dangerous',
  update_user_role: 'dangerous',
  remove_user: 'dangerous',
  transfer_ownership: 'dangerous',
  configure_auth_provider: 'dangerous',
  update_security_settings: 'dangerous',
  delete_bucket: 'dangerous',
  delete_function: 'dangerous',
  rollback_function: 'dangerous',
  delete_domain: 'dangerous',
};

// Rate limits by plan (per minute)
export const MCP_RATE_LIMITS = {
  free: {
    read: 60,
    write: 10,
    dangerous: 2,
  },
  pro: {
    read: 300,
    write: 60,
    dangerous: 10,
  },
  enterprise: {
    read: 1000,
    write: 200,
    dangerous: 50,
  },
} as const;
