/**
 * Scheduled Tasks API Routes
 * ===========================
 * Admin endpoints for managing and triggering scheduled compliance tasks.
 *
 * SOC 2 Controls:
 * - CC7.2: System Operations (automated monitoring)
 * - CC6.2: Access Reviews (quarterly campaigns)
 * - CC7.4: Incident Response (IR drill reminders)
 */

import { Hono } from 'hono';
import { getScheduledTasksService } from '../services/scheduledTasks';
import { sql } from '../db/queries';
import { jwtMiddleware, requireSuperAdmin } from '../middleware/auth';

export function createScheduledTasksRoutes() {
  const app = new Hono();

  // All scheduled tasks routes require super admin access
  app.use('*', jwtMiddleware);
  app.use('*', requireSuperAdmin());

  const scheduledTasks = getScheduledTasksService();

  /**
   * GET /scheduled-tasks
   * List all scheduled task configurations
   */
  app.get('/', async (c) => {
    try {
      const tasks = await scheduledTasks.getTaskConfigs();
      return c.json({ tasks });
    } catch (error) {
      console.error('Failed to get scheduled tasks:', error);
      return c.json({ error: 'Failed to retrieve scheduled tasks' }, 500);
    }
  });

  /**
   * GET /scheduled-tasks/logs
   * Get execution logs for scheduled tasks
   */
  app.get('/logs', async (c) => {
    const taskName = c.req.query('task');
    const limit = parseInt(c.req.query('limit') || '50');

    try {
      let result;
      if (taskName) {
        result = await sql`
          SELECT
            id,
            task_name,
            success,
            message,
            details,
            executed_at
          FROM _vaultbrix.scheduled_task_logs
          WHERE task_name = ${taskName}
          ORDER BY executed_at DESC
          LIMIT ${limit}
        `;
      } else {
        result = await sql`
          SELECT
            id,
            task_name,
            success,
            message,
            details,
            executed_at
          FROM _vaultbrix.scheduled_task_logs
          ORDER BY executed_at DESC
          LIMIT ${limit}
        `;
      }

      return c.json({
        logs: result.map((row) => ({
          id: row.id,
          taskName: row.task_name,
          success: row.success,
          message: row.message,
          details: row.details,
          executedAt: row.executed_at,
        })),
      });
    } catch (error) {
      console.error('Failed to get task logs:', error);
      return c.json({ error: 'Failed to retrieve task logs' }, 500);
    }
  });

  /**
   * POST /scheduled-tasks/run/quarterly
   * Manually trigger all quarterly tasks
   */
  app.post('/run/quarterly', async (c) => {
    try {
      const results = await scheduledTasks.runQuarterlyTasks();
      return c.json({ results });
    } catch (error) {
      console.error('Failed to run quarterly tasks:', error);
      return c.json({ error: 'Failed to run quarterly tasks' }, 500);
    }
  });

  /**
   * POST /scheduled-tasks/run/daily
   * Manually trigger all daily tasks
   */
  app.post('/run/daily', async (c) => {
    try {
      const results = await scheduledTasks.runDailyTasks();
      return c.json({ results });
    } catch (error) {
      console.error('Failed to run daily tasks:', error);
      return c.json({ error: 'Failed to run daily tasks' }, 500);
    }
  });

  /**
   * POST /scheduled-tasks/run/access-review
   * Manually trigger access review campaign creation
   */
  app.post('/run/access-review', async (c) => {
    try {
      const result = await scheduledTasks.createQuarterlyAccessReview();
      return c.json({ result });
    } catch (error) {
      console.error('Failed to create access review:', error);
      return c.json({ error: 'Failed to create access review campaign' }, 500);
    }
  });

  /**
   * POST /scheduled-tasks/run/ir-drill-reminder
   * Manually trigger IR drill reminder
   */
  app.post('/run/ir-drill-reminder', async (c) => {
    try {
      const result = await scheduledTasks.createQuarterlyIRDrillReminder();
      return c.json({ result });
    } catch (error) {
      console.error('Failed to create IR drill reminder:', error);
      return c.json({ error: 'Failed to create IR drill reminder' }, 500);
    }
  });

  /**
   * POST /scheduled-tasks/run/monthly-metrics
   * Manually trigger monthly metrics generation
   */
  app.post('/run/monthly-metrics', async (c) => {
    try {
      const result = await scheduledTasks.generateMonthlyMetrics();
      return c.json({ result });
    } catch (error) {
      console.error('Failed to generate metrics:', error);
      return c.json({ error: 'Failed to generate monthly metrics' }, 500);
    }
  });

  /**
   * GET /scheduled-tasks/notifications
   * Get active notifications for admin
   */
  app.get('/notifications', async (c) => {
    try {
      const result = await sql`
        SELECT
          id,
          type,
          title,
          message,
          priority,
          created_at,
          expires_at
        FROM _vaultbrix.notifications
        WHERE dismissed_at IS NULL
        AND (expires_at IS NULL OR expires_at > NOW())
        ORDER BY
          CASE priority
            WHEN 'critical' THEN 1
            WHEN 'high' THEN 2
            WHEN 'normal' THEN 3
            WHEN 'low' THEN 4
          END,
          created_at DESC
        LIMIT 20
      `;

      return c.json({
        notifications: result.map((row) => ({
          id: row.id,
          type: row.type,
          title: row.title,
          message: row.message,
          priority: row.priority,
          createdAt: row.created_at,
          expiresAt: row.expires_at,
        })),
      });
    } catch (error) {
      console.error('Failed to get notifications:', error);
      return c.json({ error: 'Failed to retrieve notifications' }, 500);
    }
  });

  /**
   * POST /scheduled-tasks/notifications/:id/dismiss
   * Dismiss a notification
   */
  app.post('/notifications/:id/dismiss', async (c) => {
    const { id } = c.req.param();

    try {
      await sql`
        UPDATE _vaultbrix.notifications
        SET dismissed_at = NOW()
        WHERE id = ${id}::uuid
      `;

      return c.json({ success: true });
    } catch (error) {
      console.error('Failed to dismiss notification:', error);
      return c.json({ error: 'Failed to dismiss notification' }, 500);
    }
  });

  /**
   * PATCH /scheduled-tasks/:taskName
   * Enable/disable a scheduled task
   */
  app.patch('/:taskName', async (c) => {
    const { taskName } = c.req.param();
    const body = await c.req.json();
    const { enabled } = body;

    if (typeof enabled !== 'boolean') {
      return c.json({ error: 'enabled must be a boolean' }, 400);
    }

    try {
      await sql`
        UPDATE _vaultbrix.scheduled_tasks
        SET enabled = ${enabled}, updated_at = NOW()
        WHERE task_name = ${taskName}
      `;

      return c.json({ success: true, taskName, enabled });
    } catch (error) {
      console.error('Failed to update task:', error);
      return c.json({ error: 'Failed to update scheduled task' }, 500);
    }
  });

  return app;
}
