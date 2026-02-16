#!/bin/bash
# =============================================================================
# Vaultbrix Secret Rotation Script
# =============================================================================
# Rotates ONLY internal secrets (generated via openssl)
# Does NOT touch external API keys (GitHub, Google, Stripe, Resend, etc.)
#
# When JWT_SECRET is rotated, ANON_KEY and SERVICE_ROLE_KEY are automatically
# regenerated since they are JWTs signed by the JWT_SECRET.
#
# Usage:
#   ./scripts/rotate-secrets.sh              # Dry run (preview only)
#   ./scripts/rotate-secrets.sh --apply      # Apply locally
#   ./scripts/rotate-secrets.sh --apply --deploy  # Apply + deploy to VPS
#   ./scripts/rotate-secrets.sh --check      # Check for missing variables
#
# =============================================================================

set -eo pipefail

# =============================================================================
# Configuration
# =============================================================================
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"
BACKUP_DIR="$PROJECT_ROOT/.env-backups"
TIMESTAMP=$(date +%Y%m%d-%H%M%S)
LOG_FILE="$BACKUP_DIR/rotation-$TIMESTAMP.log"

# VPS Configuration
VPS_HOST="84.234.19.42"
VPS_USER="ubuntu"
VPS_KEY="$HOME/.ssh/id_rsa_infomaniak"
VPS_PATH="/opt/vaultbrix"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# Flags
DRY_RUN=true
DEPLOY=false
CHECK_ONLY=false
ADD_MISSING=false

# Files to update
FRONTEND_ENV="$PROJECT_ROOT/frontend/.env.local"
FRONTEND_ENV_PROD="$PROJECT_ROOT/frontend/.env"
CONTROLPLANE_ENV="$PROJECT_ROOT/control-plane/.env"
SUPABASE_ENV="$PROJECT_ROOT/supabase/docker/.env"

# =============================================================================
# Expected Variables Per File
# =============================================================================
# These are the rotatable secrets expected in each file

# Frontend (.env.local and .env)
FRONTEND_VARS=("NEXTAUTH_SECRET" "AUTH_SECRET" "FRONTEND_SECRET" "NEXT_PUBLIC_SUPABASE_ANON_KEY")

# Control Plane (.env)
CONTROLPLANE_VARS=("JWT_SECRET" "SERVICE_API_KEYS" "FRONTEND_SECRET" "REDIS_URL")

# Supabase Stack (supabase/docker/.env)
SUPABASE_VARS=("JWT_SECRET" "ANON_KEY" "SERVICE_ROLE_KEY" "POSTGRES_PASSWORD" "SECRET_KEY_BASE" "VAULT_ENC_KEY" "PG_META_CRYPTO_KEY")

# =============================================================================
# DO NOT ROTATE - External Dependencies
# =============================================================================
# These come from external services and cannot be auto-rotated:
# - GITHUB_ID, GITHUB_SECRET (GitHub OAuth)
# - GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET (Google OAuth)
# - RESEND_API_KEY (Resend email service)
# - STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET (Stripe)
# - SNIPARA_API_KEY (Snipara)
# - SENTRY_DSN (Sentry)
# - REDIS_URL (Upstash Redis - external service)
# - NEXT_PUBLIC_SUPABASE_ANON_KEY (Supabase - derived from JWT)

# =============================================================================
# Helper Functions
# =============================================================================

ensure_log_dir() {
    mkdir -p "$BACKUP_DIR"
    touch "$LOG_FILE" 2>/dev/null || true
}

log() {
    local level="$1"
    local message="$2"
    local ts=$(date '+%Y-%m-%d %H:%M:%S')
    echo -e "[$ts] [$level] $message"
    if [[ -f "$LOG_FILE" ]]; then
        echo "[$ts] [$level] $message" >> "$LOG_FILE"
    fi
}

info() { log "INFO" "$1"; }
warn() { log "${YELLOW}WARN${NC}" "$1"; }
error() { log "${RED}ERROR${NC}" "$1"; }
success() { log "${GREEN}OK${NC}" "$1"; }

generate_base64_32() {
    openssl rand -base64 32
}

generate_base64_64() {
    openssl rand -base64 64 | tr -d '\n'
}

generate_hex_32() {
    openssl rand -hex 32
}

generate_hex_16() {
    openssl rand -hex 16
}

generate_base64_24() {
    openssl rand -base64 24
}

generate_base64_48() {
    openssl rand -base64 48
}

# =============================================================================
# JWT Generation Functions (for Supabase ANON_KEY and SERVICE_ROLE_KEY)
# =============================================================================
# Ported from supabase/docker/utils/generate-keys.sh
# These JWTs are signed by JWT_SECRET and used by Supabase services

base64_url_encode() {
    openssl enc -base64 -A | tr '+/' '-_' | tr -d '='
}

generate_supabase_jwt() {
    local jwt_secret="$1"
    local role="$2"  # "anon" or "service_role"

    local header='{"alg":"HS256","typ":"JWT"}'
    local iat=$(date +%s)
    local exp=$((iat + 5 * 365 * 24 * 3600))  # 5 years from now

    local payload="{\"role\":\"${role}\",\"iss\":\"supabase\",\"iat\":${iat},\"exp\":${exp}}"

    local header_base64=$(printf '%s' "$header" | base64_url_encode)
    local payload_base64=$(printf '%s' "$payload" | base64_url_encode)
    local signed_content="${header_base64}.${payload_base64}"
    local signature=$(printf '%s' "$signed_content" | openssl dgst -binary -sha256 -hmac "$jwt_secret" | base64_url_encode)

    printf '%s' "${signed_content}.${signature}"
}

backup_env_files() {
    mkdir -p "$BACKUP_DIR"

    info "Creating backups in $BACKUP_DIR..."

    for env_file in "$FRONTEND_ENV" "$FRONTEND_ENV_PROD" "$CONTROLPLANE_ENV" "$SUPABASE_ENV"; do
        if [[ -f "$env_file" ]]; then
            local backup_name=$(basename "$env_file")-$TIMESTAMP.backup
            # Handle supabase/docker/.env specially to avoid name collision
            if [[ "$env_file" == "$SUPABASE_ENV" ]]; then
                backup_name="supabase-docker-env-$TIMESTAMP.backup"
            fi
            cp "$env_file" "$BACKUP_DIR/$backup_name"
            success "Backed up: $env_file -> $backup_name"
        fi
    done
}

# Check if a variable exists in a file
var_exists_in_file() {
    local file="$1"
    local key="$2"

    if [[ ! -f "$file" ]]; then
        return 1
    fi

    grep -q "^${key}=" "$file" 2>/dev/null
}

# Add a variable to a file if it doesn't exist
add_var_to_file() {
    local file="$1"
    local key="$2"
    local value="$3"
    local comment="$4"

    if [[ ! -f "$file" ]]; then
        warn "File not found, cannot add variable: $file"
        return 1
    fi

    if var_exists_in_file "$file" "$key"; then
        return 0  # Already exists
    fi

    if $DRY_RUN; then
        info "[DRY RUN] Would add $key to $(basename "$file")"
    else
        # Add a newline, comment, and the variable
        echo "" >> "$file"
        if [[ -n "$comment" ]]; then
            echo "# $comment" >> "$file"
        fi
        echo "${key}=${value}" >> "$file"
        success "Added $key to $(basename "$file")"
    fi
}

# Update or add a variable in a file
update_or_add_env_var() {
    local file="$1"
    local key="$2"
    local value="$3"
    local comment="${4:-}"

    if [[ ! -f "$file" ]]; then
        warn "File not found, skipping: $file"
        return
    fi

    # Check if key exists in file
    if var_exists_in_file "$file" "$key"; then
        if $DRY_RUN; then
            info "[DRY RUN] Would update $key in $(basename "$file")"
        else
            # Use different sed syntax for macOS vs Linux
            if [[ "$(uname)" == "Darwin" ]]; then
                sed -i '' "s|^${key}=.*|${key}=${value}|" "$file"
            else
                sed -i "s|^${key}=.*|${key}=${value}|" "$file"
            fi
            success "Updated $key in $(basename "$file")"
        fi
    else
        # Variable doesn't exist - add it
        if $ADD_MISSING; then
            add_var_to_file "$file" "$key" "$value" "$comment"
        else
            warn "Key $key not found in $(basename "$file") - use --add-missing to add it"
        fi
    fi
}

# =============================================================================
# Check for Missing Variables
# =============================================================================

check_missing_vars() {
    echo -e "${BLUE}========================================${NC}"
    echo -e "${BLUE}  Checking Environment Variables${NC}"
    echo -e "${BLUE}========================================${NC}"
    echo ""

    local missing_count=0

    # Check Frontend .env.local
    if [[ -f "$FRONTEND_ENV" ]]; then
        info "Checking: frontend/.env.local"
        for var in "${FRONTEND_VARS[@]}"; do
            if var_exists_in_file "$FRONTEND_ENV" "$var"; then
                echo -e "  ${GREEN}✓${NC} $var"
            else
                echo -e "  ${RED}✗${NC} $var (missing)"
                ((missing_count++))
            fi
        done
    else
        warn "File not found: frontend/.env.local"
    fi
    echo ""

    # Check Frontend .env (production)
    if [[ -f "$FRONTEND_ENV_PROD" ]]; then
        info "Checking: frontend/.env"
        for var in "${FRONTEND_VARS[@]}"; do
            if var_exists_in_file "$FRONTEND_ENV_PROD" "$var"; then
                echo -e "  ${GREEN}✓${NC} $var"
            else
                echo -e "  ${RED}✗${NC} $var (missing)"
                ((missing_count++))
            fi
        done
    else
        info "File not found: frontend/.env (optional for local dev)"
    fi
    echo ""

    # Check Control Plane .env
    if [[ -f "$CONTROLPLANE_ENV" ]]; then
        info "Checking: control-plane/.env"
        for var in "${CONTROLPLANE_VARS[@]}"; do
            if var_exists_in_file "$CONTROLPLANE_ENV" "$var"; then
                echo -e "  ${GREEN}✓${NC} $var"
            else
                echo -e "  ${RED}✗${NC} $var (missing)"
                ((missing_count++))
            fi
        done
    else
        warn "File not found: control-plane/.env"
    fi
    echo ""

    # Check Supabase Stack .env
    if [[ -f "$SUPABASE_ENV" ]]; then
        info "Checking: supabase/docker/.env"
        for var in "${SUPABASE_VARS[@]}"; do
            if var_exists_in_file "$SUPABASE_ENV" "$var"; then
                echo -e "  ${GREEN}✓${NC} $var"
            else
                echo -e "  ${RED}✗${NC} $var (missing)"
                ((missing_count++))
            fi
        done
    else
        warn "File not found: supabase/docker/.env"
    fi
    echo ""

    # Summary
    if [[ $missing_count -eq 0 ]]; then
        echo -e "${GREEN}All required variables are present!${NC}"
    else
        echo -e "${YELLOW}Found $missing_count missing variable(s).${NC}"
        echo ""
        echo "To add missing variables with generated values:"
        echo "  ./scripts/rotate-secrets.sh --apply --add-missing"
    fi
    echo ""
}

# =============================================================================
# Main Rotation Logic
# =============================================================================

rotate_secrets() {
    info "Generating new secrets..."
    echo ""

    # Generate new secrets for frontend & control-plane
    NEW_NEXTAUTH_SECRET=$(generate_base64_32)
    NEW_AUTH_SECRET=$(generate_base64_32)
    NEW_FRONTEND_SECRET=$(generate_hex_32)
    NEW_JWT_SECRET=$(generate_base64_64)
    NEW_SERVICE_API_KEYS=$(generate_hex_32)

    # Generate Supabase JWTs (derived from JWT_SECRET)
    # These MUST use the same JWT_SECRET as the Supabase stack
    NEW_ANON_KEY=$(generate_supabase_jwt "$NEW_JWT_SECRET" "anon")
    NEW_SERVICE_ROLE_KEY=$(generate_supabase_jwt "$NEW_JWT_SECRET" "service_role")

    # Generate other Supabase secrets
    NEW_POSTGRES_PASSWORD=$(generate_hex_16)
    NEW_SECRET_KEY_BASE=$(generate_base64_48)
    NEW_VAULT_ENC_KEY=$(generate_hex_16)
    NEW_PG_META_CRYPTO_KEY=$(generate_base64_24)

    # Show preview (masked)
    echo -e "${CYAN}=== Frontend & Control Plane ===${NC}"
    info "Generated NEXTAUTH_SECRET: ${NEW_NEXTAUTH_SECRET:0:8}...${NEW_NEXTAUTH_SECRET: -4}"
    info "Generated AUTH_SECRET: ${NEW_AUTH_SECRET:0:8}...${NEW_AUTH_SECRET: -4}"
    info "Generated FRONTEND_SECRET: ${NEW_FRONTEND_SECRET:0:8}...${NEW_FRONTEND_SECRET: -4}"
    info "Generated JWT_SECRET: ${NEW_JWT_SECRET:0:8}...${NEW_JWT_SECRET: -4}"
    info "Generated SERVICE_API_KEYS: ${NEW_SERVICE_API_KEYS:0:8}...${NEW_SERVICE_API_KEYS: -4}"
    echo ""
    echo -e "${CYAN}=== Supabase Stack (derived from JWT_SECRET) ===${NC}"
    info "Generated ANON_KEY: ${NEW_ANON_KEY:0:20}...${NEW_ANON_KEY: -10}"
    info "Generated SERVICE_ROLE_KEY: ${NEW_SERVICE_ROLE_KEY:0:20}...${NEW_SERVICE_ROLE_KEY: -10}"
    info "Generated POSTGRES_PASSWORD: ${NEW_POSTGRES_PASSWORD:0:8}...${NEW_POSTGRES_PASSWORD: -4}"
    info "Generated SECRET_KEY_BASE: ${NEW_SECRET_KEY_BASE:0:8}...${NEW_SECRET_KEY_BASE: -4}"
    info "Generated VAULT_ENC_KEY: ${NEW_VAULT_ENC_KEY:0:8}...${NEW_VAULT_ENC_KEY: -4}"
    info "Generated PG_META_CRYPTO_KEY: ${NEW_PG_META_CRYPTO_KEY:0:8}...${NEW_PG_META_CRYPTO_KEY: -4}"

    echo ""

    if $DRY_RUN; then
        echo -e "${YELLOW}========================================${NC}"
        echo -e "${YELLOW}  DRY RUN MODE - No changes will be made${NC}"
        echo -e "${YELLOW}========================================${NC}"
        echo ""
    fi

    # Update Frontend .env.local
    if [[ -f "$FRONTEND_ENV" ]]; then
        info "Processing: frontend/.env.local"
        update_or_add_env_var "$FRONTEND_ENV" "NEXTAUTH_SECRET" "$NEW_NEXTAUTH_SECRET" "NextAuth signing secret (v4 compat)"
        update_or_add_env_var "$FRONTEND_ENV" "AUTH_SECRET" "$NEW_AUTH_SECRET" "NextAuth signing secret (v5)"
        update_or_add_env_var "$FRONTEND_ENV" "FRONTEND_SECRET" "$NEW_FRONTEND_SECRET" "Shared secret with control-plane for token exchange"
    fi

    # Update Frontend .env (production)
    if [[ -f "$FRONTEND_ENV_PROD" ]]; then
        info "Processing: frontend/.env"
        update_or_add_env_var "$FRONTEND_ENV_PROD" "NEXTAUTH_SECRET" "$NEW_NEXTAUTH_SECRET" "NextAuth signing secret (v4 compat)"
        update_or_add_env_var "$FRONTEND_ENV_PROD" "AUTH_SECRET" "$NEW_AUTH_SECRET" "NextAuth signing secret (v5)"
        update_or_add_env_var "$FRONTEND_ENV_PROD" "FRONTEND_SECRET" "$NEW_FRONTEND_SECRET" "Shared secret with control-plane for token exchange"
    fi

    # Update Control Plane .env
    if [[ -f "$CONTROLPLANE_ENV" ]]; then
        info "Processing: control-plane/.env"
        update_or_add_env_var "$CONTROLPLANE_ENV" "JWT_SECRET" "$NEW_JWT_SECRET" "JWT signing secret (min 64 chars)"
        update_or_add_env_var "$CONTROLPLANE_ENV" "SERVICE_API_KEYS" "$NEW_SERVICE_API_KEYS" "Service-to-service API keys"
        update_or_add_env_var "$CONTROLPLANE_ENV" "FRONTEND_SECRET" "$NEW_FRONTEND_SECRET" "Shared secret with frontend for token exchange"
    fi

    # Update Supabase Stack .env
    if [[ -f "$SUPABASE_ENV" ]]; then
        info "Processing: supabase/docker/.env"
        update_or_add_env_var "$SUPABASE_ENV" "JWT_SECRET" "$NEW_JWT_SECRET" "JWT signing secret (shared with control-plane)"
        update_or_add_env_var "$SUPABASE_ENV" "ANON_KEY" "$NEW_ANON_KEY" "Anonymous JWT (derived from JWT_SECRET)"
        update_or_add_env_var "$SUPABASE_ENV" "SERVICE_ROLE_KEY" "$NEW_SERVICE_ROLE_KEY" "Service role JWT (derived from JWT_SECRET)"
        update_or_add_env_var "$SUPABASE_ENV" "POSTGRES_PASSWORD" "$NEW_POSTGRES_PASSWORD" "PostgreSQL superuser password"
        update_or_add_env_var "$SUPABASE_ENV" "SECRET_KEY_BASE" "$NEW_SECRET_KEY_BASE" "Supabase secret key base"
        update_or_add_env_var "$SUPABASE_ENV" "VAULT_ENC_KEY" "$NEW_VAULT_ENC_KEY" "Vault encryption key"
        update_or_add_env_var "$SUPABASE_ENV" "PG_META_CRYPTO_KEY" "$NEW_PG_META_CRYPTO_KEY" "pg_meta encryption key"
    fi

    # Update NEXT_PUBLIC_SUPABASE_ANON_KEY in frontend files
    if [[ -f "$FRONTEND_ENV" ]]; then
        info "Processing: frontend/.env.local (SUPABASE_ANON_KEY)"
        update_or_add_env_var "$FRONTEND_ENV" "NEXT_PUBLIC_SUPABASE_ANON_KEY" "$NEW_ANON_KEY" "Supabase anonymous key (must match ANON_KEY)"
    fi
    if [[ -f "$FRONTEND_ENV_PROD" ]]; then
        info "Processing: frontend/.env (SUPABASE_ANON_KEY)"
        update_or_add_env_var "$FRONTEND_ENV_PROD" "NEXT_PUBLIC_SUPABASE_ANON_KEY" "$NEW_ANON_KEY" "Supabase anonymous key (must match ANON_KEY)"
    fi

    echo ""

    # Store secrets for reference (only in apply mode)
    if ! $DRY_RUN; then
        local secrets_file="$BACKUP_DIR/.new-secrets-$TIMESTAMP"
        cat > "$secrets_file" << EOF
# Rotated secrets - $TIMESTAMP
# DELETE THIS FILE AFTER VERIFYING DEPLOYMENT
# SOC 2 Recommendation: Rotate secrets every 90 days

# ============================================
# Frontend & Control Plane
# ============================================
NEXTAUTH_SECRET=$NEW_NEXTAUTH_SECRET
AUTH_SECRET=$NEW_AUTH_SECRET
FRONTEND_SECRET=$NEW_FRONTEND_SECRET
JWT_SECRET=$NEW_JWT_SECRET
SERVICE_API_KEYS=$NEW_SERVICE_API_KEYS

# ============================================
# Supabase Stack (JWTs derived from JWT_SECRET)
# ============================================
ANON_KEY=$NEW_ANON_KEY
SERVICE_ROLE_KEY=$NEW_SERVICE_ROLE_KEY
POSTGRES_PASSWORD=$NEW_POSTGRES_PASSWORD
SECRET_KEY_BASE=$NEW_SECRET_KEY_BASE
VAULT_ENC_KEY=$NEW_VAULT_ENC_KEY
PG_META_CRYPTO_KEY=$NEW_PG_META_CRYPTO_KEY

# ============================================
# For frontend (copy of ANON_KEY)
# ============================================
NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEW_ANON_KEY
EOF
        chmod 600 "$secrets_file"
        success "New secrets saved to: $secrets_file"
        echo -e "${YELLOW}IMPORTANT: Delete this file after verifying deployment!${NC}"
    fi
}

deploy_to_vps() {
    if $DRY_RUN; then
        info "[DRY RUN] Would deploy to VPS at $VPS_HOST"
        return
    fi

    echo ""
    info "Deploying to VPS ($VPS_HOST)..."

    # Check if SSH key exists
    if [[ ! -f "$VPS_KEY" ]]; then
        error "SSH key not found: $VPS_KEY"
        error "Please ensure your SSH key is set up correctly."
        exit 1
    fi

    # Check SSH connectivity
    if ! ssh -i "$VPS_KEY" -o ConnectTimeout=5 -o StrictHostKeyChecking=no "$VPS_USER@$VPS_HOST" "echo 'SSH OK'" &>/dev/null; then
        error "Cannot connect to VPS. Check SSH key and host."
        exit 1
    fi

    success "SSH connection verified"

    # Copy updated .env files
    info "Copying .env files to VPS..."

    if [[ -f "$FRONTEND_ENV_PROD" ]]; then
        scp -i "$VPS_KEY" "$FRONTEND_ENV_PROD" "$VPS_USER@$VPS_HOST:$VPS_PATH/frontend/.env"
        success "Copied frontend/.env"
    fi

    if [[ -f "$CONTROLPLANE_ENV" ]]; then
        scp -i "$VPS_KEY" "$CONTROLPLANE_ENV" "$VPS_USER@$VPS_HOST:$VPS_PATH/control-plane/.env"
        success "Copied control-plane/.env"
    fi

    if [[ -f "$SUPABASE_ENV" ]]; then
        scp -i "$VPS_KEY" "$SUPABASE_ENV" "$VPS_USER@$VPS_HOST:$VPS_PATH/supabase/docker/.env"
        success "Copied supabase/docker/.env"
    fi

    # Restart containers
    info "Restarting Docker containers..."
    echo ""
    info "Restarting frontend..."
    ssh -i "$VPS_KEY" "$VPS_USER@$VPS_HOST" "cd $VPS_PATH && docker compose -f frontend/docker-compose.yml restart" || {
        warn "Frontend restart may have failed. Check VPS manually."
    }

    info "Restarting control-plane..."
    ssh -i "$VPS_KEY" "$VPS_USER@$VPS_HOST" "cd $VPS_PATH && docker compose -f control-plane/docker-compose.yml restart" || {
        warn "Control-plane restart may have failed. Check VPS manually."
    }

    # Note: Full Supabase stack restart requires more care
    echo ""
    echo -e "${YELLOW}NOTE: Supabase stack containers need manual restart:${NC}"
    echo "  ssh -i $VPS_KEY $VPS_USER@$VPS_HOST"
    echo "  cd $VPS_PATH/supabase/docker && docker compose down && docker compose up -d"
    echo ""
    echo -e "${YELLOW}WARNING: This will cause brief downtime for database connections!${NC}"

    success "Deployment complete!"
}

show_summary() {
    echo ""
    echo -e "${BLUE}========================================${NC}"
    echo -e "${BLUE}  Rotation Summary${NC}"
    echo -e "${BLUE}========================================${NC}"
    echo ""
    echo -e "${GREEN}Secrets rotated (INTERNAL):${NC}"
    echo ""
    echo "  Frontend & Control Plane:"
    echo "    - NEXTAUTH_SECRET (frontend)"
    echo "    - AUTH_SECRET (frontend)"
    echo "    - FRONTEND_SECRET (frontend + control-plane)"
    echo "    - JWT_SECRET (control-plane + supabase)"
    echo "    - SERVICE_API_KEYS (control-plane)"
    echo ""
    echo "  Supabase Stack:"
    echo "    - ANON_KEY (derived from JWT_SECRET)"
    echo "    - SERVICE_ROLE_KEY (derived from JWT_SECRET)"
    echo "    - POSTGRES_PASSWORD"
    echo "    - SECRET_KEY_BASE"
    echo "    - VAULT_ENC_KEY"
    echo "    - PG_META_CRYPTO_KEY"
    echo "    - NEXT_PUBLIC_SUPABASE_ANON_KEY (frontend copy)"
    echo ""
    echo -e "${YELLOW}NOT rotated (external dependencies):${NC}"
    echo "  - GitHub OAuth credentials"
    echo "  - Google OAuth credentials"
    echo "  - Resend API key"
    echo "  - Stripe keys"
    echo "  - Snipara API key"
    echo ""
    echo -e "${CYAN}SOC 2 Compliance:${NC}"
    echo "  - Recommended rotation interval: 90 days"
    echo "  - Last rotation: $TIMESTAMP"
    echo ""
    if ! $DRY_RUN; then
        echo -e "${GREEN}Rotation complete!${NC}"
        echo ""
        echo "Next steps:"
        echo "  1. Test locally: cd frontend && pnpm dev"
        echo "  2. Verify auth still works"
        if ! $DEPLOY; then
            echo "  3. Deploy to VPS: ./scripts/rotate-secrets.sh --apply --deploy"
        fi
    else
        echo -e "${YELLOW}This was a dry run. To apply changes:${NC}"
        echo "  ./scripts/rotate-secrets.sh --apply"
        echo ""
        echo "To apply and deploy to VPS:"
        echo "  ./scripts/rotate-secrets.sh --apply --deploy"
        echo ""
        echo "To add missing variables:"
        echo "  ./scripts/rotate-secrets.sh --apply --add-missing"
    fi
    echo ""
}

show_help() {
    echo "Vaultbrix Secret Rotation Script"
    echo ""
    echo "Usage: $0 [options]"
    echo ""
    echo "Options:"
    echo "  --apply        Apply changes (default is dry run)"
    echo "  --deploy       Also deploy to VPS after rotation"
    echo "  --check        Check for missing variables only"
    echo "  --add-missing  Add missing variables to .env files"
    echo "  --help, -h     Show this help"
    echo ""
    echo "Examples:"
    echo "  $0                         # Preview changes (dry run)"
    echo "  $0 --check                 # Check for missing variables"
    echo "  $0 --apply                 # Apply changes locally"
    echo "  $0 --apply --add-missing   # Apply and add missing vars"
    echo "  $0 --apply --deploy        # Apply and deploy to VPS"
    echo ""
    echo "Rotated secrets (internal):"
    echo "  Frontend & Control Plane:"
    echo "    - NEXTAUTH_SECRET, AUTH_SECRET (frontend auth)"
    echo "    - FRONTEND_SECRET (shared between frontend & control-plane)"
    echo "    - JWT_SECRET (control-plane + supabase stack)"
    echo "    - SERVICE_API_KEYS (control-plane)"
    echo ""
    echo "  Supabase Stack (derived from JWT_SECRET):"
    echo "    - ANON_KEY, SERVICE_ROLE_KEY (JWTs signed by JWT_SECRET)"
    echo "    - POSTGRES_PASSWORD, SECRET_KEY_BASE"
    echo "    - VAULT_ENC_KEY, PG_META_CRYPTO_KEY"
    echo "    - NEXT_PUBLIC_SUPABASE_ANON_KEY (frontend copy)"
    echo ""
    echo "NOT rotated (external dependencies):"
    echo "  - GitHub, Google OAuth credentials"
    echo "  - Resend, Stripe, Snipara API keys"
    echo ""
    echo "SOC 2 Compliance:"
    echo "  - Recommended rotation interval: 90 days"
    echo "  - See docs/SOC2_COMPLIANCE.md for requirements"
}

# =============================================================================
# Parse Arguments
# =============================================================================

parse_args() {
    while [[ $# -gt 0 ]]; do
        case "$1" in
            --apply)
                DRY_RUN=false
                shift
                ;;
            --deploy)
                DEPLOY=true
                shift
                ;;
            --check)
                CHECK_ONLY=true
                shift
                ;;
            --add-missing)
                ADD_MISSING=true
                shift
                ;;
            --help|-h)
                show_help
                exit 0
                ;;
            *)
                error "Unknown option: $1"
                echo "Use --help for usage information."
                exit 1
                ;;
        esac
    done
}

# =============================================================================
# Main
# =============================================================================

main() {
    parse_args "$@"

    # Check-only mode
    if $CHECK_ONLY; then
        ensure_log_dir
        check_missing_vars
        exit 0
    fi

    echo -e "${BLUE}========================================${NC}"
    echo -e "${BLUE}  Vaultbrix Secret Rotation${NC}"
    echo -e "${BLUE}========================================${NC}"
    echo ""

    # Create backup directory
    ensure_log_dir

    info "Mode: $(if $DRY_RUN; then echo 'DRY RUN (preview only)'; else echo 'APPLY'; fi)"
    info "Deploy to VPS: $(if $DEPLOY; then echo 'Yes'; else echo 'No'; fi)"
    info "Add missing vars: $(if $ADD_MISSING; then echo 'Yes'; else echo 'No'; fi)"
    echo ""

    # Backup existing files (only in apply mode)
    if ! $DRY_RUN; then
        backup_env_files
        echo ""
    fi

    # Rotate secrets
    rotate_secrets

    # Deploy if requested
    if $DEPLOY && ! $DRY_RUN; then
        deploy_to_vps
    fi

    # Show summary
    show_summary

    if [[ -f "$LOG_FILE" ]]; then
        info "Log saved to: $LOG_FILE"
    fi
}

main "$@"
