/**
 * Vaultbrix API Client
 * ====================
 * Type-safe API client for the Vaultbrix Control Plane.
 */

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4100';

// Types
export interface Project {
  id: string;
  slug: string;
  name: string;
  status: 'active' | 'paused' | 'deleted';
  plan: 'free' | 'pro' | 'enterprise';
  ownerEmail: string;
  createdAt: string;
  updatedAt: string;
}

export interface User {
  id: string;
  email: string;
  role: 'owner' | 'admin' | 'developer' | 'viewer';
  status: 'active' | 'suspended' | 'pending';
  displayName?: string;
  avatarUrl?: string;
  createdAt: string;
  lastActiveAt?: string;
}

export interface Bucket {
  id: string;
  name: string;
  public: boolean;
  fileSizeLimit?: number;
  allowedMimeTypes?: string[];
  objectCount?: number;
  totalSize?: number;
  createdAt: string;
  updatedAt: string;
}

export interface EdgeFunction {
  id: string;
  name: string;
  slug: string;
  version: number;
  status: 'pending' | 'deploying' | 'active' | 'failed' | 'disabled';
  entrypoint: string;
  verifyJwt: boolean;
  invokeUrl?: string;
  createdAt: string;
  updatedAt: string;
  deployedAt?: string;
  lastInvokedAt?: string;
  invocationCount?: number;
}

export interface Table {
  name: string;
  rowCount: number;
  columnCount?: number;
  sizeBytes: number;
  sizeFormatted?: string;
  rlsEnabled?: boolean;
  columns?: Column[];
}

export interface Column {
  name: string;
  type: string;
  nullable: boolean;
  default?: string;
  primaryKey?: boolean;
}

export interface AuthProvider {
  provider: string;
  enabled: boolean;
  clientId?: string;
  scopes?: string[];
}

export interface SecuritySettings {
  passwordMinLength: number;
  passwordRequireUppercase: boolean;
  passwordRequireLowercase: boolean;
  passwordRequireNumber: boolean;
  passwordRequireSymbol: boolean;
  mfaEnabled: boolean;
  mfaEnforced: boolean;
  sessionDuration: number;
  refreshTokenRotation: boolean;
}

export interface FunctionVersion {
  version: number;
  createdAt: string;
  entrypoint: string;
}

export interface FunctionLog {
  timestamp: string;
  level: string;
  message: string;
}

export interface Backup {
  id: string;
  name: string;
  type: string;
  sizeBytes: number;
  status: string;
  createdAt: string;
}

export interface Migration {
  version: string;
  name: string;
  executedAt: string;
  checksum: string;
}

// Database Migration Types (for importing from other providers)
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

export interface DatabaseMigration {
  id: string;
  tenant_id: string;
  source_provider: MigrationProvider;
  source_version: string | null;
  include_schema: boolean;
  include_data: boolean;
  include_auth: boolean;
  include_storage: boolean;
  include_rls: boolean;
  status: MigrationStatus;
  progress_percent: number;
  tables_total: number | null;
  tables_migrated: number;
  rows_total: number | null;
  rows_migrated: number;
  started_at: string | null;
  completed_at: string | null;
  errors: MigrationError[];
  warnings: MigrationWarning[];
  created_at: string;
  updated_at: string;
}

export interface MigrationError {
  table?: string;
  row?: number;
  message: string;
  code?: string;
  recoverable: boolean;
}

export interface MigrationWarning {
  type: 'data_truncation' | 'type_conversion' | 'unsupported_feature' | 'rls_skipped';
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
  created_at: string;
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

export interface SourceAnalysis {
  provider: MigrationProvider;
  version: string;
  database_size_bytes: number;
  tables: TableAnalysis[];
  estimated_time_minutes: number;
  features_detected: string[];
  warnings: MigrationWarning[];
}

export interface StartMigrationInput {
  provider: MigrationProvider;
  connection_string: string;
  options?: {
    include_auth?: boolean;
    include_storage?: boolean;
    include_rls?: boolean;
    tables?: string[];
    exclude_tables?: string[];
  };
}

export interface CustomDomain {
  domain: string;
  status: 'pending' | 'verifying' | 'active' | 'failed';
  sslStatus?: 'pending' | 'active' | 'failed';
  dnsRecords?: { type: string; name: string; value: string }[];
  createdAt: string;
  verifiedAt?: string;
}

export interface TableRow {
  [key: string]: unknown;
}

// =============================================================================
// SOC 2 COMPLIANCE TYPES
// =============================================================================

// Security Monitoring (CC7.2)
export type AlertSeverity = 'low' | 'medium' | 'high' | 'critical';
export type AlertStatus = 'open' | 'acknowledged' | 'resolved' | 'false_positive';
export type AlertType =
  | 'brute_force'
  | 'geo_anomaly'
  | 'rate_limit_exceeded'
  | 'suspicious_activity'
  | 'unauthorized_access';

// SOC 2 Feature Flags (Plan-based)
export type SOC2Feature =
  | 'security_alerts_all'
  | 'alert_management'
  | 'audit_log_export'
  | 'access_reviews'
  | 'orphan_account_detection'
  | 'over_privileged_detection'
  | 'recovery_testing'
  | 'compliance_reports'
  | 'soc2_evidence_export';

export type SOC2FeatureFlags = Record<SOC2Feature, boolean>;

export interface SecurityAlert {
  id: string;
  tenantId: string;
  alertType: AlertType;
  severity: AlertSeverity;
  title: string;
  description: string;
  sourceIp?: string;
  affectedResources: string[];
  status: AlertStatus;
  acknowledgedBy?: string;
  acknowledgedAt?: string;
  resolvedAt?: string;
  resolutionNotes?: string;
  createdAt: string;
}

export interface AlertStats {
  openCount: number;
  acknowledgedCount: number;
  bySeverity: Record<AlertSeverity, number>;
  averageResolutionHours: number;
}

// Audit Logs (CC4.1)
export type SOC2SecurityEventType =
  | 'login_success'
  | 'login_failure'
  | 'logout'
  | 'session_expired'
  | 'session_revoked'
  | 'password_changed'
  | 'password_reset_requested'
  | 'password_reset_completed'
  | 'mfa_enabled'
  | 'mfa_disabled'
  | 'mfa_challenge_success'
  | 'mfa_challenge_failure'
  | 'api_key_created'
  | 'api_key_revoked'
  | 'api_key_used'
  | 'team_member_added'
  | 'team_member_removed'
  | 'role_changed'
  | 'invitation_sent'
  | 'invitation_accepted'
  | 'data_export_requested'
  | 'data_export_completed'
  | 'data_deleted'
  | 'backup_created'
  | 'backup_restored'
  | 'suspicious_activity_detected'
  | 'brute_force_detected'
  | 'geo_anomaly_detected'
  | 'rate_limit_exceeded'
  | 'unauthorized_access_attempt';

export type SOC2EventCategory =
  | 'authentication'
  | 'authorization'
  | 'data_access'
  | 'configuration'
  | 'security_incident';

export type RiskLevel = 'low' | 'medium' | 'high' | 'critical';

export interface AuditLogEntry {
  id: string;
  tenantId: string;
  userId?: string;
  eventType: SOC2SecurityEventType;
  eventCategory: SOC2EventCategory;
  resourceType?: string;
  resourceId?: string;
  ipAddress: string;
  userAgent?: string;
  geoLocation?: {
    country?: string;
    city?: string;
    latitude?: number;
    longitude?: number;
  };
  details?: Record<string, unknown>;
  riskLevel: RiskLevel;
  createdAt: string;
}

export interface AuditLogStats {
  total: number;
  byCategory: Record<SOC2EventCategory, number>;
  byRiskLevel: Record<RiskLevel, number>;
  criticalEvents: AuditLogEntry[];
}

export interface LoginAttempt {
  id: string;
  email: string;
  ipAddress: string;
  userAgent?: string;
  success: boolean;
  failureReason?: string;
  geoLocation?: {
    country?: string;
    city?: string;
  };
  createdAt: string;
}

// Access Reviews (CC6.3)
export type CampaignStatus = 'draft' | 'in_progress' | 'completed' | 'cancelled';
export type ReviewDecision = 'approve' | 'revoke' | 'modify' | 'defer';
export type RecommendedAction = 'approve' | 'revoke' | 'modify' | 'review';

export interface AccessReviewCampaign {
  id: string;
  tenantId: string;
  name: string;
  description?: string;
  status: CampaignStatus;
  reviewerId: string;
  dueDate: string;
  startedAt?: string;
  completedAt?: string;
  createdAt: string;
  itemCount?: number;
  reviewedCount?: number;
}

export interface AccessReviewItem {
  id: string;
  campaignId: string;
  userId: string;
  userEmail: string;
  userName?: string;
  currentRole: string;
  lastActivity?: string;
  recommendedAction: RecommendedAction;
  recommendationReason?: string;
  reviewerDecision?: ReviewDecision;
  reviewerNotes?: string;
  reviewedAt?: string;
  createdAt: string;
}

export interface OrphanAccount {
  userId: string;
  email: string;
  role: string;
  daysSinceActivity: number;
  reason: string;
}

export interface OverPrivilegedUser {
  userId: string;
  email: string;
  currentRole: string;
  suggestedRole: string;
  reason: string;
}

// Recovery Testing (A1.2)
// Status values match database CHECK constraint in 015_soc2_compliance.sql
export type RecoveryTestStatus = 'pending' | 'running' | 'passed' | 'failed' | 'cancelled';
// Accept both API names (sent to backend) and database values (returned from backend)
export type RecoveryTestType =
  | 'verification_only' | 'full_restore' | 'partial_restore' | 'point_in_time'  // API names
  | 'full' | 'partial' | 'pitr' | 'schema_only';  // Database values

export interface RecoveryTargets {
  plan: string;
  rtoTargetSeconds: number;
  rpoTargetSeconds: number;
  rtoTargetFormatted: string;
  rpoTargetFormatted: string;
}

export interface RecoveryTest {
  id: string;
  tenantId: string;
  testType: RecoveryTestType;
  backupId?: string;
  status: RecoveryTestStatus;
  startedAt?: string;
  completedAt?: string;
  rtoTargetSeconds: number;
  rtoActualSeconds?: number;
  rpoTargetSeconds: number;
  rpoActualSeconds?: number;
  testResults?: {
    tablesRestored: number;
    rowsVerified: number;
    dataIntegrity: boolean;
    schemaValidated: boolean;
    functionsVerified: boolean;
  };
  errorMessage?: string;
  createdAt: string;
}

export interface RecoverySchedule {
  id: string;
  tenantId: string;
  frequency: 'weekly' | 'monthly' | 'quarterly';
  enabled: boolean;
  lastRun?: string;
  nextRun?: string;
  createdAt: string;
}

export interface ComplianceReport {
  tenantId: string;
  plan: string;
  rtoTarget: number;
  rpoTarget: number;
  testsRun: number;
  testsPassed: number;
  testsFailed: number;
  averageRtoSeconds: number;
  averageRpoSeconds: number;
  complianceStatus: 'compliant' | 'at_risk' | 'non_compliant';
  recommendations: string[];
  periodStart: string;
  periodEnd: string;
}

// =============================================================================
// MCP API KEY TYPES
// =============================================================================

export type ApiKeyRole = 'viewer' | 'developer' | 'admin' | 'service';
export type ApiKeyScope = 'read' | 'write' | 'admin';
export type ApiKeyStatus = 'active' | 'revoked' | 'expired';
export type ApiKeyEnvironment = 'live' | 'test';

export interface ApiKey {
  id: string;
  tenantId: string;
  name: string;
  keyPrefix: string;
  keyHint: string;
  scopes: ApiKeyScope[];
  role: ApiKeyRole;
  projectAccess: string[];
  environment: ApiKeyEnvironment;
  expiresAt: string | null;
  status: ApiKeyStatus;
  revokedAt: string | null;
  revokedBy: string | null;
  revokedReason: string | null;
  lastUsedAt: string | null;
  lastUsedIp: string | null;
  lastUsedTool: string | null;
  usageCount: number;
  description: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface ApiKeyWithSecret extends ApiKey {
  key: string; // Full key, only returned once on creation
}

export interface ApiKeyAuditEntry {
  id: string;
  apiKeyId: string | null;
  tenantId: string;
  eventType: 'created' | 'used' | 'revoked' | 'rotated' | 'expired' | 'failed_auth' | 'updated';
  toolName: string | null;
  success: boolean;
  errorMessage: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  requestPath: string | null;
  usageCountAtEvent: number | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface ApiKeyUsageStats {
  totalUsage: number;
  usageByKey: { keyId: string; keyName: string; count: number }[];
  usageByTool: { toolName: string; count: number }[];
  usageByDay: { date: string; count: number }[];
}

// =============================================================================
// SECURITY SCANNING TYPES
// =============================================================================

export type SecurityTestCategory =
  | 'sql_injection'
  | 'rls_validation'
  | 'jwt_security'
  | 'tenant_isolation'
  | 'rate_limiting'
  | 'cors_validation'
  | 'security_headers'
  | 'ssrf_protection'
  | 'endpoint_exposure'
  | 'authentication';

export type TestStatus = 'passed' | 'failed' | 'warning' | 'skipped';

export type ScanStatus = 'running' | 'completed' | 'failed';

export interface SecurityTestResult {
  id: string;
  category: SecurityTestCategory;
  testName: string;
  status: TestStatus;
  payload?: string;
  expectedBehavior: string;
  actualResult: string;
  responseTime?: number;
  details?: string;
}

export interface SecurityScan {
  id: string;
  scanType: 'quick' | 'full' | 'scheduled';
  status: ScanStatus;
  environment: 'development' | 'staging' | 'production';
  startedAt: string;
  completedAt?: string;
  totalTests: number;
  passedTests: number;
  failedTests: number;
  warnings: number;
  skipped: number;
  tests?: SecurityTestResult[];
  soc2Criteria: string[];
  recommendations: string[];
}

export interface SecurityScanSchedule {
  id: string;
  name: string;
  scan_type: 'quick' | 'full';
  environment: 'development' | 'staging' | 'production';
  schedule_cron: string;
  is_active: boolean;
  last_run_at?: string;
  next_run_at?: string;
  created_at: string;
  updated_at: string;
}

// =============================================================================
// ACCOUNT LOCKOUT TYPES (SOC 2 CC7.2)
// =============================================================================

export interface AccountLockout {
  id: string;
  lockoutType: 'email' | 'ip' | 'both';
  email?: string;
  ipAddress?: string;
  reason: string;
  failedAttempts: number;
  lockedUntil: string;
  unlockedAt?: string;
  unlockedBy?: string;
  tenantId?: string;
  createdAt: string;
  isActive: boolean;
}

export interface LockoutStats {
  activeLockouts: number;
  lockouts24h: number;
  lockouts7d: number;
  uniqueEmails24h: number;
  uniqueIps24h: number;
  avgFailedAttempts: number;
}

// =============================================================================
// INCIDENT RESPONSE DRILL TYPES (SOC 2 CC7.4)
// =============================================================================

export type DrillType = 'tabletop' | 'simulation' | 'full_exercise';
export type DrillScenario =
  | 'data_breach'
  | 'ransomware'
  | 'ddos'
  | 'insider_threat'
  | 'service_outage'
  | 'credential_compromise'
  | 'supply_chain_attack'
  | 'phishing_attack';
export type DrillStatus = 'scheduled' | 'in_progress' | 'completed' | 'cancelled';

export interface IncidentResponseDrill {
  id: string;
  drillName: string;
  drillType: DrillType;
  scenario: DrillScenario;
  scheduledAt: string;
  startedAt?: string;
  completedAt?: string;
  facilitator: string;
  invitedParticipants: string[];  // Who was invited
  participants: string[];          // Who actually participated
  status: DrillStatus;
  detectionTimeMinutes?: number;
  responseTimeMinutes?: number;
  containmentTimeMinutes?: number;
  recoveryTimeMinutes?: number;
  findings?: string[];
  actionItems?: DrillActionItem[];
  improvements?: string[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DrillActionItem {
  id: string;
  description: string;
  assignee: string;
  dueDate: string;
  status: 'open' | 'in_progress' | 'completed';
  completedAt?: string;
}

export interface DrillTemplate {
  name: string;
  type: DrillType;
  scenario: DrillScenario;
  description: string;
  objectives: string[];
  injectSteps: { time: string; description: string; expectedAction: string }[];
  expectedResponses: string[];
  metricsToCapture: string[];
  durationMinutes: number;
}

export interface DrillStats {
  totalDrills: number;
  completedDrills: number;
  avgDetectionTimeMinutes: number;
  avgResponseTimeMinutes: number;
  avgContainmentTimeMinutes: number;
  drillsByScenario: Partial<Record<DrillScenario, number>>;
  lastDrill?: string;
  nextDrill?: string;
}

// API Error with enhanced details for better user guidance
export class APIError extends Error {
  constructor(
    message: string,
    public status: number,
    public requestId?: string,
    public details?: string,
    public solution?: string,
    public hint?: string,
    public docs?: string,
    public cause?: string,
    public example?: string,
    public vaultbrixIp?: string
  ) {
    super(message);
    this.name = 'APIError';
  }

  // Format error for display with all available guidance
  getFullMessage(): string {
    const parts = [this.message];
    if (this.details) parts.push(this.details);
    if (this.hint) parts.push(`Hint: ${this.hint}`);
    if (this.solution) parts.push(`Solution: ${this.solution}`);
    return parts.join(' ');
  }
}

// API Client
class VaultbrixAPI {
  private baseUrl: string;
  private token: string | null = null;
  private tenantId: string | null = null;
  private static readonly TOKEN_KEY = 'vaultbrix_jwt';

  constructor(baseUrl: string = API_BASE_URL) {
    this.baseUrl = baseUrl;
    // Restore token from localStorage if available (client-side only)
    if (typeof window !== 'undefined') {
      const storedToken = localStorage.getItem(VaultbrixAPI.TOKEN_KEY);
      if (storedToken) {
        this.token = storedToken;
      }
    }
  }

  setToken(token: string) {
    this.token = token;
    // Persist to localStorage for other components that read directly
    if (typeof window !== 'undefined') {
      localStorage.setItem(VaultbrixAPI.TOKEN_KEY, token);
    }
  }

  setTenantId(tenantId: string) {
    this.tenantId = tenantId;
  }

  clearTenantId() {
    this.tenantId = null;
  }

  getToken(): string | null {
    return this.token;
  }

  getTenantId(): string | null {
    return this.tenantId;
  }

  /**
   * Check if a tenant/project is currently set.
   * Hooks should check this before making API calls that require a tenant.
   */
  hasTenant(): boolean {
    return this.tenantId !== null;
  }

  /**
   * Exchange NextAuth session for Vaultbrix JWT token
   * Calls the local Next.js API route which securely exchanges with control-plane
   */
  async exchangeToken(): Promise<{
    token: string;
    user: { email: string; name?: string; role: string; is_super_admin: boolean };
    projects: { id: string; slug: string; name: string; plan: string }[];
  }> {
    // Call local Next.js API route (keeps FRONTEND_SECRET server-side)
    const response = await fetch('/api/auth/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    const data = await response.json();

    if (!response.ok) {
      throw new APIError(data.error || 'Token exchange failed', response.status);
    }

    // Store the token (also persists to localStorage)
    this.setToken(data.token);

    // Set default tenant if user has projects
    if (data.projects?.length > 0) {
      this.tenantId = data.projects[0].slug;
    }

    return {
      token: data.token,
      user: data.user || { email: '', role: 'user', is_super_admin: false },
      projects: data.projects || [],
    };
  }

  // Clear token (used when token is invalid/expired)
  clearToken() {
    this.token = null;
    this.tenantId = null;
    // Also clear from localStorage
    if (typeof window !== 'undefined') {
      localStorage.removeItem(VaultbrixAPI.TOKEN_KEY);
    }
  }

  private async request<T>(
    path: string,
    options: RequestInit = {},
    isRetry = false
  ): Promise<T> {
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      ...options.headers,
    };

    if (this.token) {
      (headers as Record<string, string>)['Authorization'] = `Bearer ${this.token}`;
    }

    if (this.tenantId) {
      (headers as Record<string, string>)['X-Tenant-ID'] = this.tenantId;
    }

    const response = await fetch(`${this.baseUrl}${path}`, {
      ...options,
      headers,
    });

    const data = await response.json();

    if (!response.ok) {
      // On 401 with signature/token issues, clear token, get fresh one, and retry once
      if (response.status === 401 && !isRetry && this.token) {
        const errorMsg = data.error || '';
        if (errorMsg.includes('signature') || errorMsg.includes('expired') || errorMsg.includes('Unauthorized')) {
          console.log('[API] Token invalid, getting fresh token and retrying...');
          this.clearToken();

          // Get fresh token and retry
          try {
            await this.exchangeToken();
            return this.request<T>(path, options, true); // Retry with new token
          } catch (refreshError) {
            console.error('[API] Failed to refresh token:', refreshError);
          }
        }
      }

      throw new APIError(
        data.error || 'An error occurred',
        response.status,
        data.request_id,
        data.details,
        data.solution,
        data.hint,
        data.docs,
        data.cause,
        data.example,
        data.vaultbrix_ip
      );
    }

    return data;
  }

  // Projects
  projects = {
    list: () => this.request<{ projects: Project[] }>('/api/v1/projects'),
    get: (id: string) => this.request<{ success: boolean; project: Project }>(`/api/v1/projects/${id}`),
    create: (data: { name: string; slug: string; ownerEmail: string; plan?: string }) =>
      this.request<{ success: boolean; project: Project }>('/api/v1/projects', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    delete: (id: string) =>
      this.request<{ success: boolean }>(`/api/v1/projects/${id}`, {
        method: 'DELETE',
      }),
    pause: (id: string) =>
      this.request<{ success: boolean; project: Project }>(`/api/v1/projects/${id}/pause`, {
        method: 'POST',
      }),
    resume: (id: string) =>
      this.request<{ success: boolean; project: Project }>(`/api/v1/projects/${id}/resume`, {
        method: 'POST',
      }),
    update: (id: string, data: { name?: string; displayName?: string }) =>
      this.request<{ success: boolean; project: Project }>(`/api/v1/projects/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
  };

  // Users
  users = {
    list: () => this.request<{ users: User[]; count: number }>('/api/v1/users'),
    get: (id: string) => this.request<{ user: User }>(`/api/v1/users/${id}`),
    invite: (data: { email: string; role: string }) =>
      this.request<{ user: User }>('/api/v1/users/invite', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    update: (id: string, data: { role?: string; status?: string }) =>
      this.request<{ user: User }>(`/api/v1/users/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
    remove: (id: string) =>
      this.request<{ success: boolean }>(`/api/v1/users/${id}`, {
        method: 'DELETE',
      }),
    transferOwnership: (newOwnerId: string) =>
      this.request<{ success: boolean }>('/api/v1/users/transfer-ownership', {
        method: 'POST',
        body: JSON.stringify({ newOwnerId }),
      }),
  };

  // Storage
  storage = {
    listBuckets: () =>
      this.request<{ buckets: Bucket[] }>('/api/v1/storage/buckets'),
    getBucket: (id: string) =>
      this.request<{ bucket: Bucket }>(`/api/v1/storage/buckets/${id}`),
    createBucket: (data: {
      name: string;
      public?: boolean;
      fileSizeLimit?: number;
      allowedMimeTypes?: string[];
    }) =>
      this.request<{ bucket: Bucket }>('/api/v1/storage/buckets', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    updateBucket: (
      id: string,
      data: { public?: boolean; fileSizeLimit?: number; allowedMimeTypes?: string[] }
    ) =>
      this.request<{ bucket: Bucket }>(`/api/v1/storage/buckets/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
    deleteBucket: (id: string) =>
      this.request<{ success: boolean }>(`/api/v1/storage/buckets/${id}`, {
        method: 'DELETE',
      }),
  };

  // Edge Functions
  functions = {
    list: () =>
      this.request<{ functions: EdgeFunction[] }>('/api/v1/functions'),
    get: (id: string) =>
      this.request<{ function: EdgeFunction }>(`/api/v1/functions/${id}`),
    deploy: (data: {
      name: string;
      entrypoint?: string;
      verifyJwt?: boolean;
      files: { name: string; content: string }[];
      envVars?: Record<string, string>;
    }) =>
      this.request<{ function: EdgeFunction }>('/api/v1/functions', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    update: (id: string, data: { verifyJwt?: boolean; status?: string }) =>
      this.request<{ function: EdgeFunction }>(`/api/v1/functions/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
    delete: (id: string) =>
      this.request<{ success: boolean }>(`/api/v1/functions/${id}`, {
        method: 'DELETE',
      }),
    getVersions: (id: string) =>
      this.request<{ versions: FunctionVersion[] }>(`/api/v1/functions/${id}/versions`),
    rollback: (id: string, version: number) =>
      this.request<{ function: EdgeFunction }>(`/api/v1/functions/${id}/rollback`, {
        method: 'POST',
        body: JSON.stringify({ version }),
      }),
    getLogs: (id: string, limit?: number) =>
      this.request<{ logs: FunctionLog[] }>(
        `/api/v1/functions/${id}/logs${limit ? `?limit=${limit}` : ''}`
      ),
  };

  // Database
  database = {
    getStats: () =>
      this.request<{
        tableCount: number;
        totalRows: number;
        sizeBytes: number;
        connectionCount: number;
      }>('/api/v1/database/stats'),
    listTables: () =>
      this.request<{ tables: Table[] }>('/api/v1/database/tables'),
    getTable: (name: string) =>
      this.request<{ table: Table }>(`/api/v1/database/tables/${name}`),
    createTable: (data: {
      name: string;
      columns: {
        name: string;
        type: string;
        nullable?: boolean;
        default?: string;
        primaryKey?: boolean;
      }[];
      enableRls?: boolean;
    }) =>
      this.request<{ table: Table }>('/api/v1/database/tables', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    deleteTable: (name: string) =>
      this.request<{ success: boolean }>(`/api/v1/database/tables/${name}`, {
        method: 'DELETE',
      }),
    addColumn: (
      tableName: string,
      data: { name: string; type: string; nullable?: boolean; default?: string }
    ) =>
      this.request<{ success: boolean }>(
        `/api/v1/database/tables/${tableName}/columns`,
        {
          method: 'POST',
          body: JSON.stringify(data),
        }
      ),
    getData: (
      tableName: string,
      options?: { limit?: number; offset?: number; orderBy?: string; orderDir?: string }
    ) => {
      const params = new URLSearchParams();
      if (options?.limit) params.set('limit', String(options.limit));
      if (options?.offset) params.set('offset', String(options.offset));
      if (options?.orderBy) params.set('orderBy', options.orderBy);
      if (options?.orderDir) params.set('orderDir', options.orderDir);
      return this.request<{ data: { rows: TableRow[]; total: number; limit: number; offset: number } }>(
        `/api/v1/database/tables/${tableName}/data?${params}`
      );
    },
    insertRow: (tableName: string, data: Record<string, unknown>) =>
      this.request<{ row: TableRow }>(`/api/v1/database/tables/${tableName}/data`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    updateRow: (tableName: string, id: string, data: Record<string, unknown>) =>
      this.request<{ row: TableRow }>(
        `/api/v1/database/tables/${tableName}/data/${id}`,
        {
          method: 'PATCH',
          body: JSON.stringify(data),
        }
      ),
    deleteRow: (tableName: string, id: string) =>
      this.request<{ success: boolean }>(
        `/api/v1/database/tables/${tableName}/data/${id}`,
        {
          method: 'DELETE',
        }
      ),
    query: (sql: string, params?: unknown[]) =>
      this.request<{ result: TableRow[]; rowCount: number; duration: number }>(
        '/api/v1/database/query',
        {
          method: 'POST',
          body: JSON.stringify({ query: sql, params }),
        }
      ),
    refreshSchema: () =>
      this.request<{ success: boolean }>('/api/v1/database/refresh-schema', {
        method: 'POST',
      }),
  };

  // Auth Settings
  auth = {
    getSettings: () =>
      this.request<{
        tenantId: string;
        siteUrl: string;
        redirectUrls: string[];
        providers: AuthProvider[];
        security: SecuritySettings;
      }>('/api/v1/auth'),
    updateUrls: (data: { siteUrl?: string; redirectUrls?: string[] }) =>
      this.request<{ siteUrl: string; redirectUrls: string[] }>('/api/v1/auth/urls', {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
    listProviders: () =>
      this.request<{ providers: AuthProvider[] }>('/api/v1/auth/providers'),
    updateProvider: (provider: string, config: Partial<AuthProvider>) =>
      this.request<AuthProvider>(`/api/v1/auth/providers/${provider}`, {
        method: 'PUT',
        body: JSON.stringify(config),
      }),
    toggleProvider: (provider: string, enabled: boolean) =>
      this.request<{ provider: string; enabled: boolean }>(
        `/api/v1/auth/providers/${provider}/toggle`,
        {
          method: 'POST',
          body: JSON.stringify({ enabled }),
        }
      ),
    updateSecurity: (settings: Partial<SecuritySettings>) =>
      this.request<SecuritySettings>('/api/v1/auth/security', {
        method: 'PATCH',
        body: JSON.stringify(settings),
      }),
  };

  // Backups
  backups = {
    list: (projectId: string) =>
      this.request<{ backups: Backup[] }>(`/api/v1/projects/${projectId}/backups`),
    create: (projectId: string, data: { name: string; type?: string }) =>
      this.request<{ backup: Backup }>(`/api/v1/projects/${projectId}/backups`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    restore: (projectId: string, backupId: string) =>
      this.request<{ success: boolean }>(
        `/api/v1/projects/${projectId}/backups/${backupId}/restore`,
        {
          method: 'POST',
        }
      ),
    delete: (projectId: string, backupId: string) =>
      this.request<{ success: boolean }>(
        `/api/v1/projects/${projectId}/backups/${backupId}`,
        {
          method: 'DELETE',
        }
      ),
  };

  // Schema Migrations (DDL)
  schemaMigrations = {
    list: (projectId: string) =>
      this.request<{ migrations: Migration[] }>(`/api/v1/projects/${projectId}/schema-migrations`),
    apply: (projectId: string, data: { name: string; sql: string }) =>
      this.request<{ migration: Migration }>(`/api/v1/projects/${projectId}/schema-migrations`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    rollback: (projectId: string, version: string) =>
      this.request<{ success: boolean }>(
        `/api/v1/projects/${projectId}/schema-migrations/${version}/rollback`,
        {
          method: 'POST',
        }
      ),
  };

  // Database Migrations (Import from other providers)
  migrations = {
    analyze: (projectId: string, data: { provider: MigrationProvider; connection_string: string }) =>
      this.request<{
        success: boolean;
        analysis: SourceAnalysis;
        estimated_time_minutes: number;
        warnings: MigrationWarning[];
      }>(`/api/v1/projects/${projectId}/migrations/analyze`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    start: (projectId: string, data: StartMigrationInput) =>
      this.request<{ success: boolean; message: string; migration: DatabaseMigration }>(
        `/api/v1/projects/${projectId}/migrations`,
        {
          method: 'POST',
          body: JSON.stringify(data),
        }
      ),
    list: (projectId: string) =>
      this.request<{ success: boolean; migrations: DatabaseMigration[]; count: number }>(
        `/api/v1/projects/${projectId}/migrations`
      ),
    get: (projectId: string, migrationId: string) =>
      this.request<{ success: boolean; migration: DatabaseMigration }>(
        `/api/v1/projects/${projectId}/migrations/${migrationId}`
      ),
    getLogs: (projectId: string, migrationId: string, limit?: number) =>
      this.request<{ success: boolean; logs: MigrationLog[]; count: number }>(
        `/api/v1/projects/${projectId}/migrations/${migrationId}/logs${limit ? `?limit=${limit}` : ''}`
      ),
    cancel: (projectId: string, migrationId: string) =>
      this.request<{ success: boolean; message: string }>(
        `/api/v1/projects/${projectId}/migrations/${migrationId}/cancel`,
        {
          method: 'POST',
        }
      ),
  };

  // Custom Domains
  domains = {
    list: (projectId: string) =>
      this.request<{ domains: CustomDomain[] }>(`/api/v1/projects/${projectId}/domains`),
    add: (projectId: string, domain: string) =>
      this.request<{ domain: CustomDomain }>(`/api/v1/projects/${projectId}/domains`, {
        method: 'POST',
        body: JSON.stringify({ domain }),
      }),
    remove: (projectId: string, domain: string) =>
      this.request<{ success: boolean }>(
        `/api/v1/projects/${projectId}/domains/${domain}`,
        {
          method: 'DELETE',
        }
      ),
    verify: (projectId: string, domain: string) =>
      this.request<{ verified: boolean; dns: { type: string; name: string; value: string }[] }>(
        `/api/v1/projects/${projectId}/domains/${domain}/verify`,
        {
          method: 'POST',
        }
      ),
  };

  // Billing
  billing = {
    getPlans: () =>
      this.request<{ success: boolean; plans: Array<{ id: string; name: string; price: number; limits: Record<string, number | boolean> }> }>(
        '/api/v1/billing/plans'
      ),
    getSubscription: (tenantSlug: string) =>
      this.request<{ success: boolean; subscription: { plan: string; status: string; currentPeriodEnd?: string }; planDetails: Record<string, unknown> }>(
        `/api/v1/billing/${tenantSlug}/subscription`
      ),
    getUsage: (tenantSlug: string) =>
      this.request<{ success: boolean; usage: Record<string, number>; limits: Record<string, number>; withinLimits: boolean; exceeded: string[] }>(
        `/api/v1/billing/${tenantSlug}/usage`
      ),
    createCheckout: (tenantSlug: string, plan: string, successUrl: string, cancelUrl: string) =>
      this.request<{ success: boolean; sessionId: string; checkoutUrl: string }>(
        `/api/v1/billing/${tenantSlug}/checkout`,
        {
          method: 'POST',
          body: JSON.stringify({ plan, successUrl, cancelUrl }),
        }
      ),
    createPortal: (tenantSlug: string, returnUrl: string) =>
      this.request<{ success: boolean; portalUrl: string }>(
        `/api/v1/billing/${tenantSlug}/portal`,
        {
          method: 'POST',
          body: JSON.stringify({ returnUrl }),
        }
      ),
  };

  // Super Admin (platform-wide management)
  admin = {
    getAnalytics: () =>
      this.request<{
        totalProjects: number;
        activeProjects: number;
        pausedProjects: number;
        totalUsers: number;
        totalSuperAdmins: number;
        projectsByTier: {
          free: number;
          starter: number;
          pro: number;
          business: number;
          enterprise: number;
        };
        recentActivity: {
          type: string;
          description: string;
          timestamp: string;
        }[];
      }>('/api/v1/admin/analytics'),

    getServices: () =>
      this.request<{
        success: boolean;
        services: {
          name: string;
          key: string;
          status: 'healthy' | 'unhealthy' | 'degraded' | 'unknown';
          latency_ms: number | null;
          last_checked: string;
          url?: string;
          error?: string;
          required: boolean;
          description: string;
        }[];
        summary: {
          total: number;
          healthy: number;
          unhealthy: number;
          degraded: number;
        };
        vps?: {
          timestamp: string;
          hostname: string;
          cpu: {
            cores: number;
            model: string;
            usage_percent: number;
            load_average: {
              one_minute: number;
              five_minutes: number;
              fifteen_minutes: number;
            };
          };
          memory: {
            total_bytes: number;
            used_bytes: number;
            free_bytes: number;
            available_bytes: number;
            usage_percent: number;
            swap_total_bytes: number;
            swap_used_bytes: number;
            swap_usage_percent: number;
          };
          disks: {
            mount_point: string;
            filesystem: string;
            total_bytes: number;
            used_bytes: number;
            available_bytes: number;
            usage_percent: number;
          }[];
          network: {
            name: string;
            rx_bytes: number;
            tx_bytes: number;
            rx_packets: number;
            tx_packets: number;
            rx_errors: number;
            tx_errors: number;
          }[];
          uptime: {
            uptime_seconds: number;
            uptime_formatted: string;
            boot_time: string;
          };
          status: 'healthy' | 'warning' | 'critical';
          alerts: string[];
        };
        timestamp: string;
      }>('/api/v1/admin/services'),

    getUsers: (params: { page?: number; limit?: number; search?: string }) => {
      const queryParams = new URLSearchParams();
      if (params.page) queryParams.set('page', String(params.page));
      if (params.limit) queryParams.set('limit', String(params.limit));
      if (params.search) queryParams.set('search', params.search);
      return this.request<{
        users: {
          id: string;
          email: string;
          name: string | null;
          role: string;
          status: string;
          projectCount: number;
          createdAt: string;
          lastLoginAt: string | null;
        }[];
        total: number;
        page: number;
        limit: number;
        totalPages: number;
      }>(`/api/v1/admin/users?${queryParams}`);
    },

    updateUser: (userId: string, data: { status?: string; role?: string }) =>
      this.request<{ success: boolean }>(`/api/v1/admin/users/${userId}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),

    getProjects: (params: {
      page?: number;
      limit?: number;
      search?: string;
      tier?: string;
      status?: string;
    }) => {
      const queryParams = new URLSearchParams();
      if (params.page) queryParams.set('page', String(params.page));
      if (params.limit) queryParams.set('limit', String(params.limit));
      if (params.search) queryParams.set('search', params.search);
      if (params.tier) queryParams.set('tier', params.tier);
      if (params.status) queryParams.set('status', params.status);
      return this.request<{
        projects: {
          id: string;
          name: string;
          slug: string;
          region: string;
          tier: string;
          status: string;
          ownerEmail: string;
          ownerName: string | null;
          createdAt: string;
          dbSizeBytes: number;
        }[];
        total: number;
        page: number;
        limit: number;
        totalPages: number;
      }>(`/api/v1/admin/projects?${queryParams}`);
    },

    updateProject: (projectId: string, data: { status?: string; tier?: string }) =>
      this.request<{ success: boolean }>(`/api/v1/admin/projects/${projectId}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),

    deleteProject: (projectId: string) =>
      this.request<{ success: boolean }>(`/api/v1/admin/projects/${projectId}`, {
        method: 'DELETE',
      }),

    getSuperAdmins: () =>
      this.request<{
        admins: {
          id: string;
          email: string;
          role: 'super_admin' | 'support';
          status: 'active' | 'suspended';
          grantedBy: string | null;
          grantedAt: string;
          lastLoginAt: string | null;
        }[];
      }>('/api/v1/admin/super-admins'),

    addSuperAdmin: (data: { email: string; role: 'super_admin' | 'support' }) =>
      this.request<{ success: boolean }>('/api/v1/admin/super-admins', {
        method: 'POST',
        body: JSON.stringify(data),
      }),

    updateSuperAdmin: (email: string, data: { status?: string; role?: string }) =>
      this.request<{ success: boolean }>(`/api/v1/admin/super-admins/${encodeURIComponent(email)}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),

    removeSuperAdmin: (email: string) =>
      this.request<{ success: boolean }>(`/api/v1/admin/super-admins/${encodeURIComponent(email)}`, {
        method: 'DELETE',
      }),

    // Security Scanning (SOC 2 Compliance)
    security: {
      getSummary: () =>
        this.request<{
          success: boolean;
          summary: {
            lastScanAt: string | null;
            lastScanStatus: 'running' | 'completed' | 'failed' | null;
            totalScans: number;
            passRate: number;
            criticalIssues: number;
            recommendations: string[];
          };
        }>('/api/v1/admin/security/summary'),

      getScans: (limit = 20) =>
        this.request<{
          success: boolean;
          scans: SecurityScan[];
          total: number;
        }>(`/api/v1/admin/security/scans?limit=${limit}`),

      getScan: (scanId: string) =>
        this.request<{
          success: boolean;
          scan: SecurityScan;
        }>(`/api/v1/admin/security/scans/${scanId}`),

      runScan: (data: {
        scanType: 'quick' | 'full' | 'scheduled';
        environment: 'development' | 'staging' | 'production';
      }) =>
        this.request<{
          success: boolean;
          scan: SecurityScan;
          message: string;
        }>('/api/v1/admin/security/scans', {
          method: 'POST',
          body: JSON.stringify(data),
        }),

      getSchedules: () =>
        this.request<{
          success: boolean;
          schedules: SecurityScanSchedule[];
        }>('/api/v1/admin/security/schedules'),

      createSchedule: (data: {
        name: string;
        scanType: 'quick' | 'full';
        environment: 'development' | 'staging' | 'production';
        scheduleCron: string;
        isActive?: boolean;
      }) =>
        this.request<{
          success: boolean;
          schedule: SecurityScanSchedule;
          message: string;
        }>('/api/v1/admin/security/schedules', {
          method: 'POST',
          body: JSON.stringify(data),
        }),

      toggleSchedule: (scheduleId: string, isActive: boolean) =>
        this.request<{
          success: boolean;
          schedule: SecurityScanSchedule;
        }>(`/api/v1/admin/security/schedules/${scheduleId}`, {
          method: 'PATCH',
          body: JSON.stringify({ isActive }),
        }),

      deleteSchedule: (scheduleId: string) =>
        this.request<{
          success: boolean;
          message: string;
        }>(`/api/v1/admin/security/schedules/${scheduleId}`, {
          method: 'DELETE',
        }),

      // Account Lockouts (SOC 2 CC7.2)
      getLockouts: (params?: { includeExpired?: boolean; limit?: number; offset?: number }) => {
        const queryParams = new URLSearchParams();
        if (params?.includeExpired) queryParams.set('includeExpired', 'true');
        if (params?.limit) queryParams.set('limit', String(params.limit));
        if (params?.offset) queryParams.set('offset', String(params.offset));
        return this.request<{
          success: boolean;
          lockouts: AccountLockout[];
          total: number;
          limit: number;
          offset: number;
        }>(`/api/v1/admin/security/lockouts?${queryParams}`);
      },

      getLockoutStats: () =>
        this.request<{
          success: boolean;
          stats: LockoutStats;
        }>('/api/v1/admin/security/lockouts/stats'),

      unlockAccount: (lockoutId: string) =>
        this.request<{
          success: boolean;
          message: string;
          lockout: { id: string; email?: string; ipAddress?: string; unlockedAt: string; unlockedBy: string };
        }>(`/api/v1/admin/security/lockouts/${lockoutId}/unlock`, {
          method: 'POST',
        }),

      unlockByEmail: (email: string) =>
        this.request<{
          success: boolean;
          message: string;
          count: number;
        }>('/api/v1/admin/security/lockouts/unlock-by-email', {
          method: 'POST',
          body: JSON.stringify({ email }),
        }),
    },

    // Incident Response Drills (SOC 2 CC7.4)
    irDrills: {
      list: (params?: { status?: DrillStatus; scenario?: DrillScenario; limit?: number; offset?: number }) => {
        const queryParams = new URLSearchParams();
        if (params?.status) queryParams.set('status', params.status);
        if (params?.scenario) queryParams.set('scenario', params.scenario);
        if (params?.limit) queryParams.set('limit', String(params.limit));
        if (params?.offset) queryParams.set('offset', String(params.offset));
        return this.request<{
          success: boolean;
          drills: IncidentResponseDrill[];
          total: number;
          limit: number;
          offset: number;
        }>(`/api/v1/admin/compliance/ir-drills?${queryParams}`);
      },

      getStats: () =>
        this.request<{
          success: boolean;
          stats: DrillStats;
        }>('/api/v1/admin/compliance/ir-drills/stats'),

      getTemplates: () =>
        this.request<{
          success: boolean;
          templates: DrillTemplate[];
        }>('/api/v1/admin/compliance/ir-drills/templates'),

      get: (drillId: string) =>
        this.request<{
          success: boolean;
          drill: IncidentResponseDrill;
          template: DrillTemplate;
        }>(`/api/v1/admin/compliance/ir-drills/${drillId}`),

      getReport: (drillId: string) =>
        this.request<{
          success: boolean;
          report: string;
        }>(`/api/v1/admin/compliance/ir-drills/${drillId}/report`),

      schedule: (data: {
        drillName: string;
        drillType: DrillType;
        scenario: DrillScenario;
        scheduledAt: string;
        facilitator: string;
        participants: string[];
      }) =>
        this.request<{
          success: boolean;
          drill: IncidentResponseDrill;
          message: string;
        }>('/api/v1/admin/compliance/ir-drills', {
          method: 'POST',
          body: JSON.stringify(data),
        }),

      start: (drillId: string) =>
        this.request<{
          success: boolean;
          drill: IncidentResponseDrill;
          message: string;
        }>(`/api/v1/admin/compliance/ir-drills/${drillId}/start`, {
          method: 'POST',
        }),

      complete: (drillId: string, results: {
        actualParticipants?: string[];
        detectionTimeMinutes?: number;
        responseTimeMinutes?: number;
        containmentTimeMinutes?: number;
        recoveryTimeMinutes?: number;
        findings?: string[];
        actionItems?: DrillActionItem[];
        improvements?: string[];
        notes?: string;
      }) =>
        this.request<{
          success: boolean;
          drill: IncidentResponseDrill;
          message: string;
        }>(`/api/v1/admin/compliance/ir-drills/${drillId}/complete`, {
          method: 'POST',
          body: JSON.stringify(results),
        }),

      cancel: (drillId: string, reason: string) =>
        this.request<{
          success: boolean;
          message: string;
        }>(`/api/v1/admin/compliance/ir-drills/${drillId}/cancel`, {
          method: 'POST',
          body: JSON.stringify({ reason }),
        }),
    },

    // Health Alerting Settings
    alerting: {
      getSettings: () =>
        this.request<{
          success: boolean;
          settings: {
            alertEmail: string | null;
            alertEmailConfigured: boolean;
            cooldownMinutes: number;
            alertOnRecovery: boolean;
            alertRequiredOnly: boolean;
          };
          state: {
            lastCheckAt: string | null;
            lastAlertAt: string | null;
            currentlyUnhealthy: string[];
            totalAlertsSent: number;
            totalRecoveriesSent: number;
          };
        }>('/api/v1/admin/settings/alerting'),

      updateSettings: (data: {
        admin_alert_email?: string;
        alert_cooldown_minutes?: number;
        alert_on_recovery?: boolean;
        alert_required_services_only?: boolean;
      }) =>
        this.request<{
          success: boolean;
          message: string;
        }>('/api/v1/admin/settings/alerting', {
          method: 'PATCH',
          body: JSON.stringify(data),
        }),

      sendTestAlert: (email: string) =>
        this.request<{
          success: boolean;
          message: string;
          error?: string;
        }>('/api/v1/admin/settings/alerting/test', {
          method: 'POST',
          body: JSON.stringify({ email }),
        }),

      checkNow: () =>
        this.request<{
          success: boolean;
          result: {
            checked: boolean;
            alertSent: boolean;
            recoverySent: boolean;
            unhealthyServices: string[];
            recoveredServices: string[];
          };
        }>('/api/v1/admin/settings/alerting/check-now', {
          method: 'POST',
        }),
    },

    // Secret Rotation (SOC 2 CC6.1)
    secrets: {
      getStatus: () =>
        this.request<{
          success: boolean;
          status: {
            intervalDays: number;
            lastRotatedAt: string | null;
            lastRotatedBy: string | null;
            rotationCount: number;
            daysSinceRotation: number | null;
            daysUntilDue: number | null;
            rotationDue: boolean;
            rotationOverdue: boolean;
          };
          rotatedSecrets: string[];
          notRotated: string[];
        }>('/api/v1/admin/secrets/status'),

      rotate: (options: { deploy: boolean; confirm: true }) =>
        this.request<{
          success: boolean;
          message: string;
          rotatedAt: string;
          rotatedBy: string;
          deployed: boolean;
          output: string;
          error?: string;
        }>('/api/v1/admin/secrets/rotate', {
          method: 'POST',
          body: JSON.stringify(options),
        }),

      updateSettings: (data: { intervalDays?: number }) =>
        this.request<{
          success: boolean;
          message: string;
        }>('/api/v1/admin/secrets/settings', {
          method: 'PATCH',
          body: JSON.stringify(data),
        }),
    },
  };

  // =============================================================================
  // SOC 2 COMPLIANCE APIs
  // =============================================================================

  // Security Monitoring (CC7.2)
  security = {
    getOverview: () =>
      this.request<{
        success: boolean;
        overview: {
          alerts: {
            open: number;
            acknowledged: number;
            bySeverity: Record<AlertSeverity, number>;
            averageResolutionHours: number;
          };
          auditLogs: {
            last24Hours: number;
            byCategory: Record<SOC2EventCategory, number>;
            byRiskLevel: Record<RiskLevel, number>;
          };
          criticalAlerts: SecurityAlert[];
          criticalEvents: AuditLogEntry[];
        };
      }>('/api/v1/security/overview'),

    getAlerts: (filters?: { severity?: AlertSeverity; type?: AlertType }) => {
      const params = new URLSearchParams();
      if (filters?.severity) params.set('severity', filters.severity);
      if (filters?.type) params.set('type', filters.type);
      return this.request<{ success: boolean; alerts: SecurityAlert[]; count: number }>(
        `/api/v1/security/alerts?${params}`
      );
    },

    getAlertStats: (days = 30) =>
      this.request<{ success: boolean; stats: AlertStats }>(
        `/api/v1/security/alerts/stats?days=${days}`
      ),

    acknowledgeAlert: (alertId: string) =>
      this.request<{ success: boolean; alert: SecurityAlert }>(
        `/api/v1/security/alerts/${alertId}/acknowledge`,
        { method: 'POST' }
      ),

    resolveAlert: (alertId: string, data: { status: 'resolved' | 'false_positive'; notes?: string }) =>
      this.request<{ success: boolean; alert: SecurityAlert }>(
        `/api/v1/security/alerts/${alertId}/resolve`,
        {
          method: 'POST',
          body: JSON.stringify(data),
        }
      ),

    getAuditLogs: (filters?: {
      eventType?: SOC2SecurityEventType;
      category?: SOC2EventCategory;
      riskLevel?: RiskLevel;
      userId?: string;
      startDate?: string;
      endDate?: string;
      limit?: number;
      offset?: number;
    }) => {
      const params = new URLSearchParams();
      if (filters?.eventType) params.set('eventType', filters.eventType);
      if (filters?.category) params.set('category', filters.category);
      if (filters?.riskLevel) params.set('riskLevel', filters.riskLevel);
      if (filters?.userId) params.set('userId', filters.userId);
      if (filters?.startDate) params.set('startDate', filters.startDate);
      if (filters?.endDate) params.set('endDate', filters.endDate);
      if (filters?.limit) params.set('limit', String(filters.limit));
      if (filters?.offset) params.set('offset', String(filters.offset));
      return this.request<{
        success: boolean;
        entries: AuditLogEntry[];
        count: number;
        pagination: { limit: number; offset: number };
      }>(`/api/v1/security/audit-logs?${params}`);
    },

    getAuditLogStats: (hours = 24) =>
      this.request<{ success: boolean; stats: AuditLogStats }>(
        `/api/v1/security/audit-logs/stats?hours=${hours}`
      ),

    exportAuditLogs: (startDate: string, endDate: string, format: 'json' | 'csv' = 'json') =>
      this.request<string>(
        `/api/v1/security/audit-logs/export?startDate=${startDate}&endDate=${endDate}&format=${format}`
      ),

    getLoginHistory: (limit = 50) =>
      this.request<{ success: boolean; history: LoginAttempt[]; count: number }>(
        `/api/v1/security/login-history?limit=${limit}`
      ),

    getFeatureFlags: () =>
      this.request<{ success: boolean; features: SOC2FeatureFlags }>(
        '/api/v1/security/feature-flags'
      ),
  };

  // Access Reviews (CC6.3)
  accessReviews = {
    getCampaigns: () =>
      this.request<{ success: boolean; campaigns: AccessReviewCampaign[]; count: number }>(
        '/api/v1/access-reviews/campaigns'
      ),

    getCampaign: (campaignId: string) =>
      this.request<{ success: boolean; campaign: AccessReviewCampaign }>(
        `/api/v1/access-reviews/campaigns/${campaignId}`
      ),

    createCampaign: (data: { name: string; description?: string; dueDate: string; autoPopulate?: boolean }) =>
      this.request<{ success: boolean; campaign: AccessReviewCampaign }>(
        '/api/v1/access-reviews/campaigns',
        {
          method: 'POST',
          body: JSON.stringify(data),
        }
      ),

    startCampaign: (campaignId: string) =>
      this.request<{ success: boolean; campaign: AccessReviewCampaign }>(
        `/api/v1/access-reviews/campaigns/${campaignId}/start`,
        { method: 'POST' }
      ),

    completeCampaign: (campaignId: string) =>
      this.request<{
        success: boolean;
        campaign: AccessReviewCampaign;
        summary: { total: number; approved: number; revoked: number; modified: number; deferred: number };
      }>(`/api/v1/access-reviews/campaigns/${campaignId}/complete`, {
        method: 'POST',
      }),

    getCampaignItems: (campaignId: string) =>
      this.request<{ success: boolean; items: AccessReviewItem[]; count: number }>(
        `/api/v1/access-reviews/campaigns/${campaignId}/items`
      ),

    submitDecision: (itemId: string, data: { decision: ReviewDecision; notes?: string }) =>
      this.request<{ success: boolean; item: AccessReviewItem }>(
        `/api/v1/access-reviews/items/${itemId}/decide`,
        {
          method: 'POST',
          body: JSON.stringify(data),
        }
      ),

    getOrphanAccounts: () =>
      this.request<{ success: boolean; accounts: OrphanAccount[]; count: number }>(
        '/api/v1/access-reviews/orphan-accounts'
      ),

    getOverPrivilegedUsers: () =>
      this.request<{ success: boolean; users: OverPrivilegedUser[]; count: number }>(
        '/api/v1/access-reviews/over-privileged'
      ),
  };

  // Recovery Testing (A1.2)
  recoveryTesting = {
    getTargets: () =>
      this.request<{ success: boolean; targets: RecoveryTargets }>(
        '/api/v1/recovery-testing/targets'
      ),

    getLatestTest: () =>
      this.request<{ success: boolean; test: RecoveryTest | null }>(
        '/api/v1/recovery-testing/latest'
      ),

    getTests: (limit = 10) =>
      this.request<{ success: boolean; tests: RecoveryTest[]; count: number }>(
        `/api/v1/recovery-testing/tests?limit=${limit}`
      ),

    getTest: (testId: string) =>
      this.request<{ success: boolean; test: RecoveryTest }>(
        `/api/v1/recovery-testing/tests/${testId}`
      ),

    startTest: (data: { testType: RecoveryTestType; backupId?: string }) =>
      this.request<{ success: boolean; test: RecoveryTest }>(
        '/api/v1/recovery-testing/test',
        {
          method: 'POST',
          body: JSON.stringify(data),
        }
      ),

    getSchedule: () =>
      this.request<{ success: boolean; schedule: RecoverySchedule | null }>(
        '/api/v1/recovery-testing/schedule'
      ),

    updateSchedule: (data: { frequency: 'weekly' | 'monthly' | 'quarterly'; enabled: boolean }) =>
      this.request<{ success: boolean; schedule: RecoverySchedule }>(
        '/api/v1/recovery-testing/schedule',
        {
          method: 'PUT',
          body: JSON.stringify(data),
        }
      ),

    getComplianceReport: (startDate?: string, endDate?: string) => {
      const params = new URLSearchParams();
      if (startDate) params.set('startDate', startDate);
      if (endDate) params.set('endDate', endDate);
      return this.request<{ success: boolean; report: ComplianceReport }>(
        `/api/v1/recovery-testing/compliance-report?${params}`
      );
    },
  };

  // =============================================================================
  // MCP API KEYS
  // =============================================================================

  apiKeys = {
    list: () =>
      this.request<{ success: boolean; apiKeys: ApiKey[]; count: number }>(
        '/api/v1/api-keys'
      ),

    get: (id: string) =>
      this.request<{ success: boolean; apiKey: ApiKey }>(
        `/api/v1/api-keys/${id}`
      ),

    create: (data: {
      name: string;
      scopes?: ApiKeyScope[];
      role?: ApiKeyRole;
      environment?: ApiKeyEnvironment;
      expiresAt?: string;
      description?: string;
      projectAccess?: string[];
    }) =>
      this.request<{
        success: boolean;
        apiKey: ApiKeyWithSecret;
        message: string;
      }>('/api/v1/api-keys', {
        method: 'POST',
        body: JSON.stringify(data),
      }),

    update: (id: string, data: {
      name?: string;
      scopes?: ApiKeyScope[];
      description?: string;
      expiresAt?: string | null;
      projectAccess?: string[];
    }) =>
      this.request<{ success: boolean; apiKey: ApiKey }>(
        `/api/v1/api-keys/${id}`,
        {
          method: 'PATCH',
          body: JSON.stringify(data),
        }
      ),

    revoke: (id: string, reason?: string) =>
      this.request<{ success: boolean; message: string }>(
        `/api/v1/api-keys/${id}`,
        {
          method: 'DELETE',
          body: JSON.stringify({ reason }),
        }
      ),

    rotate: (id: string) =>
      this.request<{
        success: boolean;
        apiKey: ApiKeyWithSecret;
        message: string;
      }>(`/api/v1/api-keys/${id}/rotate`, {
        method: 'POST',
      }),

    getAudit: (id: string, limit = 50, offset = 0) =>
      this.request<{
        success: boolean;
        audit: ApiKeyAuditEntry[];
        count: number;
        pagination: { limit: number; offset: number };
      }>(`/api/v1/api-keys/${id}/audit?limit=${limit}&offset=${offset}`),

    getMonthlyUsage: () =>
      this.request<{
        success: boolean;
        usage: ApiKeyUsageStats;
        period: { start: string; end: string };
      }>('/api/v1/api-keys/usage/monthly'),
  };
}

// Export singleton instance
export const api = new VaultbrixAPI();

// Export class for custom instances
export { VaultbrixAPI };
