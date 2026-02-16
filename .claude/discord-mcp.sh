#!/bin/bash
# Discord MCP wrapper - reads env from .zshrc
eval "$(grep -E '^export DISCORD' ~/.zshrc)"
exec docker run --rm -i \
  -e "DISCORD_TOKEN=$DISCORD_BOT_TOKEN" \
  -e "DISCORD_GUILD_ID=$DISCORD_GUILD_ID" \
  saseq/discord-mcp:latest
