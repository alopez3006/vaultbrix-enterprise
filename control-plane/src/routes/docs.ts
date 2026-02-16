/**
 * API Documentation Routes
 * ========================
 * Serves OpenAPI spec and Swagger UI for API documentation.
 */

import { Hono } from 'hono';
import { swaggerUI } from '@hono/swagger-ui';
import { openApiConfig, securitySchemes } from '../openapi/config';

export const docsRouter = new Hono();

/**
 * OpenAPI specification
 * Manually constructed for now, will be auto-generated as routes migrate
 */
const openApiSpec = {
  ...openApiConfig,
  components: {
    securitySchemes,
    schemas: {
      Error: {
        type: 'object',
        properties: {
          error: { type: 'string', example: 'Validation error' },
          request_id: { type: 'string', format: 'uuid' },
          details: { type: 'object' },
        },
        required: ['error'],
      },
      Liveness: {
        type: 'object',
        properties: {
          status: { type: 'string', enum: ['ok'] },
          service: { type: 'string', example: 'vaultbrix-control-plane' },
          version: { type: 'string', example: '0.4.0' },
          timestamp: { type: 'string', format: 'date-time' },
          uptime_seconds: { type: 'integer', example: 3600 },
        },
      },
      Readiness: {
        type: 'object',
        properties: {
          ready: { type: 'boolean' },
          status: { type: 'string', enum: ['ready', 'not_ready'] },
          timestamp: { type: 'string', format: 'date-time' },
          checks: {
            type: 'object',
            properties: {
              postgres: { $ref: '#/components/schemas/HealthCheck' },
              redis: { $ref: '#/components/schemas/HealthCheck' },
            },
          },
        },
      },
      HealthCheck: {
        type: 'object',
        properties: {
          status: { type: 'string', enum: ['healthy', 'unhealthy', 'unknown'] },
          latency_ms: { type: 'integer', example: 12 },
          error: { type: 'string' },
          timestamp: { type: 'string', format: 'date-time' },
        },
      },
      Project: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          slug: { type: 'string', example: 'my-project' },
          name: { type: 'string', example: 'My Project' },
          status: { type: 'string', enum: ['active', 'paused', 'deleted'] },
          plan: { type: 'string', enum: ['free', 'pro', 'enterprise'] },
          ownerEmail: { type: 'string', format: 'email' },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
    },
  },
  paths: {
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'Liveness probe',
        description: 'Returns 200 if the service is running. Used by Kubernetes for liveness checks.',
        operationId: 'getHealth',
        responses: {
          200: {
            description: 'Service is alive',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/Liveness' },
              },
            },
          },
        },
      },
    },
    '/ready': {
      get: {
        tags: ['Health'],
        summary: 'Readiness probe',
        description: 'Returns 200 if all dependencies are healthy, 503 otherwise. Used by Kubernetes for readiness checks.',
        operationId: 'getReady',
        responses: {
          200: {
            description: 'Service is ready to accept traffic',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/Readiness' },
              },
            },
          },
          503: {
            description: 'Service is not ready',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/Readiness' },
              },
            },
          },
        },
      },
    },
    '/metrics': {
      get: {
        tags: ['Health'],
        summary: 'Prometheus metrics',
        description: 'Returns metrics in Prometheus text format for scraping.',
        operationId: 'getMetrics',
        responses: {
          200: {
            description: 'Prometheus metrics',
            content: {
              'text/plain': {
                schema: { type: 'string' },
                example: '# HELP vaultbrix_uptime_seconds Service uptime\n# TYPE vaultbrix_uptime_seconds counter\nvaultbrix_uptime_seconds 3600',
              },
            },
          },
        },
      },
    },
    '/api/v1/projects': {
      get: {
        tags: ['Projects'],
        summary: 'List projects',
        description: 'List all projects accessible to the authenticated user.',
        operationId: 'listProjects',
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'List of projects',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean' },
                    data: {
                      type: 'array',
                      items: { $ref: '#/components/schemas/Project' },
                    },
                  },
                },
              },
            },
          },
          401: {
            description: 'Unauthorized',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/Error' },
              },
            },
          },
        },
      },
      post: {
        tags: ['Projects'],
        summary: 'Create project',
        description: 'Create a new project/tenant.',
        operationId: 'createProject',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  name: { type: 'string', example: 'My Project' },
                  slug: { type: 'string', example: 'my-project', pattern: '^[a-z0-9-]+$' },
                },
                required: ['name'],
              },
            },
          },
        },
        responses: {
          201: {
            description: 'Project created',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean' },
                    data: { $ref: '#/components/schemas/Project' },
                  },
                },
              },
            },
          },
          400: {
            description: 'Validation error',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/Error' },
              },
            },
          },
          401: {
            description: 'Unauthorized',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/Error' },
              },
            },
          },
        },
      },
    },
    '/auth/token': {
      post: {
        tags: ['Auth'],
        summary: 'Exchange credentials for JWT',
        description: 'Exchange frontend credentials for a JWT token.',
        operationId: 'exchangeToken',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  email: { type: 'string', format: 'email' },
                  name: { type: 'string' },
                },
                required: ['email'],
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Token issued',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean' },
                    token: { type: 'string' },
                    user: {
                      type: 'object',
                      properties: {
                        email: { type: 'string' },
                        name: { type: 'string' },
                      },
                    },
                  },
                },
              },
            },
          },
          401: {
            description: 'Unauthorized',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/Error' },
              },
            },
          },
        },
      },
    },
  },
};

/**
 * GET /api/docs - Swagger UI
 */
docsRouter.get(
  '/',
  swaggerUI({
    url: '/api/docs/openapi.json',
  })
);

/**
 * GET /api/docs/openapi.json - OpenAPI spec
 */
docsRouter.get('/openapi.json', (c) => {
  return c.json(openApiSpec);
});
