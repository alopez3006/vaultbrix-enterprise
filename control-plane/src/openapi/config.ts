/**
 * OpenAPI Configuration
 * =====================
 * Base configuration for Vaultbrix API documentation.
 */

import { z } from '@hono/zod-openapi';

/**
 * OpenAPI document metadata
 */
export const openApiConfig = {
  openapi: '3.1.0',
  info: {
    title: 'Vaultbrix Control Plane API',
    version: '0.4.0',
    description: `
# Vaultbrix API

The first European AI-native Database-as-a-Service platform.

## Overview

Vaultbrix provides a complete database platform built on PostgreSQL with:
- Multi-tenant database isolation
- AI-powered context engine (Snipara integration)
- Database branching and PITR
- Custom domains with automatic SSL
- S3-compatible object storage
- Edge functions

## Authentication

All API endpoints require authentication via one of:

### JWT Bearer Token
\`\`\`
Authorization: Bearer <token>
\`\`\`

Obtain a token via the \`/auth/token\` endpoint.

### API Key
\`\`\`
X-API-Key: <api-key>
\`\`\`

For service-to-service communication.

## Tenant Context

Most endpoints require a tenant context via the \`X-Tenant-ID\` header:
\`\`\`
X-Tenant-ID: <project-slug-or-id>
\`\`\`

## Rate Limits

Rate limits are enforced per-tenant based on plan:
- Free: 60 requests/minute
- Pro: 200 requests/minute
- Enterprise: 1000 requests/minute

Rate limit headers are included in responses:
- \`X-RateLimit-Limit\`: Maximum requests
- \`X-RateLimit-Remaining\`: Requests remaining
- \`X-RateLimit-Reset\`: Unix timestamp when limit resets
    `.trim(),
    contact: {
      name: 'Vaultbrix Support',
      email: 'support@starbox-group.com',
      url: 'https://vaultbrix.com/support',
    },
    license: {
      name: 'Proprietary',
      url: 'https://vaultbrix.com/terms',
    },
  },
  servers: [
    {
      url: 'https://api.vaultbrix.com',
      description: 'Production',
    },
    {
      url: 'http://localhost:4100',
      description: 'Local Development',
    },
  ],
  tags: [
    { name: 'Health', description: 'Health check endpoints' },
    { name: 'Auth', description: 'Authentication and authorization' },
    { name: 'Projects', description: 'Project/tenant management' },
    { name: 'Database', description: 'Database operations' },
    { name: 'Storage', description: 'Object storage (S3-compatible)' },
    { name: 'Functions', description: 'Edge function deployment' },
    { name: 'Branches', description: 'Database branching' },
    { name: 'Backups', description: 'Backup and restore' },
    { name: 'Domains', description: 'Custom domain management' },
    { name: 'Users', description: 'User management and invitations' },
    { name: 'Billing', description: 'Subscription and usage billing' },
    { name: 'Admin', description: 'Platform administration (super admin only)' },
  ],
};

/**
 * Security schemes for OpenAPI
 */
export const securitySchemes = {
  bearerAuth: {
    type: 'http' as const,
    scheme: 'bearer',
    bearerFormat: 'JWT',
    description: 'JWT token obtained from /auth/token',
  },
  apiKeyAuth: {
    type: 'apiKey' as const,
    in: 'header' as const,
    name: 'X-API-Key',
    description: 'Service API key for machine-to-machine auth',
  },
  tenantId: {
    type: 'apiKey' as const,
    in: 'header' as const,
    name: 'X-Tenant-ID',
    description: 'Tenant/project identifier for scoped operations',
  },
};

/**
 * Common error response schema
 */
export const ErrorResponseSchema = z.object({
  error: z.string().openapi({
    example: 'Validation error',
    description: 'Error message',
  }),
  request_id: z.string().uuid().optional().openapi({
    example: '550e8400-e29b-41d4-a716-446655440000',
    description: 'Request ID for debugging',
  }),
  details: z.any().optional().openapi({
    description: 'Additional error details',
  }),
});

/**
 * Common success response wrapper
 */
export const SuccessResponseSchema = <T extends z.ZodTypeAny>(dataSchema: T) =>
  z.object({
    success: z.literal(true),
    data: dataSchema,
    request_id: z.string().uuid().optional(),
  });

/**
 * Pagination parameters schema
 */
export const PaginationSchema = z.object({
  page: z.coerce.number().int().positive().default(1).openapi({
    example: 1,
    description: 'Page number (1-indexed)',
  }),
  limit: z.coerce.number().int().positive().max(100).default(20).openapi({
    example: 20,
    description: 'Items per page (max 100)',
  }),
});

/**
 * Paginated response schema
 */
export const PaginatedResponseSchema = <T extends z.ZodTypeAny>(itemSchema: T) =>
  z.object({
    items: z.array(itemSchema),
    pagination: z.object({
      page: z.number(),
      limit: z.number(),
      total: z.number(),
      hasMore: z.boolean(),
    }),
  });
