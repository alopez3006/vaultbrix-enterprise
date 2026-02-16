# Vaultbrix Frontend

Next.js dashboard for the Vaultbrix control plane - the European AI-native Database Platform.

## Quick Start

```bash
# Install dependencies
pnpm install

# Start development server
pnpm dev

# Open http://localhost:3000
```

## Environment Variables

Create `.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:4100
```

## Project Structure

```
frontend/
├── src/
│   ├── app/
│   │   ├── dashboard/
│   │   │   ├── page.tsx           # Overview
│   │   │   ├── database/page.tsx  # Database management
│   │   │   ├── storage/page.tsx   # Storage buckets
│   │   │   ├── functions/page.tsx # Edge functions
│   │   │   ├── auth/page.tsx      # Users & providers
│   │   │   └── settings/page.tsx  # Project settings
│   │   └── layout.tsx
│   ├── components/
│   │   ├── ui/                    # shadcn/ui components
│   │   └── domains/               # Custom domain components
│   ├── hooks/
│   │   └── useApi.ts              # API hooks
│   └── lib/
│       └── api.ts                 # API client
└── package.json
```

## API Hooks

All dashboard pages use React hooks for API state management:

```typescript
import {
  useUsers,
  useStorage,
  useFunctions,
  useDatabase,
  useAuthSettings,
  useProject
} from '@/hooks/useApi';

// Users
const { users, loading, error, fetchUsers, inviteUser, updateUser, removeUser } = useUsers();

// Storage
const { buckets, loading, error, fetchBuckets, createBucket, updateBucket, deleteBucket } = useStorage();

// Functions
const { functions, loading, error, fetchFunctions, deployFunction, updateFunction, deleteFunction, getLogs } = useFunctions();

// Database
const { tables, loading, error, fetchTables, createTable, deleteTable, getData, insertRow, executeQuery, refreshSchema } = useDatabase();

// Auth Settings
const { providers, security, loading, error, fetchSettings, toggleProvider, updateProvider, updateSecurity } = useAuthSettings();

// Project
const { project, loading, error, fetchProject, updateProject, pauseProject, resumeProject, deleteProject } = useProject(projectId);
```

## Dashboard Pages

| Page | Route | Features |
|------|-------|----------|
| **Database** | `/dashboard/database` | Tables, SQL Editor, View Data, Create Table, Add Row |
| **Storage** | `/dashboard/storage` | Buckets, Create/Edit/Delete, File limits, MIME types |
| **Functions** | `/dashboard/functions` | Deploy, Templates, Logs, JWT settings |
| **Auth** | `/dashboard/auth` | Users, OAuth Providers, Security Settings |
| **Settings** | `/dashboard/settings` | Project details, API keys, Database config, Danger zone |

## UI Components

Using [shadcn/ui](https://ui.shadcn.com/) with custom dark theme:

- `Card`, `CardHeader`, `CardContent` - Content containers
- `Button` - Actions with variants (default, outline, ghost)
- `Input`, `Label` - Form inputs
- `Badge` - Status indicators
- `Dialog` - Modal dialogs
- `Tabs` - Tab navigation
- `Select` - Dropdown selections

## Styling

- **Framework:** Tailwind CSS with dark theme
- **Colors:** slate (backgrounds), emerald (primary), red (danger)
- **Spacing:** `space-y-4`, `gap-4`
- **Cards:** `bg-slate-900 border-slate-800`

## Documentation

- [Frontend API Integration](../docs/FRONTEND_API_INTEGRATION.md) - Complete integration guide
- [API Documentation](../control-plane/docs/API.md) - Backend API reference
- [Architecture](../control-plane/docs/ARCHITECTURE.md) - System architecture

## Development

```bash
# Type check
pnpm type-check

# Lint
pnpm lint

# Build for production
pnpm build
```

## Learn More

- [Next.js Documentation](https://nextjs.org/docs)
- [Tailwind CSS](https://tailwindcss.com/docs)
- [shadcn/ui](https://ui.shadcn.com/)
