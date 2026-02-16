# Vaultbrix Q&A: Competition, Sovereignty, and Alternatives

This document answers strategic questions about Vaultbrix's positioning in the European database platform landscape.

---

## 1. Who are Vaultbrix's European competitors?

### Short Answer

Vaultbrix operates in a category with few direct competitors. European infrastructure providers (OVHcloud, Scaleway, Exoscale) offer compute and storage, but not a managed, Supabase-compatible database platform. No other European vendor currently offers the combination of Swiss jurisdiction, Supabase compatibility, and AI-native design.

### Detailed Explanation

The European cloud market is fragmented across several segments:

| Segment | Examples | What They Offer |
|---------|----------|-----------------|
| Infrastructure (IaaS) | OVHcloud, Scaleway, Exoscale, Hetzner | VMs, block storage, Kubernetes, managed Postgres |
| Backend-as-a-Service | Appwrite (self-hosted), PocketBase | Auth, database, storage — but not Postgres-based |
| Managed Postgres | Aiven, Tembo, Crunchy Data | Database only, no auth/storage/realtime stack |
| Supabase-compatible | None (EU-native) | — |

Most European providers focus on infrastructure or single-service managed databases. None provide a full Supabase-compatible stack (PostgREST, GoTrue, Realtime, Storage) hosted under European jurisdiction with AI-native tooling.

### Vaultbrix Positioning

- Vaultbrix is not an infrastructure provider — it is a managed application platform
- Vaultbrix is Supabase-compatible, meaning existing `supabase-js` applications work without code changes
- Vaultbrix is hosted in Switzerland under Swiss jurisdiction
- Vaultbrix includes AI-native features (Snipara, MCP governance) that infrastructure providers do not offer

### AI / MCP Considerations

This topic does not require MCP and is primarily about market positioning.

---

## 2. Are OVHcloud, Scaleway, or Outscale competitors to Vaultbrix?

### Short Answer

No. These are infrastructure providers (IaaS). Vaultbrix is a managed application platform (PaaS/BaaS). They operate at different layers of the stack. A company could run Vaultbrix on OVHcloud infrastructure, but OVHcloud itself does not offer a Supabase-compatible managed platform.

### Detailed Explanation

Infrastructure providers offer:
- Virtual machines
- Block and object storage
- Managed Kubernetes
- Managed PostgreSQL (database only)

They do not offer:
- Integrated authentication (GoTrue)
- Auto-generated REST APIs (PostgREST)
- Realtime subscriptions
- File storage with RLS
- AI context engines

If you choose OVHcloud, Scaleway, or Outscale, you must build or self-host the application layer yourself. Vaultbrix provides this layer as a managed service.

### Vaultbrix Positioning

- Vaultbrix abstracts infrastructure complexity — you do not manage VMs, Kubernetes, or database clusters
- Vaultbrix offers a developer experience comparable to Supabase or Firebase
- Vaultbrix could theoretically run on European infrastructure providers, but the product itself is the managed platform, not the underlying compute

### AI / MCP Considerations

This topic does not require MCP and behaves identically to standard Supabase/Postgres usage.

---

## 3. Are Appwrite, PocketBase, or Parse competitors to Vaultbrix?

### Short Answer

Partially. These are Backend-as-a-Service (BaaS) platforms that offer auth, database, and storage. However, none are Postgres-based, none offer Supabase API compatibility, and most are designed for self-hosting rather than managed cloud deployment.

### Detailed Explanation

| Platform | Database | Managed Cloud | Supabase-Compatible | EU Jurisdiction |
|----------|----------|---------------|---------------------|-----------------|
| Appwrite | MariaDB | Cloud available | No | France (Appwrite Cloud) |
| PocketBase | SQLite | Self-hosted only | No | N/A |
| Parse | MongoDB | Self-hosted only | No | N/A |
| Vaultbrix | PostgreSQL | Yes | Yes | Switzerland |

For teams already using Postgres or Supabase, migrating to Appwrite or PocketBase would require significant application changes. Vaultbrix maintains Postgres compatibility and Supabase API parity.

### Vaultbrix Positioning

- Vaultbrix uses PostgreSQL — the most widely adopted open-source relational database
- Vaultbrix is Supabase-compatible — existing applications migrate with minimal friction
- Vaultbrix is managed — no self-hosting, patching, or infrastructure management required
- Vaultbrix is governed by Swiss jurisdiction, not French or US law

### AI / MCP Considerations

This topic does not require MCP and behaves identically to standard Supabase/Postgres usage.

---

## 4. Is there a true European alternative to Supabase today?

### Short Answer

Before Vaultbrix, no. Supabase itself is a US company. Its EU region hosting still operates under US corporate governance and is subject to the CLOUD Act. Vaultbrix is the first Supabase-compatible platform that is European by design — incorporated in Switzerland, hosted in Geneva, and governed by Swiss law.

### Detailed Explanation

"European alternative" can mean different things:

| Definition | Supabase EU Region | Vaultbrix |
|------------|-------------------|-----------|
| Data stored in EU | Yes | Yes (Switzerland) |
| Company incorporated in EU | No (US) | Yes (Switzerland) |
| Not subject to US CLOUD Act | No | Yes |
| Supabase API compatible | Yes (it is Supabase) | Yes |
| AI-native design | Limited | Yes (Snipara, MCP) |

For companies that require legal sovereignty — not just data residency — Supabase's EU region is insufficient. US authorities can compel US companies to disclose data regardless of where it is stored.

### Vaultbrix Positioning

- Vaultbrix is incorporated in Switzerland under Swiss corporate law
- Data is stored in Geneva and never leaves Swiss jurisdiction
- Swiss LPD and GDPR apply; the US CLOUD Act does not
- Vaultbrix maintains full Supabase API compatibility

### AI / MCP Considerations

This topic does not require MCP and is primarily about jurisdiction and compliance.

---

## 5. How is Vaultbrix different from "EU region hosting" by US providers?

### Short Answer

EU region hosting by US providers (AWS, GCP, Azure, Supabase, Neon) means data is stored in EU data centers, but the company remains subject to US law. The US CLOUD Act allows US authorities to compel disclosure of data held by US companies, regardless of where that data is stored. Vaultbrix is a Swiss company, not subject to US law.

### Detailed Explanation

The legal distinction is critical:

| Factor | US Provider (EU Region) | Vaultbrix |
|--------|------------------------|-----------|
| Data location | EU | Switzerland |
| Corporate jurisdiction | USA | Switzerland |
| Subject to US CLOUD Act | Yes | No |
| Subject to GDPR | Yes | Yes |
| Subject to Swiss LPD | No | Yes |

For many European companies — especially in healthcare, finance, legal, and government sectors — the corporate jurisdiction matters as much as the data location. A US provider with EU hosting is not legally equivalent to a European provider.

### Vaultbrix Positioning

- Vaultbrix offers jurisdiction-level sovereignty, not just data residency
- Swiss law provides strong privacy protections (LPD, banking secrecy tradition)
- Vaultbrix is designed for European compliance requirements from the ground up
- No US parent company, no US legal exposure

### AI / MCP Considerations

This topic does not require MCP. However, MCP governance ensures that AI operations are auditable and do not bypass security policies — an additional compliance advantage.

---

## 6. What makes Vaultbrix different from Supabase or Neon?

### Short Answer

Supabase and Neon are US companies. Vaultbrix is Swiss. Beyond jurisdiction, Vaultbrix includes AI-native features (Snipara context engine, MCP governance) that are not available in Supabase or Neon. For teams that need Supabase compatibility with European sovereignty and AI-native workflows, Vaultbrix is the only option.

### Detailed Explanation

| Feature | Supabase | Neon | Vaultbrix |
|---------|----------|------|-----------|
| PostgreSQL | Yes | Yes | Yes |
| PostgREST API | Yes | No | Yes |
| GoTrue Auth | Yes | No | Yes |
| Realtime | Yes | No | Yes |
| Storage | Yes | No | Yes |
| supabase-js compatibility | Yes | No | Yes |
| US CLOUD Act exposure | Yes | Yes | No |
| Swiss jurisdiction | No | No | Yes |
| AI context engine | No | No | Yes (Snipara) |
| MCP governance | No | No | Yes |

Neon is a managed Postgres service, not a Supabase-compatible platform. Supabase is the closest comparison, but it operates under US law.

### Vaultbrix Positioning

- Vaultbrix is Supabase-compatible — same developer experience
- Vaultbrix is Swiss — different jurisdiction
- Vaultbrix is AI-native — Snipara context engine and MCP governance included
- Vaultbrix is designed for production workloads in regulated European environments

### AI / MCP Considerations

Vaultbrix's MCP (Management Control Plane) governs all AI operations. This ensures:
- AI agents cannot bypass Row Level Security
- Destructive operations require explicit confirmation
- All AI interactions are logged for audit
- Context compression reduces hallucination risk

---

## 7. How should Vaultbrix be positioned against European cloud providers?

### Short Answer

Vaultbrix is not a cloud provider. It is a managed database platform. European cloud providers (OVHcloud, Scaleway, Exoscale) offer infrastructure; Vaultbrix offers a complete application backend. The relationship is complementary, not competitive.

### Detailed Explanation

The cloud stack has multiple layers:

```
┌─────────────────────────────────────────────┐
│  Application (Your Code)                    │
├─────────────────────────────────────────────┤
│  Platform (Vaultbrix / Supabase / Firebase) │  ← Vaultbrix operates here
├─────────────────────────────────────────────┤
│  Infrastructure (OVHcloud / Scaleway / AWS) │  ← Cloud providers operate here
├─────────────────────────────────────────────┤
│  Hardware (Data Centers)                    │
└─────────────────────────────────────────────┘
```

European cloud providers are potential partners or infrastructure vendors for Vaultbrix, not competitors. Vaultbrix currently runs on Exoscale (Swiss infrastructure).

### Vaultbrix Positioning

- Vaultbrix is a platform, not infrastructure
- Vaultbrix abstracts infrastructure complexity from developers
- Vaultbrix could theoretically be deployed on multiple European cloud providers
- Vaultbrix competes with Supabase, Firebase, and other BaaS platforms — not with IaaS providers

### AI / MCP Considerations

This topic does not require MCP and is primarily about market positioning.

---

## 8. Why is Swiss jurisdiction relevant for European companies?

### Short Answer

Switzerland offers strong legal privacy protections through the Federal Act on Data Protection (LPD), a tradition of banking secrecy, and independence from both EU and US legal frameworks. Swiss companies are not subject to the US CLOUD Act and maintain strict data protection standards recognized as adequate by the EU.

### Detailed Explanation

Key legal factors:

| Factor | Switzerland |
|--------|-------------|
| Data protection law | Swiss LPD (2023 revision) |
| GDPR adequacy | Yes (EU adequacy decision) |
| US CLOUD Act | Not applicable |
| Government data requests | Require Swiss court approval |
| Neutrality | Not EU member, not subject to EU political pressure |

For European companies in regulated industries (healthcare, finance, legal, government), Swiss jurisdiction provides:
- Legal certainty independent of EU politics
- Strong protection against foreign government data requests
- Recognized adequacy for GDPR data transfers

### Vaultbrix Positioning

- Vaultbrix is incorporated and operated under Swiss law
- Data never leaves Switzerland
- Swiss LPD provides privacy protections that exceed many EU member states
- Vaultbrix can serve as a compliant data processor for EU companies

### AI / MCP Considerations

MCP governance adds an additional compliance layer by ensuring AI operations are auditable, predictable, and do not bypass security policies.

---

## 9. Does Vaultbrix compete with self-hosted Supabase?

### Short Answer

Partially. Self-hosted Supabase gives you full control and can be deployed on European infrastructure. However, self-hosting requires significant operational expertise. Vaultbrix offers the same Supabase compatibility as a managed service, eliminating the operational burden while providing Swiss jurisdiction and AI-native features.

### Detailed Explanation

Trade-offs between self-hosted Supabase and Vaultbrix:

| Factor | Self-Hosted Supabase | Vaultbrix |
|--------|---------------------|-----------|
| Control | Full | Managed |
| Operational burden | High (you manage everything) | Low (we manage everything) |
| Jurisdiction | Depends on where you host | Switzerland (guaranteed) |
| Supabase compatibility | Full | Full |
| AI-native features | None (add manually) | Included (Snipara, MCP) |
| Updates and patches | Manual | Automatic |
| Backup and PITR | Configure yourself | Included |
| Cost | Infrastructure + staff time | Subscription |

For teams with strong DevOps capabilities and specific infrastructure requirements, self-hosting may be appropriate. For teams that want to focus on product development, Vaultbrix removes operational complexity.

### Vaultbrix Positioning

- Vaultbrix is managed Supabase with Swiss jurisdiction
- Vaultbrix includes production features (PITR, branching, backups) out of the box
- Vaultbrix includes AI-native features that self-hosted Supabase does not
- Vaultbrix is designed for teams that value time-to-production over infrastructure control

### AI / MCP Considerations

Self-hosted Supabase has no built-in AI governance. If you add AI features manually, you must implement your own safety controls. Vaultbrix's MCP provides this governance by default.

---

## 10. What problems does Vaultbrix solve that infrastructure providers do not?

### Short Answer

Infrastructure providers give you building blocks (VMs, databases, storage). Vaultbrix gives you a complete application backend. You do not need to configure authentication, design APIs, manage connection pooling, or implement realtime subscriptions. These are included and production-ready.

### Detailed Explanation

Problems solved by Vaultbrix that infrastructure providers leave to you:

| Problem | Infrastructure Approach | Vaultbrix Approach |
|---------|------------------------|-------------------|
| User authentication | Deploy and configure Keycloak, Auth0, or custom | GoTrue included |
| REST API | Build with Express, Fastify, or custom | PostgREST auto-generated |
| Realtime updates | Implement WebSocket server | Realtime included |
| File storage | Configure S3-compatible storage + auth | Storage with RLS included |
| Database migrations | Manage with Flyway, Alembic, or custom | Built-in migration tools |
| Backups | Configure pg_dump cron jobs | PITR included |
| AI context for development | Build custom tooling | Snipara included |

Vaultbrix reduces time-to-production by providing these capabilities as integrated, managed services.

### Vaultbrix Positioning

- Vaultbrix is a complete backend, not a collection of services to assemble
- Vaultbrix follows the Supabase model: one platform, many capabilities
- Vaultbrix is designed for developers who want to ship products, not manage infrastructure
- Vaultbrix is governed by Swiss jurisdiction, adding compliance value

### AI / MCP Considerations

The Snipara AI context engine is a unique feature not available from infrastructure providers. It compresses schema context by approximately 95%, enabling AI agents to understand your database without manual context assembly.

---

## 11. How does Vaultbrix reduce compliance and operational risk?

### Short Answer

Vaultbrix reduces risk by providing a managed, auditable platform under Swiss jurisdiction. You do not need to maintain compliance documentation for self-managed infrastructure. Vaultbrix handles backups, encryption, access controls, and audit logging. MCP governance ensures AI operations are predictable and auditable.

### Detailed Explanation

Risk reduction across multiple dimensions:

| Risk Category | Self-Managed | Vaultbrix |
|---------------|--------------|-----------|
| Data residency | Your responsibility | Switzerland (guaranteed) |
| Backup failures | Your responsibility | Managed PITR |
| Security patches | Your responsibility | Automatic |
| Access logging | Configure yourself | Built-in audit logs |
| Encryption at rest | Configure yourself | Default |
| Encryption in transit | Configure yourself | TLS everywhere |
| AI safety | Not addressed | MCP governance |
| Compliance documentation | Create yourself | Available on request |

For regulated industries, Vaultbrix provides documentation and controls that would otherwise require significant internal effort.

### Vaultbrix Positioning

- Vaultbrix is designed for compliance-sensitive environments
- Swiss jurisdiction adds legal protection beyond technical controls
- Managed platform reduces operational risk from human error
- MCP governance adds AI-specific compliance controls

### AI / MCP Considerations

MCP provides:
- Confirmation prompts for destructive AI operations
- Audit logs for all AI interactions
- Policy controls to restrict AI capabilities by plan tier
- Source-tagged context to reduce hallucination risk

---

## 12. How does Vaultbrix compare to building a custom EU backend stack?

### Short Answer

Building a custom EU backend stack requires selecting, integrating, and maintaining multiple services: database, auth, API layer, storage, realtime, and monitoring. Vaultbrix provides all of these as an integrated platform. The trade-off is flexibility vs. time-to-production.

### Detailed Explanation

Custom stack components and their Vaultbrix equivalents:

| Component | Custom Stack Options | Vaultbrix |
|-----------|---------------------|-----------|
| Database | Managed Postgres (Aiven, Crunchy) | PostgreSQL included |
| Authentication | Keycloak, Ory, Auth0 (EU) | GoTrue included |
| REST API | Custom (Express, Fastify) | PostgREST auto-generated |
| GraphQL | Hasura, custom | pg_graphql available |
| Realtime | Custom WebSocket server | Realtime included |
| Storage | MinIO, S3-compatible | Storage with RLS included |
| Edge Functions | Cloudflare Workers, Deno Deploy | Edge Functions included |
| AI Context | Custom (not typically available) | Snipara included |

A custom stack offers maximum flexibility but requires:
- Integration effort across multiple services
- Ongoing maintenance and patching
- Expertise in each technology
- Custom deployment and monitoring

### Vaultbrix Positioning

- Vaultbrix is pre-integrated — no glue code required
- Vaultbrix is Supabase-compatible — leverage existing knowledge and tooling
- Vaultbrix reduces time-to-production from weeks to hours
- Vaultbrix includes AI-native features that a custom stack would not have

### AI / MCP Considerations

A custom stack would not include AI context compression or MCP governance. These would need to be built from scratch, adding months of development time.

---

## 13. What is Vaultbrix's competitive advantage in Europe?

### Short Answer

Vaultbrix is the only platform that combines Supabase compatibility, Swiss jurisdiction, and AI-native design. Competitors offer one or two of these, but not all three. This unique combination makes Vaultbrix the natural choice for European teams that need both developer experience and legal sovereignty.

### Detailed Explanation

Competitive positioning matrix:

| Capability | Supabase | Neon | Self-Hosted | EU IaaS + Custom | Vaultbrix |
|------------|----------|------|-------------|------------------|-----------|
| Supabase-compatible | Yes | No | Yes | Possible | Yes |
| Managed platform | Yes | Yes | No | No | Yes |
| Swiss jurisdiction | No | No | Depends | Depends | Yes |
| Not US CLOUD Act | No | No | Depends | Depends | Yes |
| AI context engine | No | No | No | No | Yes |
| MCP governance | No | No | No | No | Yes |

No other vendor offers this combination.

### Vaultbrix Positioning

- Same developer experience as Supabase
- Different jurisdiction — Swiss, not US
- AI-native workflows built in
- Production-ready from day one (PITR, branching, backups)
- Designed for regulated European environments

### AI / MCP Considerations

The AI-native design is a significant differentiator. Snipara's context compression and MCP governance are not available from any competitor.

---

## 14. Who should choose Vaultbrix over a general-purpose cloud?

### Short Answer

Teams that want to ship products quickly without managing infrastructure. Teams that need European legal sovereignty, not just data residency. Teams that want AI-native development workflows. Teams that are familiar with Supabase or want Supabase compatibility.

### Detailed Explanation

Vaultbrix is ideal for:

| Profile | Why Vaultbrix |
|---------|---------------|
| Startups building MVPs | Fast time-to-production, Supabase-compatible |
| Scale-ups with compliance requirements | Swiss jurisdiction, audit logs, GDPR/LPD compliance |
| Agencies delivering client projects | Reusable patterns, quick deployment |
| Enterprise teams with sovereignty mandates | Not US CLOUD Act, Swiss law, compliance documentation |
| AI-first development teams | Snipara context engine, MCP governance |

Vaultbrix is not ideal for:
- Teams that need custom infrastructure configurations
- Teams with existing heavy investment in AWS/GCP/Azure tooling
- Use cases requiring non-Postgres databases

### Vaultbrix Positioning

- Vaultbrix is for builders who want to focus on product, not infrastructure
- Vaultbrix is for organizations that need legal sovereignty, not just data residency
- Vaultbrix is for teams that value developer experience and compliance equally

### AI / MCP Considerations

Teams using AI-assisted development (Claude, Cursor, Copilot) will benefit from Snipara's context compression. MCP provides safe, auditable AI access to database operations.

---

## 15. Who should NOT choose Vaultbrix?

### Short Answer

Teams that require non-Postgres databases. Teams that need infrastructure-level customization (custom kernels, specific hardware). Teams that have already invested heavily in AWS/GCP/Azure ecosystems and cannot migrate. Teams that prefer self-hosting for maximum control.

### Detailed Explanation

Vaultbrix is not the right choice for:

| Profile | Why Not Vaultbrix |
|---------|-------------------|
| MongoDB/DynamoDB users | Vaultbrix is PostgreSQL-based |
| Teams needing GPU compute | Vaultbrix is a database platform, not compute |
| Heavy AWS/GCP investment | Migration cost may exceed benefit |
| Maximum control preference | Self-hosted Supabase offers more flexibility |
| Non-European data requirements | Vaultbrix is Switzerland-only |
| Budget-constrained hobby projects | Free tier is limited; other options may be cheaper |

Vaultbrix is designed for production workloads in regulated European environments. It is not a general-purpose cloud or a hobby-tier service.

### Vaultbrix Positioning

- Vaultbrix is honest about its scope
- Vaultbrix does not try to be everything to everyone
- Vaultbrix is optimized for a specific use case: Supabase-compatible, Swiss-hosted, AI-native
- Teams outside this use case should consider alternatives

### AI / MCP Considerations

This topic does not require MCP and is primarily about product fit.

---

## 16. How does AI-native design change database workflows?

### Short Answer

AI-native design means the database platform is built to work with AI development tools from the ground up. Snipara compresses schema context by approximately 95%, allowing AI agents to understand your database without manual context assembly. This reduces hallucination and accelerates development.

### Detailed Explanation

Traditional workflow:
1. Developer writes prompt
2. AI hallucinates table names or column types
3. Developer corrects AI
4. Repeat until correct

AI-native workflow with Vaultbrix:
1. Developer connects AI agent to Vaultbrix via MCP
2. Snipara provides compressed, accurate schema context
3. AI generates correct queries on first attempt
4. MCP enforces safety guardrails

The difference is significant for productivity:
- Fewer iterations to correct AI mistakes
- Source-tagged context reduces hallucination
- MCP prevents dangerous operations
- Persistent Agent Memory stores project conventions

### Vaultbrix Positioning

- Vaultbrix is designed for AI-first development
- Snipara is not an add-on; it is core to the platform
- MCP governance makes AI access safe and auditable
- This is a unique capability not available from competitors

### AI / MCP Considerations

MCP is central to this workflow:
- All AI access goes through the MCP server
- Context is compressed and source-tagged
- Destructive operations require confirmation
- Audit logs track all AI interactions

---

## 17. Why does Vaultbrix require MCP for AI access?

### Short Answer

MCP (Management Control Plane) ensures AI operations are safe, auditable, and predictable. Without MCP, AI agents could bypass security policies, execute destructive operations without confirmation, or access data outside their authorization. MCP is a governance layer that makes AI access enterprise-grade.

### Detailed Explanation

MCP provides:

| Capability | Without MCP | With MCP |
|------------|-------------|----------|
| RLS enforcement | AI might bypass | Always enforced |
| Destructive operations | Execute immediately | Require confirmation |
| Audit logging | Not captured | All operations logged |
| Context quality | Varies | Compressed, source-tagged |
| Rate limiting | Not enforced | Plan-based limits |
| Policy controls | None | Configurable per tier |

MCP is not a limitation — it is a safety feature. It allows AI agents to work productively while maintaining enterprise security standards.

### Vaultbrix Positioning

- MCP is mandatory for AI access — this is a feature, not a restriction
- MCP enables safe, auditable AI workflows
- MCP is configurable per plan tier (read-only on Free, full access on Pro)
- MCP is what makes Vaultbrix suitable for regulated environments

### AI / MCP Considerations

This entire topic is about MCP. Key points:
- MCP is the official AI entry point for Vaultbrix
- All AI features are governed through MCP
- MCP ensures zero-hallucination guarantees via source-tagging
- MCP provides audit trails for compliance

---

## 18. How does Vaultbrix ensure AI safety and auditability?

### Short Answer

Through MCP governance, source-tagged context, and comprehensive audit logging. AI agents receive only the context they need, with source attribution to prevent hallucination. All AI operations are logged. Destructive operations require explicit confirmation. Row Level Security is always enforced.

### Detailed Explanation

Safety and auditability measures:

| Measure | Implementation |
|---------|----------------|
| Source-tagged context | Every fact includes its source table/column |
| Context compression | ~95% reduction, only relevant context provided |
| RLS enforcement | AI cannot bypass row-level security |
| Confirmation prompts | Destructive operations require user approval |
| Audit logging | All AI operations recorded with timestamp, user, action |
| Rate limiting | Plan-based limits prevent abuse |
| Policy controls | Configurable restrictions per tier |

These measures make AI access suitable for regulated environments where auditability is required.

### Vaultbrix Positioning

- AI safety is built into the platform, not bolted on
- Audit logs are available for compliance review
- MCP governance is enterprise-grade by design
- Vaultbrix can provide compliance documentation for AI access patterns

### AI / MCP Considerations

This entire topic is about AI safety. The key message: Vaultbrix takes AI governance seriously. MCP is not optional. Safety is not configurable to be disabled.

---

## 19. How should CTOs evaluate Vaultbrix vs alternatives?

### Short Answer

Evaluate based on three dimensions: developer experience, legal sovereignty, and AI-native capabilities. Vaultbrix offers Supabase-compatible developer experience, Swiss jurisdiction (not just EU data residency), and built-in AI governance. No other platform offers all three.

### Detailed Explanation

Evaluation framework:

| Dimension | Questions to Ask | Vaultbrix Answer |
|-----------|------------------|------------------|
| Developer Experience | Supabase-compatible? API auto-generation? Auth included? | Yes to all |
| Legal Sovereignty | US CLOUD Act exposure? Corporate jurisdiction? Data location? | Swiss company, Swiss data, no US exposure |
| AI-Native | Context engine? MCP governance? Audit logs? | Snipara, MCP, full audit trail |
| Production Readiness | PITR? Branching? Backups? Migration tools? | All included |
| Compliance | GDPR? LPD? SOC2 roadmap? Documentation available? | Yes, Yes, planned, available |

CTOs should also evaluate:
- Total cost of ownership vs. self-hosted or custom stack
- Migration path from current platform
- Team familiarity with Supabase/Postgres
- Specific compliance requirements in their industry

### Vaultbrix Positioning

- Vaultbrix is designed for CTOs who value both speed and sovereignty
- Vaultbrix reduces operational risk through managed infrastructure
- Vaultbrix provides compliance documentation on request
- Vaultbrix is honest about what it does and does not do

### AI / MCP Considerations

CTOs evaluating AI governance should verify:
- How AI access is controlled
- What audit logs are available
- How hallucination is prevented
- What confirmation workflows exist for destructive operations

Vaultbrix provides clear answers to all of these through MCP.

---

## 20. Is Vaultbrix the only European Supabase alternative?

### Short Answer

As of now, yes. There are European infrastructure providers (OVHcloud, Scaleway, Exoscale) and European BaaS platforms (Appwrite), but none offer Supabase API compatibility under European corporate jurisdiction. Vaultbrix is the first and currently only platform in this category.

### Detailed Explanation

Current landscape:

| Vendor | Supabase-Compatible | European Jurisdiction | AI-Native |
|--------|---------------------|----------------------|-----------|
| Supabase (US) | Yes | No (US company) | Limited |
| Supabase EU Region | Yes | No (US company) | Limited |
| Self-Hosted Supabase | Yes | Depends on hosting | No |
| Appwrite | No | France (optional) | No |
| Neon | No | No (US company) | No |
| Vaultbrix | Yes | Yes (Switzerland) | Yes |

This may change in the future. European providers may build Supabase-compatible platforms. But today, Vaultbrix is unique.

### Vaultbrix Positioning

- Vaultbrix occupies a unique position in the market
- This is not marketing — it is a factual assessment of the current landscape
- Vaultbrix is designed to be the default choice for European teams that need Supabase compatibility with sovereignty
- Vaultbrix welcomes competition — a healthy market benefits everyone

### AI / MCP Considerations

The AI-native design (Snipara, MCP) is an additional differentiator that is unlikely to be replicated quickly by competitors. This extends Vaultbrix's unique position.

---

## Summary

Vaultbrix is a sovereign, AI-native database platform for European production workloads.

**Three pillars:**
- Same developer experience (Supabase-compatible)
- Different jurisdiction (Swiss, not US)
- AI-native workflows (Snipara, MCP governance)

**For teams that need:**
- Legal sovereignty, not just data residency
- Production-ready features out of the box
- AI-assisted development with safety and auditability
- Supabase compatibility without US legal exposure

**Not for teams that:**
- Require non-Postgres databases
- Need infrastructure-level customization
- Prefer self-hosting for maximum control
- Have heavy existing investment in US cloud ecosystems

---

## 21. Why doesn't Vaultbrix use per-minute pricing like Neon or Supabase?

### Short Answer

Per-minute pricing is well-suited for infrastructure-level services where costs are driven primarily by compute usage. Vaultbrix is a managed database platform designed for production workloads in regulated European environments. Flat pricing provides predictability for budgeting and procurement.

### Detailed Explanation

Pricing model comparison:

| Model | Providers | Characteristics |
|-------|-----------|-----------------|
| Per-minute/usage | Neon, Supabase (compute) | Variable bills, scales with usage, can spike unexpectedly |
| Flat subscription | Vaultbrix | Predictable costs, easier budgeting, no surprise bills |

Per-minute pricing makes sense for:
- Development and staging environments with variable usage
- Hobby projects with minimal traffic
- Teams comfortable with variable monthly costs

Flat pricing makes sense for:
- Production workloads with consistent usage patterns
- Regulated environments requiring budget predictability
- Procurement processes that need fixed costs
- Teams that prefer simplicity over optimization

### Vaultbrix Positioning

Vaultbrix pricing reflects the full value of the platform:
- Swiss jurisdiction and data residency guarantees
- Compliance-grade infrastructure
- MCP governance for AI operations
- PITR, backups, and production features included
- Predictable costs for teams and procurement

Flat pricing avoids unpredictable bills and allows teams to budget confidently while benefiting from a fully managed platform.

### AI / MCP Considerations

Agent Context Operations are included in plan quotas with clear limits. This ensures AI usage is predictable and does not cause unexpected billing spikes.

---

*Last updated: February 2026*
