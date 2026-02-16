/**
 * Security Monitoring Service (SOC 2 CC7.2)
 * ==========================================
 * Provides threat detection and security monitoring capabilities:
 * - Brute force detection and account lockout
 * - Geo-anomaly detection (impossible travel)
 * - Security alert management
 * - Suspicious activity pattern detection
 *
 * SOC 2 Controls:
 * - CC7.2: Security monitoring and threat detection
 * - CC7.3: Security incident detection
 * - CC6.1: Authentication anomaly detection
 */

import { sql } from '../db/queries';
import { logger } from '../lib/logger';
import { emailService } from './email';
import { securityAuditService } from './audit';

// =============================================================================
// TYPES
// =============================================================================

export type AlertSeverity = 'low' | 'medium' | 'high' | 'critical';
export type AlertStatus = 'open' | 'acknowledged' | 'resolved' | 'false_positive';
export type AlertType =
  | 'brute_force'
  | 'geo_anomaly'
  | 'unusual_api_activity'
  | 'privilege_escalation'
  | 'data_exfiltration'
  | 'unauthorized_access'
  | 'suspicious_pattern';

export interface SecurityAlert {
  id: string;
  tenantId: string;
  alertType: AlertType;
  severity: AlertSeverity;
  title: string;
  description: string;
  sourceIp?: string;
  affectedResources?: string[];
  status: AlertStatus;
  acknowledgedBy?: string;
  acknowledgedAt?: Date;
  resolvedAt?: Date;
  createdAt: Date;
}

export interface LoginAttempt {
  id: string;
  tenantId?: string;
  userId?: string;
  email: string;
  ipAddress: string;
  userAgent?: string;
  success: boolean;
  failureReason?: string;
  geoLocation?: {
    country?: string;
    city?: string;
    latitude?: number;
    longitude?: number;
  };
  createdAt: Date;
}

export interface BruteForceResult {
  blocked: boolean;
  attemptsCount: number;
  lockoutUntil?: Date;
  remainingAttempts: number;
}

export interface GeoAnomalyResult {
  anomalyDetected: boolean;
  previousLocation?: {
    country?: string;
    city?: string;
  };
  currentLocation?: {
    country?: string;
    city?: string;
  };
  distanceKm?: number;
  timeDiffMinutes?: number;
  velocityKmH?: number;
}

// =============================================================================
// CONSTANTS
// =============================================================================

/** Number of failed attempts before account lockout */
const BRUTE_FORCE_THRESHOLD = 5;

/** Time window in minutes for counting failed attempts */
const BRUTE_FORCE_WINDOW_MINUTES = 15;

/** Progressive lockout durations based on failed attempts (SOC 2 CC7.2) */
const PROGRESSIVE_LOCKOUT_DURATIONS = [
  { attempts: 5, minutes: 15 },
  { attempts: 10, minutes: 60 },
  { attempts: 15, minutes: 240 },
  { attempts: 20, minutes: 1440 }, // 24 hours
];

/** IP-based lockout threshold (more aggressive) */
const IP_MAX_ATTEMPTS = 20;

/** Maximum possible travel speed (km/h) - anything faster is impossible */
const IMPOSSIBLE_TRAVEL_VELOCITY_KMH = 1000;

/** Minimum time between logins to check for geo anomaly (minutes) */
const GEO_CHECK_WINDOW_MINUTES = 60;

/**
 * Get lockout duration based on failed attempts (progressive)
 */
function getLockoutDuration(failedAttempts: number): number {
  const config = PROGRESSIVE_LOCKOUT_DURATIONS
    .slice()
    .reverse()
    .find((c) => failedAttempts >= c.attempts);
  return config?.minutes || PROGRESSIVE_LOCKOUT_DURATIONS[0].minutes;
}

// =============================================================================
// SECURITY MONITORING SERVICE
// =============================================================================

export const securityMonitoringService = {
  // ===========================================================================
  // LOGIN ATTEMPT TRACKING
  // ===========================================================================

  /**
   * Record a login attempt for security monitoring
   */
  async recordLoginAttempt(params: {
    tenantId?: string;
    userId?: string;
    email: string;
    ipAddress: string;
    userAgent?: string;
    success: boolean;
    failureReason?: string;
    geoLocation?: LoginAttempt['geoLocation'];
  }): Promise<string> {
    const [result] = await sql`
      INSERT INTO _vaultbrix.login_attempts (
        tenant_id,
        user_id,
        email,
        ip_address,
        user_agent,
        success,
        failure_reason,
        geo_location
      )
      VALUES (
        ${params.tenantId || null}::uuid,
        ${params.userId || null},
        ${params.email},
        ${params.ipAddress},
        ${params.userAgent || null},
        ${params.success},
        ${params.failureReason || null},
        ${params.geoLocation ? JSON.stringify(params.geoLocation) : null}::jsonb
      )
      RETURNING id
    `;

    // Log to security audit
    if (params.tenantId) {
      await securityAuditService.log({
        tenantId: params.tenantId,
        userId: params.userId,
        eventType: params.success ? 'login_success' : 'login_failure',
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
        geoLocation: params.geoLocation,
        details: {
          email: params.email,
          failureReason: params.failureReason,
        },
      });
    }

    return result.id;
  },

  /**
   * Check if login should be blocked due to brute force attempts
   * Uses progressive lockout durations (SOC 2 CC7.2)
   */
  async checkBruteForce(email: string, ipAddress: string): Promise<BruteForceResult> {
    // First check if there's an active lockout in account_lockouts table
    const [activeLockout] = await sql`
      SELECT locked_until, failed_attempts
      FROM _vaultbrix.account_lockouts
      WHERE (email = ${email} OR ip_address = ${ipAddress}::inet)
        AND unlocked_at IS NULL
        AND locked_until > NOW()
      ORDER BY locked_until DESC
      LIMIT 1
    `;

    if (activeLockout) {
      return {
        blocked: true,
        attemptsCount: activeLockout.failed_attempts,
        lockoutUntil: new Date(activeLockout.locked_until),
        remainingAttempts: 0,
      };
    }

    // Check using database helper function
    const [result] = await sql`
      SELECT
        _vaultbrix.get_failed_login_count(${email}, ${ipAddress}, ${BRUTE_FORCE_WINDOW_MINUTES}) as attempts,
        _vaultbrix.is_account_locked(${email}, ${ipAddress}) as is_locked
    `;

    const attemptsCount = parseInt(result.attempts, 10) || 0;
    const isLocked = result.is_locked;

    if (isLocked || attemptsCount >= BRUTE_FORCE_THRESHOLD) {
      // Use progressive lockout duration
      const lockoutMinutes = getLockoutDuration(attemptsCount);
      const lockoutUntil = new Date(Date.now() + lockoutMinutes * 60 * 1000);

      // Create explicit lockout record
      await this.createLockout({
        email,
        ipAddress,
        failedAttempts: attemptsCount,
        reason: 'brute_force',
      });

      return {
        blocked: true,
        attemptsCount,
        lockoutUntil,
        remainingAttempts: 0,
      };
    }

    return {
      blocked: false,
      attemptsCount,
      remainingAttempts: BRUTE_FORCE_THRESHOLD - attemptsCount,
    };
  },

  /**
   * Create an explicit lockout record (SOC 2 CC7.2)
   */
  async createLockout(params: {
    email?: string;
    ipAddress?: string;
    failedAttempts: number;
    reason: string;
    tenantId?: string;
  }): Promise<void> {
    const lockoutMinutes = getLockoutDuration(params.failedAttempts);
    const lockedUntil = new Date(Date.now() + lockoutMinutes * 60 * 1000);

    await sql`
      INSERT INTO _vaultbrix.account_lockouts (
        lockout_type,
        email,
        ip_address,
        reason,
        failed_attempts,
        locked_until,
        tenant_id
      )
      VALUES (
        ${params.email && params.ipAddress ? 'both' : params.email ? 'email' : 'ip'},
        ${params.email || null},
        ${params.ipAddress ? params.ipAddress : null}::inet,
        ${params.reason},
        ${params.failedAttempts},
        ${lockedUntil},
        ${params.tenantId || null}::uuid
      )
    `;

    logger.warn(
      {
        email: params.email,
        ip: params.ipAddress,
        lockedUntil,
        failedAttempts: params.failedAttempts,
      },
      'Account lockout created (progressive)'
    );
  },

  /**
   * Manually unlock an account (SOC 2 CC7.2)
   */
  async unlockAccount(params: {
    email?: string;
    ipAddress?: string;
    unlockedBy: string;
  }): Promise<number> {
    const result = await sql`
      UPDATE _vaultbrix.account_lockouts
      SET unlocked_at = NOW(), unlocked_by = ${params.unlockedBy}
      WHERE unlocked_at IS NULL
        AND locked_until > NOW()
        AND (
          (${params.email || null} IS NOT NULL AND email = ${params.email || null}) OR
          (${params.ipAddress || null} IS NOT NULL AND ip_address = ${params.ipAddress || null}::inet)
        )
    `;

    if (result.count > 0) {
      logger.info(
        { email: params.email, ip: params.ipAddress, unlockedBy: params.unlockedBy },
        'Account manually unlocked'
      );
    }

    return result.count;
  },

  /**
   * Cleanup expired lockouts and old login attempts (scheduled job)
   */
  async cleanupLockouts(): Promise<{ expiredLockouts: number; oldAttempts: number }> {
    // Auto-unlock expired lockouts
    const lockoutResult = await sql`
      UPDATE _vaultbrix.account_lockouts
      SET unlocked_at = NOW(), unlocked_by = 'auto'
      WHERE unlocked_at IS NULL AND locked_until < NOW()
    `;

    // Delete old login attempts (keep 30 days)
    const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const attemptResult = await sql`
      DELETE FROM _vaultbrix.login_attempts
      WHERE created_at < ${cutoff}
    `;

    if (lockoutResult.count > 0 || attemptResult.count > 0) {
      logger.info(
        { expiredLockouts: lockoutResult.count, oldAttempts: attemptResult.count },
        'Brute force cleanup completed'
      );
    }

    return {
      expiredLockouts: lockoutResult.count,
      oldAttempts: attemptResult.count,
    };
  },

  /**
   * Get login history for a user/email
   */
  async getLoginHistory(
    email: string,
    options: { limit?: number; includeSuccessful?: boolean } = {}
  ): Promise<LoginAttempt[]> {
    const { limit = 50, includeSuccessful = true } = options;

    const attempts = await sql`
      SELECT * FROM _vaultbrix.login_attempts
      WHERE email = ${email}
        ${includeSuccessful ? sql`` : sql`AND success = false`}
      ORDER BY created_at DESC
      LIMIT ${limit}
    `;

    return attempts.map(this.formatLoginAttempt);
  },

  // ===========================================================================
  // GEO-ANOMALY DETECTION
  // ===========================================================================

  /**
   * Detect impossible travel / geo anomaly
   * Checks if user could physically travel between login locations
   */
  async detectGeoAnomaly(
    userId: string,
    currentLocation: LoginAttempt['geoLocation'],
    currentIp: string
  ): Promise<GeoAnomalyResult> {
    if (!currentLocation?.latitude || !currentLocation?.longitude) {
      return { anomalyDetected: false };
    }

    // Get last successful login with geo data
    const [lastLogin] = await sql`
      SELECT geo_location, created_at
      FROM _vaultbrix.login_attempts
      WHERE user_id = ${userId}
        AND success = true
        AND geo_location IS NOT NULL
        AND ip_address != ${currentIp}
      ORDER BY created_at DESC
      LIMIT 1
    `;

    if (!lastLogin?.geo_location?.latitude || !lastLogin?.geo_location?.longitude) {
      return { anomalyDetected: false };
    }

    const previousLocation = lastLogin.geo_location;
    const timeDiffMs = Date.now() - new Date(lastLogin.created_at).getTime();
    const timeDiffMinutes = timeDiffMs / (1000 * 60);

    // Skip check if too long ago
    if (timeDiffMinutes > GEO_CHECK_WINDOW_MINUTES * 24) {
      return { anomalyDetected: false };
    }

    // Calculate distance using Haversine formula
    const distanceKm = this.calculateDistance(
      previousLocation.latitude,
      previousLocation.longitude,
      currentLocation.latitude,
      currentLocation.longitude
    );

    // Calculate required velocity
    const timeDiffHours = timeDiffMinutes / 60;
    const velocityKmH = timeDiffHours > 0 ? distanceKm / timeDiffHours : 0;

    const anomalyDetected = velocityKmH > IMPOSSIBLE_TRAVEL_VELOCITY_KMH;

    return {
      anomalyDetected,
      previousLocation: {
        country: previousLocation.country,
        city: previousLocation.city,
      },
      currentLocation: {
        country: currentLocation.country,
        city: currentLocation.city,
      },
      distanceKm: Math.round(distanceKm),
      timeDiffMinutes: Math.round(timeDiffMinutes),
      velocityKmH: Math.round(velocityKmH),
    };
  },

  /**
   * Calculate distance between two points using Haversine formula
   */
  calculateDistance(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number
  ): number {
    const R = 6371; // Earth's radius in km
    const dLat = this.toRad(lat2 - lat1);
    const dLon = this.toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(this.toRad(lat1)) *
        Math.cos(this.toRad(lat2)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  },

  toRad(deg: number): number {
    return deg * (Math.PI / 180);
  },

  // ===========================================================================
  // SECURITY ALERTS
  // ===========================================================================

  /**
   * Create a new security alert
   */
  async createAlert(params: {
    tenantId: string;
    alertType: AlertType;
    severity: AlertSeverity;
    title: string;
    description: string;
    sourceIp?: string;
    affectedResources?: string[];
  }): Promise<SecurityAlert> {
    const [result] = await sql`
      INSERT INTO _vaultbrix.security_alerts (
        tenant_id,
        alert_type,
        severity,
        title,
        description,
        source_ip,
        affected_resources,
        status
      )
      VALUES (
        ${params.tenantId}::uuid,
        ${params.alertType},
        ${params.severity},
        ${params.title},
        ${params.description},
        ${params.sourceIp || null},
        ${params.affectedResources ? JSON.stringify(params.affectedResources) : null}::jsonb,
        'open'
      )
      RETURNING *
    `;

    const alert = this.formatAlert(result);

    // Log to security audit
    await securityAuditService.log({
      tenantId: params.tenantId,
      eventType: 'suspicious_activity_detected',
      ipAddress: params.sourceIp || 'unknown',
      riskLevel: params.severity === 'critical' ? 'critical' :
                 params.severity === 'high' ? 'high' : 'medium',
      details: {
        alertId: alert.id,
        alertType: params.alertType,
        title: params.title,
      },
    });

    // Send email notification for high/critical alerts
    if (params.severity === 'high' || params.severity === 'critical') {
      await this.notifyAlertCreated(alert);
    }

    logger.warn(
      {
        alertId: alert.id,
        tenantId: params.tenantId,
        alertType: params.alertType,
        severity: params.severity,
      },
      `Security alert created: ${params.title}`
    );

    return alert;
  },

  /**
   * Get active (open/acknowledged) alerts for a tenant
   */
  async getActiveAlerts(
    tenantId: string,
    options: { severity?: AlertSeverity; alertType?: AlertType } = {}
  ): Promise<SecurityAlert[]> {
    const { severity, alertType } = options;

    const alerts = await sql`
      SELECT * FROM _vaultbrix.security_alerts
      WHERE tenant_id = ${tenantId}::uuid
        AND status IN ('open', 'acknowledged')
        ${severity ? sql`AND severity = ${severity}` : sql``}
        ${alertType ? sql`AND alert_type = ${alertType}` : sql``}
      ORDER BY
        CASE severity
          WHEN 'critical' THEN 1
          WHEN 'high' THEN 2
          WHEN 'medium' THEN 3
          WHEN 'low' THEN 4
        END,
        created_at DESC
    `;

    return alerts.map(this.formatAlert);
  },

  /**
   * Acknowledge a security alert
   */
  async acknowledgeAlert(
    alertId: string,
    userId: string
  ): Promise<SecurityAlert | null> {
    const [result] = await sql`
      UPDATE _vaultbrix.security_alerts
      SET
        status = 'acknowledged',
        acknowledged_by = ${userId},
        acknowledged_at = NOW()
      WHERE id = ${alertId}::uuid
      RETURNING *
    `;

    if (!result) return null;

    logger.info(
      { alertId, userId },
      'Security alert acknowledged'
    );

    return this.formatAlert(result);
  },

  /**
   * Resolve a security alert
   */
  async resolveAlert(
    alertId: string,
    resolution: { status: 'resolved' | 'false_positive'; notes?: string }
  ): Promise<SecurityAlert | null> {
    const [result] = await sql`
      UPDATE _vaultbrix.security_alerts
      SET
        status = ${resolution.status},
        resolved_at = NOW()
      WHERE id = ${alertId}::uuid
      RETURNING *
    `;

    if (!result) return null;

    logger.info(
      { alertId, status: resolution.status, notes: resolution.notes },
      'Security alert resolved'
    );

    return this.formatAlert(result);
  },

  /**
   * Get alert statistics for dashboard
   */
  async getAlertStats(
    tenantId: string,
    days: number = 30
  ): Promise<{
    openCount: number;
    acknowledgedCount: number;
    resolvedCount: number;
    bySeverity: Record<AlertSeverity, number>;
    byType: Record<AlertType, number>;
    averageResolutionHours: number;
  }> {
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const [stats] = await sql`
      SELECT
        COUNT(*) FILTER (WHERE status = 'open') as open_count,
        COUNT(*) FILTER (WHERE status = 'acknowledged') as acknowledged_count,
        COUNT(*) FILTER (WHERE status IN ('resolved', 'false_positive')) as resolved_count,
        COUNT(*) FILTER (WHERE severity = 'low') as low_count,
        COUNT(*) FILTER (WHERE severity = 'medium') as medium_count,
        COUNT(*) FILTER (WHERE severity = 'high') as high_count,
        COUNT(*) FILTER (WHERE severity = 'critical') as critical_count,
        COUNT(*) FILTER (WHERE alert_type = 'brute_force') as brute_force_count,
        COUNT(*) FILTER (WHERE alert_type = 'geo_anomaly') as geo_anomaly_count,
        COUNT(*) FILTER (WHERE alert_type = 'unusual_api_activity') as unusual_api_count,
        COUNT(*) FILTER (WHERE alert_type = 'privilege_escalation') as privilege_escalation_count,
        COUNT(*) FILTER (WHERE alert_type = 'data_exfiltration') as data_exfiltration_count,
        COUNT(*) FILTER (WHERE alert_type = 'unauthorized_access') as unauthorized_access_count,
        COUNT(*) FILTER (WHERE alert_type = 'suspicious_pattern') as suspicious_pattern_count,
        AVG(EXTRACT(EPOCH FROM (resolved_at - created_at)) / 3600)
          FILTER (WHERE resolved_at IS NOT NULL) as avg_resolution_hours
      FROM _vaultbrix.security_alerts
      WHERE tenant_id = ${tenantId}::uuid
        AND created_at >= ${since}
    `;

    return {
      openCount: parseInt(stats.open_count, 10) || 0,
      acknowledgedCount: parseInt(stats.acknowledged_count, 10) || 0,
      resolvedCount: parseInt(stats.resolved_count, 10) || 0,
      bySeverity: {
        low: parseInt(stats.low_count, 10) || 0,
        medium: parseInt(stats.medium_count, 10) || 0,
        high: parseInt(stats.high_count, 10) || 0,
        critical: parseInt(stats.critical_count, 10) || 0,
      },
      byType: {
        brute_force: parseInt(stats.brute_force_count, 10) || 0,
        geo_anomaly: parseInt(stats.geo_anomaly_count, 10) || 0,
        unusual_api_activity: parseInt(stats.unusual_api_count, 10) || 0,
        privilege_escalation: parseInt(stats.privilege_escalation_count, 10) || 0,
        data_exfiltration: parseInt(stats.data_exfiltration_count, 10) || 0,
        unauthorized_access: parseInt(stats.unauthorized_access_count, 10) || 0,
        suspicious_pattern: parseInt(stats.suspicious_pattern_count, 10) || 0,
      },
      averageResolutionHours: parseFloat(stats.avg_resolution_hours) || 0,
    };
  },

  // ===========================================================================
  // SUSPICIOUS PATTERN DETECTION
  // ===========================================================================

  /**
   * Run periodic security scan for suspicious patterns
   * Called by scheduler every 5 minutes
   */
  async runSecurityScan(): Promise<{
    bruteForceDetections: number;
    geoAnomalies: number;
    alertsCreated: number;
  }> {
    let bruteForceDetections = 0;
    let geoAnomalies = 0;
    let alertsCreated = 0;

    const scanStart = Date.now();

    // Check for brute force attacks in last 15 minutes
    const bruteForceAttempts = await sql`
      SELECT
        email,
        ip_address,
        tenant_id,
        COUNT(*) as attempt_count
      FROM _vaultbrix.login_attempts
      WHERE success = false
        AND created_at > NOW() - INTERVAL '${BRUTE_FORCE_WINDOW_MINUTES} minutes'
      GROUP BY email, ip_address, tenant_id
      HAVING COUNT(*) >= ${BRUTE_FORCE_THRESHOLD}
    `;

    for (const attempt of bruteForceAttempts) {
      bruteForceDetections++;

      // Check if alert already exists for this IP
      const [existing] = await sql`
        SELECT id FROM _vaultbrix.security_alerts
        WHERE tenant_id = ${attempt.tenant_id}::uuid
          AND alert_type = 'brute_force'
          AND source_ip = ${attempt.ip_address}
          AND status IN ('open', 'acknowledged')
          AND created_at > NOW() - INTERVAL '1 hour'
      `;

      if (!existing && attempt.tenant_id) {
        await this.createAlert({
          tenantId: attempt.tenant_id,
          alertType: 'brute_force',
          severity: 'high',
          title: 'Brute Force Attack Detected',
          description: `Multiple failed login attempts detected from IP ${attempt.ip_address} for email ${attempt.email}. ${attempt.attempt_count} attempts in the last ${BRUTE_FORCE_WINDOW_MINUTES} minutes.`,
          sourceIp: attempt.ip_address,
          affectedResources: [attempt.email],
        });
        alertsCreated++;
      }
    }

    const scanDuration = Date.now() - scanStart;

    logger.info(
      {
        bruteForceDetections,
        geoAnomalies,
        alertsCreated,
        durationMs: scanDuration,
      },
      'Security scan completed'
    );

    return { bruteForceDetections, geoAnomalies, alertsCreated };
  },

  /**
   * Escalate unacknowledged critical alerts
   * Called by scheduler every 15 minutes
   */
  async escalateUnacknowledgedAlerts(): Promise<number> {
    // Find critical alerts open for more than 15 minutes
    const unacknowledged = await sql`
      SELECT * FROM _vaultbrix.security_alerts
      WHERE status = 'open'
        AND severity IN ('critical', 'high')
        AND created_at < NOW() - INTERVAL '15 minutes'
    `;

    let escalated = 0;

    for (const alert of unacknowledged) {
      // Get tenant owner email
      const [tenant] = await sql`
        SELECT t.id, u.email as owner_email
        FROM _vaultbrix.tenants t
        JOIN _vaultbrix.tenant_users tm ON tm.tenant_id = t.id AND tm.role = 'owner'
        JOIN auth.users u ON u.id::text = tm.user_id
        WHERE t.id = ${alert.tenant_id}::uuid
      `;

      if (tenant?.owner_email) {
        // Send escalation notification
        await emailService.sendSecurityIncident(
          tenant.owner_email,
          alert.title,
          alert.severity,
          `ESCALATION: ${alert.description}. This alert has been open for over 15 minutes without acknowledgment.`,
          alert.affected_resources || [],
          [
            'Acknowledge the alert in your security dashboard',
            'Investigate the source of the activity',
            'Take appropriate action based on findings',
          ]
        );
        escalated++;
      }
    }

    if (escalated > 0) {
      logger.warn(
        { escalated },
        'Escalated unacknowledged security alerts'
      );
    }

    return escalated;
  },

  // ===========================================================================
  // KNOWN DEVICES
  // ===========================================================================

  /**
   * Register a known device for a user
   */
  async registerKnownDevice(params: {
    tenantId: string;
    userId: string;
    deviceFingerprint: string;
    deviceName?: string;
    ipAddress: string;
    userAgent?: string;
  }): Promise<string> {
    const [result] = await sql`
      INSERT INTO _vaultbrix.known_devices (
        tenant_id,
        user_id,
        device_fingerprint,
        device_name,
        last_ip,
        last_user_agent
      )
      VALUES (
        ${params.tenantId}::uuid,
        ${params.userId},
        ${params.deviceFingerprint},
        ${params.deviceName || null},
        ${params.ipAddress},
        ${params.userAgent || null}
      )
      ON CONFLICT (tenant_id, user_id, device_fingerprint)
      DO UPDATE SET
        last_ip = ${params.ipAddress},
        last_user_agent = ${params.userAgent || null},
        last_seen_at = NOW()
      RETURNING id
    `;

    return result.id;
  },

  /**
   * Check if device is known for user
   */
  async isKnownDevice(
    tenantId: string,
    userId: string,
    deviceFingerprint: string
  ): Promise<boolean> {
    const [result] = await sql`
      SELECT EXISTS(
        SELECT 1 FROM _vaultbrix.known_devices
        WHERE tenant_id = ${tenantId}::uuid
          AND user_id = ${userId}
          AND device_fingerprint = ${deviceFingerprint}
          AND trusted = true
      ) as is_known
    `;

    return result.is_known;
  },

  // ===========================================================================
  // NOTIFICATIONS
  // ===========================================================================

  /**
   * Send notification when high/critical alert is created
   */
  async notifyAlertCreated(alert: SecurityAlert): Promise<void> {
    try {
      // Get tenant owner email
      const [tenant] = await sql`
        SELECT t.id, t.name, u.email as owner_email
        FROM _vaultbrix.tenants t
        JOIN _vaultbrix.tenant_users tm ON tm.tenant_id = t.id AND tm.role = 'owner'
        JOIN auth.users u ON u.id::text = tm.user_id
        WHERE t.id = ${alert.tenantId}::uuid
      `;

      if (tenant?.owner_email) {
        await emailService.sendSecurityIncident(
          tenant.owner_email,
          alert.title,
          alert.severity,
          alert.description,
          alert.affectedResources || [],
          [
            'Review the alert in your security dashboard',
            'Investigate the source of the activity',
            'Take appropriate action to mitigate the threat',
          ]
        );
      }
    } catch (error) {
      logger.error({ error, alertId: alert.id }, 'Failed to send alert notification');
    }
  },

  // ===========================================================================
  // FORMATTERS
  // ===========================================================================

  formatAlert(row: any): SecurityAlert {
    return {
      id: row.id,
      tenantId: row.tenant_id,
      alertType: row.alert_type,
      severity: row.severity,
      title: row.title,
      description: row.description,
      sourceIp: row.source_ip,
      affectedResources: row.affected_resources,
      status: row.status,
      acknowledgedBy: row.acknowledged_by,
      acknowledgedAt: row.acknowledged_at ? new Date(row.acknowledged_at) : undefined,
      resolvedAt: row.resolved_at ? new Date(row.resolved_at) : undefined,
      createdAt: new Date(row.created_at),
    };
  },

  formatLoginAttempt(row: any): LoginAttempt {
    return {
      id: row.id,
      tenantId: row.tenant_id,
      userId: row.user_id,
      email: row.email,
      ipAddress: row.ip_address,
      userAgent: row.user_agent,
      success: row.success,
      failureReason: row.failure_reason,
      geoLocation: row.geo_location,
      createdAt: new Date(row.created_at),
    };
  },
};
