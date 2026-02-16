# Access Review System

> **Document ID:** VBX-SEC-AR-001
> **Version:** 1.0
> **Effective Date:** 2026-02-13
> **Last Review:** 2026-02-13
> **Next Review:** 2026-05-13
> **Owner:** Security Team
> **SOC 2 Control:** CC6.3 (Access Removal), CC6.4 (Access Review)

## 1. Purpose

This document describes the Access Review system implemented in Vaultbrix to ensure periodic review of user access permissions. Access reviews are a critical SOC 2 compliance control that helps detect and remediate inappropriate access levels.

## 2. SOC 2 Compliance Mapping

| Control | Requirement | Implementation |
|---------|-------------|----------------|
| CC6.3 | Access removal for terminated/changed roles | Campaign-based review with revoke decisions |
| CC6.4 | Periodic access review | Quarterly review campaigns |

## 3. System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    ACCESS REVIEW SYSTEM                          │
│                                                                  │
│  ┌──────────────┐     ┌──────────────┐     ┌──────────────┐     │
│  │   Campaign   │     │   Review     │     │   Decision   │     │
│  │   Creation   │ ──► │   Items      │ ──► │   Workflow   │     │
│  └──────────────┘     └──────────────┘     └──────────────┘     │
│         │                    │                    │              │
│         ▼                    ▼                    ▼              │
│  ┌──────────────┐     ┌──────────────┐     ┌──────────────┐     │
│  │  Auto-       │     │  Activity    │     │  Audit       │     │
│  │  Populate    │     │  Analysis    │     │  Trail       │     │
│  └──────────────┘     └──────────────┘     └──────────────┘     │
│                                                                  │
│  Detection Layer:                                                │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │  Orphan Accounts  │  Over-Privileged  │  Inactive Users │   │
│  └──────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
```

## 4. Campaign Lifecycle

### 4.1 Campaign States

| State | Description | Allowed Actions |
|-------|-------------|-----------------|
| `draft` | Campaign created, users populated | Edit, Delete, Start |
| `in_progress` | Active review period | Submit decisions |
| `completed` | All reviews finalized | View results, Export |
| `cancelled` | Campaign abandoned | View history |

### 4.2 Campaign Workflow

```
┌─────────┐     ┌──────────────┐     ┌──────────────┐
│  Draft  │ ──► │ In Progress  │ ──► │  Completed   │
└─────────┘     └──────────────┘     └──────────────┘
     │                                      │
     └─────────► Cancelled ◄────────────────┘
```

1. **Create Campaign** - Define name, description, due date
2. **Auto-Populate** - System automatically adds all tenant users
3. **Start Campaign** - Begin review period, notify reviewers
4. **Review Items** - Reviewers evaluate each user's access
5. **Submit Decisions** - Approve, revoke, modify, or defer
6. **Complete Campaign** - Finalize and generate evidence

## 5. Review Decisions

| Decision | Description | Action Required |
|----------|-------------|-----------------|
| **Approve** | Access is appropriate | None |
| **Revoke** | Access should be removed | Disable/delete account |
| **Modify** | Permissions should change | Update role/permissions |
| **Defer** | Cannot decide now | Review in next campaign |

## 6. Detection Features

### 6.1 Orphan/Inactive Accounts

Automatically detects accounts with no activity in the last 90 days.

**Detection Criteria:**
- No login in 90+ days
- No API calls in 90+ days
- Account not marked as service account

**Recommendation:** Review recommended (may need revocation)

### 6.2 Over-Privileged Users

Detects users with excessive permissions based on activity analysis.

**Detection Criteria:**
- Admin/owner role with low activity
- High privilege role with limited feature usage
- Role mismatch based on activity patterns

**Analysis:**
```
Activity Level Assessment:
- Admin with <10 API calls/month → Suggest downgrade to developer
- Owner with no management actions → Suggest downgrade to admin
- Developer with read-only patterns → Suggest downgrade to viewer
```

## 7. API Reference

### 7.1 Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/access-reviews/campaigns` | List campaigns |
| POST | `/api/v1/access-reviews/campaigns` | Create campaign |
| GET | `/api/v1/access-reviews/campaigns/:id` | Get campaign details |
| POST | `/api/v1/access-reviews/campaigns/:id/start` | Start campaign |
| POST | `/api/v1/access-reviews/campaigns/:id/complete` | Complete campaign |
| GET | `/api/v1/access-reviews/campaigns/:id/items` | List review items |
| POST | `/api/v1/access-reviews/items/:id/decide` | Submit decision |
| GET | `/api/v1/access-reviews/orphan-accounts` | Detect orphan accounts |
| GET | `/api/v1/access-reviews/over-privileged` | Detect over-privileged users |

### 7.2 Data Models

**AccessReviewCampaign:**
```typescript
interface AccessReviewCampaign {
  id: string;
  tenantId: string;
  name: string;
  description?: string;
  status: 'draft' | 'in_progress' | 'completed' | 'cancelled';
  reviewerId: string;
  dueDate: string;
  startedAt?: string;
  completedAt?: string;
  itemCount?: number;
  reviewedCount?: number;
  createdAt: string;
  updatedAt: string;
}
```

**AccessReviewItem:**
```typescript
interface AccessReviewItem {
  id: string;
  campaignId: string;
  userId: string;
  userEmail: string;
  userName?: string;
  currentRole: string;
  lastActivity?: string;
  recommendedAction: 'approve' | 'revoke' | 'modify' | 'review';
  recommendationReason?: string;
  reviewerDecision?: 'approve' | 'revoke' | 'modify' | 'defer';
  reviewerNotes?: string;
  reviewedAt?: string;
  reviewedBy?: string;
}
```

## 8. User Interface

### 8.1 Dashboard Location

Access Reviews are available at: `/dashboard/access-reviews`

### 8.2 UI Components

| Component | Description |
|-----------|-------------|
| **Campaigns Tab** | List and manage review campaigns |
| **Detection Tab** | View orphan accounts and over-privileged users |
| **Campaign Card** | Shows campaign status, progress, due date |
| **Review Item Row** | User details, role, activity, decision buttons |
| **Create Dialog** | Create new campaign with name, description, due date |
| **Decision Dialog** | Submit review decision with notes |

### 8.3 Visual Indicators

**Campaign Status Colors:**
- Draft: Slate (gray)
- In Progress: Blue
- Completed: Emerald (green)
- Cancelled: Red

**Recommendation Colors:**
- Approve: Emerald (green)
- Revoke: Red
- Modify: Amber (yellow)
- Review: Slate (gray)

**Role Badge Colors:**
- Owner: Amber
- Admin: Purple
- Developer: Blue
- Viewer: Slate

## 9. Implementation Details

### 9.1 Backend Files

| File | Purpose |
|------|---------|
| `control-plane/src/routes/access-reviews.ts` | API routes |
| `control-plane/src/services/access-review.ts` | Business logic |
| `control-plane/src/db/migrations/015_soc2_compliance.sql` | Database schema |

### 9.2 Frontend Files

| File | Purpose |
|------|---------|
| `frontend/src/app/dashboard/access-reviews/page.tsx` | Main dashboard |
| `frontend/src/hooks/useApi.ts` | API hooks (useAccessReviews) |
| `frontend/src/lib/api.ts` | API client types |

### 9.3 Database Schema

```sql
-- Access Review Campaigns
CREATE TABLE _vaultbrix.access_review_campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES _vaultbrix.tenants(id),
  name VARCHAR(200) NOT NULL,
  description TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'draft',
  reviewer_id VARCHAR(255) NOT NULL,
  due_date TIMESTAMPTZ NOT NULL,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Access Review Items
CREATE TABLE _vaultbrix.access_review_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES _vaultbrix.access_review_campaigns(id),
  user_id VARCHAR(255) NOT NULL,
  user_email VARCHAR(255) NOT NULL,
  user_name VARCHAR(255),
  current_role VARCHAR(50) NOT NULL,
  last_activity TIMESTAMPTZ,
  recommended_action VARCHAR(20) NOT NULL,
  recommendation_reason TEXT,
  reviewer_decision VARCHAR(20),
  reviewer_notes TEXT,
  reviewed_at TIMESTAMPTZ,
  reviewed_by VARCHAR(255),
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

## 10. Quarterly Review Schedule

### 10.1 Review Timeline

| Quarter | Campaign Name | Due Date |
|---------|---------------|----------|
| Q1 | Q1 2026 Access Review | March 31, 2026 |
| Q2 | Q2 2026 Access Review | June 30, 2026 |
| Q3 | Q3 2026 Access Review | September 30, 2026 |
| Q4 | Q4 2026 Access Review | December 31, 2026 |

### 10.2 Review Process

1. **Week 1:** Create campaign, auto-populate users
2. **Week 2:** Start campaign, notify reviewers
3. **Week 3-4:** Review period (submit decisions)
4. **Week 4:** Complete campaign, implement actions

### 10.3 Escalation

| Condition | Action |
|-----------|--------|
| 50% items pending, 1 week left | Email reminder |
| 25% items pending, 3 days left | Slack alert |
| Due date passed, items pending | Escalate to manager |

## 11. Audit Evidence

### 11.1 Evidence Generated

Each completed campaign generates:
- Campaign summary report
- Individual decision records
- Reviewer action timestamps
- Before/after access snapshots

### 11.2 Retention

| Record Type | Retention Period |
|-------------|------------------|
| Campaign records | 7 years |
| Decision records | 7 years |
| Audit logs | 365 days |

## 12. Best Practices

### 12.1 Campaign Creation

- Use descriptive names (e.g., "Q1 2026 Access Review")
- Set realistic due dates (2-4 weeks)
- Include description explaining scope

### 12.2 Review Process

- Review users based on role criticality
- Check last activity dates
- Consider job function changes
- Document decision rationale in notes

### 12.3 Follow-Up Actions

- Process revocations within 24 hours
- Schedule role modifications
- Track deferred items for next campaign

## 13. Document History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-02-13 | Security Team | Initial document |

## 14. Related Documents

- [SOC2_COMPLIANCE.md](../SOC2_COMPLIANCE.md) - Overall compliance tracker
- [SECURITY_SCANNING.md](./SECURITY_SCANNING.md) - Security scanning framework
- [INCIDENT_RESPONSE.md](../INCIDENT_RESPONSE.md) - Incident procedures
- [CODE_OF_CONDUCT.md](../policies/CODE_OF_CONDUCT.md) - Expected behavior
