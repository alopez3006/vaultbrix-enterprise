/**
 * Test script to send all email templates
 * Usage: bun run scripts/test-emails.ts
 */

import { emailService } from '../src/services/email';

const TEST_EMAIL = 'alopez.nevicom@gmail.com';
const DELAY_MS = 1000; // 1 second between emails to avoid rate limits

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function testAllEmails() {
  console.log('='.repeat(60));
  console.log('Vaultbrix Email Template Test (SOC 2 Compliant)');
  console.log('='.repeat(60));
  console.log(`Sending all templates to: ${TEST_EMAIL}`);
  console.log(`Delay between emails: ${DELAY_MS}ms\n`);

  if (!emailService.isConfigured()) {
    console.error('ERROR: Resend is not configured!');
    console.error('Make sure RESEND_API_KEY is set in .env');
    process.exit(1);
  }

  const results: { template: string; success: boolean; error?: string }[] = [];

  // 1. Project Created
  console.log('1. Sending: projectCreated');
  const r1 = await emailService.sendProjectCreated(
    TEST_EMAIL,
    'My Test Project',
    'my-test-project',
    'pro'
  );
  results.push({ template: 'projectCreated', ...r1 });
  console.log(`   ${r1.success ? '✓' : '✗'} ${r1.error || r1.messageId}\n`);
  await delay(DELAY_MS);

  // 2. Project Deleted
  console.log('2. Sending: projectDeleted');
  const r2 = await emailService.sendProjectDeleted(
    TEST_EMAIL,
    'Old Project',
    'old-project'
  );
  results.push({ template: 'projectDeleted', ...r2 });
  console.log(`   ${r2.success ? '✓' : '✗'} ${r2.error || r2.messageId}\n`);
  await delay(DELAY_MS);

  // 3. Plan Upgraded
  console.log('3. Sending: planUpgraded');
  const r3 = await emailService.sendPlanUpgraded(
    TEST_EMAIL,
    'My Test Project',
    'starter',
    'pro'
  );
  results.push({ template: 'planUpgraded', ...r3 });
  console.log(`   ${r3.success ? '✓' : '✗'} ${r3.error || r3.messageId}\n`);
  await delay(DELAY_MS);

  // 4. API Key Generated
  console.log('4. Sending: apiKeyGenerated');
  const r4 = await emailService.sendApiKeyGenerated(
    TEST_EMAIL,
    'My Test Project',
    'service_role',
    'sbp_1234567890abcdef'
  );
  results.push({ template: 'apiKeyGenerated', ...r4 });
  console.log(`   ${r4.success ? '✓' : '✗'} ${r4.error || r4.messageId}\n`);
  await delay(DELAY_MS);

  // 5. Backup Completed
  console.log('5. Sending: backupCompleted');
  const r5 = await emailService.sendBackupCompleted(
    TEST_EMAIL,
    'My Test Project',
    'daily',
    1024 * 1024 * 256, // 256 MB
    168 // 7 days
  );
  results.push({ template: 'backupCompleted', ...r5 });
  console.log(`   ${r5.success ? '✓' : '✗'} ${r5.error || r5.messageId}\n`);
  await delay(DELAY_MS);

  // 6. Team Invitation
  console.log('6. Sending: teamInvitation');
  const r6 = await emailService.sendTeamInvitation(
    TEST_EMAIL,
    'My Test Project',
    'John Doe',
    'admin'
  );
  results.push({ template: 'teamInvitation', ...r6 });
  console.log(`   ${r6.success ? '✓' : '✗'} ${r6.error || r6.messageId}\n`);
  await delay(DELAY_MS);

  // 7. Usage Alert (80%)
  console.log('7. Sending: usageAlert (80%)');
  const r7 = await emailService.sendUsageAlert(
    TEST_EMAIL,
    'My Test Project',
    'AI Context Operations',
    8000,
    10000
  );
  results.push({ template: 'usageAlert (80%)', ...r7 });
  console.log(`   ${r7.success ? '✓' : '✗'} ${r7.error || r7.messageId}\n`);
  await delay(DELAY_MS);

  // 8. Usage Alert (95% - critical)
  console.log('8. Sending: usageAlert (95% critical)');
  const r8 = await emailService.sendUsageAlert(
    TEST_EMAIL,
    'My Test Project',
    'Storage',
    19000,
    20000
  );
  results.push({ template: 'usageAlert (95%)', ...r8 });
  console.log(`   ${r8.success ? '✓' : '✗'} ${r8.error || r8.messageId}\n`);
  await delay(DELAY_MS);

  // ============================================================================
  // SOC 2 SECURITY TEMPLATES
  // ============================================================================

  console.log('\n--- SOC 2 Security Templates ---\n');

  // 9. Password Changed
  console.log('9. Sending: passwordChanged');
  const r9 = await emailService.sendPasswordChanged(
    TEST_EMAIL,
    '192.168.1.100',
    'Chrome on macOS'
  );
  results.push({ template: 'passwordChanged', ...r9 });
  console.log(`   ${r9.success ? '✓' : '✗'} ${r9.error || r9.messageId}\n`);
  await delay(DELAY_MS);

  // 10. New Device Login
  console.log('10. Sending: newDeviceLogin');
  const r10 = await emailService.sendNewDeviceLogin(
    TEST_EMAIL,
    '203.0.113.42',
    'Zurich, Switzerland',
    'MacBook Pro',
    'Chrome 120'
  );
  results.push({ template: 'newDeviceLogin', ...r10 });
  console.log(`   ${r10.success ? '✓' : '✗'} ${r10.error || r10.messageId}\n`);
  await delay(DELAY_MS);

  // 11. Failed Login Attempts (warning)
  console.log('11. Sending: failedLoginAttempts (warning)');
  const r11 = await emailService.sendFailedLoginAttempts(
    TEST_EMAIL,
    3,
    '198.51.100.23',
    false
  );
  results.push({ template: 'failedLoginAttempts (warning)', ...r11 });
  console.log(`   ${r11.success ? '✓' : '✗'} ${r11.error || r11.messageId}\n`);
  await delay(DELAY_MS);

  // 12. Failed Login Attempts (locked)
  console.log('12. Sending: failedLoginAttempts (locked)');
  const r12 = await emailService.sendFailedLoginAttempts(
    TEST_EMAIL,
    5,
    '198.51.100.23',
    true
  );
  results.push({ template: 'failedLoginAttempts (locked)', ...r12 });
  console.log(`   ${r12.success ? '✓' : '✗'} ${r12.error || r12.messageId}\n`);
  await delay(DELAY_MS);

  // 13. MFA Enabled
  console.log('13. Sending: mfaStatusChanged (enabled)');
  const r13 = await emailService.sendMfaStatusChanged(
    TEST_EMAIL,
    'enabled',
    'Authenticator App (TOTP)',
    '192.168.1.100'
  );
  results.push({ template: 'mfaStatusChanged (enabled)', ...r13 });
  console.log(`   ${r13.success ? '✓' : '✗'} ${r13.error || r13.messageId}\n`);
  await delay(DELAY_MS);

  // 14. MFA Disabled
  console.log('14. Sending: mfaStatusChanged (disabled)');
  const r14 = await emailService.sendMfaStatusChanged(
    TEST_EMAIL,
    'disabled',
    'Authenticator App (TOTP)',
    '192.168.1.100'
  );
  results.push({ template: 'mfaStatusChanged (disabled)', ...r14 });
  console.log(`   ${r14.success ? '✓' : '✗'} ${r14.error || r14.messageId}\n`);
  await delay(DELAY_MS);

  // 15. Security Incident
  console.log('15. Sending: securityIncident');
  const r15 = await emailService.sendSecurityIncident(
    TEST_EMAIL,
    'Unusual API Access Pattern',
    'high',
    'Multiple API requests from an unrecognized IP address were blocked due to rate limiting.',
    ['Production Database', 'REST API Endpoint'],
    ['Review your API keys', 'Check for unauthorized access', 'Enable IP allowlisting if needed']
  );
  results.push({ template: 'securityIncident', ...r15 });
  console.log(`   ${r15.success ? '✓' : '✗'} ${r15.error || r15.messageId}\n`);
  await delay(DELAY_MS);

  // 16. Team Member Removed
  console.log('16. Sending: teamMemberRemoved');
  const r16 = await emailService.sendTeamMemberRemoved(
    TEST_EMAIL,
    'My Test Project',
    'removed@example.com',
    'Jane Smith',
    'John Doe (Admin)'
  );
  results.push({ template: 'teamMemberRemoved', ...r16 });
  console.log(`   ${r16.success ? '✓' : '✗'} ${r16.error || r16.messageId}\n`);
  await delay(DELAY_MS);

  // 17. Role Changed
  console.log('17. Sending: roleChanged');
  const r17 = await emailService.sendRoleChanged(
    TEST_EMAIL,
    'My Test Project',
    'developer@example.com',
    'Bob Wilson',
    'viewer',
    'admin',
    'John Doe (Owner)'
  );
  results.push({ template: 'roleChanged', ...r17 });
  console.log(`   ${r17.success ? '✓' : '✗'} ${r17.error || r17.messageId}\n`);
  await delay(DELAY_MS);

  // 18. Data Export Request
  console.log('18. Sending: dataExportRequest');
  const r18 = await emailService.sendDataExportRequest(
    TEST_EMAIL,
    'EXP-2024-001234',
    'Full Account Data (GDPR)',
    '~2.5 GB'
  );
  results.push({ template: 'dataExportRequest', ...r18 });
  console.log(`   ${r18.success ? '✓' : '✗'} ${r18.error || r18.messageId}\n`);
  await delay(DELAY_MS);

  // 19. Payment Failed
  console.log('19. Sending: paymentFailed');
  const r19 = await emailService.sendPaymentFailed(
    TEST_EMAIL,
    'My Test Project',
    '79.00',
    'EUR',
    'Card declined - insufficient funds'
  );
  results.push({ template: 'paymentFailed', ...r19 });
  console.log(`   ${r19.success ? '✓' : '✗'} ${r19.error || r19.messageId}\n`);

  // Summary
  console.log('='.repeat(60));
  console.log('SUMMARY');
  console.log('='.repeat(60));

  const successful = results.filter(r => r.success).length;
  const failed = results.filter(r => !r.success).length;

  console.log(`Total: ${results.length}`);
  console.log(`Successful: ${successful}`);
  console.log(`Failed: ${failed}`);

  if (failed > 0) {
    console.log('\nFailed templates:');
    results.filter(r => !r.success).forEach(r => {
      console.log(`  - ${r.template}: ${r.error}`);
    });
  }

  console.log('\n' + '='.repeat(60));
  console.log(`Check inbox: ${TEST_EMAIL}`);
  console.log('='.repeat(60));
}

testAllEmails().catch(console.error);
