/**
 * Incident Response Drill Service (SOC 2 CC7.4)
 * ==============================================
 * Manages incident response drill scheduling, execution, and documentation.
 * Provides evidence for SOC 2 Type II audits.
 *
 * SOC 2 Controls:
 * - CC7.4: Incident Response - Test response procedures
 * - CC7.5: Recovery Operations - Test recovery procedures
 */

import { sql } from '../db/queries';
import { logger } from '../lib/logger';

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
  scheduledAt: Date;
  startedAt?: Date;
  completedAt?: Date;
  facilitator: string;
  invitedParticipants: string[];  // Who was invited
  participants: string[];          // Who actually participated (filled on completion)
  status: DrillStatus;
  // Metrics
  detectionTimeMinutes?: number;
  responseTimeMinutes?: number;
  containmentTimeMinutes?: number;
  recoveryTimeMinutes?: number;
  // Findings
  findings?: string[];
  actionItems?: ActionItem[];
  improvements?: string[];
  notes?: string;
  attachments?: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface ActionItem {
  id: string;
  description: string;
  assignee: string;
  dueDate: Date;
  status: 'open' | 'in_progress' | 'completed';
  completedAt?: Date;
}

export interface DrillTemplate {
  name: string;
  type: DrillType;
  scenario: DrillScenario;
  description: string;
  objectives: string[];
  injectSteps: InjectStep[];
  expectedResponses: string[];
  metricsToCapture: string[];
  durationMinutes: number;
}

export interface InjectStep {
  time: string; // e.g., "T+0", "T+15 min"
  description: string;
  expectedAction: string;
}

// =============================================================================
// DRILL TEMPLATES
// =============================================================================

export const DRILL_TEMPLATES: Record<DrillScenario, DrillTemplate> = {
  data_breach: {
    name: 'Data Breach Response Drill',
    type: 'tabletop',
    scenario: 'data_breach',
    description: 'Test response to unauthorized data access and exfiltration',
    objectives: [
      'Validate detection capabilities',
      'Test communication procedures',
      'Verify containment steps',
      'Practice regulatory notification process',
    ],
    injectSteps: [
      {
        time: 'T+0',
        description: 'Security monitoring detects unusual database query patterns',
        expectedAction: 'Escalate to on-call engineer',
      },
      {
        time: 'T+10 min',
        description: 'Investigation reveals unauthorized export of customer data',
        expectedAction: 'Initiate incident response protocol',
      },
      {
        time: 'T+20 min',
        description: 'Attacker IP identified, data volume estimated at 10,000 records',
        expectedAction: 'Block attacker IP, revoke compromised credentials',
      },
      {
        time: 'T+30 min',
        description: 'Containment confirmed, no ongoing exfiltration',
        expectedAction: 'Begin impact assessment and notification planning',
      },
      {
        time: 'T+45 min',
        description: 'Legal asks about GDPR notification requirements',
        expectedAction: 'Review data types exposed, determine if 72-hour notification required',
      },
    ],
    expectedResponses: [
      'Incident declared within 15 minutes',
      'Incident commander assigned',
      'Communication channel established',
      'Containment achieved within 1 hour',
      'Legal/compliance notified',
    ],
    metricsToCapture: [
      'Time to detect',
      'Time to escalate',
      'Time to contain',
      'Communication effectiveness',
    ],
    durationMinutes: 90,
  },

  ransomware: {
    name: 'Ransomware Attack Response Drill',
    type: 'tabletop',
    scenario: 'ransomware',
    description: 'Test response to ransomware infection and recovery procedures',
    objectives: [
      'Validate backup integrity',
      'Test isolation procedures',
      'Practice recovery from backups',
      'Test communication with stakeholders',
    ],
    injectSteps: [
      {
        time: 'T+0',
        description: 'User reports encrypted files and ransom note on workstation',
        expectedAction: 'Isolate affected system from network immediately',
      },
      {
        time: 'T+10 min',
        description: 'Additional systems showing signs of encryption',
        expectedAction: 'Assess spread, consider network-wide isolation',
      },
      {
        time: 'T+20 min',
        description: 'Production database server appears compromised',
        expectedAction: 'Failover to standby, verify backup integrity',
      },
      {
        time: 'T+30 min',
        description: 'Ransom demand received: $50,000 in Bitcoin',
        expectedAction: 'Document but do not engage, escalate to leadership',
      },
      {
        time: 'T+45 min',
        description: 'Backups verified clean, recovery timeline needed',
        expectedAction: 'Begin recovery, provide RTO estimate to stakeholders',
      },
    ],
    expectedResponses: [
      'Immediate isolation of affected systems',
      'Backup verification initiated',
      'No engagement with attackers',
      'Recovery plan activated',
      'Stakeholder communication maintained',
    ],
    metricsToCapture: [
      'Time to isolate',
      'Backup verification time',
      'Recovery time (RTO)',
      'Data loss (RPO)',
    ],
    durationMinutes: 120,
  },

  ddos: {
    name: 'DDoS Attack Response Drill',
    type: 'simulation',
    scenario: 'ddos',
    description: 'Test response to distributed denial of service attack',
    objectives: [
      'Validate DDoS mitigation procedures',
      'Test failover capabilities',
      'Practice customer communication',
      'Verify monitoring effectiveness',
    ],
    injectSteps: [
      {
        time: 'T+0',
        description: 'Monitoring alerts show 10x normal traffic spike',
        expectedAction: 'Investigate traffic patterns, check for attack signatures',
      },
      {
        time: 'T+5 min',
        description: 'Service latency exceeds SLA thresholds',
        expectedAction: 'Activate DDoS mitigation (Cloudflare/rate limiting)',
      },
      {
        time: 'T+15 min',
        description: 'Attack shifts to API endpoints',
        expectedAction: 'Apply API-specific rate limits, enable challenge pages',
      },
      {
        time: 'T+30 min',
        description: 'Customer complaints received',
        expectedAction: 'Post status page update, enable maintenance mode if needed',
      },
    ],
    expectedResponses: [
      'Attack detected within 5 minutes',
      'Mitigation activated within 15 minutes',
      'Status page updated',
      'Customer communication sent',
    ],
    metricsToCapture: [
      'Time to detect',
      'Time to mitigate',
      'Service downtime',
      'Customer impact',
    ],
    durationMinutes: 60,
  },

  insider_threat: {
    name: 'Insider Threat Response Drill',
    type: 'tabletop',
    scenario: 'insider_threat',
    description: 'Test response to malicious insider activity',
    objectives: [
      'Validate access monitoring',
      'Test privilege revocation procedures',
      'Practice evidence preservation',
      'Coordinate with HR/Legal',
    ],
    injectSteps: [
      {
        time: 'T+0',
        description: 'HR reports employee termination scheduled for tomorrow',
        expectedAction: 'Review employee access, prepare for revocation',
      },
      {
        time: 'T+10 min',
        description: 'Audit logs show bulk data downloads by this employee',
        expectedAction: 'Escalate to security, investigate scope',
      },
      {
        time: 'T+20 min',
        description: 'Employee has admin access to production systems',
        expectedAction: 'Coordinate immediate access revocation with HR',
      },
      {
        time: 'T+30 min',
        description: 'Evidence suggests data sent to personal email',
        expectedAction: 'Preserve logs, consult legal for next steps',
      },
    ],
    expectedResponses: [
      'Access reviewed pre-termination',
      'Suspicious activity detected',
      'Immediate privilege revocation',
      'Evidence preserved for legal',
    ],
    metricsToCapture: [
      'Time to detect anomaly',
      'Time to revoke access',
      'Evidence preservation completeness',
    ],
    durationMinutes: 60,
  },

  service_outage: {
    name: 'Major Service Outage Drill',
    type: 'simulation',
    scenario: 'service_outage',
    description: 'Test response to complete service failure',
    objectives: [
      'Validate monitoring and alerting',
      'Test failover procedures',
      'Practice incident communication',
      'Verify recovery procedures',
    ],
    injectSteps: [
      {
        time: 'T+0',
        description: 'All health checks failing, service unreachable',
        expectedAction: 'Verify outage, check infrastructure status',
      },
      {
        time: 'T+5 min',
        description: 'VPS provider reports datacenter issues',
        expectedAction: 'Activate disaster recovery plan',
      },
      {
        time: 'T+15 min',
        description: 'Failover to backup region initiated',
        expectedAction: 'Monitor failover progress, update status page',
      },
      {
        time: 'T+30 min',
        description: 'Service restored in backup region',
        expectedAction: 'Verify functionality, communicate resolution',
      },
    ],
    expectedResponses: [
      'Outage confirmed within 5 minutes',
      'DR plan activated within 15 minutes',
      'Service restored within RTO',
      'Post-incident review scheduled',
    ],
    metricsToCapture: [
      'Time to detect',
      'Time to failover',
      'Total downtime',
      'Data loss (RPO achieved)',
    ],
    durationMinutes: 90,
  },

  credential_compromise: {
    name: 'Credential Compromise Response Drill',
    type: 'tabletop',
    scenario: 'credential_compromise',
    description: 'Test response to compromised admin credentials',
    objectives: [
      'Validate credential rotation procedures',
      'Test session invalidation',
      'Practice scope assessment',
      'Verify audit log analysis',
    ],
    injectSteps: [
      {
        time: 'T+0',
        description: 'Security researcher reports finding admin credentials on dark web',
        expectedAction: 'Verify legitimacy, initiate credential rotation',
      },
      {
        time: 'T+10 min',
        description: 'Credentials confirmed valid, last password change 6 months ago',
        expectedAction: 'Force password reset, invalidate all sessions',
      },
      {
        time: 'T+20 min',
        description: 'Audit logs needed to check for unauthorized access',
        expectedAction: 'Review all admin actions for past 30 days',
      },
      {
        time: 'T+35 min',
        description: 'Suspicious API calls found from unknown IP',
        expectedAction: 'Investigate actions taken, assess data exposure',
      },
    ],
    expectedResponses: [
      'Credentials rotated immediately',
      'All sessions invalidated',
      'Audit log review completed',
      'Scope of compromise determined',
    ],
    metricsToCapture: [
      'Time to rotate credentials',
      'Time to invalidate sessions',
      'Audit review completeness',
    ],
    durationMinutes: 60,
  },

  supply_chain_attack: {
    name: 'Supply Chain Attack Response Drill',
    type: 'tabletop',
    scenario: 'supply_chain_attack',
    description: 'Test response to compromised dependency',
    objectives: [
      'Validate dependency monitoring',
      'Test rollback procedures',
      'Practice vendor communication',
      'Verify impact assessment',
    ],
    injectSteps: [
      {
        time: 'T+0',
        description: 'Security advisory: popular npm package compromised',
        expectedAction: 'Check if package is in use, assess version',
      },
      {
        time: 'T+10 min',
        description: 'Compromised version deployed to production 2 days ago',
        expectedAction: 'Initiate emergency rollback',
      },
      {
        time: 'T+25 min',
        description: 'Rollback complete, investigating payload behavior',
        expectedAction: 'Analyze malicious code, check for data exfiltration',
      },
      {
        time: 'T+40 min',
        description: 'Evidence of environment variables exfiltration',
        expectedAction: 'Rotate all secrets, check for lateral movement',
      },
    ],
    expectedResponses: [
      'Affected systems identified within 15 minutes',
      'Rollback completed',
      'All secrets rotated',
      'Vendor notified of compromise',
    ],
    metricsToCapture: [
      'Time to identify affected systems',
      'Time to rollback',
      'Secret rotation time',
    ],
    durationMinutes: 90,
  },

  phishing_attack: {
    name: 'Phishing Attack Response Drill',
    type: 'tabletop',
    scenario: 'phishing_attack',
    description: 'Test response to successful phishing campaign',
    objectives: [
      'Validate phishing detection',
      'Test credential compromise response',
      'Practice user communication',
      'Verify training effectiveness',
    ],
    injectSteps: [
      {
        time: 'T+0',
        description: 'Employee reports clicking suspicious link and entering credentials',
        expectedAction: 'Initiate credential compromise protocol',
      },
      {
        time: 'T+10 min',
        description: 'Email analysis reveals phishing sent to 50 employees',
        expectedAction: 'Send warning to all recipients, check for other victims',
      },
      {
        time: 'T+20 min',
        description: 'Three additional employees confirmed compromised',
        expectedAction: 'Force password reset for all four, review account activity',
      },
      {
        time: 'T+30 min',
        description: 'Attacker attempted to add OAuth app to compromised accounts',
        expectedAction: 'Revoke OAuth tokens, add to blocklist',
      },
    ],
    expectedResponses: [
      'Compromised accounts identified',
      'Passwords reset within 30 minutes',
      'Company-wide warning sent',
      'OAuth tokens revoked',
    ],
    metricsToCapture: [
      'Time to identify victims',
      'Time to reset credentials',
      'User reporting rate',
    ],
    durationMinutes: 60,
  },
};

// =============================================================================
// INCIDENT RESPONSE DRILL SERVICE
// =============================================================================

export const incidentResponseDrillService = {
  /**
   * Schedule a new drill
   */
  async scheduleDrill(params: {
    drillName: string;
    drillType: DrillType;
    scenario: DrillScenario;
    scheduledAt: Date;
    facilitator: string;
    participants: string[];  // These are the invited participants
  }): Promise<IncidentResponseDrill> {
    const [result] = await sql`
      INSERT INTO _vaultbrix.incident_response_drills (
        drill_name,
        drill_type,
        scenario,
        scheduled_at,
        facilitator,
        invited_participants,
        participants,
        status
      )
      VALUES (
        ${params.drillName},
        ${params.drillType},
        ${params.scenario},
        ${params.scheduledAt},
        ${params.facilitator},
        ${JSON.stringify(params.participants)}::jsonb,
        '[]'::jsonb,
        'scheduled'
      )
      RETURNING *
    `;

    logger.info(
      { drillId: result.id, scenario: params.scenario },
      'Incident response drill scheduled'
    );

    return this.formatDrill(result);
  },

  /**
   * Start a drill
   */
  async startDrill(drillId: string): Promise<IncidentResponseDrill | null> {
    const [result] = await sql`
      UPDATE _vaultbrix.incident_response_drills
      SET
        status = 'in_progress',
        started_at = NOW(),
        updated_at = NOW()
      WHERE id = ${drillId}::uuid
        AND status = 'scheduled'
      RETURNING *
    `;

    if (!result) return null;

    logger.info({ drillId }, 'Incident response drill started');
    return this.formatDrill(result);
  },

  /**
   * Complete a drill with results
   */
  async completeDrill(
    drillId: string,
    results: {
      actualParticipants?: string[];  // Who actually participated
      detectionTimeMinutes?: number;
      responseTimeMinutes?: number;
      containmentTimeMinutes?: number;
      recoveryTimeMinutes?: number;
      findings?: string[];
      actionItems?: ActionItem[];
      improvements?: string[];
      notes?: string;
    }
  ): Promise<IncidentResponseDrill | null> {
    const [result] = await sql`
      UPDATE _vaultbrix.incident_response_drills
      SET
        status = 'completed',
        completed_at = NOW(),
        participants = ${results.actualParticipants ? JSON.stringify(results.actualParticipants) : sql`invited_participants`}::jsonb,
        detection_time_minutes = ${results.detectionTimeMinutes || null},
        response_time_minutes = ${results.responseTimeMinutes || null},
        containment_time_minutes = ${results.containmentTimeMinutes || null},
        recovery_time_minutes = ${results.recoveryTimeMinutes || null},
        findings = ${results.findings ? JSON.stringify(results.findings) : null}::jsonb,
        action_items = ${results.actionItems ? JSON.stringify(results.actionItems) : null}::jsonb,
        improvements = ${results.improvements ? JSON.stringify(results.improvements) : null}::jsonb,
        notes = ${results.notes || null},
        updated_at = NOW()
      WHERE id = ${drillId}::uuid
        AND status = 'in_progress'
      RETURNING *
    `;

    if (!result) return null;

    logger.info(
      {
        drillId,
        detectionTime: results.detectionTimeMinutes,
        responseTime: results.responseTimeMinutes,
      },
      'Incident response drill completed'
    );

    return this.formatDrill(result);
  },

  /**
   * Cancel a drill
   */
  async cancelDrill(drillId: string, reason: string): Promise<boolean> {
    const result = await sql`
      UPDATE _vaultbrix.incident_response_drills
      SET
        status = 'cancelled',
        notes = COALESCE(notes, '') || ${`\n\nCancelled: ${reason}`},
        updated_at = NOW()
      WHERE id = ${drillId}::uuid
        AND status IN ('scheduled', 'in_progress')
    `;

    if (result.count > 0) {
      logger.info({ drillId, reason }, 'Incident response drill cancelled');
      return true;
    }

    return false;
  },

  /**
   * Get drill by ID
   */
  async getDrill(drillId: string): Promise<IncidentResponseDrill | null> {
    const [result] = await sql`
      SELECT * FROM _vaultbrix.incident_response_drills
      WHERE id = ${drillId}::uuid
    `;

    return result ? this.formatDrill(result) : null;
  },

  /**
   * List drills
   */
  async listDrills(options: {
    status?: DrillStatus;
    scenario?: DrillScenario;
    limit?: number;
    offset?: number;
  } = {}): Promise<IncidentResponseDrill[]> {
    const { status, scenario, limit = 50, offset = 0 } = options;

    const rows = await sql`
      SELECT * FROM _vaultbrix.incident_response_drills
      WHERE TRUE
        ${status ? sql`AND status = ${status}` : sql``}
        ${scenario ? sql`AND scenario = ${scenario}` : sql``}
      ORDER BY scheduled_at DESC
      LIMIT ${limit}
      OFFSET ${offset}
    `;

    return rows.map(this.formatDrill);
  },

  /**
   * Get upcoming drills
   */
  async getUpcomingDrills(days: number = 30): Promise<IncidentResponseDrill[]> {
    const until = new Date(Date.now() + days * 24 * 60 * 60 * 1000);

    const rows = await sql`
      SELECT * FROM _vaultbrix.incident_response_drills
      WHERE status = 'scheduled'
        AND scheduled_at <= ${until}
      ORDER BY scheduled_at ASC
    `;

    return rows.map(this.formatDrill);
  },

  /**
   * Get drill statistics
   */
  async getStats(): Promise<{
    totalDrills: number;
    completedDrills: number;
    avgDetectionTimeMinutes: number;
    avgResponseTimeMinutes: number;
    avgContainmentTimeMinutes: number;
    drillsByScenario: Record<DrillScenario, number>;
    lastDrill?: Date;
    nextDrill?: Date;
  }> {
    const [stats] = await sql`
      SELECT
        COUNT(*) as total,
        COUNT(*) FILTER (WHERE status = 'completed') as completed,
        AVG(detection_time_minutes) FILTER (WHERE status = 'completed') as avg_detection,
        AVG(response_time_minutes) FILTER (WHERE status = 'completed') as avg_response,
        AVG(containment_time_minutes) FILTER (WHERE status = 'completed') as avg_containment,
        MAX(completed_at) as last_drill
      FROM _vaultbrix.incident_response_drills
    `;

    const scenarioCounts = await sql`
      SELECT scenario, COUNT(*) as count
      FROM _vaultbrix.incident_response_drills
      GROUP BY scenario
    `;

    const [nextDrill] = await sql`
      SELECT scheduled_at
      FROM _vaultbrix.incident_response_drills
      WHERE status = 'scheduled'
        AND scheduled_at > NOW()
      ORDER BY scheduled_at ASC
      LIMIT 1
    `;

    return {
      totalDrills: parseInt(stats.total, 10) || 0,
      completedDrills: parseInt(stats.completed, 10) || 0,
      avgDetectionTimeMinutes: parseFloat(stats.avg_detection) || 0,
      avgResponseTimeMinutes: parseFloat(stats.avg_response) || 0,
      avgContainmentTimeMinutes: parseFloat(stats.avg_containment) || 0,
      drillsByScenario: Object.fromEntries(
        scenarioCounts.map((r: any) => [r.scenario, parseInt(r.count, 10)])
      ) as Record<DrillScenario, number>,
      lastDrill: stats.last_drill ? new Date(stats.last_drill) : undefined,
      nextDrill: nextDrill?.scheduled_at ? new Date(nextDrill.scheduled_at) : undefined,
    };
  },

  /**
   * Get drill template for a scenario
   */
  getTemplate(scenario: DrillScenario): DrillTemplate {
    return DRILL_TEMPLATES[scenario];
  },

  /**
   * List all available templates
   */
  listTemplates(): DrillTemplate[] {
    return Object.values(DRILL_TEMPLATES);
  },

  /**
   * Send reminders for upcoming drills
   */
  async sendDrillReminders(): Promise<number> {
    // Find drills scheduled within next 7 days
    const drills = await this.getUpcomingDrills(7);

    for (const drill of drills) {
      const daysUntil = Math.ceil(
        (drill.scheduledAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24)
      );

      // Send reminder at 7 days, 3 days, and 1 day before
      if (daysUntil === 7 || daysUntil === 3 || daysUntil === 1) {
        logger.info(
          {
            drillId: drill.id,
            daysUntil,
            facilitator: drill.facilitator,
          },
          'Sending IR drill reminder'
        );
        // In a real implementation, would send email here
      }
    }

    return drills.length;
  },

  /**
   * Generate drill report for compliance
   */
  async generateReport(drillId: string): Promise<string> {
    const drill = await this.getDrill(drillId);
    if (!drill) throw new Error('Drill not found');

    const template = this.getTemplate(drill.scenario);

    const report = `
# Incident Response Drill Report

## Drill Information
- **Name:** ${drill.drillName}
- **Type:** ${drill.drillType}
- **Scenario:** ${drill.scenario}
- **Date:** ${drill.completedAt?.toISOString() || drill.scheduledAt.toISOString()}
- **Facilitator:** ${drill.facilitator}
- **Invited:** ${drill.invitedParticipants.join(', ') || 'N/A'}
- **Actual Participants:** ${drill.participants.join(', ') || 'N/A'}
- **Participation Rate:** ${drill.invitedParticipants.length > 0 ? Math.round((drill.participants.length / drill.invitedParticipants.length) * 100) : 0}%
- **Status:** ${drill.status}

## Objectives
${template.objectives.map((o) => `- ${o}`).join('\n')}

## Metrics
| Metric | Result | Target |
|--------|--------|--------|
| Detection Time | ${drill.detectionTimeMinutes || 'N/A'} min | < 15 min |
| Response Time | ${drill.responseTimeMinutes || 'N/A'} min | < 30 min |
| Containment Time | ${drill.containmentTimeMinutes || 'N/A'} min | < 60 min |
| Recovery Time | ${drill.recoveryTimeMinutes || 'N/A'} min | < 240 min |

## Findings
${drill.findings?.map((f) => `- ${f}`).join('\n') || 'No findings recorded'}

## Action Items
${drill.actionItems?.map((a) => `- [ ] ${a.description} (${a.assignee}, due ${a.dueDate})`).join('\n') || 'No action items'}

## Process Improvements
${drill.improvements?.map((i) => `- ${i}`).join('\n') || 'No improvements identified'}

## Notes
${drill.notes || 'No additional notes'}

---
*Generated: ${new Date().toISOString()}*
*SOC 2 Control: CC7.4 - Incident Response*
`;

    return report;
  },

  /**
   * Format database row to IncidentResponseDrill
   */
  formatDrill(row: any): IncidentResponseDrill {
    const parseJsonArray = (val: any): string[] => {
      if (Array.isArray(val)) return val;
      if (typeof val === 'string') {
        try { return JSON.parse(val); } catch { return []; }
      }
      return [];
    };

    return {
      id: row.id,
      drillName: row.drill_name,
      drillType: row.drill_type,
      scenario: row.scenario,
      scheduledAt: new Date(row.scheduled_at),
      startedAt: row.started_at ? new Date(row.started_at) : undefined,
      completedAt: row.completed_at ? new Date(row.completed_at) : undefined,
      facilitator: row.facilitator,
      invitedParticipants: parseJsonArray(row.invited_participants),
      participants: parseJsonArray(row.participants),
      status: row.status,
      detectionTimeMinutes: row.detection_time_minutes,
      responseTimeMinutes: row.response_time_minutes,
      containmentTimeMinutes: row.containment_time_minutes,
      recoveryTimeMinutes: row.recovery_time_minutes,
      findings: row.findings,
      actionItems: row.action_items,
      improvements: row.improvements,
      notes: row.notes,
      attachments: row.attachments,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
    };
  },
};
