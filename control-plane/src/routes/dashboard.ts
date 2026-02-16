import { Hono } from 'hono';
import { sql } from '../db/queries';
import { billingService, PLANS } from '../services/billing';
import { getCachedIntrospection, getAgentMemory } from '../services/snipara';

const app = new Hono();

/**
 * Get overall system status
 */
app.get('/status', async (c) => {
  // Check database connection
  let dbStatus = 'healthy';
  try {
    await sql`SELECT 1`;
  } catch (error) {
    dbStatus = 'unhealthy';
  }

  // Get tenant counts
  const tenantCounts = await sql`
    SELECT
      COUNT(*) FILTER (WHERE status = 'active') as active,
      COUNT(*) FILTER (WHERE status = 'paused') as paused,
      COUNT(*) as total
    FROM _vaultbrix.tenants
    WHERE status != 'deleted'
  `;

  // Get plan distribution
  const planDistribution = await sql`
    SELECT plan, COUNT(*)::int as count
    FROM _vaultbrix.tenants
    WHERE status != 'deleted'
    GROUP BY plan
  `;

  return c.json({
    success: true,
    status: dbStatus === 'healthy' ? 'operational' : 'degraded',
    timestamp: new Date().toISOString(),
    services: {
      database: dbStatus,
      api: 'healthy',
      snipara: 'healthy',
    },
    tenants: {
      active: tenantCounts[0]?.active || 0,
      paused: tenantCounts[0]?.paused || 0,
      total: tenantCounts[0]?.total || 0,
    },
    planDistribution: planDistribution.reduce((acc, row) => {
      acc[row.plan] = row.count;
      return acc;
    }, {} as Record<string, number>),
  });
});

/**
 * Get tenant dashboard overview
 */
app.get('/:tenantSlug', async (c) => {
  const tenantSlug = c.req.param('tenantSlug');

  const tenant = await sql`
    SELECT
      id, slug, name, status, plan, owner_email,
      snipara_project_id, snipara_mcp_endpoint,
      snipara_last_sync, snipara_context_tokens,
      stripe_customer_id, stripe_subscription_id,
      subscription_status, current_period_end,
      created_at
    FROM _vaultbrix.tenants
    WHERE slug = ${tenantSlug} AND status != 'deleted'
  `;

  if (!tenant[0]) {
    return c.json({ error: 'Tenant not found' }, 404);
  }

  const tenantData = tenant[0];
  const planConfig = PLANS[tenantData.plan as keyof typeof PLANS];

  // Get usage metrics
  const usage = await billingService.getUsageMetrics(tenantData.id);

  // Get Agent Memory count
  const memory = await getAgentMemory(tenantData.id);

  // Get schema stats from cache
  const schemaName = `tenant_${tenantSlug}`;
  const cachedSchema = await getCachedIntrospection(tenantData.id, schemaName, 60);

  // Calculate Snipara compression ratio
  const compressionRatio = cachedSchema
    ? Math.round((1 - (tenantData.snipara_context_tokens || 0) / (cachedSchema.totalColumns * 100 + cachedSchema.totalTables * 500)) * 100)
    : 0;

  return c.json({
    success: true,
    tenant: {
      id: tenantData.id,
      slug: tenantData.slug,
      name: tenantData.name,
      status: tenantData.status,
      createdAt: tenantData.created_at,
    },
    billing: {
      plan: tenantData.plan,
      planName: planConfig.name,
      price: planConfig.price,
      stripeCustomerId: tenantData.stripe_customer_id,
      subscriptionStatus: tenantData.subscription_status || 'active',
      currentPeriodEnd: tenantData.current_period_end,
    },
    usage: {
      snipara_requests: {
        current: usage.snipara_requests,
        limit: planConfig.limits.snipara_requests,
        percentage: planConfig.limits.snipara_requests === -1
          ? 0
          : Math.round((usage.snipara_requests / planConfig.limits.snipara_requests) * 100),
      },
      snipara_memory_entries: {
        current: memory.length,
        limit: planConfig.limits.snipara_memory_entries,
        percentage: planConfig.limits.snipara_memory_entries === -1
          ? 0
          : Math.round((memory.length / planConfig.limits.snipara_memory_entries) * 100),
      },
      databases: {
        current: usage.databases,
        limit: planConfig.limits.databases,
      },
      storage_gb: {
        current: usage.storage_bytes / (1024 * 1024 * 1024),
        limit: planConfig.limits.storage_gb,
      },
    },
    snipara: {
      projectId: tenantData.snipara_project_id,
      mcpEndpoint: tenantData.snipara_mcp_endpoint,
      lastSync: tenantData.snipara_last_sync,
      contextTokens: tenantData.snipara_context_tokens,
      compressionRatio: `${compressionRatio}%`,
      schema: cachedSchema ? {
        tables: cachedSchema.totalTables,
        columns: cachedSchema.totalColumns,
        introspectedAt: cachedSchema.introspectedAt,
      } : null,
      memory: {
        count: memory.length,
        conventions: memory.filter((m: any) => m.memory_type === 'convention').length,
        decisions: memory.filter((m: any) => m.memory_type === 'decision').length,
        facts: memory.filter((m: any) => m.memory_type === 'fact').length,
      },
    },
    mcpConfigs: {
      claudeCode: {
        mcpServers: {
          [`vaultbrix-${tenantSlug}`]: {
            type: 'sse',
            url: tenantData.snipara_mcp_endpoint || `http://localhost:4100/mcp/${tenantSlug}`,
          },
        },
      },
      cursor: {
        mcpServers: {
          vaultbrix: {
            url: tenantData.snipara_mcp_endpoint || `http://localhost:4100/mcp/${tenantSlug}`,
            transport: 'sse',
          },
        },
      },
    },
  });
});

/**
 * Get recent activity for a tenant
 */
app.get('/:tenantSlug/activity', async (c) => {
  const tenantSlug = c.req.param('tenantSlug');
  const limit = parseInt(c.req.query('limit') || '20');

  const tenant = await sql`
    SELECT id FROM _vaultbrix.tenants
    WHERE slug = ${tenantSlug} AND status != 'deleted'
  `;

  if (!tenant[0]) {
    return c.json({ error: 'Tenant not found' }, 404);
  }

  const activity = await sql`
    SELECT id, event_type, event_data, created_at
    FROM _vaultbrix.usage_logs
    WHERE tenant_id = ${tenant[0].id}::uuid
    ORDER BY created_at DESC
    LIMIT ${limit}
  `;

  return c.json({
    success: true,
    tenant: tenantSlug,
    activity,
    count: activity.length,
  });
});

/**
 * Get monthly usage summary for a tenant
 */
app.get('/:tenantSlug/usage/monthly', async (c) => {
  const tenantSlug = c.req.param('tenantSlug');

  const tenant = await sql`
    SELECT id, plan FROM _vaultbrix.tenants
    WHERE slug = ${tenantSlug} AND status != 'deleted'
  `;

  if (!tenant[0]) {
    return c.json({ error: 'Tenant not found' }, 404);
  }

  // Get usage per day for the current month
  const dailyUsage = await sql`
    SELECT
      DATE(created_at) as date,
      event_type,
      COUNT(*)::int as count
    FROM _vaultbrix.usage_logs
    WHERE tenant_id = ${tenant[0].id}::uuid
      AND created_at >= date_trunc('month', now())
    GROUP BY DATE(created_at), event_type
    ORDER BY date
  `;

  // Get total per event type
  const totals = await sql`
    SELECT
      event_type,
      COUNT(*)::int as count
    FROM _vaultbrix.usage_logs
    WHERE tenant_id = ${tenant[0].id}::uuid
      AND created_at >= date_trunc('month', now())
    GROUP BY event_type
  `;

  return c.json({
    success: true,
    tenant: tenantSlug,
    plan: tenant[0].plan,
    period: {
      start: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString(),
      end: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).toISOString(),
    },
    dailyUsage,
    totals: totals.reduce((acc, row) => {
      acc[row.event_type] = row.count;
      return acc;
    }, {} as Record<string, number>),
  });
});

export const dashboardRouter = app;
