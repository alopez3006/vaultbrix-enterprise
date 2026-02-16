# POC Technique — European AI-Native Database Platform

## Nom: **Vaultbrix** — vaultbrix.com
**Auteur:** Starbox Group GmbH / Alejandro  
**Date:** Février 2026  
**Stack:** Fork Supabase + pgvector + Snipara Context Engineering + Infra Suisse  
**Objectif POC:** Déployer un Supabase multi-tenant fonctionnel sur infra européenne en 4 semaines  
**Domaine principal:** vaultbrix.com | **Infra endpoints:** *.vaultbrix.com (Swiss hosting)

---

## Vision produit

Vaultbrix est le premier DBaaS européen **AI-native** — pas au sens "on a collé un chatbot sur une base de données", mais au sens fondamental : **chaque projet vient avec une couche d'ingénierie de contexte (Snipara) qui permet à n'importe quel LLM de comprendre nativement le schema, les données et les conventions du projet du client.**

Le problème que ça résout : un dev qui utilise un DBaaS classique et veut que Claude ou GPT travaille avec ses données doit manuellement assembler le contexte — copier-coller des schemas, des exemples de rows, de la doc. C'est du bricolage, c'est lent, et ça produit des hallucinations.

Vaultbrix + Snipara = le LLM comprend ta base sans effort.

---

## Architecture cible du POC

```
┌─────────────────────────────────────────────────────────┐
│                    UTILISATEURS                         │
│            localhost:3000 (Dashboard)                   │
│            localhost:8000 (API)                          │
└─────────────┬───────────────────────────┬───────────────┘
              │                           │
              ▼                           ▼
┌─────────────────────┐    ┌──────────────────────────────┐
│   (Pas de reverse   │    │     DASHBOARD CUSTOM         │
│    proxy en local — │    │     (Fork Supabase Studio)   │
│    accès direct)    │    │                              │
│                     │    │                              │
│   CADDY ajouté à   │    │                              │
│   la migration prod │    │                              │
└─────────┬───────────┘    └──────────────────────────────┘
          │
          ▼
┌─────────────────────────────────────────────────────────┐
│                   CONTROL PLANE                         │
│  ┌──────────┐  ┌───────────┐  ┌──────────────────────┐ │
│  │ Auth     │  │ PostgREST │  │ Realtime             │ │
│  │ (GoTrue) │  │ (REST API)│  │ (WebSocket)          │ │
│  └──────────┘  └───────────┘  └──────────────────────┘ │
│  ┌──────────┐  ┌───────────┐  ┌──────────────────────┐ │
│  │ Storage  │  │ Edge      │  │ pg_graphql           │ │
│  │ (S3)     │  │ Functions │  │ (GraphQL API)        │ │
│  └──────────┘  └───────────┘  └──────────────────────┘ │
└─────────────────────┬───────────────────────────────────┘
                      │
                      ▼
┌─────────────────────────────────────────────────────────┐
│                   DATA PLANE                            │
│  ┌──────────────┐  ┌─────────────────────────────────┐ │
│  │  Pgcat /     │  │  PostgreSQL 17                   │ │
│  │  Supavisor   │  │  + pgvector (AI embeddings)      │ │
│  │  (Pooler)    │  │  + pg_cron (jobs)                │ │
│  │              │  │  + pg_graphql                     │ │
│  └──────┬───────┘  │  + pg_stat_statements            │ │
│         │          │  + pgsodium (encryption)          │ │
│         └─────────►│                                   │ │
│                    └──────────────┬──────────────────┘ │
└──────────────────────────────────┼──────────────────────┘
                                   │
                                   ▼
┌─────────────────────────────────────────────────────────┐
│              SNIPARA CONTEXT ENGINE                     │
│                                                         │
│  ┌─────────────┐  ┌────────────────┐  ┌──────────────┐ │
│  │ RELP Engine │  │ Context        │  │ Agent        │ │
│  │ (Recursive  │  │ Optimizer      │  │ Memory       │ │
│  │  Language   │  │ (500K → 5-15K  │  │ (Persistent  │ │
│  │  Processing)│  │  tokens)       │  │  conventions)│ │
│  └─────────────┘  └────────────────┘  └──────────────┘ │
│  ┌─────────────────────────────────┐  ┌──────────────┐ │
│  │ Anti-Hallucination Layer        │  │ MCP Server   │ │
│  │ (Source-grounded citations)     │  │ (Claude Code │ │
│  │                                 │  │  Cursor etc.)│ │
│  └─────────────────────────────────┘  └──────────────┘ │
└─────────────────────────────────────────────────────────┘
                      │
                      ▼
┌─────────────────────────────────────────────────────────┐
│              INFRA — DEV LOCAL → PROD SUISSE            │
│                                                         │
│  DEV:  Docker Desktop (Mac M3 Max)                      │
│        Volumes locaux pour PostgreSQL + Storage          │
│                                                         │
│  PROD (migration future):                               │
│        Exoscale (Genève) / Infomaniak (Genève)          │
│        Kubernetes managé ou VMs dédiées                  │
│        Object Storage S3-compatible                      │
│        Caddy (reverse proxy + TLS auto)                  │
└─────────────────────────────────────────────────────────┘
```

---

## Phase 1 — Semaine 1 : Supabase self-hosted en local (Docker)

### Objectif
Un Supabase fonctionnel qui tourne en local sur Docker Desktop (Mac M3 Max), prêt à être migré sur infra suisse quand le produit est mature.

### Stratégie
On développe tout en local d'abord. Pas de VM, pas de provider, pas de DNS. Quand l'app est stable et testée, on migre sur Exoscale/Infomaniak en changeant les variables d'environnement — l'architecture Docker Compose reste identique.

### Étapes

#### 1.1 Prérequis locaux

```bash
# Docker Desktop déjà installé sur Mac M3 Max
# Vérifier que Docker tourne
docker --version
docker compose version

# Allouer suffisamment de ressources dans Docker Desktop:
# Settings → Resources → CPUs: 4, Memory: 8GB minimum
```

#### 1.2 Déployer Supabase self-hosted

```bash
# Créer le workspace du projet
mkdir -p ~/projects/vaultbrix && cd ~/projects/vaultbrix

# Cloner le repo Supabase
git clone --depth 1 https://github.com/supabase/supabase.git
cd supabase/docker

# Copier et configurer les variables d'environnement
cp .env.example .env
```

**Fichier `.env` — Configuration locale :**

```env
############
# Secrets — GÉNÉRER DES VALEURS UNIQUES
############
POSTGRES_PASSWORD=<générer: openssl rand -base64 32>
JWT_SECRET=<générer: openssl rand -base64 64>
ANON_KEY=<générer via jwt.io avec JWT_SECRET, role=anon>
SERVICE_ROLE_KEY=<générer via jwt.io avec JWT_SECRET, role=service_role>
DASHBOARD_USERNAME=admin
DASHBOARD_PASSWORD=<mot de passe fort>

############
# URLs — Tout en localhost pour le dev
############
SITE_URL=http://localhost:3000
API_EXTERNAL_URL=http://localhost:8000
SUPABASE_PUBLIC_URL=http://localhost:8000

############
# Database
############
POSTGRES_HOST=db
POSTGRES_DB=postgres
POSTGRES_PORT=5432

############
# Stockage — Local (pas de S3 pour le dev)
############
STORAGE_BACKEND=file
FILE_STORAGE_BACKEND_PATH=/var/lib/storage
```

```bash
# Lancer Supabase
docker compose up -d

# Vérifier que tout tourne
docker compose ps

# Tester l'API
curl -s http://localhost:8000/rest/v1/ -H "apikey: YOUR_ANON_KEY"
```

#### 1.3 Accès local

| Service | URL locale | Port |
|---|---|---|
| Dashboard (Studio) | http://localhost:3000 | 3000 |
| API REST (PostgREST) | http://localhost:8000 | 8000 |
| Auth (GoTrue) | http://localhost:9999 | 9999 |
| Realtime | ws://localhost:4000 | 4000 |
| PostgreSQL direct | localhost:5432 | 5432 |

Pas besoin de Caddy ni de TLS en local — on accède directement via localhost.

#### 1.4 Ajouter pgvector

```bash
# L'image supabase/postgres inclut déjà pgvector
# Vérifier dans psql:
docker compose exec db psql -U postgres -c "CREATE EXTENSION IF NOT EXISTS vector;"
docker compose exec db psql -U postgres -c "SELECT extversion FROM pg_extension WHERE extname = 'vector';"
```

#### 1.5 Persistance des données

```bash
# Les données PostgreSQL sont persistées via Docker volumes
# Vérifier:
docker volume ls | grep supabase

# Pour un reset complet (attention, détruit les données):
# docker compose down -v
```

### Livrable Semaine 1
- [ ] Supabase Dashboard accessible sur `localhost:3000`
- [ ] API REST fonctionnelle sur `localhost:8000`
- [ ] Auth (signup/login) fonctionnel
- [ ] CRUD via PostgREST testé
- [ ] pgvector installé et fonctionnel
- [ ] Données persistées entre redémarrages Docker
- [ ] Documentation des variables à changer pour la migration prod

---

## Phase 2 — Semaine 2 : Multi-tenant + Provisioning

### Objectif
Pouvoir créer des "projets" isolés pour différents clients, chacun avec sa propre base de données.

### 2.1 Stratégie d'isolation

**Approche recommandée pour le POC : Schema-based isolation**

```
PostgreSQL Instance
├── public              (schema système)
├── tenant_abc123       (client A)
│   ├── tables du client
│   └── ...
├── tenant_def456       (client B)
│   ├── tables du client
│   └── ...
└── _vaultbrix          (schema interne)
    ├── tenants          (registre des projets)
    ├── usage_logs       (métriques)
    └── snipara_memory   (agent memory partagé)
```

**Pourquoi schema-based vs database-based :**
- Plus simple à implémenter
- Partage du même connection pool
- Suffisant pour des dizaines de tenants au début
- Migration vers database-based possible plus tard

### 2.2 Control Plane API

```
/api/v1/projects
├── POST   /              → Créer un nouveau projet/tenant
├── GET    /              → Lister les projets
├── GET    /:id           → Détails d'un projet
├── DELETE /:id           → Supprimer un projet
├── POST   /:id/pause     → Mettre en pause
└── POST   /:id/resume    → Reprendre
```

**Stack recommandée pour le Control Plane :**

```
control-plane/
├── src/
│   ├── index.ts              # Entry point (Hono ou Fastify)
│   ├── routes/
│   │   ├── projects.ts       # CRUD projets
│   │   ├── auth.ts           # Auth admin
│   │   └── billing.ts        # Stripe integration (Phase 4)
│   ├── services/
│   │   ├── provisioner.ts    # Création/suppression schemas
│   │   ├── dns.ts            # Gestion sous-domaines
│   │   └── monitor.ts        # Health checks
│   ├── db/
│   │   ├── migrations/       # SQL migrations
│   │   └── queries.ts        # Requêtes SQL
│   └── middleware/
│       ├── auth.ts
│       └── rateLimit.ts
├── Dockerfile
├── docker-compose.yml
└── package.json
```

### 2.3 Script de provisioning tenant

```sql
-- Template exécuté pour chaque nouveau tenant

CREATE SCHEMA IF NOT EXISTS tenant_{{TENANT_ID}};

-- Configurer les permissions
CREATE ROLE tenant_{{TENANT_ID}}_anon NOLOGIN;
CREATE ROLE tenant_{{TENANT_ID}}_authenticated NOLOGIN;

GRANT USAGE ON SCHEMA tenant_{{TENANT_ID}} TO tenant_{{TENANT_ID}}_anon;
GRANT USAGE ON SCHEMA tenant_{{TENANT_ID}} TO tenant_{{TENANT_ID}}_authenticated;

-- Tables par défaut
CREATE TABLE tenant_{{TENANT_ID}}.profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT UNIQUE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT now(),
    metadata JSONB DEFAULT '{}'::jsonb
);

-- Activer RLS
ALTER TABLE tenant_{{TENANT_ID}}.profiles ENABLE ROW LEVEL SECURITY;

-- PostgREST exposure
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA tenant_{{TENANT_ID}}
    TO tenant_{{TENANT_ID}}_authenticated;
GRANT SELECT ON ALL TABLES IN SCHEMA tenant_{{TENANT_ID}}
    TO tenant_{{TENANT_ID}}_anon;
```

### 2.4 Routing par tenant

```typescript
// middleware/tenantRouter.ts

export async function tenantRouter(req: Request): string {
  // En local: Header custom → X-Tenant-ID: abc123 (recommandé pour le dev)
  const headerTenant = req.headers.get('x-tenant-id');
  
  // En prod: Sous-domaine → abc123.api.vaultbrix.com
  const host = req.headers.get('host') || '';
  const subdomain = host.includes('.') ? host.split('.')[0] : null;
  
  const tenantId = headerTenant || subdomain;
  
  if (!tenantId) {
    throw new Error('Tenant ID required (X-Tenant-ID header or subdomain)');
  }
  
  // Vérifier que le tenant existe
  const tenant = await db.query(
    'SELECT id, status FROM _vaultbrix.tenants WHERE slug = $1',
    [tenantId]
  );
  
  if (!tenant || tenant.status !== 'active') {
    throw new Error('Tenant not found or inactive');
  }
  
  // Configurer le search_path PostgreSQL pour ce request
  await db.query(`SET search_path TO tenant_${tenantId}, public`);
  
  return tenantId;
}
```

**En local** on utilise le header `X-Tenant-ID` — simple à tester avec curl/Postman :
```bash
curl http://localhost:8000/rest/v1/profiles \
  -H "X-Tenant-ID: abc123" \
  -H "apikey: YOUR_ANON_KEY"
```

**En prod** on passera au routing par sous-domaine (`abc123.api.vaultbrix.com`).

### Livrable Semaine 2
- [ ] API Control Plane fonctionnelle
- [ ] Création de tenant automatisée (schema + roles + tables)
- [ ] Routing par sous-domaine ou header
- [ ] Isolation des données vérifiée (tenant A ne peut pas lire tenant B)
- [ ] Script de suppression/pause tenant

---

## Phase 3 — Semaine 3 : Intégration Snipara Context Engineering

### Objectif
Connecter Snipara comme couche d'ingénierie de contexte pour chaque projet Vaultbrix. C'est le différenciateur fondamental du produit.

### 3.1 Ce que Snipara fait (et ne fait pas)

**Snipara N'EST PAS :**
- Un pipeline RAG
- Un moteur de recherche vectorielle
- Un chatbot sur la base de données

**Snipara EST :**
- Un **Context Engine** — il ingère l'intégralité d'un projet (schema, données, doc, conventions) et le compresse intelligemment pour que n'importe quel LLM puisse travailler avec
- Le **RELP Engine** (Recursive Language Processing) — décompose récursivement des requêtes complexes en sous-queries focalisées
- Un **Context Optimizer** — 500K tokens de schema+data+doc → 5-15K tokens de contexte précisément pertinent
- Une **couche anti-hallucination** — chaque affirmation est liée à une source vérifiable dans le schema ou les données
- Un **Agent Memory** — stockage persistant des conventions vérifiées et décisions passées du projet

### 3.2 Architecture d'intégration

```
Développeur / Agent AI (Claude Code, Cursor, ChatGPT, etc.)
        │
        │  via MCP protocol ou API REST
        ▼
┌──────────────────────────────────────────────────┐
│           Snipara MCP Server / API               │
│           (par projet Vaultbrix)                  │
│                                                   │
│  Requête entrante:                                │
│  "Pourquoi mes requêtes sur la table orders       │
│   sont lentes depuis la semaine dernière?"        │
│                                                   │
│  ┌─────────────────────────────────────────────┐ │
│  │            RELP Engine                       │ │
│  │                                              │ │
│  │  Décomposition récursive:                    │ │
│  │                                              │ │
│  │  └─ Sous-query 1: Schema de `orders`         │ │
│  │     + tables liées (FK), types, contraintes  │ │
│  │                                              │ │
│  │  └─ Sous-query 2: Index existants            │ │
│  │     sur `orders` et tables jointes           │ │
│  │                                              │ │
│  │  └─ Sous-query 3: pg_stat_statements         │ │
│  │     top 10 requêtes lentes sur `orders`      │ │
│  │                                              │ │
│  │  └─ Sous-query 4: pg_stat_user_tables        │ │
│  │     seq_scan vs idx_scan, dead tuples        │ │
│  │                                              │ │
│  │  └─ Sous-query 5: Agent Memory               │ │
│  │     "dernier VACUUM? migrations récentes?"   │ │
│  └─────────────────────────────────────────────┘ │
│                                                   │
│  ┌─────────────────────────────────────────────┐ │
│  │         Context Optimizer                    │ │
│  │                                              │ │
│  │  Input brut: ~200K tokens (schema complet    │ │
│  │  + stats + historique + doc Postgres)         │ │
│  │                                              │ │
│  │  Output optimisé: ~8K tokens                 │ │
│  │  (uniquement ce qui est pertinent pour       │ │
│  │   diagnostiquer les requêtes lentes)         │ │
│  └─────────────────────────────────────────────┘ │
│                                                   │
│  ┌─────────────────────────────────────────────┐ │
│  │     Anti-Hallucination Layer                 │ │
│  │                                              │ │
│  │  Chaque fact dans le contexte optimisé est   │ │
│  │  taggé avec sa source:                       │ │
│  │                                              │ │
│  │  [source: pg_stat_statements, row 3]         │ │
│  │  "SELECT * FROM orders WHERE status = $1     │ │
│  │   prend 4.2s en moyenne, 12K appels/jour"   │ │
│  │                                              │ │
│  │  [source: information_schema.columns]        │ │
│  │  "orders.status est VARCHAR(50), pas d'index"│ │
│  │                                              │ │
│  │  → Le LLM ne peut pas inventer de faux       │ │
│  │    schemas ou de fausses statistiques        │ │
│  └─────────────────────────────────────────────┘ │
│                                                   │
│  ┌─────────────────────────────────────────────┐ │
│  │         Agent Memory                         │ │
│  │                                              │ │
│  │  Stocke les résultats vérifiés:              │ │
│  │  • "Index ajouté sur orders.status le 5/02"  │ │
│  │  • "Convention: toujours BIGINT pour les FK" │ │
│  │  • "Migration v23 a ajouté colonne metadata" │ │
│  │                                              │ │
│  │  → Au prochain appel, pas besoin de          │ │
│  │    re-tokeniser tout le schema               │ │
│  └─────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────┘
        │
        │  Contexte optimisé + sourcé
        ▼
┌──────────────────────────────────────────────────┐
│  N'importe quel LLM                              │
│  (Claude, GPT, Gemini, local...)                 │
│                                                   │
│  Reçoit 8K tokens de contexte parfaitement       │
│  pertinent au lieu de 200K tokens bruts.          │
│  Chaque fact est vérifiable.                      │
│  Coût: 95% de réduction de tokens.               │
│  Qualité: zéro hallucination sur le schema.       │
└──────────────────────────────────────────────────┘
```

### 3.3 Provisioning Snipara par tenant

À chaque création de projet Vaultbrix, Snipara est automatiquement configuré :

```typescript
// services/provisioner.ts — ajout à la création de tenant

async function provisionSnipara(tenantId: string, dbConfig: TenantDBConfig) {
  
  // 1. Créer un projet Snipara lié à ce tenant
  const sniparaProject = await snipara.createProject({
    name: `vaultbrix-${tenantId}`,
    sources: [
      {
        type: 'postgresql',
        connectionString: dbConfig.connectionString,
        schema: `tenant_${tenantId}`,
        // Ce que Snipara va ingérer automatiquement:
        introspect: {
          schema: true,        // tables, colonnes, types, FK, contraintes
          indexes: true,       // tous les index
          functions: true,     // stored procedures
          rls_policies: true,  // politiques Row Level Security
          statistics: true,    // pg_stat_* pour les métriques de perf
          sample_data: true,   // N rows par table pour le contexte
          comments: true       // COMMENT ON TABLE/COLUMN
        }
      }
    ]
  });
  
  // 2. Générer le MCP endpoint unique pour ce tenant
  const mcpEndpoint = await snipara.generateMCPEndpoint({
    projectId: sniparaProject.id,
    // Dev: localhost — Prod: mcp.vaultbrix.com
    baseUrl: process.env.NODE_ENV === 'production'
      ? `https://mcp.vaultbrix.com/${tenantId}`
      : `http://localhost:4100/${tenantId}`
  });
  
  // 3. Initialiser l'Agent Memory
  await snipara.initMemory({
    projectId: sniparaProject.id,
    // Conventions de base détectées automatiquement
    autoDetect: ['naming_conventions', 'data_types', 'relationships']
  });
  
  // 4. Stocker la config dans le registre
  await db.query(`
    UPDATE _vaultbrix.tenants 
    SET snipara_project_id = $1, 
        snipara_mcp_endpoint = $2
    WHERE slug = $3
  `, [sniparaProject.id, mcpEndpoint.url, tenantId]);
  
  return { projectId: sniparaProject.id, mcpEndpoint };
}
```

### 3.4 Ce que le client voit dans son Dashboard

```
Dashboard Vaultbrix — Projet "mon-app-ecommerce"
│
├── Database (standard Supabase)
│   ├── Table Editor
│   ├── SQL Editor
│   └── ...
│
├── 🧠 AI Context (Snipara) ← NOUVEAU, unique à Vaultbrix
│   │
│   ├── Context Status
│   │   ├── Schema indexé: ✅ 47 tables, 312 colonnes
│   │   ├── Dernière sync: il y a 3 minutes
│   │   ├── Agent Memory: 23 conventions stockées
│   │   └── Compression ratio: 500K → 12K tokens (97.6%)
│   │
│   ├── MCP Connection
│   │   ├── Endpoint: mcp.vaultbrix.com/abc123
│   │   ├── 📋 Config Claude Code (copier)
│   │   ├── 📋 Config Cursor (copier)
│   │   └── 📋 Config VS Code (copier)
│   │
│   ├── Agent Memory
│   │   ├── Conventions détectées (éditable)
│   │   ├── Décisions enregistrées
│   │   └── Reset Memory
│   │
│   └── Usage
│       ├── Requêtes contextuelles ce mois: 847 / 10,000
│       ├── Tokens économisés: ~4.2M tokens
│       └── Coût AI évité estimé: ~$42
│
├── Auth
├── Storage
└── Settings
```

### 3.5 Configs MCP prêtes à copier

Le dashboard génère des configs copy-paste pour chaque IDE :

**Claude Code (`~/.claude/mcp.json`) — Dev local :**
```json
{
  "mcpServers": {
    "vaultbrix-mon-projet": {
      "type": "sse",
      "url": "http://localhost:4100/abc123",
      "headers": {
        "Authorization": "Bearer vb_sk_xxxxxxxxxxxxx"
      }
    }
  }
}
```

**Cursor (`.cursor/mcp.json`) — Dev local :**
```json
{
  "mcpServers": {
    "vaultbrix": {
      "url": "http://localhost:4100/abc123",
      "transport": "sse",
      "env": {
        "VAULTBASE_API_KEY": "vb_sk_xxxxxxxxxxxxx"
      }
    }
  }
}
```

> **En prod**, les URLs passent à `https://mcp.vaultbrix.com/abc123`.

**Le résultat :** le dev connecte son IDE en 30 secondes, et immédiatement Claude Code / Cursor comprend son schema, ses données, ses conventions — sans rien copier-coller, sans hallucination.

### 3.6 Sync automatique schema → Snipara

```typescript
// Webhook PostgreSQL: à chaque DDL (CREATE TABLE, ALTER, etc.)
// Snipara re-sync automatiquement le contexte

// Option 1: pg_notify trigger
await db.query(`
  CREATE OR REPLACE FUNCTION _vaultbrix.notify_schema_change()
  RETURNS event_trigger AS $$
  BEGIN
    PERFORM pg_notify('schema_changes', json_build_object(
      'event', tg_event,
      'tag', tg_tag,
      'timestamp', now()
    )::text);
  END;
  $$ LANGUAGE plpgsql;

  CREATE EVENT TRIGGER schema_change_trigger
  ON ddl_command_end
  EXECUTE FUNCTION _vaultbrix.notify_schema_change();
`);

// Option 2: pg_cron job toutes les 5 minutes
await db.query(`
  SELECT cron.schedule(
    'snipara-sync',
    '*/5 * * * *',
    $$SELECT _vaultbrix.sync_snipara_context()$$
  );
`);
```

### Livrable Semaine 3
- [ ] Snipara project auto-créé à chaque nouveau tenant
- [ ] MCP endpoint fonctionnel par projet
- [ ] Introspection automatique du schema (tables, colonnes, FK, index, stats)
- [ ] Context optimization vérifié (mesurer le ratio de compression)
- [ ] Anti-hallucination testé (demander au LLM des infos sur le schema, vérifier les sources)
- [ ] Agent Memory initialisé avec conventions auto-détectées
- [ ] Dashboard: section "AI Context" avec statut, configs MCP, usage
- [ ] Sync automatique schema → Snipara sur changements DDL
- [ ] Test end-to-end: connecter Claude Code → MCP → poser une question sur le schema → réponse sourcée

---

## Phase 4 — Semaine 4 : Billing, Dashboard custom, et Polish

### 4.1 Intégration Stripe

```typescript
const PLANS = {
  free: {
    price: 0,
    limits: {
      databases: 1,
      storage_gb: 0.5,
      bandwidth_gb: 2,
      snipara_requests: 100,      // requêtes contextuelles/mois
      snipara_memory_entries: 50   // entrées Agent Memory
    }
  },
  pro: {
    price_monthly: 25,             // EUR
    stripe_price_id: 'price_xxx',
    limits: {
      databases: 3,
      storage_gb: 8,
      bandwidth_gb: 50,
      snipara_requests: 10000,
      snipara_memory_entries: 500,
      snipara_mcp: true            // MCP endpoint dédié
    }
  },
  enterprise: {
    price_monthly: 99,             // EUR
    stripe_price_id: 'price_yyy',
    limits: {
      databases: 10,
      storage_gb: 100,
      bandwidth_gb: 500,
      snipara_requests: -1,        // illimité
      snipara_memory_entries: -1,
      snipara_mcp: true,
      sso_saml: true
    }
  }
};
```

### 4.2 Landing Page — Éléments clés

```
Page d'accueil vaultbrix.com
│
├── Hero: "The Swiss Vault for Your Data"
│   └── "The only database platform where your AI
│        natively understands your schema."
│
├── Trust badges:
│   ├── 🇨🇭 Hosted in Geneva, Switzerland
│   ├── 🔒 GDPR & LPD Compliant
│   ├── 🧠 Context Engineering by Snipara
│   └── ⚡ Supabase-compatible API
│
├── 3 pilliers:
│   │
│   ├── 🏦 SWISS DATA SOVEREIGNTY
│   │   "Your data never leaves Swiss borders.
│   │    Not the US, not even the EU. Switzerland."
│   │
│   ├── 🧠 AI-NATIVE CONTEXT ENGINE
│   │   "Connect Claude Code or Cursor in 30 seconds.
│   │    Your AI understands your entire schema — 
│   │    no copy-paste, no hallucinations.
│   │    Powered by Snipara RELP Engine."
│   │
│   └── ⚡ SUPABASE-COMPATIBLE
│       "Auth, REST API, Realtime, Storage.
│        Same DX, European hosting, AI superpowers."
│
├── Demo: "Watch: Claude Code querying a Vaultbrix
│          project without a single line of context"
│   └── Vidéo 60 secondes montrant le flow MCP
│
├── Comparaison:
│   │                       Vaultbrix     Supabase    Neon
│   ├── Data residency       🇨🇭 Swiss     🇺🇸 US      🇺🇸 US
│   ├── AI context engine     ✅ Snipara    ❌          ❌
│   ├── Schema comprehension  ✅ Auto       ❌ Manual   ❌ Manual
│   ├── Anti-hallucination    ✅ Sourced    ❌          ❌
│   ├── Agent Memory          ✅            ❌          ❌
│   ├── MCP native            ✅            ❌          ❌
│   └── GDPR/LPD              ✅ Native     ⚠️ Config   ⚠️ Config
│
├── Pricing (3 tiers)
│   ├── Free (0€) — 1 DB, Snipara basic (100 req/mo)
│   ├── Pro (25€) — 3 DB, Snipara MCP (10K req/mo)
│   └── Enterprise (99€) — 10 DB, unlimited Snipara, SSO
│
├── "Get started in 30 seconds"
│   └── Formulaire signup → premier projet + MCP config auto-générée
│
└── Footer: Swiss Made Software badge, Starbox Group GmbH
```

### 4.3 Métriques du POC à tracker

| Métrique | Cible POC | Outil |
|---|---|---|
| Temps de provisioning tenant + Snipara | < 10 secondes | Logs custom |
| Latence API (p95) | < 100ms | Prometheus + Grafana |
| Ratio compression Snipara | > 90% | Snipara metrics |
| Temps de sync schema → Snipara | < 30 secondes | Logs custom |
| Temps MCP response (context query) | < 3 secondes | Snipara metrics |
| Uptime | 99.5% | UptimeRobot |
| Coût infra mensuel | < 200 CHF | Dashboard provider |

---

## Stack technique finale du POC

| Composant | Technologie | Licence | Rôle |
|---|---|---|---|
| Base de données | PostgreSQL 17 | PostgreSQL (permissive) | Stockage principal |
| BaaS Platform | Supabase (fork) | Apache 2.0 | Auth, REST, Realtime, Storage |
| Vector Search | pgvector | PostgreSQL License | Embeddings (optionnel par tenant) |
| Context Engine | Snipara | Propriétaire (Starbox Group GmbH) | RELP, Context Optimization, Anti-hallucination, Agent Memory |
| Connection Pooler | Pgcat | MIT | Multi-tenant pooling |
| Reverse Proxy | Caddy | Apache 2.0 | TLS, routing (prod uniquement) |
| Control Plane | Hono/Bun ou Fastify | MIT | Provisioning, billing |
| Monitoring | Prometheus + Grafana | Apache 2.0 | Observabilité |
| Billing | Stripe | N/A (SaaS) | Paiements |
| Infra Dev | Docker Desktop | N/A | Dev local (Mac M3 Max) |
| Infra Prod | Exoscale CH-GVA-2 | N/A | Migration future |
| Object Storage | Volumes Docker (dev) / Exoscale SOS (prod) | N/A | Fichiers, backups |
| DNS | Cloudflare | N/A | DNS + CDN edge |
| CI/CD | GitHub Actions | N/A | Déploiement |

---

## Budget prévisionnel du POC (4 semaines)

### Phase Dev (local Docker)

| Poste | Coût/mois | Notes |
|---|---|---|
| Docker Desktop | 0 CHF | Gratuit pour usage personnel |
| Domaine vaultbrix.com | ~12 EUR/an | Réserver maintenant |
| Claude Code / API | ~50 CHF | Outil principal de dev |
| **Total phase dev** | **~50 CHF/mois** | |

### Phase Prod (migration future)

| Poste | Coût/mois | Notes |
|---|---|---|
| VM Exoscale (4 vCPU, 16GB) | ~100 CHF | Zone Genève |
| Object Storage (100GB) | ~5 CHF | Supabase Storage |
| Domaine vaultbrix.com | ~15 CHF/an | Pour les endpoints infra suisses |
| Cloudflare | 0 CHF | Plan gratuit suffisant |
| Caddy (reverse proxy) | 0 CHF | Open-source, installé sur la VM |
| Stripe | 0 CHF | Gratuit jusqu'aux transactions |
| **Total phase prod** | **~170 CHF/mois** | Quand on migre |

---

## Risques et mitigations

| Risque | Impact | Mitigation |
|---|---|---|
| Supabase self-hosted instable | Élevé | Pigsty comme backup pour le PG pur, Docker restart policies |
| Performance multi-tenant dégradée | Moyen | Pgcat pooling + monitoring dès le début |
| Latence Snipara context sync | Moyen | Caching agressif, sync incrémentale |
| Complexité ops solo | Élevé | Automatiser tout, alertes, runbooks |
| Supabase change de licence | Faible | Fork le code maintenant, version pin |
| Limites Snipara sur gros schemas | Moyen | Tester avec 100+ tables dès le POC |

---

## Prochaines étapes post-POC

1. **Migration infra suisse** — Déployer sur Exoscale/Infomaniak (Genève), Caddy + TLS, DNS
2. **Beta privée** — Inviter 5-10 entreprises suisses/françaises pour tester
3. **Vidéo démo "30-second MCP setup"** — Le meilleur marketing possible
4. **Certification Swiss Made Software** — Processus de ~3 mois
5. **Partenariat hébergeur** — Négocier tarifs volume avec Exoscale/Infomaniak
6. **Premier SRE** — Recruter ou contracter un DevOps pour le on-call
7. **SOC2 / ISO 27001** — Préparer la compliance enterprise
8. **RELP Engine avancé** — Intégration deep avec pg_stat pour l'auto-optimization
9. **Snipara Memory Manager** — Add-on multi-agents une fois la base client établie

---

## Commandes de démarrage rapide

```bash
# Week 1, Jour 1 — Ça commence ici (en local)
mkdir -p ~/projects/vaultbrix && cd ~/projects/vaultbrix

# Clone Supabase
git clone --depth 1 https://github.com/supabase/supabase.git
cd supabase/docker
cp .env.example .env

# Éditer .env avec tes secrets (URLs en localhost)
nano .env

# 🚀 Lancer
docker compose up -d

# Vérifier
docker compose ps
curl -s http://localhost:8000/rest/v1/ -H "apikey: YOUR_ANON_KEY"

# Dashboard → http://localhost:3000
```

---

## Checklist migration → Prod suisse

Quand l'app est stable, voici ce qu'il faudra changer pour migrer sur Exoscale/Infomaniak :

```
□ Provisionner VM Exoscale ch-gva-2 (4 vCPU, 16GB)
□ Installer Docker + Docker Compose sur la VM
□ Copier le docker-compose.yml et le .env
□ Modifier .env:
  - SITE_URL → https://app.vaultbrix.com
  - API_EXTERNAL_URL → https://api.vaultbrix.com
  - SUPABASE_PUBLIC_URL → https://api.vaultbrix.com
  - STORAGE_BACKEND → s3
  - S3 credentials → Exoscale Object Storage
□ Installer Caddy pour reverse proxy + TLS auto
□ Configurer DNS (vaultbrix.com → Cloudflare → VM IP)
□ Configurer backups PostgreSQL (pg_dump cron)
□ Configurer monitoring (UptimeRobot, Prometheus)
□ Tester le flow complet en prod
```

**Go. 🚀**
