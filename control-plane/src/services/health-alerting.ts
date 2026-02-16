/**
 * Health Alerting Service
 * =======================
 * Monitors service health and sends email alerts when services go down or recover.
 *
 * Features:
 * - Configurable alert email via database or environment variable
 * - Cooldown period to prevent alert spam
 * - Recovery notifications when services come back online
 * - State tracking to detect changes in health status
 */

import { sql } from '../db/queries';
import { healthService } from './health';
import { emailService } from './email';
import { logger } from '../lib/logger';

interface AlertState {
  last_check_at: Date | null;
  last_alert_at: Date | null;
  currently_unhealthy: string[];
  total_alerts_sent: number;
  total_recoveries_sent: number;
}

interface SystemSetting {
  key: string;
  value: string;
  value_type: string;
}

/**
 * Get a system setting from the database
 */
async function getSetting(key: string, defaultValue: string = ''): Promise<string> {
  try {
    const result = await sql<SystemSetting[]>`
      SELECT value FROM _vaultbrix.system_settings WHERE key = ${key}
    `;
    return result.length > 0 ? result[0].value : defaultValue;
  } catch (error) {
    logger.warn({ key, error }, 'Failed to get system setting, using default');
    return defaultValue;
  }
}

/**
 * Get all alerting settings
 */
async function getAlertingSettings() {
  const [
    alertEmail,
    cooldownMinutes,
    alertOnRecovery,
    alertRequiredOnly,
  ] = await Promise.all([
    getSetting('admin_alert_email', process.env.ADMIN_ALERT_EMAIL || ''),
    getSetting('alert_cooldown_minutes', '15'),
    getSetting('alert_on_recovery', 'true'),
    getSetting('alert_required_services_only', 'true'),
  ]);

  return {
    alertEmail: alertEmail || process.env.ADMIN_ALERT_EMAIL || '',
    cooldownMinutes: parseInt(cooldownMinutes, 10) || 15,
    alertOnRecovery: alertOnRecovery === 'true',
    alertRequiredOnly: alertRequiredOnly === 'true',
  };
}

/**
 * Get current alert state from database
 */
async function getAlertState(): Promise<AlertState> {
  try {
    const result = await sql<AlertState[]>`
      SELECT
        last_check_at,
        last_alert_at,
        currently_unhealthy,
        total_alerts_sent,
        total_recoveries_sent
      FROM _vaultbrix.alert_state
      WHERE id = 'health_alerts'
    `;

    if (result.length === 0) {
      return {
        last_check_at: null,
        last_alert_at: null,
        currently_unhealthy: [],
        total_alerts_sent: 0,
        total_recoveries_sent: 0,
      };
    }

    return result[0];
  } catch (error) {
    logger.warn({ error }, 'Failed to get alert state, using defaults');
    return {
      last_check_at: null,
      last_alert_at: null,
      currently_unhealthy: [],
      total_alerts_sent: 0,
      total_recoveries_sent: 0,
    };
  }
}

/**
 * Update alert state in database
 */
async function updateAlertState(
  currentlyUnhealthy: string[],
  alertSent: boolean,
  recoverySent: boolean
): Promise<void> {
  try {
    await sql`
      UPDATE _vaultbrix.alert_state
      SET
        last_check_at = NOW(),
        last_alert_at = CASE WHEN ${alertSent} THEN NOW() ELSE last_alert_at END,
        currently_unhealthy = ${currentlyUnhealthy},
        total_alerts_sent = total_alerts_sent + CASE WHEN ${alertSent} THEN 1 ELSE 0 END,
        total_recoveries_sent = total_recoveries_sent + CASE WHEN ${recoverySent} THEN 1 ELSE 0 END,
        updated_at = NOW()
      WHERE id = 'health_alerts'
    `;
  } catch (error) {
    logger.error({ error }, 'Failed to update alert state');
  }
}

/**
 * Check if we're within the cooldown period
 */
function isInCooldown(lastAlertAt: Date | null, cooldownMinutes: number): boolean {
  if (!lastAlertAt) return false;

  const cooldownMs = cooldownMinutes * 60 * 1000;
  const now = Date.now();
  const lastAlert = new Date(lastAlertAt).getTime();

  return now - lastAlert < cooldownMs;
}

/**
 * Main health check and alert function
 * This is called by the scheduler periodically
 */
export async function checkHealthAndAlert(): Promise<{
  checked: boolean;
  alertSent: boolean;
  recoverySent: boolean;
  unhealthyServices: string[];
  recoveredServices: string[];
}> {
  const result = {
    checked: true,
    alertSent: false,
    recoverySent: false,
    unhealthyServices: [] as string[],
    recoveredServices: [] as string[],
  };

  try {
    // Get settings
    const settings = await getAlertingSettings();

    // Skip if no alert email configured
    if (!settings.alertEmail) {
      logger.debug('No alert email configured, skipping health alert check');
      result.checked = false;
      return result;
    }

    // Get current health status
    const services = await healthService.getAllServicesHealth();
    const previousState = await getAlertState();

    // Filter services based on settings
    const servicesToCheck = settings.alertRequiredOnly
      ? services.filter((s) => s.required)
      : services;

    // Find currently unhealthy services
    const currentlyUnhealthy = servicesToCheck
      .filter((s) => s.status === 'unhealthy')
      .map((s) => s.key);

    result.unhealthyServices = currentlyUnhealthy;

    // Find newly unhealthy services (went down since last check)
    const previouslyUnhealthy = previousState.currently_unhealthy || [];
    const newlyUnhealthy = currentlyUnhealthy.filter(
      (key) => !previouslyUnhealthy.includes(key)
    );

    // Find recovered services (were down, now up)
    const recovered = previouslyUnhealthy.filter(
      (key) => !currentlyUnhealthy.includes(key)
    );
    result.recoveredServices = recovered;

    // Send alert if there are newly unhealthy services (and not in cooldown)
    if (newlyUnhealthy.length > 0) {
      if (!isInCooldown(previousState.last_alert_at, settings.cooldownMinutes)) {
        const unhealthyServiceDetails = servicesToCheck
          .filter((s) => currentlyUnhealthy.includes(s.key))
          .map((s) => ({
            name: s.name,
            error: s.error,
            lastChecked: s.last_checked,
          }));

        logger.warn(
          { services: currentlyUnhealthy, email: settings.alertEmail },
          'Sending health alert email'
        );

        const emailResult = await emailService.sendServicesUnhealthy(
          settings.alertEmail,
          unhealthyServiceDetails,
          servicesToCheck.length
        );

        if (emailResult.success) {
          result.alertSent = true;
          logger.info(
            { services: currentlyUnhealthy, messageId: emailResult.messageId },
            'Health alert email sent'
          );
        } else {
          logger.error(
            { error: emailResult.error },
            'Failed to send health alert email'
          );
        }
      } else {
        logger.debug(
          { cooldownMinutes: settings.cooldownMinutes },
          'Skipping alert due to cooldown'
        );
      }
    }

    // Send recovery notification if services recovered
    if (recovered.length > 0 && settings.alertOnRecovery) {
      const recoveredServiceDetails = services
        .filter((s) => recovered.includes(s.key))
        .map((s) => ({ name: s.name }));

      logger.info(
        { services: recovered, email: settings.alertEmail },
        'Sending recovery notification'
      );

      const emailResult = await emailService.sendServicesRecovered(
        settings.alertEmail,
        recoveredServiceDetails
      );

      if (emailResult.success) {
        result.recoverySent = true;
        logger.info(
          { services: recovered, messageId: emailResult.messageId },
          'Recovery notification sent'
        );
      } else {
        logger.error(
          { error: emailResult.error },
          'Failed to send recovery notification'
        );
      }
    }

    // Update state
    await updateAlertState(currentlyUnhealthy, result.alertSent, result.recoverySent);

    return result;
  } catch (error) {
    logger.error({ error }, 'Error in health alert check');
    result.checked = false;
    return result;
  }
}

/**
 * Get current alerting status (for admin dashboard)
 */
export async function getAlertingStatus() {
  const [settings, state] = await Promise.all([
    getAlertingSettings(),
    getAlertState(),
  ]);

  return {
    settings: {
      alertEmail: settings.alertEmail ? maskEmail(settings.alertEmail) : null,
      alertEmailConfigured: !!settings.alertEmail,
      cooldownMinutes: settings.cooldownMinutes,
      alertOnRecovery: settings.alertOnRecovery,
      alertRequiredOnly: settings.alertRequiredOnly,
    },
    state: {
      lastCheckAt: state.last_check_at,
      lastAlertAt: state.last_alert_at,
      currentlyUnhealthy: state.currently_unhealthy,
      totalAlertsSent: state.total_alerts_sent,
      totalRecoveriesSent: state.total_recoveries_sent,
    },
  };
}

/**
 * Mask email for display (show first 3 chars and domain)
 */
function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!domain) return email;
  const maskedLocal = local.slice(0, 3) + '***';
  return `${maskedLocal}@${domain}`;
}

/**
 * Update a single alerting setting
 */
export async function updateAlertingSetting(
  key: string,
  value: string,
  updatedBy: string
): Promise<void> {
  const allowedKeys = [
    'admin_alert_email',
    'alert_cooldown_minutes',
    'alert_on_recovery',
    'alert_required_services_only',
    'health_check_interval_seconds',
  ];

  if (!allowedKeys.includes(key)) {
    throw new Error(`Invalid setting key: ${key}`);
  }

  await sql`
    UPDATE _vaultbrix.system_settings
    SET value = ${value}, updated_by = ${updatedBy}, updated_at = NOW()
    WHERE key = ${key}
  `;

  logger.info({ key, updatedBy }, 'Alerting setting updated');
}

/**
 * Test alert email by sending a test notification
 */
export async function sendTestAlert(email: string): Promise<{ success: boolean; error?: string }> {
  try {
    const result = await emailService.sendServicesUnhealthy(
      email,
      [{ name: 'Test Service', error: 'This is a test alert', lastChecked: new Date().toISOString() }],
      1
    );

    if (result.success) {
      logger.info({ email }, 'Test alert sent successfully');
      return { success: true };
    } else {
      return { success: false, error: result.error };
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return { success: false, error: message };
  }
}

export const healthAlertingService = {
  checkHealthAndAlert,
  getAlertingStatus,
  updateAlertingSetting,
  sendTestAlert,
  getSetting,
  getAlertingSettings,
};
