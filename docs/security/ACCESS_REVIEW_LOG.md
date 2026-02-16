# Access Review Log

> **Purpose**: Track quarterly access reviews for SOC 2 compliance
> **Schedule**: First week of each quarter

---

## Template for Quarterly Review

```markdown
## Q[X] 2026 Access Review

**Review Date**: YYYY-MM-DD
**Reviewer**: [Name]
**Status**: [ ] Pending | [ ] Completed

### Production Infrastructure Access

| User | Role | Access Level | Status | Action |
|------|------|--------------|--------|--------|
| @alopez3006 | Owner | Full | Active | Maintain |

### GitHub Repository Access

| User | Role | Permissions | Status | Action |
|------|------|-------------|--------|--------|
| @alopez3006 | Owner | Admin | Active | Maintain |

### Database Access

| User/Service | Database | Permissions | Status | Action |
|--------------|----------|-------------|--------|--------|
| control-plane | _vaultbrix | Read/Write | Active | Maintain |
| backup-service | All | Read | Active | Maintain |

### Service Accounts

| Account | Purpose | Last Used | Status | Action |
|---------|---------|-----------|--------|--------|
| github-actions | CI/CD | [Date] | Active | Maintain |

### Findings

- [ ] No orphaned accounts found
- [ ] All permissions appropriate for roles
- [ ] No excessive privileges identified

### Remediation Actions

| Finding | Action | Due Date | Owner |
|---------|--------|----------|-------|
| None | N/A | N/A | N/A |

**Sign-off**: ____________________  **Date**: __________
```

---

## Q1 2026 Access Review

**Review Date**: 2026-02-09
**Reviewer**: A. Lopez
**Status**: [x] Completed

### Production Infrastructure Access

| User | Role | Access Level | Status | Action |
|------|------|--------------|--------|--------|
| @alopez3006 | Owner | Full | Active | Maintain |

### GitHub Repository Access

| User | Role | Permissions | Status | Action |
|------|------|-------------|--------|--------|
| @alopez3006 | Owner | Admin | Active | Maintain |

### Findings

- [x] No orphaned accounts found
- [x] All permissions appropriate for roles
- [x] No excessive privileges identified

### Remediation Actions

| Finding | Action | Due Date | Owner |
|---------|--------|----------|-------|
| None | N/A | N/A | N/A |

**Sign-off**: A. Lopez  **Date**: 2026-02-09

---

## Upcoming Reviews

| Quarter | Scheduled Date | Status |
|---------|----------------|--------|
| Q2 2026 | 2026-04-01 | Pending |
| Q3 2026 | 2026-07-01 | Pending |
| Q4 2026 | 2026-10-01 | Pending |
