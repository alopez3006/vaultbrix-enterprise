"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useUsers, useAuthSettings } from "@/hooks/useApi";
import type { User, AuthProvider } from "@/lib/api";
import { Mail, Chrome, Github, Apple, KeyRound, Shield, Lock, UserPlus } from "lucide-react";

const providerIconComponents: Record<string, React.ComponentType<{ className?: string }>> = {
  email: Mail,
  google: Chrome,
  github: Github,
  apple: Apple,
  azure: Shield,
  saml: KeyRound,
  oidc: Lock,
};

export default function AuthPage() {
  const {
    users,
    loading: usersLoading,
    error: usersError,
    fetchUsers,
    inviteUser,
    updateUser,
    removeUser,
  } = useUsers();

  const {
    providers,
    security,
    loading: authLoading,
    error: authError,
    fetchSettings,
    toggleProvider,
    updateProvider,
    updateSecurity,
  } = useAuthSettings();

  // Dialog states
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false);
  const [editUserDialogOpen, setEditUserDialogOpen] = useState(false);
  const [configureProviderDialogOpen, setConfigureProviderDialogOpen] = useState(false);
  const [securityDialogOpen, setSecurityDialogOpen] = useState(false);

  // Form states
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("developer");
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [selectedProvider, setSelectedProvider] = useState<AuthProvider | null>(null);
  const [providerClientId, setProviderClientId] = useState("");
  const [providerClientSecret, setProviderClientSecret] = useState("");

  // Security settings form state (initialized when dialog opens)
  const [passwordMinLength, setPasswordMinLength] = useState(8);
  const [mfaEnabled, setMfaEnabled] = useState(false);
  const [sessionDuration, setSessionDuration] = useState(3600);

  useEffect(() => {
    fetchUsers();
    fetchSettings();
  }, [fetchUsers, fetchSettings]);

  // Open security dialog and initialize form with current values
  const openSecurityDialog = () => {
    if (security) {
      setPasswordMinLength(security.passwordMinLength);
      setMfaEnabled(security.mfaEnabled);
      setSessionDuration(security.sessionDuration);
    }
    setSecurityDialogOpen(true);
  };

  const loading = usersLoading || authLoading;
  const error = usersError || authError;

  const handleInviteUser = async () => {
    if (!inviteEmail.trim()) return;

    const result = await inviteUser(inviteEmail, inviteRole);
    if (result) {
      setInviteDialogOpen(false);
      setInviteEmail("");
      setInviteRole("developer");
    }
  };

  const handleUpdateUser = async () => {
    if (!selectedUser) return;

    const result = await updateUser(selectedUser.id, { role: selectedUser.role, status: selectedUser.status });
    if (result) {
      setEditUserDialogOpen(false);
      setSelectedUser(null);
    }
  };

  const handleRemoveUser = async (userId: string) => {
    await removeUser(userId);
  };

  const handleToggleProvider = async (provider: string, enabled: boolean) => {
    await toggleProvider(provider, enabled);
  };

  const handleConfigureProvider = async () => {
    if (!selectedProvider) return;

    const result = await updateProvider(selectedProvider.provider, {
      enabled: true,
      clientId: providerClientId,
    });

    if (result) {
      setConfigureProviderDialogOpen(false);
      setSelectedProvider(null);
      setProviderClientId("");
      setProviderClientSecret("");
    }
  };

  const handleUpdateSecurity = async () => {
    const result = await updateSecurity({
      passwordMinLength,
      mfaEnabled,
      sessionDuration,
    });

    if (result) {
      setSecurityDialogOpen(false);
    }
  };

  const openEditUserDialog = (user: User) => {
    setSelectedUser({ ...user });
    setEditUserDialogOpen(true);
  };

  const openConfigureProviderDialog = (provider: AuthProvider) => {
    setSelectedProvider(provider);
    setProviderClientId(provider.clientId || "");
    setConfigureProviderDialogOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Authentication</h1>
          <p className="text-muted-foreground">Manage users and auth providers</p>
        </div>
        <Button
          className="bg-emerald-600 hover:bg-emerald-700"
          onClick={() => setInviteDialogOpen(true)}
        >
          <UserPlus className="w-4 h-4 mr-2" />
          Add User
        </Button>
      </div>

      {/* Error Display */}
      {error && (
        <div className="p-4 bg-red-500/10 border border-red-500/50 rounded-lg text-red-400">
          {error}
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Users</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-foreground">{users.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Active Users</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-foreground">
              {users.filter((u) => u.status === "active").length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Pending Invites</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-foreground">
              {users.filter((u) => u.status === "pending").length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Auth Providers</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-foreground">
              {providers.filter((p) => p.enabled).length}
            </div>
            <div className="text-sm text-muted-foreground">of {providers.length} enabled</div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="users" className="w-full">
        <TabsList>
          <TabsTrigger value="users">
            Users
          </TabsTrigger>
          <TabsTrigger value="providers">
            Providers
          </TabsTrigger>
          <TabsTrigger value="policies">
            Security
          </TabsTrigger>
        </TabsList>

        <TabsContent value="users" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Team Members</CardTitle>
              <CardDescription>
                Manage access to your project
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loading && users.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">Loading users...</div>
              ) : users.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No users yet. Invite your first team member.
                </div>
              ) : (
                <table className="w-full">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left py-3 text-sm font-medium text-muted-foreground">Email</th>
                      <th className="text-left py-3 text-sm font-medium text-muted-foreground">Role</th>
                      <th className="text-left py-3 text-sm font-medium text-muted-foreground">Status</th>
                      <th className="text-left py-3 text-sm font-medium text-muted-foreground">Last Active</th>
                      <th className="text-right py-3 text-sm font-medium text-muted-foreground">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((user) => (
                      <tr key={user.id} className="border-b border-border/50">
                        <td className="py-3">
                          <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-foreground text-sm">
                              {user.email[0].toUpperCase()}
                            </div>
                            <div>
                              <div className="text-foreground">{user.email}</div>
                              {user.displayName && (
                                <div className="text-sm text-muted-foreground">{user.displayName}</div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-3">
                          <Badge
                            className={
                              user.role === "owner"
                                ? "bg-purple-600/20 text-purple-400 border-0"
                                : user.role === "admin"
                                ? "bg-blue-600/20 text-blue-400 border-0"
                                : "bg-muted text-muted-foreground border-0"
                            }
                          >
                            {user.role}
                          </Badge>
                        </td>
                        <td className="py-3">
                          <Badge
                            className={
                              user.status === "active"
                                ? "bg-emerald-600/20 text-emerald-400 border-0"
                                : user.status === "pending"
                                ? "bg-yellow-600/20 text-yellow-400 border-0"
                                : "bg-red-600/20 text-red-400 border-0"
                            }
                          >
                            {user.status}
                          </Badge>
                        </td>
                        <td className="py-3 text-muted-foreground">
                          {user.lastActiveAt
                            ? new Date(user.lastActiveAt).toLocaleDateString()
                            : "Never"}
                        </td>
                        <td className="py-3 text-right">
                          <div className="flex gap-2 justify-end">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openEditUserDialog(user)}
                            >
                              Edit
                            </Button>
                            {user.role !== "owner" && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="border-red-500/50 text-red-400 hover:bg-red-500/10"
                                onClick={() => handleRemoveUser(user.id)}
                              >
                                Remove
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="providers" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Auth Providers</CardTitle>
              <CardDescription>
                Configure authentication methods
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loading && providers.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">Loading providers...</div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {providers.map((provider) => {
                    const IconComponent = providerIconComponents[provider.provider.toLowerCase()] || Lock;
                    return (
                      <div
                        key={provider.provider}
                        className="flex items-center justify-between p-4 bg-muted/50 rounded-lg border border-border"
                      >
                        <div className="flex items-center gap-3">
                          <div className="text-muted-foreground">
                            <IconComponent className="w-6 h-6" />
                          </div>
                          <div>
                            <div className="text-foreground font-medium capitalize">{provider.provider}</div>
                            <div className="text-sm text-muted-foreground">
                              {provider.enabled
                                ? provider.clientId
                                  ? "Configured"
                                  : "Enabled (needs config)"
                                : "Not configured"}
                            </div>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          {provider.enabled && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openConfigureProviderDialog(provider)}
                            >
                              Configure
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant={provider.enabled ? "outline" : "default"}
                            className={
                              provider.enabled
                                ? "border-red-500/50 text-red-400 hover:bg-red-500/10"
                                : "bg-emerald-600 hover:bg-emerald-700"
                            }
                            onClick={() => handleToggleProvider(provider.provider, !provider.enabled)}
                            disabled={loading}
                          >
                            {provider.enabled ? "Disable" : "Enable"}
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="policies" className="mt-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Security Settings</CardTitle>
                <CardDescription>
                  Password and session policies
                </CardDescription>
              </div>
              <Button
                variant="outline"
                onClick={openSecurityDialog}
              >
                Edit Settings
              </Button>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
                  <div>
                    <div className="text-foreground font-medium">Minimum Password Length</div>
                    <div className="text-sm text-muted-foreground">
                      Passwords must be at least {security?.passwordMinLength || 8} characters
                    </div>
                  </div>
                  <Badge className="bg-emerald-600">{security?.passwordMinLength || 8} chars</Badge>
                </div>
                <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
                  <div>
                    <div className="text-foreground font-medium">Multi-Factor Authentication</div>
                    <div className="text-sm text-muted-foreground">
                      {security?.mfaEnabled ? "Users can enable MFA" : "MFA is disabled"}
                    </div>
                  </div>
                  <Badge className={security?.mfaEnabled ? "bg-emerald-600" : "bg-muted"}>
                    {security?.mfaEnabled ? "Enabled" : "Disabled"}
                  </Badge>
                </div>
                <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
                  <div>
                    <div className="text-foreground font-medium">Session Duration</div>
                    <div className="text-sm text-muted-foreground">
                      JWT tokens expire after {Math.round((security?.sessionDuration || 3600) / 3600)} hour(s)
                    </div>
                  </div>
                  <Badge variant="outline">
                    {Math.round((security?.sessionDuration || 3600) / 3600)}h
                  </Badge>
                </div>
                <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
                  <div>
                    <div className="text-foreground font-medium">Password Requirements</div>
                    <div className="text-sm text-muted-foreground">
                      {[
                        security?.passwordRequireUppercase && "uppercase",
                        security?.passwordRequireLowercase && "lowercase",
                        security?.passwordRequireNumber && "number",
                        security?.passwordRequireSymbol && "symbol",
                      ]
                        .filter(Boolean)
                        .join(", ") || "No special requirements"}
                    </div>
                  </div>
                  <Badge className="bg-emerald-600">Active</Badge>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Invite User Dialog */}
      <Dialog open={inviteDialogOpen} onOpenChange={setInviteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Invite User</DialogTitle>
            <DialogDescription>
              Send an invitation to join your project.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Email Address</Label>
              <Input
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="user@example.com"
              />
            </div>
            <div className="space-y-2">
              <Label>Role</Label>
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value)}
                className="w-full bg-background border border-border text-foreground rounded px-3 py-2"
              >
                <option value="viewer">Viewer - Read-only access</option>
                <option value="developer">Developer - Can edit code and data</option>
                <option value="admin">Admin - Full access except billing</option>
              </select>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setInviteDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              onClick={handleInviteUser}
              disabled={!inviteEmail.trim() || loading}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              {loading ? "Sending..." : "Send Invite"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit User Dialog */}
      <Dialog open={editUserDialogOpen} onOpenChange={setEditUserDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit User</DialogTitle>
            <DialogDescription>
              Update user role and status.
            </DialogDescription>
          </DialogHeader>
          {selectedUser && (
            <div className="space-y-4 py-4">
              <div className="text-foreground">{selectedUser.email}</div>
              <div className="space-y-2">
                <Label>Role</Label>
                <select
                  value={selectedUser.role}
                  onChange={(e) => setSelectedUser({ ...selectedUser, role: e.target.value as User['role'] })}
                  className="w-full bg-background border border-border text-foreground rounded px-3 py-2"
                  disabled={selectedUser.role === "owner"}
                >
                  <option value="viewer">Viewer</option>
                  <option value="developer">Developer</option>
                  <option value="admin">Admin</option>
                  {selectedUser.role === "owner" && <option value="owner">Owner</option>}
                </select>
              </div>
              <div className="space-y-2">
                <Label>Status</Label>
                <select
                  value={selectedUser.status}
                  onChange={(e) => setSelectedUser({ ...selectedUser, status: e.target.value as User['status'] })}
                  className="w-full bg-background border border-border text-foreground rounded px-3 py-2"
                >
                  <option value="active">Active</option>
                  <option value="suspended">Suspended</option>
                </select>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setEditUserDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              onClick={handleUpdateUser}
              disabled={loading}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              {loading ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Configure Provider Dialog */}
      <Dialog open={configureProviderDialogOpen} onOpenChange={setConfigureProviderDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="capitalize">
              Configure {selectedProvider?.provider}
            </DialogTitle>
            <DialogDescription>
              Enter your OAuth credentials.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Client ID</Label>
              <Input
                value={providerClientId}
                onChange={(e) => setProviderClientId(e.target.value)}
                placeholder="Enter client ID"
              />
            </div>
            <div className="space-y-2">
              <Label>Client Secret</Label>
              <Input
                type="password"
                value={providerClientSecret}
                onChange={(e) => setProviderClientSecret(e.target.value)}
                placeholder="Enter client secret"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setConfigureProviderDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              onClick={handleConfigureProvider}
              disabled={!providerClientId.trim() || loading}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              {loading ? "Saving..." : "Save Configuration"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Security Settings Dialog */}
      <Dialog open={securityDialogOpen} onOpenChange={setSecurityDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Security Settings</DialogTitle>
            <DialogDescription>
              Configure password and session policies.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Minimum Password Length</Label>
              <Input
                type="number"
                min={6}
                max={128}
                value={passwordMinLength}
                onChange={(e) => setPasswordMinLength(parseInt(e.target.value))}
              />
            </div>
            <div className="space-y-2">
              <Label>Session Duration (seconds)</Label>
              <select
                value={sessionDuration}
                onChange={(e) => setSessionDuration(parseInt(e.target.value))}
                className="w-full bg-background border border-border text-foreground rounded px-3 py-2"
              >
                <option value={3600}>1 hour</option>
                <option value={86400}>24 hours</option>
                <option value={604800}>7 days</option>
                <option value={2592000}>30 days</option>
              </select>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="mfaEnabled"
                checked={mfaEnabled}
                onChange={(e) => setMfaEnabled(e.target.checked)}
                className="rounded border-border bg-background"
              />
              <Label htmlFor="mfaEnabled">
                Enable Multi-Factor Authentication
              </Label>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setSecurityDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              onClick={handleUpdateSecurity}
              disabled={loading}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              {loading ? "Saving..." : "Save Settings"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
