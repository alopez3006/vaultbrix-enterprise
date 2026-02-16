"use client";

import { useEffect, useState, useCallback } from "react";
import { useSession } from "next-auth/react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ShieldCheck,
  Plus,
  Mail,
  Calendar,
  Clock,
  Trash2,
  UserX,
  UserCheck,
} from "lucide-react";

interface SuperAdmin {
  id: string;
  email: string;
  role: "super_admin" | "support";
  status: "active" | "suspended";
  grantedBy: string | null;
  grantedAt: string;
  lastLoginAt: string | null;
}

export default function AdminSuperAdminsPage() {
  const { data: session } = useSession();
  const [admins, setAdmins] = useState<SuperAdmin[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Add dialog state
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [newRole, setNewRole] = useState<"super_admin" | "support">(
    "super_admin"
  );
  const [adding, setAdding] = useState(false);

  // Remove dialog state
  const [removeDialogOpen, setRemoveDialogOpen] = useState(false);
  const [adminToRemove, setAdminToRemove] = useState<SuperAdmin | null>(null);
  const [removing, setRemoving] = useState(false);

  const fetchAdmins = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.admin.getSuperAdmins();
      setAdmins(result.admins);
    } catch (err) {
      console.error("Failed to fetch super admins:", err);
      setError("Failed to load super admins");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAdmins();
  }, [fetchAdmins]);

  const handleAddAdmin = async () => {
    if (!newEmail.trim()) return;
    setAdding(true);
    try {
      await api.admin.addSuperAdmin({ email: newEmail, role: newRole });
      setAddDialogOpen(false);
      setNewEmail("");
      setNewRole("super_admin");
      fetchAdmins();
    } catch (err) {
      console.error("Failed to add super admin:", err);
      alert("Failed to add super admin. Make sure the email is valid.");
    } finally {
      setAdding(false);
    }
  };

  const handleRemoveAdmin = async () => {
    if (!adminToRemove) return;
    setRemoving(true);
    try {
      await api.admin.removeSuperAdmin(adminToRemove.email);
      setRemoveDialogOpen(false);
      setAdminToRemove(null);
      fetchAdmins();
    } catch (err) {
      console.error("Failed to remove super admin:", err);
      alert("Failed to remove super admin");
    } finally {
      setRemoving(false);
    }
  };

  const handleSuspendAdmin = async (email: string) => {
    try {
      await api.admin.updateSuperAdmin(email, { status: "suspended" });
      fetchAdmins();
    } catch (err) {
      console.error("Failed to suspend admin:", err);
      alert("Failed to suspend admin");
    }
  };

  const handleActivateAdmin = async (email: string) => {
    try {
      await api.admin.updateSuperAdmin(email, { status: "active" });
      fetchAdmins();
    } catch (err) {
      console.error("Failed to activate admin:", err);
      alert("Failed to activate admin");
    }
  };

  const currentUserEmail = session?.user?.email;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Super Admins</h1>
          <p className="text-muted-foreground mt-1">
            Manage platform-level administrator accounts.
          </p>
        </div>
        <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
          <DialogTrigger asChild>
            <Button className="bg-red-500 hover:bg-red-600">
              <Plus className="h-4 w-4 mr-2" />
              Add Super Admin
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Super Admin</DialogTitle>
              <DialogDescription>
                Grant super admin privileges to a user. They will have full
                access to all tenants and platform management.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Email Address</label>
                <Input
                  placeholder="admin@example.com"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  type="email"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Role</label>
                <Select
                  value={newRole}
                  onValueChange={(v) =>
                    setNewRole(v as "super_admin" | "support")
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="super_admin">
                      Super Admin - Full access
                    </SelectItem>
                    <SelectItem value="support">
                      Support - Read-only access
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setAddDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button
                className="bg-red-500 hover:bg-red-600"
                onClick={handleAddAdmin}
                disabled={adding || !newEmail.trim()}
              >
                {adding ? "Adding..." : "Add Admin"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-4 text-red-400">
          {error}
        </div>
      )}

      {/* Super Admins Table */}
      <div className="bg-card border border-border rounded-lg overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="border-border hover:bg-transparent">
              <TableHead>Admin</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Granted By</TableHead>
              <TableHead>Granted At</TableHead>
              <TableHead>Last Login</TableHead>
              <TableHead className="w-[100px]">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-8">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-red-500 mx-auto"></div>
                </TableCell>
              </TableRow>
            ) : admins.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={7}
                  className="text-center py-8 text-muted-foreground"
                >
                  No super admins found.
                </TableCell>
              </TableRow>
            ) : (
              admins.map((admin) => (
                <TableRow key={admin.id} className="border-border">
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-red-400" />
                      <div>
                        <div className="font-medium flex items-center gap-2">
                          <Mail className="h-3 w-3 text-muted-foreground" />
                          {admin.email}
                          {admin.email === currentUserEmail && (
                            <span className="text-xs bg-blue-500/10 text-blue-400 px-2 py-0.5 rounded">
                              You
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <span
                      className={`text-xs px-2 py-1 rounded ${
                        admin.role === "super_admin"
                          ? "bg-red-500/10 text-red-400"
                          : "bg-blue-500/10 text-blue-400"
                      }`}
                    >
                      {admin.role === "super_admin" ? "Super Admin" : "Support"}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span
                      className={`text-xs px-2 py-1 rounded ${
                        admin.status === "active"
                          ? "bg-emerald-500/10 text-emerald-400"
                          : "bg-amber-500/10 text-amber-400"
                      }`}
                    >
                      {admin.status}
                    </span>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {admin.grantedBy || "System"}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1 text-sm text-muted-foreground">
                      <Calendar className="h-3 w-3" />
                      {new Date(admin.grantedAt).toLocaleDateString()}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1 text-sm text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      {admin.lastLoginAt
                        ? new Date(admin.lastLoginAt).toLocaleDateString()
                        : "Never"}
                    </div>
                  </TableCell>
                  <TableCell>
                    {admin.email !== currentUserEmail && (
                      <div className="flex items-center gap-1">
                        {admin.status === "active" ? (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleSuspendAdmin(admin.email)}
                            title="Suspend"
                          >
                            <UserX className="h-4 w-4 text-amber-400" />
                          </Button>
                        ) : (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleActivateAdmin(admin.email)}
                            title="Activate"
                          >
                            <UserCheck className="h-4 w-4 text-emerald-400" />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            setAdminToRemove(admin);
                            setRemoveDialogOpen(true);
                          }}
                          title="Remove"
                        >
                          <Trash2 className="h-4 w-4 text-red-400" />
                        </Button>
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Remove Confirmation Dialog */}
      <AlertDialog open={removeDialogOpen} onOpenChange={setRemoveDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Super Admin</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to remove{" "}
              <strong>{adminToRemove?.email}</strong> from super admins? They
              will lose all platform-level access immediately.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-500 hover:bg-red-600"
              onClick={handleRemoveAdmin}
              disabled={removing}
            >
              {removing ? "Removing..." : "Remove Admin"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
