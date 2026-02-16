#!/bin/bash
# Session Restore Hook for Context Restoration with Memory Injection
#
# This hook:
# 1. Restores local session context from checkpoint
# 2. Fetches and injects persistent memories via rlm_recall
# 3. Uses sensible defaults (no external settings fetch)

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/../.." && pwd)"
CHECKPOINT_FILE="$PROJECT_DIR/.claude/.session-context"
LOG_FILE="$PROJECT_DIR/.claude/.hook-debug.log"

log() {
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] SessionStart: $1" >> "$LOG_FILE"
}

log "Hook triggered"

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

API_KEY="${SNIPARA_API_KEY:-}"
PROJECT_SLUG="${SNIPARA_PROJECT_SLUG:-vaulbrix}"
MCP_ENDPOINT="https://api.snipara.com/mcp/$PROJECT_SLUG"

log "API Key: ${API_KEY:0:10}..., Slug: $PROJECT_SLUG"

# Initialize context parts
CHECKPOINT_CONTEXT=""
MEMORIES_CONTEXT=""

# 1. Load local checkpoint if exists
if [ -f "$CHECKPOINT_FILE" ]; then
  CHECKPOINT_CONTEXT=$(cat "$CHECKPOINT_FILE")
  log "Loaded checkpoint: ${#CHECKPOINT_CONTEXT} bytes"
fi

# 2. Recall memories via MCP
if [ -n "$API_KEY" ] && [ "$API_KEY" != "YOUR_API_KEY" ]; then
  log "Calling rlm_recall..."

  RECALL_ARGS=$(jq -n '{
    query: "session context decisions learnings architecture vaultbrix supabase",
    limit: 5,
    min_relevance: 0.4
  }')

  MCP_PAYLOAD=$(jq -n --argjson args "$RECALL_ARGS" '{
    jsonrpc: "2.0",
    id: 1,
    method: "tools/call",
    params: {
      name: "rlm_recall",
      arguments: $args
    }
  }')

  RESPONSE=$(curl -s -X POST "$MCP_ENDPOINT" \
    -H "X-API-Key: $API_KEY" \
    -H "Content-Type: application/json" \
    -d "$MCP_PAYLOAD" \
    --connect-timeout 5 \
    --max-time 15 2>/dev/null) || RESPONSE=""

  log "Response length: ${#RESPONSE}"

  # Extract memories from response
  if [ -n "$RESPONSE" ] && echo "$RESPONSE" | jq -e '.result.content[0].text' > /dev/null 2>&1; then
    MEMORIES_JSON=$(echo "$RESPONSE" | jq -r '.result.content[0].text')
    MEMORY_COUNT=$(echo "$MEMORIES_JSON" | jq '.memories | length' 2>/dev/null || echo "0")
    log "Found $MEMORY_COUNT memories"

    if [ "$MEMORY_COUNT" -gt 0 ]; then
      # Format memories for injection (simplified, more robust)
      MEMORIES_CONTEXT=$(echo "$MEMORIES_JSON" | jq -r '
        "## Recalled Memories\n\n" +
        (.memories | map(
          "**" + (.type // "memory" | ascii_upcase) + "** (" + (.category // "general") + ")\n" +
          .content + "\n"
        ) | join("\n---\n\n"))
      ')
      log "Formatted memories: ${#MEMORIES_CONTEXT} bytes"
    fi
  else
    log "Failed to parse response or no memories"
  fi
else
  log "No API key configured"
fi

# 3. Build final context
FINAL_CONTEXT=""

if [ -n "$MEMORIES_CONTEXT" ]; then
  FINAL_CONTEXT="$MEMORIES_CONTEXT"
fi

if [ -n "$CHECKPOINT_CONTEXT" ]; then
  if [ -n "$FINAL_CONTEXT" ]; then
    FINAL_CONTEXT="$FINAL_CONTEXT

---

## Session Checkpoint

$CHECKPOINT_CONTEXT"
  else
    FINAL_CONTEXT="## Session Checkpoint

$CHECKPOINT_CONTEXT"
  fi
fi

log "Final context: ${#FINAL_CONTEXT} bytes"

# 4. Output JSON for Claude Code
if [ -n "$FINAL_CONTEXT" ]; then
  jq -n --arg content "$FINAL_CONTEXT" '{
    hookSpecificOutput: {
      hookEventName: "SessionStart",
      additionalContext: $content
    }
  }'
  log "Output JSON with additionalContext"
else
  log "No context to inject"
fi
