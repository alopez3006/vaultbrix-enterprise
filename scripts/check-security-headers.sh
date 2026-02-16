#!/usr/bin/env bash
# Requires Bash 4+ for associative arrays
# On macOS: brew install bash
# =============================================================================
# Security Headers Check Script
# SOC 2 CC6.6, CC7.2 - Automated security header verification
# =============================================================================
#
# Usage:
#   ./scripts/check-security-headers.sh [--json] [--slack] [--fail-on-missing]
#
# Options:
#   --json           Output results in JSON format
#   --slack          Send alert to Slack webhook (requires SLACK_WEBHOOK_URL)
#   --fail-on-missing Exit with code 1 if required headers missing
#
# Environment:
#   SLACK_WEBHOOK_URL  Slack webhook for alerts (optional)
#   DOMAINS            Space-separated list of domains (default: vaultbrix.com subdomains)
#
# Schedule: Daily via cron or CI/CD
# =============================================================================

set -euo pipefail

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# Configuration
DOMAINS="${DOMAINS:-www.vaultbrix.com app.vaultbrix.com api.vaultbrix.com}"
REPORT_DIR="docs/security/reports"
TIMESTAMP=$(date +%Y-%m-%d_%H%M%S)
REPORT_FILE="${REPORT_DIR}/security-headers-${TIMESTAMP}.json"

# Required headers (SOC 2 / OWASP)
REQUIRED_HEADERS=(
    "strict-transport-security"
    "x-content-type-options"
    "x-frame-options"
    "referrer-policy"
)

# Recommended headers
RECOMMENDED_HEADERS=(
    "content-security-policy"
    "permissions-policy"
    "cross-origin-opener-policy"
    "cross-origin-resource-policy"
    "x-xss-protection"
)

# Parse arguments
JSON_OUTPUT=false
SLACK_ALERT=false
FAIL_ON_MISSING=false

for arg in "$@"; do
    case $arg in
        --json) JSON_OUTPUT=true ;;
        --slack) SLACK_ALERT=true ;;
        --fail-on-missing) FAIL_ON_MISSING=true ;;
        --help|-h)
            echo "Usage: $0 [--json] [--slack] [--fail-on-missing]"
            exit 0
            ;;
    esac
done

# Ensure report directory exists
mkdir -p "$REPORT_DIR"

# Initialize results
declare -A RESULTS
TOTAL_ISSUES=0
CRITICAL_ISSUES=0

log() {
    if [ "$JSON_OUTPUT" = false ]; then
        echo -e "$1"
    fi
}

check_header() {
    local domain=$1
    local header=$2
    local headers_response=$3

    if echo "$headers_response" | grep -qi "^${header}:"; then
        local value=$(echo "$headers_response" | grep -i "^${header}:" | cut -d: -f2- | xargs)
        echo "present|$value"
    else
        echo "missing|"
    fi
}

check_domain() {
    local domain=$1
    local url="https://${domain}"

    log "\n${BLUE}Checking ${domain}...${NC}"

    # Get headers
    local headers
    if ! headers=$(curl -sI --max-time 10 "$url" 2>/dev/null); then
        log "  ${RED}ERROR: Could not connect to ${domain}${NC}"
        return 1
    fi

    local domain_issues=0
    local domain_results=()

    # Check required headers
    log "  ${YELLOW}Required Headers:${NC}"
    for header in "${REQUIRED_HEADERS[@]}"; do
        local result=$(check_header "$domain" "$header" "$headers")
        local status=$(echo "$result" | cut -d'|' -f1)
        local value=$(echo "$result" | cut -d'|' -f2-)

        if [ "$status" = "present" ]; then
            log "    ${GREEN}✓${NC} ${header}: ${value:0:60}..."
            domain_results+=("{\"header\":\"$header\",\"status\":\"present\",\"required\":true,\"value\":\"${value//\"/\\\"}\"}")
        else
            log "    ${RED}✗${NC} ${header}: MISSING (REQUIRED)"
            domain_results+=("{\"header\":\"$header\",\"status\":\"missing\",\"required\":true}")
            ((domain_issues++))
            ((CRITICAL_ISSUES++))
        fi
    done

    # Check recommended headers
    log "  ${YELLOW}Recommended Headers:${NC}"
    for header in "${RECOMMENDED_HEADERS[@]}"; do
        local result=$(check_header "$domain" "$header" "$headers")
        local status=$(echo "$result" | cut -d'|' -f1)
        local value=$(echo "$result" | cut -d'|' -f2-)

        if [ "$status" = "present" ]; then
            log "    ${GREEN}✓${NC} ${header}: ${value:0:60}..."
            domain_results+=("{\"header\":\"$header\",\"status\":\"present\",\"required\":false,\"value\":\"${value//\"/\\\"}\"}")
        else
            log "    ${YELLOW}○${NC} ${header}: missing (recommended)"
            domain_results+=("{\"header\":\"$header\",\"status\":\"missing\",\"required\":false}")
            ((domain_issues++))
        fi
    done

    # Check HSTS configuration quality
    local hsts_value=$(echo "$headers" | grep -i "^strict-transport-security:" | cut -d: -f2-)
    if [ -n "$hsts_value" ]; then
        if echo "$hsts_value" | grep -q "includeSubDomains"; then
            log "    ${GREEN}✓${NC} HSTS includes subdomains"
        else
            log "    ${YELLOW}○${NC} HSTS should include subdomains"
        fi
        if echo "$hsts_value" | grep -q "preload"; then
            log "    ${GREEN}✓${NC} HSTS preload enabled"
        else
            log "    ${YELLOW}○${NC} Consider HSTS preload"
        fi
    fi

    TOTAL_ISSUES=$((TOTAL_ISSUES + domain_issues))

    # Store results for JSON
    local headers_json=$(IFS=,; echo "${domain_results[*]}")
    RESULTS[$domain]="{\"domain\":\"$domain\",\"issues\":$domain_issues,\"headers\":[$headers_json]}"

    return 0
}

send_slack_alert() {
    if [ -z "${SLACK_WEBHOOK_URL:-}" ]; then
        log "${YELLOW}Warning: SLACK_WEBHOOK_URL not set, skipping Slack alert${NC}"
        return
    fi

    local color="good"
    local title="Security Headers Check: All Clear"

    if [ "$CRITICAL_ISSUES" -gt 0 ]; then
        color="danger"
        title="Security Headers Check: ${CRITICAL_ISSUES} Critical Issues Found"
    elif [ "$TOTAL_ISSUES" -gt 0 ]; then
        color="warning"
        title="Security Headers Check: ${TOTAL_ISSUES} Recommendations"
    fi

    local payload=$(cat <<EOF
{
    "attachments": [
        {
            "color": "$color",
            "title": "$title",
            "text": "Domains checked: ${DOMAINS}\nTotal issues: ${TOTAL_ISSUES}\nCritical (required headers missing): ${CRITICAL_ISSUES}",
            "footer": "SOC 2 Security Headers Check",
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
    "total_issues": $TOTAL_ISSUES,
    "critical_issues": $CRITICAL_ISSUES,
    "domains_checked": $(echo $DOMAINS | wc -w | xargs),
    "results": [$domains_json]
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
    log "${BLUE}  Security Headers Check${NC}"
    log "${BLUE}  SOC 2 CC6.6, CC7.2${NC}"
    log "${BLUE}  $(date)${NC}"
    log "${BLUE}========================================${NC}"

    for domain in $DOMAINS; do
        check_domain "$domain" || true
    done

    # Summary
    log "\n${BLUE}========================================${NC}"
    log "${BLUE}  Summary${NC}"
    log "${BLUE}========================================${NC}"
    log "  Domains checked: $(echo $DOMAINS | wc -w | xargs)"
    log "  Total issues: ${TOTAL_ISSUES}"
    log "  Critical issues: ${CRITICAL_ISSUES}"

    if [ "$CRITICAL_ISSUES" -gt 0 ]; then
        log "\n${RED}FAIL: ${CRITICAL_ISSUES} required headers missing${NC}"
    elif [ "$TOTAL_ISSUES" -gt 0 ]; then
        log "\n${YELLOW}WARNING: ${TOTAL_ISSUES} recommended headers missing${NC}"
    else
        log "\n${GREEN}PASS: All security headers present${NC}"
    fi

    # Generate report
    generate_json_report

    # Send Slack alert if requested
    if [ "$SLACK_ALERT" = true ]; then
        send_slack_alert
    fi

    # Exit with failure if required
    if [ "$FAIL_ON_MISSING" = true ] && [ "$CRITICAL_ISSUES" -gt 0 ]; then
        exit 1
    fi

    exit 0
}

main
