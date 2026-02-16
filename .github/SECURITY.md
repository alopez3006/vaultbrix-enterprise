# Security Policy

## Supported Versions

| Version | Supported          |
| ------- | ------------------ |
| 1.x.x   | :white_check_mark: |
| < 1.0   | :x:                |

## Reporting a Vulnerability

**Please do NOT report security vulnerabilities through public GitHub issues.**

### How to Report

Send vulnerability reports to: **security@starbox-group.com**

Include the following in your report:

1. **Description** - A detailed description of the vulnerability
2. **Steps to Reproduce** - Detailed steps to reproduce the issue
3. **Affected Components** - Which components are affected (frontend, control-plane, database, etc.)
4. **Impact Assessment** - Your assessment of the potential impact
5. **Suggested Fix** - Any suggestions for fixing the vulnerability (optional)

### What to Expect

| Timeline | Action |
|----------|--------|
| 24 hours | Acknowledgment of your report |
| 72 hours | Initial assessment and severity rating |
| 7 days   | Detailed response with remediation plan |
| 30-90 days | Fix deployed (depending on severity) |

### Severity Ratings

- **Critical** - Remote code execution, data breach, authentication bypass
- **High** - Privilege escalation, sensitive data exposure
- **Medium** - Cross-site scripting, CSRF, information disclosure
- **Low** - Minor information leaks, best practice violations

### Safe Harbor

We support responsible disclosure. If you follow this policy, we will:

- Not pursue legal action against you
- Work with you to understand and resolve the issue quickly
- Credit you in our security acknowledgments (if desired)

## Security Measures

### Data Protection

- **Encryption at Rest**: AES-256 for all customer data
- **Encryption in Transit**: TLS 1.3 for all connections
- **Data Residency**: All data stored in Switzerland (Geneva)
- **Access Control**: Role-based access with principle of least privilege

### Infrastructure

- **Swiss Hosting**: Exoscale CH-GVA-2 (Geneva data center)
- **Not subject to**: US CLOUD Act or similar foreign data access laws
- **Network Security**: WAF, DDoS protection, firewall rules
- **Monitoring**: 24/7 security monitoring and alerting

### Compliance

- **GDPR**: Compliant (EU General Data Protection Regulation)
- **LPD**: Compliant (Swiss Federal Act on Data Protection)
- **SOC 2 Type II**: In progress

### Code Security

- **Dependency Scanning**: Automated via Dependabot
- **Static Analysis**: ESLint security rules, TypeScript strict mode
- **Code Review**: All changes require PR review
- **Branch Protection**: Main branch protected with required reviews

## Security Features

### For Enterprise Customers

- Audit logging with configurable retention
- SSO/SAML integration
- Custom security policies
- Dedicated security contact
- Security review meetings (quarterly)

## Contact

- **Security Team**: security@starbox-group.com
- **General Contact**: support@starbox-group.com
- **Legal**: legal@starbox-group.com

---

*Last updated: February 2026*
