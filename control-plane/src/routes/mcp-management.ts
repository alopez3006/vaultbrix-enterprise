/**
 * Vaultbrix MCP Management Routes
 * ================================
 * HTTP endpoints for the MCP management server.
 * Allows LLMs to deploy and manage customer databases.
 */

import { Hono } from 'hono';
import {
  getServerInfo,
  getToolsForProtocol,
  handleToolCall,
  getTool,
} from '../mcp';
import { initializeTools } from '../mcp/tools';
import { mcpAuthMiddleware } from '../mcp/middleware/mcp-auth';
import {
  checkMcpRateLimit,
  getMcpRateLimitHeaders,
  getRateLimitInfo,
} from '../mcp/middleware/mcp-rate-limit';
import type { MCPAuthContext } from '../mcp/types';
import { TOOL_CATEGORIES, MCP_RATE_LIMITS } from '../mcp/types';
import { apiKeyService } from '../services/api-keys';

// Initialize all MCP tools on module load
initializeTools();

const app = new Hono();

/**
 * GET /mcp-manage
 * Server info endpoint - returns MCP capabilities
 */
app.get('/', (c) => {
  const serverInfo = getServerInfo();

  return c.json({
    ...serverInfo,
    description: 'Vaultbrix Management MCP Server - Deploy and manage databases with AI',
    documentation: 'https://docs.vaultbrix.com/mcp',
    authentication: {
      methods: ['Bearer JWT', 'X-API-Key'],
      hint: 'Use Authorization: Bearer <token> or X-API-Key header',
    },
    rateLimits: {
      note: 'Rate limits per minute based on plan',
      plans: MCP_RATE_LIMITS,
    },
  });
});

/**
 * GET /mcp-manage/tools
 * List all available tools
 */
app.get('/tools', (c) => {
  const tools = getToolsForProtocol();

  // Group tools by category for easier browsing
  const groupedTools = {
    read: tools.filter((t) => TOOL_CATEGORIES[t.name] === 'read'),
    write: tools.filter((t) => TOOL_CATEGORIES[t.name] === 'write'),
    dangerous: tools.filter((t) => TOOL_CATEGORIES[t.name] === 'dangerous'),
  };

  return c.json({
    success: true,
    tools,
    count: tools.length,
    grouped: groupedTools,
    categories: {
      read: 'Safe read-only operations',
      write: 'Operations that modify data',
      dangerous: 'Destructive operations requiring confirmation',
    },
  });
});

/**
 * GET /mcp-manage/tools/:toolName
 * Get details about a specific tool
 */
app.get('/tools/:toolName', (c) => {
  const toolName = c.req.param('toolName');
  const tool = getTool(toolName);

  if (!tool) {
    return c.json(
      {
        success: false,
        error: `Tool not found: ${toolName}`,
        errorCode: 'TOOL_NOT_FOUND',
      },
      404
    );
  }

  return c.json({
    success: true,
    tool: {
      name: tool.name,
      description: tool.description,
      category: tool.category,
      requiredRoles: tool.requiredRoles,
      requiresConfirmation: tool.category === 'dangerous',
      inputSchema: tool.inputSchema,
    },
  });
});

/**
 * POST /mcp-manage/tools/:toolName
 * Execute a tool (requires authentication)
 */
app.post('/tools/:toolName', mcpAuthMiddleware, async (c) => {
  const toolName = c.req.param('toolName');
  const authContext = c.get('mcpAuth') as MCPAuthContext;

  // Get user plan from context (set by auth middleware if available)
  const userPlan = c.get('userPlan') as string | undefined;

  // Check rate limit before executing
  const rateLimitCheck = checkMcpRateLimit(toolName, authContext, userPlan);

  // Set rate limit headers
  const headers = getMcpRateLimitHeaders(toolName, authContext, userPlan);
  for (const [key, value] of Object.entries(headers)) {
    c.header(key, value);
  }

  if (!rateLimitCheck.allowed) {
    c.header('Retry-After', String(rateLimitCheck.retryAfter));
    return c.json({
      success: false,
      error: rateLimitCheck.error,
      errorCode: 'RATE_LIMITED',
      retryAfter: rateLimitCheck.retryAfter,
      upgradeUrl: 'https://app.vaultbrix.com/billing',
    }, 429);
  }

  // Parse request body
  let args: Record<string, unknown> = {};
  try {
    const body = await c.req.json();
    args = body.arguments || body;
  } catch {
    // Empty body is OK for some tools
  }

  // Execute the tool
  const result = await handleToolCall(toolName, args, authContext);

  // Track API key usage if using a database API key
  if (authContext.apiKeyId) {
    // Get request context for audit logging
    const ipAddress = c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ||
                      c.req.header('x-real-ip') ||
                      undefined;
    const userAgent = c.req.header('user-agent');

    // Record usage asynchronously (don't block the response)
    apiKeyService.recordUsage(authContext.apiKeyId, {
      toolName,
      ipAddress,
      userAgent,
      requestPath: `/mcp-manage/tools/${toolName}`,
      success: result.success,
      errorMessage: result.error,
    }).catch(() => {
      // Ignore errors in usage tracking - don't fail the request
    });
  }

  // Determine status code based on result
  let statusCode = 200;
  if (!result.success) {
    switch (result.errorCode) {
      case 'TOOL_NOT_FOUND':
        statusCode = 404;
        break;
      case 'PERMISSION_DENIED':
        statusCode = 403;
        break;
      case 'VALIDATION_ERROR':
        statusCode = 400;
        break;
      case 'CONFIRMATION_REQUIRED':
        statusCode = 400;
        break;
      default:
        statusCode = 500;
    }
  }

  return c.json(result, statusCode as 200 | 400 | 403 | 404 | 500);
});

/**
 * POST /mcp-manage/batch
 * Execute multiple tools in sequence (requires authentication)
 */
app.post('/batch', mcpAuthMiddleware, async (c) => {
  const authContext = c.get('mcpAuth') as MCPAuthContext;

  let calls: Array<{ tool: string; arguments: Record<string, unknown> }> = [];
  try {
    const body = await c.req.json();
    calls = body.calls || [];
  } catch {
    return c.json(
      {
        success: false,
        error: 'Invalid request body',
        errorCode: 'VALIDATION_ERROR',
      },
      400
    );
  }

  if (!Array.isArray(calls) || calls.length === 0) {
    return c.json(
      {
        success: false,
        error: 'calls array is required',
        errorCode: 'VALIDATION_ERROR',
      },
      400
    );
  }

  // Limit batch size
  if (calls.length > 10) {
    return c.json(
      {
        success: false,
        error: 'Maximum 10 calls per batch',
        errorCode: 'BATCH_LIMIT_EXCEEDED',
      },
      400
    );
  }

  // Get user plan from context
  const userPlan = c.get('userPlan') as string | undefined;

  // Execute all calls with rate limit checks
  const results = [];
  for (const call of calls) {
    // Check rate limit for each call
    const rateLimitCheck = checkMcpRateLimit(call.tool, authContext, userPlan);

    if (!rateLimitCheck.allowed) {
      results.push({
        tool: call.tool,
        success: false,
        error: rateLimitCheck.error,
        errorCode: 'RATE_LIMITED',
        retryAfter: rateLimitCheck.retryAfter,
      });
      break; // Stop on rate limit
    }

    const result = await handleToolCall(call.tool, call.arguments || {}, authContext);
    results.push({
      tool: call.tool,
      ...result,
    });

    // Stop on first error if any call fails
    if (!result.success && result.errorCode !== 'CONFIRMATION_REQUIRED') {
      break;
    }
  }

  const allSucceeded = results.every((r) => r.success);

  return c.json({
    success: allSucceeded,
    results,
    completed: results.length,
    total: calls.length,
  });
});

/**
 * GET /mcp-manage/health
 * Health check endpoint
 */
app.get('/health', (c) => {
  return c.json({
    status: 'healthy',
    service: 'vaultbrix-mcp-management',
    timestamp: new Date().toISOString(),
  });
});

export const mcpManagementRouter = app;
