/**
 * Vaultbrix Background Scheduler
 * ===============================
 * Runs periodic background jobs for maintenance tasks.
 *
 * SOC 2 Compliance Jobs:
 * - CC4.1: Security audit log cleanup
 * - CC6.3: Access review scheduling and reminders
 * - CC7.2: Security scan and alert escalation
 * - A1.2: Recovery test scheduling and compliance reports
 */

import { activityService } from './services/activity';
import { branchingService } from './services/branching';
import { backupService } from './services/backup';
import { pitrService } from './services/pitr';
import { domainService } from './services/domains';
import { securityAuditService } from './services/audit';
import { securityMonitoringService } from './services/security-monitoring';
import { accessReviewService } from './services/access-review';
import { recoveryTestingService } from './services/recovery-testing';
import { incidentResponseDrillService } from './services/incident-response-drills';
import { slaMetricsService } from './services/sla-metrics';
import { operationLoggingService } from './services/operation-logging';
import { healthAlertingService } from './services/health-alerting';

interface SchedulerConfig {
  idleTenantCheckInterval: number;    // ms
  expiredBranchCheckInterval: number;  // ms
  scheduledBackupInterval: number;     // ms
  expiredBackupCleanupInterval: number; // ms
  expiredRecoveryPointInterval: number; // ms
  activityLogCleanupInterval: number;  // ms
  sslRefreshInterval: number;          // ms
  pendingVerificationRetryInterval: number; // ms
  // SOC 2 Compliance Jobs
  securityScanInterval: number;         // ms
  alertEscalationInterval: number;      // ms
  securityAuditCleanupInterval: number; // ms
  accessReviewScheduleInterval: number; // ms
  accessReviewReminderInterval: number; // ms
  recoveryTestScheduleInterval: number; // ms
  complianceReportInterval: number;     // ms
  // Processing Integrity Jobs (PI1.x)
  lockoutCleanupInterval: number;       // ms - CC7.2
  irDrillReminderInterval: number;      // ms - CC7.4
  slaMetricsCleanupInterval: number;    // ms - PI1.3
  operationLogCleanupInterval: number;  // ms - PI1.2
  // Health Alerting
  healthAlertInterval: number;          // ms - Admin alerts for service outages
}

const DEFAULT_CONFIG: SchedulerConfig = {
  idleTenantCheckInterval: 60_000,        // 1 minute
  expiredBranchCheckInterval: 300_000,    // 5 minutes
  scheduledBackupInterval: 60_000,        // 1 minute
  expiredBackupCleanupInterval: 3600_000, // 1 hour
  expiredRecoveryPointInterval: 3600_000, // 1 hour
  activityLogCleanupInterval: 86400_000,  // 24 hours
  sslRefreshInterval: 86400_000,          // 24 hours
  pendingVerificationRetryInterval: 3600_000, // 1 hour
  // SOC 2 Compliance Jobs
  securityScanInterval: 300_000,          // 5 minutes - CC7.2
  alertEscalationInterval: 900_000,       // 15 minutes - CC7.3
  securityAuditCleanupInterval: 86400_000, // 24 hours - CC4.1
  accessReviewScheduleInterval: 604800_000, // 7 days - CC6.3
  accessReviewReminderInterval: 86400_000, // 24 hours - CC6.3
  recoveryTestScheduleInterval: 86400_000, // 24 hours (checks monthly schedules) - A1.2
  complianceReportInterval: 604800_000,   // 7 days - A1.3
  // Processing Integrity Jobs (PI1.x)
  lockoutCleanupInterval: 3600_000,       // 1 hour - CC7.2
  irDrillReminderInterval: 86400_000,     // 24 hours - CC7.4
  slaMetricsCleanupInterval: 604800_000,  // 7 days - PI1.3
  operationLogCleanupInterval: 604800_000, // 7 days - PI1.2
  // Health Alerting
  healthAlertInterval: 300_000,           // 5 minutes - Admin alerts for service outages
};

class Scheduler {
  private intervals: NodeJS.Timeout[] = [];
  private config: SchedulerConfig;
  private running = false;

  constructor(config: Partial<SchedulerConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Start all scheduled jobs
   */
  start(): void {
    if (this.running) {
      console.log('[Scheduler] Already running');
      return;
    }

    console.log('[Scheduler] Starting background jobs...');
    this.running = true;

    // Scale-to-zero: Pause idle tenants
    this.intervals.push(
      setInterval(
        () => this.runJob('pauseIdleTenants', () => activityService.pauseIdleTenants()),
        this.config.idleTenantCheckInterval
      )
    );

    // Branching: Clean up expired branches
    this.intervals.push(
      setInterval(
        () => this.runJob('cleanupExpiredBranches', () => branchingService.cleanupExpiredBranches()),
        this.config.expiredBranchCheckInterval
      )
    );

    // Backups: Run scheduled backups
    this.intervals.push(
      setInterval(
        () => this.runJob('runScheduledBackups', () => backupService.runScheduledBackups()),
        this.config.scheduledBackupInterval
      )
    );

    // Backups: Clean up expired backups
    this.intervals.push(
      setInterval(
        () => this.runJob('cleanupExpiredBackups', () => backupService.cleanupExpiredBackups()),
        this.config.expiredBackupCleanupInterval
      )
    );

    // PITR: Clean up expired recovery points
    this.intervals.push(
      setInterval(
        () => this.runJob('cleanupExpiredRecoveryPoints', () => pitrService.cleanupExpiredPoints()),
        this.config.expiredRecoveryPointInterval
      )
    );

    // Activity: Clean up old activity logs
    this.intervals.push(
      setInterval(
        () => this.runJob('cleanupActivityLog', () => activityService.cleanupActivityLog(30)),
        this.config.activityLogCleanupInterval
      )
    );

    // Custom Domains: Refresh expiring SSL certificates
    this.intervals.push(
      setInterval(
        () => this.runJob('refreshExpiringSSL', () => domainService.refreshExpiringSSL()),
        this.config.sslRefreshInterval
      )
    );

    // Custom Domains: Retry pending domain verifications
    this.intervals.push(
      setInterval(
        () => this.runJob('retryPendingVerifications', () => domainService.retryPendingVerifications()),
        this.config.pendingVerificationRetryInterval
      )
    );

    // =========================================================================
    // SOC 2 COMPLIANCE JOBS
    // =========================================================================

    // CC7.2: Security scan - detect brute force and suspicious patterns
    this.intervals.push(
      setInterval(
        () => this.runJob('securityScan', () => securityMonitoringService.runSecurityScan()),
        this.config.securityScanInterval
      )
    );

    // CC7.3: Escalate unacknowledged critical alerts
    this.intervals.push(
      setInterval(
        () => this.runJob('alertEscalation', () => securityMonitoringService.escalateUnacknowledgedAlerts()),
        this.config.alertEscalationInterval
      )
    );

    // CC4.1: Clean up expired security audit logs based on plan retention
    this.intervals.push(
      setInterval(
        () => this.runJob('securityAuditCleanup', () => securityAuditService.cleanupExpiredLogs()),
        this.config.securityAuditCleanupInterval
      )
    );

    // CC6.3: Schedule quarterly access reviews for Pro/Enterprise
    this.intervals.push(
      setInterval(
        () => this.runJob('accessReviewSchedule', () => accessReviewService.scheduleQuarterlyReviews()),
        this.config.accessReviewScheduleInterval
      )
    );

    // CC6.3: Send reminders for pending access reviews
    this.intervals.push(
      setInterval(
        () => this.runJob('accessReviewReminders', () => accessReviewService.sendReviewReminders()),
        this.config.accessReviewReminderInterval
      )
    );

    // A1.2: Run scheduled recovery tests
    this.intervals.push(
      setInterval(
        () => this.runJob('recoveryTestSchedule', () => recoveryTestingService.runScheduledTests()),
        this.config.recoveryTestScheduleInterval
      )
    );

    // A1.3: Generate weekly compliance reports
    this.intervals.push(
      setInterval(
        () => this.runJob('complianceReports', () => recoveryTestingService.generateWeeklyReports()),
        this.config.complianceReportInterval
      )
    );

    // =========================================================================
    // PROCESSING INTEGRITY JOBS
    // =========================================================================

    // CC7.2: Cleanup expired lockouts and old login attempts
    this.intervals.push(
      setInterval(
        () => this.runJob('lockoutCleanup', () => securityMonitoringService.cleanupLockouts()),
        this.config.lockoutCleanupInterval
      )
    );

    // CC7.4: Send reminders for upcoming/overdue IR drills
    this.intervals.push(
      setInterval(
        () => this.runJob('irDrillReminders', () => incidentResponseDrillService.sendDrillReminders()),
        this.config.irDrillReminderInterval
      )
    );

    // PI1.3: Cleanup old SLA metrics (1 year retention)
    this.intervals.push(
      setInterval(
        () => this.runJob('slaMetricsCleanup', () => slaMetricsService.cleanup(365)),
        this.config.slaMetricsCleanupInterval
      )
    );

    // PI1.2: Cleanup old operation logs (90 day retention)
    this.intervals.push(
      setInterval(
        () => this.runJob('operationLogCleanup', () => operationLoggingService.cleanup(90)),
        this.config.operationLogCleanupInterval
      )
    );

    // =========================================================================
    // HEALTH ALERTING
    // =========================================================================

    // Admin alerts for service outages
    this.intervals.push(
      setInterval(
        () => this.runJob('healthAlert', () => healthAlertingService.checkHealthAndAlert()),
        this.config.healthAlertInterval
      )
    );

    console.log('[Scheduler] Started 20 background jobs (8 core + 11 SOC 2 + 1 alerting)');
  }

  /**
   * Stop all scheduled jobs
   */
  stop(): void {
    if (!this.running) {
      return;
    }

    console.log('[Scheduler] Stopping background jobs...');
    this.intervals.forEach(interval => clearInterval(interval));
    this.intervals = [];
    this.running = false;
    console.log('[Scheduler] Stopped');
  }

  /**
   * Run a job with error handling and logging
   */
  private async runJob<T>(name: string, job: () => Promise<T>): Promise<void> {
    const startTime = Date.now();
    try {
      const result = await job();
      const duration = Date.now() - startTime;

      // Only log if something happened
      if (Array.isArray(result) && result.length > 0) {
        console.log(`[Scheduler] ${name}: processed ${result.length} items in ${duration}ms`);
      } else if (typeof result === 'number' && result > 0) {
        console.log(`[Scheduler] ${name}: processed ${result} items in ${duration}ms`);
      }
    } catch (error) {
      console.error(`[Scheduler] ${name} failed:`, error);
    }
  }

  /**
   * Run a single job manually
   */
  async runOnce(jobName: string): Promise<any> {
    switch (jobName) {
      // Core jobs
      case 'pauseIdleTenants':
        return activityService.pauseIdleTenants();
      case 'cleanupExpiredBranches':
        return branchingService.cleanupExpiredBranches();
      case 'runScheduledBackups':
        return backupService.runScheduledBackups();
      case 'cleanupExpiredBackups':
        return backupService.cleanupExpiredBackups();
      case 'cleanupExpiredRecoveryPoints':
        return pitrService.cleanupExpiredPoints();
      case 'cleanupActivityLog':
        return activityService.cleanupActivityLog(30);
      case 'refreshExpiringSSL':
        return domainService.refreshExpiringSSL();
      case 'retryPendingVerifications':
        return domainService.retryPendingVerifications();
      // SOC 2 Compliance jobs
      case 'securityScan':
        return securityMonitoringService.runSecurityScan();
      case 'alertEscalation':
        return securityMonitoringService.escalateUnacknowledgedAlerts();
      case 'securityAuditCleanup':
        return securityAuditService.cleanupExpiredLogs();
      case 'accessReviewSchedule':
        return accessReviewService.scheduleQuarterlyReviews();
      case 'accessReviewReminders':
        return accessReviewService.sendReviewReminders();
      case 'recoveryTestSchedule':
        return recoveryTestingService.runScheduledTests();
      case 'complianceReports':
        return recoveryTestingService.generateWeeklyReports();
      // Processing Integrity jobs
      case 'lockoutCleanup':
        return securityMonitoringService.cleanupLockouts();
      case 'irDrillReminders':
        return incidentResponseDrillService.sendDrillReminders();
      case 'slaMetricsCleanup':
        return slaMetricsService.cleanup(365);
      case 'operationLogCleanup':
        return operationLoggingService.cleanup(90);
      // Health Alerting
      case 'healthAlert':
        return healthAlertingService.checkHealthAndAlert();
      default:
        throw new Error(`Unknown job: ${jobName}`);
    }
  }

  /**
   * Get status of scheduler
   */
  getStatus(): { running: boolean; jobs: { core: string[]; soc2: string[]; processingIntegrity: string[]; alerting: string[] } } {
    return {
      running: this.running,
      jobs: {
        core: [
          'pauseIdleTenants',
          'cleanupExpiredBranches',
          'runScheduledBackups',
          'cleanupExpiredBackups',
          'cleanupExpiredRecoveryPoints',
          'cleanupActivityLog',
          'refreshExpiringSSL',
          'retryPendingVerifications',
        ],
        soc2: [
          'securityScan',
          'alertEscalation',
          'securityAuditCleanup',
          'accessReviewSchedule',
          'accessReviewReminders',
          'recoveryTestSchedule',
          'complianceReports',
        ],
        processingIntegrity: [
          'lockoutCleanup',
          'irDrillReminders',
          'slaMetricsCleanup',
          'operationLogCleanup',
        ],
        alerting: [
          'healthAlert',
        ],
      },
    };
  }
}

// Export singleton instance
export const scheduler = new Scheduler();

// Auto-start if not in test environment
if (process.env.NODE_ENV !== 'test') {
  scheduler.start();
}
