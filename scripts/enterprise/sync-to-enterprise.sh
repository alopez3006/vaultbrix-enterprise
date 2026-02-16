#!/bin/bash
# ============================================================================
# Sync Vaultbrix to Enterprise Repository
# ============================================================================
# This script syncs the main vaultbrix repo to vaultbrix-enterprise,
# excluding cloud-only files listed in .enterprise-exclude
#
# Usage: ./scripts/enterprise/sync-to-enterprise.sh [--dry-run]
#
# Requirements:
# - git
# - rsync
# - vaultbrix-enterprise repo cloned at ../vaultbrix-enterprise
# ============================================================================

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SOURCE_DIR="$(cd "$SCRIPT_DIR/../.." && pwd)"
ENTERPRISE_DIR="${SOURCE_DIR}/../vaultbrix-enterprise"
EXCLUDE_FILE="${SOURCE_DIR}/.enterprise-exclude"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

# Parse arguments
DRY_RUN=false
if [[ "$1" == "--dry-run" ]]; then
    DRY_RUN=true
    echo -e "${YELLOW}DRY RUN MODE - No changes will be made${NC}"
fi

echo "=============================================="
echo "  Vaultbrix Enterprise Sync"
echo "=============================================="
echo ""

# Check prerequisites
if [[ ! -d "$ENTERPRISE_DIR" ]]; then
    echo -e "${RED}Error: Enterprise repo not found at $ENTERPRISE_DIR${NC}"
    echo "Please clone it first:"
    echo "  git clone git@github.com:alopez3006/vaultbrix-enterprise.git ../vaultbrix-enterprise"
    exit 1
fi

if [[ ! -f "$EXCLUDE_FILE" ]]; then
    echo -e "${RED}Error: Exclude file not found at $EXCLUDE_FILE${NC}"
    exit 1
fi

# Get version from package.json
VERSION=$(node -p "require('$SOURCE_DIR/frontend/package.json').version" 2>/dev/null || echo "0.0.0")
echo -e "Source version: ${GREEN}$VERSION${NC}"
echo ""

# Build rsync exclude arguments from .enterprise-exclude
# Filter out comments and empty lines
EXCLUDE_ARGS=""
while IFS= read -r line; do
    # Skip empty lines and comments
    [[ -z "$line" || "$line" =~ ^[[:space:]]*# ]] && continue
    EXCLUDE_ARGS="$EXCLUDE_ARGS --exclude=$line"
done < "$EXCLUDE_FILE"

# Add common excludes
EXCLUDE_ARGS="$EXCLUDE_ARGS --exclude=.git"
EXCLUDE_ARGS="$EXCLUDE_ARGS --exclude=node_modules"
EXCLUDE_ARGS="$EXCLUDE_ARGS --exclude=.next"
EXCLUDE_ARGS="$EXCLUDE_ARGS --exclude=dist"
EXCLUDE_ARGS="$EXCLUDE_ARGS --exclude=.env"
EXCLUDE_ARGS="$EXCLUDE_ARGS --exclude=.env.local"
EXCLUDE_ARGS="$EXCLUDE_ARGS --exclude=*.log"
EXCLUDE_ARGS="$EXCLUDE_ARGS --exclude=.DS_Store"
EXCLUDE_ARGS="$EXCLUDE_ARGS --exclude=supabase/"  # Supabase fork is not distributed

echo "Syncing files..."
echo ""

if $DRY_RUN; then
    # shellcheck disable=SC2086
    rsync -av --delete --dry-run $EXCLUDE_ARGS "$SOURCE_DIR/" "$ENTERPRISE_DIR/"
    echo ""
    echo -e "${YELLOW}Stubs that would be installed:${NC}"
    echo "  - control-plane/src/routes/licensing.ts (stub - returns 410)"
    echo "  - control-plane/src/routes/billing.ts (stub - returns 410)"
    echo "  - control-plane/src/services/licensing.ts (removed)"
    echo "  - control-plane/src/services/billing.ts (removed)"
else
    # shellcheck disable=SC2086
    rsync -av --delete $EXCLUDE_ARGS "$SOURCE_DIR/" "$ENTERPRISE_DIR/"

    echo ""
    echo "Installing stub files for cloud-only features..."

    # Install stub for licensing routes (required by index.ts import)
    STUB_DIR="$SCRIPT_DIR/stubs"
    mkdir -p "$ENTERPRISE_DIR/control-plane/src/routes"
    mkdir -p "$ENTERPRISE_DIR/control-plane/src/services"

    # Copy licensing route stub (returns 410 for all licensing endpoints)
    cp "$STUB_DIR/licensing.ts" "$ENTERPRISE_DIR/control-plane/src/routes/licensing.ts"
    echo -e "${GREEN}✓ Installed stub: control-plane/src/routes/licensing.ts${NC}"

    # Copy billing route stub
    cp "$STUB_DIR/billing.ts" "$ENTERPRISE_DIR/control-plane/src/routes/billing.ts"
    echo -e "${GREEN}✓ Installed stub: control-plane/src/routes/billing.ts${NC}"

    # Remove licensing service (not needed, routes stub handles it)
    rm -f "$ENTERPRISE_DIR/control-plane/src/services/licensing.ts"
    echo -e "${GREEN}✓ Removed: control-plane/src/services/licensing.ts${NC}"

    # Remove billing service
    rm -f "$ENTERPRISE_DIR/control-plane/src/services/billing.ts"
    echo -e "${GREEN}✓ Removed: control-plane/src/services/billing.ts${NC}"

    # Remove license database migration
    rm -f "$ENTERPRISE_DIR/control-plane/src/db/migrations/027_self_hosted_licenses.sql"
    echo -e "${GREEN}✓ Removed: control-plane/src/db/migrations/027_self_hosted_licenses.sql${NC}"

    echo ""
    echo "Verifying no license generation code remains..."

    # Search for license key generation patterns
    if grep -rq "generateLicenseKey\|createLicense\|CRC32\|checksum.*license" "$ENTERPRISE_DIR/control-plane/src/" 2>/dev/null; then
        echo -e "${RED}ERROR: License generation code found in enterprise repo!${NC}"
        grep -rn "generateLicenseKey\|createLicense" "$ENTERPRISE_DIR/control-plane/src/" 2>/dev/null || true
        exit 1
    else
        echo -e "${GREEN}✓ No license generation code found${NC}"
    fi

    # Verify useLicense.ts still points to cloud API
    LICENSE_HOOK="$ENTERPRISE_DIR/frontend/src/hooks/useLicense.ts"
    if [[ -f "$LICENSE_HOOK" ]]; then
        if grep -q "api.vaultbrix.com" "$LICENSE_HOOK"; then
            echo -e "${GREEN}✓ useLicense.ts correctly points to api.vaultbrix.com${NC}"
        else
            echo -e "${RED}ERROR: useLicense.ts does not point to cloud API!${NC}"
            exit 1
        fi
    fi

    # Verify no ACTUAL Stripe keys (longer than placeholder patterns)
    # Placeholders like "sk_test_..." or "sk_test_xxxx" are OK in docs
    # Real keys are 24+ chars after the prefix
    STRIPE_PATTERN='sk_live_[a-zA-Z0-9]{24,}|sk_test_[a-zA-Z0-9]{24,}|whsec_[a-zA-Z0-9]{24,}'
    if grep -rqE "$STRIPE_PATTERN" "$ENTERPRISE_DIR/" 2>/dev/null; then
        echo -e "${RED}ERROR: Actual Stripe secrets found in enterprise repo!${NC}"
        grep -rnE "$STRIPE_PATTERN" "$ENTERPRISE_DIR/" 2>/dev/null | head -5
        exit 1
    else
        echo -e "${GREEN}✓ No actual Stripe secrets found (doc placeholders OK)${NC}"
    fi

    echo ""
    echo "Committing changes to enterprise repo..."

    cd "$ENTERPRISE_DIR"
    git add -A

    if git diff --staged --quiet; then
        echo -e "${YELLOW}No changes to commit${NC}"
    else
        git commit -m "Sync from vaultbrix v$VERSION

Synced from main repository.
Excludes: licensing, billing, cloud-only infrastructure

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"

        echo ""
        echo -e "${GREEN}Changes committed. To push:${NC}"
        echo "  cd $ENTERPRISE_DIR && git push"

        echo ""
        echo "To tag this release:"
        echo "  cd $ENTERPRISE_DIR && git tag v$VERSION && git push --tags"
    fi
fi

echo ""
echo "=============================================="
echo -e "${GREEN}  Sync complete!${NC}"
echo "=============================================="
