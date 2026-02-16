# SOC 2 Compliance UI Implementation Plan

## Overview

This document outlines the frontend UI changes required to expose the SOC 2 compliance features (CC4.1, CC6.3, CC7.2, A1.2) to users.

## New Dashboard Pages

### 1. Security Dashboard (`/dashboard/security`)

**Purpose:** SOC 2 CC7.2 - Security monitoring and threat detection

**Components:**

```
/dashboard/security/
├── SecurityOverview.tsx       # Summary cards, quick stats
├── SecurityAlerts.tsx         # Active alerts list with actions
├── AuditLogViewer.tsx         # Searchable audit log table
├── LoginHistory.tsx           # User login attempt history
└── page.tsx                   # Main page with tabs
```

**Features:**

#### Security Overview Tab
- **Summary Cards:**
  - Open Alerts (critical/high count with badge)
  - Events (24h) by category
  - Blocked Attempts (rate limits, auth failures)
  - Top Suspicious IPs

- **Critical Alerts Widget:**
  - Shows top 5 unacknowledged critical/high alerts
  - Quick acknowledge/resolve actions
  - Link to full alerts list

#### Alerts Tab
- **Alert List Table:**
  - Columns: Severity (color-coded badge), Type, Title, Source IP, Time, Status, Actions
  - Filters: Severity, Type, Status, Date Range
  - Actions: Acknowledge, Resolve (modal with resolution type + notes), Mark as False Positive

- **Alert Detail Modal:**
  - Full description
  - Affected resources list
  - Timeline (created, acknowledged, resolved)
  - Related audit log entries

#### Audit Logs Tab
- **Filterable Log Table:**
  - Columns: Timestamp, Event Type, Category, Risk Level, User, IP Address, Details
  - Filters: Event Type, Category, Risk Level, User, Date Range
  - Export button (JSON/CSV)
  - Pagination (100 per page)

- **Risk Level Badges:**
  - Critical: red
  - High: orange
  - Medium: yellow
  - Low: gray

#### Login History Tab
- **User's Login Attempts:**
  - Columns: Timestamp, IP Address, Location (if available), Device, Status (success/failed)
  - Shows both successful and failed attempts
  - Highlight suspicious patterns

**API Integration:**
```typescript
// Endpoints used
GET /api/v1/projects/:projectId/security/overview
GET /api/v1/projects/:projectId/security/alerts
GET /api/v1/projects/:projectId/security/alerts/stats
POST /api/v1/projects/:projectId/security/alerts/:alertId/acknowledge
POST /api/v1/projects/:projectId/security/alerts/:alertId/resolve
GET /api/v1/projects/:projectId/security/audit-logs
GET /api/v1/projects/:projectId/security/audit-logs/stats
GET /api/v1/projects/:projectId/security/audit-logs/export
GET /api/v1/projects/:projectId/security/login-history
```

---

### 2. Access Reviews Dashboard (`/dashboard/access-reviews`)

**Purpose:** SOC 2 CC6.3 - Periodic review of user access

**Components:**

```
/dashboard/access-reviews/
├── CampaignList.tsx           # List of review campaigns
├── CampaignDetail.tsx         # Campaign progress and items
├── ReviewItemCard.tsx         # Individual review item with decision
├── OrphanAccountsWidget.tsx   # Detected inactive accounts
├── OverPrivilegedWidget.tsx   # Over-privileged users
└── page.tsx                   # Main page
```

**Features:**

#### Campaigns Tab
- **Campaign List:**
  - Columns: Name, Status (badge), Due Date, Progress (x/y reviewed), Created
  - Actions: View Details, Start Campaign, Complete Campaign

- **Create Campaign Modal:**
  - Name input
  - Description (optional)
  - Due Date picker
  - Auto-populate toggle
  - Create button

- **Campaign Status Badges:**
  - Draft: gray
  - In Progress: blue
  - Completed: green
  - Cancelled: red

#### Campaign Detail View
- **Header:**
  - Campaign name and description
  - Status badge
  - Due date
  - Progress bar (e.g., "15/20 reviewed")

- **Review Items Table:**
  - Columns: User (email, name), Role, Last Activity, Recommendation, Your Decision, Actions
  - Recommendation badges: Approve (green), Modify (yellow), Revoke (red), None (gray)
  - Decision select dropdown: Approve, Modify, Revoke, Defer
  - Notes input
  - Submit button

- **Bulk Actions:**
  - Select all pending
  - Bulk approve
  - Bulk review (if all recommended approve)

#### Detection Tab
- **Orphan Accounts Card:**
  - List of accounts with no activity in 90+ days
  - Shows: Email, Role, Days Since Activity, Reason
  - Quick action: Create review campaign for orphans

- **Over-Privileged Users Card:**
  - List of users with excessive permissions
  - Shows: Email, Current Role, Suggested Role, Reason
  - Quick action: Create campaign for review

**API Integration:**
```typescript
// Endpoints used
GET /api/v1/projects/:projectId/access-reviews/campaigns
POST /api/v1/projects/:projectId/access-reviews/campaigns
GET /api/v1/projects/:projectId/access-reviews/campaigns/:campaignId
POST /api/v1/projects/:projectId/access-reviews/campaigns/:campaignId/start
POST /api/v1/projects/:projectId/access-reviews/campaigns/:campaignId/complete
GET /api/v1/projects/:projectId/access-reviews/campaigns/:campaignId/items
POST /api/v1/projects/:projectId/access-reviews/items/:itemId/decide
GET /api/v1/projects/:projectId/access-reviews/orphan-accounts
GET /api/v1/projects/:projectId/access-reviews/over-privileged
```

---

### 3. Compliance Dashboard (`/dashboard/compliance`)

**Purpose:** SOC 2 A1.2 - Recovery testing and business continuity

**Components:**

```
/dashboard/compliance/
├── RecoveryOverview.tsx       # RTO/RPO status and targets
├── RecoveryTestList.tsx       # Test history
├── TestResultDetail.tsx       # Individual test results
├── ComplianceReport.tsx       # Downloadable compliance report
├── ScheduleSettings.tsx       # Test schedule configuration
└── page.tsx                   # Main page with tabs
```

**Features:**

#### Overview Tab
- **RTO/RPO Status Cards:**
  - Current RTO Target (e.g., "1 hour")
  - Current RPO Target (e.g., "1 hour")
  - Last Test RTO (actual vs target, color-coded)
  - Last Test RPO (actual vs target, color-coded)

- **Compliance Status:**
  - Overall: Compliant (green) / At Risk (yellow) / Non-Compliant (red)
  - Tests passed vs failed (last 90 days)
  - Recommendations list

- **Plan Comparison:**
  - Shows RTO/RPO targets by plan
  - Upgrade CTA if better targets needed

#### Test History Tab
- **Test List Table:**
  - Columns: Date, Type, Status (badge), RTO (actual/target), RPO (actual/target), Duration
  - Status badges: Success (green), Failure (red), Running (blue), Pending (gray)
  - Row click: Opens test detail modal

- **Start Test Button:**
  - Test type select: Verification Only, Full Restore, Partial Restore
  - Backup select (optional)
  - Start button

- **Test Detail Modal:**
  - Test type and status
  - Started/Completed timestamps
  - RTO/RPO comparison (with compliance indicator)
  - Results:
    - Tables restored count
    - Rows verified
    - Data integrity: Pass/Fail
    - Schema validated: Pass/Fail
    - Functions verified: Pass/Fail
  - Errors (if any)

#### Schedule Tab
- **Schedule Configuration:**
  - Frequency select: Weekly, Monthly, Quarterly
  - Enabled toggle
  - Next scheduled run display
  - Last run display

- **Plan Gate:**
  - Free/Starter: "Upgrade to Pro for automated testing"
  - Pro: Monthly tests available
  - Enterprise: Weekly tests available

#### Reports Tab
- **Generate Report Button:**
  - Date range picker (default: last 90 days)
  - Generate button

- **Report Preview:**
  - Plan and targets
  - Test summary (run, passed, failed)
  - Average RTO/RPO
  - Compliance status
  - Recommendations

- **Export Options:**
  - Download as PDF
  - Download as JSON

**API Integration:**
```typescript
// Endpoints used
GET /api/v1/projects/:projectId/recovery-testing/targets
GET /api/v1/projects/:projectId/recovery-testing/latest
POST /api/v1/projects/:projectId/recovery-testing/test
GET /api/v1/projects/:projectId/recovery-testing/tests
GET /api/v1/projects/:projectId/recovery-testing/tests/:testId
GET /api/v1/projects/:projectId/recovery-testing/schedule
PUT /api/v1/projects/:projectId/recovery-testing/schedule
GET /api/v1/projects/:projectId/recovery-testing/compliance-report
```

---

## Navigation Updates

### Sidebar Navigation

Add new items to the dashboard sidebar:

```tsx
// In sidebar navigation (after Settings)
{
  title: "Security",
  href: "/dashboard/security",
  icon: ShieldAlert,  // lucide-react
  badge: criticalAlertsCount > 0 ? criticalAlertsCount : undefined,
}
{
  title: "Access Reviews",
  href: "/dashboard/access-reviews",
  icon: Users,
  badge: pendingReviewsCount > 0 ? pendingReviewsCount : undefined,
}
{
  title: "Compliance",
  href: "/dashboard/compliance",
  icon: ClipboardCheck,
}
```

### Plan-Based Feature Gating

| Feature | Free | Starter | Pro | Enterprise |
|---------|------|---------|-----|------------|
| Security Alerts | View only (7 days) | View + acknowledge | Full access | Full + SIEM export |
| Audit Logs | 7 days | 30 days | 90 days | 365 days + export |
| Access Reviews | - | Annual only | Quarterly | Monthly |
| Recovery Testing | - | - | View only | Full access |
| Compliance Reports | - | - | Basic | Full |

**UI Implementation:**
- Show upgrade prompts for gated features
- Disable buttons with tooltips explaining upgrade requirements
- Use `isPro`, `isEnterprise` helper functions

---

## Shared Components

### AlertBadge Component

```tsx
interface AlertBadgeProps {
  severity: 'low' | 'medium' | 'high' | 'critical';
}

// Colors
const severityColors = {
  low: 'bg-gray-100 text-gray-700',
  medium: 'bg-yellow-100 text-yellow-800',
  high: 'bg-orange-100 text-orange-800',
  critical: 'bg-red-100 text-red-800',
};
```

### StatusBadge Component

```tsx
interface StatusBadgeProps {
  status: 'open' | 'acknowledged' | 'resolved' | 'pending' | 'success' | 'failure';
}

// Colors
const statusColors = {
  open: 'bg-blue-100 text-blue-800',
  acknowledged: 'bg-yellow-100 text-yellow-800',
  resolved: 'bg-green-100 text-green-800',
  pending: 'bg-gray-100 text-gray-700',
  success: 'bg-green-100 text-green-800',
  failure: 'bg-red-100 text-red-800',
};
```

### ComplianceIndicator Component

```tsx
interface ComplianceIndicatorProps {
  actual: number;
  target: number;
  unit: 'seconds' | 'hours' | 'days';
}

// Shows green checkmark if actual <= target, red X otherwise
```

---

## API Hooks (`/hooks/useSecurityApi.ts`)

```typescript
// Security hooks
export function useSecurityOverview(projectId: string);
export function useSecurityAlerts(projectId: string, filters?: AlertFilters);
export function useAuditLogs(projectId: string, filters?: AuditLogFilters);
export function useLoginHistory(limit?: number);

// Access Review hooks
export function useAccessReviewCampaigns(projectId: string);
export function useAccessReviewCampaign(campaignId: string);
export function useOrphanAccounts(projectId: string);
export function useOverPrivilegedUsers(projectId: string);

// Recovery Testing hooks
export function useRecoveryTargets(projectId: string);
export function useRecoveryTests(projectId: string);
export function useRecoverySchedule(projectId: string);
export function useComplianceReport(projectId: string, startDate?: Date, endDate?: Date);
```

---

## Implementation Priority

### Phase 1: Security Dashboard (Critical)
1. Security Overview with alert summary
2. Alert list with acknowledge/resolve actions
3. Basic audit log viewer

### Phase 2: Compliance Dashboard (High)
1. RTO/RPO status display
2. Test history list
3. Run test functionality

### Phase 3: Access Reviews (Medium)
1. Campaign list and creation
2. Review items with decision workflow
3. Orphan/over-privileged detection

### Phase 4: Enhancements (Low)
1. Audit log export
2. Compliance report PDF generation
3. Advanced filtering and search
4. Real-time alert notifications (WebSocket)

---

## Design Guidelines

- Use existing shadcn/ui components where possible
- Follow existing dashboard page patterns
- Mobile-responsive tables (horizontal scroll on small screens)
- Loading states with skeletons
- Error states with retry buttons
- Empty states with helpful messages
- Use lucide-react icons consistently

## Testing Considerations

- Mock API responses for development
- Test plan-based feature gating
- Test edge cases (no alerts, no campaigns, etc.)
- Accessibility testing (screen reader, keyboard navigation)
