"use client";

import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useProject } from "@/contexts/ProjectContext";
import { api, APIError } from "@/lib/api";
import { Users, UserPlus, MoreHorizontal, Shield, Code, Eye, Crown, Loader2, Mail, Trash2 } from "lucide-react";

interface TeamMember {
  id: string;
  email: string;
  role: "owner" | "admin" | "developer" | "viewer";
  status: "active" | "suspended" | "pending";
  createdAt: string;
  lastActiveAt?: string;
}

const roleIcons = {
  owner: Crown,
  admin: Shield,
  developer: Code,
  viewer: Eye,
};

const roleColors = {
  owner: "bg-amber-500/20 text-amber-400 border-amber-500/30",
  admin: "bg-purple-500/20 text-purple-400 border-purple-500/30",
  developer: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  viewer: "bg-slate-500/20 text-slate-400 border-slate-500/30",
};

const statusColors = {
  active: "bg-emerald-500/20 text-emerald-400",
  suspended: "bg-red-500/20 text-red-400",
  pending: "bg-amber-500/20 text-amber-400",
};

export default function TeamPage() {
  const { currentProject, isLoading: projectLoading } = useProject();
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Invite modal state
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"admin" | "developer" | "viewer">("developer");
  const [inviting, setInviting] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);

  const fetchMembers = useCallback(async () => {
    if (!currentProject?.slug) return;

    setLoading(true);
    setError(null);

    try {
      const result = await api.users.list();
      setMembers(result.users || []);
    } catch (err) {
      setError(err instanceof APIError ? err.message : "Failed to load team members");
    } finally {
      setLoading(false);
    }
  }, [currentProject?.slug]);

  useEffect(() => {
    if (currentProject?.slug) {
      fetchMembers();
    }
  }, [currentProject?.slug, fetchMembers]);

  const handleInvite = async () => {
    if (!inviteEmail.trim()) return;

    setInviting(true);
    setInviteError(null);

    try {
      await api.users.invite({ email: inviteEmail, role: inviteRole });
      setInviteOpen(false);
      setInviteEmail("");
      setInviteRole("developer");
      fetchMembers();
    } catch (err) {
      setInviteError(err instanceof APIError ? err.message : "Failed to send invitation");
    } finally {
      setInviting(false);
    }
  };

  const handleUpdateRole = async (userId: string, newRole: string) => {
    try {
      await api.users.update(userId, { role: newRole });
      fetchMembers();
    } catch (err) {
      // Handle error
    }
  };

  const handleRemove = async (userId: string) => {
    if (!confirm("Are you sure you want to remove this team member?")) return;

    try {
      await api.users.remove(userId);
      fetchMembers();
    } catch (err) {
      // Handle error
    }
  };

  if (projectLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!currentProject) {
    return (
      <div className="space-y-6">
        <Card>
          <CardContent className="py-12 text-center">
            <Users className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
            <h3 className="text-lg font-medium text-foreground mb-2">No project selected</h3>
            <p className="text-muted-foreground">
              Select a project from the sidebar to manage team members.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Team</h1>
          <p className="text-muted-foreground">
            Manage who has access to {currentProject.name}
          </p>
        </div>
        <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
          <DialogTrigger asChild>
            <Button>
              <UserPlus className="h-4 w-4 mr-2" />
              Invite Member
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Invite Team Member</DialogTitle>
              <DialogDescription>
                Send an invitation to join {currentProject.name}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="invite-email">Email address</Label>
                <Input
                  id="invite-email"
                  type="email"
                  placeholder="colleague@company.com"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="invite-role">Role</Label>
                <Select value={inviteRole} onValueChange={(v) => setInviteRole(v as typeof inviteRole)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="admin">
                      <div className="flex items-center gap-2">
                        <Shield className="h-4 w-4 text-purple-400" />
                        <span>Admin</span>
                      </div>
                    </SelectItem>
                    <SelectItem value="developer">
                      <div className="flex items-center gap-2">
                        <Code className="h-4 w-4 text-blue-400" />
                        <span>Developer</span>
                      </div>
                    </SelectItem>
                    <SelectItem value="viewer">
                      <div className="flex items-center gap-2">
                        <Eye className="h-4 w-4 text-slate-400" />
                        <span>Viewer</span>
                      </div>
                    </SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  {inviteRole === "admin" && "Full access to project settings and team management"}
                  {inviteRole === "developer" && "Can view and modify database, functions, and storage"}
                  {inviteRole === "viewer" && "Read-only access to project resources"}
                </p>
              </div>
              {inviteError && (
                <p className="text-sm text-red-400">{inviteError}</p>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setInviteOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleInvite} disabled={inviting || !inviteEmail.trim()}>
                {inviting ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Sending...
                  </>
                ) : (
                  <>
                    <Mail className="h-4 w-4 mr-2" />
                    Send Invitation
                  </>
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Team Members */}
      <Card>
        <CardHeader>
          <CardTitle>Team Members</CardTitle>
          <CardDescription>
            {members.length} {members.length === 1 ? "member" : "members"} with access to this project
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : error ? (
            <div className="text-center py-8">
              <p className="text-red-400">{error}</p>
              <Button variant="outline" onClick={fetchMembers} className="mt-4">
                Retry
              </Button>
            </div>
          ) : members.length === 0 ? (
            <div className="text-center py-8">
              <Users className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <h3 className="text-lg font-medium text-foreground mb-2">No team members yet</h3>
              <p className="text-muted-foreground mb-4">
                Invite your first team member to collaborate on this project.
              </p>
              <Button onClick={() => setInviteOpen(true)}>
                <UserPlus className="h-4 w-4 mr-2" />
                Invite Member
              </Button>
            </div>
          ) : (
            <div className="space-y-2">
              {members.map((member) => {
                const RoleIcon = roleIcons[member.role];
                return (
                  <div
                    key={member.id}
                    className="flex items-center justify-between p-4 rounded-lg border border-border bg-muted/30"
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                        <span className="text-sm font-medium text-primary">
                          {member.email[0].toUpperCase()}
                        </span>
                      </div>
                      <div>
                        <div className="font-medium text-foreground">{member.email}</div>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge variant="outline" className={roleColors[member.role]}>
                            <RoleIcon className="h-3 w-3 mr-1" />
                            {member.role.charAt(0).toUpperCase() + member.role.slice(1)}
                          </Badge>
                          {member.status !== "active" && (
                            <Badge className={statusColors[member.status]}>
                              {member.status}
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>
                    {member.role !== "owner" && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => handleUpdateRole(member.id, "admin")}>
                            <Shield className="h-4 w-4 mr-2 text-purple-400" />
                            Make Admin
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleUpdateRole(member.id, "developer")}>
                            <Code className="h-4 w-4 mr-2 text-blue-400" />
                            Make Developer
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleUpdateRole(member.id, "viewer")}>
                            <Eye className="h-4 w-4 mr-2 text-slate-400" />
                            Make Viewer
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className="text-red-400"
                            onClick={() => handleRemove(member.id)}
                          >
                            <Trash2 className="h-4 w-4 mr-2" />
                            Remove from Team
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Role Descriptions */}
      <Card>
        <CardHeader>
          <CardTitle>Role Permissions</CardTitle>
          <CardDescription>
            What each role can do in your project
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-lg border border-border">
              <div className="flex items-center gap-2 mb-2">
                <Crown className="h-5 w-5 text-amber-400" />
                <span className="font-medium text-foreground">Owner</span>
              </div>
              <p className="text-sm text-muted-foreground">
                Full access including billing, deletion, and ownership transfer
              </p>
            </div>
            <div className="p-4 rounded-lg border border-border">
              <div className="flex items-center gap-2 mb-2">
                <Shield className="h-5 w-5 text-purple-400" />
                <span className="font-medium text-foreground">Admin</span>
              </div>
              <p className="text-sm text-muted-foreground">
                Manage team, settings, and all project resources
              </p>
            </div>
            <div className="p-4 rounded-lg border border-border">
              <div className="flex items-center gap-2 mb-2">
                <Code className="h-5 w-5 text-blue-400" />
                <span className="font-medium text-foreground">Developer</span>
              </div>
              <p className="text-sm text-muted-foreground">
                Full access to database, functions, storage, and API keys
              </p>
            </div>
            <div className="p-4 rounded-lg border border-border">
              <div className="flex items-center gap-2 mb-2">
                <Eye className="h-5 w-5 text-slate-400" />
                <span className="font-medium text-foreground">Viewer</span>
              </div>
              <p className="text-sm text-muted-foreground">
                Read-only access to view project data and logs
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
