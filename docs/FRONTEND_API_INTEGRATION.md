# Frontend API Integration Documentation

**Date:** 2026-02-08
**Author:** Claude Opus 4.5
**Version:** 1.0.0

## Overview

This document describes the complete frontend API integration for the Vaultbrix dashboard. All dashboard pages have been wired to the real backend API, replacing mock/hardcoded data with live API calls.

---

## Files Modified

### API Client & Hooks

| File | Description |
|------|-------------|
| `frontend/src/lib/api.ts` | Type-safe API client with all endpoints |
| `frontend/src/hooks/useApi.ts` | React hooks for API state management |

### Dashboard Pages

| File | Lines | Description |
|------|-------|-------------|
| `frontend/src/app/dashboard/database/page.tsx` | ~650 | Database management with SQL Editor |
| `frontend/src/app/dashboard/storage/page.tsx` | ~410 | Storage bucket management |
| `frontend/src/app/dashboard/functions/page.tsx` | ~586 | Edge function deployment |
| `frontend/src/app/dashboard/auth/page.tsx` | ~714 | User & OAuth provider management |
| `frontend/src/app/dashboard/settings/page.tsx` | ~810 | Project settings & danger zone |

### Existing Components

| File | Status | Notes |
|------|--------|-------|
| `frontend/src/components/domains/CustomDomainCard.tsx` | Already API-connected | No changes needed |

---

## Architecture

### API Client Pattern

```typescript
// Singleton API client with tenant support
const api = new VaultbrixAPI();
api.setToken(jwtToken);      // Set auth token
api.setTenantId(tenantId);   // Set tenant context via X-Tenant-ID header

// Usage
const users = await api.users.list();
const bucket = await api.storage.createBucket({ name: 'avatars', public: true });
```

### React Hooks Pattern

Each domain has a dedicated hook that provides:
- **State**: `data`, `loading`, `error`
- **Actions**: CRUD operations that update local state
- **Fetch**: Initial data loading function

```typescript
// Example: useStorage hook
const {
  buckets,           // Bucket[] state
  loading,           // boolean
  error,             // string | null
  fetchBuckets,      // () => Promise<void>
  createBucket,      // (data) => Promise<Bucket | null>
  updateBucket,      // (id, data) => Promise<Bucket | null>
  deleteBucket,      // (id) => Promise<boolean>
} = useStorage();
```

---

## Hooks Reference

### useUsers()
User management for the current project.

```typescript
interface User {
  id: string;
  email: string;
  role: 'owner' | 'admin' | 'developer' | 'viewer';
  status: 'active' | 'suspended' | 'pending';
  displayName?: string;
  avatarUrl?: string;
  createdAt: string;
  lastActiveAt?: string;
}

const {
  users,
  loading,
  error,
  fetchUsers,
  inviteUser,    // (email, role) => Promise<User | null>
  updateUser,    // (id, { role?, status? }) => Promise<User | null>
  removeUser,    // (id) => Promise<boolean>
} = useUsers();
```

### useStorage()
Storage bucket management.

```typescript
interface Bucket {
  id: string;
  name: string;
  public: boolean;
  fileSizeLimit?: number;
  allowedMimeTypes?: string[];
  objectCount?: number;
  totalSize?: number;
  createdAt: string;
  updatedAt: string;
}

const {
  buckets,
  loading,
  error,
  fetchBuckets,
  createBucket,  // (data) => Promise<Bucket | null>
  updateBucket,  // (id, data) => Promise<Bucket | null>
  deleteBucket,  // (id) => Promise<boolean>
} = useStorage();
```

### useFunctions()
Edge function deployment and management.

```typescript
interface EdgeFunction {
  id: string;
  name: string;
  slug: string;
  version: number;
  status: 'pending' | 'deploying' | 'active' | 'failed' | 'disabled';
  entrypoint: string;
  verifyJwt: boolean;
  invokeUrl?: string;
  createdAt: string;
  updatedAt: string;
  deployedAt?: string;
  lastInvokedAt?: string;
  invocationCount?: number;
}

const {
  functions,
  loading,
  error,
  fetchFunctions,
  deployFunction,   // (data) => Promise<EdgeFunction | null>
  updateFunction,   // (id, data) => Promise<EdgeFunction | null>
  deleteFunction,   // (id) => Promise<boolean>
  getLogs,          // (id, limit?) => Promise<LogEntry[]>
} = useFunctions();
```

### useDatabase()
Database table and query management.

```typescript
interface Table {
  name: string;
  rowCount: number;
  sizeBytes: number;
  columns: Column[];
}

const {
  tables,
  loading,
  error,
  fetchTables,
  createTable,     // (data) => Promise<Table | null>
  deleteTable,     // (name) => Promise<boolean>
  getData,         // (tableName, options?) => Promise<rows | null>
  insertRow,       // (tableName, data) => Promise<row | null>
  updateRow,       // (tableName, id, data) => Promise<row | null>
  deleteRow,       // (tableName, id) => Promise<boolean>
  executeQuery,    // (sql, params?) => Promise<result | null>
  refreshSchema,   // () => Promise<boolean>
} = useDatabase();
```

### useAuthSettings()
Authentication provider and security settings.

```typescript
interface AuthProvider {
  provider: string;
  enabled: boolean;
  clientId?: string;
  scopes?: string[];
}

interface SecuritySettings {
  passwordMinLength: number;
  passwordRequireUppercase: boolean;
  passwordRequireLowercase: boolean;
  passwordRequireNumber: boolean;
  passwordRequireSymbol: boolean;
  mfaEnabled: boolean;
  mfaEnforced: boolean;
  sessionDuration: number;
  refreshTokenRotation: boolean;
}

const {
  providers,
  security,
  loading,
  error,
  fetchSettings,
  toggleProvider,    // (provider, enabled) => Promise<boolean>
  updateProvider,    // (provider, config) => Promise<config | null>
  updateSecurity,    // (settings) => Promise<SecuritySettings | null>
} = useAuthSettings();
```

### useProject(projectId)
Project settings and operations.

```typescript
const {
  project,
  loading,
  error,
  fetchProject,
  updateProject,     // (data) => Promise<boolean>
  pauseProject,      // () => Promise<boolean>
  resumeProject,     // () => Promise<boolean>
  deleteProject,     // () => Promise<boolean>
} = useProject(projectId);
```

### useDomains(projectId)
Custom domain management.

```typescript
interface CustomDomain {
  domain: string;
  status: 'pending' | 'verifying' | 'active' | 'failed';
  sslStatus?: 'pending' | 'active' | 'failed';
  dnsRecords?: { type: string; name: string; value: string }[];
  createdAt: string;
  verifiedAt?: string;
}

const {
  domains,
  loading,
  error,
  fetchDomains,
  addDomain,         // (domain) => Promise<CustomDomain | null>
  removeDomain,      // (domain) => Promise<boolean>
  verifyDomain,      // (domain) => Promise<result | null>
} = useDomains(projectId);
```

---

## Page Features

### Database Page (`/dashboard/database`)

| Feature | Implementation |
|---------|----------------|
| **Table List** | Fetched via `useDatabase().fetchTables()` |
| **Stats** | Calculated from tables array (count, rows, size) |
| **SQL Editor** | Dialog with Monaco-style textarea, executes via `executeQuery()` |
| **View Data** | Dialog showing table rows with pagination |
| **Create Table** | Dialog with column definitions, RLS toggle |
| **Add Row** | Dialog with dynamic form based on table columns |
| **Refresh Schema** | Button calling `refreshSchema()` |

### Storage Page (`/dashboard/storage`)

| Feature | Implementation |
|---------|----------------|
| **Bucket List** | Fetched via `useStorage().fetchBuckets()` |
| **Stats** | Calculated from buckets array |
| **Create Bucket** | Dialog with name, public toggle, file limit, MIME types |
| **Edit Bucket** | Dialog to modify bucket settings |
| **Delete Bucket** | Confirmation dialog with `deleteBucket()` |

### Functions Page (`/dashboard/functions`)

| Feature | Implementation |
|---------|----------------|
| **Function List** | Fetched via `useFunctions().fetchFunctions()` |
| **Deploy Function** | Dialog with name, code editor, JWT toggle |
| **Deploy Template** | Pre-filled code for hello-world, webhook, CORS proxy |
| **View Logs** | Dialog showing function invocation logs |
| **Edit Function** | Dialog to modify JWT verification |
| **Delete Function** | Confirmation dialog |

### Auth Page (`/dashboard/auth`)

| Feature | Implementation |
|---------|----------------|
| **User List** | Fetched via `useUsers().fetchUsers()` |
| **Provider List** | Fetched via `useAuthSettings().fetchSettings()` |
| **Invite User** | Dialog with email and role selection |
| **Edit User** | Dialog to change role/status |
| **Remove User** | Confirmation dialog |
| **Toggle Provider** | Switch calling `toggleProvider()` |
| **Configure Provider** | Dialog for clientId, secret, scopes |
| **Security Settings** | Card with password rules, MFA, session duration |

### Settings Page (`/dashboard/settings`)

| Tab | Features |
|-----|----------|
| **General** | Project details, display name (editable), region, status, plan, custom domains |
| **API** | API keys (anon, service_role), Project URL, MCP endpoint |
| **Database** | Connection string (show/hide password), host/port/db/user, pooler status |
| **Danger** | Pause project, Reset database, Delete project (with type-to-confirm) |

---

## UI Patterns

### Loading States
```tsx
{loading ? (
  <div className="flex items-center justify-center py-8">
    <LoaderIcon />
    <span className="ml-2 text-slate-400">Loading...</span>
  </div>
) : (
  // Content
)}
```

### Error States
```tsx
{error && (
  <div className="p-4 bg-red-900/20 border border-red-900/50 rounded-lg text-red-300">
    {error}
  </div>
)}
```

### Dialog Pattern
```tsx
<Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
  <DialogContent className="bg-slate-900 border-slate-800">
    <DialogHeader>
      <DialogTitle className="text-white">Title</DialogTitle>
      <DialogDescription className="text-slate-400">
        Description
      </DialogDescription>
    </DialogHeader>
    {/* Form content */}
    <DialogFooter>
      <Button variant="outline" onClick={() => setDialogOpen(false)}>
        Cancel
      </Button>
      <Button onClick={handleSubmit} disabled={loading}>
        {loading ? <LoaderIcon /> : "Submit"}
      </Button>
    </DialogFooter>
  </DialogContent>
</Dialog>
```

### Copy to Clipboard
```tsx
const [copied, setCopied] = useState<string | null>(null);

const copyToClipboard = (text: string, id: string) => {
  navigator.clipboard.writeText(text);
  setCopied(id);
  setTimeout(() => setCopied(null), 2000);
};

// Usage
<Button onClick={() => copyToClipboard(value, "unique-id")}>
  {copied === "unique-id" ? <CheckIcon /> : "Copy"}
</Button>
```

---

## API Endpoints Used

| Endpoint | Methods | Used By |
|----------|---------|---------|
| `/api/v1/users` | GET, POST, PATCH, DELETE | useUsers |
| `/api/v1/storage/buckets` | GET, POST | useStorage |
| `/api/v1/storage/buckets/:id` | GET, PATCH, DELETE | useStorage |
| `/api/v1/functions` | GET, POST | useFunctions |
| `/api/v1/functions/:id` | GET, PATCH, DELETE | useFunctions |
| `/api/v1/functions/:id/logs` | GET | useFunctions |
| `/api/v1/database/tables` | GET, POST | useDatabase |
| `/api/v1/database/tables/:name` | GET, DELETE | useDatabase |
| `/api/v1/database/tables/:name/data` | GET, POST | useDatabase |
| `/api/v1/database/query` | POST | useDatabase |
| `/api/v1/database/refresh-schema` | POST | useDatabase |
| `/api/v1/auth` | GET | useAuthSettings |
| `/api/v1/auth/providers/:provider` | PUT | useAuthSettings |
| `/api/v1/auth/providers/:provider/toggle` | POST | useAuthSettings |
| `/api/v1/auth/security` | PATCH | useAuthSettings |
| `/api/v1/projects/:id` | GET, DELETE | useProject |
| `/api/v1/projects/:id/pause` | POST | useProject |
| `/api/v1/projects/:id/resume` | POST | useProject |
| `/api/v1/projects/:id/domains` | GET, POST | useDomains, CustomDomainCard |
| `/api/v1/projects/:id/domains/:domain` | DELETE | useDomains |
| `/api/v1/projects/:id/domains/:domain/verify` | POST | useDomains |

---

## Testing

### Manual Testing

1. **Start the Control Plane**
   ```bash
   cd control-plane
   pnpm dev
   ```

2. **Start the Frontend**
   ```bash
   cd frontend
   pnpm dev
   ```

3. **Navigate to Dashboard**
   - Open http://localhost:3000/dashboard
   - Verify each page loads without errors
   - Test CRUD operations on each page

### Test Checklist

- [ ] Database page loads tables
- [ ] SQL Editor executes queries
- [ ] View Data shows table rows
- [ ] Create Table creates a new table
- [ ] Storage page loads buckets
- [ ] Create/Edit/Delete bucket works
- [ ] Functions page loads functions
- [ ] Deploy function creates new function
- [ ] View logs shows function logs
- [ ] Auth page loads users and providers
- [ ] Invite user sends invitation
- [ ] Toggle provider enables/disables
- [ ] Settings page loads project
- [ ] Save Changes updates display name
- [ ] Pause/Resume project works
- [ ] Delete project (with confirmation) works

---

## Environment Variables

```env
# Frontend
NEXT_PUBLIC_API_URL=http://localhost:4100

# Control Plane
DATABASE_URL=postgresql://postgres:postgres@localhost:54322/postgres
JWT_SECRET=<your-secret>
```

---

## Known Limitations

1. **Project ID Hardcoded**: Settings page uses hardcoded `PROJECT_ID = "acme-project-id"`. Should be replaced with actual project context from router/auth.

2. **API Keys Endpoint**: The `/api/v1/projects/:id/keys` endpoint may need to be implemented in the control plane.

3. **Database Config Endpoint**: The `/api/v1/projects/:id/database/config` endpoint may need to be implemented.

4. **Project Update Endpoint**: The `updateProject` function updates local state only - backend endpoint for project update may be needed.

---

## Related Documentation

- [API.md](./API.md) - Full API endpoint documentation
- [ARCHITECTURE.md](./ARCHITECTURE.md) - System architecture
- [CONFIGURATION.md](./CONFIGURATION.md) - Configuration reference
