/**
 * NextAuth API Route Handler
 * ==========================
 * Handles all /api/auth/* routes
 * Uses full config with PostgreSQL adapter for Magic Link support
 */

import { handlers } from '@/lib/auth/auth';

export const { GET, POST } = handlers;
