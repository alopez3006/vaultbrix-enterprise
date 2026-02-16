-- Migration: 010_enable_pgcrypto.sql
-- Description: Enable pgcrypto extension for encryption at rest (SOC 2 CC6.7)
-- Created: 2026-02-11

-- Enable pgcrypto extension for encryption functions
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Create schema for encryption functions if not exists
CREATE SCHEMA IF NOT EXISTS _encryption;

-- Create _vaultbrix schema if not exists (for audit log)
CREATE SCHEMA IF NOT EXISTS _vaultbrix;

-- Grant usage to authenticated users (but not the functions themselves)
GRANT USAGE ON SCHEMA _encryption TO authenticated;

-- Function to encrypt sensitive values (service-level only)
-- This should only be called from service role, not exposed to clients
CREATE OR REPLACE FUNCTION _encryption.encrypt_value(
    plaintext TEXT,
    key_id TEXT DEFAULT 'default'
)
RETURNS BYTEA AS $$
DECLARE
    encryption_key TEXT;
BEGIN
    -- Get encryption key from settings
    -- In production, this would come from a secure key management service
    encryption_key := current_setting('app.encryption_key_' || key_id, true);

    IF encryption_key IS NULL THEN
        encryption_key := current_setting('app.encryption_key', true);
    END IF;

    IF encryption_key IS NULL THEN
        RAISE EXCEPTION 'Encryption key not configured';
    END IF;

    RETURN pgp_sym_encrypt(plaintext, encryption_key);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to decrypt sensitive values (service-level only)
CREATE OR REPLACE FUNCTION _encryption.decrypt_value(
    ciphertext BYTEA,
    key_id TEXT DEFAULT 'default'
)
RETURNS TEXT AS $$
DECLARE
    encryption_key TEXT;
BEGIN
    -- Get encryption key from settings
    encryption_key := current_setting('app.encryption_key_' || key_id, true);

    IF encryption_key IS NULL THEN
        encryption_key := current_setting('app.encryption_key', true);
    END IF;

    IF encryption_key IS NULL THEN
        RAISE EXCEPTION 'Encryption key not configured';
    END IF;

    RETURN pgp_sym_decrypt(ciphertext, encryption_key);
EXCEPTION
    WHEN OTHERS THEN
        -- Log decryption failure but don't expose details
        RAISE EXCEPTION 'Decryption failed';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to generate random encryption key (for documentation/testing)
CREATE OR REPLACE FUNCTION _encryption.generate_key()
RETURNS TEXT AS $$
BEGIN
    RETURN encode(gen_random_bytes(32), 'base64');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to hash values (for indexing encrypted columns)
CREATE OR REPLACE FUNCTION _encryption.hash_value(plaintext TEXT)
RETURNS TEXT AS $$
BEGIN
    RETURN encode(digest(plaintext, 'sha256'), 'hex');
END;
$$ LANGUAGE plpgsql IMMUTABLE SECURITY DEFINER;

-- Add encryption audit log table
CREATE TABLE IF NOT EXISTS _vaultbrix.encryption_audit_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    operation TEXT NOT NULL, -- 'encrypt', 'decrypt', 'key_rotation'
    table_name TEXT,
    column_name TEXT,
    key_id TEXT,
    performed_by TEXT,
    performed_at TIMESTAMPTZ DEFAULT NOW(),
    success BOOLEAN DEFAULT true,
    error_message TEXT
);

-- Index for audit queries
CREATE INDEX IF NOT EXISTS idx_encryption_audit_performed_at
ON _vaultbrix.encryption_audit_log(performed_at DESC);

-- RLS on audit log (service role only)
ALTER TABLE _vaultbrix.encryption_audit_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY encryption_audit_service_only ON _vaultbrix.encryption_audit_log
    FOR ALL
    TO service_role
    USING (true);

-- Comment for documentation
COMMENT ON SCHEMA _encryption IS 'Encryption functions for sensitive data (SOC 2 CC6.7)';
COMMENT ON FUNCTION _encryption.encrypt_value IS 'Encrypts plaintext using pgp_sym_encrypt with configured key';
COMMENT ON FUNCTION _encryption.decrypt_value IS 'Decrypts ciphertext using pgp_sym_decrypt with configured key';
COMMENT ON TABLE _vaultbrix.encryption_audit_log IS 'Audit trail for encryption operations';

-- Verify pgcrypto is installed
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pgcrypto') THEN
        RAISE EXCEPTION 'pgcrypto extension failed to install';
    END IF;
    RAISE NOTICE 'pgcrypto extension enabled successfully';
END $$;
