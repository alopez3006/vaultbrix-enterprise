# Vaultbrix - European AI-Native Database Platform

## Project Overview

Vaultbrix is the first European **AI-native DBaaS** platform. Built on a Supabase fork with pgvector and Snipara Context Engineering, hosted on Swiss infrastructure.

**Domain:** vaultbrix.com (www, app, api subdomains)

## Repositories

### Git Repositories

| Repository | URL | Purpose |
|------------|-----|---------|
| **vaultbrix** | [github.com/alopez3006/vaultbrix](https://github.com/alopez3006/vaultbrix) | Main application code |
| **vaultbrix-infra** | [github.com/alopez3006/vaultbrix-infra](https://github.com/alopez3006/vaultbrix-infra) | Deployment infrastructure |

### Clone Both Repos

```bash
# Main application
git clone git@github.com:alopez3006/vaultbrix.git
cd vaultbrix

# Infrastructure (separate directory)
git clone git@github.com:alopez3006/vaultbrix-infra.git ../vaultbrix-infra
```

### Main Repo (vaultbrix)

Application source code, frontend, control plane API.

```
vaultbrix/
├── frontend/              # Next.js dashboard (app.vaultbrix.com)
│   ├── src/app/           # App router pages
│   ├── src/components/    # React components
│   └── package.json
├── control-plane/         # Hono/Bun API (api.vaultbrix.com)
│   ├── src/routes/        # API endpoints
│   ├── src/services/      # Business logic
│   ├── src/db/            # SQL migrations
│   └── package.json
├── infrastructure/        # Local dev configs
│   └── caddy/             # Dev Caddyfile
├── docs/                  # Documentation
├── CLAUDE.md              # AI assistant instructions
└── rlm.toml               # RLM-Runtime config
```

**Development commands:**
```bash
# 1. REQUIRED: Start local Supabase stack first (SOC 2 compliant)
docker compose -f docker-compose.dev.yml up -d

# 2. Wait for services to be healthy
docker compose -f docker-compose.dev.yml ps

# 3. Start Frontend (separate terminal)
cd frontend && pnpm install && pnpm dev

# 4. Start Control Plane (separate terminal)
cd control-plane && bun install && bun run dev

# Reset dev environment (removes all data)
docker compose -f docker-compose.dev.yml down -v
```

> **IMPORTANT:** Always test changes locally with `docker-compose.dev.yml` before pushing to VPS.
> See [docs/ENVIRONMENTS.md](docs/ENVIRONMENTS.md) for environment policy.

### Bun Runtime Setup (Control Plane)

The control-plane uses [Bun](https://bun.sh) as its JavaScript runtime and package manager.

**Installation:**
```bash
# Install bun (macOS, Linux, WSL)
curl -fsSL https://bun.sh/install | bash

# After installation, add to PATH (add to ~/.zshrc or ~/.bashrc):
export BUN_INSTALL="$HOME/.bun"
export PATH="$BUN_INSTALL/bin:$PATH"

# Reload shell
source ~/.zshrc  # or ~/.bashrc

# Verify installation
bun --version
```

**Control-Plane Commands:**
```bash
cd control-plane

# Install dependencies (regenerates bun.lockb)
bun install

# Run development server
bun run dev

# Type checking
bun run tsc --noEmit

# Run tests
bun test

# Run specific test file
bun test src/services/backup.test.ts
```

**Important Notes:**
- Always use `bun install` (not npm/pnpm) in control-plane to maintain lockfile consistency
- If lockfile issues occur, delete `bun.lockb` and run `bun install` to regenerate
- Tests use `bun:test` framework (similar to Jest/Vitest)

### Infra Repo (vaultbrix-infra)

Production deployment configurations per region.

```
vaultbrix-infra/
├── docker/
│   ├── docker-compose.base.yml      # Full Supabase stack (13+ services)
│   ├── docker-compose.ch-gva-2.yml  # Switzerland (Geneva) - ACTIVE
│   └── docker-compose.de-fra-1.yml  # Germany (Frankfurt) - PLANNED
├── caddy/
│   └── Caddyfile.production         # TLS termination, on-demand certs
├── env/
│   ├── .env.example                 # Base template
│   ├── .env.ch-gva-2.example        # Switzerland config
│   └── .env.de-fra-1.example        # Germany config
├── scripts/
│   ├── deploy.sh                    # ./deploy.sh ch-gva-2
│   ├── backup.sh                    # Database backup to S3
│   └── rotate-secrets.sh            # JWT/secret rotation
└── README.md
```

**Deployment commands:**
```bash
cd vaultbrix-infra

# First time setup
cp env/.env.ch-gva-2.example .env
# Edit .env with secrets

# Deploy
./scripts/deploy.sh ch-gva-2

# Backup
./scripts/backup.sh
```

**VPS Access (Infomaniak):**
```bash
# SSH to production VPS
ssh -i ~/.ssh/id_rsa_infomaniak ubuntu@84.234.19.42
```

### Quick One-Line Deployments

Use these commands from your local machine to deploy after pushing to main:

```bash
# Deploy CONTROL-PLANE only (API)
ssh -i ~/.ssh/id_rsa_infomaniak ubuntu@84.234.19.42 "cd /opt/vaultbrix && git fetch origin && git reset --hard origin/main && docker compose -f control-plane/docker-compose.yml up -d --build"

# Deploy FRONTEND only
ssh -i ~/.ssh/id_rsa_infomaniak ubuntu@84.234.19.42 "cd /opt/vaultbrix && git fetch origin && git reset --hard origin/main && docker compose -f frontend/docker-compose.yml up -d --build"

# Deploy FULL STACK (control-plane + frontend)
ssh -i ~/.ssh/id_rsa_infomaniak ubuntu@84.234.19.42 "cd /opt/vaultbrix && git fetch origin && git reset --hard origin/main && docker compose -f control-plane/docker-compose.yml up -d --build && docker compose -f frontend/docker-compose.yml up -d --build"

# Verify deployment
ssh -i ~/.ssh/id_rsa_infomaniak ubuntu@84.234.19.42 "docker ps --format 'table {{.Names}}\t{{.Status}}\t{{.Ports}}' | grep -E 'control-plane|frontend'"

# Check health
ssh -i ~/.ssh/id_rsa_infomaniak ubuntu@84.234.19.42 "curl -s http://localhost:4100/health && echo && curl -s http://localhost:3001/api/health"
```

### VPS Deployment Commands

**First-time GitHub setup on VPS:**
```bash
# SSH to VPS
ssh -i ~/.ssh/id_rsa_infomaniak ubuntu@84.234.19.42

# Get GitHub token from gh CLI (run locally, copy token)
gh auth token

# On VPS: Configure git credentials
git config --global credential.helper store

# Pull will prompt for credentials once, then stores them
cd /opt/vaultbrix
git pull
# Username: your-github-username
# Password: <paste gh auth token>
```

**Full deployment workflow:**
```bash
# SSH to VPS
ssh -i ~/.ssh/id_rsa_infomaniak ubuntu@84.234.19.42

# Navigate to project
cd /opt/vaultbrix

# Ensure on correct branch
git fetch origin
git checkout main
git reset --hard origin/main  # Use if branch diverged

# Deploy frontend
docker compose -f frontend/docker-compose.yml up -d --build

# Check status
docker compose -f frontend/docker-compose.yml ps
docker compose -f frontend/docker-compose.yml logs -f frontend
```

**Troubleshooting:**
```bash
# If on wrong branch (e.g., master instead of main)
git fetch origin
git reset --hard origin/main

# If git credentials not working
git config --global credential.helper store
git pull  # Re-enter credentials

# View build output
docker compose -f frontend/docker-compose.yml logs --tail=100 frontend
```

### When to Use Each Repo

| Task | Repo |
|------|------|
| Add UI feature | vaultbrix (frontend/) |
| Add API endpoint | vaultbrix (control-plane/) |
| Fix auth bug | vaultbrix (control-plane/src/routes/auth*.ts) |
| Change DB schema | vaultbrix (control-plane/src/db/migrations/) |
| Deploy to production | vaultbrix-infra |
| Add new region | vaultbrix-infra (docker/, env/) |
| Update Caddy/TLS config | vaultbrix-infra (caddy/) |
| Rotate secrets | vaultbrix-infra (scripts/rotate-secrets.sh) |

## Core Value Proposition

Every Vaultbrix project includes a **Snipara Context Engine** that allows any LLM to natively understand the client's schema, data, and project conventions - without manual context assembly.

---

## NON-NEGOTIABLE WORKFLOWS

### 0. Development Environment Workflow (OBLIGATORY - SOC 2)

**ALL code changes MUST be tested locally before pushing to production VPS.**

```
┌─────────────────────────────────────────────────────────────────┐
│  MANDATORY DEVELOPMENT WORKFLOW                                 │
│                                                                 │
│  ┌─────────────┐     ┌─────────────┐     ┌─────────────┐       │
│  │   LOCAL     │     │   COMMIT    │     │ PRODUCTION  │       │
│  │   DOCKER    │ ──► │   + PUSH    │ ──► │   VPS       │       │
│  │   DEV       │     │   to main   │     │   DEPLOY    │       │
│  └─────────────┘     └─────────────┘     └─────────────┘       │
│                                                                 │
│  NEVER skip local testing. NEVER push directly to production.  │
└─────────────────────────────────────────────────────────────────┘
```

**Before ANY code push:**

```bash
# 1. Start local dev environment (if not running)
docker compose -f docker-compose.dev.yml up -d

# 2. Verify services are healthy
docker compose -f docker-compose.dev.yml ps

# 3. Run your changes locally
cd frontend && pnpm dev          # Terminal 1
cd control-plane && bun run dev  # Terminal 2

# 4. Test the feature/fix manually
# - Navigate to http://localhost:3000
# - Verify API at http://localhost:4100/health
# - Check emails at http://localhost:8025 (MailHog)

# 5. Run automated tests
cd control-plane && bun test
cd frontend && pnpm test         # If tests exist

# 6. ONLY THEN commit and push
# MANDATORY: Always pull before push to avoid conflicts
git pull --rebase origin main
git add <files>
git commit -m "feat: description"
git push
```

**Local Dev Service URLs:**

| Service | URL | Purpose |
|---------|-----|---------|
| Frontend | http://localhost:3000 | Next.js app |
| Control Plane | http://localhost:4100 | API |
| Supabase API | http://localhost:8000 | Kong gateway |
| Database | localhost:54322 | PostgreSQL |
| MailHog | http://localhost:8025 | Email testing |
| Redis | localhost:6379 | Rate limiting |

**Environment Policy:** See [docs/ENVIRONMENTS.md](docs/ENVIRONMENTS.md)

---

### 1. Documentation Query Workflow (OBLIGATORY)

**ALWAYS use Snipara MCP FIRST for any documentation or code query:**

```
┌────────────────────────────────────────────────────────────────┐
│  DOCUMENTATION QUERY WORKFLOW                                  │
│                                                                │
│  1. User asks: "How does X work?" / "Where is Y?"              │
│  2. FIRST: Call rlm_context_query or rlm_ask with query        │
│  3. IF SUCCESS: Answer based on returned context               │
│  4. IF ERROR (500, timeout): Fallback to local Read/Grep/Glob  │
└────────────────────────────────────────────────────────────────┘
```

**Primary Snipara tools:**

| Tool | Use Case |
|------|----------|
| `rlm_context_query` | Full documentation query (semantic, budgeted) |
| `rlm_ask` | Quick query, predictable tokens (~2500) |
| `rlm_search` | Regex pattern search |
| `rlm_multi_query` | Batch multiple queries in parallel |
| `rlm_sections` | Browse documentation structure |

**When to fallback to local tools:**

| Scenario | Example | Why Local |
|----------|---------|-----------|
| Reading a specific file you already know | "Read the .env file" | Exact path known |
| Snipara API returns error | 500, timeout | Fallback only |
| Editing/writing files | Making code changes | Snipara is read-only |
| Git/build commands | `git diff`, `pnpm build` | Not doc queries |

### 2. Feature Implementation Workflow (OBLIGATORY)

**After planning tasks with phases, use this workflow:**

**CRITICAL RULE: Document each phase BEFORE proceeding to the next phase.**

```
┌─────────────────────────────────────────────────────────────────┐
│  FEATURE IMPLEMENTATION WORKFLOW                                │
│                                                                 │
│  PHASE 1: PLANNING                                              │
│  1. Gather requirements from user                               │
│  2. Use rlm_context_query to understand existing patterns       │
│  3. Create task plan with phases                                │
│  ▶ DOCUMENT: Write plan to Snipara                              │
│    rlm_remember(type="decision", content="Plan: ...")           │
│  ▶ VERIFY: Get user approval before Phase 2                     │
│                                                                 │
│  PHASE 2: DOCUMENT UPLOAD & CHUNKING                            │
│  1. Upload feature doc to Snipara (rlm_upload_document)         │
│  2. Generate execution plan (rlm_plan)                          │
│  3. Decompose into chunks (rlm_decompose)                       │
│  ▶ DOCUMENT: Store chunking plan                                │
│    rlm_remember(type="context", content="Chunks: 1..N")         │
│  ▶ VERIFY: Confirm chunk count and dependencies                 │
│                                                                 │
│  PHASE 3: ITERATIVE IMPLEMENTATION                              │
│  For each chunk:                                                │
│    a. Query context: rlm_context_query("chunk task")            │
│    b. Read relevant files: Read tool                            │
│    c. Code & test: RLM-Runtime Python env with all tools        │
│    d. ▶ DOCUMENT chunk completion:                              │
│       rlm_remember(type="decision", content="Chunk N: done")    │
│  ▶ VERIFY: All chunks completed before Phase 4                  │
│                                                                 │
│  PHASE 4: PERSIST LEARNINGS                                     │
│  1. Store summary: rlm_store_summary()                          │
│  2. Remember context: rlm_remember(type="context")              │
│  3. ▶ DOCUMENT: Final implementation summary                    │
│     rlm_remember(type="learning", content="Lessons: ...")       │
└─────────────────────────────────────────────────────────────────┘
```

**Phase Gate Requirements:**

| Phase | Required Before Proceeding |
|-------|---------------------------|
| 1 → 2 | Plan documented + user approval |
| 2 → 3 | Chunks defined + uploaded to Snipara |
| 3 → 4 | All chunks implemented + tested |
| 4 → Done | Summary stored + learnings captured |

### 5. Pre-Commit Documentation (OBLIGATORY)

**⚠️ MANDATORY: PULL BEFORE PUSH**
```bash
# ALWAYS pull before pushing to avoid conflicts and ensure latest changes
git pull --rebase origin main
```
This is NON-NEGOTIABLE. Failure to pull before push causes merge conflicts and deployment issues.

**⚠️ MANDATORY: READ SNIPARA MEMORY BEFORE COMMIT**
```bash
# ALWAYS check Snipara memory for relevant context before committing
rlm_recall(query="recent changes, decisions, context")
rlm_memories(limit=10)
```
This ensures you don't miss important context from previous sessions or decisions.

---

**BEFORE any git commit, create extensive documentation:**

```
┌─────────────────────────────────────────────────────────────────┐
│  PRE-COMMIT DOCUMENTATION CHECKLIST                             │
│                                                                 │
│  ▶ 1. WHAT CHANGED                                              │
│     - List all files modified/added/deleted                     │
│     - Describe each change with purpose                         │
│     - Note any breaking changes                                 │
│                                                                 │
│  ▶ 2. WHY IT CHANGED                                            │
│     - Link to issue/feature request                             │
│     - Explain architectural decisions                           │
│     - Document alternatives considered                          │
│                                                                 │
│  ▶ 3. HOW TO TEST                                               │
│     - List test commands to run                                 │
│     - Document expected outcomes                                │
│     - Note any manual verification needed                       │
│                                                                 │
│  ▶ 4. DEPENDENCIES                                              │
│     - New packages added                                        │
│     - Environment variables required                            │
│     - Database migrations needed                                │
│                                                                 │
│  ▶ 5. STORE IN SNIPARA                                          │
│     rlm_remember(type="decision", category="commits",           │
│       content="<extensive documentation>")                      │
│                                                                 │
│  ▶ 6. COMMIT MESSAGE FORMAT                                     │
│     type(scope): short description                              │
│                                                                 │
│     - What: detailed explanation of changes                     │
│     - Why: motivation and context                               │
│     - How: implementation approach                              │
│     - Test: how to verify                                       │
│                                                                 │
│     Co-Authored-By: Claude <noreply@anthropic.com>              │
└─────────────────────────────────────────────────────────────────┘
```

**Pre-Commit Documentation Template:**

```markdown
## Changes in this commit

### Files Modified
- `path/to/file.ts` - Description of change
- `path/to/other.ts` - Description of change

### What Changed
Detailed explanation of the implementation...

### Why It Changed
- Addresses issue #123
- User requested feature X
- Fixes bug where Y happened

### Architectural Decisions
- Chose approach A over B because...
- Used library X for...
- Pattern Y was applied for...

### How to Test
1. Run `pnpm test`
2. Start dev server `pnpm dev`
3. Navigate to /path and verify...

### Dependencies Added
- `package-name@version` - Purpose

### Environment Variables
- `NEW_VAR` - Description

### Database Changes
- Migration: `add_column_xyz`
- Run: `pnpm db:push`

### Breaking Changes
- None / List them

### Rollback Plan
If issues occur: revert commit and run...
```

**Store documentation before commit:**
```bash
# ALWAYS run before git commit
rlm_remember(
  type="decision",
  category="commits",
  content="<full pre-commit documentation>",
  ttl_days=30
)
```

**RLM-Runtime Execution (for complex coding tasks):**

```python
# Install: pip install rlm-runtime[all]

from rlm import RLM

rlm = RLM(
    backend="anthropic",     # or "openai", "litellm"
    environment="docker",    # isolated execution
    max_depth=4,
    verbose=True
)

result = rlm.completion(f"""
    Implement {chunk_task}
    Context: {context_from_snipara}

    Steps:
    1. Write implementation
    2. Write tests
    3. Run tests with pytest
    4. Return test results
""")
```

**CLI Usage:**
```bash
rlm run --env docker "
    Implement <chunk task>
    - Use context from Snipara
    - Write code
    - Write tests
    - Run tests
    - Return results
"
```

### 3. Sub-Agent Model Optimization (OBLIGATORY)

**ALWAYS select the optimal model when spawning sub-agents with the Task tool:**

```
┌─────────────────────────────────────────────────────────────────┐
│  SUB-AGENT MODEL SELECTION MATRIX                               │
│                                                                 │
│  The Task tool supports: model="haiku" | "sonnet" | "opus"      │
│                                                                 │
│  ┌─────────────────────────────────────────────────────────────┐
│  │  HAIKU (Fast & Cheap) - Use for 80% of sub-agent tasks      │
│  │  ─────────────────────────────────────────────────────────  │
│  │  ✓ File searches (Glob, Grep patterns)                      │
│  │  ✓ Simple lookups ("find X in codebase")                    │
│  │  ✓ Status checks, health pings                              │
│  │  ✓ Reading config files                                     │
│  │  ✓ Listing files/directories                                │
│  │  ✓ Simple bash commands                                     │
│  │  ✓ Quick context gathering                                  │
│  │  ✓ Formatting/linting tasks                                 │
│  └─────────────────────────────────────────────────────────────┘
│                                                                 │
│  ┌─────────────────────────────────────────────────────────────┐
│  │  SONNET (Balanced) - Default for coding tasks               │
│  │  ─────────────────────────────────────────────────────────  │
│  │  ✓ Standard code implementation                             │
│  │  ✓ Bug fixes with moderate complexity                       │
│  │  ✓ Writing tests                                            │
│  │  ✓ Refactoring existing code                                │
│  │  ✓ Documentation generation                                 │
│  │  ✓ Multi-file edits (up to 5 files)                         │
│  │  ✓ API endpoint implementation                              │
│  │  ✓ Database query writing                                   │
│  └─────────────────────────────────────────────────────────────┘
│                                                                 │
│  ┌─────────────────────────────────────────────────────────────┐
│  │  OPUS (Most Capable) - Reserve for complex reasoning        │
│  │  ─────────────────────────────────────────────────────────  │
│  │  ✓ Architectural decisions                                  │
│  │  ✓ Complex debugging (multi-system issues)                  │
│  │  ✓ Security audits                                          │
│  │  ✓ Performance optimization analysis                        │
│  │  ✓ Code review with deep analysis                           │
│  │  ✓ System design & planning                                 │
│  │  ✓ Migration strategies                                     │
│  │  ✓ Complex algorithm implementation                         │
│  └─────────────────────────────────────────────────────────────┘
└─────────────────────────────────────────────────────────────────┘
```

**Quick Decision Table:**

| Task Type | Model | Example |
|-----------|-------|---------|
| Find files by pattern | `haiku` | "Find all *.ts files in src/" |
| Search for string | `haiku` | "Search for 'TODO' in codebase" |
| Read specific file | `haiku` | "Read the package.json" |
| Explore codebase structure | `haiku` | "What folders exist in frontend/" |
| Simple code fix | `sonnet` | "Fix typo in function name" |
| Add new function | `sonnet` | "Add a utility function for X" |
| Write unit tests | `sonnet` | "Write tests for UserService" |
| Implement feature | `sonnet` | "Add pagination to the API" |
| Architecture review | `opus` | "Review system design for scalability" |
| Debug complex issue | `opus` | "Why does auth fail intermittently" |
| Security audit | `opus` | "Check for vulnerabilities in auth flow" |
| Design new system | `opus` | "Plan multi-tenant architecture" |

**Usage Examples:**

```typescript
// HAIKU - File search (fast, cheap)
Task(subagent_type="Explore", model="haiku",
     prompt="Find all authentication-related files")

// HAIKU - Simple lookup
Task(subagent_type="general-purpose", model="haiku",
     prompt="What's the current Node version in package.json?")

// SONNET - Standard coding (default)
Task(subagent_type="general-purpose", model="sonnet",
     prompt="Implement the createUser endpoint following existing patterns")

// SONNET - Writing tests
Task(subagent_type="general-purpose", model="sonnet",
     prompt="Write unit tests for the billing service")

// OPUS - Architecture decision
Task(subagent_type="Plan", model="opus",
     prompt="Design the migration strategy from REST to GraphQL")

// OPUS - Complex debugging
Task(subagent_type="general-purpose", model="opus",
     prompt="Debug why WebSocket connections drop under load")
```

**Cost Optimization Rules:**

1. **Default to Haiku** for exploration and search tasks
2. **Use Sonnet** for standard development work
3. **Reserve Opus** only when deep reasoning is required
4. **Batch simple tasks** - run multiple Haiku agents in parallel
5. **Never use Opus** for simple file operations

### 4. Workflow Mode Selection

**Choose the right workflow based on task complexity:**

```
QUICK DECISION: Score 2+ = FULL mode
┌────────────────────────────────────────────────┬──────────┐
│ Question                                       │ If Yes   │
├────────────────────────────────────────────────┼──────────┤
│ Will this take multiple sessions?              │ +1       │
│ Does it affect 5+ files?                       │ +1       │
│ Am I making architectural decisions?           │ +1       │
│ Will others need to understand this later?     │ +1       │
└────────────────────────────────────────────────┴──────────┘
```

**LITE Mode (90% of tasks):** Bug fixes, small features, known files
```
rlm_context_query("task") → Read files → Edit → test
Token budget: ~3-5K
```

**FULL Mode (Complex features):** Multi-day work, architectural changes
```
PHASE 1: rlm_shared_context() → rlm_recall() → rlm_context_query(max_tokens=8000)
PHASE 2: rlm_plan() → rlm_decompose() → rlm_remember(type="decision")
PHASE 3: rlm_upload_document() → rlm_store_summary() (if new patterns)
PHASE 4: rlm_inject() → rlm_multi_query() → implement → test
PHASE 5: rlm_remember(type="learning") → rlm_remember(type="context")
Token budget: ~8-15K
```

---

## RLM-Runtime Setup & Commands

### Installation

```bash
# Basic installation
pip install rlm-runtime

# With all features (recommended)
pip install rlm-runtime[all]

# Individual features
pip install rlm-runtime[docker]    # Docker isolation
pip install rlm-runtime[mcp]       # MCP server
pip install rlm-runtime[snipara]   # Snipara integration
pip install rlm-runtime[visualizer] # Execution visualizer
```

### Authentication

```bash
# OAuth (recommended) - stores tokens in ~/.snipara/
snipara-mcp-login

# Verify authentication
snipara-mcp-status

# Alternative: API Key via environment
export SNIPARA_API_KEY="rlm_..."
export SNIPARA_PROJECT_SLUG="vaulbrix"
```

### Project Initialization

```bash
# Initialize RLM-Runtime in project (creates rlm.toml if missing)
rlm init

# Check configuration
rlm config show
```

### CLI Commands

| Command | Description |
|---------|-------------|
| `rlm run "<task>"` | Execute a task with default settings |
| `rlm run --env docker "<task>"` | Execute in Docker isolation |
| `rlm run --env local "<task>"` | Execute locally (no isolation) |
| `rlm run --verbose "<task>"` | Verbose output with full trajectory |
| `rlm run --max-depth 6 "<task>"` | Set max recursion depth |
| `rlm mcp-serve` | Start MCP server for Claude Code |
| `rlm init` | Initialize project configuration |
| `rlm config show` | Show current configuration |

### Example Usage

**Simple task:**
```bash
rlm run --env docker "Write a Python function to calculate Fibonacci numbers with tests"
```

**With Snipara context:**
```bash
rlm run --env docker "
    Query Snipara for tenant provisioning patterns.
    Implement a new tenant creation endpoint following existing conventions.
    Write unit tests.
    Run tests and return results.
"
```

**Complex multi-step task:**
```bash
rlm run --env docker --max-depth 6 --verbose "
    TASK: Add pgvector support to tenant schemas

    STEPS:
    1. Query Snipara for current schema patterns
    2. Design vector column additions
    3. Write migration SQL
    4. Implement embedding generation function
    5. Write integration tests
    6. Execute tests and report results

    CONSTRAINTS:
    - Follow existing naming conventions
    - Maintain RLS policies
    - Document all decisions
"
```

### Python API

```python
from rlm import RLM

# Initialize with Snipara integration
rlm = RLM(
    backend="anthropic",      # or "openai", "litellm"
    model="claude-sonnet-4-20250514",
    environment="docker",     # "docker" or "local"
    max_depth=4,              # Max recursion depth
    max_subcalls=12,          # Max tool calls per step
    token_budget=8000,        # Token limit per query
    verbose=True              # Full trajectory logging
)

# Simple completion
result = rlm.completion("Implement a health check endpoint")

# With context from Snipara
from snipara import SniparaClient

client = SniparaClient(project_slug="vaulbrix")
context = await client.context_query("tenant provisioning", max_tokens=6000)

result = rlm.completion(f"""
    Context: {context}

    Task: Add rate limiting to the tenant API

    Steps:
    1. Analyze existing middleware patterns
    2. Implement rate limiter
    3. Add configuration options
    4. Write tests
    5. Return test results
""")
```

### Configuration (rlm.toml)

```toml
[rlm]
backend = "anthropic"
model = "claude-sonnet-4-20250514"
environment = "docker"
max_depth = 4
max_subcalls = 12
token_budget = 8000
verbose = false

# Docker settings
docker_image = "python:3.11-slim"
docker_cpus = 1.0
docker_memory = "512m"

# Snipara integration (OAuth recommended)
snipara_auth = "oauth"
snipara_project_slug = "vaulbrix"

# Alternative: API Key
# snipara_auth = "api_key"
# snipara_api_key = "${SNIPARA_API_KEY}"
```

### MCP Server for Claude Code

Add to `.claude/settings.json`:
```json
{
  "mcpServers": {
    "rlm": {
      "command": "rlm",
      "args": ["mcp-serve"]
    }
  }
}
```

This enables `mcp__rlm__execute_python` and related tools in Claude Code.

### Available MCP Tools (via RLM-Runtime)

| Tool | Description |
|------|-------------|
| `mcp__rlm__execute_python` | Execute Python in sandboxed REPL |
| `mcp__rlm__get_repl_context` | Get current REPL state |
| `mcp__rlm__set_repl_context` | Set variable in REPL context |
| `mcp__rlm__clear_repl_context` | Clear REPL state |
| `mcp__rlm__rlm_agent_run` | Start autonomous agent task |
| `mcp__rlm__rlm_agent_status` | Check agent task status |
| `mcp__rlm__rlm_agent_cancel` | Cancel running agent |

### Best Practices

1. **Always use Docker environment** for untrusted or generated code
2. **Set appropriate max_depth** (4 for simple, 6+ for complex)
3. **Use verbose mode** for debugging and learning
4. **Combine with Snipara** for context-aware code generation
5. **Store results** using `rlm_remember` after successful tasks

---

## Tech Stack

| Component | Technology |
|-----------|------------|
| Database | PostgreSQL 17 + pgvector |
| BaaS Platform | Supabase (fork) - Auth, REST, Realtime, Storage |
| Context Engine | Snipara (RELP, Context Optimization, Agent Memory) |
| Connection Pooler | Pgcat / Supavisor |
| Reverse Proxy | Caddy (TLS auto) |
| Control Plane | Hono/Bun or Fastify |
| Infra | Exoscale CH-GVA-2 (Geneva) |
| Object Storage | Exoscale SOS (S3-compatible) |

## Architecture

```
USERS (app.vaultbrix.com / API)
         │
         ▼
┌─────────────────────────┐
│  TRAEFIK / CADDY        │
│  (Reverse Proxy + TLS)  │
└───────────┬─────────────┘
            ▼
┌─────────────────────────────────────────┐
│           CONTROL PLANE                 │
│  GoTrue (Auth) | PostgREST | Realtime   │
│  Storage (S3)  | Edge Functions         │
└───────────────────┬─────────────────────┘
                    ▼
┌─────────────────────────────────────────┐
│            DATA PLANE                   │
│  Pgcat/Supavisor → PostgreSQL 17        │
│  (pgvector, pg_cron, pg_graphql, etc.)  │
└───────────────────┬─────────────────────┘
                    ▼
┌─────────────────────────────────────────┐
│      SNIPARA CONTEXT ENGINE             │
│  RELP Engine | Context Optimizer        │
│  Anti-Hallucination | Agent Memory      │
│  MCP Server (Claude Code, Cursor)       │
└─────────────────────────────────────────┘
```

## Multi-Tenant Strategy

Schema-based isolation:
```
PostgreSQL Instance
├── public              (system schema)
├── tenant_abc123       (client A)
├── tenant_def456       (client B)
└── _vaultbrix          (internal schema)
    ├── tenants         (project registry)
    ├── usage_logs      (metrics)
    └── snipara_memory  (shared agent memory)
```

## Key APIs

### Control Plane
```
/api/v1/projects
├── POST   /              → Create new project/tenant
├── GET    /              → List projects
├── GET    /:id           → Project details
├── DELETE /:id           → Delete project
├── POST   /:id/pause     → Pause project
└── POST   /:id/resume    → Resume project
```

## Snipara Integration

Each Vaultbrix tenant gets:
- Auto-provisioned Snipara project
- MCP endpoint for Claude Code / Cursor
- Schema introspection (tables, columns, FK, indexes, stats)
- Context optimization (500K → 5-15K tokens)
- Anti-hallucination layer (source-tagged facts)
- Agent Memory (persistent conventions)

## Snipara Project Info

- **Slug:** vaulbrix
- **Project ID:** cmle2hwjd0001fftaho4xx29o
- **MCP Endpoint:** https://api.snipara.com/mcp/vaulbrix

## Available Snipara Tools

| Category | Tool | Use Case |
|----------|------|----------|
| **Primary** | `rlm_context_query` | Full documentation query |
| **Primary** | `rlm_ask` | Quick query, predictable tokens |
| **Primary** | `rlm_search` | Regex pattern search |
| **Recursive** | `rlm_decompose` | Break complex queries into sub-queries |
| **Recursive** | `rlm_plan` | Generate execution plan |
| **Recursive** | `rlm_multi_query` | Batch queries in parallel |
| **Memory** | `rlm_remember` | Store decisions, learnings, context |
| **Memory** | `rlm_recall` | Retrieve relevant memories |
| **Memory** | `rlm_memories` | List all stored memories |
| **Documents** | `rlm_upload_document` | Upload feature doc for indexing |
| **Documents** | `rlm_store_summary` | Store implementation summary |
| **Utility** | `rlm_stats` | Project statistics |
| **Utility** | `rlm_sections` | Browse doc structure |
| **Utility** | `rlm_inject` | Inject context into session |

## Pricing Tiers

> **Key messaging:** "All AI features are governed through our MCP server to ensure safety, auditability, and zero-hallucination guarantees."

### MCP Positioning

MCP is the **official AI entry point** for Vaultbrix. It's an enterprise feature by nature but must be present from Free tier (limited & governed) to maintain product coherence.

**Terminology:**
- ❌ "AI context requests" → ✅ **Agent Context Operations** (via MCP)
- ❌ "Agent Memory entries" → ✅ **Persistent Agent Memory Slots**

### Plans

| Plan | Price | Databases | Storage | Agent Context Ops | Memory Slots | Key Features |
|------|-------|-----------|---------|-------------------|--------------|--------------|
| **Free** | €0 | 1 | 500 MB | 50/mo | 20 | MCP read-only, daily backups |
| **Starter** | €39/mo | 2 | 5 GB | 2,000/mo | 200 | MCP full (with confirmations), PITR 7d |
| **Pro** | €79/mo | 5 | 20 GB | 10,000/mo | 1,000 | MCP autonomous, branching, custom domains, PITR 14d |
| **Business** | €149/mo | 10 | 100 GB | 50,000/mo | Unlimited | MCP policy controls, audit logs, SSO, PITR 30d |
| **Enterprise** | From €499/mo | Unlimited | Custom | Unlimited | Unlimited | Dedicated infra, BYOK, SLA |

### Enterprise Pricing Tiers

| Tier | Price | vCPU | RAM | Storage | Support | SLA |
|------|-------|------|-----|---------|---------|-----|
| **Enterprise+** | €499/mo | 4 | 16 GB | 500 GB NVMe | Priority email | 99.9% |
| **Enterprise+ Pro** | €799/mo | 8 | 32 GB | 1 TB NVMe | Dedicated CSM | 99.95% |
| **Enterprise+ Max** | €1,299/mo | 16 | 64 GB | 2 TB NVMe | 24/7 phone + Slack | 99.99% |
| **Self-Hosted** | On-demand | Your infra | Your infra | Your infra | Email + docs | N/A |

**All Enterprise tiers include:**
- Unlimited databases & projects
- Unlimited Agent Context Operations
- Unlimited Memory Slots
- Dedicated infrastructure (Swiss data center)
- BYOK (Bring Your Own Key) encryption
- SSO (SAML/OIDC)
- Audit logs & compliance reports
- Custom domain SSL
- Database branching
- PITR up to 90 days

### Self-Hosted Licensing

For organizations requiring on-premises or private cloud deployment.

#### Annual Subscription Model

| License | Annual Price | Monthly Equiv. | Includes |
|---------|-------------|----------------|----------|
| **Self-Hosted Starter** | €2,999/yr | ~€250/mo | Core platform, email support, 1yr updates |
| **Self-Hosted Pro** | €7,999/yr | ~€667/mo | + MCP server, Snipara, priority support |
| **Self-Hosted Enterprise** | €14,999/yr | ~€1,250/mo | + Dedicated CSM, SLA, compliance docs |

#### Perpetual License + Maintenance

| License | One-Time | Annual Maintenance (20%) | Year 1 Total |
|---------|----------|-------------------------|--------------|
| **Starter** | €9,999 | €2,000/yr | €11,999 |
| **Pro** | €24,999 | €5,000/yr | €29,999 |
| **Enterprise** | €49,999 | €10,000/yr | €59,999 |

#### What's Included

**All Self-Hosted licenses:**
- Source access for core components
- Update & security patch access
- Deployment documentation
- Basic onboarding support

**Pro adds:** Full MCP server, Snipara context engine, priority email support (24h)

**Enterprise adds:** Dedicated CSM, 99.9% SLA commitment, SOC 2/GDPR/LPD compliance docs, quarterly security reviews

### Plan Details

#### 🧪 Free — MCP Discovery Tier
- 1 database, 500 MB storage
- MCP access (read-only, safe ops only)
- 50 Agent Context Operations / month
- 20 Persistent Agent Memory slots
- Daily backups
- ❌ Autonomous migrations, ❌ Branching

**Objective:** Test MCP, connect Cursor/Claude, see value without risk.

#### 🚀 Starter — MCP for Builders (€39/mo)
- 1-2 databases, 5 GB storage
- MCP full access (with confirmations)
- 2,000 Agent Context Ops / month
- 200 Memory slots
- PITR 7 days
- Supabase compatible

#### 💼 Pro — Agent-Driven Production (€79/mo)
- 3-5 databases, 20 GB storage
- MCP autonomous mode
- 10,000 Agent Context Ops / month
- 1,000 Memory slots
- Database branching
- Custom domains
- PITR 14 days

#### 🏢 Business (€149/mo)
- 10 databases, 100 GB storage
- 50,000 Agent Context Ops / month
- Unlimited memory slots
- MCP policy controls
- Audit logs
- SSO
- PITR 30 days

#### 🛡️ Enterprise (From €499/mo)
- **Enterprise+ (€499/mo):** 4 vCPU, 16 GB RAM, 500 GB NVMe, 99.9% SLA
- **Enterprise+ Pro (€799/mo):** 8 vCPU, 32 GB RAM, 1 TB NVMe, dedicated CSM, 99.95% SLA
- **Enterprise+ Max (€1,299/mo):** 16 vCPU, 64 GB RAM, 2 TB NVMe, 24/7 support, 99.99% SLA
- **Self-Hosted:** Contact sales for on-premises licensing
- All tiers: Dedicated Swiss infrastructure, BYOK, SSO, audit logs, unlimited databases

### Quota Micro-Copy

**Agent Context Operations:**
> "Each operation allows an AI agent to understand part of your schema or data context through the MCP server."

**Persistent Agent Memory Slots:**
> "Memory slots store long-term knowledge used by AI agents (schemas, decisions, migrations)."

## Environment Variables

### Quick Reference

| File | Purpose |
|------|---------|
| `frontend/.env.local` | Local frontend development |
| `frontend/.env` | Frontend production (Docker) |
| `control-plane/.env` | Control plane API |
| `.env` (root) | Shared/reference values |

### Secret Rotation

Use the rotation script for internal secrets:
```bash
./scripts/rotate-secrets.sh              # Dry run (preview)
./scripts/rotate-secrets.sh --apply      # Apply locally
./scripts/rotate-secrets.sh --apply --deploy  # Apply + deploy to VPS
```

**Rotatable (internal):** `NEXTAUTH_SECRET`, `AUTH_SECRET`, `FRONTEND_SECRET`, `JWT_SECRET`, `SERVICE_API_KEYS`

**NOT rotatable (external):** OAuth credentials, Resend, Stripe, Snipara API keys

---

### Frontend Environment Variables

#### Required

| Variable | Example | Description |
|----------|---------|-------------|
| `NEXTAUTH_URL` | `http://localhost:3000` | NextAuth callback base URL |
| `NEXTAUTH_SECRET` | `openssl rand -base64 32` | NextAuth v4 signing secret |
| `AUTH_SECRET` | `openssl rand -base64 32` | NextAuth v5 signing secret (same as above) |
| `FRONTEND_SECRET` | `openssl rand -hex 32` | Shared secret with control-plane for token exchange |

#### Application URLs

| Variable | Example | Description |
|----------|---------|-------------|
| `NEXT_PUBLIC_APP_URL` | `http://localhost:3000` | Frontend base URL |
| `NEXT_PUBLIC_API_URL` | `http://localhost:4100` | Control plane API URL |
| `NEXT_PUBLIC_SITE_URL` | `https://vaultbrix.com` | Canonical site URL (SEO) |

#### OAuth Providers (External - Do Not Rotate)

| Variable | Source | Description |
|----------|--------|-------------|
| `GITHUB_ID` | GitHub OAuth App | GitHub OAuth App ID |
| `GITHUB_SECRET` | GitHub OAuth App | GitHub OAuth secret |
| `GITHUB_LINK_ID` | GitHub OAuth App | Separate app for account linking (optional) |
| `GITHUB_LINK_SECRET` | GitHub OAuth App | Account linking secret |
| `GOOGLE_CLIENT_ID` | Google Cloud Console | Google OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | Google Cloud Console | Google OAuth secret |

#### Email (External - Do Not Rotate)

| Variable | Example | Description |
|----------|---------|-------------|
| `RESEND_API_KEY` | `re_...` | Resend API key for magic links |
| `EMAIL_FROM` | `Vaultbrix <noreply@starbox-group.com>` | Email sender address |

#### Database

| Variable | Example | Description |
|----------|---------|-------------|
| `AUTH_DATABASE_URL` | `postgresql://...` | Database for NextAuth magic link tokens |

#### Supabase/Vaultbrix Client

| Variable | Example | Description |
|----------|---------|-------------|
| `NEXT_PUBLIC_SUPABASE_URL` | `http://localhost:54321` | Supabase instance URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | JWT token | Supabase anonymous key |
| `NEXT_PUBLIC_VAULTBRIX_URL` | `https://db.vaultbrix.com` | Vaultbrix DB URL |
| `NEXT_PUBLIC_VAULTBRIX_ANON_KEY` | JWT token | Vaultbrix anonymous key |
| `VAULTBRIX_SERVICE_ROLE_KEY` | JWT token | Service role key (server-side only) |

#### Docker/Production

| Variable | Default | Description |
|----------|---------|-------------|
| `AUTH_TRUST_HOST` | `true` | Trust host for redirects in Docker |
| `PORT` | `3001` | Server port |
| `HOSTNAME` | `0.0.0.0` | Server hostname |

---

### Control Plane Environment Variables

#### Required

| Variable | Example | Description |
|----------|---------|-------------|
| `DATABASE_URL` | `postgresql://postgres:password@localhost:5432/postgres` | PostgreSQL connection string |
| `JWT_SECRET` | `openssl rand -base64 64` | JWT signing secret (min 64 chars) |
| `FRONTEND_SECRET` | `openssl rand -hex 32` | Must match frontend's `FRONTEND_SECRET` |

#### Server Configuration

| Variable | Default | Description |
|----------|---------|-------------|
| `NODE_ENV` | `development` | Environment (development/production/test) |
| `PORT` | `4100` | API server port |
| `LOG_LEVEL` | `debug` | Logging level (trace/debug/info/warn/error/fatal) |

#### JWT Configuration

| Variable | Default | Description |
|----------|---------|-------------|
| `JWT_SECRET` | (required) | JWT signing secret |
| `JWT_ISSUER` | `vaultbrix` | JWT issuer claim |
| `JWT_AUDIENCE` | `vaultbrix-api` | JWT audience claim |
| `JWT_EXPIRY` | `1h` | JWT expiration time |

#### Service Authentication

| Variable | Example | Description |
|----------|---------|-------------|
| `SERVICE_API_KEYS` | `key1,key2` | Comma-separated service API keys |
| `MCP_API_KEYS` | `key1,key2` | Alternative var for MCP service keys |

#### CORS

| Variable | Example | Description |
|----------|---------|-------------|
| `CORS_ORIGINS` | `http://localhost:3000,http://localhost:3001` | Allowed CORS origins |

#### Stripe (External - Do Not Rotate)

| Variable | Example | Description |
|----------|---------|-------------|
| `STRIPE_SECRET_KEY` | `sk_test_...` | Stripe API secret key |
| `STRIPE_WEBHOOK_SECRET` | `whsec_...` | Stripe webhook signing secret |
| `STRIPE_PRO_PRICE_ID` | `price_...` | Pro tier price ID |
| `STRIPE_ENTERPRISE_PRICE_ID` | `price_...` | Enterprise tier price ID |

#### Snipara (External - Do Not Rotate)

| Variable | Example | Description |
|----------|---------|-------------|
| `SNIPARA_API_KEY` | `rlm_...` | Snipara API key |
| `SNIPARA_PROJECT_SLUG` | `vaulbrix` | Snipara project slug |

#### Infrastructure

| Variable | Example | Description |
|----------|---------|-------------|
| `VAULTBRIX_DOMAIN` | `vaultbrix.io` | Base domain for custom domains |
| `CADDY_ADMIN_URL` | `http://vaultbrix-caddy:2019` | Caddy reverse proxy admin API |
| `FUNCTIONS_BASE_URL` | `http://edge-functions:9000` | Edge Functions base URL |

#### Monitoring (External - Do Not Rotate)

| Variable | Example | Description |
|----------|---------|-------------|
| `SENTRY_DSN` | `https://xxx@sentry.io/xxx` | Sentry error tracking endpoint |

#### Database (Supabase Stack)

| Variable | Example | Description |
|----------|---------|-------------|
| `POSTGRES_PASSWORD` | `openssl rand -base64 32` | PostgreSQL superuser password |
| `REDIS_URL` | `redis://localhost:6379` | Redis URL for rate limiting (optional) |

---

### Supabase Stack Variables

These are used by the full Supabase Docker stack:

| Variable | Description |
|----------|-------------|
| `POSTGRES_PASSWORD` | Database superuser password |
| `JWT_SECRET` | JWT signing secret (shared across services) |
| `ANON_KEY` | Anonymous JWT key (derived from JWT_SECRET) |
| `SERVICE_ROLE_KEY` | Service role JWT key (derived from JWT_SECRET) |
| `SITE_URL` | Frontend site URL |
| `API_EXTERNAL_URL` | External API URL |
| `POSTGRES_HOST` | Database host |
| `POSTGRES_PORT` | Database port |
| `POSTGRES_DB` | Database name |

#### S3/Storage

| Variable | Description |
|----------|-------------|
| `GLOBAL_S3_BUCKET` | S3 bucket name |
| `AWS_ACCESS_KEY_ID` | S3 access key |
| `AWS_SECRET_ACCESS_KEY` | S3 secret key |
| `S3_REGION` | S3 region |

---

### Generation Commands

```bash
# NextAuth secrets (32 bytes base64)
openssl rand -base64 32

# JWT secrets (64 bytes base64)
openssl rand -base64 64

# Hex secrets (32 bytes)
openssl rand -hex 32

# Supabase JWT keys (requires jwt-cli or online generator)
# Use supabase/docker/utils/generate-keys.sh
```

---

### Environment Variable Categories

| Category | Rotatable | Source |
|----------|-----------|--------|
| Auth secrets | ✅ Yes | Generated locally |
| JWT secrets | ✅ Yes | Generated locally |
| Service keys | ✅ Yes | Generated locally |
| OAuth credentials | ❌ No | GitHub/Google console |
| Email API keys | ❌ No | Resend dashboard |
| Stripe keys | ❌ No | Stripe dashboard |
| Snipara keys | ❌ No | Snipara dashboard |
| Sentry DSN | ❌ No | Sentry dashboard |

## Brand Assets

### Logo & Icon

The VaultBrix brand uses a shield icon (keyhole + Swiss cross) representing Swiss data security.

**Asset Locations:** `frontend/public/brand/`
- `icons/icon-master.png` - Shield icon (primary)
- `logo/vaultbrix-logo-full.png` - Full logo with text
- `logo/vaultbrix-logo.svg` - SVG for dark backgrounds
- `favicon/favicon.ico` - Multi-size favicon

**Root copies:** `frontend/public/` (favicon.ico, icon.svg, apple-touch-icon.png, og-image.png)

### Brand Colors

| Color | Hex | Usage |
|-------|-----|-------|
| Swiss Red | `#dc2626` | Logo accent, "Brix", CTAs |
| Emerald | `#10b981` | Primary buttons, success |
| Slate 950 | `#020617` | Page backgrounds |

### Icon System (lucide-react)

```tsx
import { Flag, Brain, Zap, Lock, Bot, GitBranch, Clock, ShieldCheck, Globe } from "lucide-react";
```

| Icon | Color | Usage |
|------|-------|-------|
| Flag | `text-red-400` | Swiss references |
| Brain | `text-blue-400` | AI/Snipara features |
| Zap | `text-yellow-400` | Performance |
| Bot | `text-emerald-400` | MCP/AI agents |

### Logo Usage

```tsx
import Image from "next/image";

// Navigation (32x32)
<Image src="/brand/icons/icon-master.png" alt="Vaultbrix" width={32} height={32} className="rounded" />

// Footer (24x24)
<Image src="/brand/icons/icon-master.png" alt="Vaultbrix" width={24} height={24} className="rounded" />
```

### Regenerate Assets

```bash
cd scripts && npm install
node process-logo.mjs      # Crop, extract, resize
node generate-ico-svg.mjs  # ICO and SVG
```

## Code Conventions

- Use TypeScript for Control Plane
- SQL migrations for all DDL changes
- RLS (Row Level Security) enabled on all tenant tables
- All tenant schemas prefixed with `tenant_`
- Internal schemas prefixed with `_vaultbrix`

### Frontend API Hooks Pattern

All tenant-scoped API calls in `frontend/src/hooks/useApi.ts` **MUST** check for tenant context before making requests. This prevents 400 errors when no project is selected.

**Pattern:**
```typescript
const fetchData = useCallback(async () => {
  // REQUIRED: Skip API call if no project is selected
  if (!api.hasTenant()) {
    return;
  }

  setLoading(true);
  setError(null);
  try {
    const result = await api.someEndpoint.fetch();
    setData(result);
  } catch (err) {
    setError(err instanceof APIError ? err.message : 'Failed to fetch');
  } finally {
    setLoading(false);
  }
}, []);
```

**Why this matters:**
- Control plane middleware (`control-plane/src/middleware/auth.ts:tenantMiddleware`) returns 400 "Tenant ID required" when `X-Tenant-ID` header is missing
- Dashboard pages load before a project is selected, triggering API calls
- Without the guard, console shows errors like: `POST /api/v1/database/refresh-schema 400 (Bad Request)`

**Functions requiring tenant check:**
- `fetchTables`, `fetchBuckets`, `fetchFunctions`, `refreshSchema`
- All database operations in `useApi.ts`
- Any endpoint under `/api/v1/database/*`, `/api/v1/storage/*`, `/api/v1/functions/*`

## Project Structure

```
control-plane/
├── src/
│   ├── index.ts              # Entry point (Hono/Fastify)
│   ├── routes/
│   │   ├── projects.ts       # CRUD projects
│   │   ├── auth.ts           # Admin auth
│   │   └── billing.ts        # Stripe integration
│   ├── services/
│   │   ├── provisioner.ts    # Schema creation/deletion
│   │   ├── dns.ts            # Subdomain management
│   │   └── monitor.ts        # Health checks
│   ├── db/
│   │   ├── migrations/       # SQL migrations
│   │   └── queries.ts        # SQL queries
│   └── middleware/
│       ├── auth.ts
│       └── rateLimit.ts
├── Dockerfile
├── docker-compose.yml
└── package.json
```

## POC Targets

| Metric | Target |
|--------|--------|
| Tenant provisioning | < 10 seconds |
| API latency (p95) | < 100ms |
| Snipara compression ratio | > 90% |
| Schema sync to Snipara | < 30 seconds |
| MCP response time | < 3 seconds |
| Uptime | 99.5% |
| Monthly infra cost | < 200 CHF |

## Commands

```bash
# Deploy Supabase
docker compose up -d

# Verify pgvector
docker compose exec db psql -U postgres -c "CREATE EXTENSION IF NOT EXISTS vector;"

# Check services
docker compose ps

# Run RLM-Runtime
rlm run --env docker "<task>"
```

## Security Notes

- Data residency: Switzerland only
- GDPR & LPD compliant
- All JWT secrets must be generated with `openssl rand -base64 64`
- Never commit `.env` files with secrets
- **NEVER include actual secret values in documentation** - always use placeholders like `<from Stripe Dashboard>`
- GitGuardian monitors all commits for leaked secrets

### SOC 2 Compliance

Vaultbrix is working toward SOC 2 Type II certification. Key compliance documents:

| Document | Purpose |
|----------|---------|
| [docs/SOC2_COMPLIANCE.md](docs/SOC2_COMPLIANCE.md) | Full compliance tracker |
| [docs/ENVIRONMENTS.md](docs/ENVIRONMENTS.md) | Environment separation (CC6.1) |
| [docs/INCIDENT_RESPONSE.md](docs/INCIDENT_RESPONSE.md) | Incident handling (CC7.4) |
| [docs/SECURITY_AUDIT.md](docs/SECURITY_AUDIT.md) | Technical security audit |
| [scripts/test-backup-restore.sh](scripts/test-backup-restore.sh) | Recovery testing (CC7.5) |

**Branch Protection (CC8.1):** PRs to `main` require 1 approval + CI pass.

> **Note:** Repository owner (alopez3006) can bypass branch protection rules for direct pushes to `main`.
> When pushing directly, you'll see this warning (which is expected):
> ```
> remote: Bypassed rule violations for refs/heads/main:
> remote: - Changes must be made through a pull request.
> remote: - Required status check "ci / lint-and-test" is expected.
> ```
> This bypass is intentional for rapid iteration during development. For production deployments, always use PRs.

### Pre-Commit Hook for Secret Detection

Install and configure secret scanning before commits:

```bash
# Install secretlint
npm install -g secretlint @secretlint/secretlint-rule-preset-recommend

# Create config file
cat > .secretlintrc.json << 'EOF'
{
  "rules": [
    {
      "id": "@secretlint/secretlint-rule-preset-recommend"
    }
  ]
}
EOF

# Add to .husky/pre-commit (if using Husky)
npx husky add .husky/pre-commit "npx secretlint '**/*'"

# Or add to .git/hooks/pre-commit manually
cat > .git/hooks/pre-commit << 'EOF'
#!/bin/sh
npx secretlint "**/*" --secretlintignore .gitignore
if [ $? -ne 0 ]; then
  echo "Secret detected! Commit blocked."
  exit 1
fi
EOF
chmod +x .git/hooks/pre-commit
```

**Patterns detected:**
- AWS keys, Stripe keys, GitHub tokens
- Private keys, certificates
- Database connection strings with passwords
- API keys matching common patterns (`sk_live_`, `whsec_`, etc.)

---

## Migration Feature - Troubleshooting

The Vaultbrix Migration feature allows importing databases from Supabase, Neon, PlanetScale, AWS RDS, Railway, Render, Heroku, and generic PostgreSQL/MySQL.

### Vaultbrix VPS IP Address

When configuring network restrictions on source databases, whitelist:

| Region | IP Address | CIDR |
|--------|------------|------|
| Switzerland (ch-gva-2) | `84.234.19.42` | `84.234.19.42/32` |

### Common Migration Errors

| Error | Cause | Solution |
|-------|-------|----------|
| **Connection failed** | Firewall/network restrictions | Whitelist Vaultbrix IP in source DB |
| **Authentication failed** | Wrong credentials | Verify username/password, URL-encode special chars |
| **SSL connection error** | Missing SSL config | Add `?sslmode=require` to connection string |
| **Database not found** | Wrong database name | Check exact name in provider dashboard |
| **Invalid connection string** | Format error | Use correct format for provider |

### Provider-Specific Guidance

**Supabase:**
- Network Restrictions: Dashboard → Project Settings → Database → Network Restrictions
- Use **database password**, not API key
- Pooler port: `6543`, Direct port: `5432`
- Format: `postgresql://postgres.[ref]:[password]@aws-0-[region].pooler.supabase.com:6543/postgres`

**Neon:**
- IP Allow: Console → Project → Settings → IP Allow
- SSL required by default
- Format: `postgresql://[user]:[password]@[endpoint].neon.tech/[database]?sslmode=require`

**AWS RDS:**
- Security Group: Add inbound rule for `84.234.19.42/32` on port 5432
- Format: `postgresql://[user]:[password]@[instance].rds.amazonaws.com:5432/[database]`

**Railway:**
- Enable Public Networking in database settings
- Format: `postgresql://postgres:[password]@[host].railway.app:5432/railway`

**Render:**
- Access Control: Add IP `84.234.19.42`
- Format: `postgresql://[user]:[password]@[host].render.com/[database]`

**Self-Hosted PostgreSQL:**
```bash
# pg_hba.conf
host all all 84.234.19.42/32 scram-sha-256

# Firewall
sudo ufw allow from 84.234.19.42 to any port 5432
```

### URL-Encoding Special Characters

If password contains special characters:

| Character | Encoded |
|-----------|---------|
| `@` | `%40` |
| `:` | `%3A` |
| `/` | `%2F` |
| `#` | `%23` |
| `%` | `%25` |
| `&` | `%26` |
| `=` | `%3D` |
| `+` | `%2B` |
| ` ` (space) | `%20` |

**Example:** Password `P@ss:word/123` → `P%40ss%3Aword%2F123`

### Full Troubleshooting Guide

See [docs/migrations/MIGRATION_TROUBLESHOOTING.md](docs/migrations/MIGRATION_TROUBLESHOOTING.md) for comprehensive troubleshooting.
