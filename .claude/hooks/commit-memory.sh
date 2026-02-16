#!/bin/bash
# Commit Memory Hook - Save meaningful context when git commit is detected
# Triggered on PostToolUse for Bash commands containing "git commit"

DEBUG_LOG="/tmp/commit-memory-debug.log"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/../.." && pwd)"

log() {
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] CommitHook: $1" >> "$DEBUG_LOG"
}

# Load Snipara config (cascade: .env > env.sh)
load_snipara_config() {
  if [ -f "$PROJECT_DIR/.env" ]; then
    local key=$(grep -E "^SNIPARA_API_KEY=" "$PROJECT_DIR/.env" 2>/dev/null | cut -d'=' -f2- | tr -d '"' | tr -d "'")
    local slug=$(grep -E "^SNIPARA_PROJECT_SLUG=" "$PROJECT_DIR/.env" 2>/dev/null | cut -d'=' -f2- | tr -d '"' | tr -d "'")
    [ -n "$key" ] && export SNIPARA_API_KEY="$key"
    [ -n "$slug" ] && export SNIPARA_PROJECT_SLUG="$slug"
  fi
  if [ -z "$SNIPARA_API_KEY" ] && [ -f "$SCRIPT_DIR/env.sh" ]; then
    source "$SCRIPT_DIR/env.sh"
  fi
}

load_snipara_config
log "Hook triggered"

# Read JSON from stdin
read -r INPUT
log "Input: ${INPUT:0:200}"

[ -z "$INPUT" ] && exit 0

# Extract command from JSON input
COMMAND=$(echo "$INPUT" | jq -r '.tool_input.command // .command // empty' 2>/dev/null)
[ -z "$COMMAND" ] && COMMAND="$INPUT"

# Check if this is a git commit command
if ! echo "$COMMAND" | grep -qE "git commit"; then
  exit 0
fi
log "Git commit detected"

# Exit if no API key
API_KEY="${SNIPARA_API_KEY:-}"
[ -z "$API_KEY" ] || [ "$API_KEY" = "YOUR_API_KEY" ] && exit 0

MCP_ENDPOINT="https://api.snipara.com/mcp/${SNIPARA_PROJECT_SLUG:-vaulbrix}"

# Extract commit message (handle heredoc and -m flag formats)
COMMIT_MSG=""

# Try heredoc format first (git commit -m "$(cat <<'EOF' ... EOF)")
if echo "$COMMAND" | grep -q "EOF"; then
  COMMIT_MSG=$(echo "$COMMAND" | sed -n '/EOF/,/EOF/p' | grep -v EOF | head -5)
fi

# Try -m "message" format
if [ -z "$COMMIT_MSG" ]; then
  COMMIT_MSG=$(echo "$COMMAND" | sed -n 's/.*-m[[:space:]]*["'"'"']\([^"'"'"']*\)["'"'"'].*/\1/p')
fi

# Try -m 'message' format
if [ -z "$COMMIT_MSG" ]; then
  COMMIT_MSG=$(echo "$COMMAND" | grep -oP '(?<=-m\s)['"'"'"].*?['"'"'"]' | tr -d "'" | tr -d '"')
fi

[ -z "$COMMIT_MSG" ] && COMMIT_MSG="(commit message not extracted)"

log "Commit message: ${COMMIT_MSG:0:100}"

# Get recent git info for context
cd "$PROJECT_DIR" 2>/dev/null || cd "$(pwd)"

# Get files changed in the last commit (if commit already happened)
FILES_CHANGED=$(git diff --name-only HEAD~1 HEAD 2>/dev/null | head -10 | tr '\n' ', ' | sed 's/,$//')
if [ -z "$FILES_CHANGED" ]; then
  # Fallback: get staged files
  FILES_CHANGED=$(git diff --cached --name-only 2>/dev/null | head -10 | tr '\n' ', ' | sed 's/,$//')
fi

# Get current branch
BRANCH=$(git branch --show-current 2>/dev/null)

# Build meaningful memory content
MEMORY_CONTENT="Commit on $BRANCH: $COMMIT_MSG"
if [ -n "$FILES_CHANGED" ]; then
  MEMORY_CONTENT="$MEMORY_CONTENT | Files: $FILES_CHANGED"
fi

log "Memory content: ${MEMORY_CONTENT:0:150}"

# Store as decision memory (commits represent completed decisions)
MCP_PAYLOAD=$(jq -n \
  --arg content "$MEMORY_CONTENT" \
  '{
    jsonrpc: "2.0",
    id: 1,
    method: "tools/call",
    params: {
      name: "rlm_remember",
      arguments: {
        content: $content,
        type: "decision",
        category: "commits",
        ttl_days: 14
      }
    }
  }')

RESPONSE=$(curl -s -X POST "$MCP_ENDPOINT" \
  -H "X-API-Key: $API_KEY" \
  -H "Content-Type: application/json" \
  -d "$MCP_PAYLOAD" \
  --connect-timeout 5 \
  --max-time 10 2>/dev/null) || RESPONSE=""

if echo "$RESPONSE" | jq -e '.result' > /dev/null 2>&1; then
  log "Memory stored successfully"
else
  log "Memory storage failed: ${RESPONSE:0:100}"
fi

exit 0
