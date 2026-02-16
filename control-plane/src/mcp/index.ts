/**
 * Vaultbrix Management MCP Server
 * ================================
 * MCP server factory for database management tools.
 */

import { z } from 'zod';
import type {
  MCPToolDefinition,
  MCPToolResult,
  MCPAuthContext,
  MCPServerInfo,
  MCPToolListItem,
  ToolCategory,
  MCPRole,
} from './types';
import { TOOL_PERMISSIONS, TOOL_CATEGORIES } from './types';

// Tool registry
const toolRegistry = new Map<string, MCPToolDefinition>();

// Tool handlers
const toolHandlers = new Map<
  string,
  (args: Record<string, unknown>, ctx: MCPAuthContext) => Promise<MCPToolResult>
>();

/**
 * Register a tool with the MCP server
 */
export function registerTool(
  name: string,
  description: string,
  category: ToolCategory,
  inputSchema: z.ZodSchema,
  handler: (args: Record<string, unknown>, ctx: MCPAuthContext) => Promise<MCPToolResult>
): void {
  const requiredRoles = TOOL_PERMISSIONS[name] || ['admin'];

  toolRegistry.set(name, {
    name,
    description,
    category,
    inputSchema,
    requiredRoles,
  });

  toolHandlers.set(name, handler);
}

/**
 * Get tool definition by name
 */
export function getTool(name: string): MCPToolDefinition | undefined {
  return toolRegistry.get(name);
}

/**
 * Get all registered tools
 */
export function getAllTools(): MCPToolDefinition[] {
  return Array.from(toolRegistry.values());
}

/**
 * Get tools as list items for MCP protocol
 */
export function getToolsForProtocol(): MCPToolListItem[] {
  return Array.from(toolRegistry.values()).map((tool) => ({
    name: tool.name,
    description: tool.description,
    category: tool.category,
    inputSchema: zodToJsonSchema(tool.inputSchema),
  }));
}

/**
 * Check if user has permission to use a tool
 */
export function hasToolPermission(toolName: string, role: MCPRole): boolean {
  const requiredRoles = TOOL_PERMISSIONS[toolName];
  if (!requiredRoles) {
    return false;
  }
  return requiredRoles.includes(role);
}

/**
 * Check if a tool is dangerous (requires confirmation)
 */
export function isDangerousTool(toolName: string): boolean {
  return TOOL_CATEGORIES[toolName] === 'dangerous';
}

/**
 * Execute a tool
 */
export async function handleToolCall(
  toolName: string,
  args: Record<string, unknown>,
  ctx: MCPAuthContext
): Promise<MCPToolResult> {
  const tool = toolRegistry.get(toolName);
  const handler = toolHandlers.get(toolName);

  if (!tool || !handler) {
    return {
      success: false,
      error: `Unknown tool: ${toolName}`,
      errorCode: 'TOOL_NOT_FOUND',
    };
  }

  // Check permissions
  if (!hasToolPermission(toolName, ctx.role)) {
    return {
      success: false,
      error: `Permission denied. Tool '${toolName}' requires role: ${tool.requiredRoles.join(' or ')}`,
      errorCode: 'PERMISSION_DENIED',
    };
  }

  // Check dangerous operation confirmation
  if (isDangerousTool(toolName)) {
    const confirm = args.confirm as boolean | undefined;
    if (!confirm) {
      return {
        success: false,
        error: `This is a dangerous operation. Please set confirm: true to proceed.`,
        errorCode: 'CONFIRMATION_REQUIRED',
        affectedResources: await getAffectedResources(toolName, args),
      };
    }
  }

  // Validate input
  try {
    const validatedArgs = tool.inputSchema.parse(args);

    // Execute handler
    const result = await handler(validatedArgs, ctx);
    return result;
  } catch (error: unknown) {
    if (error instanceof z.ZodError) {
      return {
        success: false,
        error: 'Validation error',
        errorCode: 'VALIDATION_ERROR',
        result: error.errors,
      };
    }

    const message = error instanceof Error ? error.message : 'Unknown error';
    return {
      success: false,
      error: message,
      errorCode: 'EXECUTION_ERROR',
    };
  }
}

/**
 * Get server info for MCP protocol
 */
export function getServerInfo(): MCPServerInfo {
  return {
    name: 'vaultbrix-management',
    version: '1.0.0',
    protocol: 'mcp/1.0',
    capabilities: {
      tools: true,
      resources: false,
      prompts: false,
    },
    toolCount: toolRegistry.size,
  };
}

/**
 * Get the count of registered tools
 */
export function getToolCount(): number {
  return toolRegistry.size;
}

/**
 * Get affected resources for dangerous operations (for confirmation prompts)
 */
async function getAffectedResources(
  toolName: string,
  args: Record<string, unknown>
): Promise<string[]> {
  const projectId = args.project_id as string | undefined;
  const resources: string[] = [];

  switch (toolName) {
    case 'delete_project':
      resources.push(`Project: ${projectId}`);
      resources.push('All databases and data');
      resources.push('All backups');
      resources.push('All users and permissions');
      break;
    case 'restore_backup':
    case 'restore_to_point':
      resources.push(`Project: ${projectId}`);
      resources.push('Current database state will be replaced');
      break;
    case 'merge_branch':
      resources.push(`Branch: ${args.branch_id}`);
      resources.push('Changes will be applied to production');
      break;
    case 'delete_branch':
      resources.push(`Branch: ${args.branch_id}`);
      resources.push('All branch data will be deleted');
      break;
    case 'rollback_migration':
      resources.push(`Migration: ${args.migration_id}`);
      resources.push('Data may be lost if migration is not reversible');
      break;
    default:
      if (projectId) {
        resources.push(`Project: ${projectId}`);
      }
  }

  return resources;
}

/**
 * Convert Zod schema to JSON Schema (simplified)
 */
function zodToJsonSchema(schema: z.ZodSchema): {
  type: 'object';
  properties: Record<string, unknown>;
  required?: string[];
} {
  // This is a simplified conversion
  // For full implementation, use zod-to-json-schema package
  const shape = (schema as z.ZodObject<z.ZodRawShape>)._def?.shape?.();

  if (!shape) {
    return { type: 'object', properties: {} };
  }

  const properties: Record<string, unknown> = {};
  const required: string[] = [];

  for (const [key, value] of Object.entries(shape)) {
    const zodType = value as z.ZodTypeAny;
    const def = zodType._def;

    // Check if required
    if (!zodType.isOptional()) {
      required.push(key);
    }

    // Get type info
    const innerType = def.innerType || zodType;
    const typeName = innerType._def?.typeName;

    switch (typeName) {
      case 'ZodString':
        properties[key] = { type: 'string' };
        break;
      case 'ZodNumber':
        properties[key] = { type: 'number' };
        break;
      case 'ZodBoolean':
        properties[key] = { type: 'boolean' };
        break;
      case 'ZodArray':
        properties[key] = { type: 'array' };
        break;
      case 'ZodEnum':
        properties[key] = {
          type: 'string',
          enum: def.values,
        };
        break;
      default:
        properties[key] = { type: 'string' };
    }

    // Add description if available
    if (def.description) {
      (properties[key] as Record<string, unknown>).description = def.description;
    }
  }

  return {
    type: 'object',
    properties,
    required: required.length > 0 ? required : undefined,
  };
}

// Export the registry for testing
export { toolRegistry, toolHandlers };
