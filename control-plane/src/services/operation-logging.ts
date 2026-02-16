/**
 * Operation Logging Service (SOC 2 PI1.2 - Processing Completeness)
 * ==================================================================
 * Tracks all significant tenant operations with status, timing, and integrity.
 * Provides evidence that operations complete successfully and data is processed correctly.
 *
 * SOC 2 Controls:
 * - PI1.2: Processing Completeness - Track all operations with status
 * - PI1.4: Processing Authorization - Track who initiated operations
 */

import { sql } from '../db/queries';
import { logger } from '../lib/logger';
import * as crypto from 'crypto';

export type OperationStatus = 'started' | 'completed' | 'failed' | 'rolled_back' | 'timeout';

export type OperationType =
  | 'api_request'
  | 'database_query'
  | 'database_mutation'
  | 'backup'
  | 'restore'
  | 'migration'
  | 'file_upload'
  | 'file_download'
  | 'export'
  | 'import'
  | 'provisioning'
  | 'deprovisioning'
  | 'scheduled_job';

export interface OperationLog {
  id: string;
  tenantId: string;
  operationType: OperationType;
  operationName: string;
  resourceType?: string;
  resourceId?: string;
  status: OperationStatus;
  startedAt: Date;
  completedAt?: Date;
  durationMs?: number;
  inputHash?: string;
  outputHash?: string;
  rowsAffected?: number;
  errorCode?: string;
  errorMessage?: string;
  retryCount: number;
  userId?: string;
  requestId?: string;
  correlationId?: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

export interface OperationContext {
  tenantId: string;
  userId?: string;
  requestId?: string;
  correlationId?: string;
}

export interface OperationStats {
  totalOperations: number;
  completed: number;
  failed: number;
  rolledBack: number;
  timeout: number;
  avgDurationMs: number;
  successRate: number;
  byType: Record<OperationType, number>;
}

/**
 * Hash data for integrity verification
 */
function hashData(data: unknown): string {
  const str = typeof data === 'string' ? data : JSON.stringify(data);
  return crypto.createHash('sha256').update(str).digest('hex');
}

/**
 * Operation Logging Service
 */
export const operationLoggingService = {
  /**
   * Start tracking an operation
   * Returns operation ID that should be used to complete/fail the operation
   */
  async startOperation(params: {
    context: OperationContext;
    operationType: OperationType;
    operationName: string;
    resourceType?: string;
    resourceId?: string;
    inputData?: unknown;
    metadata?: Record<string, unknown>;
  }): Promise<string> {
    try {
      const inputHash = params.inputData ? hashData(params.inputData) : null;

      const [result] = await sql`
        INSERT INTO _vaultbrix.operation_logs (
          tenant_id,
          operation_type,
          operation_name,
          resource_type,
          resource_id,
          status,
          input_hash,
          user_id,
          request_id,
          correlation_id,
          metadata
        )
        VALUES (
          ${params.context.tenantId}::uuid,
          ${params.operationType},
          ${params.operationName},
          ${params.resourceType || null},
          ${params.resourceId || null},
          'started',
          ${inputHash},
          ${params.context.userId || null},
          ${params.context.requestId || null},
          ${params.context.correlationId || null},
          ${params.metadata ? JSON.stringify(params.metadata) : null}::jsonb
        )
        RETURNING id
      `;

      logger.debug(
        {
          operationId: result.id,
          operationType: params.operationType,
          operationName: params.operationName,
          tenantId: params.context.tenantId,
        },
        'Operation started'
      );

      return result.id;
    } catch (error) {
      logger.error({ error, params }, 'Failed to start operation logging');
      throw error;
    }
  },

  /**
   * Mark operation as completed
   */
  async completeOperation(params: {
    operationId: string;
    outputData?: unknown;
    rowsAffected?: number;
    metadata?: Record<string, unknown>;
  }): Promise<void> {
    try {
      const outputHash = params.outputData ? hashData(params.outputData) : null;

      await sql`
        UPDATE _vaultbrix.operation_logs
        SET
          status = 'completed',
          completed_at = NOW(),
          duration_ms = EXTRACT(MILLISECONDS FROM (NOW() - started_at))::INTEGER,
          output_hash = ${outputHash},
          rows_affected = ${params.rowsAffected || null},
          metadata = COALESCE(metadata, '{}'::jsonb) || ${params.metadata ? JSON.stringify(params.metadata) : '{}'}::jsonb
        WHERE id = ${params.operationId}::uuid
      `;

      logger.debug({ operationId: params.operationId }, 'Operation completed');
    } catch (error) {
      logger.error({ error, params }, 'Failed to complete operation logging');
    }
  },

  /**
   * Mark operation as failed
   */
  async failOperation(params: {
    operationId: string;
    errorCode?: string;
    errorMessage: string;
    shouldRetry?: boolean;
    metadata?: Record<string, unknown>;
  }): Promise<void> {
    try {
      await sql`
        UPDATE _vaultbrix.operation_logs
        SET
          status = 'failed',
          completed_at = NOW(),
          duration_ms = EXTRACT(MILLISECONDS FROM (NOW() - started_at))::INTEGER,
          error_code = ${params.errorCode || null},
          error_message = ${params.errorMessage},
          retry_count = CASE WHEN ${params.shouldRetry || false} THEN retry_count + 1 ELSE retry_count END,
          metadata = COALESCE(metadata, '{}'::jsonb) || ${params.metadata ? JSON.stringify(params.metadata) : '{}'}::jsonb
        WHERE id = ${params.operationId}::uuid
      `;

      logger.warn(
        {
          operationId: params.operationId,
          errorCode: params.errorCode,
          errorMessage: params.errorMessage,
        },
        'Operation failed'
      );
    } catch (error) {
      logger.error({ error, params }, 'Failed to log operation failure');
    }
  },

  /**
   * Mark operation as rolled back
   */
  async rollbackOperation(params: {
    operationId: string;
    reason: string;
    metadata?: Record<string, unknown>;
  }): Promise<void> {
    try {
      await sql`
        UPDATE _vaultbrix.operation_logs
        SET
          status = 'rolled_back',
          completed_at = NOW(),
          duration_ms = EXTRACT(MILLISECONDS FROM (NOW() - started_at))::INTEGER,
          error_message = ${params.reason},
          metadata = COALESCE(metadata, '{}'::jsonb) || ${params.metadata ? JSON.stringify(params.metadata) : '{}'}::jsonb
        WHERE id = ${params.operationId}::uuid
      `;

      logger.info({ operationId: params.operationId, reason: params.reason }, 'Operation rolled back');
    } catch (error) {
      logger.error({ error, params }, 'Failed to log operation rollback');
    }
  },

  /**
   * Mark operation as timed out
   */
  async timeoutOperation(operationId: string): Promise<void> {
    try {
      await sql`
        UPDATE _vaultbrix.operation_logs
        SET
          status = 'timeout',
          completed_at = NOW(),
          duration_ms = EXTRACT(MILLISECONDS FROM (NOW() - started_at))::INTEGER,
          error_message = 'Operation timed out'
        WHERE id = ${operationId}::uuid
      `;

      logger.warn({ operationId }, 'Operation timed out');
    } catch (error) {
      logger.error({ error, operationId }, 'Failed to log operation timeout');
    }
  },

  /**
   * Query operation logs for a tenant
   */
  async queryOperations(
    tenantId: string,
    filters: {
      operationType?: OperationType | OperationType[];
      status?: OperationStatus | OperationStatus[];
      resourceType?: string;
      userId?: string;
      correlationId?: string;
      startDate?: Date;
      endDate?: Date;
      limit?: number;
      offset?: number;
    } = {}
  ): Promise<OperationLog[]> {
    const {
      operationType,
      status,
      resourceType,
      userId,
      correlationId,
      startDate,
      endDate,
      limit = 100,
      offset = 0,
    } = filters;

    const rows = await sql`
      SELECT * FROM _vaultbrix.operation_logs
      WHERE tenant_id = ${tenantId}::uuid
        ${operationType
          ? Array.isArray(operationType)
            ? sql`AND operation_type = ANY(${operationType}::text[])`
            : sql`AND operation_type = ${operationType}`
          : sql``}
        ${status
          ? Array.isArray(status)
            ? sql`AND status = ANY(${status}::text[])`
            : sql`AND status = ${status}`
          : sql``}
        ${resourceType ? sql`AND resource_type = ${resourceType}` : sql``}
        ${userId ? sql`AND user_id = ${userId}` : sql``}
        ${correlationId ? sql`AND correlation_id = ${correlationId}` : sql``}
        ${startDate ? sql`AND created_at >= ${startDate}` : sql``}
        ${endDate ? sql`AND created_at <= ${endDate}` : sql``}
      ORDER BY created_at DESC
      LIMIT ${limit}
      OFFSET ${offset}
    `;

    return rows.map(this.formatRow);
  },

  /**
   * Get operation statistics for a tenant
   */
  async getStats(
    tenantId: string,
    hours: number = 24
  ): Promise<OperationStats> {
    const since = new Date(Date.now() - hours * 60 * 60 * 1000);

    const [stats] = await sql`
      SELECT
        COUNT(*) as total,
        COUNT(*) FILTER (WHERE status = 'completed') as completed,
        COUNT(*) FILTER (WHERE status = 'failed') as failed,
        COUNT(*) FILTER (WHERE status = 'rolled_back') as rolled_back,
        COUNT(*) FILTER (WHERE status = 'timeout') as timeout,
        AVG(duration_ms) FILTER (WHERE status = 'completed') as avg_duration_ms
      FROM _vaultbrix.operation_logs
      WHERE tenant_id = ${tenantId}::uuid
        AND created_at >= ${since}
    `;

    // Get counts by type
    const typeCounts = await sql`
      SELECT operation_type, COUNT(*) as count
      FROM _vaultbrix.operation_logs
      WHERE tenant_id = ${tenantId}::uuid
        AND created_at >= ${since}
      GROUP BY operation_type
    `;

    const total = parseInt(stats.total, 10) || 0;
    const completed = parseInt(stats.completed, 10) || 0;

    return {
      totalOperations: total,
      completed,
      failed: parseInt(stats.failed, 10) || 0,
      rolledBack: parseInt(stats.rolled_back, 10) || 0,
      timeout: parseInt(stats.timeout, 10) || 0,
      avgDurationMs: parseFloat(stats.avg_duration_ms) || 0,
      successRate: total > 0 ? (completed / total) * 100 : 100,
      byType: Object.fromEntries(
        typeCounts.map((r: any) => [r.operation_type, parseInt(r.count, 10)])
      ) as Record<OperationType, number>,
    };
  },

  /**
   * Find incomplete operations (for recovery/alerting)
   */
  async findIncompleteOperations(
    maxAgeMinutes: number = 30
  ): Promise<OperationLog[]> {
    const cutoff = new Date(Date.now() - maxAgeMinutes * 60 * 1000);

    const rows = await sql`
      SELECT * FROM _vaultbrix.operation_logs
      WHERE status = 'started'
        AND started_at < ${cutoff}
      ORDER BY started_at ASC
      LIMIT 100
    `;

    return rows.map(this.formatRow);
  },

  /**
   * Clean up old operation logs
   */
  async cleanup(retentionDays: number = 90): Promise<number> {
    const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);

    const result = await sql`
      DELETE FROM _vaultbrix.operation_logs
      WHERE created_at < ${cutoff}
    `;

    if (result.count > 0) {
      logger.info({ deleted: result.count, retentionDays }, 'Cleaned up old operation logs');
    }

    return result.count;
  },

  /**
   * Format database row to OperationLog
   */
  formatRow(row: any): OperationLog {
    return {
      id: row.id,
      tenantId: row.tenant_id,
      operationType: row.operation_type,
      operationName: row.operation_name,
      resourceType: row.resource_type,
      resourceId: row.resource_id,
      status: row.status,
      startedAt: row.started_at,
      completedAt: row.completed_at,
      durationMs: row.duration_ms,
      inputHash: row.input_hash,
      outputHash: row.output_hash,
      rowsAffected: row.rows_affected,
      errorCode: row.error_code,
      errorMessage: row.error_message,
      retryCount: row.retry_count,
      userId: row.user_id,
      requestId: row.request_id,
      correlationId: row.correlation_id,
      metadata: row.metadata,
      createdAt: row.created_at,
    };
  },
};

/**
 * Higher-order function to wrap async operations with logging
 */
export function withOperationLogging<T>(
  context: OperationContext,
  operationType: OperationType,
  operationName: string,
  options: {
    resourceType?: string;
    resourceId?: string;
    inputData?: unknown;
  } = {}
) {
  return async (fn: () => Promise<T>): Promise<T> => {
    const operationId = await operationLoggingService.startOperation({
      context,
      operationType,
      operationName,
      ...options,
    });

    try {
      const result = await fn();
      await operationLoggingService.completeOperation({
        operationId,
        outputData: result,
      });
      return result;
    } catch (error) {
      await operationLoggingService.failOperation({
        operationId,
        errorCode: (error as any).code,
        errorMessage: (error as Error).message,
      });
      throw error;
    }
  };
}
