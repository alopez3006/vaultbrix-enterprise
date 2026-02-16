"use client";

import { useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Check, Download, CreditCard, Loader2 } from "lucide-react";
import { useBilling } from "@/hooks/useApi";
import { useProject } from "@/contexts/ProjectContext";

// Plan display configuration
const planConfig: Record<string, { description: string; features: string[] }> = {
  free: {
    description: "MCP Discovery Tier",
    features: [
      "1 database",
      "500 MB storage",
      "MCP read-only",
      "50 Agent Context Ops/mo",
      "20 Memory Slots",
      "Daily backups",
    ],
  },
  starter: {
    description: "MCP for Builders",
    features: [
      "2 databases",
      "5 GB storage",
      "MCP full (with confirmations)",
      "2,000 Agent Context Ops/mo",
      "200 Memory Slots",
      "PITR 7 days",
    ],
  },
  pro: {
    description: "Agent-Driven Production",
    features: [
      "5 databases",
      "20 GB storage",
      "MCP autonomous mode",
      "10,000 Agent Context Ops/mo",
      "1,000 Memory Slots",
      "Branching • Custom domains",
    ],
  },
  business: {
    description: "Policy Controls & SSO",
    features: [
      "10 databases",
      "100 GB storage",
      "50,000 Agent Context Ops/mo",
      "Unlimited Memory Slots",
      "MCP policy controls",
      "Audit logs • SSO",
    ],
  },
  enterprise: {
    description: "Dedicated Infrastructure",
    features: [
      "Unlimited databases",
      "Custom storage",
      "Unlimited Agent Context Ops",
      "Unlimited Memory Slots",
      "BYOK encryption",
      "99.9% SLA • Priority support",
    ],
  },
};

export default function BillingPage() {
  const { currentProject } = useProject();
  const {
    plans,
    subscription,
    usage,
    loading,
    error,
    fetchPlans,
    fetchSubscription,
    fetchUsage,
    upgradeToCheckout,
    openBillingPortal,
  } = useBilling(currentProject?.slug);

  useEffect(() => {
    fetchPlans();
    if (currentProject?.slug) {
      fetchSubscription();
      fetchUsage();
    }
  }, [currentProject?.slug, fetchPlans, fetchSubscription, fetchUsage]);

  if (!currentProject) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <h2 className="text-xl font-semibold text-foreground mb-2">No Project Selected</h2>
          <p className="text-muted-foreground">Please select a project to manage billing.</p>
        </div>
      </div>
    );
  }

  if (loading && !subscription) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <h2 className="text-xl font-semibold text-destructive mb-2">Error Loading Billing</h2>
          <p className="text-muted-foreground">{error}</p>
          <Button onClick={() => { fetchPlans(); fetchSubscription(); fetchUsage(); }} className="mt-4">
            Retry
          </Button>
        </div>
      </div>
    );
  }

  const currentPlan = subscription?.plan || "free";
  const currentPlanData = plans.find(p => p.name.toLowerCase() === currentPlan) || plans[0];
  const currentPlanPrice = currentPlanData?.price || 0;

  // Calculate usage percentages
  const usageItems = usage ? [
    {
      name: "Database Storage",
      used: (usage.usage?.storage_bytes || 0) / (1024 * 1024 * 1024),
      limit: usage.limits?.storage_gb || 0.5,
      unit: "GB",
      percentage: usage.limits?.storage_gb ? ((usage.usage?.storage_bytes || 0) / (1024 * 1024 * 1024)) / usage.limits.storage_gb * 100 : 0
    },
    {
      name: "Agent Context Operations",
      used: usage.usage?.snipara_requests || 0,
      limit: usage.limits?.snipara_requests || 50,
      percentage: usage.limits?.snipara_requests && usage.limits.snipara_requests > 0
        ? (usage.usage?.snipara_requests || 0) / usage.limits.snipara_requests * 100
        : 0
    },
    {
      name: "Memory Slots",
      used: usage.usage?.snipara_memory_entries || 0,
      limit: usage.limits?.snipara_memory_entries || 20,
      percentage: usage.limits?.snipara_memory_entries && usage.limits.snipara_memory_entries > 0
        ? (usage.usage?.snipara_memory_entries || 0) / usage.limits.snipara_memory_entries * 100
        : 0
    },
    {
      name: "Databases",
      used: usage.usage?.databases || 0,
      limit: usage.limits?.databases || 1,
      percentage: usage.limits?.databases ? (usage.usage?.databases || 0) / usage.limits.databases * 100 : 0
    },
  ] : [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Billing</h1>
          <p className="text-muted-foreground">Manage your subscription and usage</p>
        </div>
        <Button variant="outline" onClick={openBillingPortal} disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
          Billing Portal
        </Button>
      </div>

      {/* Current Plan */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                Current Plan
                <Badge className="bg-emerald-600 text-white capitalize">{currentPlan}</Badge>
              </CardTitle>
              <CardDescription>
                {subscription?.currentPeriodEnd
                  ? `Your subscription renews on ${new Date(subscription.currentPeriodEnd).toLocaleDateString()}`
                  : "Free tier - no subscription required"}
              </CardDescription>
            </div>
            <div className="text-right">
              <div className="text-3xl font-bold text-foreground">
                {currentPlanPrice === -1 ? "Custom" : `€${currentPlanPrice}`}
              </div>
              <div className="text-sm text-muted-foreground">
                {currentPlanPrice === -1 ? "Contact sales" : "per month"}
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {(planConfig[currentPlan]?.features || []).map((feature) => (
              <div key={feature} className="flex items-center gap-2 text-foreground/80">
                <Check className="h-4 w-4 text-emerald-500" />
                {feature}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Usage */}
      <Card>
        <CardHeader>
          <CardTitle>Current Usage</CardTitle>
          <CardDescription>
            {subscription?.currentPeriodEnd
              ? `Usage resets on ${new Date(subscription.currentPeriodEnd).toLocaleDateString()}`
              : "Usage for current billing period"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-6">
            {usageItems.map((item) => (
              <div key={item.name}>
                <div className="flex justify-between text-sm mb-2">
                  <span className="text-muted-foreground">{item.name}</span>
                  <span className="text-foreground">
                    {typeof item.used === "number" && item.used > 1000
                      ? item.used.toLocaleString()
                      : item.used.toFixed(item.unit === "GB" ? 2 : 0)}
                    {item.unit ? ` ${item.unit}` : ""} /{" "}
                    {item.limit === -1 ? "Unlimited" : item.limit.toLocaleString()}
                    {item.unit && item.limit !== -1 ? ` ${item.unit}` : ""}
                  </span>
                </div>
                {item.limit !== -1 && (
                  <div className="h-2 bg-muted rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        item.percentage > 80
                          ? "bg-red-500"
                          : item.percentage > 60
                          ? "bg-amber-500"
                          : "bg-emerald-500"
                      }`}
                      style={{ width: `${Math.min(item.percentage, 100)}%` }}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Plans Comparison */}
      <Card>
        <CardHeader>
          <CardTitle>Available Plans</CardTitle>
          <CardDescription>
            Choose the plan that best fits your needs
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {plans.map((plan) => {
              const planKey = plan.name.toLowerCase();
              const isCurrent = planKey === currentPlan;
              const config = planConfig[planKey] || { description: "", features: [] };

              return (
                <div
                  key={plan.name}
                  className={`p-6 rounded-lg border ${
                    isCurrent
                      ? "border-emerald-500 bg-emerald-500/10"
                      : "border-border bg-muted/30"
                  }`}
                >
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold text-foreground">{plan.name}</h3>
                    {isCurrent && (
                      <Badge className="bg-emerald-600 text-white">Current</Badge>
                    )}
                  </div>
                  <div className="mb-4">
                    <span className="text-3xl font-bold text-foreground">
                      {plan.price === -1 ? "Custom" : `€${plan.price}`}
                    </span>
                    <span className="text-muted-foreground">
                      {plan.price === -1 ? "" : "/month"}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground mb-4">{config.description}</p>
                  <ul className="space-y-2 mb-6">
                    {config.features.map((feature) => (
                      <li key={feature} className="flex items-center gap-2 text-sm text-foreground/80">
                        <Check className="h-4 w-4 text-emerald-500" />
                        {feature}
                      </li>
                    ))}
                  </ul>
                  <Button
                    className={`w-full ${
                      isCurrent
                        ? "bg-muted text-muted-foreground cursor-default"
                        : plan.price === -1
                        ? "bg-blue-600 hover:bg-blue-700 text-white"
                        : plan.price > currentPlanPrice
                        ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                        : "bg-secondary hover:bg-secondary/80"
                    }`}
                    disabled={isCurrent || loading || plan.price === -1}
                    onClick={() => !isCurrent && plan.price !== -1 && upgradeToCheckout(planKey)}
                  >
                    {loading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : isCurrent ? (
                      "Current Plan"
                    ) : plan.price === -1 ? (
                      "Contact Sales"
                    ) : plan.price > currentPlanPrice || currentPlanPrice === -1 ? (
                      "Upgrade"
                    ) : (
                      "Downgrade"
                    )}
                  </Button>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Payment Method - Opens Stripe Portal */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Payment Method</CardTitle>
              <CardDescription>
                Manage your payment details via Stripe
              </CardDescription>
            </div>
            <Button variant="outline" onClick={openBillingPortal} disabled={loading}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Update
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4 p-4 bg-muted/50 rounded-lg">
            <div className="w-12 h-8 bg-gradient-to-r from-blue-600 to-blue-400 rounded flex items-center justify-center">
              <CreditCard className="h-5 w-5 text-white" />
            </div>
            <div>
              <div className="text-foreground">
                {subscription?.status === "active"
                  ? "Payment method on file"
                  : "No payment method"}
              </div>
              <div className="text-sm text-muted-foreground">
                Manage via Billing Portal
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Invoice History - Links to Stripe Portal */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Invoice History</CardTitle>
              <CardDescription>
                View and download past invoices
              </CardDescription>
            </div>
            <Button variant="outline" onClick={openBillingPortal} disabled={loading}>
              View All Invoices
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-muted-foreground">
            <Download className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>Access your complete invoice history in the Billing Portal</p>
            <Button variant="link" onClick={openBillingPortal} className="mt-2">
              Open Billing Portal →
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
