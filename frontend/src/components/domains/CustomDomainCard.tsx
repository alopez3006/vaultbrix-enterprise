"use client";

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";

// Icons (using simple SVG)
const CopyIcon = () => (
  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
  </svg>
);

const TrashIcon = () => (
  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <polyline points="3,6 5,6 21,6" />
    <path d="M19,6v14a2,2 0 0,1-2,2H7a2,2 0 0,1-2-2V6m3,0V4a2,2 0 0,1 2-2h4a2,2 0 0,1 2,2v2" />
  </svg>
);

const CheckIcon = () => (
  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
    <polyline points="22,4 12,14.01 9,11.01" />
  </svg>
);

const LoaderIcon = () => (
  <svg className="h-4 w-4 animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <circle cx="12" cy="12" r="10" strokeWidth="4" strokeDasharray="32" strokeDashoffset="12" />
  </svg>
);

const AlertIcon = () => (
  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <circle cx="12" cy="12" r="10" />
    <line x1="12" y1="8" x2="12" y2="12" />
    <line x1="12" y1="16" x2="12.01" y2="16" />
  </svg>
);

interface DomainData {
  id: string;
  domain: string;
  status: string;
  sslStatus: string;
  verificationInstructions?: {
    instructions: {
      recordType: string;
      recordName: string;
      recordValue: string;
      txtRecordName?: string;
      txtRecordValue?: string;
    };
    estimatedPropagationTime: string;
  };
  activatedAt: string | null;
}

interface CustomDomainCardProps {
  projectId: string;
  projectSlug: string;
  planAllowsDomains?: boolean;
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4100';

export function CustomDomainCard({
  projectId,
  projectSlug,
  planAllowsDomains = true,
}: CustomDomainCardProps) {
  const [domains, setDomains] = useState<DomainData[]>([]);
  const [newDomain, setNewDomain] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(false);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const fetchDomains = useCallback(async () => {
    try {
      setIsLoading(true);
      const token = api.getToken();
      const res = await fetch(`${API_BASE}/api/v1/projects/${projectId}/domains`, {
        headers: {
          ...(token && { Authorization: `Bearer ${token}` }),
        },
      });
      if (res.ok) {
        const data = await res.json();
        setDomains(data.domains || []);
      }
    } catch (err) {
      console.error('Failed to fetch domains:', err);
    } finally {
      setIsLoading(false);
    }
  }, [projectId]);

  // Fetch domains on mount
  useEffect(() => {
    fetchDomains();
  }, [fetchDomains]);

  const handleAddDomain = async () => {
    if (!newDomain.trim()) return;

    setIsAdding(true);
    setError(null);

    try {
      const token = api.getToken();
      const res = await fetch(`${API_BASE}/api/v1/projects/${projectId}/domains`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token && { Authorization: `Bearer ${token}` }),
        },
        body: JSON.stringify({ domain: newDomain.trim().toLowerCase() }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to add domain');
      }

      setDomains([data.domain, ...domains]);
      setNewDomain('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'An error occurred');
    } finally {
      setIsAdding(false);
    }
  };

  const handleVerify = async (domainId: string) => {
    setVerifyingId(domainId);
    setError(null);

    try {
      const token = api.getToken();
      const res = await fetch(`${API_BASE}/api/v1/projects/${projectId}/domains/${domainId}/verify`, {
        method: 'POST',
        headers: {
          ...(token && { Authorization: `Bearer ${token}` }),
        },
      });

      const data = await res.json();

      if (data.success) {
        // Refresh domains to get updated status
        await fetchDomains();
      } else {
        setError(data.message || 'Verification failed');
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'An error occurred');
    } finally {
      setVerifyingId(null);
    }
  };

  const handleDelete = async (domainId: string) => {
    if (!confirm('Are you sure you want to remove this domain?')) return;

    try {
      const token = api.getToken();
      const res = await fetch(`${API_BASE}/api/v1/projects/${projectId}/domains/${domainId}`, {
        method: 'DELETE',
        headers: {
          ...(token && { Authorization: `Bearer ${token}` }),
        },
      });

      if (res.ok) {
        setDomains(domains.filter(d => d.id !== domainId));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'An error occurred');
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied(null), 2000);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'active':
        return <Badge className="bg-emerald-600">Active</Badge>;
      case 'pending_verification':
        return <Badge className="bg-yellow-600">Pending Verification</Badge>;
      case 'verification_failed':
        return <Badge className="bg-red-600">Verification Failed</Badge>;
      case 'pending_ssl':
      case 'ssl_provisioning':
        return <Badge className="bg-blue-600">Provisioning SSL</Badge>;
      case 'ssl_failed':
        return <Badge className="bg-red-600">SSL Failed</Badge>;
      default:
        return <Badge className="bg-slate-600">{status}</Badge>;
    }
  };

  if (!planAllowsDomains) {
    return (
      <Card className="bg-slate-900 border-slate-800">
        <CardHeader>
          <CardTitle className="text-white">Custom Domain</CardTitle>
          <CardDescription className="text-slate-400">
            Configure a custom domain for your project
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="p-4 bg-slate-800/50 rounded-lg border border-slate-700 flex items-start gap-3">
            <AlertIcon />
            <div>
              <div className="text-white font-medium">Upgrade Required</div>
              <div className="text-sm text-slate-400">
                Custom domains are available on Pro and Enterprise plans.{' '}
                <a href="/dashboard/billing" className="text-emerald-400 hover:underline">
                  Upgrade now
                </a>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-slate-900 border-slate-800">
      <CardHeader>
        <CardTitle className="text-white">Custom Domain</CardTitle>
        <CardDescription className="text-slate-400">
          Configure a custom domain for your project
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Error message */}
        {error && (
          <div className="p-3 bg-red-900/20 border border-red-900/50 rounded-lg text-red-300 text-sm">
            {error}
          </div>
        )}

        {/* Loading state */}
        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <LoaderIcon />
            <span className="ml-2 text-slate-400">Loading domains...</span>
          </div>
        ) : (
          <>
            {/* Existing domains */}
            {domains.map((domain) => (
              <div
                key={domain.id}
                className="p-4 bg-slate-800/50 rounded-lg border border-slate-700 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-white">{domain.domain}</span>
                    {getStatusBadge(domain.status)}
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-red-400 hover:text-red-300 hover:bg-red-500/10"
                    onClick={() => handleDelete(domain.id)}
                  >
                    <TrashIcon />
                  </Button>
                </div>

                {/* Verification instructions */}
                {domain.verificationInstructions && (
                  <div className="space-y-3 p-3 bg-slate-900/50 rounded">
                    <p className="text-sm text-slate-400">
                      Add these DNS records to verify ownership:
                    </p>

                    {/* CNAME Record */}
                    <div className="space-y-1">
                      <Label className="text-xs text-slate-500">CNAME Record</Label>
                      <div className="flex items-center gap-2">
                        <code className="flex-1 px-2 py-1 bg-slate-950 rounded text-emerald-400 text-xs font-mono overflow-hidden">
                          {domain.verificationInstructions.instructions.recordName} → {domain.verificationInstructions.instructions.recordValue}
                        </code>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="shrink-0"
                          onClick={() => copyToClipboard(domain.verificationInstructions!.instructions.recordValue, `cname-${domain.id}`)}
                        >
                          {copied === `cname-${domain.id}` ? <CheckIcon /> : <CopyIcon />}
                        </Button>
                      </div>
                    </div>

                    {/* TXT Record */}
                    {domain.verificationInstructions.instructions.txtRecordName && (
                      <div className="space-y-1">
                        <Label className="text-xs text-slate-500">TXT Record (Verification)</Label>
                        <div className="flex items-center gap-2">
                          <code className="flex-1 px-2 py-1 bg-slate-950 rounded text-emerald-400 text-xs font-mono overflow-hidden truncate">
                            {domain.verificationInstructions.instructions.txtRecordName} → {domain.verificationInstructions.instructions.txtRecordValue}
                          </code>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="shrink-0"
                            onClick={() => copyToClipboard(domain.verificationInstructions!.instructions.txtRecordValue!, `txt-${domain.id}`)}
                          >
                            {copied === `txt-${domain.id}` ? <CheckIcon /> : <CopyIcon />}
                          </Button>
                        </div>
                      </div>
                    )}

                    <p className="text-xs text-slate-500">
                      DNS changes may take {domain.verificationInstructions.estimatedPropagationTime} to propagate.
                    </p>

                    <Button
                      size="sm"
                      onClick={() => handleVerify(domain.id)}
                      disabled={verifyingId === domain.id}
                      className="bg-emerald-600 hover:bg-emerald-700"
                    >
                      {verifyingId === domain.id ? (
                        <>
                          <LoaderIcon />
                          <span className="ml-2">Verifying...</span>
                        </>
                      ) : (
                        'Verify DNS'
                      )}
                    </Button>
                  </div>
                )}

                {/* Active domain info */}
                {domain.status === 'active' && (
                  <div className="flex items-center gap-2 text-sm text-emerald-400">
                    <CheckIcon />
                    <span>Domain is active with SSL</span>
                  </div>
                )}
              </div>
            ))}

            {/* Add new domain form - only show if no domains exist */}
            {domains.length === 0 && (
              <div className="space-y-3">
                <div className="space-y-2">
                  <Label className="text-slate-400">Domain</Label>
                  <div className="flex gap-2">
                    <Input
                      placeholder="api.yourdomain.com"
                      value={newDomain}
                      onChange={(e) => setNewDomain(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleAddDomain()}
                      className="bg-slate-800 border-slate-700 text-white"
                    />
                    <Button
                      onClick={handleAddDomain}
                      disabled={isAdding || !newDomain.trim()}
                      className="bg-emerald-600 hover:bg-emerald-700"
                    >
                      {isAdding ? <LoaderIcon /> : 'Add'}
                    </Button>
                  </div>
                </div>

                <div className="p-4 bg-slate-800/50 rounded-lg">
                  <div className="text-sm text-slate-400 mb-2">
                    After adding a domain, you&apos;ll need to configure these DNS records:
                  </div>
                  <div className="space-y-1 text-sm">
                    <div>
                      <span className="text-slate-500">CNAME:</span>{' '}
                      <code className="text-emerald-400">api.yourdomain.com → {projectSlug}.vaultbrix.com</code>
                    </div>
                    <div>
                      <span className="text-slate-500">TXT:</span>{' '}
                      <code className="text-emerald-400">_vaultbrix-verify.api.yourdomain.com → (verification token)</code>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Add another domain button - show if domains exist but limit not reached */}
            {domains.length > 0 && domains.length < 5 && (
              <div className="pt-2 border-t border-slate-800">
                <div className="space-y-2">
                  <Label className="text-slate-400">Add Another Domain</Label>
                  <div className="flex gap-2">
                    <Input
                      placeholder="api.yourdomain.com"
                      value={newDomain}
                      onChange={(e) => setNewDomain(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleAddDomain()}
                      className="bg-slate-800 border-slate-700 text-white"
                    />
                    <Button
                      onClick={handleAddDomain}
                      disabled={isAdding || !newDomain.trim()}
                      className="bg-emerald-600 hover:bg-emerald-700"
                    >
                      {isAdding ? <LoaderIcon /> : 'Add'}
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
