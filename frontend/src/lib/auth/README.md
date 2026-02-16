# Vaultbrix Authentication

NextAuth v5 authentication with GitHub OAuth and Magic Link (Resend).

## Quick Start

```bash
# 1. Copy environment template
cp .env.example .env.local

# 2. Fill in required values:
#    - NEXTAUTH_SECRET (generate: openssl rand -base64 32)
#    - GITHUB_ID & GITHUB_SECRET (from GitHub OAuth App)
#    - RESEND_API_KEY (from resend.com)

# 3. Start dev server
pnpm dev
```

## Files

| File | Purpose |
|------|---------|
| `config.ts` | NextAuth configuration, providers, callbacks |
| `session-provider.tsx` | React context for session state |
| `index.ts` | Re-exports for clean imports |

## Usage

### Check Auth State (Client Component)

```tsx
'use client';
import { useSession } from 'next-auth/react';

export function UserInfo() {
  const { data: session, status } = useSession();

  if (status === 'loading') return <div>Loading...</div>;
  if (!session) return <div>Not logged in</div>;

  return <div>Hello, {session.user?.email}</div>;
}
```

### Check Auth State (Server Component)

```tsx
import { auth } from '@/lib/auth';

export default async function Page() {
  const session = await auth();

  if (!session) {
    redirect('/login');
  }

  return <div>Hello, {session.user?.email}</div>;
}
```

### Sign In/Out

```tsx
'use client';
import { signIn, signOut } from 'next-auth/react';

// Sign in with GitHub
<button onClick={() => signIn('github')}>GitHub Login</button>

// Sign in with Magic Link
<button onClick={() => signIn('resend', { email: 'user@example.com' })}>
  Send Magic Link
</button>

// Sign out
<button onClick={() => signOut()}>Logout</button>
```

## Providers

### GitHub OAuth

- Creates session on successful OAuth flow
- Requires `GITHUB_ID` and `GITHUB_SECRET`
- Callback URL: `/api/auth/callback/github`

### Magic Link (Resend)

- Sends branded email with sign-in link
- Link expires in 24 hours
- Requires `RESEND_API_KEY` and verified domain

## Protected Routes

Routes under `/dashboard/*` require authentication. This is enforced by `middleware.ts` at the app root.

## Customization

### Email Template

Edit `generateMagicLinkEmail()` in `config.ts` to customize the magic link email appearance.

### Session Data

Add custom fields to the session via callbacks in `config.ts`:

```typescript
callbacks: {
  async session({ session, token }) {
    // Add custom data
    session.user.customField = token.customField;
    return session;
  },
  async jwt({ token, user }) {
    if (user) {
      token.customField = user.customField;
    }
    return token;
  },
}
```
