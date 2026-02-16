# OpenAPI Migration Plan

**Status:** In Progress
**Target:** Full API documentation with Swagger UI at `/api/docs`

## Current State

- Swagger UI: Accessible at `/api/docs`
- OpenAPI config: [control-plane/src/openapi/config.ts](control-plane/src/openapi/config.ts)
- Common schemas: Error responses, pagination defined

## Route Files to Migrate (21 total)

### Priority 1: Public/Core APIs (Week 1)

| Route | Endpoints | Complexity | Notes |
|-------|-----------|------------|-------|
| `health.ts` | 3 | Low | Already structured, quick win |
| `auth.ts` | 4 | Medium | Token exchange, refresh |
| `projects.ts` | 5 | Medium | Core CRUD operations |

### Priority 2: User-Facing Features (Week 2)

| Route | Endpoints | Complexity | Notes |
|-------|-----------|------------|-------|
| `users.ts` | 6 | Medium | Invite, roles, permissions |
| `billing.ts` | 5 | Medium | Stripe integration |
| `settings.ts` | 4 | Low | User preferences |
| `dashboard.ts` | 3 | Low | Status and metrics |

### Priority 3: Database Features (Week 3)

| Route | Endpoints | Complexity | Notes |
|-------|-----------|------------|-------|
| `database.ts` | 8 | High | Tables, queries, SQL editor |
| `storage.ts` | 6 | Medium | Buckets, policies, S3-compatible |
| `functions.ts` | 7 | Medium | Edge functions, deploy |
| `backups.ts` | 5 | Medium | PITR, snapshots |

### Priority 4: Project Features (Week 4)

| Route | Endpoints | Complexity | Notes |
|-------|-----------|------------|-------|
| `branches.ts` | 5 | Medium | Database branching |
| `migrations.ts` | 4 | Medium | Schema migrations |
| `recovery.ts` | 3 | Medium | Point-in-time recovery |
| `domains.ts` | 4 | Medium | Custom domains |

### Priority 5: Admin/Internal (Week 5)

| Route | Endpoints | Complexity | Notes |
|-------|-----------|------------|-------|
| `admin.ts` | 8 | High | Super admin operations |
| `tenant-data.ts` | 4 | Low | Tenant scoped data |
| `auth-settings.ts` | 6 | Medium | Auth providers, security |
| `internal.ts` | 2 | Low | Infrastructure endpoints |

### Priority 6: MCP/Advanced (Week 6)

| Route | Endpoints | Complexity | Notes |
|-------|-----------|------------|-------|
| `mcp.ts` | 10+ | High | Snipara integration |
| `mcp-management.ts` | 8 | High | LLM database ops |

---

## Migration Pattern

### Step 1: Create Schema File

```typescript
// control-plane/src/openapi/schemas/projects.ts
import { z } from '@hono/zod-openapi';

export const ProjectSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(100),
  slug: z.string().regex(/^[a-z0-9-]+$/),
  status: z.enum(['active', 'paused', 'deleted']),
  created_at: z.string().datetime(),
  updated_at: z.string().datetime(),
}).openapi('Project');

export const CreateProjectSchema = z.object({
  name: z.string().min(1).max(100),
  region: z.enum(['ch-gva-2', 'de-fra-1']).optional(),
}).openapi('CreateProject');
```

### Step 2: Create OpenAPI Route

```typescript
// control-plane/src/openapi/routes/projects.ts
import { createRoute, OpenAPIHono } from '@hono/zod-openapi';
import { ProjectSchema, CreateProjectSchema } from '../schemas/projects';
import { ErrorResponseSchema } from '../config';

const app = new OpenAPIHono();

const listProjects = createRoute({
  method: 'get',
  path: '/projects',
  tags: ['Projects'],
  security: [{ bearerAuth: [] }],
  responses: {
    200: {
      content: {
        'application/json': {
          schema: z.object({
            projects: z.array(ProjectSchema),
          }),
        },
      },
      description: 'List of projects',
    },
    401: {
      content: { 'application/json': { schema: ErrorResponseSchema } },
      description: 'Unauthorized',
    },
  },
});

app.openapi(listProjects, async (c) => {
  // Implementation
});

export { app as projectsOpenAPIRouter };
```

### Step 3: Register in docs.ts

```typescript
// Update control-plane/src/routes/docs.ts
import { projectsOpenAPIRouter } from '../openapi/routes/projects';

app.route('/api/v1', projectsOpenAPIRouter);
```

---

## File Structure (Target)

```
control-plane/src/openapi/
├── config.ts              # Base config (exists)
├── schemas/
│   ├── common.ts          # Error, pagination
│   ├── projects.ts
│   ├── users.ts
│   ├── database.ts
│   ├── storage.ts
│   └── ...
├── routes/
│   ├── projects.ts
│   ├── users.ts
│   ├── database.ts
│   └── ...
└── index.ts               # Aggregate all routes
```

---

## Verification Checklist

For each migrated route:

- [ ] Schema file created with Zod types
- [ ] OpenAPI route with proper tags and security
- [ ] Request/response examples added
- [ ] Error responses documented
- [ ] Route registered in docs.ts
- [ ] Swagger UI shows endpoint correctly
- [ ] Existing functionality unchanged

---

## Next Actions

1. **Start with health.ts** - Already has types, quick migration
2. **Create schemas/common.ts** - Move shared schemas
3. **Migrate auth.ts** - Core authentication endpoints
4. **Migrate projects.ts** - Primary CRUD operations

---

## Dependencies

Already installed:
- `@hono/swagger-ui` - Swagger UI rendering
- `@hono/zod-openapi` - OpenAPI spec generation from Zod

No additional dependencies needed.
