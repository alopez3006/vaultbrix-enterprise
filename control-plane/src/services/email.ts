import { Resend } from 'resend';

// Initialize Resend client
const resendApiKey = process.env.RESEND_API_KEY;
const resend = resendApiKey ? new Resend(resendApiKey) : null;

// Brand configuration
const BRAND = {
  name: 'Vaultbrix',
  fromEmail: process.env.EMAIL_FROM || 'Vaultbrix <noreply@starbox-group.com>',
  appUrl: process.env.NEXT_PUBLIC_APP_URL || 'https://app.vaultbrix.com',
  siteUrl: 'https://vaultbrix.com',
  logoUrl: 'https://app.vaultbrix.com/brand/logo/vaultbrix-logo-light.svg',
};

// Email template styles (light theme for better email client compatibility)
const styles = {
  body: 'margin: 0; padding: 0; background-color: #f3f4f6;',
  container: 'font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; max-width: 600px; margin: 0 auto; background-color: #ffffff; padding: 0;',
  header: 'text-align: center; padding: 32px 24px 24px; background-color: #ffffff; border-bottom: 1px solid #e5e7eb;',
  logo: 'max-width: 180px; height: auto;',
  content: 'padding: 32px 24px;',
  text: 'font-size: 16px; line-height: 1.7; color: #374151; margin: 0 0 16px;',
  heading: 'font-size: 20px; font-weight: 600; color: #111827; margin: 0 0 16px;',
  highlight: 'background-color: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 20px; margin: 20px 0;',
  highlightLabel: 'margin: 0 0 4px; color: #6b7280; font-size: 12px; text-transform: uppercase; font-weight: 600; letter-spacing: 0.5px;',
  highlightValue: 'margin: 0; color: #111827; font-size: 18px; font-weight: 600;',
  highlightDetail: 'margin: 8px 0 0; color: #6b7280; font-size: 14px;',
  code: 'font-family: "SF Mono", Monaco, "Courier New", monospace; background-color: #f3f4f6; padding: 4px 8px; border-radius: 4px; font-size: 13px; color: #059669; border: 1px solid #e5e7eb;',
  button: 'display: inline-block; background-color: #059669; color: #ffffff; text-decoration: none; padding: 14px 28px; border-radius: 8px; font-weight: 600; font-size: 14px;',
  buttonSecondary: 'display: inline-block; background-color: #ffffff; color: #059669; text-decoration: none; padding: 12px 24px; border-radius: 8px; font-weight: 600; font-size: 14px; border: 2px solid #059669;',
  list: 'color: #374151; padding-left: 20px; margin: 0 0 20px; line-height: 1.8;',
  listItem: 'margin-bottom: 8px;',
  footer: 'text-align: center; padding: 24px; background-color: #f9fafb; border-top: 1px solid #e5e7eb;',
  footerText: 'font-size: 13px; color: #6b7280; margin: 4px 0;',
  link: 'color: #059669; text-decoration: none;',
  warning: 'background-color: #fef3c7; border: 1px solid #f59e0b; border-radius: 8px; padding: 16px; margin: 20px 0;',
  warningText: 'font-size: 14px; color: #92400e; margin: 0;',
  progressBar: 'background-color: #e5e7eb; border-radius: 4px; height: 8px; overflow: hidden; margin: 12px 0;',
  progressFill: 'height: 100%;',
  // Critical security alert styles
  alertCritical: 'background-color: #fef2f2; border: 1px solid #dc2626; border-radius: 8px; padding: 16px; margin: 20px 0;',
  alertCriticalText: 'font-size: 14px; color: #991b1b; margin: 0;',
  alertSuccess: 'background-color: #f0fdf4; border: 1px solid #22c55e; border-radius: 8px; padding: 16px; margin: 20px 0;',
  alertSuccessText: 'font-size: 14px; color: #166534; margin: 0;',
  infoBox: 'background-color: #eff6ff; border: 1px solid #3b82f6; border-radius: 8px; padding: 16px; margin: 20px 0;',
  infoBoxText: 'font-size: 14px; color: #1e40af; margin: 0;',
};

// Base HTML template
function baseTemplate(content: string): string {
  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="light">
  <meta name="supported-color-schemes" content="light">
  <title>${BRAND.name}</title>
</head>
<body style="${styles.body}">
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background-color: #f3f4f6;">
    <tr>
      <td style="padding: 24px;">
        <table role="presentation" cellpadding="0" cellspacing="0" width="600" align="center" style="${styles.container} border-radius: 12px; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
          <!-- Header -->
          <tr>
            <td style="${styles.header}">
              <a href="${BRAND.siteUrl}" style="text-decoration: none;">
                <img src="${BRAND.logoUrl}" alt="${BRAND.name}" style="${styles.logo}" />
              </a>
            </td>
          </tr>
          <!-- Content -->
          <tr>
            <td style="${styles.content}">
              ${content}
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="${styles.footer}">
              <p style="${styles.footerText}">
                <a href="${BRAND.siteUrl}" style="${styles.link}">${BRAND.name}</a> &mdash; Swiss-hosted, AI-native databases
              </p>
              <p style="${styles.footerText}">
                You're receiving this because you have a ${BRAND.name} account.
              </p>
              <p style="${styles.footerText}; margin-top: 12px;">
                <a href="${BRAND.appUrl}/settings" style="${styles.link}">Manage preferences</a>
                &nbsp;&bull;&nbsp;
                <a href="${BRAND.siteUrl}/support" style="${styles.link}">Help</a>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`;
}

// Email templates
const templates = {
  projectCreated: (data: { projectName: string; projectSlug: string; plan: string }) => ({
    subject: `Your project "${data.projectName}" is ready 🚀`,
    html: baseTemplate(`
      <h1 style="${styles.heading}">Your project is ready!</h1>
      <p style="${styles.text}">
        Great news! Your new database project has been created and is ready to use.
      </p>
      <div style="${styles.highlight}">
        <p style="${styles.highlightLabel}">Project Details</p>
        <p style="${styles.highlightValue}">${data.projectName}</p>
        <p style="${styles.highlightDetail}">Slug: <span style="${styles.code}">${data.projectSlug}</span></p>
        <p style="${styles.highlightDetail}">Plan: <strong>${data.plan.charAt(0).toUpperCase() + data.plan.slice(1)}</strong></p>
      </div>
      <p style="${styles.text}">Your project includes:</p>
      <ul style="${styles.list}">
        <li style="${styles.listItem}">PostgreSQL 17 database with pgvector</li>
        <li style="${styles.listItem}">Snipara AI Context Engine</li>
        <li style="${styles.listItem}">REST & GraphQL APIs</li>
        <li style="${styles.listItem}">Real-time subscriptions</li>
        <li style="${styles.listItem}">Storage bucket for files</li>
      </ul>
      <div style="text-align: center; margin-top: 28px;">
        <a href="${BRAND.appUrl}/dashboard" style="${styles.button}">
          Open Dashboard
        </a>
      </div>
    `),
    text: `Your project "${data.projectName}" is ready!

Project Details:
- Name: ${data.projectName}
- Slug: ${data.projectSlug}
- Plan: ${data.plan}

Open your dashboard: ${BRAND.appUrl}/dashboard

${BRAND.name} - Swiss-hosted, AI-native databases`,
  }),

  projectDeleted: (data: { projectName: string; projectSlug: string }) => ({
    subject: `Project "${data.projectName}" has been deleted`,
    html: baseTemplate(`
      <h1 style="${styles.heading}">Project Deleted</h1>
      <p style="${styles.text}">
        Your database project has been deleted as requested.
      </p>
      <div style="${styles.highlight}">
        <p style="${styles.highlightLabel}">Deleted Project</p>
        <p style="${styles.highlightValue}">${data.projectName}</p>
        <p style="${styles.highlightDetail}">Slug: <span style="${styles.code}">${data.projectSlug}</span></p>
      </div>
      <p style="${styles.text}">
        All associated data, including database tables, storage files, and backups, have been permanently removed.
      </p>
      <div style="${styles.warning}">
        <p style="${styles.warningText}">
          <strong>Note:</strong> If this was a mistake, please contact our support team immediately at <a href="mailto:support@starbox-group.com" style="${styles.link}">support@starbox-group.com</a>.
        </p>
      </div>
    `),
    text: `Project "${data.projectName}" has been deleted.

Deleted Project:
- Name: ${data.projectName}
- Slug: ${data.projectSlug}

All associated data has been permanently removed.

If this was a mistake, please contact support.

${BRAND.name}`,
  }),

  planUpgraded: (data: { projectName: string; oldPlan: string; newPlan: string }) => ({
    subject: `You've upgraded to ${data.newPlan.charAt(0).toUpperCase() + data.newPlan.slice(1)}! 🎉`,
    html: baseTemplate(`
      <h1 style="${styles.heading}">Welcome to ${data.newPlan.charAt(0).toUpperCase() + data.newPlan.slice(1)}!</h1>
      <p style="${styles.text}">
        Thank you for upgrading your ${BRAND.name} plan. Your new features are now active.
      </p>
      <div style="${styles.highlight}">
        <p style="${styles.highlightLabel}">Plan Change</p>
        <p style="${styles.highlightDetail}">
          <span style="color: #9ca3af; text-decoration: line-through;">${data.oldPlan.charAt(0).toUpperCase() + data.oldPlan.slice(1)}</span>
          <span style="margin: 0 12px; color: #6b7280;">→</span>
          <span style="color: #059669; font-weight: 700; font-size: 16px;">${data.newPlan.charAt(0).toUpperCase() + data.newPlan.slice(1)}</span>
        </p>
      </div>
      <p style="${styles.text}">Your new plan benefits:</p>
      <ul style="${styles.list}">
        ${data.newPlan === 'pro' ? `
          <li style="${styles.listItem}">Up to 5 databases</li>
          <li style="${styles.listItem}">20 GB storage</li>
          <li style="${styles.listItem}">10,000 AI context operations/month</li>
          <li style="${styles.listItem}">1,000 agent memory slots</li>
          <li style="${styles.listItem}">Point-in-time recovery (14 days)</li>
        ` : `
          <li style="${styles.listItem}">Up to 10 databases</li>
          <li style="${styles.listItem}">100 GB storage</li>
          <li style="${styles.listItem}">50,000 AI context operations/month</li>
          <li style="${styles.listItem}">Unlimited agent memory slots</li>
          <li style="${styles.listItem}">SSO/SAML support</li>
          <li style="${styles.listItem}">Point-in-time recovery (30 days)</li>
        `}
      </ul>
      <div style="text-align: center; margin-top: 28px;">
        <a href="${BRAND.appUrl}/dashboard/settings" style="${styles.button}">
          View Subscription
        </a>
      </div>
    `),
    text: `You've upgraded to ${data.newPlan}!

Plan Change: ${data.oldPlan} → ${data.newPlan}

Your new plan benefits are now active.

View your subscription: ${BRAND.appUrl}/dashboard/settings

${BRAND.name}`,
  }),

  apiKeyGenerated: (data: { projectName: string; keyType: string; keyPreview: string }) => ({
    subject: `New API key generated for "${data.projectName}"`,
    html: baseTemplate(`
      <h1 style="${styles.heading}">New API Key Generated</h1>
      <p style="${styles.text}">
        A new API key has been generated for your project.
      </p>
      <div style="${styles.highlight}">
        <p style="${styles.highlightLabel}">API Key Details</p>
        <p style="${styles.highlightValue}">${data.projectName}</p>
        <p style="${styles.highlightDetail}">Type: <strong>${data.keyType}</strong></p>
        <p style="${styles.highlightDetail}">Key preview: <span style="${styles.code}">${data.keyPreview}...</span></p>
      </div>
      <div style="${styles.warning}">
        <p style="${styles.warningText}">
          <strong>⚠️ Security Notice:</strong> If you didn't generate this key, please secure your account immediately by rotating all API keys and changing your password.
        </p>
      </div>
      <div style="text-align: center; margin-top: 28px;">
        <a href="${BRAND.appUrl}/dashboard/settings" style="${styles.button}">
          Manage API Keys
        </a>
      </div>
    `),
    text: `New API key generated

Project: ${data.projectName}
Type: ${data.keyType}
Key: ${data.keyPreview}...

SECURITY NOTICE: If you didn't generate this key, please secure your account immediately.

Manage API keys: ${BRAND.appUrl}/dashboard/settings

${BRAND.name}`,
  }),

  backupCompleted: (data: { projectName: string; backupType: string; sizeFormatted: string; retentionDays: number }) => ({
    subject: `Backup completed for "${data.projectName}" ✓`,
    html: baseTemplate(`
      <h1 style="${styles.heading}">Backup Completed</h1>
      <p style="${styles.text}">
        Your database backup has completed successfully. Your data is safe and encrypted.
      </p>
      <div style="${styles.highlight}">
        <p style="${styles.highlightLabel}">Backup Details</p>
        <p style="${styles.highlightValue}">${data.projectName}</p>
        <table style="margin-top: 12px; width: 100%; border-collapse: collapse;">
          <tr>
            <td style="padding: 4px 0; color: #6b7280; font-size: 14px;">Type</td>
            <td style="padding: 4px 0; color: #111827; font-size: 14px; text-align: right; font-weight: 500;">${data.backupType.charAt(0).toUpperCase() + data.backupType.slice(1)}</td>
          </tr>
          <tr>
            <td style="padding: 4px 0; color: #6b7280; font-size: 14px;">Size</td>
            <td style="padding: 4px 0; color: #111827; font-size: 14px; text-align: right; font-weight: 500;">${data.sizeFormatted}</td>
          </tr>
          <tr>
            <td style="padding: 4px 0; color: #6b7280; font-size: 14px;">Retention</td>
            <td style="padding: 4px 0; color: #111827; font-size: 14px; text-align: right; font-weight: 500;">${data.retentionDays} days</td>
          </tr>
        </table>
      </div>
      <p style="${styles.text}">
        You can restore from this backup at any time from your dashboard.
      </p>
      <div style="text-align: center; margin-top: 28px;">
        <a href="${BRAND.appUrl}/dashboard/backups" style="${styles.button}">
          View Backups
        </a>
      </div>
    `),
    text: `Backup completed for "${data.projectName}"

Backup Details:
- Project: ${data.projectName}
- Type: ${data.backupType}
- Size: ${data.sizeFormatted}
- Retention: ${data.retentionDays} days

View backups: ${BRAND.appUrl}/dashboard/backups

${BRAND.name}`,
  }),

  teamInvitation: (data: { projectName: string; inviterName: string; role: string; inviteUrl: string }) => ({
    subject: `${data.inviterName} invited you to join "${data.projectName}"`,
    html: baseTemplate(`
      <h1 style="${styles.heading}">You're Invited!</h1>
      <p style="${styles.text}">
        <strong>${data.inviterName}</strong> has invited you to join their project on ${BRAND.name}.
      </p>
      <div style="${styles.highlight}">
        <p style="${styles.highlightLabel}">Invitation Details</p>
        <p style="${styles.highlightValue}">${data.projectName}</p>
        <table style="margin-top: 12px; width: 100%; border-collapse: collapse;">
          <tr>
            <td style="padding: 4px 0; color: #6b7280; font-size: 14px;">Your role</td>
            <td style="padding: 4px 0; color: #111827; font-size: 14px; text-align: right;"><span style="${styles.code}">${data.role}</span></td>
          </tr>
          <tr>
            <td style="padding: 4px 0; color: #6b7280; font-size: 14px;">Invited by</td>
            <td style="padding: 4px 0; color: #111827; font-size: 14px; text-align: right; font-weight: 500;">${data.inviterName}</td>
          </tr>
        </table>
      </div>
      <p style="${styles.text}">
        As a <strong>${data.role}</strong>, you'll be able to access the project's databases, storage, and AI context engine.
      </p>
      <div style="text-align: center; margin-top: 28px;">
        <a href="${data.inviteUrl}" style="${styles.button}">
          Accept Invitation
        </a>
      </div>
      <p style="font-size: 13px; color: #9ca3af; margin-top: 20px; text-align: center;">
        This invitation will expire in 7 days.
      </p>
    `),
    text: `You've been invited to join "${data.projectName}"

${data.inviterName} has invited you to join their project on ${BRAND.name}.

Invitation Details:
- Project: ${data.projectName}
- Role: ${data.role}
- Invited by: ${data.inviterName}

Accept invitation: ${data.inviteUrl}

This invitation will expire in 7 days.

${BRAND.name}`,
  }),

  usageAlert: (data: { projectName: string; resourceType: string; currentUsage: number; limit: number; percentUsed: number }) => {
    const isCritical = data.percentUsed >= 90;
    const progressColor = isCritical ? '#dc2626' : '#f59e0b';
    const percentColor = isCritical ? '#dc2626' : '#d97706';

    return {
      subject: `${isCritical ? '⚠️ ' : ''}Usage alert: ${data.percentUsed}% of ${data.resourceType} used`,
      html: baseTemplate(`
        <h1 style="${styles.heading}">${isCritical ? '⚠️ ' : ''}Usage Alert</h1>
        <p style="${styles.text}">
          Your project is ${isCritical ? 'very close to' : 'approaching'} its ${data.resourceType} limit.
        </p>
        <div style="${styles.highlight}">
          <p style="${styles.highlightLabel}">Usage Status</p>
          <p style="${styles.highlightValue}">${data.projectName}</p>
          <p style="${styles.highlightDetail}">Resource: <strong>${data.resourceType}</strong></p>
          <div style="${styles.progressBar}">
            <div style="${styles.progressFill} background-color: ${progressColor}; width: ${Math.min(data.percentUsed, 100)}%;"></div>
          </div>
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td style="padding: 8px 0; color: ${percentColor}; font-size: 28px; font-weight: 700;">${data.percentUsed}%</td>
              <td style="padding: 8px 0; color: #6b7280; font-size: 14px; text-align: right;">${data.currentUsage.toLocaleString()} / ${data.limit.toLocaleString()}</td>
            </tr>
          </table>
        </div>
        <p style="${styles.text}">
          ${isCritical
            ? 'You are very close to your limit. Upgrade your plan to avoid service interruptions.'
            : 'Consider upgrading your plan if you expect to exceed this limit soon.'}
        </p>
        <div style="text-align: center; margin-top: 28px;">
          <a href="${BRAND.appUrl}/dashboard/settings/billing" style="${styles.button}">
            Upgrade Plan
          </a>
        </div>
      `),
      text: `Usage alert: ${data.percentUsed}% of ${data.resourceType} limit reached

Project: ${data.projectName}
Resource: ${data.resourceType}
Usage: ${data.currentUsage.toLocaleString()} / ${data.limit.toLocaleString()} (${data.percentUsed}%)

${data.percentUsed >= 90 ? 'You are very close to your limit. Consider upgrading your plan to avoid service interruptions.' : 'Consider upgrading your plan if you expect to exceed this limit soon.'}

Upgrade plan: ${BRAND.appUrl}/dashboard/settings/billing

${BRAND.name}`,
    };
  },

  // ============================================================================
  // SOC 2 SECURITY TEMPLATES (CC6.1, CC7.2, CC7.4)
  // ============================================================================

  passwordChanged: (data: { timestamp: string; ipAddress: string; userAgent: string }) => ({
    subject: '🔐 Your password was changed',
    html: baseTemplate(`
      <h1 style="${styles.heading}">Password Changed</h1>
      <p style="${styles.text}">
        Your ${BRAND.name} account password was successfully changed.
      </p>
      <div style="${styles.highlight}">
        <p style="${styles.highlightLabel}">Change Details</p>
        <table style="margin-top: 12px; width: 100%; border-collapse: collapse;">
          <tr>
            <td style="padding: 4px 0; color: #6b7280; font-size: 14px;">Time</td>
            <td style="padding: 4px 0; color: #111827; font-size: 14px; text-align: right; font-weight: 500;">${data.timestamp}</td>
          </tr>
          <tr>
            <td style="padding: 4px 0; color: #6b7280; font-size: 14px;">IP Address</td>
            <td style="padding: 4px 0; color: #111827; font-size: 14px; text-align: right;"><span style="${styles.code}">${data.ipAddress}</span></td>
          </tr>
          <tr>
            <td style="padding: 4px 0; color: #6b7280; font-size: 14px;">Device</td>
            <td style="padding: 4px 0; color: #111827; font-size: 14px; text-align: right; font-weight: 500;">${data.userAgent}</td>
          </tr>
        </table>
      </div>
      <div style="${styles.alertCritical}">
        <p style="${styles.alertCriticalText}">
          <strong>⚠️ Wasn't you?</strong> If you didn't make this change, your account may be compromised.
          <a href="${BRAND.appUrl}/security" style="${styles.link}">Secure your account immediately</a>.
        </p>
      </div>
      <div style="text-align: center; margin-top: 28px;">
        <a href="${BRAND.appUrl}/settings/security" style="${styles.button}">
          Review Security Settings
        </a>
      </div>
    `),
    text: `Your password was changed

Change Details:
- Time: ${data.timestamp}
- IP Address: ${data.ipAddress}
- Device: ${data.userAgent}

If you didn't make this change, your account may be compromised.
Secure your account: ${BRAND.appUrl}/security

${BRAND.name}`,
  }),

  newDeviceLogin: (data: { timestamp: string; ipAddress: string; location: string; device: string; browser: string }) => ({
    subject: '🔔 New sign-in to your account',
    html: baseTemplate(`
      <h1 style="${styles.heading}">New Sign-In Detected</h1>
      <p style="${styles.text}">
        We detected a sign-in to your ${BRAND.name} account from a new device or location.
      </p>
      <div style="${styles.highlight}">
        <p style="${styles.highlightLabel}">Sign-In Details</p>
        <table style="margin-top: 12px; width: 100%; border-collapse: collapse;">
          <tr>
            <td style="padding: 4px 0; color: #6b7280; font-size: 14px;">Time</td>
            <td style="padding: 4px 0; color: #111827; font-size: 14px; text-align: right; font-weight: 500;">${data.timestamp}</td>
          </tr>
          <tr>
            <td style="padding: 4px 0; color: #6b7280; font-size: 14px;">Location</td>
            <td style="padding: 4px 0; color: #111827; font-size: 14px; text-align: right; font-weight: 500;">${data.location}</td>
          </tr>
          <tr>
            <td style="padding: 4px 0; color: #6b7280; font-size: 14px;">IP Address</td>
            <td style="padding: 4px 0; color: #111827; font-size: 14px; text-align: right;"><span style="${styles.code}">${data.ipAddress}</span></td>
          </tr>
          <tr>
            <td style="padding: 4px 0; color: #6b7280; font-size: 14px;">Device</td>
            <td style="padding: 4px 0; color: #111827; font-size: 14px; text-align: right; font-weight: 500;">${data.device}</td>
          </tr>
          <tr>
            <td style="padding: 4px 0; color: #6b7280; font-size: 14px;">Browser</td>
            <td style="padding: 4px 0; color: #111827; font-size: 14px; text-align: right; font-weight: 500;">${data.browser}</td>
          </tr>
        </table>
      </div>
      <div style="${styles.alertCritical}">
        <p style="${styles.alertCriticalText}">
          <strong>⚠️ Wasn't you?</strong> If you don't recognize this sign-in,
          <a href="${BRAND.appUrl}/security/sessions" style="${styles.link}">revoke all sessions</a> and change your password immediately.
        </p>
      </div>
      <div style="text-align: center; margin-top: 28px;">
        <a href="${BRAND.appUrl}/settings/security/sessions" style="${styles.button}">
          Review Active Sessions
        </a>
      </div>
    `),
    text: `New sign-in to your account

Sign-In Details:
- Time: ${data.timestamp}
- Location: ${data.location}
- IP Address: ${data.ipAddress}
- Device: ${data.device}
- Browser: ${data.browser}

If you don't recognize this sign-in, revoke all sessions and change your password immediately.
Review sessions: ${BRAND.appUrl}/settings/security/sessions

${BRAND.name}`,
  }),

  failedLoginAttempts: (data: { attemptCount: number; lastAttemptTime: string; ipAddress: string; isLocked: boolean }) => ({
    subject: `🚨 ${data.isLocked ? 'Account locked' : 'Failed login attempts detected'}`,
    html: baseTemplate(`
      <h1 style="${styles.heading}">${data.isLocked ? '🔒 Account Locked' : '⚠️ Failed Login Attempts'}</h1>
      <p style="${styles.text}">
        ${data.isLocked
          ? `Your ${BRAND.name} account has been temporarily locked due to multiple failed login attempts.`
          : `We detected multiple failed login attempts on your ${BRAND.name} account.`}
      </p>
      <div style="${styles.alertCritical}">
        <p style="${styles.alertCriticalText}">
          <strong>${data.attemptCount} failed ${data.attemptCount === 1 ? 'attempt' : 'attempts'}</strong> detected from IP: <span style="${styles.code}">${data.ipAddress}</span>
        </p>
      </div>
      <div style="${styles.highlight}">
        <p style="${styles.highlightLabel}">Details</p>
        <table style="margin-top: 12px; width: 100%; border-collapse: collapse;">
          <tr>
            <td style="padding: 4px 0; color: #6b7280; font-size: 14px;">Failed Attempts</td>
            <td style="padding: 4px 0; color: #dc2626; font-size: 14px; text-align: right; font-weight: 700;">${data.attemptCount}</td>
          </tr>
          <tr>
            <td style="padding: 4px 0; color: #6b7280; font-size: 14px;">Last Attempt</td>
            <td style="padding: 4px 0; color: #111827; font-size: 14px; text-align: right; font-weight: 500;">${data.lastAttemptTime}</td>
          </tr>
          <tr>
            <td style="padding: 4px 0; color: #6b7280; font-size: 14px;">IP Address</td>
            <td style="padding: 4px 0; color: #111827; font-size: 14px; text-align: right;"><span style="${styles.code}">${data.ipAddress}</span></td>
          </tr>
          <tr>
            <td style="padding: 4px 0; color: #6b7280; font-size: 14px;">Account Status</td>
            <td style="padding: 4px 0; color: ${data.isLocked ? '#dc2626' : '#059669'}; font-size: 14px; text-align: right; font-weight: 700;">${data.isLocked ? 'Locked' : 'Active'}</td>
          </tr>
        </table>
      </div>
      <p style="${styles.text}">
        ${data.isLocked
          ? 'Your account will be automatically unlocked in 30 minutes. If this was you, wait and try again. If not, reset your password.'
          : 'If this wasn\'t you, we recommend changing your password and enabling two-factor authentication.'}
      </p>
      <div style="text-align: center; margin-top: 28px;">
        <a href="${BRAND.appUrl}/reset-password" style="${styles.button}">
          Reset Password
        </a>
      </div>
    `),
    text: `${data.isLocked ? 'Account Locked' : 'Failed Login Attempts Detected'}

${data.attemptCount} failed attempts detected from IP: ${data.ipAddress}
Last attempt: ${data.lastAttemptTime}
Account status: ${data.isLocked ? 'Locked' : 'Active'}

${data.isLocked
  ? 'Your account will be automatically unlocked in 30 minutes.'
  : 'If this wasn\'t you, change your password and enable two-factor authentication.'}

Reset password: ${BRAND.appUrl}/reset-password

${BRAND.name}`,
  }),

  mfaStatusChanged: (data: { action: 'enabled' | 'disabled'; method: string; timestamp: string; ipAddress: string }) => {
    const isEnabled = data.action === 'enabled';
    return {
      subject: `🔐 Two-factor authentication ${isEnabled ? 'enabled' : 'disabled'}`,
      html: baseTemplate(`
        <h1 style="${styles.heading}">Two-Factor Authentication ${isEnabled ? 'Enabled' : 'Disabled'}</h1>
        <p style="${styles.text}">
          Two-factor authentication has been <strong>${data.action}</strong> on your ${BRAND.name} account.
        </p>
        <div style="${isEnabled ? styles.alertSuccess : styles.alertCritical}">
          <p style="${isEnabled ? styles.alertSuccessText : styles.alertCriticalText}">
            ${isEnabled
              ? '✓ Your account is now more secure with two-factor authentication.'
              : '⚠️ Your account is now less secure without two-factor authentication.'}
          </p>
        </div>
        <div style="${styles.highlight}">
          <p style="${styles.highlightLabel}">Details</p>
          <table style="margin-top: 12px; width: 100%; border-collapse: collapse;">
            <tr>
              <td style="padding: 4px 0; color: #6b7280; font-size: 14px;">Action</td>
              <td style="padding: 4px 0; color: ${isEnabled ? '#059669' : '#dc2626'}; font-size: 14px; text-align: right; font-weight: 700;">${data.action.toUpperCase()}</td>
            </tr>
            <tr>
              <td style="padding: 4px 0; color: #6b7280; font-size: 14px;">Method</td>
              <td style="padding: 4px 0; color: #111827; font-size: 14px; text-align: right; font-weight: 500;">${data.method}</td>
            </tr>
            <tr>
              <td style="padding: 4px 0; color: #6b7280; font-size: 14px;">Time</td>
              <td style="padding: 4px 0; color: #111827; font-size: 14px; text-align: right; font-weight: 500;">${data.timestamp}</td>
            </tr>
            <tr>
              <td style="padding: 4px 0; color: #6b7280; font-size: 14px;">IP Address</td>
              <td style="padding: 4px 0; color: #111827; font-size: 14px; text-align: right;"><span style="${styles.code}">${data.ipAddress}</span></td>
            </tr>
          </table>
        </div>
        ${!isEnabled ? `
          <div style="${styles.warning}">
            <p style="${styles.warningText}">
              <strong>Recommendation:</strong> We strongly recommend keeping two-factor authentication enabled to protect your account.
            </p>
          </div>
        ` : ''}
        <div style="text-align: center; margin-top: 28px;">
          <a href="${BRAND.appUrl}/settings/security" style="${styles.button}">
            Review Security Settings
          </a>
        </div>
      `),
      text: `Two-factor authentication ${data.action}

Details:
- Action: ${data.action.toUpperCase()}
- Method: ${data.method}
- Time: ${data.timestamp}
- IP Address: ${data.ipAddress}

${!isEnabled ? 'We strongly recommend keeping two-factor authentication enabled.' : 'Your account is now more secure.'}

Review security settings: ${BRAND.appUrl}/settings/security

${BRAND.name}`,
    };
  },

  securityIncident: (data: { incidentType: string; severity: 'low' | 'medium' | 'high' | 'critical'; description: string; timestamp: string; affectedResources: string[]; recommendedActions: string[] }) => {
    const severityColors: Record<string, string> = {
      low: '#059669',
      medium: '#f59e0b',
      high: '#f97316',
      critical: '#dc2626',
    };
    const severityColor = severityColors[data.severity] || severityColors.medium;

    return {
      subject: `🚨 Security Alert: ${data.incidentType} [${data.severity.toUpperCase()}]`,
      html: baseTemplate(`
        <h1 style="${styles.heading}">🚨 Security Incident Detected</h1>
        <p style="${styles.text}">
          We detected a security event on your ${BRAND.name} account that requires your attention.
        </p>
        <div style="${styles.alertCritical}">
          <p style="${styles.alertCriticalText}">
            <strong>${data.incidentType}</strong> &mdash; Severity:
            <span style="color: ${severityColor}; font-weight: 700;">${data.severity.toUpperCase()}</span>
          </p>
        </div>
        <div style="${styles.highlight}">
          <p style="${styles.highlightLabel}">Incident Details</p>
          <p style="${styles.highlightDetail}"><strong>Time:</strong> ${data.timestamp}</p>
          <p style="${styles.highlightDetail}"><strong>Description:</strong> ${data.description}</p>
          ${data.affectedResources.length > 0 ? `
            <p style="${styles.highlightDetail}; margin-top: 12px;"><strong>Affected Resources:</strong></p>
            <ul style="${styles.list}">
              ${data.affectedResources.map(r => `<li style="${styles.listItem}">${r}</li>`).join('')}
            </ul>
          ` : ''}
        </div>
        <div style="${styles.infoBox}">
          <p style="${styles.infoBoxText}"><strong>Recommended Actions:</strong></p>
          <ul style="color: #1e40af; padding-left: 20px; margin: 8px 0 0; line-height: 1.8;">
            ${data.recommendedActions.map(a => `<li style="margin-bottom: 4px;">${a}</li>`).join('')}
          </ul>
        </div>
        <div style="text-align: center; margin-top: 28px;">
          <a href="${BRAND.appUrl}/settings/security" style="${styles.button}">
            Review Security Settings
          </a>
        </div>
        <p style="font-size: 13px; color: #6b7280; margin-top: 20px; text-align: center;">
          Need help? Contact our security team at <a href="mailto:security@starbox-group.com" style="${styles.link}">security@starbox-group.com</a>
        </p>
      `),
      text: `Security Incident Detected

${data.incidentType} - Severity: ${data.severity.toUpperCase()}

Time: ${data.timestamp}
Description: ${data.description}

${data.affectedResources.length > 0 ? `Affected Resources:\n${data.affectedResources.map(r => `- ${r}`).join('\n')}\n` : ''}
Recommended Actions:
${data.recommendedActions.map(a => `- ${a}`).join('\n')}

Review security settings: ${BRAND.appUrl}/settings/security
Contact security team: security@starbox-group.com

${BRAND.name}`,
    };
  },

  teamMemberRemoved: (data: { projectName: string; memberEmail: string; memberName: string; removedBy: string; timestamp: string }) => ({
    subject: `Team member removed from "${data.projectName}"`,
    html: baseTemplate(`
      <h1 style="${styles.heading}">Team Member Removed</h1>
      <p style="${styles.text}">
        A team member has been removed from your project.
      </p>
      <div style="${styles.highlight}">
        <p style="${styles.highlightLabel}">Removal Details</p>
        <p style="${styles.highlightValue}">${data.projectName}</p>
        <table style="margin-top: 12px; width: 100%; border-collapse: collapse;">
          <tr>
            <td style="padding: 4px 0; color: #6b7280; font-size: 14px;">Member</td>
            <td style="padding: 4px 0; color: #111827; font-size: 14px; text-align: right; font-weight: 500;">${data.memberName}</td>
          </tr>
          <tr>
            <td style="padding: 4px 0; color: #6b7280; font-size: 14px;">Email</td>
            <td style="padding: 4px 0; color: #111827; font-size: 14px; text-align: right;"><span style="${styles.code}">${data.memberEmail}</span></td>
          </tr>
          <tr>
            <td style="padding: 4px 0; color: #6b7280; font-size: 14px;">Removed By</td>
            <td style="padding: 4px 0; color: #111827; font-size: 14px; text-align: right; font-weight: 500;">${data.removedBy}</td>
          </tr>
          <tr>
            <td style="padding: 4px 0; color: #6b7280; font-size: 14px;">Time</td>
            <td style="padding: 4px 0; color: #111827; font-size: 14px; text-align: right; font-weight: 500;">${data.timestamp}</td>
          </tr>
        </table>
      </div>
      <p style="${styles.text}">
        This user no longer has access to the project's databases, storage, or AI context engine.
      </p>
      <div style="text-align: center; margin-top: 28px;">
        <a href="${BRAND.appUrl}/dashboard/team" style="${styles.button}">
          Manage Team
        </a>
      </div>
    `),
    text: `Team member removed from "${data.projectName}"

Removal Details:
- Member: ${data.memberName}
- Email: ${data.memberEmail}
- Removed By: ${data.removedBy}
- Time: ${data.timestamp}

This user no longer has access to the project.

Manage team: ${BRAND.appUrl}/dashboard/team

${BRAND.name}`,
  }),

  roleChanged: (data: { projectName: string; memberEmail: string; memberName: string; oldRole: string; newRole: string; changedBy: string; timestamp: string }) => ({
    subject: `Role changed for ${data.memberName} in "${data.projectName}"`,
    html: baseTemplate(`
      <h1 style="${styles.heading}">Team Role Changed</h1>
      <p style="${styles.text}">
        A team member's role has been updated in your project.
      </p>
      <div style="${styles.highlight}">
        <p style="${styles.highlightLabel}">Role Change Details</p>
        <p style="${styles.highlightValue}">${data.projectName}</p>
        <table style="margin-top: 12px; width: 100%; border-collapse: collapse;">
          <tr>
            <td style="padding: 4px 0; color: #6b7280; font-size: 14px;">Member</td>
            <td style="padding: 4px 0; color: #111827; font-size: 14px; text-align: right; font-weight: 500;">${data.memberName}</td>
          </tr>
          <tr>
            <td style="padding: 4px 0; color: #6b7280; font-size: 14px;">Email</td>
            <td style="padding: 4px 0; color: #111827; font-size: 14px; text-align: right;"><span style="${styles.code}">${data.memberEmail}</span></td>
          </tr>
          <tr>
            <td style="padding: 4px 0; color: #6b7280; font-size: 14px;">Role Change</td>
            <td style="padding: 4px 0; color: #111827; font-size: 14px; text-align: right;">
              <span style="color: #9ca3af; text-decoration: line-through;">${data.oldRole}</span>
              <span style="margin: 0 8px; color: #6b7280;">→</span>
              <span style="color: #059669; font-weight: 700;">${data.newRole}</span>
            </td>
          </tr>
          <tr>
            <td style="padding: 4px 0; color: #6b7280; font-size: 14px;">Changed By</td>
            <td style="padding: 4px 0; color: #111827; font-size: 14px; text-align: right; font-weight: 500;">${data.changedBy}</td>
          </tr>
          <tr>
            <td style="padding: 4px 0; color: #6b7280; font-size: 14px;">Time</td>
            <td style="padding: 4px 0; color: #111827; font-size: 14px; text-align: right; font-weight: 500;">${data.timestamp}</td>
          </tr>
        </table>
      </div>
      <p style="${styles.text}">
        The member's permissions have been updated according to their new role.
      </p>
      <div style="text-align: center; margin-top: 28px;">
        <a href="${BRAND.appUrl}/dashboard/team" style="${styles.button}">
          Manage Team
        </a>
      </div>
    `),
    text: `Team role changed in "${data.projectName}"

Role Change Details:
- Member: ${data.memberName}
- Email: ${data.memberEmail}
- Role: ${data.oldRole} → ${data.newRole}
- Changed By: ${data.changedBy}
- Time: ${data.timestamp}

Manage team: ${BRAND.appUrl}/dashboard/team

${BRAND.name}`,
  }),

  dataExportRequest: (data: { requestId: string; exportType: string; timestamp: string; estimatedSize: string; expiresAt: string }) => ({
    subject: `📦 Data export request received`,
    html: baseTemplate(`
      <h1 style="${styles.heading}">Data Export Request</h1>
      <p style="${styles.text}">
        We've received your request to export your data. This is being processed in compliance with GDPR/LPD requirements.
      </p>
      <div style="${styles.highlight}">
        <p style="${styles.highlightLabel}">Export Details</p>
        <table style="margin-top: 12px; width: 100%; border-collapse: collapse;">
          <tr>
            <td style="padding: 4px 0; color: #6b7280; font-size: 14px;">Request ID</td>
            <td style="padding: 4px 0; color: #111827; font-size: 14px; text-align: right;"><span style="${styles.code}">${data.requestId}</span></td>
          </tr>
          <tr>
            <td style="padding: 4px 0; color: #6b7280; font-size: 14px;">Export Type</td>
            <td style="padding: 4px 0; color: #111827; font-size: 14px; text-align: right; font-weight: 500;">${data.exportType}</td>
          </tr>
          <tr>
            <td style="padding: 4px 0; color: #6b7280; font-size: 14px;">Requested At</td>
            <td style="padding: 4px 0; color: #111827; font-size: 14px; text-align: right; font-weight: 500;">${data.timestamp}</td>
          </tr>
          <tr>
            <td style="padding: 4px 0; color: #6b7280; font-size: 14px;">Estimated Size</td>
            <td style="padding: 4px 0; color: #111827; font-size: 14px; text-align: right; font-weight: 500;">${data.estimatedSize}</td>
          </tr>
        </table>
      </div>
      <div style="${styles.infoBox}">
        <p style="${styles.infoBoxText}">
          <strong>What happens next?</strong> We'll send you another email with a secure download link when your export is ready.
          The link will expire on ${data.expiresAt}.
        </p>
      </div>
      <div style="text-align: center; margin-top: 28px;">
        <a href="${BRAND.appUrl}/settings/privacy" style="${styles.button}">
          View Export Status
        </a>
      </div>
    `),
    text: `Data Export Request Received

Export Details:
- Request ID: ${data.requestId}
- Export Type: ${data.exportType}
- Requested At: ${data.timestamp}
- Estimated Size: ${data.estimatedSize}

We'll send you a secure download link when your export is ready.
The link will expire on ${data.expiresAt}.

View status: ${BRAND.appUrl}/settings/privacy

${BRAND.name}`,
  }),

  paymentFailed: (data: { projectName: string; amount: string; currency: string; failureReason: string; retryDate: string; updatePaymentUrl: string }) => ({
    subject: `⚠️ Payment failed for "${data.projectName}"`,
    html: baseTemplate(`
      <h1 style="${styles.heading}">Payment Failed</h1>
      <p style="${styles.text}">
        We were unable to process your payment for ${data.projectName}.
      </p>
      <div style="${styles.alertCritical}">
        <p style="${styles.alertCriticalText}">
          <strong>Amount:</strong> ${data.amount} ${data.currency}<br>
          <strong>Reason:</strong> ${data.failureReason}
        </p>
      </div>
      <div style="${styles.highlight}">
        <p style="${styles.highlightLabel}">What happens next?</p>
        <p style="${styles.highlightDetail}">We'll automatically retry the payment on <strong>${data.retryDate}</strong>.</p>
        <p style="${styles.highlightDetail}">To avoid service interruption, please update your payment method.</p>
      </div>
      <div style="${styles.warning}">
        <p style="${styles.warningText}">
          <strong>⚠️ Important:</strong> If payment continues to fail, your project may be paused.
          All your data will be preserved, but you won't be able to access your databases until payment is resolved.
        </p>
      </div>
      <div style="text-align: center; margin-top: 28px;">
        <a href="${data.updatePaymentUrl}" style="${styles.button}">
          Update Payment Method
        </a>
      </div>
    `),
    text: `Payment Failed for "${data.projectName}"

Amount: ${data.amount} ${data.currency}
Reason: ${data.failureReason}

We'll automatically retry on ${data.retryDate}.

To avoid service interruption, update your payment method:
${data.updatePaymentUrl}

${BRAND.name}`,
  }),

  // ============================================================================
  // INFRASTRUCTURE MONITORING TEMPLATES
  // ============================================================================

  servicesUnhealthy: (data: {
    unhealthyServices: Array<{ name: string; error?: string; lastChecked: string }>;
    timestamp: string;
    totalServices: number;
    dashboardUrl: string;
  }) => ({
    subject: `🚨 Alert: ${data.unhealthyServices.length} service(s) unhealthy`,
    html: baseTemplate(`
      <h1 style="${styles.heading}">Service Health Alert</h1>
      <p style="${styles.text}">
        ${data.unhealthyServices.length} of ${data.totalServices} services are currently unhealthy or unreachable.
      </p>
      <div style="${styles.alertCritical}">
        <p style="${styles.alertCriticalText}">
          <strong>⚠️ Immediate attention required</strong>
        </p>
      </div>
      <div style="${styles.highlight}">
        <p style="${styles.highlightLabel}">Unhealthy Services</p>
        <table style="margin-top: 12px; width: 100%; border-collapse: collapse;">
          ${data.unhealthyServices.map(s => `
            <tr>
              <td style="padding: 8px 0; color: #dc2626; font-weight: 600; border-bottom: 1px solid #e5e7eb;">${s.name}</td>
              <td style="padding: 8px 0; color: #6b7280; font-size: 14px; text-align: right; border-bottom: 1px solid #e5e7eb;">${s.error || 'Unreachable'}</td>
            </tr>
          `).join('')}
        </table>
      </div>
      <div style="${styles.infoBox}">
        <p style="${styles.infoBoxText}">
          <strong>Detected at:</strong> ${data.timestamp}
        </p>
      </div>
      <p style="${styles.text}">
        Please check the services dashboard for more details and take appropriate action.
      </p>
      <div style="text-align: center; margin-top: 28px;">
        <a href="${data.dashboardUrl}" style="${styles.button}">
          View Services Dashboard
        </a>
      </div>
    `),
    text: `Service Health Alert

${data.unhealthyServices.length} of ${data.totalServices} services are currently unhealthy:

${data.unhealthyServices.map(s => `- ${s.name}: ${s.error || 'Unreachable'}`).join('\n')}

Detected at: ${data.timestamp}

View dashboard: ${data.dashboardUrl}

${BRAND.name}`,
  }),

  servicesRecovered: (data: {
    recoveredServices: Array<{ name: string }>;
    timestamp: string;
    dashboardUrl: string;
  }) => ({
    subject: `✅ Services recovered: ${data.recoveredServices.map(s => s.name).join(', ')}`,
    html: baseTemplate(`
      <h1 style="${styles.heading}">Services Recovered</h1>
      <p style="${styles.text}">
        The following services have recovered and are now healthy:
      </p>
      <div style="${styles.alertSuccess}">
        <p style="${styles.alertSuccessText}">
          <strong>✓ All listed services are now operational</strong>
        </p>
      </div>
      <div style="${styles.highlight}">
        <p style="${styles.highlightLabel}">Recovered Services</p>
        <ul style="${styles.list}">
          ${data.recoveredServices.map(s => `<li style="${styles.listItem}">${s.name}</li>`).join('')}
        </ul>
      </div>
      <div style="${styles.infoBox}">
        <p style="${styles.infoBoxText}">
          <strong>Recovered at:</strong> ${data.timestamp}
        </p>
      </div>
      <div style="text-align: center; margin-top: 28px;">
        <a href="${data.dashboardUrl}" style="${styles.button}">
          View Services Dashboard
        </a>
      </div>
    `),
    text: `Services Recovered

The following services have recovered:

${data.recoveredServices.map(s => `- ${s.name}`).join('\n')}

Recovered at: ${data.timestamp}

View dashboard: ${data.dashboardUrl}

${BRAND.name}`,
  }),

  // ============================================================================
  // SELF-HOSTED LICENSE TEMPLATES
  // ============================================================================

  licenseKeyDelivery: (data: {
    customerName: string;
    licenseKey: string;
    tier: 'starter' | 'pro' | 'enterprise';
    licenseType: 'annual' | 'perpetual';
    expiresAt?: string;
    maintenanceExpiresAt?: string;
    amountPaid: string;
  }) => {
    const tierName = data.tier.charAt(0).toUpperCase() + data.tier.slice(1);
    const licenseTypeText = data.licenseType === 'annual' ? 'Annual Subscription' : 'Perpetual License';

    return {
      subject: `🔑 Your Vaultbrix Self-Hosted ${tierName} License Key`,
      html: baseTemplate(`
        <h1 style="${styles.heading}">Your License Key is Ready!</h1>
        <p style="${styles.text}">
          Thank you for purchasing Vaultbrix Self-Hosted ${tierName}! Your license key is ready to activate.
        </p>
        <div style="${styles.alertSuccess}">
          <p style="${styles.alertSuccessText}">
            <strong>✓ Payment received: ${data.amountPaid}</strong>
          </p>
        </div>
        <div style="${styles.highlight}">
          <p style="${styles.highlightLabel}">Your License Key</p>
          <p style="font-family: 'SF Mono', Monaco, 'Courier New', monospace; font-size: 18px; font-weight: 700; color: #059669; letter-spacing: 1px; word-break: break-all; margin: 12px 0;">
            ${data.licenseKey}
          </p>
          <table style="margin-top: 16px; width: 100%; border-collapse: collapse;">
            <tr>
              <td style="padding: 4px 0; color: #6b7280; font-size: 14px;">Tier</td>
              <td style="padding: 4px 0; color: #111827; font-size: 14px; text-align: right; font-weight: 600;">${tierName}</td>
            </tr>
            <tr>
              <td style="padding: 4px 0; color: #6b7280; font-size: 14px;">License Type</td>
              <td style="padding: 4px 0; color: #111827; font-size: 14px; text-align: right; font-weight: 500;">${licenseTypeText}</td>
            </tr>
            ${data.expiresAt ? `
            <tr>
              <td style="padding: 4px 0; color: #6b7280; font-size: 14px;">Valid Until</td>
              <td style="padding: 4px 0; color: #111827; font-size: 14px; text-align: right; font-weight: 500;">${data.expiresAt}</td>
            </tr>
            ` : ''}
            ${data.maintenanceExpiresAt ? `
            <tr>
              <td style="padding: 4px 0; color: #6b7280; font-size: 14px;">Maintenance Until</td>
              <td style="padding: 4px 0; color: #111827; font-size: 14px; text-align: right; font-weight: 500;">${data.maintenanceExpiresAt}</td>
            </tr>
            ` : ''}
          </table>
        </div>
        <div style="${styles.infoBox}">
          <p style="${styles.infoBoxText}"><strong>How to activate:</strong></p>
          <ol style="color: #1e40af; padding-left: 20px; margin: 8px 0 0; line-height: 1.8;">
            <li>Log in to your self-hosted Vaultbrix instance</li>
            <li>Go to <strong>Settings → License</strong></li>
            <li>Paste your license key and click <strong>Activate</strong></li>
          </ol>
        </div>
        <p style="${styles.text}">
          Need help with installation? Check our <a href="https://docs.vaultbrix.com/self-hosted" style="${styles.link}">self-hosted documentation</a>.
        </p>
        <div style="text-align: center; margin-top: 28px;">
          <a href="https://docs.vaultbrix.com/self-hosted/installation" style="${styles.button}">
            Installation Guide
          </a>
          <br /><br />
          <a href="https://github.com/vaultbrix/self-hosted/releases" style="${styles.buttonSecondary}">
            Download Latest Release
          </a>
        </div>
        <p style="font-size: 13px; color: #6b7280; margin-top: 24px; text-align: center;">
          Questions? Contact <a href="mailto:support@vaultbrix.com" style="${styles.link}">support@vaultbrix.com</a>
        </p>
      `),
      text: `Your Vaultbrix Self-Hosted ${tierName} License Key

Thank you for your purchase!

YOUR LICENSE KEY:
${data.licenseKey}

License Details:
- Tier: ${tierName}
- Type: ${licenseTypeText}
${data.expiresAt ? `- Valid Until: ${data.expiresAt}` : ''}
${data.maintenanceExpiresAt ? `- Maintenance Until: ${data.maintenanceExpiresAt}` : ''}
- Amount Paid: ${data.amountPaid}

HOW TO ACTIVATE:
1. Log in to your self-hosted Vaultbrix instance
2. Go to Settings → License
3. Paste your license key and click Activate

Documentation: https://docs.vaultbrix.com/self-hosted
Download: https://github.com/vaultbrix/self-hosted/releases

Questions? Contact support@vaultbrix.com

${BRAND.name}`,
    };
  },

  licenseExpiring: (data: {
    customerName: string;
    licenseKey: string;
    tier: string;
    expiresAt: string;
    daysRemaining: number;
    renewUrl: string;
  }) => ({
    subject: `⚠️ Your Vaultbrix license expires in ${data.daysRemaining} days`,
    html: baseTemplate(`
      <h1 style="${styles.heading}">License Expiring Soon</h1>
      <p style="${styles.text}">
        Hi ${data.customerName},
      </p>
      <p style="${styles.text}">
        Your Vaultbrix Self-Hosted license is expiring soon. Renew now to continue receiving updates and support.
      </p>
      <div style="${styles.warning}">
        <p style="${styles.warningText}">
          <strong>⚠️ Expires in ${data.daysRemaining} days</strong> (${data.expiresAt})
        </p>
      </div>
      <div style="${styles.highlight}">
        <p style="${styles.highlightLabel}">License Details</p>
        <table style="margin-top: 12px; width: 100%; border-collapse: collapse;">
          <tr>
            <td style="padding: 4px 0; color: #6b7280; font-size: 14px;">License Key</td>
            <td style="padding: 4px 0; color: #111827; font-size: 14px; text-align: right;"><span style="${styles.code}">${data.licenseKey.substring(0, 20)}...</span></td>
          </tr>
          <tr>
            <td style="padding: 4px 0; color: #6b7280; font-size: 14px;">Tier</td>
            <td style="padding: 4px 0; color: #111827; font-size: 14px; text-align: right; font-weight: 600;">${data.tier}</td>
          </tr>
          <tr>
            <td style="padding: 4px 0; color: #6b7280; font-size: 14px;">Expires</td>
            <td style="padding: 4px 0; color: #dc2626; font-size: 14px; text-align: right; font-weight: 700;">${data.expiresAt}</td>
          </tr>
        </table>
      </div>
      <p style="${styles.text}">
        After expiration, your instance will continue to work but you won't receive updates or support.
      </p>
      <div style="text-align: center; margin-top: 28px;">
        <a href="${data.renewUrl}" style="${styles.button}">
          Renew Now
        </a>
      </div>
    `),
    text: `License Expiring Soon

Hi ${data.customerName},

Your Vaultbrix Self-Hosted license expires in ${data.daysRemaining} days (${data.expiresAt}).

License: ${data.licenseKey.substring(0, 20)}...
Tier: ${data.tier}

Renew now: ${data.renewUrl}

After expiration, your instance will continue to work but you won't receive updates or support.

${BRAND.name}`,
  }),
};

export type EmailTemplate = keyof typeof templates;

export interface SendEmailOptions {
  to: string;
  template: EmailTemplate;
  data: Record<string, any>;
}

export const emailService = {
  /**
   * Check if email service is configured
   */
  isConfigured(): boolean {
    return !!resend;
  },

  /**
   * Send a transactional email
   */
  async send(options: SendEmailOptions): Promise<{ success: boolean; messageId?: string; error?: string }> {
    if (!resend) {
      console.warn('[Email] Resend not configured, skipping email:', options.template);
      return { success: false, error: 'Email service not configured' };
    }

    const templateFn = templates[options.template];
    if (!templateFn) {
      return { success: false, error: `Unknown template: ${options.template}` };
    }

    const { subject, html, text } = templateFn(options.data as any);

    try {
      const result = await resend.emails.send({
        from: BRAND.fromEmail,
        to: options.to,
        subject,
        html,
        text,
      });

      if (result.error) {
        console.error('[Email] Failed to send:', result.error);
        return { success: false, error: result.error.message };
      }

      console.log(`[Email] Sent ${options.template} to ${options.to}:`, result.data?.id);
      return { success: true, messageId: result.data?.id };
    } catch (error: any) {
      console.error('[Email] Error sending email:', error);
      return { success: false, error: error.message };
    }
  },

  /**
   * Send project created email
   */
  async sendProjectCreated(to: string, projectName: string, projectSlug: string, plan: string) {
    return this.send({
      to,
      template: 'projectCreated',
      data: { projectName, projectSlug, plan },
    });
  },

  /**
   * Send project deleted email
   */
  async sendProjectDeleted(to: string, projectName: string, projectSlug: string) {
    return this.send({
      to,
      template: 'projectDeleted',
      data: { projectName, projectSlug },
    });
  },

  /**
   * Send plan upgraded email
   */
  async sendPlanUpgraded(to: string, projectName: string, oldPlan: string, newPlan: string) {
    return this.send({
      to,
      template: 'planUpgraded',
      data: { projectName, oldPlan, newPlan },
    });
  },

  /**
   * Send API key generated email
   */
  async sendApiKeyGenerated(to: string, projectName: string, keyType: string, keyPreview: string) {
    return this.send({
      to,
      template: 'apiKeyGenerated',
      data: { projectName, keyType, keyPreview },
    });
  },

  /**
   * Send backup completed email
   */
  async sendBackupCompleted(to: string, projectName: string, backupType: string, sizeBytes: number, retentionHours: number) {
    const sizeFormatted = formatBytes(sizeBytes);
    const retentionDays = Math.round(retentionHours / 24);
    return this.send({
      to,
      template: 'backupCompleted',
      data: { projectName, backupType, sizeFormatted, retentionDays },
    });
  },

  /**
   * Send usage alert email
   */
  async sendUsageAlert(to: string, projectName: string, resourceType: string, currentUsage: number, limit: number) {
    const percentUsed = Math.round((currentUsage / limit) * 100);
    return this.send({
      to,
      template: 'usageAlert',
      data: { projectName, resourceType, currentUsage, limit, percentUsed },
    });
  },

  /**
   * Send team invitation email
   */
  async sendTeamInvitation(to: string, projectName: string, inviterName: string, role: string) {
    // Generate invite URL with email parameter for pre-fill
    const inviteUrl = `${BRAND.appUrl}/login?invite=true&email=${encodeURIComponent(to)}`;
    return this.send({
      to,
      template: 'teamInvitation',
      data: { projectName, inviterName, role, inviteUrl },
    });
  },

  // ============================================================================
  // SOC 2 SECURITY NOTIFICATIONS (CC6.1, CC7.2, CC7.4)
  // ============================================================================

  /**
   * Send password changed notification (CC6.1)
   */
  async sendPasswordChanged(to: string, ipAddress: string, userAgent: string) {
    const timestamp = new Date().toLocaleString('en-US', { dateStyle: 'full', timeStyle: 'short' });
    return this.send({
      to,
      template: 'passwordChanged',
      data: { timestamp, ipAddress, userAgent },
    });
  },

  /**
   * Send new device login notification (CC6.1, CC7.2)
   */
  async sendNewDeviceLogin(to: string, ipAddress: string, location: string, device: string, browser: string) {
    const timestamp = new Date().toLocaleString('en-US', { dateStyle: 'full', timeStyle: 'short' });
    return this.send({
      to,
      template: 'newDeviceLogin',
      data: { timestamp, ipAddress, location, device, browser },
    });
  },

  /**
   * Send failed login attempts notification (CC7.2, CC7.4)
   */
  async sendFailedLoginAttempts(to: string, attemptCount: number, ipAddress: string, isLocked: boolean = false) {
    const lastAttemptTime = new Date().toLocaleString('en-US', { dateStyle: 'full', timeStyle: 'short' });
    return this.send({
      to,
      template: 'failedLoginAttempts',
      data: { attemptCount, lastAttemptTime, ipAddress, isLocked },
    });
  },

  /**
   * Send MFA status changed notification (CC6.1)
   */
  async sendMfaStatusChanged(to: string, action: 'enabled' | 'disabled', method: string, ipAddress: string) {
    const timestamp = new Date().toLocaleString('en-US', { dateStyle: 'full', timeStyle: 'short' });
    return this.send({
      to,
      template: 'mfaStatusChanged',
      data: { action, method, timestamp, ipAddress },
    });
  },

  /**
   * Send security incident notification (CC7.4)
   */
  async sendSecurityIncident(
    to: string,
    incidentType: string,
    severity: 'low' | 'medium' | 'high' | 'critical',
    description: string,
    affectedResources: string[] = [],
    recommendedActions: string[] = []
  ) {
    const timestamp = new Date().toLocaleString('en-US', { dateStyle: 'full', timeStyle: 'short' });
    return this.send({
      to,
      template: 'securityIncident',
      data: { incidentType, severity, description, timestamp, affectedResources, recommendedActions },
    });
  },

  /**
   * Send team member removed notification (CC6.2)
   */
  async sendTeamMemberRemoved(to: string, projectName: string, memberEmail: string, memberName: string, removedBy: string) {
    const timestamp = new Date().toLocaleString('en-US', { dateStyle: 'full', timeStyle: 'short' });
    return this.send({
      to,
      template: 'teamMemberRemoved',
      data: { projectName, memberEmail, memberName, removedBy, timestamp },
    });
  },

  /**
   * Send role changed notification (CC6.2)
   */
  async sendRoleChanged(to: string, projectName: string, memberEmail: string, memberName: string, oldRole: string, newRole: string, changedBy: string) {
    const timestamp = new Date().toLocaleString('en-US', { dateStyle: 'full', timeStyle: 'short' });
    return this.send({
      to,
      template: 'roleChanged',
      data: { projectName, memberEmail, memberName, oldRole, newRole, changedBy, timestamp },
    });
  },

  /**
   * Send data export request notification (GDPR/LPD CC2.3)
   */
  async sendDataExportRequest(to: string, requestId: string, exportType: string, estimatedSize: string) {
    const timestamp = new Date().toLocaleString('en-US', { dateStyle: 'full', timeStyle: 'short' });
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toLocaleString('en-US', { dateStyle: 'full', timeStyle: 'short' });
    return this.send({
      to,
      template: 'dataExportRequest',
      data: { requestId, exportType, timestamp, estimatedSize, expiresAt },
    });
  },

  /**
   * Send payment failed notification (CC2.3)
   */
  async sendPaymentFailed(to: string, projectName: string, amount: string, currency: string, failureReason: string) {
    const retryDate = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toLocaleString('en-US', { dateStyle: 'full' });
    const updatePaymentUrl = `${BRAND.appUrl}/dashboard/settings/billing`;
    return this.send({
      to,
      template: 'paymentFailed',
      data: { projectName, amount, currency, failureReason, retryDate, updatePaymentUrl },
    });
  },

  // ============================================================================
  // INFRASTRUCTURE MONITORING NOTIFICATIONS
  // ============================================================================

  /**
   * Send services unhealthy alert to admins
   */
  async sendServicesUnhealthy(
    to: string,
    unhealthyServices: Array<{ name: string; error?: string; lastChecked: string }>,
    totalServices: number
  ) {
    const timestamp = new Date().toLocaleString('en-US', { dateStyle: 'full', timeStyle: 'short' });
    const dashboardUrl = `${BRAND.appUrl}/admin/services`;
    return this.send({
      to,
      template: 'servicesUnhealthy',
      data: { unhealthyServices, timestamp, totalServices, dashboardUrl },
    });
  },

  /**
   * Send services recovered notification to admins
   */
  async sendServicesRecovered(
    to: string,
    recoveredServices: Array<{ name: string }>
  ) {
    const timestamp = new Date().toLocaleString('en-US', { dateStyle: 'full', timeStyle: 'short' });
    const dashboardUrl = `${BRAND.appUrl}/admin/services`;
    return this.send({
      to,
      template: 'servicesRecovered',
      data: { recoveredServices, timestamp, dashboardUrl },
    });
  },

  // ============================================================================
  // SELF-HOSTED LICENSE NOTIFICATIONS
  // ============================================================================

  /**
   * Send license key delivery email after purchase
   */
  async sendLicenseKeyDelivery(
    to: string,
    customerName: string,
    licenseKey: string,
    tier: 'starter' | 'pro' | 'enterprise',
    licenseType: 'annual' | 'perpetual',
    amountPaid: string,
    expiresAt?: string,
    maintenanceExpiresAt?: string
  ) {
    return this.send({
      to,
      template: 'licenseKeyDelivery',
      data: {
        customerName,
        licenseKey,
        tier,
        licenseType,
        expiresAt,
        maintenanceExpiresAt,
        amountPaid,
      },
    });
  },

  /**
   * Send license expiring reminder
   */
  async sendLicenseExpiring(
    to: string,
    customerName: string,
    licenseKey: string,
    tier: string,
    expiresAt: string,
    daysRemaining: number
  ) {
    const renewUrl = `${BRAND.appUrl}/licenses/renew?key=${encodeURIComponent(licenseKey)}`;
    return this.send({
      to,
      template: 'licenseExpiring',
      data: { customerName, licenseKey, tier, expiresAt, daysRemaining, renewUrl },
    });
  },
};

// Helper function to format bytes
function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}
