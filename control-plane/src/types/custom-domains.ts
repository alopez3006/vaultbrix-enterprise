/**
 * Vaultbrix Custom Domains - TypeScript Types
 * ============================================
 * Types for custom domain management, DNS verification, and SSL provisioning.
 */

// =============================================================================
// Domain Status Types
// =============================================================================

export type DomainStatus =
  | 'pending_verification'
  | 'verification_in_progress'
  | 'verification_failed'
  | 'pending_ssl'
  | 'ssl_provisioning'
  | 'ssl_failed'
  | 'active'
  | 'suspended'
  | 'deleted';

export type SSLStatus = 'pending' | 'provisioning' | 'active' | 'expired' | 'error';
export type VerificationType = 'cname' | 'txt' | 'http';

// =============================================================================
// Core Domain Types
// =============================================================================

export interface CustomDomain {
  id: string;
  tenant_id: string;
  domain: string;
  target_subdomain: string | null;
  verification_token: string;
  verification_type: VerificationType;
  status: DomainStatus;
  ssl_status: SSLStatus;
  ssl_expires_at: Date | null;
  ssl_issuer: string | null;
  verification_attempts: number;
  last_verification_at: Date | null;
  verification_error: string | null;
  activated_at: Date | null;
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
}

export interface CreateDomainInput {
  domain: string;
}

// =============================================================================
// DNS Types
// =============================================================================

export interface DNSRecord {
  type: 'CNAME' | 'TXT' | 'A' | 'AAAA';
  name: string;
  value: string;
  ttl?: number;
}

export interface DNSCheckResult {
  success: boolean;
  records: DNSRecord[];
  error?: string;
}

// =============================================================================
// Verification Types
// =============================================================================

export interface DomainVerificationResult {
  success: boolean;
  status: DomainStatus;
  dnsRecordsFound: DNSRecord[];
  expectedRecord: DNSRecord;
  errorCode?: string;
  errorMessage?: string;
}

export interface DomainVerificationInstructions {
  domain: string;
  verificationType: VerificationType;
  instructions: {
    recordType: string;
    recordName: string;
    recordValue: string;
    targetHost: string;
    txtRecordName?: string;
    txtRecordValue?: string;
  };
  estimatedPropagationTime: string;
}

export interface VerificationLog {
  id: string;
  domain_id: string;
  verification_type: VerificationType;
  result: 'success' | 'failure' | 'pending';
  dns_records_found: DNSRecord[];
  expected_record: DNSRecord | null;
  error_code: string | null;
  error_message: string | null;
  started_at: Date;
  completed_at: Date | null;
  duration_ms: number | null;
}

// =============================================================================
// API Response Types
// =============================================================================

export interface DomainResult {
  id: string;
  tenantId: string;
  domain: string;
  targetSubdomain: string | null;
  status: DomainStatus;
  sslStatus: SSLStatus;
  verificationInstructions: DomainVerificationInstructions | null;
  createdAt: Date;
  activatedAt: Date | null;
}

export interface DomainListResponse {
  success: boolean;
  domains: DomainResult[];
  count: number;
}

export interface AddDomainResponse {
  success: boolean;
  domain: DomainResult;
  message: string;
}

export interface VerifyDomainResponse {
  success: boolean;
  verification: DomainVerificationResult;
  message: string;
}

// =============================================================================
// Caddy Integration Types
// =============================================================================

export interface CaddyRouteConfig {
  '@id': string;
  match: Array<{ host: string[] }>;
  handle: CaddyHandler[];
  terminal: boolean;
}

export interface CaddyHandler {
  handler: string;
  routes?: CaddyRoute[];
  upstreams?: Array<{ dial: string }>;
  transport?: {
    protocol: string;
    tls?: {
      server_name: string;
    };
  };
  headers?: {
    request?: {
      set?: Record<string, string[]>;
    };
  };
}

export interface CaddyRoute {
  handle: CaddyHandler[];
}

export interface CaddyUpdateResult {
  success: boolean;
  error?: string;
}

// =============================================================================
// Plan Limits
// =============================================================================

export interface DomainPlanLimits {
  custom_domains: number;
  allowed: boolean;
}

export const DOMAIN_LIMITS: Record<string, DomainPlanLimits> = {
  free: { custom_domains: 0, allowed: false },
  pro: { custom_domains: 1, allowed: true },
  enterprise: { custom_domains: 5, allowed: true },
};

// =============================================================================
// Configuration
// =============================================================================

export interface DomainConfig {
  vaultbrixDomain: string;
  acmeCnameTarget: string;
  caddyAdminUrl: string;
  verificationTTLDays: number;
  maxVerificationAttempts: number;
}

export const DEFAULT_DOMAIN_CONFIG: DomainConfig = {
  vaultbrixDomain: 'vaultbrix.com',
  acmeCnameTarget: 'acme.vaultbrix.com',
  caddyAdminUrl: 'http://localhost:2019',
  verificationTTLDays: 7,
  maxVerificationAttempts: 10,
};
