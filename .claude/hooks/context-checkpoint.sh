#!/bin/bash
# Pre-Compaction Hook for Context Preservation
# Parses transcript to extract decisions, learnings, and progress.
# Stores structured memories in Snipara for cross-session recall.

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/../.." && pwd)"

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
CHECKPOINT_FILE="$PROJECT_DIR/.claude/.session-context"
LOG_FILE="$PROJECT_DIR/.claude/.hook-debug.log"

log() {
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] PreCompact: $1" >> "$LOG_FILE"
}

# Store a memory via MCP
store_memory() {
  local content="$1"
  local mem_type="$2"
  local category="$3"
  local ttl="${4:-7}"

  [ -z "$content" ] && return 1
  [ -z "$SNIPARA_API_KEY" ] && return 1

  local MCP_ENDPOINT="https://api.snipara.com/mcp/$SNIPARA_PROJECT_SLUG"

  local MCP_PAYLOAD=$(jq -n \
    --arg content "$content" \
    --arg type "$mem_type" \
    --arg category "$category" \
    --argjson ttl "$ttl" \
    '{
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: {
        name: "rlm_remember",
        arguments: {
          content: $content,
          type: $type,
          scope: "project",
          category: $category,
          ttl_days: $ttl
        }
      }
    }')

  local RESPONSE=$(curl -s -X POST "$MCP_ENDPOINT" \
    -H "X-API-Key: $SNIPARA_API_KEY" \
    -H "Content-Type: application/json" \
    -d "$MCP_PAYLOAD" \
    --connect-timeout 5 \
    --max-time 10 2>/dev/null) || RESPONSE=""

  if echo "$RESPONSE" | jq -e '.result' > /dev/null 2>&1; then
    log "Stored $mem_type memory: ${content:0:50}..."
    return 0
  else
    log "Memory storage failed for $mem_type: ${RESPONSE:0:100}"
    return 1
  fi
}

log "Hook triggered"

# Read metadata from stdin
METADATA=$(cat)
log "Stdin: $(echo "$METADATA" | head -c 200 | tr '\n' ' ')"

if [ -z "$METADATA" ]; then
  log "No metadata received"
  echo "PreCompact: No metadata provided"
  exit 0
fi

# Save raw metadata to checkpoint
mkdir -p "$(dirname "$CHECKPOINT_FILE")"

# Extract transcript path from metadata
TRANSCRIPT_PATH=$(echo "$METADATA" | jq -r '.transcript_path // empty' 2>/dev/null)
SESSION_ID=$(echo "$METADATA" | jq -r '.session_id // empty' 2>/dev/null)

if [ -z "$TRANSCRIPT_PATH" ] || [ ! -f "$TRANSCRIPT_PATH" ]; then
  log "No transcript found at: $TRANSCRIPT_PATH"
  echo "$METADATA" > "$CHECKPOINT_FILE"
  echo "PreCompact: Saved metadata only"
  exit 0
fi

log "Analyzing transcript: $TRANSCRIPT_PATH"

# --- Extract meaningful context from transcript ---

# 1. Get files that were modified (Edit/Write tool calls)
FILES_MODIFIED=$(tail -500 "$TRANSCRIPT_PATH" 2>/dev/null | \
  jq -r 'select(.type == "assistant") | .message.content[]? | select(.type == "tool_use") | select(.name == "Edit" or .name == "Write") | .input.file_path // empty' 2>/dev/null | \
  sort -u | head -15 | tr '\n' ', ' | sed 's/,$//' || echo "")

# 2. Get recent user requests (last 5 substantive user messages)
USER_REQUESTS=$(tail -300 "$TRANSCRIPT_PATH" 2>/dev/null | \
  jq -r 'select(.type == "user") | .message.content[]? | select(.type == "text") | .text // empty' 2>/dev/null | \
  grep -v "^$" | grep -v "^yes$" | grep -v "^ok$" | grep -v "^sure$" | tail -5 | head -c 600 || echo "")

# 3. Extract key decisions from thinking blocks
DECISIONS=$(tail -400 "$TRANSCRIPT_PATH" 2>/dev/null | \
  jq -r 'select(.type == "assistant") | .message.content[]? | select(.type == "thinking") | .thinking // empty' 2>/dev/null | \
  grep -iE "(decided|choosing|approach|solution|instead of|because|will use|going with|better to)" | \
  head -3 | head -c 500 || echo "")

# 4. Get significant commands that were run (excluding reads)
COMMANDS_RUN=$(tail -300 "$TRANSCRIPT_PATH" 2>/dev/null | \
  jq -r 'select(.type == "assistant") | .message.content[]? | select(.type == "tool_use") | select(.name == "Bash") | .input.command // empty' 2>/dev/null | \
  grep -v "^head\|^tail\|^cat\|^jq\|^echo\|^ls" | tail -5 | head -c 300 || echo "")

# 5. Check for errors in tool results
ERRORS=$(tail -200 "$TRANSCRIPT_PATH" 2>/dev/null | \
  jq -r 'select(.type == "user") | .message.content[]? | select(.type == "tool_result") | .content // empty' 2>/dev/null | \
  grep -iE "(error|failed|exception|cannot|unable)" | head -2 | head -c 200 || echo "")

# --- Build session summary ---
SESSION_SUMMARY=""

if [ -n "$USER_REQUESTS" ]; then
  SESSION_SUMMARY="Tasks: $USER_REQUESTS"
fi

if [ -n "$FILES_MODIFIED" ]; then
  SESSION_SUMMARY="${SESSION_SUMMARY}\nFiles: $FILES_MODIFIED"
fi

log "Extracted - Files: ${FILES_MODIFIED:0:50}, Tasks: ${USER_REQUESTS:0:50}"

# --- Store memories in Snipara ---
MEMORIES_STORED=0

if [ -n "$SNIPARA_API_KEY" ] && [ -n "$SNIPARA_PROJECT_SLUG" ]; then

  # 1. Store session context (what was worked on)
  if [ -n "$SESSION_SUMMARY" ]; then
    CONTEXT_MEMORY="Session $(date '+%Y-%m-%d %H:%M'): $(echo -e "$SESSION_SUMMARY" | tr '\n' ' ' | head -c 800)"
    if store_memory "$CONTEXT_MEMORY" "context" "session" 7; then
      ((MEMORIES_STORED++))
    fi
  fi

  # 2. Store decisions (longer TTL - these are important)
  if [ -n "$DECISIONS" ]; then
    DECISION_MEMORY="Decisions $(date '+%Y-%m-%d'): $(echo "$DECISIONS" | tr '\n' ' ' | head -c 500)"
    if store_memory "$DECISION_MEMORY" "decision" "architecture" 30; then
      ((MEMORIES_STORED++))
    fi
  fi

  # 3. Store errors as learnings
  if [ -n "$ERRORS" ]; then
    LEARNING_MEMORY="Errors $(date '+%Y-%m-%d'): $(echo "$ERRORS" | tr '\n' ' ' | head -c 300)"
    if store_memory "$LEARNING_MEMORY" "learning" "debugging" 14; then
      ((MEMORIES_STORED++))
    fi
  fi

  log "Stored $MEMORIES_STORED memories"
fi

# Save enriched context locally
ENRICHED_CONTEXT=$(jq -n \
  --arg session_id "$SESSION_ID" \
  --arg transcript "$TRANSCRIPT_PATH" \
  --arg files "$FILES_MODIFIED" \
  --arg tasks "$(echo "$USER_REQUESTS" | head -c 300)" \
  --arg timestamp "$(date -Iseconds)" \
  --argjson memories "$MEMORIES_STORED" \
  '{
    session_id: $session_id,
    transcript_path: $transcript,
    files_modified: $files,
    tasks: $tasks,
    memories_stored: $memories,
    extracted_at: $timestamp
  }')

echo "$ENRICHED_CONTEXT" > "$CHECKPOINT_FILE"
BYTES=$(echo "$ENRICHED_CONTEXT" | wc -c | tr -d ' ')

log "Saved checkpoint ($BYTES bytes, $MEMORIES_STORED memories)"
echo "PreCompact: Extracted context ($BYTES bytes, $MEMORIES_STORED memories)"
