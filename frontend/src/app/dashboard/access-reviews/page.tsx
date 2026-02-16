"use client";

import { useEffect, useState, useCallback } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import {
  Users,
  Plus,
  Calendar,
  Clock,
  RefreshCw,
  Check,
  X,
  Eye,
  AlertTriangle,
  UserX,
  ShieldAlert,
  Loader2,
  Play,
  CheckCircle2,
  ArrowUpCircle,
  ArrowDownCircle,
} from "lucide-react";
import { useProject } from "@/contexts/ProjectContext";
import { useAccessReviews } from "@/hooks/useApi";
import type {
  AccessReviewCampaign,
  AccessReviewItem,
  ReviewDecision,
  CampaignStatus,
} from "@/lib/api";

// Campaign status colors
const campaignStatusColors: Record<CampaignStatus, string> = {
  draft: "bg-slate-500/20 text-slate-400 border-slate-500/30",
  in_progress: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  completed: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
  cancelled: "bg-red-500/20 text-red-400 border-red-500/30",
};

// Recommendation colors
const recommendationColors = {
  approve: "bg-emerald-500/20 text-emerald-400",
  revoke: "bg-red-500/20 text-red-400",
  modify: "bg-amber-500/20 text-amber-400",
  review: "bg-slate-500/20 text-slate-400",
};

// Role colors
const roleColors: Record<string, string> = {
  owner: "bg-amber-500/20 text-amber-400 border-amber-500/30",
  admin: "bg-purple-500/20 text-purple-400 border-purple-500/30",
  developer: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  viewer: "bg-slate-500/20 text-slate-400 border-slate-500/30",
};

export default function AccessReviewsDashboard() {
  const { currentProject } = useProject();
  const {
    campaigns,
    currentCampaign,
    reviewItems,
    orphanAccounts,
    overPrivileged,
    loading,
    error,
    fetchCampaigns,
    getCampaign,
    createCampaign,
    startCampaign,
    completeCampaign,
    fetchCampaignItems,
    submitDecision,
    fetchOrphanAccounts,
    fetchOverPrivileged,
  } = useAccessReviews();

  const [activeTab, setActiveTab] = useState("campaigns");
  const [selectedCampaignId, setSelectedCampaignId] = useState<string | null>(null);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [decisionDialogOpen, setDecisionDialogOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<AccessReviewItem | null>(null);

  // Create campaign form
  const [newCampaignName, setNewCampaignName] = useState("");
  const [newCampaignDescription, setNewCampaignDescription] = useState("");
  const [newCampaignDueDate, setNewCampaignDueDate] = useState("");

  // Decision form
  const [decision, setDecision] = useState<ReviewDecision>("approve");
  const [decisionNotes, setDecisionNotes] = useState("");

  // Fetch data when project or tab changes
  useEffect(() => {
    if (currentProject?.slug) {
      if (activeTab === "campaigns") {
        fetchCampaigns();
      } else if (activeTab === "detection") {
        fetchOrphanAccounts();
        fetchOverPrivileged();
      }
    }
  }, [currentProject?.slug, activeTab, fetchCampaigns, fetchOrphanAccounts, fetchOverPrivileged]);

  // Fetch campaign items when campaign selected
  useEffect(() => {
    if (selectedCampaignId) {
      getCampaign(selectedCampaignId);
      fetchCampaignItems(selectedCampaignId);
    }
  }, [selectedCampaignId, getCampaign, fetchCampaignItems]);

  // Handle create campaign
  const handleCreateCampaign = useCallback(async () => {
    // Convert YYYY-MM-DD to ISO 8601 datetime (end of day in UTC)
    const dueDateISO = new Date(`${newCampaignDueDate}T23:59:59.999Z`).toISOString();
    const result = await createCampaign({
      name: newCampaignName,
      description: newCampaignDescription || undefined,
      dueDate: dueDateISO,
      autoPopulate: true,
    });
    if (result) {
      setCreateDialogOpen(false);
      setNewCampaignName("");
      setNewCampaignDescription("");
      setNewCampaignDueDate("");
    }
  }, [newCampaignName, newCampaignDescription, newCampaignDueDate, createCampaign]);

  // Handle start campaign
  const handleStartCampaign = useCallback(async (campaignId: string) => {
    await startCampaign(campaignId);
    fetchCampaigns();
  }, [startCampaign, fetchCampaigns]);

  // Handle complete campaign
  const handleCompleteCampaign = useCallback(async (campaignId: string) => {
    await completeCampaign(campaignId);
    fetchCampaigns();
  }, [completeCampaign, fetchCampaigns]);

  // Handle submit decision
  const handleSubmitDecision = useCallback(async () => {
    if (!selectedItem) return;
    await submitDecision(selectedItem.id, {
      decision,
      notes: decisionNotes || undefined,
    });
    setDecisionDialogOpen(false);
    setSelectedItem(null);
    setDecisionNotes("");
    if (selectedCampaignId) {
      fetchCampaignItems(selectedCampaignId);
    }
  }, [selectedItem, decision, decisionNotes, submitDecision, selectedCampaignId, fetchCampaignItems]);

  // Format date
  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString();
  };

  // Calculate progress
  const calculateProgress = (campaign: AccessReviewCampaign) => {
    if (!campaign.itemCount) return 0;
    return Math.round(((campaign.reviewedCount || 0) / campaign.itemCount) * 100);
  };

  // Empty state
  if (!currentProject) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <Users className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
          <h3 className="text-lg font-medium text-foreground mb-2">No project selected</h3>
          <p className="text-muted-foreground">Select a project to manage access reviews</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Access Reviews</h1>
          <p className="text-muted-foreground">
            Periodic user access review campaigns (SOC 2 CC6.3)
          </p>
        </div>
        <Button
          className="bg-emerald-600 hover:bg-emerald-700"
          onClick={() => setCreateDialogOpen(true)}
        >
          <Plus className="h-4 w-4 mr-2" />
          New Campaign
        </Button>
      </div>

      {/* Error Display */}
      {error && (
        <div className="p-4 bg-destructive/10 border border-destructive/50 rounded-lg text-destructive">
          {error}
        </div>
      )}

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="mb-6">
          <TabsTrigger value="campaigns" className="flex items-center gap-2">
            <Calendar className="h-4 w-4" />
            Campaigns
          </TabsTrigger>
          <TabsTrigger value="detection" className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" />
            Detection
            {(orphanAccounts.length > 0 || overPrivileged.length > 0) && (
              <Badge className="ml-1 bg-amber-500/20 text-amber-400">
                {orphanAccounts.length + overPrivileged.length}
              </Badge>
            )}
          </TabsTrigger>
        </TabsList>

        {/* Campaigns Tab */}
        <TabsContent value="campaigns" className="space-y-4">
          {/* Campaign List or Detail */}
          {selectedCampaignId && currentCampaign ? (
            // Campaign Detail View
            <div className="space-y-4">
              <Button
                variant="ghost"
                onClick={() => setSelectedCampaignId(null)}
                className="mb-2"
              >
                ← Back to Campaigns
              </Button>

              {/* Campaign Header */}
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-lg flex items-center gap-2">
                        {currentCampaign.name}
                        <Badge className={campaignStatusColors[currentCampaign.status]}>
                          {currentCampaign.status.replace("_", " ")}
                        </Badge>
                      </CardTitle>
                      {currentCampaign.description && (
                        <CardDescription>{currentCampaign.description}</CardDescription>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {currentCampaign.status === "draft" && (
                        <Button
                          onClick={() => handleStartCampaign(currentCampaign.id)}
                          className="bg-emerald-600 hover:bg-emerald-700"
                        >
                          <Play className="h-4 w-4 mr-2" />
                          Start
                        </Button>
                      )}
                      {currentCampaign.status === "in_progress" && (
                        <Button
                          onClick={() => handleCompleteCampaign(currentCampaign.id)}
                          variant="outline"
                        >
                          <CheckCircle2 className="h-4 w-4 mr-2" />
                          Complete
                        </Button>
                      )}
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-6 text-sm">
                    <div className="flex items-center gap-1 text-muted-foreground">
                      <Calendar className="h-4 w-4" />
                      Due: {formatDate(currentCampaign.dueDate)}
                    </div>
                    <div>
                      Progress: {currentCampaign.reviewedCount || 0}/{currentCampaign.itemCount || 0}
                    </div>
                  </div>
                  <Progress value={calculateProgress(currentCampaign)} className="mt-2" />
                </CardContent>
              </Card>

              {/* Review Items */}
              {loading && reviewItems.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Loader2 className="h-8 w-8 mx-auto mb-2 animate-spin" />
                  Loading review items...
                </div>
              ) : reviewItems.length === 0 ? (
                <Card>
                  <CardContent className="py-12 text-center">
                    <Users className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                    <h3 className="text-lg font-medium text-foreground mb-2">No users to review</h3>
                    <p className="text-muted-foreground">This campaign has no pending reviews</p>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-2">
                  {reviewItems.map((item) => (
                    <Card key={item.id}>
                      <CardContent className="py-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-4">
                            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                              <span className="text-lg font-semibold text-primary">
                                {item.userEmail.charAt(0).toUpperCase()}
                              </span>
                            </div>
                            <div>
                              <div className="font-medium text-foreground">
                                {item.userName || item.userEmail}
                              </div>
                              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                <Badge className={roleColors[item.currentRole] || roleColors.viewer}>
                                  {item.currentRole}
                                </Badge>
                                {item.lastActivity && (
                                  <span className="flex items-center gap-1">
                                    <Clock className="h-3 w-3" />
                                    Last active: {formatDate(item.lastActivity)}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            <Badge className={recommendationColors[item.recommendedAction]}>
                              {item.recommendedAction}
                            </Badge>
                            {item.reviewerDecision ? (
                              <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/30">
                                {item.reviewerDecision}
                              </Badge>
                            ) : currentCampaign.status === "in_progress" ? (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setSelectedItem(item);
                                  setDecision(item.recommendedAction as ReviewDecision);
                                  setDecisionDialogOpen(true);
                                }}
                              >
                                Review
                              </Button>
                            ) : null}
                          </div>
                        </div>
                        {item.recommendationReason && (
                          <p className="mt-2 text-sm text-muted-foreground">
                            {item.recommendationReason}
                          </p>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          ) : (
            // Campaign List
            <>
              {loading && campaigns.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Loader2 className="h-8 w-8 mx-auto mb-2 animate-spin" />
                  Loading campaigns...
                </div>
              ) : campaigns.length === 0 ? (
                <Card>
                  <CardContent className="py-12 text-center">
                    <Calendar className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                    <h3 className="text-lg font-medium text-foreground mb-2">No campaigns yet</h3>
                    <p className="text-muted-foreground mb-4">
                      Create your first access review campaign
                    </p>
                    <Button
                      className="bg-emerald-600 hover:bg-emerald-700"
                      onClick={() => setCreateDialogOpen(true)}
                    >
                      <Plus className="h-4 w-4 mr-2" />
                      New Campaign
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-2">
                  {campaigns.map((campaign) => (
                    <Card
                      key={campaign.id}
                      className="cursor-pointer hover:bg-muted/30 transition-colors"
                      onClick={() => setSelectedCampaignId(campaign.id)}
                    >
                      <CardContent className="py-4">
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="font-medium text-foreground flex items-center gap-2">
                              {campaign.name}
                              <Badge className={campaignStatusColors[campaign.status]}>
                                {campaign.status.replace("_", " ")}
                              </Badge>
                            </div>
                            <div className="flex items-center gap-4 mt-1 text-sm text-muted-foreground">
                              <span className="flex items-center gap-1">
                                <Calendar className="h-3 w-3" />
                                Due: {formatDate(campaign.dueDate)}
                              </span>
                              <span>
                                {campaign.reviewedCount || 0}/{campaign.itemCount || 0} reviewed
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="w-24">
                              <Progress value={calculateProgress(campaign)} />
                            </div>
                            <span className="text-sm text-muted-foreground w-10">
                              {calculateProgress(campaign)}%
                            </span>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </>
          )}
        </TabsContent>

        {/* Detection Tab */}
        <TabsContent value="detection" className="space-y-6">
          {/* Orphan Accounts */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <UserX className="h-5 w-5 text-amber-400" />
                Inactive Accounts
              </CardTitle>
              <CardDescription>
                Accounts with no activity in the last 90 days
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loading && orphanAccounts.length === 0 ? (
                <div className="text-center py-4 text-muted-foreground">
                  <Loader2 className="h-6 w-6 mx-auto mb-2 animate-spin" />
                  Scanning...
                </div>
              ) : orphanAccounts.length === 0 ? (
                <div className="text-center py-4 text-muted-foreground">
                  <Check className="h-8 w-8 mx-auto mb-2 text-emerald-400" />
                  No inactive accounts detected
                </div>
              ) : (
                <div className="space-y-2">
                  {orphanAccounts.map((account, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between p-3 rounded-lg border border-border bg-muted/30"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-amber-500/20 flex items-center justify-center">
                          <UserX className="h-4 w-4 text-amber-400" />
                        </div>
                        <div>
                          <div className="font-medium text-foreground">{account.email}</div>
                          <div className="text-sm text-muted-foreground">
                            <Badge className={roleColors[account.role] || roleColors.viewer}>
                              {account.role}
                            </Badge>
                            <span className="ml-2">
                              {account.daysSinceActivity} days inactive
                            </span>
                          </div>
                        </div>
                      </div>
                      <Badge className="bg-amber-500/20 text-amber-400">
                        Review recommended
                      </Badge>
                    </div>
                  ))}
                  {orphanAccounts.length > 0 && (
                    <Button
                      variant="outline"
                      className="mt-4"
                      onClick={() => setCreateDialogOpen(true)}
                    >
                      Create Review Campaign for Inactive Accounts
                    </Button>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Over-Privileged Users */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <ShieldAlert className="h-5 w-5 text-orange-400" />
                Over-Privileged Users
              </CardTitle>
              <CardDescription>
                Users with excessive permissions based on activity analysis
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loading && overPrivileged.length === 0 ? (
                <div className="text-center py-4 text-muted-foreground">
                  <Loader2 className="h-6 w-6 mx-auto mb-2 animate-spin" />
                  Analyzing...
                </div>
              ) : overPrivileged.length === 0 ? (
                <div className="text-center py-4 text-muted-foreground">
                  <Check className="h-8 w-8 mx-auto mb-2 text-emerald-400" />
                  No over-privileged users detected
                </div>
              ) : (
                <div className="space-y-2">
                  {overPrivileged.map((user, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between p-3 rounded-lg border border-border bg-muted/30"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-orange-500/20 flex items-center justify-center">
                          <ShieldAlert className="h-4 w-4 text-orange-400" />
                        </div>
                        <div>
                          <div className="font-medium text-foreground">{user.email}</div>
                          <div className="flex items-center gap-2 text-sm">
                            <Badge className={roleColors[user.currentRole] || roleColors.viewer}>
                              {user.currentRole}
                            </Badge>
                            <ArrowDownCircle className="h-4 w-4 text-emerald-400" />
                            <Badge className={roleColors[user.suggestedRole] || roleColors.viewer}>
                              {user.suggestedRole}
                            </Badge>
                          </div>
                        </div>
                      </div>
                      <div className="text-sm text-muted-foreground max-w-xs">
                        {user.reason}
                      </div>
                    </div>
                  ))}
                  {overPrivileged.length > 0 && (
                    <Button
                      variant="outline"
                      className="mt-4"
                      onClick={() => setCreateDialogOpen(true)}
                    >
                      Create Review Campaign for Over-Privileged Users
                    </Button>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Create Campaign Dialog */}
      <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Access Review Campaign</DialogTitle>
            <DialogDescription>
              Start a new campaign to review user access permissions
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Campaign Name</Label>
              <Input
                value={newCampaignName}
                onChange={(e) => setNewCampaignName(e.target.value)}
                placeholder="Q1 2025 Access Review"
              />
            </div>
            <div className="space-y-2">
              <Label>Description (optional)</Label>
              <Textarea
                value={newCampaignDescription}
                onChange={(e) => setNewCampaignDescription(e.target.value)}
                placeholder="Quarterly review of all user permissions..."
                rows={2}
              />
            </div>
            <div className="space-y-2">
              <Label>Due Date</Label>
              <Input
                type="date"
                value={newCampaignDueDate}
                onChange={(e) => setNewCampaignDueDate(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleCreateCampaign}
              className="bg-emerald-600 hover:bg-emerald-700"
              disabled={!newCampaignName || !newCampaignDueDate || loading}
            >
              {loading ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Plus className="h-4 w-4 mr-2" />
              )}
              Create Campaign
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Decision Dialog */}
      <Dialog open={decisionDialogOpen} onOpenChange={setDecisionDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Review Access</DialogTitle>
            <DialogDescription>
              Review access for {selectedItem?.userEmail}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {selectedItem && (
              <div className="p-4 bg-muted/50 rounded-lg">
                <div className="text-sm text-muted-foreground">Current Role</div>
                <Badge className={roleColors[selectedItem.currentRole] || roleColors.viewer}>
                  {selectedItem.currentRole}
                </Badge>
                {selectedItem.recommendationReason && (
                  <p className="mt-2 text-sm text-muted-foreground">
                    Recommendation: {selectedItem.recommendationReason}
                  </p>
                )}
              </div>
            )}
            <div className="space-y-2">
              <Label>Your Decision</Label>
              <Select
                value={decision}
                onValueChange={(v) => setDecision(v as ReviewDecision)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="approve">
                    <span className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-emerald-400" />
                      Approve - Keep current access
                    </span>
                  </SelectItem>
                  <SelectItem value="modify">
                    <span className="flex items-center gap-2">
                      <ArrowDownCircle className="h-4 w-4 text-amber-400" />
                      Modify - Change role/permissions
                    </span>
                  </SelectItem>
                  <SelectItem value="revoke">
                    <span className="flex items-center gap-2">
                      <X className="h-4 w-4 text-red-400" />
                      Revoke - Remove access
                    </span>
                  </SelectItem>
                  <SelectItem value="defer">
                    <span className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-slate-400" />
                      Defer - Review later
                    </span>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Notes (optional)</Label>
              <Textarea
                value={decisionNotes}
                onChange={(e) => setDecisionNotes(e.target.value)}
                placeholder="Add notes about your decision..."
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDecisionDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleSubmitDecision}
              className="bg-emerald-600 hover:bg-emerald-700"
              disabled={loading}
            >
              {loading ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Check className="h-4 w-4 mr-2" />
              )}
              Submit Decision
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
