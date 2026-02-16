#!/usr/bin/env bash
# Requires Bash 4+ for associative arrays
# On macOS: brew install bash
# =============================================================================
# SSL Certificate Monitoring Script
# SOC 2 CC6.7 - Encryption monitoring and certificate expiry alerts
# =============================================================================
#
# Usage:
#   ./scripts/check-ssl.sh [--json] [--slack] [--warn-days N] [--crit-days N]
#
# Options:
#   --json         Output results in JSON format
#   --slack        Send alert to Slack webhook (requires SLACK_WEBHOOK_URL)
#   --warn-days N  Warning threshold in days (default: 30)
#   --crit-days N  Critical threshold in days (default: 7)
#
# Environment:
#   SLACK_WEBHOOK_URL  Slack webhook for alerts (optional)
#   DOMAINS            Space-separated list of domains
#
# Schedule: Daily via cron
# =============================================================================

set -euo pipefail

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# Configuration
DOMAINS="${DOMAINS:-vaultbrix.com www.vaultbrix.com app.vaultbrix.com api.vaultbrix.com}"
REPORT_DIR="docs/security/reports"
TIMESTAMP=$(date +%Y-%m-%d_%H%M%S)
REPORT_FILE="${REPORT_DIR}/ssl-check-${TIMESTAMP}.json"

# Thresholds
WARN_DAYS=30
CRIT_DAYS=7

# Parse arguments
JSON_OUTPUT=false
SLACK_ALERT=false

while [[ $# -gt 0 ]]; do
    case $1 in
        --json) JSON_OUTPUT=true; shift ;;
        --slack) SLACK_ALERT=true; shift ;;
        --warn-days) WARN_DAYS="$2"; shift 2 ;;
        --crit-days) CRIT_DAYS="$2"; shift 2 ;;
        --help|-h)
            echo "Usage: $0 [--json] [--slack] [--warn-days N] [--crit-days N]"
            exit 0
            ;;
        *) shift ;;
    esac
done

# Ensure report directory exists
mkdir -p "$REPORT_DIR"

# Initialize counters
TOTAL_CHECKED=0
CRITICAL_COUNT=0
WARNING_COUNT=0
VALID_COUNT=0

declare -A RESULTS

log() {
    if [ "$JSON_OUTPUT" = false ]; then
        echo -e "$1"
    fi
}

check_ssl() {
    local domain=$1
    local port=${2:-443}

    log "\n${BLUE}Checking ${domain}:${port}...${NC}"

    # Get certificate info
    local cert_info
    if ! cert_info=$(echo | openssl s_client -servername "$domain" -connect "${domain}:${port}" 2>/dev/null | openssl x509 -noout -dates -subject -issuer 2>/dev/null); then
        log "  ${RED}ERROR: Could not retrieve certificate${NC}"
        RESULTS[$domain]="{\"domain\":\"$domain\",\"status\":\"error\",\"error\":\"Could not retrieve certificate\"}"
        return 1
    fi

    # Parse dates
    local not_after=$(echo "$cert_info" | grep "notAfter" | cut -d= -f2)
    local not_before=$(echo "$cert_info" | grep "notBefore" | cut -d= -f2)
    local subject=$(echo "$cert_info" | grep "subject" | cut -d= -f2-)
    local issuer=$(echo "$cert_info" | grep "issuer" | sed 's/issuer=//')

    # Calculate days until expiry
    local expiry_epoch=$(date -j -f "%b %d %H:%M:%S %Y %Z" "$not_after" +%s 2>/dev/null || date -d "$not_after" +%s 2>/dev/null)
    local current_epoch=$(date +%s)
    local days_remaining=$(( (expiry_epoch - current_epoch) / 86400 ))

    # Determine status
    local status="valid"
    local color=$GREEN
    local icon="✓"

    if [ "$days_remaining" -le 0 ]; then
        status="expired"
        color=$RED
        icon="✗"
        ((CRITICAL_COUNT++))
    elif [ "$days_remaining" -le "$CRIT_DAYS" ]; then
        status="critical"
        color=$RED
        icon="✗"
        ((CRITICAL_COUNT++))
    elif [ "$days_remaining" -le "$WARN_DAYS" ]; then
        status="warning"
        color=$YELLOW
        icon="!"
        ((WARNING_COUNT++))
    else
        ((VALID_COUNT++))
    fi

    ((TOTAL_CHECKED++))

    # Output
    log "  ${color}${icon}${NC} Certificate: ${subject}"
    log "    Issuer: ${issuer}"
    log "    Valid from: ${not_before}"
    log "    Expires: ${not_after}"
    log "    Days remaining: ${color}${days_remaining}${NC}"

    # Check TLS version
    local tls_version
    tls_version=$(echo | openssl s_client -servername "$domain" -connect "${domain}:${port}" 2>/dev/null | grep "Protocol" | awk '{print $3}')
    if [ -n "$tls_version" ]; then
        if [[ "$tls_version" == *"1.3"* ]]; then
            log "    TLS Version: ${GREEN}${tls_version}${NC}"
        elif [[ "$tls_version" == *"1.2"* ]]; then
            log "    TLS Version: ${YELLOW}${tls_version}${NC} (consider TLS 1.3)"
        else
            log "    TLS Version: ${RED}${tls_version}${NC} (outdated!)"
        fi
    fi

    # Check cipher
    local cipher
    cipher=$(echo | openssl s_client -servername "$domain" -connect "${domain}:${port}" 2>/dev/null | grep "Cipher" | head -1 | awk '{print $3}')
    if [ -n "$cipher" ]; then
        log "    Cipher: ${cipher}"
    fi

    # Store result
    RESULTS[$domain]="{\"domain\":\"$domain\",\"status\":\"$status\",\"days_remaining\":$days_remaining,\"expires\":\"$not_after\",\"issuer\":\"${issuer//\"/\\\"}\",\"subject\":\"${subject//\"/\\\"}\"}"

    return 0
}

check_certificate_chain() {
    local domain=$1

    log "  ${BLUE}Certificate Chain:${NC}"

    local chain
    chain=$(echo | openssl s_client -servername "$domain" -connect "${domain}:443" -showcerts 2>/dev/null | grep -c "BEGIN CERTIFICATE" || echo "0")

    if [ "$chain" -ge 2 ]; then
        log "    ${GREEN}✓${NC} Certificate chain present ($chain certificates)"
    else
        log "    ${YELLOW}!${NC} Short certificate chain ($chain certificate)"
    fi
}

send_slack_alert() {
    if [ -z "${SLACK_WEBHOOK_URL:-}" ]; then
        log "${YELLOW}Warning: SLACK_WEBHOOK_URL not set, skipping Slack alert${NC}"
        return
    fi

    local color="good"
    local title="SSL Certificate Check: All Clear"
    local urgency=""

    if [ "$CRITICAL_COUNT" -gt 0 ]; then
        color="danger"
        title="SSL Certificate Check: ${CRITICAL_COUNT} CRITICAL"
        urgency="\n:rotating_light: *Immediate action required!*"
    elif [ "$WARNING_COUNT" -gt 0 ]; then
        color="warning"
        title="SSL Certificate Check: ${WARNING_COUNT} Expiring Soon"
        urgency="\n:warning: Certificates expiring within ${WARN_DAYS} days"
    fi

    # Build domain details
    local details=""
    for domain in $DOMAINS; do
        if [ -n "${RESULTS[$domain]:-}" ]; then
            local days=$(echo "${RESULTS[$domain]}" | grep -o '"days_remaining":[0-9]*' | cut -d: -f2)
            local status=$(echo "${RESULTS[$domain]}" | grep -o '"status":"[^"]*"' | cut -d'"' -f4)
            details+="\n• ${domain}: ${days} days (${status})"
        fi
    done

    local payload=$(cat <<EOF
{
    "attachments": [
        {
            "color": "$color",
            "title": "$title",
            "text": "Domains checked: ${TOTAL_CHECKED}${urgency}${details}",
            "footer": "SOC 2 SSL Certificate Monitor",
            "ts": $(date +%s)
        }
    ]
}
EOF
)

    curl -s -X POST -H 'Content-type: application/json' --data "$payload" "$SLACK_WEBHOOK_URL" > /dev/null
    log "${GREEN}Slack alert sent${NC}"
}

generate_json_report() {
    local domains_json=""
    for domain in $DOMAINS; do
        if [ -n "${RESULTS[$domain]:-}" ]; then
            [ -n "$domains_json" ] && domains_json+=","
            domains_json+="${RESULTS[$domain]}"
        fi
    done

    cat > "$REPORT_FILE" <<EOF
{
    "timestamp": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
    "thresholds": {
        "warning_days": $WARN_DAYS,
        "critical_days": $CRIT_DAYS
    },
    "summary": {
        "total_checked": $TOTAL_CHECKED,
        "valid": $VALID_COUNT,
        "warning": $WARNING_COUNT,
        "critical": $CRITICAL_COUNT
    },
    "certificates": [$domains_json]
}
EOF

    if [ "$JSON_OUTPUT" = true ]; then
        cat "$REPORT_FILE"
    else
        log "\n${BLUE}Report saved to: ${REPORT_FILE}${NC}"
    fi
}

# Main execution
main() {
    log "${BLUE}========================================${NC}"
    log "${BLUE}  SSL Certificate Monitor${NC}"
    log "${BLUE}  SOC 2 CC6.7${NC}"
    log "${BLUE}  $(date)${NC}"
    log "${BLUE}========================================${NC}"
    log "  Warning threshold: ${WARN_DAYS} days"
    log "  Critical threshold: ${CRIT_DAYS} days"

    for domain in $DOMAINS; do
        check_ssl "$domain" || true
        check_certificate_chain "$domain" || true
    done

    # Summary
    log "\n${BLUE}========================================${NC}"
    log "${BLUE}  Summary${NC}"
    log "${BLUE}========================================${NC}"
    log "  Certificates checked: ${TOTAL_CHECKED}"
    log "  ${GREEN}Valid: ${VALID_COUNT}${NC}"
    log "  ${YELLOW}Warning: ${WARNING_COUNT}${NC}"
    log "  ${RED}Critical: ${CRITICAL_COUNT}${NC}"

    if [ "$CRITICAL_COUNT" -gt 0 ]; then
        log "\n${RED}ALERT: ${CRITICAL_COUNT} certificate(s) expiring within ${CRIT_DAYS} days!${NC}"
    elif [ "$WARNING_COUNT" -gt 0 ]; then
        log "\n${YELLOW}WARNING: ${WARNING_COUNT} certificate(s) expiring within ${WARN_DAYS} days${NC}"
    else
        log "\n${GREEN}All certificates valid${NC}"
    fi

    # Generate report
    generate_json_report

    # Send Slack alert if there are issues or if requested
    if [ "$SLACK_ALERT" = true ] && { [ "$CRITICAL_COUNT" -gt 0 ] || [ "$WARNING_COUNT" -gt 0 ]; }; then
        send_slack_alert
    fi

    # Exit code based on status
    if [ "$CRITICAL_COUNT" -gt 0 ]; then
        exit 2
    elif [ "$WARNING_COUNT" -gt 0 ]; then
        exit 1
    fi

    exit 0
}

main
