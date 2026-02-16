"use client";

import { useEffect, useState, useCallback } from "react";
import { api, AccountLockout, LockoutStats } from "@/lib/api";
import { Button } from "@/components/ui/button";
import {
  Lock,
  Unlock,
  RefreshCw,
  Clock,
  AlertTriangle,
  Shield,
  Mail,
  Globe,
  Search,
} from "lucide-react";

export default function AdminLockoutsPage() {
  const [lockouts, setLockouts] = useState<AccountLockout[]>([]);
  const [stats, setStats] = useState<LockoutStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unlocking, setUnlocking] = useState<string | null>(null);
  const [includeExpired, setIncludeExpired] = useState(false);
  const [emailToUnlock, setEmailToUnlock] = useState("");
  const [unlockingByEmail, setUnlockingByEmail] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      setError(null);
      const [lockoutsRes, statsRes] = await Promise.all([
        api.admin.security.getLockouts({ includeExpired, limit: 100 }),
        api.admin.security.getLockoutStats(),
      ]);

      setLockouts(lockoutsRes.lockouts);
      setStats(statsRes.stats);
    } catch (err) {
      console.error("Failed to fetch lockouts:", err);
      setError("Failed to load lockout data");
    } finally {
      setLoading(false);
    }
  }, [includeExpired]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleUnlock = async (lockoutId: string) => {
    setUnlocking(lockoutId);
    try {
      await api.admin.security.unlockAccount(lockoutId);
      // Refresh data
      await fetchData();
    } catch (err) {
      console.error("Failed to unlock account:", err);
      setError("Failed to unlock account");
    } finally {
      setUnlocking(null);
    }
  };

  const handleUnlockByEmail = async () => {
    if (!emailToUnlock.trim()) return;

    setUnlockingByEmail(true);
    try {
      const result = await api.admin.security.unlockByEmail(emailToUnlock.trim());
      alert(result.message);
      setEmailToUnlock("");
      await fetchData();
    } catch (err) {
      console.error("Failed to unlock by email:", err);
      setError("Failed to unlock account");
    } finally {
      setUnlockingByEmail(false);
    }
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleString();
  };

  const formatDuration = (lockedUntil: string) => {
    const now = Date.now();
    const until = new Date(lockedUntil).getTime();
    const diffMs = until - now;

    if (diffMs <= 0) return "Expired";

    const minutes = Math.floor(diffMs / 60000);
    const hours = Math.floor(minutes / 60);

    if (hours > 0) {
      return `${hours}h ${minutes % 60}m remaining`;
    }
    return `${minutes}m remaining`;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold flex items-center gap-2">
            <Lock className="h-6 w-6 text-red-400" />
            Account Lockouts
          </h1>
          <p className="text-muted-foreground mt-1">
            SOC 2 CC7.2 - Manage brute force protection and account lockouts
          </p>
        </div>
        <Button variant="outline" onClick={() => fetchData()} disabled={loading}>
          <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-4 text-red-400">
          {error}
        </div>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard
          title="Active Lockouts"
          value={stats?.activeLockouts ?? 0}
          icon={Lock}
          color="text-red-400"
          bgColor="bg-red-500/10"
        />
        <StatsCard
          title="Lockouts (24h)"
          value={stats?.lockouts24h ?? 0}
          icon={Clock}
          color="text-yellow-400"
          bgColor="bg-yellow-500/10"
        />
        <StatsCard
          title="Unique Emails (24h)"
          value={stats?.uniqueEmails24h ?? 0}
          icon={Mail}
          color="text-blue-400"
          bgColor="bg-blue-500/10"
        />
        <StatsCard
          title="Unique IPs (24h)"
          value={stats?.uniqueIps24h ?? 0}
          icon={Globe}
          color="text-purple-400"
          bgColor="bg-purple-500/10"
        />
      </div>

      {/* Quick Unlock by Email */}
      <div className="bg-card border border-border rounded-lg p-4">
        <h3 className="text-sm font-medium mb-3 flex items-center gap-2">
          <Search className="h-4 w-4 text-muted-foreground" />
          Quick Unlock by Email
        </h3>
        <div className="flex gap-2">
          <input
            type="email"
            placeholder="user@example.com"
            value={emailToUnlock}
            onChange={(e) => setEmailToUnlock(e.target.value)}
            className="flex-1 px-3 py-2 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500/50"
          />
          <Button
            onClick={handleUnlockByEmail}
            disabled={!emailToUnlock.trim() || unlockingByEmail}
            className="bg-emerald-600 hover:bg-emerald-700"
          >
            {unlockingByEmail ? (
              <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Unlock className="h-4 w-4 mr-2" />
            )}
            Unlock
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-4">
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={includeExpired}
            onChange={(e) => setIncludeExpired(e.target.checked)}
            className="rounded border-border"
          />
          <span className="text-muted-foreground">Show expired lockouts</span>
        </label>
      </div>

      {/* Lockouts List */}
      <div className="bg-card border border-border rounded-lg">
        <div className="p-4 border-b border-border">
          <h3 className="text-lg font-medium flex items-center gap-2">
            <Shield className="h-5 w-5 text-muted-foreground" />
            {includeExpired ? "All Lockouts" : "Active Lockouts"}
            <span className="text-sm text-muted-foreground ml-2">
              ({lockouts.length})
            </span>
          </h3>
        </div>

        {lockouts.length === 0 ? (
          <div className="p-8 text-center text-muted-foreground">
            <Lock className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>No {includeExpired ? "" : "active "}lockouts found</p>
            <p className="text-sm mt-1">
              This is good - no brute force attacks detected
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {lockouts.map((lockout) => (
              <div
                key={lockout.id}
                className={`p-4 ${
                  lockout.isActive ? "bg-red-500/5" : "opacity-60"
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="space-y-2">
                    <div className="flex items-center gap-3">
                      {lockout.lockoutType === "email" || lockout.lockoutType === "both" ? (
                        <div className="flex items-center gap-1.5">
                          <Mail className="h-4 w-4 text-blue-400" />
                          <span className="font-medium">{lockout.email}</span>
                        </div>
                      ) : null}
                      {lockout.lockoutType === "ip" || lockout.lockoutType === "both" ? (
                        <div className="flex items-center gap-1.5">
                          <Globe className="h-4 w-4 text-purple-400" />
                          <span className="font-mono text-sm">{lockout.ipAddress}</span>
                        </div>
                      ) : null}
                    </div>

                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                      <span>
                        <AlertTriangle className="h-3.5 w-3.5 inline mr-1 text-yellow-400" />
                        {lockout.failedAttempts} failed attempts
                      </span>
                      <span>Reason: {lockout.reason}</span>
                      <span>Created: {formatDate(lockout.createdAt)}</span>
                    </div>

                    <div className="text-sm">
                      {lockout.isActive ? (
                        <span className="text-red-400">
                          <Clock className="h-3.5 w-3.5 inline mr-1" />
                          {formatDuration(lockout.lockedUntil)}
                        </span>
                      ) : lockout.unlockedAt ? (
                        <span className="text-emerald-400">
                          <Unlock className="h-3.5 w-3.5 inline mr-1" />
                          Unlocked by {lockout.unlockedBy} at{" "}
                          {formatDate(lockout.unlockedAt)}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">
                          Expired at {formatDate(lockout.lockedUntil)}
                        </span>
                      )}
                    </div>
                  </div>

                  {lockout.isActive && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleUnlock(lockout.id)}
                      disabled={unlocking === lockout.id}
                      className="border-emerald-500/50 text-emerald-400 hover:bg-emerald-500/10"
                    >
                      {unlocking === lockout.id ? (
                        <RefreshCw className="h-4 w-4 mr-1 animate-spin" />
                      ) : (
                        <Unlock className="h-4 w-4 mr-1" />
                      )}
                      Unlock
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Progressive Lockout Info */}
      <div className="bg-card border border-border rounded-lg p-4">
        <h3 className="text-sm font-medium mb-3 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-yellow-400" />
          Progressive Lockout Durations
        </h3>
        <div className="grid grid-cols-4 gap-4 text-sm">
          <div className="text-center p-3 bg-muted/30 rounded-lg">
            <div className="font-semibold">5 attempts</div>
            <div className="text-muted-foreground">15 minutes</div>
          </div>
          <div className="text-center p-3 bg-muted/30 rounded-lg">
            <div className="font-semibold">10 attempts</div>
            <div className="text-muted-foreground">1 hour</div>
          </div>
          <div className="text-center p-3 bg-muted/30 rounded-lg">
            <div className="font-semibold">15 attempts</div>
            <div className="text-muted-foreground">4 hours</div>
          </div>
          <div className="text-center p-3 bg-muted/30 rounded-lg">
            <div className="font-semibold">20+ attempts</div>
            <div className="text-muted-foreground">24 hours</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatsCard({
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
