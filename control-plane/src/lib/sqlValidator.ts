/**
 * SQL Query Validator
 * ===================
 * Security layer to prevent SQL injection and dangerous operations.
 * Validates queries before execution to block malicious patterns.
 */

import { logger } from './logger';

/**
 * Blocked SQL patterns - these indicate potential attacks or dangerous operations
 */
const BLOCKED_PATTERNS: { pattern: RegExp; reason: string }[] = [
  // DDL operations that could damage the database
  { pattern: /\bDROP\s+(TABLE|SCHEMA|DATABASE|INDEX|FUNCTION|TRIGGER|POLICY)\b/i, reason: 'DROP statements not allowed' },
  { pattern: /\bTRUNCATE\b/i, reason: 'TRUNCATE not allowed' },
  { pattern: /\bCREATE\s+(USER|ROLE|DATABASE|EXTENSION)\b/i, reason: 'CREATE USER/ROLE/DATABASE/EXTENSION not allowed' },
  { pattern: /\bALTER\s+(USER|ROLE|DATABASE|SYSTEM)\b/i, reason: 'ALTER USER/ROLE/DATABASE/SYSTEM not allowed' },

  // Privilege escalation
  { pattern: /\bGRANT\b/i, reason: 'GRANT not allowed' },
  { pattern: /\bREVOKE\b/i, reason: 'REVOKE not allowed' },
  { pattern: /\bSET\s+ROLE\b/i, reason: 'SET ROLE not allowed' },
  { pattern: /\bSET\s+SESSION\b/i, reason: 'SET SESSION not allowed' },
  { pattern: /\bRESET\s+(ROLE|SESSION)\b/i, reason: 'RESET ROLE/SESSION not allowed' },

  // Schema escape attempts
  { pattern: /\bSET\s+search_path\b/i, reason: 'SET search_path not allowed' },

  // File system access
  { pattern: /\bpg_read_file\b/i, reason: 'pg_read_file not allowed' },
  { pattern: /\bpg_write_file\b/i, reason: 'pg_write_file not allowed' },
  { pattern: /\blo_import\b/i, reason: 'lo_import not allowed' },
  { pattern: /\blo_export\b/i, reason: 'lo_export not allowed' },
  { pattern: /\bCOPY\s+(TO|FROM)\b/i, reason: 'COPY TO/FROM not allowed' },

  // Code execution
  { pattern: /\bEXECUTE\s+IMMEDIATE\b/i, reason: 'EXECUTE IMMEDIATE not allowed' },
  { pattern: /\bDO\s+\$\$/i, reason: 'Anonymous code blocks not allowed' },

  // Dangerous functions
  { pattern: /\bpg_sleep\b/i, reason: 'pg_sleep not allowed (DoS prevention)' },
  { pattern: /\bpg_cancel_backend\b/i, reason: 'pg_cancel_backend not allowed' },
  { pattern: /\bpg_terminate_backend\b/i, reason: 'pg_terminate_backend not allowed' },

  // SQL injection patterns
  // Note: We allow `; --` comments since single-statement enforcement (line 110-116)
  // prevents actual injection. Blocking `; --` caused false positives for legitimate queries.
  { pattern: /\bUNION\s+(ALL\s+)?SELECT\b/i, reason: 'UNION SELECT injection pattern detected' },
  { pattern: /\bINTO\s+(OUTFILE|DUMPFILE)\b/i, reason: 'INTO OUTFILE/DUMPFILE not allowed' },
  { pattern: /\bLOAD_FILE\b/i, reason: 'LOAD_FILE not allowed' },

  // Recursive attacks without limits
  { pattern: /\bWITH\s+RECURSIVE\b(?![\s\S]*\bLIMIT\s+\d+)/i, reason: 'Recursive CTEs must include LIMIT' },
];

/**
 * Allowed statement types for general queries
 */
const ALLOWED_STATEMENTS = ['SELECT', 'INSERT', 'UPDATE', 'DELETE'];

/**
 * Safe identifier pattern (column/table names)
 */
const SAFE_IDENTIFIER_PATTERN = /^[a-zA-Z_][a-zA-Z0-9_]*$/;

/**
 * Result of SQL validation
 */
export interface SqlValidationResult {
  valid: boolean;
  error?: string;
  blockedPattern?: string;
}

/**
 * Validate a SQL query for security issues
 *
 * @param query - The SQL query to validate
 * @returns Validation result with error details if invalid
 */
export function validateQuery(query: string): SqlValidationResult {
  // Normalize query for pattern matching
  const normalizedQuery = query.trim();

  // Check for empty query
  if (!normalizedQuery) {
    return { valid: false, error: 'Query cannot be empty' };
  }

  // Check for blocked patterns
  for (const { pattern, reason } of BLOCKED_PATTERNS) {
    if (pattern.test(normalizedQuery)) {
      logger.warn({ pattern: pattern.source, query: normalizedQuery.slice(0, 100) }, 'Blocked SQL pattern detected');
      return {
        valid: false,
        error: reason,
        blockedPattern: pattern.source,
      };
    }
  }

  // Check for multiple statements (potential injection)
  // Remove string literals to avoid false positives
  const withoutStrings = normalizedQuery
    .replace(/'[^']*'/g, "''")    // Replace single-quoted strings
    .replace(/"[^"]*"/g, '""')    // Replace double-quoted identifiers
    .replace(/\$\$[^$]*\$\$/g, '') // Replace basic dollar-quoted strings
    .replace(/\$[a-zA-Z_][a-zA-Z0-9_]*\$[\s\S]*?\$[a-zA-Z_][a-zA-Z0-9_]*\$/g, ''); // Replace named dollar-quoted strings (e.g., $tag$...$tag$)

  const semicolonCount = (withoutStrings.match(/;/g) || []).length;
  if (semicolonCount > 1) {
    return {
      valid: false,
      error: 'Multiple SQL statements not allowed (potential injection)',
    };
  }

  // Additional check: reject any remaining dollar-quote patterns that might have been missed
  if (/\$[a-zA-Z_]/.test(withoutStrings)) {
    return {
      valid: false,
      error: 'Potentially dangerous dollar-quoted string detected',
    };
  }

  return { valid: true };
}

/**
 * Validate a SQL query and ensure it starts with an allowed statement
 *
 * @param query - The SQL query to validate
 * @param allowedStatements - Optional override for allowed statement types
 * @returns Validation result
 */
export function validateQueryStrict(
  query: string,
  allowedStatements: string[] = ALLOWED_STATEMENTS
): SqlValidationResult {
  // First run general validation
  const generalResult = validateQuery(query);
  if (!generalResult.valid) {
    return generalResult;
  }

  // Check statement type
  const normalizedQuery = query.trim().toUpperCase();
  const statementType = normalizedQuery.split(/\s+/)[0];

  if (!allowedStatements.includes(statementType)) {
    return {
      valid: false,
      error: `Statement type '${statementType}' not allowed. Allowed: ${allowedStatements.join(', ')}`,
    };
  }

  return { valid: true };
}

/**
 * Validate an identifier (column name, table name)
 * Prevents SQL injection via dynamic identifiers
 *
 * @param identifier - The identifier to validate
 * @returns Whether the identifier is safe to use
 */
export function validateIdentifier(identifier: string): boolean {
  if (!identifier || typeof identifier !== 'string') {
    return false;
  }

  // Check length
  if (identifier.length > 63) { // PostgreSQL limit
    return false;
  }

  // Check pattern
  return SAFE_IDENTIFIER_PATTERN.test(identifier);
}

/**
 * Validate column name against actual table schema
 * This should be used for orderBy, groupBy, etc.
 *
 * @param columnName - The column name from user input
 * @param validColumns - List of valid column names from schema
 * @returns Whether the column is valid
 */
export function validateColumnName(columnName: string, validColumns: string[]): boolean {
  if (!validateIdentifier(columnName)) {
    return false;
  }

  return validColumns.includes(columnName);
}

/**
 * Sanitize an identifier for safe use in SQL
 * Returns null if identifier is invalid
 *
 * @param identifier - The identifier to sanitize
 * @returns Sanitized identifier or null if invalid
 */
export function sanitizeIdentifier(identifier: string): string | null {
  if (!validateIdentifier(identifier)) {
    return null;
  }

  // Escape any remaining special characters (belt and suspenders)
  return identifier.replace(/[^\w]/g, '');
}

/**
 * Validate schema name follows tenant pattern
 *
 * @param schemaName - Schema name to validate
 * @returns Whether schema name is valid
 */
export function validateTenantSchema(schemaName: string): boolean {
  // Support two formats:
  // 1. Slug-based: tenant_myproject (lowercase, underscores)
  // 2. UUID-based: tenant_0009a6ea-e1c7-4fe2-9622-b1dd9d978aa5
  const slugPattern = /^tenant_[a-z][a-z0-9_]{2,62}$/;
  const uuidPattern = /^tenant_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
  return slugPattern.test(schemaName) || uuidPattern.test(schemaName);
}

/**
 * SECURITY: Quote a PostgreSQL identifier (table, schema, column name)
 * Prevents SQL injection by properly escaping identifiers.
 *
 * @param identifier - The identifier to quote
 * @returns Safely quoted identifier
 * @throws Error if identifier contains null bytes or is invalid
 *
 * @example
 * quoteIdentifier('users') // returns: "users"
 * quoteIdentifier('my"table') // returns: "my""table"
 */
export function quoteIdentifier(identifier: string): string {
  if (!identifier || typeof identifier !== 'string') {
    throw new Error('Identifier must be a non-empty string');
  }

  // Null bytes are never allowed in identifiers
  if (identifier.includes('\0')) {
    throw new Error('Identifier cannot contain null bytes');
  }

  // PostgreSQL identifier length limit
  if (identifier.length > 63) {
    throw new Error('Identifier exceeds PostgreSQL maximum length of 63 characters');
  }

  // Escape double quotes by doubling them (PostgreSQL standard)
  const escaped = identifier.replace(/"/g, '""');

  return `"${escaped}"`;
}

/**
 * SECURITY: Quote a schema-qualified identifier (schema.table)
 *
 * @param schemaName - The schema name
 * @param objectName - The table/view/function name
 * @returns Safely quoted qualified identifier
 *
 * @example
 * quoteQualifiedIdentifier('tenant_abc', 'users') // returns: "tenant_abc"."users"
 */
export function quoteQualifiedIdentifier(schemaName: string, objectName: string): string {
  return `${quoteIdentifier(schemaName)}.${quoteIdentifier(objectName)}`;
}

/**
 * SECURITY: Validate and quote an identifier if it passes validation
 * Returns null if the identifier is invalid (contains dangerous characters).
 * Use this when you want to fail gracefully instead of throwing.
 *
 * @param identifier - The identifier to validate and quote
 * @returns Quoted identifier or null if invalid
 */
export function safeQuoteIdentifier(identifier: string): string | null {
  // First validate with strict pattern
  if (!validateIdentifier(identifier)) {
    return null;
  }

  // If it passes validation, quote it for defense-in-depth
  return quoteIdentifier(identifier);
}

/**
 * SECURITY: Validate schema name follows tenant pattern and quote it
 *
 * @param schemaName - Schema name to validate
 * @returns Quoted schema name
 * @throws Error if schema name doesn't match tenant pattern
 */
export function validateAndQuoteTenantSchema(schemaName: string): string {
  if (!validateTenantSchema(schemaName) && !validateBranchSchema(schemaName)) {
    throw new Error(`Invalid schema name: ${schemaName}. Must match tenant_ or branch_ pattern.`);
  }
  return quoteIdentifier(schemaName);
}

/**
 * SECURITY: Validate schema name follows branch pattern
 *
 * @param schemaName - Schema name to validate
 * @returns Whether schema name is valid for a branch
 */
export function validateBranchSchema(schemaName: string): boolean {
  // branch_{tenantId8chars}_{branchName}
  const branchPattern = /^branch_[a-z0-9]{8}_[a-z][a-z0-9_]{0,50}$/;
  return branchPattern.test(schemaName);
}

/**
 * Check if a query is attempting to access system schemas
 *
 * @param query - SQL query to check
 * @returns Whether query accesses system schemas
 */
export function detectsSystemSchemaAccess(query: string): boolean {
  const systemSchemas = [
    'pg_catalog',
    'information_schema',
    'pg_toast',
    '_vaultbrix',
    'auth',
    'storage',
    'vault',
    'realtime',
    'graphql',
  ];

  const normalizedQuery = query.toLowerCase();

  for (const schema of systemSchemas) {
    // Check for direct schema access patterns
    if (
      normalizedQuery.includes(`${schema}.`) ||
      normalizedQuery.includes(`"${schema}"`) ||
      normalizedQuery.includes(`'${schema}'`)
    ) {
      return true;
    }
  }

  return false;
}
