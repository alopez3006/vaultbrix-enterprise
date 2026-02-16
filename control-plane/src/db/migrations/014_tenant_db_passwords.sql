-- Migration: 014_tenant_db_passwords
-- Purpose: Add per-tenant database passwords and PostgreSQL roles
-- Date: 2026-02-12

-- =============================================================================
-- Enable pgcrypto for password encryption (if not already enabled)
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- =============================================================================
-- Add db_password column to tenants table
-- =============================================================================

-- Store the password encrypted (we'll use pgcrypto's encrypt/decrypt)
-- The password is stored encrypted, decrypted only when needed
ALTER TABLE _vaultbrix.tenants
ADD COLUMN IF NOT EXISTS db_password_encrypted BYTEA;

-- Store the password hash for verification (optional, for future use)
ALTER TABLE _vaultbrix.tenants
ADD COLUMN IF NOT EXISTS db_password_hash TEXT;

-- Track when password was last rotated
ALTER TABLE _vaultbrix.tenants
ADD COLUMN IF NOT EXISTS db_password_rotated_at TIMESTAMPTZ;

-- =============================================================================
-- Helper function to generate secure random password
-- =============================================================================

CREATE OR REPLACE FUNCTION _vaultbrix.generate_db_password()
RETURNS TEXT AS $$
DECLARE
  chars TEXT := 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  result TEXT := '';
  i INTEGER;
BEGIN
  -- Generate 24 character password (excludes ambiguous chars like 0, O, l, 1)
  FOR i IN 1..24 LOOP
    result := result || substr(chars, floor(random() * length(chars) + 1)::integer, 1);
  END LOOP;
  RETURN result;
END;
$$ LANGUAGE plpgsql;

-- =============================================================================
-- Function to encrypt password using server-side key
-- =============================================================================

CREATE OR REPLACE FUNCTION _vaultbrix.encrypt_password(plain_password TEXT, encryption_key TEXT)
RETURNS BYTEA AS $$
BEGIN
  RETURN pgp_sym_encrypt(plain_password, encryption_key);
END;
$$ LANGUAGE plpgsql;

-- =============================================================================
-- Function to decrypt password
-- =============================================================================

CREATE OR REPLACE FUNCTION _vaultbrix.decrypt_password(encrypted_password BYTEA, encryption_key TEXT)
RETURNS TEXT AS $$
BEGIN
  RETURN pgp_sym_decrypt(encrypted_password, encryption_key);
EXCEPTION WHEN OTHERS THEN
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- =============================================================================
-- Function to create PostgreSQL role for tenant
-- =============================================================================

CREATE OR REPLACE FUNCTION _vaultbrix.create_tenant_db_role(
  tenant_slug TEXT,
  tenant_password TEXT
) RETURNS VOID AS $$
DECLARE
  v_role_name TEXT;
  v_schema_name TEXT;
BEGIN
  v_role_name := 'tenant_' || tenant_slug;
  v_schema_name := 'tenant_' || tenant_slug;

  -- Create the role if it doesn't exist
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = v_role_name) THEN
    EXECUTE format('CREATE ROLE %I LOGIN PASSWORD %L', v_role_name, tenant_password);
  ELSE
    -- Update password if role exists
    EXECUTE format('ALTER ROLE %I PASSWORD %L', v_role_name, tenant_password);
  END IF;

  -- Grant connect
  EXECUTE format('GRANT CONNECT ON DATABASE postgres TO %I', v_role_name);

  -- Grant schema usage and permissions
  IF EXISTS (SELECT 1 FROM information_schema.schemata s WHERE s.schema_name = v_schema_name) THEN
    EXECUTE format('GRANT USAGE ON SCHEMA %I TO %I', v_schema_name, v_role_name);
    EXECUTE format('GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA %I TO %I', v_schema_name, v_role_name);
    EXECUTE format('GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA %I TO %I', v_schema_name, v_role_name);
    EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA %I GRANT ALL ON TABLES TO %I', v_schema_name, v_role_name);
    EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA %I GRANT ALL ON SEQUENCES TO %I', v_schema_name, v_role_name);
  END IF;
END;
$$ LANGUAGE plpgsql;

-- =============================================================================
-- Function to rotate tenant password
-- =============================================================================

CREATE OR REPLACE FUNCTION _vaultbrix.rotate_tenant_password(
  tenant_id_param UUID,
  encryption_key TEXT
) RETURNS TEXT AS $$
DECLARE
  tenant_record RECORD;
  new_password TEXT;
BEGIN
  -- Get tenant info
  SELECT * INTO tenant_record FROM _vaultbrix.tenants WHERE id = tenant_id_param;

  IF tenant_record IS NULL THEN
    RAISE EXCEPTION 'Tenant not found';
  END IF;

  -- Generate new password
  new_password := _vaultbrix.generate_db_password();

  -- Update the PostgreSQL role password
  PERFORM _vaultbrix.create_tenant_db_role(tenant_record.slug, new_password);

  -- Update tenant record with encrypted password
  UPDATE _vaultbrix.tenants
  SET
    db_password_encrypted = _vaultbrix.encrypt_password(new_password, encryption_key),
    db_password_hash = crypt(new_password, gen_salt('bf')),
    db_password_rotated_at = now()
  WHERE id = tenant_id_param;

  RETURN new_password;
END;
$$ LANGUAGE plpgsql;

-- =============================================================================
-- Record migration
-- =============================================================================

INSERT INTO _vaultbrix.schema_migrations (version) VALUES ('014_tenant_db_passwords')
ON CONFLICT (version) DO NOTHING;
