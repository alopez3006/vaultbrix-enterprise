/**
 * Access Review Service (SOC 2 CC6.3)
 * ====================================
 * Provides periodic access review capabilities for compliance:
 * - Access review campaign management
 * - Orphan/inactive account detection
 * - Over-privileged user detection
 * - Review workflow and audit trail
 *
 * SOC 2 Controls:
 * - CC6.3: Periodic review of user access
 * - CC6.2: Access modification and removal
 * - CC6.1: Role-based access control validation
 */

import { sql } from '../db/queries';
import { logger } from '../lib/logger';
import { emailService } from './email';
import { securityAuditService } from './audit';

// =============================================================================
// TYPES
// =============================================================================

export type CampaignStatus = 'draft' | 'in_progress' | 'completed' | 'cancelled';
export type ReviewDecision = 'approve' | 'revoke' | 'modify' | 'defer';
export type ReviewItemStatus = 'pending' | 'reviewed' | 'action_taken';

// Type for member row from SQL query
interface MemberRow {
  user_id: string;
  role: string;
  email: string;
  name: string | null;
  last_activity: Date | null;
}

export interface AccessReviewCampaign {
  id: string;
  tenantId: string;
  name: string;
  description?: string;
  status: CampaignStatus;
  reviewerId: string;
  startedAt?: Date;
  dueDate: Date;
  completedAt?: Date;
  createdAt: Date;
  stats?: {
    totalItems: number;
    pendingItems: number;
    reviewedItems: number;
    approvedCount: number;
    revokedCount: number;
    modifiedCount: number;
    deferredCount: number;
  };
}

export interface AccessReviewItem {
  id: string;
  campaignId: string;
  userId: string;
  userEmail?: string;
  userName?: string;
  currentRole: string;
  lastActivityAt?: Date;
  recommendedAction?: ReviewDecision;
  recommendationReason?: string;
  reviewerDecision?: ReviewDecision;
  reviewerNotes?: string;
  reviewedAt?: Date;
  status: ReviewItemStatus;
  createdAt: Date;
}

export interface OrphanAccount {
  userId: string;
  email: string;
  name?: string;
  role: string;
  lastActivityAt?: Date;
  daysSinceActivity: number;
  reason: 'inactive' | 'no_login' | 'orphaned';
}

export interface OverPrivilegedUser {
  userId: string;
  email: string;
  name?: string;
  currentRole: string;
  suggestedRole: string;
  reason: string;
}

// =============================================================================
// CONSTANTS
// =============================================================================

/** Days of inactivity before account is considered orphan */
const ORPHAN_THRESHOLD_DAYS = 90;

/** Days since last activity to flag for review */
const INACTIVE_THRESHOLD_DAYS = 60;

/** Review frequencies by plan (in days) */
const REVIEW_FREQUENCY_DAYS: Record<string, number> = {
  free: 0,        // No automatic reviews
  starter: 365,   // Annual
  pro: 90,        // Quarterly
  enterprise: 30, // Monthly
};

// =============================================================================
// ACCESS REVIEW SERVICE
// =============================================================================

export const accessReviewService = {
  // ===========================================================================
  // CAMPAIGN MANAGEMENT
  // ===========================================================================

  /**
   * Create a new access review campaign
   */
  async createCampaign(params: {
    tenantId: string;
    name: string;
    description?: string;
    reviewerId: string;
    dueDate: Date;
    autoPopulate?: boolean;
  }): Promise<AccessReviewCampaign> {
    const [result] = await sql`
      INSERT INTO _vaultbrix.access_review_campaigns (
        tenant_id,
        name,
        description,
        reviewer_id,
        due_date,
        status
      )
      VALUES (
        ${params.tenantId}::uuid,
        ${params.name},
        ${params.description || null},
        ${params.reviewerId},
        ${params.dueDate},
        'draft'
      )
      RETURNING *
    `;

    const campaign = this.formatCampaign(result);

    // Auto-populate with team members if requested
    if (params.autoPopulate) {
      await this.populateCampaignItems(campaign.id, params.tenantId);
    }

    logger.info(
      { campaignId: campaign.id, tenantId: params.tenantId },
      'Access review campaign created'
    );

    return campaign;
  },

  /**
   * Populate campaign with team members for review
   */
  async populateCampaignItems(
    campaignId: string,
    tenantId: string
  ): Promise<number> {
    // Get all team members except owners (owners review others)
    const members = await sql`
      SELECT
        tm.user_id,
        tm.role,
        u.email,
        u.raw_user_meta_data->>'name' as name,
        (
          SELECT MAX(created_at)
          FROM _vaultbrix.activity_log
          WHERE tenant_id = ${tenantId}::uuid
            AND user_id = tm.user_id
        ) as last_activity
      FROM _vaultbrix.tenant_users tm
      LEFT JOIN auth.users u ON u.id::text = tm.user_id
      WHERE tm.tenant_id = ${tenantId}::uuid
        AND tm.role != 'owner'
    `;

    for (const member of members as unknown as MemberRow[]) {
      const { recommendedAction, reason } = this.getRecommendation(member);

      await sql`
        INSERT INTO _vaultbrix.access_review_items (
          campaign_id,
          user_id,
          current_role,
          recommended_action,
          recommendation_reason,
          status
        )
        VALUES (
          ${campaignId}::uuid,
          ${member.user_id},
          ${member.role},
          ${recommendedAction || null},
          ${reason || null},
          'pending'
        )
        ON CONFLICT (campaign_id, user_id) DO NOTHING
      `;
    }

    logger.info(
      { campaignId, itemCount: members.length },
      'Populated access review campaign'
    );

    return members.length;
  },

  /**
   * Get recommendation for a team member
   */
  getRecommendation(member: {
    role: string;
    last_activity: Date | null;
  }): { recommendedAction?: ReviewDecision; reason?: string } {
    const daysSinceActivity = member.last_activity
      ? Math.floor(
          (Date.now() - new Date(member.last_activity).getTime()) /
            (1000 * 60 * 60 * 24)
        )
      : Infinity;

    // No activity in 90+ days - recommend revoke
    if (daysSinceActivity >= ORPHAN_THRESHOLD_DAYS) {
      return {
        recommendedAction: 'revoke',
        reason: `No activity in ${daysSinceActivity} days`,
      };
    }

    // No activity in 60+ days - recommend review
    if (daysSinceActivity >= INACTIVE_THRESHOLD_DAYS) {
      return {
        recommendedAction: 'modify',
        reason: `Limited activity (${daysSinceActivity} days since last action)`,
      };
    }

    // Admin role with low activity might be over-privileged
    if (member.role === 'admin' && daysSinceActivity > 30) {
      return {
        recommendedAction: 'modify',
        reason: 'Admin privileges with moderate activity - consider downgrade',
      };
    }

    return {};
  },

  /**
   * Start a campaign (move from draft to in_progress)
   */
  async startCampaign(campaignId: string): Promise<AccessReviewCampaign | null> {
    const [result] = await sql`
      UPDATE _vaultbrix.access_review_campaigns
      SET
        status = 'in_progress',
        started_at = NOW()
      WHERE id = ${campaignId}::uuid
        AND status = 'draft'
      RETURNING *
    `;

    if (!result) return null;

    const campaign = await this.getCampaignWithStats(campaignId);

    // Notify reviewer
    const [reviewer] = await sql`
      SELECT email FROM auth.users WHERE id::text = ${result.reviewer_id}
    `;

    if (reviewer?.email && campaign) {
      // Use team invitation template with adapted messaging
      await emailService.sendTeamInvitation(
        reviewer.email,
        `Access Review: ${result.name}`,
        'Vaultbrix Security',
        'reviewer'
      );
    }

    logger.info(
      { campaignId },
      'Access review campaign started'
    );

    return campaign;
  },

  /**
   * Get campaign by ID with stats
   */
  async getCampaignWithStats(campaignId: string): Promise<AccessReviewCampaign | null> {
    const [campaign] = await sql`
      SELECT * FROM _vaultbrix.access_review_campaigns
      WHERE id = ${campaignId}::uuid
    `;

    if (!campaign) return null;

    const [stats] = await sql`
      SELECT
        COUNT(*) as total_items,
        COUNT(*) FILTER (WHERE status = 'pending') as pending_items,
        COUNT(*) FILTER (WHERE status IN ('reviewed', 'action_taken')) as reviewed_items,
        COUNT(*) FILTER (WHERE reviewer_decision = 'approve') as approved_count,
        COUNT(*) FILTER (WHERE reviewer_decision = 'revoke') as revoked_count,
        COUNT(*) FILTER (WHERE reviewer_decision = 'modify') as modified_count,
        COUNT(*) FILTER (WHERE reviewer_decision = 'defer') as deferred_count
      FROM _vaultbrix.access_review_items
      WHERE campaign_id = ${campaignId}::uuid
    `;

    return {
      ...this.formatCampaign(campaign),
      stats: {
        totalItems: parseInt(stats.total_items, 10) || 0,
        pendingItems: parseInt(stats.pending_items, 10) || 0,
        reviewedItems: parseInt(stats.reviewed_items, 10) || 0,
        approvedCount: parseInt(stats.approved_count, 10) || 0,
        revokedCount: parseInt(stats.revoked_count, 10) || 0,
        modifiedCount: parseInt(stats.modified_count, 10) || 0,
        deferredCount: parseInt(stats.deferred_count, 10) || 0,
      },
    };
  },

  /**
   * Get all campaigns for a tenant
   */
  async getCampaigns(
    tenantId: string,
    options: { status?: CampaignStatus; limit?: number } = {}
  ): Promise<AccessReviewCampaign[]> {
    const { status, limit = 50 } = options;

    const campaigns = await sql`
      SELECT
        c.*,
        (SELECT COUNT(*) FROM _vaultbrix.access_review_items WHERE campaign_id = c.id) as total_items,
        (SELECT COUNT(*) FROM _vaultbrix.access_review_items WHERE campaign_id = c.id AND status = 'pending') as pending_items
      FROM _vaultbrix.access_review_campaigns c
      WHERE c.tenant_id = ${tenantId}::uuid
        ${status ? sql`AND c.status = ${status}` : sql``}
      ORDER BY c.created_at DESC
      LIMIT ${limit}
    `;

    return campaigns.map((c: any) => ({
      ...this.formatCampaign(c),
      stats: {
        totalItems: parseInt(c.total_items, 10) || 0,
        pendingItems: parseInt(c.pending_items, 10) || 0,
        reviewedItems: parseInt(c.total_items, 10) - parseInt(c.pending_items, 10) || 0,
        approvedCount: 0,
        revokedCount: 0,
        modifiedCount: 0,
        deferredCount: 0,
      },
    }));
  },

  // ===========================================================================
  // REVIEW ITEMS
  // ===========================================================================

  /**
   * Get review items for a campaign
   */
  async getCampaignItems(
    campaignId: string,
    options: { status?: ReviewItemStatus; limit?: number } = {}
  ): Promise<AccessReviewItem[]> {
    const { status, limit = 100 } = options;

    const items = await sql`
      SELECT
        ri.*,
        u.email as user_email,
        u.raw_user_meta_data->>'name' as user_name,
        (
          SELECT MAX(created_at)
          FROM _vaultbrix.activity_log al
          JOIN _vaultbrix.access_review_campaigns c ON c.id = ri.campaign_id
          WHERE al.tenant_id = c.tenant_id
            AND al.user_id = ri.user_id
        ) as last_activity_at
      FROM _vaultbrix.access_review_items ri
      LEFT JOIN auth.users u ON u.id::text = ri.user_id
      WHERE ri.campaign_id = ${campaignId}::uuid
        ${status ? sql`AND ri.status = ${status}` : sql``}
      ORDER BY
        CASE
          WHEN ri.recommended_action = 'revoke' THEN 1
          WHEN ri.recommended_action = 'modify' THEN 2
          ELSE 3
        END,
        ri.created_at
      LIMIT ${limit}
    `;

    return items.map(this.formatReviewItem);
  },

  /**
   * Submit a review decision for an item
   */
  async submitDecision(
    itemId: string,
    decision: {
      decision: ReviewDecision;
      notes?: string;
      reviewerId: string;
    }
  ): Promise<AccessReviewItem | null> {
    const [result] = await sql`
      UPDATE _vaultbrix.access_review_items
      SET
        reviewer_decision = ${decision.decision},
        reviewer_notes = ${decision.notes || null},
        reviewed_at = NOW(),
        status = 'reviewed'
      WHERE id = ${itemId}::uuid
      RETURNING *
    `;

    if (!result) return null;

    // Get campaign info for audit logging
    const [campaign] = await sql`
      SELECT tenant_id FROM _vaultbrix.access_review_campaigns
      WHERE id = ${result.campaign_id}::uuid
    `;

    // Log to security audit
    if (campaign) {
      await securityAuditService.log({
        tenantId: campaign.tenant_id,
        userId: decision.reviewerId,
        eventType: decision.decision === 'revoke' ? 'team_member_removed' :
                   decision.decision === 'modify' ? 'role_changed' : 'login_success', // Using login_success as generic approval
        resourceType: 'access_review',
        resourceId: itemId,
        ipAddress: 'system',
        details: {
          campaignId: result.campaign_id,
          reviewedUserId: result.user_id,
          decision: decision.decision,
          notes: decision.notes,
        },
      });
    }

    logger.info(
      {
        itemId,
        decision: decision.decision,
        reviewerId: decision.reviewerId,
      },
      'Access review decision submitted'
    );

    return this.formatReviewItem(result);
  },

  /**
   * Complete a campaign
   */
  async completeCampaign(
    campaignId: string,
    completedBy: string
  ): Promise<{
    campaign: AccessReviewCampaign;
    actionsRequired: number;
  } | null> {
    // Check all items are reviewed
    const [pending] = await sql`
      SELECT COUNT(*) as count
      FROM _vaultbrix.access_review_items
      WHERE campaign_id = ${campaignId}::uuid
        AND status = 'pending'
    `;

    if (parseInt(pending.count, 10) > 0) {
      throw new Error(`Cannot complete campaign: ${pending.count} items still pending`);
    }

    const [result] = await sql`
      UPDATE _vaultbrix.access_review_campaigns
      SET
        status = 'completed',
        completed_at = NOW()
      WHERE id = ${campaignId}::uuid
        AND status = 'in_progress'
      RETURNING *
    `;

    if (!result) return null;

    // Count items requiring action (revoke/modify)
    const [actions] = await sql`
      SELECT COUNT(*) as count
      FROM _vaultbrix.access_review_items
      WHERE campaign_id = ${campaignId}::uuid
        AND reviewer_decision IN ('revoke', 'modify')
        AND status = 'reviewed'
    `;

    const campaign = await this.getCampaignWithStats(campaignId);

    logger.info(
      { campaignId, actionsRequired: actions.count },
      'Access review campaign completed'
    );

    return {
      campaign: campaign!,
      actionsRequired: parseInt(actions.count, 10) || 0,
    };
  },

  // ===========================================================================
  // ORPHAN & OVER-PRIVILEGED DETECTION
  // ===========================================================================

  /**
   * Detect orphan/inactive accounts in a tenant
   */
  async detectOrphanAccounts(tenantId: string): Promise<OrphanAccount[]> {
    const orphans = await sql`
      SELECT
        tm.user_id,
        tm.role,
        u.email,
        u.raw_user_meta_data->>'name' as name,
        u.last_sign_in_at,
        _vaultbrix.days_since_last_activity(${tenantId}::uuid, tm.user_id) as days_since_activity
      FROM _vaultbrix.tenant_users tm
      LEFT JOIN auth.users u ON u.id::text = tm.user_id
      WHERE tm.tenant_id = ${tenantId}::uuid
        AND (
          -- No activity in 90+ days
          _vaultbrix.days_since_last_activity(${tenantId}::uuid, tm.user_id) >= ${ORPHAN_THRESHOLD_DAYS}
          OR
          -- Never logged in
          u.last_sign_in_at IS NULL
        )
      ORDER BY days_since_activity DESC NULLS FIRST
    `;

    return orphans.map((o: any) => ({
      userId: o.user_id,
      email: o.email,
      name: o.name,
      role: o.role,
      lastActivityAt: o.last_sign_in_at ? new Date(o.last_sign_in_at) : undefined,
      daysSinceActivity: parseInt(o.days_since_activity, 10) || 999,
      reason: o.last_sign_in_at === null
        ? 'no_login'
        : parseInt(o.days_since_activity, 10) >= ORPHAN_THRESHOLD_DAYS
        ? 'inactive'
        : 'orphaned',
    }));
  },

  /**
   * Detect over-privileged users
   */
  async detectOverPrivilegedUsers(tenantId: string): Promise<OverPrivilegedUser[]> {
    // Get admins with low activity
    const overPrivileged = await sql`
      SELECT
        tm.user_id,
        tm.role,
        u.email,
        u.raw_user_meta_data->>'name' as name,
        _vaultbrix.days_since_last_activity(${tenantId}::uuid, tm.user_id) as days_since_activity,
        (
          SELECT COUNT(DISTINCT action)
          FROM _vaultbrix.audit_logs
          WHERE tenant_id = ${tenantId}::uuid
            AND user_id = tm.user_id
            AND created_at > NOW() - INTERVAL '30 days'
            AND action IN ('project.created', 'project.updated', 'project.deleted', 'migration.started', 'branch.created')
        ) as admin_actions_count
      FROM _vaultbrix.tenant_users tm
      LEFT JOIN auth.users u ON u.id::text = tm.user_id
      WHERE tm.tenant_id = ${tenantId}::uuid
        AND tm.role = 'admin'
        AND _vaultbrix.days_since_last_activity(${tenantId}::uuid, tm.user_id) > 30
    `;

    return overPrivileged
      .filter((u: any) => parseInt(u.admin_actions_count, 10) < 3)
      .map((u: any) => ({
        userId: u.user_id,
        email: u.email,
        name: u.name,
        currentRole: u.role,
        suggestedRole: 'developer',
        reason: `Admin with only ${u.admin_actions_count} admin actions in last 30 days`,
      }));
  },

  // ===========================================================================
  // SCHEDULING
  // ===========================================================================

  /**
   * Schedule next quarterly review for Pro/Enterprise tenants
   * Called by scheduler
   */
  async scheduleQuarterlyReviews(): Promise<number> {
    // Find tenants due for review
    const tenantsDue = await sql`
      SELECT
        t.id,
        t.plan,
        t.name,
        tm.user_id as owner_id,
        u.email as owner_email,
        (
          SELECT MAX(completed_at)
          FROM _vaultbrix.access_review_campaigns
          WHERE tenant_id = t.id
            AND status = 'completed'
        ) as last_review
      FROM _vaultbrix.tenants t
      JOIN _vaultbrix.tenant_users tm ON tm.tenant_id = t.id AND tm.role = 'owner'
      LEFT JOIN auth.users u ON u.id::text = tm.user_id
      WHERE t.plan IN ('pro', 'enterprise')
    `;

    let scheduled = 0;

    for (const tenant of tenantsDue) {
      const frequencyDays = REVIEW_FREQUENCY_DAYS[tenant.plan] || 365;
      const lastReview = tenant.last_review
        ? new Date(tenant.last_review)
        : new Date(0);
      const daysSinceReview = Math.floor(
        (Date.now() - lastReview.getTime()) / (1000 * 60 * 60 * 24)
      );

      if (daysSinceReview >= frequencyDays) {
        // Check if there's already an active campaign
        const [active] = await sql`
          SELECT id FROM _vaultbrix.access_review_campaigns
          WHERE tenant_id = ${tenant.id}::uuid
            AND status IN ('draft', 'in_progress')
        `;

        if (!active) {
          // Create new campaign
          const dueDate = new Date();
          dueDate.setDate(dueDate.getDate() + 14); // 2 weeks to complete

          const campaign = await this.createCampaign({
            tenantId: tenant.id,
            name: `Quarterly Access Review - Q${Math.ceil((new Date().getMonth() + 1) / 3)} ${new Date().getFullYear()}`,
            description: 'Automated quarterly access review per SOC 2 CC6.3 compliance requirements',
            reviewerId: tenant.owner_id,
            dueDate,
            autoPopulate: true,
          });

          // Notify owner
          if (tenant.owner_email) {
            await emailService.sendTeamInvitation(
              tenant.owner_email,
              tenant.name,
              'Vaultbrix Compliance',
              'reviewer'
            );
          }

          scheduled++;
          logger.info(
            { tenantId: tenant.id, campaignId: campaign.id },
            'Scheduled quarterly access review'
          );
        }
      }
    }

    return scheduled;
  },

  /**
   * Send reminders for pending reviews
   * Called by scheduler daily
   */
  async sendReviewReminders(): Promise<number> {
    // Find campaigns with pending items due within 3 days
    const campaigns = await sql`
      SELECT
        c.*,
        u.email as reviewer_email,
        (SELECT COUNT(*) FROM _vaultbrix.access_review_items WHERE campaign_id = c.id AND status = 'pending') as pending_count
      FROM _vaultbrix.access_review_campaigns c
      LEFT JOIN auth.users u ON u.id::text = c.reviewer_id
      WHERE c.status = 'in_progress'
        AND c.due_date <= NOW() + INTERVAL '3 days'
        AND c.due_date > NOW()
    `;

    let reminders = 0;

    for (const campaign of campaigns) {
      if (campaign.reviewer_email && parseInt(campaign.pending_count, 10) > 0) {
        await emailService.sendTeamInvitation(
          campaign.reviewer_email,
          campaign.name,
          'Vaultbrix Compliance',
          'reviewer'
        );
        reminders++;
      }
    }

    if (reminders > 0) {
      logger.info({ reminders }, 'Sent access review reminders');
    }

    return reminders;
  },

  // ===========================================================================
  // FORMATTERS
  // ===========================================================================

  formatCampaign(row: any): AccessReviewCampaign {
    return {
      id: row.id,
      tenantId: row.tenant_id,
      name: row.name,
      description: row.description,
      status: row.status,
      reviewerId: row.reviewer_id,
      startedAt: row.started_at ? new Date(row.started_at) : undefined,
      dueDate: new Date(row.due_date),
      completedAt: row.completed_at ? new Date(row.completed_at) : undefined,
      createdAt: new Date(row.created_at),
    };
  },

  formatReviewItem(row: any): AccessReviewItem {
    return {
      id: row.id,
      campaignId: row.campaign_id,
      userId: row.user_id,
      userEmail: row.user_email,
      userName: row.user_name,
      currentRole: row.current_role,
      lastActivityAt: row.last_activity_at
        ? new Date(row.last_activity_at)
        : undefined,
      recommendedAction: row.recommended_action,
      recommendationReason: row.recommendation_reason,
      reviewerDecision: row.reviewer_decision,
      reviewerNotes: row.reviewer_notes,
      reviewedAt: row.reviewed_at ? new Date(row.reviewed_at) : undefined,
      status: row.status,
      createdAt: new Date(row.created_at),
    };
  },
};
