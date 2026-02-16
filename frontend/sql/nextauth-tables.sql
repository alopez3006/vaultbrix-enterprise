-- NextAuth PostgreSQL Adapter Tables
-- ===================================
-- These tables are required by @auth/pg-adapter for Magic Link authentication.
-- Run this SQL against the Supabase database to enable email verification tokens.
--
-- Usage (on production server):
--   docker exec supabase-db psql -U postgres -c "$(cat frontend/sql/nextauth-tables.sql)"
--   OR copy-paste into Supabase Studio SQL Editor

-- Verification tokens for Magic Link emails
-- This is the ONLY table needed for Magic Link with JWT sessions
CREATE TABLE IF NOT EXISTS verification_token (
    identifier TEXT NOT NULL,
    expires TIMESTAMPTZ NOT NULL,
    token TEXT NOT NULL,
    PRIMARY KEY (identifier, token)
);

-- Users table (required by adapter even with JWT sessions)
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT,
    email TEXT UNIQUE,
    "emailVerified" TIMESTAMPTZ,
    image TEXT
);

-- Accounts table (OAuth provider links)
CREATE TABLE IF NOT EXISTS accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "userId" UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type TEXT NOT NULL,
    provider TEXT NOT NULL,
    "providerAccountId" TEXT NOT NULL,
    refresh_token TEXT,
    access_token TEXT,
    expires_at BIGINT,
    id_token TEXT,
    scope TEXT,
    session_state TEXT,
    token_type TEXT,
    UNIQUE(provider, "providerAccountId")
);

-- Sessions table (not used with JWT strategy, but adapter expects it)
CREATE TABLE IF NOT EXISTS sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "userId" UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires TIMESTAMPTZ NOT NULL,
    "sessionToken" TEXT NOT NULL UNIQUE
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_verification_token_identifier ON verification_token(identifier);
CREATE INDEX IF NOT EXISTS idx_verification_token_token ON verification_token(token);
CREATE INDEX IF NOT EXISTS idx_accounts_user_id ON accounts("userId");
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions("userId");
CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions("sessionToken");
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

-- Success message
DO $$
BEGIN
    RAISE NOTICE 'NextAuth tables created successfully. Magic Link authentication is now enabled.';
END $$;
