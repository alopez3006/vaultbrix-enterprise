"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { FolderOpen } from "lucide-react";
import { useStorage } from "@/hooks/useApi";
import { useProject } from "@/contexts/ProjectContext";
import type { Bucket } from "@/lib/api";

export default function StoragePage() {
  const { currentProject, isLoading: projectLoading, isAuthenticated } = useProject();
  const {
    buckets,
    loading,
    error,
    fetchBuckets,
    createBucket,
    updateBucket,
    deleteBucket,
  } = useStorage();

  // Dialog states
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  // Form states
  const [newBucketName, setNewBucketName] = useState("");
  const [isPublic, setIsPublic] = useState(false);
  const [fileSizeLimit, setFileSizeLimit] = useState("");
  const [allowedMimeTypes, setAllowedMimeTypes] = useState("");

  // Selected bucket for editing
  const [selectedBucket, setSelectedBucket] = useState<Bucket | null>(null);

  // Fetch buckets when project is ready (authenticated + project selected)
  useEffect(() => {
    if (isAuthenticated && currentProject) {
      fetchBuckets();
    }
  }, [isAuthenticated, currentProject, fetchBuckets]);

  // Calculate stats - use optional chaining for defensive programming
  const totalStorage = Array.isArray(buckets) ? buckets.reduce((sum, b) => sum + (b?.totalSize ?? 0), 0) : 0;
  const totalFiles = Array.isArray(buckets) ? buckets.reduce((sum, b) => sum + (b?.objectCount ?? 0), 0) : 0;

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
  };

  const handleCreateBucket = async () => {
    if (!newBucketName.trim()) return;

    const result = await createBucket({
      name: newBucketName.toLowerCase().replace(/\s+/g, "-"),
      public: isPublic,
      fileSizeLimit: fileSizeLimit ? parseInt(fileSizeLimit) * 1024 * 1024 : undefined,
      allowedMimeTypes: allowedMimeTypes ? allowedMimeTypes.split(",").map((s) => s.trim()) : undefined,
    });

    if (result) {
      setCreateDialogOpen(false);
      setNewBucketName("");
      setIsPublic(false);
      setFileSizeLimit("");
      setAllowedMimeTypes("");
    }
  };

  const handleEditBucket = async () => {
    if (!selectedBucket) return;

    const result = await updateBucket(selectedBucket.id, {
      public: isPublic,
      fileSizeLimit: fileSizeLimit ? parseInt(fileSizeLimit) * 1024 * 1024 : undefined,
      allowedMimeTypes: allowedMimeTypes ? allowedMimeTypes.split(",").map((s) => s.trim()) : undefined,
    });

    if (result) {
      setEditDialogOpen(false);
      setSelectedBucket(null);
    }
  };

  const handleDeleteBucket = async () => {
    if (!selectedBucket) return;

    const success = await deleteBucket(selectedBucket.id);
    if (success) {
      setDeleteDialogOpen(false);
      setSelectedBucket(null);
    }
  };

  const openEditDialog = (bucket: Bucket) => {
    setSelectedBucket(bucket);
    setIsPublic(bucket.public);
    setFileSizeLimit(bucket.fileSizeLimit ? String(bucket.fileSizeLimit / 1024 / 1024) : "");
    setAllowedMimeTypes(bucket.allowedMimeTypes?.join(", ") || "");
    setEditDialogOpen(true);
  };

  const openDeleteDialog = (bucket: Bucket) => {
    setSelectedBucket(bucket);
    setDeleteDialogOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Storage</h1>
          <p className="text-muted-foreground">Manage files and buckets</p>
        </div>
        <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
          <DialogTrigger asChild>
            <Button className="bg-emerald-600 hover:bg-emerald-700">
              + New Bucket
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create New Bucket</DialogTitle>
              <DialogDescription>
                Create a new storage bucket for your files.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Bucket Name</Label>
                <Input
                  value={newBucketName}
                  onChange={(e) => setNewBucketName(e.target.value)}
                  placeholder="my-bucket"
                  className="bg-muted border-border"
                />
              </div>
              <div className="space-y-2">
                <Label>File Size Limit (MB)</Label>
                <Input
                  type="number"
                  value={fileSizeLimit}
                  onChange={(e) => setFileSizeLimit(e.target.value)}
                  placeholder="50"
                  className="bg-muted border-border"
                />
              </div>
              <div className="space-y-2">
                <Label>Allowed MIME Types (comma-separated)</Label>
                <Input
                  value={allowedMimeTypes}
                  onChange={(e) => setAllowedMimeTypes(e.target.value)}
                  placeholder="image/*, application/pdf"
                  className="bg-muted border-border"
                />
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="public"
                  checked={isPublic}
                  onChange={(e) => setIsPublic(e.target.checked)}
                  className="rounded"
                />
                <Label htmlFor="public">
                  Make bucket public
                </Label>
              </div>
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setCreateDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button
                onClick={handleCreateBucket}
                disabled={!newBucketName.trim() || loading}
                className="bg-emerald-600 hover:bg-emerald-700"
              >
                {loading ? "Creating..." : "Create Bucket"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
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
            <CardDescription>Total Storage</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-foreground">{formatBytes(totalStorage)}</div>
            <div className="flex items-center gap-2 mt-1">
              <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-500 rounded-full"
                  style={{ width: `${Math.min((totalStorage / (8 * 1024 * 1024 * 1024)) * 100, 100)}%` }}
                />
              </div>
              <span className="text-xs text-muted-foreground">of 8 GB</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Buckets</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-foreground">{buckets.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Files</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-foreground">{totalFiles.toLocaleString()}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Public Buckets</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-foreground">
              {buckets.filter((b) => b.public).length}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Buckets */}
      <Card>
        <CardHeader>
          <CardTitle>Buckets</CardTitle>
          <CardDescription>Storage containers for your files</CardDescription>
        </CardHeader>
        <CardContent>
          {loading && buckets.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">Loading buckets...</div>
          ) : buckets.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No buckets yet. Create your first bucket to get started.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {buckets.map((bucket) => (
                <div
                  key={bucket.id}
                  className="p-4 bg-muted/50 rounded-lg border border-border hover:border-border transition"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <FolderOpen className="h-6 w-6 text-muted-foreground" />
                      <code className="text-emerald-400 font-mono">{bucket.name}</code>
                    </div>
                    {bucket.public ? (
                      <Badge variant="outline" className="border-yellow-500/50 text-yellow-400">
                        Public
                      </Badge>
                    ) : (
                      <Badge variant="outline">
                        Private
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-center justify-between text-sm text-muted-foreground mb-3">
                    <span>{bucket.objectCount || 0} files</span>
                    <span>{formatBytes(bucket.totalSize || 0)}</span>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openEditDialog(bucket)}
                      className="flex-1"
                    >
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openDeleteDialog(bucket)}
                      className="border-red-500/50 text-red-400 hover:bg-red-500/10 hover:border-red-500"
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Edit Bucket Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Bucket: {selectedBucket?.name}</DialogTitle>
            <DialogDescription>
              Update bucket settings and policies.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>File Size Limit (MB)</Label>
              <Input
                type="number"
                value={fileSizeLimit}
                onChange={(e) => setFileSizeLimit(e.target.value)}
                placeholder="50"
                className="bg-muted border-border"
              />
            </div>
            <div className="space-y-2">
              <Label>Allowed MIME Types (comma-separated)</Label>
              <Input
                value={allowedMimeTypes}
                onChange={(e) => setAllowedMimeTypes(e.target.value)}
                placeholder="image/*, application/pdf"
                className="bg-muted border-border"
              />
            </div>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="editPublic"
                checked={isPublic}
                onChange={(e) => setIsPublic(e.target.checked)}
                className="rounded"
              />
              <Label htmlFor="editPublic">
                Make bucket public
              </Label>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setEditDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              onClick={handleEditBucket}
              disabled={loading}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              {loading ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Bucket Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Bucket</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete <strong>{selectedBucket?.name}</strong>? This action cannot be undone and all files will be permanently deleted.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              onClick={handleDeleteBucket}
              disabled={loading}
              className="bg-red-600 hover:bg-red-700"
            >
              {loading ? "Deleting..." : "Delete Bucket"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
