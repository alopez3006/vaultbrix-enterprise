/**
 * User Management Service
 * =======================
 * Manages users within a tenant/project.
 * Integrates with Supabase Auth (GoTrue) for authentication.
 */

import { sql } from '../db/queries';
import { logger } from '../lib/logger';
import { emailService } from './email';

export type UserRole = 'owner' | 'admin' | 'developer' | 'viewer';

export interface User {
  id: string;
  tenantId: string;
  email: string;
  role: UserRole;
  displayName?: string;
  avatarUrl?: string;
  invitedBy?: string;
  invitedAt?: Date;
  joinedAt?: Date;
  lastActiveAt?: Date;
  status: 'invited' | 'active' | 'suspended';
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

export interface InviteUserInput {
  email: string;
  role: UserRole;
  displayName?: string;
  metadata?: Record<string, unknown>;
}

export interface UpdateUserInput {
  role?: UserRole;
  displayName?: string;
  status?: 'active' | 'suspended';
  metadata?: Record<string, unknown>;
}

export const usersService = {
  /**
   * Invite a user to a project/tenant
   */
  async inviteUser(
    tenantId: string,
    input: InviteUserInput,
    invitedBy: string
  ): Promise<User> {
    const { email, role, displayName, metadata } = input;

    // Check if user already exists
    const [existing] = await sql`
      SELECT id FROM _vaultbrix.tenant_users
      WHERE tenant_id = ${tenantId}::uuid AND email = ${email}
    `;

    if (existing) {
      throw new Error('User already invited to this project');
    }

    // Create invitation
    const [user] = await sql`
      INSERT INTO _vaultbrix.tenant_users (
        tenant_id,
        email,
        role,
        display_name,
        invited_by,
        invited_at,
        status,
        metadata
      )
      VALUES (
        ${tenantId}::uuid,
        ${email},
        ${role},
        ${displayName || null},
        ${invitedBy},
        now(),
        'invited',
        ${metadata ? JSON.stringify(metadata) : null}::jsonb
      )
      RETURNING *
    `;

    logger.info({ tenantId, email, role }, 'User invited');

    // Get tenant/project name for the email
    const [tenant] = await sql`
      SELECT name FROM _vaultbrix.tenants WHERE id = ${tenantId}::uuid
    `;
    const projectName = tenant?.name || 'Vaultbrix Project';

    // Send invitation email via Resend
    if (emailService.isConfigured()) {
      const emailResult = await emailService.sendTeamInvitation(
        email,
        projectName,
        invitedBy, // inviterName (email of inviter)
        role
      );
      if (emailResult.success) {
        logger.info({ tenantId, email, messageId: emailResult.messageId }, 'Invitation email sent');
      } else {
        logger.warn({ tenantId, email, error: emailResult.error }, 'Failed to send invitation email');
      }
    } else {
      logger.warn({ tenantId, email }, 'Email service not configured, skipping invitation email');
    }

    return this.formatUser(user);
  },

  /**
   * List users in a project
   */
  async listUsers(
    tenantId: string,
    options: { status?: string; role?: UserRole } = {}
  ): Promise<User[]> {
    const { status, role } = options;

    const users = await sql`
      SELECT * FROM _vaultbrix.tenant_users
      WHERE tenant_id = ${tenantId}::uuid
        ${status ? sql`AND status = ${status}` : sql``}
        ${role ? sql`AND role = ${role}` : sql``}
      ORDER BY created_at ASC
    `;

    return users.map(this.formatUser);
  },

  /**
   * Get a user by ID
   */
  async getUser(tenantId: string, userId: string): Promise<User | null> {
    const [user] = await sql`
      SELECT * FROM _vaultbrix.tenant_users
      WHERE id = ${userId}::uuid AND tenant_id = ${tenantId}::uuid
    `;

    return user ? this.formatUser(user) : null;
  },

  /**
   * Get a user by email
   */
  async getUserByEmail(tenantId: string, email: string): Promise<User | null> {
    const [user] = await sql`
      SELECT * FROM _vaultbrix.tenant_users
      WHERE tenant_id = ${tenantId}::uuid AND email = ${email}
    `;

    return user ? this.formatUser(user) : null;
  },

  /**
   * Update a user's role or status
   */
  async updateUser(
    tenantId: string,
    userId: string,
    input: UpdateUserInput
  ): Promise<User | null> {
    const { role, displayName, status, metadata } = input;

    const [user] = await sql`
      UPDATE _vaultbrix.tenant_users
      SET
        role = COALESCE(${role || null}, role),
        display_name = COALESCE(${displayName || null}, display_name),
        status = COALESCE(${status || null}, status),
        metadata = COALESCE(${metadata ? JSON.stringify(metadata) : null}::jsonb, metadata),
        updated_at = now()
      WHERE id = ${userId}::uuid AND tenant_id = ${tenantId}::uuid
      RETURNING *
    `;

    if (user) {
      logger.info({ tenantId, userId, changes: input }, 'User updated');
    }

    return user ? this.formatUser(user) : null;
  },

  /**
   * Accept an invitation (when user signs up)
   */
  async acceptInvitation(
    tenantId: string,
    email: string,
    authUserId: string
  ): Promise<User | null> {
    const [user] = await sql`
      UPDATE _vaultbrix.tenant_users
      SET
        auth_user_id = ${authUserId},
        status = 'active',
        joined_at = now(),
        updated_at = now()
      WHERE tenant_id = ${tenantId}::uuid
        AND email = ${email}
        AND status = 'invited'
      RETURNING *
    `;

    if (user) {
      logger.info({ tenantId, email, authUserId }, 'Invitation accepted');
    }

    return user ? this.formatUser(user) : null;
  },

  /**
   * Remove a user from a project
   */
  async removeUser(tenantId: string, userId: string): Promise<boolean> {
    const [user] = await sql`
      SELECT role FROM _vaultbrix.tenant_users
      WHERE id = ${userId}::uuid AND tenant_id = ${tenantId}::uuid
    `;

    if (!user) return false;

    // Cannot remove the owner
    if (user.role === 'owner') {
      throw new Error('Cannot remove project owner. Transfer ownership first.');
    }

    const result = await sql`
      DELETE FROM _vaultbrix.tenant_users
      WHERE id = ${userId}::uuid AND tenant_id = ${tenantId}::uuid
    `;

    if (result.count > 0) {
      logger.info({ tenantId, userId }, 'User removed');
      return true;
    }

    return false;
  },

  /**
   * Transfer ownership to another user
   */
  async transferOwnership(
    tenantId: string,
    currentOwnerId: string,
    newOwnerId: string
  ): Promise<boolean> {
    // Verify current owner
    const [currentOwner] = await sql`
      SELECT id FROM _vaultbrix.tenant_users
      WHERE id = ${currentOwnerId}::uuid
        AND tenant_id = ${tenantId}::uuid
        AND role = 'owner'
    `;

    if (!currentOwner) {
      throw new Error('Current user is not the owner');
    }

    // Verify new owner exists
    const [newOwner] = await sql`
      SELECT id FROM _vaultbrix.tenant_users
      WHERE id = ${newOwnerId}::uuid
        AND tenant_id = ${tenantId}::uuid
        AND status = 'active'
    `;

    if (!newOwner) {
      throw new Error('New owner not found or not active');
    }

    // Transfer ownership atomically using a transaction
    // Note: tx type assertion needed due to postgres.js type definitions
    await sql.begin(async (tx) => {
      const txSql = tx as unknown as typeof sql;
      // Demote current owner to admin
      await txSql`
        UPDATE _vaultbrix.tenant_users
        SET role = 'admin', updated_at = now()
        WHERE id = ${currentOwnerId}::uuid
      `;

      // Promote new owner
      await txSql`
        UPDATE _vaultbrix.tenant_users
        SET role = 'owner', updated_at = now()
        WHERE id = ${newOwnerId}::uuid
      `;

      // Update tenant record
      await txSql`
        UPDATE _vaultbrix.tenants
        SET owner_email = (
          SELECT email FROM _vaultbrix.tenant_users WHERE id = ${newOwnerId}::uuid
        )
        WHERE id = ${tenantId}::uuid
      `;
    });

    logger.info({ tenantId, currentOwnerId, newOwnerId }, 'Ownership transferred');
    return true;
  },

  /**
   * Get user count for a tenant
   */
  async getUserCount(tenantId: string): Promise<number> {
    const [result] = await sql`
      SELECT COUNT(*) as count FROM _vaultbrix.tenant_users
      WHERE tenant_id = ${tenantId}::uuid AND status = 'active'
    `;

    return parseInt(result.count, 10);
  },

  /**
   * Update last active timestamp
   */
  async updateLastActive(tenantId: string, userId: string): Promise<void> {
    await sql`
      UPDATE _vaultbrix.tenant_users
      SET last_active_at = now()
      WHERE id = ${userId}::uuid AND tenant_id = ${tenantId}::uuid
    `;
  },

  /**
   * Format database row to User object
   */
  formatUser(row: any): User {
    return {
      id: row.id,
      tenantId: row.tenant_id,
      email: row.email,
      role: row.role,
      displayName: row.display_name,
      avatarUrl: row.avatar_url,
      invitedBy: row.invited_by,
      invitedAt: row.invited_at,
      joinedAt: row.joined_at,
      lastActiveAt: row.last_active_at,
      status: row.status,
      metadata: row.metadata,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  },
};
