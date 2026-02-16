"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import {
  Database,
  Users,
  ShieldCheck,
  Activity,
  TrendingUp,
  Clock,
} from "lucide-react";

interface Analytics {
  totalProjects: number;
  activeProjects: number;
  pausedProjects: number;
  totalUsers: number;
  totalSuperAdmins: number;
  projectsByTier: {
    free: number;
    starter: number;
    pro: number;
    business: number;
    enterprise: number;
  };
  recentActivity: {
    type: string;
    description: string;
    timestamp: string;
  }[];
}

export default function AdminOverviewPage() {
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchAnalytics() {
      try {
        const result = await api.admin.getAnalytics();
        setAnalytics(result);
      } catch (err) {
        console.error("Failed to fetch analytics:", err);
        setError("Failed to load analytics");
      } finally {
        setLoading(false);
      }
    }

    fetchAnalytics();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-500"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-4 text-red-400">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Platform Overview</h1>
        <p className="text-muted-foreground mt-1">
          Monitor and manage the entire Vaultbrix platform.
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Projects"
          value={analytics?.totalProjects ?? 0}
          icon={Database}
          color="text-blue-400"
          bgColor="bg-blue-500/10"
        />
        <StatCard
          title="Active Projects"
          value={analytics?.activeProjects ?? 0}
          icon={Activity}
          color="text-emerald-400"
          bgColor="bg-emerald-500/10"
        />
        <StatCard
          title="Total Users"
          value={analytics?.totalUsers ?? 0}
          icon={Users}
          color="text-purple-400"
          bgColor="bg-purple-500/10"
        />
        <StatCard
          title="Super Admins"
          value={analytics?.totalSuperAdmins ?? 0}
          icon={ShieldCheck}
          color="text-red-400"
          bgColor="bg-red-500/10"
        />
      </div>

      {/* Projects by Tier */}
      <div className="bg-card border border-border rounded-lg p-6">
        <h2 className="text-lg font-medium mb-4 flex items-center gap-2">
          <TrendingUp className="h-5 w-5 text-muted-foreground" />
          Projects by Tier
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {Object.entries(analytics?.projectsByTier ?? {}).map(
            ([tier, count]) => (
              <div
                key={tier}
                className="bg-muted/30 rounded-lg p-4 text-center"
              >
                <div className="text-2xl font-semibold">{count}</div>
                <div className="text-sm text-muted-foreground capitalize">
                  {tier}
                </div>
              </div>
            )
          )}
        </div>
      </div>

      {/* Recent Activity */}
      <div className="bg-card border border-border rounded-lg p-6">
        <h2 className="text-lg font-medium mb-4 flex items-center gap-2">
          <Clock className="h-5 w-5 text-muted-foreground" />
          Recent Activity
        </h2>
        {analytics?.recentActivity && analytics.recentActivity.length > 0 ? (
          <div className="space-y-3">
            {analytics.recentActivity.map((activity, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between py-2 border-b border-border last:border-0"
              >
                <div>
                  <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded mr-2">
                    {activity.type}
                  </span>
                  <span className="text-sm">{activity.description}</span>
                </div>
                <span className="text-xs text-muted-foreground">
                  {new Date(activity.timestamp).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-muted-foreground text-sm">
            No recent activity to display.
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({
  title,
  value,
  icon: Icon,
  color,
  bgColor,
}: {
  title: string;
  value: number;
  icon: React.ElementType;
  color: string;
  bgColor: string;
}) {
  return (
    <div className="bg-card border border-border rounded-lg p-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-muted-foreground">{title}</p>
          <p className="text-2xl font-semibold mt-1">{value}</p>
        </div>
        <div className={`p-3 rounded-lg ${bgColor}`}>
          <Icon className={`h-5 w-5 ${color}`} />
        </div>
      </div>
    </div>
  );
}
