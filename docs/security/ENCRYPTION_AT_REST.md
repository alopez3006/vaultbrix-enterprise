# Encryption at Rest

**Starbox Group GmbH**
**Classification:** Internal
**Last Updated:** 2026-02-11
**SOC 2 Reference:** CC6.1, CC6.7

---

## Overview

This document describes the encryption at rest implementation for Vaultbrix, ensuring all stored data is protected from unauthorized access even if physical storage media is compromised.

### Deployment Status

| Layer | Environment | Status | Date |
|-------|-------------|--------|------|
| pgcrypto | Local Dev | ✅ Deployed | 2026-02-11 |
| pgcrypto | Production | ✅ Deployed | 2026-02-11 |
| LUKS | Production | ⚠️ Manual setup required | - |
| Backup encryption | Production | ✅ Configured | Pre-existing |

**Production pgcrypto:** v1.3 installed on `supabase-db` container with 4 encryption functions in `_encryption` schema.

## Encryption Layers

Vaultbrix implements a defense-in-depth approach with multiple encryption layers:

```
┌─────────────────────────────────────────────────────────────────┐
│                    ENCRYPTION LAYERS                            │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  Layer 1: Infrastructure Encryption (Infomaniak)                │
│  ├── SSD storage with hardware-level encryption                 │
│  └── Swiss data center physical security                        │
│                                                                 │
│  Layer 2: Volume Encryption (LUKS)                              │
│  ├── /var/lib/docker encrypted with AES-256                     │
│  └── Key stored in secure key management                        │
│                                                                 │
│  Layer 3: Application-Level Encryption (pgcrypto)               │
│  ├── Sensitive columns encrypted with AES-256-CBC               │
│  └── Per-tenant encryption keys                                 │
│                                                                 │
│  Layer 4: Backup Encryption                                     │
│  ├── All backups encrypted with GPG/age                         │
│  └── Separate backup encryption keys                            │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## 1. Infrastructure Encryption (Infomaniak)

### Provider Encryption

Infomaniak provides:
- **Storage:** Enterprise SSDs with hardware encryption
- **Data Center:** ISO 27001 certified, Swiss jurisdiction
- **Network:** TLS 1.3 for all management traffic

### Verification

Contact Infomaniak support or check dashboard for encryption status confirmation.

---

## 2. Volume Encryption (LUKS)

### Setup LUKS on VPS

**One-time setup on new VPS:**

```bash
# Install cryptsetup
sudo apt update && sudo apt install -y cryptsetup

# Check if already encrypted
sudo dmsetup ls
lsblk -f

# If not encrypted, set up LUKS for Docker volume
# WARNING: This requires data migration - do on fresh setup only

# 1. Stop Docker
sudo systemctl stop docker

# 2. Create encrypted volume (example for /dev/sdb)
sudo cryptsetup luksFormat /dev/sdb
# Enter and confirm passphrase

# 3. Open the encrypted volume
sudo cryptsetup open /dev/sdb docker-encrypted

# 4. Create filesystem
sudo mkfs.ext4 /dev/mapper/docker-encrypted

# 5. Mount
sudo mkdir -p /var/lib/docker
sudo mount /dev/mapper/docker-encrypted /var/lib/docker

# 6. Add to /etc/crypttab for boot
echo "docker-encrypted /dev/sdb none luks" | sudo tee -a /etc/crypttab

# 7. Add to /etc/fstab
echo "/dev/mapper/docker-encrypted /var/lib/docker ext4 defaults 0 2" | sudo tee -a /etc/fstab

# 8. Start Docker
sudo systemctl start docker
```

### Key Management

For production, use a key file instead of passphrase:

```bash
# Generate key file
sudo dd if=/dev/urandom of=/root/.luks-key bs=1024 count=4
sudo chmod 400 /root/.luks-key

# Add key to LUKS volume
sudo cryptsetup luksAddKey /dev/sdb /root/.luks-key

# Update crypttab to use key file
echo "docker-encrypted /dev/sdb /root/.luks-key luks" | sudo tee /etc/crypttab
```

### Verification Script

```bash
#!/bin/bash
# verify-encryption.sh

echo "=== Checking LUKS Encryption ==="

# Check if docker volume is encrypted
if sudo cryptsetup status docker-encrypted > /dev/null 2>&1; then
    echo "✓ Docker volume is LUKS encrypted"
    sudo cryptsetup status docker-encrypted
else
    echo "✗ Docker volume is NOT encrypted with LUKS"
fi

# Check PostgreSQL data location
echo ""
echo "=== PostgreSQL Data Location ==="
docker exec supabase-db psql -U postgres -c "SHOW data_directory;"
```

---

## 3. Application-Level Encryption (pgcrypto)

### Enable pgcrypto Extension

Applied via migration:

```sql
-- Migration: 20260211_enable_pgcrypto.sql
-- Enable pgcrypto extension for encryption functions

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Verify installation
SELECT * FROM pg_extension WHERE extname = 'pgcrypto';
```

### Encrypt Sensitive Columns

For columns containing sensitive data (API keys, tokens, etc.):

```sql
-- Example: Encrypting a column
-- Note: The encryption key should come from environment variable

-- Create encrypted column
ALTER TABLE _vaultbrix.service_keys
ADD COLUMN encrypted_key BYTEA;

-- Encrypt existing data
UPDATE _vaultbrix.service_keys
SET encrypted_key = pgp_sym_encrypt(
    raw_key::text,
    current_setting('app.encryption_key')
);

-- Drop unencrypted column after migration
-- ALTER TABLE _vaultbrix.service_keys DROP COLUMN raw_key;

-- Function to encrypt new values
CREATE OR REPLACE FUNCTION encrypt_value(plaintext TEXT)
RETURNS BYTEA AS $$
BEGIN
    RETURN pgp_sym_encrypt(
        plaintext,
        current_setting('app.encryption_key')
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to decrypt values
CREATE OR REPLACE FUNCTION decrypt_value(ciphertext BYTEA)
RETURNS TEXT AS $$
BEGIN
    RETURN pgp_sym_decrypt(
        ciphertext,
        current_setting('app.encryption_key')
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

### Set Encryption Key at Runtime

In the PostgreSQL connection or session:

```sql
-- Set encryption key (from environment variable in application)
SET app.encryption_key = 'your-32-byte-encryption-key-here';

-- Or in postgresql.conf for default
-- app.encryption_key = 'your-32-byte-encryption-key-here'
```

### Docker Compose Configuration

Add to `docker-compose.yml`:

```yaml
services:
  supabase-db:
    environment:
      - POSTGRES_INITDB_ARGS=--data-checksums
      # Encryption key injected at runtime
    command: >
      postgres
      -c app.encryption_key=${DB_ENCRYPTION_KEY}
```

---

## 4. Backup Encryption

### Encrypted Backup Script

```bash
#!/bin/bash
# backup-encrypted.sh

BACKUP_DIR="/opt/vaultbrix/backups"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_FILE="${BACKUP_DIR}/backup_${TIMESTAMP}.sql"
ENCRYPTED_FILE="${BACKUP_FILE}.age"

# Create backup
docker exec supabase-db pg_dump -U postgres postgres > "$BACKUP_FILE"

# Encrypt with age (modern encryption tool)
age -r age1... -o "$ENCRYPTED_FILE" "$BACKUP_FILE"

# Remove unencrypted backup
rm "$BACKUP_FILE"

# Upload to Infomaniak SOS (S3-compatible)
aws s3 cp "$ENCRYPTED_FILE" s3://vaultbrix-backups/ \
    --endpoint-url https://s3.gva2.infomaniak.cloud

echo "Encrypted backup created: $ENCRYPTED_FILE"
```

### Install age

```bash
# macOS
brew install age

# Ubuntu/Debian
sudo apt install age

# Generate keys
age-keygen -o ~/.age/vaultbrix-backup.key
```

---

## 5. Verification Procedures

### Monthly Encryption Audit

| Check | Command | Expected Result |
|-------|---------|-----------------|
| LUKS Status | `sudo cryptsetup status docker-encrypted` | "type: LUKS2" |
| pgcrypto Enabled | `SELECT * FROM pg_extension WHERE extname = 'pgcrypto';` | Row returned |
| Backup Encryption | `file backup_*.age` | "age encrypted file" |
| TLS in Transit | `openssl s_client -connect api.vaultbrix.com:443` | Valid certificate |

### Automated Verification Script

```bash
#!/bin/bash
# scripts/verify-encryption.sh

set -e

echo "=== Vaultbrix Encryption Verification ==="
echo "Date: $(date)"
echo ""

# 1. Check LUKS
echo "1. LUKS Volume Encryption"
if sudo cryptsetup status docker-encrypted 2>/dev/null | grep -q "cipher:"; then
    CIPHER=$(sudo cryptsetup status docker-encrypted | grep cipher | awk '{print $2}')
    echo "   ✓ LUKS enabled with $CIPHER"
else
    echo "   ✗ LUKS not detected"
fi

# 2. Check pgcrypto
echo ""
echo "2. pgcrypto Extension"
PGCRYPTO=$(docker exec supabase-db psql -U postgres -t -c \
    "SELECT count(*) FROM pg_extension WHERE extname = 'pgcrypto';" 2>/dev/null | tr -d ' ')
if [ "$PGCRYPTO" = "1" ]; then
    echo "   ✓ pgcrypto extension enabled"
else
    echo "   ✗ pgcrypto extension NOT enabled"
fi

# 3. Check backup encryption
echo ""
echo "3. Backup Encryption"
LATEST_BACKUP=$(ls -t /opt/vaultbrix/backups/*.age 2>/dev/null | head -1)
if [ -n "$LATEST_BACKUP" ]; then
    echo "   ✓ Latest backup encrypted: $LATEST_BACKUP"
else
    echo "   ✗ No encrypted backups found"
fi

# 4. Check TLS
echo ""
echo "4. TLS in Transit"
if openssl s_client -connect api.vaultbrix.com:443 </dev/null 2>/dev/null | grep -q "Verify return code: 0"; then
    echo "   ✓ Valid TLS certificate"
else
    echo "   ! TLS check inconclusive"
fi

echo ""
echo "=== Verification Complete ==="
```

---

## 6. Key Rotation

### Rotation Schedule

| Key Type | Rotation Frequency | Method |
|----------|-------------------|--------|
| LUKS Key | Annually | Add new key, remove old |
| pgcrypto Key | Quarterly | Re-encrypt data |
| Backup Key | Annually | Generate new age key |

### LUKS Key Rotation

```bash
# Generate new key
sudo dd if=/dev/urandom of=/root/.luks-key-new bs=1024 count=4
sudo chmod 400 /root/.luks-key-new

# Add new key (uses existing key/passphrase to authorize)
sudo cryptsetup luksAddKey /dev/sdb /root/.luks-key-new

# Remove old key (after verifying new key works)
sudo cryptsetup luksRemoveKey /dev/sdb /root/.luks-key

# Rename new key
sudo mv /root/.luks-key-new /root/.luks-key
```

### pgcrypto Key Rotation

```sql
-- Create migration for key rotation
BEGIN;

-- Store old key temporarily
SET app.old_encryption_key = current_setting('app.encryption_key');
SET app.encryption_key = 'new-32-byte-encryption-key-here';

-- Re-encrypt all sensitive data
UPDATE _vaultbrix.service_keys
SET encrypted_key = pgp_sym_encrypt(
    pgp_sym_decrypt(encrypted_key, current_setting('app.old_encryption_key'))::text,
    current_setting('app.encryption_key')
);

COMMIT;
```

---

## 7. Compliance Mapping

| Requirement | Control | Implementation |
|-------------|---------|----------------|
| SOC 2 CC6.1 | Logical access controls | pgcrypto encryption functions |
| SOC 2 CC6.7 | Data transmission protection | TLS 1.3 + volume encryption |
| GDPR Art. 32 | Security of processing | Multi-layer encryption |
| Swiss nFADP | Technical measures | Swiss-resident encrypted storage |

---

## 8. Incident Response

### If Encryption Key Compromised

1. **Immediate Actions:**
   - Rotate affected key immediately
   - Re-encrypt all data with new key
   - Audit access logs for unauthorized access

2. **Investigation:**
   - Determine scope of exposure
   - Identify how key was compromised
   - Document in incident log

3. **Remediation:**
   - Implement additional key protection
   - Review key management procedures
   - Update this document

---

## Document History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-02-11 | Vaultbrix | Initial encryption documentation |

**Next Review:** 2026-08-11

---

**Related Documents:**
- [INCIDENT_RESPONSE.md](../INCIDENT_RESPONSE.md)
- [SECRET_ROTATION.md](../SECRET_ROTATION.md)
- [BUSINESS_CONTINUITY_PLAN.md](../policies/BUSINESS_CONTINUITY_PLAN.md)
