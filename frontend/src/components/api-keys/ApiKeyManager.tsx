"use client";

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useApiKeys, type ApiKey, type ApiKeyScope, type ApiKeyRole } from '@/hooks/useApiKeys';

// Icons
const KeyIcon = () => (
  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
  </svg>
);

const CopyIcon = () => (
  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
  </svg>
);

const CheckIcon = () => (
  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <polyline points="20,6 9,17 4,12" />
  </svg>
);

const TrashIcon = () => (
  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <polyline points="3,6 5,6 21,6" />
    <path d="M19,6v14a2,2 0 0,1-2,2H7a2,2 0 0,1-2-2V6m3,0V4a2,2 0 0,1 2-2h4a2,2 0 0,1 2,2v2" />
  </svg>
);

const RefreshIcon = () => (
  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
  </svg>
);

const LoaderIcon = () => (
  <svg className="h-4 w-4 animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <circle cx="12" cy="12" r="10" strokeWidth="4" strokeDasharray="32" strokeDashoffset="12" />
  </svg>
);

const PlusIcon = () => (
  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
  </svg>
);

const EyeIcon = () => (
  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
  </svg>
);

const AlertIcon = () => (
  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
  </svg>
);

interface ApiKeyManagerProps {
  projectId?: string;
  onDocsClick?: () => void;
}

export function ApiKeyManager({ projectId, onDocsClick }: ApiKeyManagerProps) {
  const {
    apiKeys,
    newKey,
    loading,
    error,
    fetchApiKeys,
    createApiKey,
    revokeApiKey,
    rotateApiKey,
    clearNewKey,
    clearError,
  } = useApiKeys();

  // Create dialog state
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: '',
    description: '',
    environment: 'live' as 'live' | 'test',
    role: 'viewer' as ApiKeyRole,
    scopes: ['read'] as ApiKeyScope[],
    expiresIn: 'never' as 'never' | '30d' | '90d' | '1y',
  });
  const [isCreating, setIsCreating] = useState(false);

  // Key revealed dialog state
  const [showKeyRevealedDialog, setShowKeyRevealedDialog] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);

  // Revoke dialog state
  const [showRevokeDialog, setShowRevokeDialog] = useState(false);
  const [keyToRevoke, setKeyToRevoke] = useState<ApiKey | null>(null);
  const [revokeReason, setRevokeReason] = useState('');

  // Rotate dialog state
  const [showRotateDialog, setShowRotateDialog] = useState(false);
  const [keyToRotate, setKeyToRotate] = useState<ApiKey | null>(null);

  // Fetch keys on mount
  useEffect(() => {
    fetchApiKeys();
  }, [fetchApiKeys]);

  // Show key revealed dialog when a new key is created
  useEffect(() => {
    if (newKey) {
      setShowKeyRevealedDialog(true);
    }
  }, [newKey]);

  const handleCreateKey = useCallback(async () => {
    if (!createForm.name.trim()) return;

    setIsCreating(true);
    try {
      // Calculate expiration date
      let expiresAt: string | undefined;
      if (createForm.expiresIn !== 'never') {
        const days = createForm.expiresIn === '30d' ? 30 : createForm.expiresIn === '90d' ? 90 : 365;
        const date = new Date();
        date.setDate(date.getDate() + days);
        expiresAt = date.toISOString();
      }

      await createApiKey({
        name: createForm.name.trim(),
        description: createForm.description.trim() || undefined,
        environment: createForm.environment,
        role: createForm.role,
        scopes: createForm.scopes,
        expiresAt,
      });

      // Reset form and close dialog
      setCreateForm({
        name: '',
        description: '',
        environment: 'live',
        role: 'viewer',
        scopes: ['read'],
        expiresIn: 'never',
      });
      setShowCreateDialog(false);
    } finally {
      setIsCreating(false);
    }
  }, [createForm, createApiKey]);

  const handleCopyKey = useCallback(() => {
    if (newKey?.key) {
      navigator.clipboard.writeText(newKey.key);
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 2000);
    }
  }, [newKey]);

  const handleCloseKeyRevealedDialog = useCallback(() => {
    setShowKeyRevealedDialog(false);
    setCopiedKey(false);
    clearNewKey();
  }, [clearNewKey]);

  const handleRevokeKey = useCallback(async () => {
    if (!keyToRevoke) return;
    await revokeApiKey(keyToRevoke.id, revokeReason || undefined);
    setShowRevokeDialog(false);
    setKeyToRevoke(null);
    setRevokeReason('');
  }, [keyToRevoke, revokeReason, revokeApiKey]);

  const handleRotateKey = useCallback(async () => {
    if (!keyToRotate) return;
    await rotateApiKey(keyToRotate.id);
    setShowRotateDialog(false);
    setKeyToRotate(null);
  }, [keyToRotate, rotateApiKey]);

  const toggleScope = (scope: ApiKeyScope) => {
    setCreateForm(prev => ({
      ...prev,
      scopes: prev.scopes.includes(scope)
        ? prev.scopes.filter(s => s !== scope)
        : [...prev.scopes, scope],
    }));
  };

  const getStatusBadge = (key: ApiKey) => {
    if (key.status === 'revoked') {
      return <Badge variant="destructive">Revoked</Badge>;
    }
    if (key.status === 'expired') {
      return <Badge variant="secondary">Expired</Badge>;
    }
    if (key.expiresAt && new Date(key.expiresAt) < new Date()) {
      return <Badge variant="secondary">Expired</Badge>;
    }
    return <Badge className="bg-emerald-600">Active</Badge>;
  };

  const getEnvironmentBadge = (env: string) => {
    if (env === 'test') {
      return <Badge variant="outline" className="border-yellow-500 text-yellow-500">Test</Badge>;
    }
    return <Badge variant="outline" className="border-emerald-500 text-emerald-500">Live</Badge>;
  };

  const formatDate = (date: string | null) => {
    if (!date) return 'Never';
    return new Date(date).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const activeKeys = apiKeys.filter(k => k.status === 'active');
  const revokedKeys = apiKeys.filter(k => k.status === 'revoked' || k.status === 'expired');

  return (
    <Card className="bg-slate-900 border-slate-800">
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle className="text-white flex items-center gap-2">
            <KeyIcon />
            MCP API Keys
          </CardTitle>
          <CardDescription className="text-slate-400">
            Manage API keys for MCP (Model Context Protocol) access
          </CardDescription>
        </div>
        <div className="flex items-center gap-2">
          {onDocsClick && (
            <Button variant="outline" size="sm" onClick={onDocsClick}>
              <EyeIcon />
              <span className="ml-2">View Docs</span>
            </Button>
          )}
          <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
            <DialogTrigger asChild>
              <Button className="bg-emerald-600 hover:bg-emerald-700">
                <PlusIcon />
                <span className="ml-2">Create Key</span>
              </Button>
            </DialogTrigger>
            <DialogContent className="bg-slate-900 border-slate-800 text-white sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Create API Key</DialogTitle>
                <DialogDescription className="text-slate-400">
                  Create a new API key for MCP access. The key will only be shown once.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label>Name</Label>
                  <Input
                    placeholder="e.g., Production Claude Code"
                    value={createForm.name}
                    onChange={(e) => setCreateForm(prev => ({ ...prev, name: e.target.value }))}
                    className="bg-slate-800 border-slate-700"
                  />
                </div>

                <div className="space-y-2">
                  <Label>Description (optional)</Label>
                  <Input
                    placeholder="What is this key used for?"
                    value={createForm.description}
                    onChange={(e) => setCreateForm(prev => ({ ...prev, description: e.target.value }))}
                    className="bg-slate-800 border-slate-700"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Environment</Label>
                    <Select
                      value={createForm.environment}
                      onValueChange={(v) => setCreateForm(prev => ({ ...prev, environment: v as 'live' | 'test' }))}
                    >
                      <SelectTrigger className="bg-slate-800 border-slate-700">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="live">Live</SelectItem>
                        <SelectItem value="test">Test</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label>Role</Label>
                    <Select
                      value={createForm.role}
                      onValueChange={(v) => setCreateForm(prev => ({ ...prev, role: v as ApiKeyRole }))}
                    >
                      <SelectTrigger className="bg-slate-800 border-slate-700">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="viewer">Viewer (read-only)</SelectItem>
                        <SelectItem value="developer">Developer</SelectItem>
                        <SelectItem value="admin">Admin</SelectItem>
                        <SelectItem value="service">Service</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Permissions</Label>
                  <div className="flex gap-4">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <Checkbox
                        checked={createForm.scopes.includes('read')}
                        onCheckedChange={() => toggleScope('read')}
                      />
                      <span className="text-sm">Read</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <Checkbox
                        checked={createForm.scopes.includes('write')}
                        onCheckedChange={() => toggleScope('write')}
                      />
                      <span className="text-sm">Write</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <Checkbox
                        checked={createForm.scopes.includes('admin')}
                        onCheckedChange={() => toggleScope('admin')}
                      />
                      <span className="text-sm">Admin</span>
                    </label>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Expiration</Label>
                  <Select
                    value={createForm.expiresIn}
                    onValueChange={(v) => setCreateForm(prev => ({ ...prev, expiresIn: v as typeof createForm.expiresIn }))}
                  >
                    <SelectTrigger className="bg-slate-800 border-slate-700">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="never">Never expires</SelectItem>
                      <SelectItem value="30d">30 days</SelectItem>
                      <SelectItem value="90d">90 days</SelectItem>
                      <SelectItem value="1y">1 year</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setShowCreateDialog(false)}>
                  Cancel
                </Button>
                <Button
                  className="bg-emerald-600 hover:bg-emerald-700"
                  onClick={handleCreateKey}
                  disabled={isCreating || !createForm.name.trim() || createForm.scopes.length === 0}
                >
                  {isCreating ? <LoaderIcon /> : 'Create Key'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Error display */}
        {error && (
          <div className="p-3 bg-red-900/20 border border-red-900/50 rounded-lg text-red-300 text-sm flex items-center gap-2">
            <AlertIcon />
            {error}
            <Button variant="ghost" size="sm" className="ml-auto" onClick={clearError}>
              Dismiss
            </Button>
          </div>
        )}

        {/* Loading state */}
        {loading && apiKeys.length === 0 ? (
          <div className="flex items-center justify-center py-8">
            <LoaderIcon />
            <span className="ml-2 text-slate-400">Loading API keys...</span>
          </div>
        ) : apiKeys.length === 0 ? (
          <div className="text-center py-8">
            <div className="text-slate-400 mb-4">No API keys yet</div>
            <p className="text-sm text-slate-500 mb-4">
              Create an API key to connect Claude Code, Cursor, or other AI tools to your database.
            </p>
          </div>
        ) : (
          <>
            {/* Active keys */}
            {activeKeys.length > 0 && (
              <div className="space-y-3">
                {activeKeys.map((key) => (
                  <div
                    key={key.id}
                    className="p-4 bg-slate-800/50 rounded-lg border border-slate-700"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-white">{key.name}</span>
                        {getStatusBadge(key)}
                        {getEnvironmentBadge(key.environment)}
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-blue-400 hover:text-blue-300"
                          onClick={() => {
                            setKeyToRotate(key);
                            setShowRotateDialog(true);
                          }}
                        >
                          <RefreshIcon />
                          <span className="ml-1">Rotate</span>
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-red-400 hover:text-red-300"
                          onClick={() => {
                            setKeyToRevoke(key);
                            setShowRevokeDialog(true);
                          }}
                        >
                          <TrashIcon />
                          <span className="ml-1">Revoke</span>
                        </Button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                      <div>
                        <span className="text-slate-500">Key prefix:</span>
                        <code className="ml-2 text-emerald-400 font-mono">{key.keyPrefix}...{key.keyHint}</code>
                      </div>
                      <div>
                        <span className="text-slate-500">Scopes:</span>
                        <span className="ml-2 text-slate-300">{key.scopes.join(', ')}</span>
                      </div>
                      <div>
                        <span className="text-slate-500">Last used:</span>
                        <span className="ml-2 text-slate-300">{formatDate(key.lastUsedAt)}</span>
                      </div>
                      <div>
                        <span className="text-slate-500">Expires:</span>
                        <span className="ml-2 text-slate-300">{formatDate(key.expiresAt)}</span>
                      </div>
                    </div>

                    {key.description && (
                      <div className="mt-2 text-sm text-slate-400">
                        {key.description}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Revoked keys (collapsed) */}
            {revokedKeys.length > 0 && (
              <details className="group">
                <summary className="cursor-pointer text-sm text-slate-500 hover:text-slate-400">
                  {revokedKeys.length} revoked/expired key{revokedKeys.length > 1 ? 's' : ''}
                </summary>
                <div className="mt-2 space-y-2">
                  {revokedKeys.map((key) => (
                    <div
                      key={key.id}
                      className="p-3 bg-slate-800/30 rounded-lg border border-slate-800 opacity-60"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-slate-400">{key.name}</span>
                        {getStatusBadge(key)}
                        <span className="text-xs text-slate-500 ml-auto">
                          {key.status === 'revoked' && key.revokedAt
                            ? `Revoked ${formatDate(key.revokedAt)}`
                            : `Expired ${formatDate(key.expiresAt)}`}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </details>
            )}
          </>
        )}
      </CardContent>

      {/* Key Revealed Dialog */}
      <Dialog open={showKeyRevealedDialog} onOpenChange={handleCloseKeyRevealedDialog}>
        <DialogContent className="bg-slate-900 border-slate-800 text-white sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-emerald-400">
              <CheckIcon />
              API Key Created
            </DialogTitle>
            <DialogDescription className="text-slate-400">
              Copy your API key now. You won&apos;t be able to see it again!
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <div className="p-4 bg-slate-950 rounded-lg border border-slate-700">
              <div className="flex items-center gap-2">
                <code className="flex-1 text-emerald-400 font-mono text-sm break-all">
                  {newKey?.key}
                </code>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleCopyKey}
                  className="shrink-0"
                >
                  {copiedKey ? <CheckIcon /> : <CopyIcon />}
                </Button>
              </div>
            </div>
            <div className="mt-4 p-3 bg-yellow-900/20 border border-yellow-900/50 rounded-lg">
              <div className="flex items-start gap-2 text-yellow-300 text-sm">
                <AlertIcon />
                <div>
                  <strong>Important:</strong> Store this key securely. It will not be shown again.
                  If you lose it, you&apos;ll need to revoke this key and create a new one.
                </div>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              className="bg-emerald-600 hover:bg-emerald-700 w-full"
              onClick={handleCloseKeyRevealedDialog}
            >
              I&apos;ve copied my key
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Revoke Confirmation Dialog */}
      <Dialog open={showRevokeDialog} onOpenChange={setShowRevokeDialog}>
        <DialogContent className="bg-slate-900 border-slate-800 text-white">
          <DialogHeader>
            <DialogTitle className="text-red-400">Revoke API Key</DialogTitle>
            <DialogDescription className="text-slate-400">
              Are you sure you want to revoke &quot;{keyToRevoke?.name}&quot;? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <Label>Reason (optional)</Label>
            <Input
              placeholder="Why is this key being revoked?"
              value={revokeReason}
              onChange={(e) => setRevokeReason(e.target.value)}
              className="mt-2 bg-slate-800 border-slate-700"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowRevokeDialog(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleRevokeKey}
              disabled={loading}
            >
              {loading ? <LoaderIcon /> : 'Revoke Key'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Rotate Confirmation Dialog */}
      <Dialog open={showRotateDialog} onOpenChange={setShowRotateDialog}>
        <DialogContent className="bg-slate-900 border-slate-800 text-white">
          <DialogHeader>
            <DialogTitle>Rotate API Key</DialogTitle>
            <DialogDescription className="text-slate-400">
              This will generate a new key with the same permissions and revoke the old key.
              Make sure to update your applications with the new key.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4 p-3 bg-yellow-900/20 border border-yellow-900/50 rounded-lg">
            <div className="flex items-start gap-2 text-yellow-300 text-sm">
              <AlertIcon />
              <div>
                The current key <code className="text-emerald-400">{keyToRotate?.keyPrefix}...{keyToRotate?.keyHint}</code> will
                stop working immediately after rotation.
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowRotateDialog(false)}>
              Cancel
            </Button>
            <Button
              className="bg-blue-600 hover:bg-blue-700"
              onClick={handleRotateKey}
              disabled={loading}
            >
              {loading ? <LoaderIcon /> : 'Rotate Key'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
