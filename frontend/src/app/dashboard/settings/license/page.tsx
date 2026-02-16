"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useLicense, LicenseFeatures } from "@/hooks/useLicense";

// Icons
const CheckIcon = () => (
  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <polyline points="20,6 9,17 4,12" />
  </svg>
);

const XIcon = () => (
  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

const KeyIcon = () => (
  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4" />
  </svg>
);

const CopyIcon = () => (
  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
  </svg>
);

const LoaderIcon = () => (
  <svg className="h-4 w-4 animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <circle cx="12" cy="12" r="10" strokeWidth="4" strokeDasharray="32" strokeDashoffset="12" />
  </svg>
);

const AlertTriangleIcon = () => (
  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
    <line x1="12" y1="9" x2="12" y2="13" />
    <line x1="12" y1="17" x2="12.01" y2="17" />
  </svg>
);

const ShieldIcon = () => (
  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
  </svg>
);

// Feature display component
function FeatureItem({ name, enabled }: { name: string; enabled: boolean }) {
  return (
    <div className="flex items-center gap-2 text-sm">
      {enabled ? (
        <span className="text-green-500">
          <CheckIcon />
        </span>
      ) : (
        <span className="text-slate-500">
          <XIcon />
        </span>
      )}
      <span className={enabled ? "text-slate-200" : "text-slate-500"}>{name}</span>
    </div>
  );
}

// Feature categories
const FEATURE_LABELS: Record<keyof LicenseFeatures, string> = {
  core_platform: "Core Platform",
  postgres_pgvector: "PostgreSQL 17 + pgvector",
  supabase_api: "Supabase-compatible API",
  email_support: "Email Support",
  support_sla_hours: "Support SLA",
  updates_included: "Updates Included",
  mcp_server: "MCP Server",
  snipara_engine: "Snipara Engine",
  claude_code_integration: "Claude Code Integration",
  cursor_integration: "Cursor Integration",
  audit_logs: "Audit Logs",
  soc2_docs: "SOC 2 Documentation",
  gdpr_docs: "GDPR Documentation",
  lpd_docs: "LPD Documentation",
  dedicated_csm: "Dedicated CSM",
  sla_guarantee: "99.9% SLA Guarantee",
  architecture_reviews: "Architecture Reviews",
  is_trial: "Trial Mode",
  trial_days_remaining: "Trial Days Remaining",
};

export default function LicenseSettingsPage() {
  const {
    license,
    trial,
    licenseKey,
    instanceId,
    loading,
    error,
    hasFeature,
    getStatus,
    validateLicense,
    activateLicense,
    checkTrial,
    startTrial,
    loadCachedLicense,
    setLicenseKey,
    clearLicense,
    clearError,
  } = useLicense();

  const [inputKey, setInputKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [activating, setActivating] = useState(false);

  // Load cached license and check trial on mount
  useEffect(() => {
    loadCachedLicense();
    checkTrial();
  }, [loadCachedLicense, checkTrial]);

  // Validate license periodically if we have one
  useEffect(() => {
    if (licenseKey) {
      validateLicense();
    }
  }, [licenseKey, validateLicense]);

  const handleActivate = async () => {
    if (!inputKey.trim()) return;
    setActivating(true);
    const success = await activateLicense(inputKey.trim());
    if (success) {
      setInputKey("");
    }
    setActivating(false);
  };

  const handleStartTrial = async () => {
    await startTrial();
  };

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied(null), 2000);
  };

  const status = getStatus();
  const features = license?.features || trial?.features;

  return (
    <div className="container mx-auto p-6 max-w-4xl space-y-6">
      <div className="flex items-center gap-3">
        <ShieldIcon />
        <div>
          <h1 className="text-2xl font-bold text-white">License Settings</h1>
          <p className="text-slate-400">Manage your Vaultbrix self-hosted license</p>
        </div>
      </div>

      {/* Error Alert */}
      {error && (
        <Alert variant="destructive">
          <AlertTriangleIcon />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
          <Button variant="ghost" size="sm" onClick={clearError} className="ml-auto">
            Dismiss
          </Button>
        </Alert>
      )}

      {/* Current License Status */}
      <Card className="bg-slate-900 border-slate-800">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-white flex items-center gap-2">
                Current License
                {status === "trial" && (
                  <Badge variant="secondary" className="bg-yellow-500/20 text-yellow-400">
                    Trial
                  </Badge>
                )}
                {status === "active" && (
                  <Badge variant="secondary" className="bg-green-500/20 text-green-400">
                    Active
                  </Badge>
                )}
                {status === "expired" && (
                  <Badge variant="destructive">Expired</Badge>
                )}
                {status === "none" && (
                  <Badge variant="secondary" className="bg-slate-500/20 text-slate-400">
                    No License
                  </Badge>
                )}
              </CardTitle>
              <CardDescription>
                {status === "trial" && trial && (
                  <>Trial expires in {trial.days_remaining} days</>
                )}
                {status === "active" && license && (
                  <>
                    {license.license_type === "perpetual"
                      ? "Perpetual license"
                      : `Expires ${new Date(license.expires_at!).toLocaleDateString()}`}
                  </>
                )}
                {status === "none" && <>Start a trial or activate a license</>}
              </CardDescription>
            </div>
            {loading && <LoaderIcon />}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* License Details */}
          {(status === "active" || status === "trial") && (
            <div className="grid grid-cols-2 gap-4 text-sm">
              {license?.tier && (
                <div>
                  <span className="text-slate-400">Tier:</span>
                  <span className="ml-2 text-white font-medium capitalize">{license.tier}</span>
                </div>
              )}
              {license?.license_type && (
                <div>
                  <span className="text-slate-400">Type:</span>
                  <span className="ml-2 text-white capitalize">{license.license_type}</span>
                </div>
              )}
              {license?.support && (
                <div>
                  <span className="text-slate-400">Support SLA:</span>
                  <span className="ml-2 text-white">{license.support.sla_hours}h response</span>
                </div>
              )}
              {trial?.is_trial && (
                <div>
                  <span className="text-slate-400">Trial Days:</span>
                  <span className="ml-2 text-white">{trial.days_remaining} remaining</span>
                </div>
              )}
              {license?.maintenance_expires_at && (
                <div>
                  <span className="text-slate-400">Maintenance:</span>
                  <span className="ml-2 text-white">
                    Until {new Date(license.maintenance_expires_at).toLocaleDateString()}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Active License Key Display */}
          {licenseKey && (
            <>
              <Separator className="bg-slate-700" />
              <div>
                <Label className="text-slate-400 text-xs">License Key</Label>
                <div className="flex items-center gap-2 mt-1">
                  <Input
                    value={showKey ? licenseKey : licenseKey.replace(/./g, "•").substring(0, 30) + "..."}
                    readOnly
                    className="bg-slate-800 border-slate-700 text-slate-300 font-mono text-sm"
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setShowKey(!showKey)}
                    className="text-slate-400 hover:text-white"
                  >
                    {showKey ? "Hide" : "Show"}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleCopy(licenseKey, "license")}
                    className="text-slate-400 hover:text-white"
                  >
                    {copied === "license" ? <CheckIcon /> : <CopyIcon />}
                  </Button>
                </div>
              </div>
            </>
          )}

          {/* Start Trial or Enter License */}
          {status === "none" && (
            <div className="space-y-4 pt-2">
              <Button
                onClick={handleStartTrial}
                disabled={loading}
                className="w-full bg-emerald-600 hover:bg-emerald-700"
              >
                {loading ? <LoaderIcon /> : "Start 30-Day Trial"}
              </Button>
              <p className="text-center text-sm text-slate-500">
                Full Enterprise features for 30 days. No credit card required.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Enter License Key */}
      <Card className="bg-slate-900 border-slate-800">
        <CardHeader>
          <CardTitle className="text-white flex items-center gap-2">
            <KeyIcon />
            Activate License
          </CardTitle>
          <CardDescription>
            Enter your license key to unlock features
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Input
              value={inputKey}
              onChange={(e) => setInputKey(e.target.value.toUpperCase())}
              placeholder="VBSH-PRO-20260216-XXXXXXXX-XXXX"
              className="bg-slate-800 border-slate-700 text-white font-mono"
            />
            <Button
              onClick={handleActivate}
              disabled={activating || !inputKey.trim()}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              {activating ? <LoaderIcon /> : "Activate"}
            </Button>
          </div>
          <p className="text-xs text-slate-500">
            License keys are sent to your email after purchase.{" "}
            <a href="https://vaultbrix.com/pricing" className="text-emerald-400 hover:underline">
              Purchase a license
            </a>
          </p>
        </CardContent>
      </Card>

      {/* Features */}
      {features && (
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader>
            <CardTitle className="text-white">Enabled Features</CardTitle>
            <CardDescription>
              Features available with your current {status === "trial" ? "trial" : "license"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              <FeatureItem name="Core Platform" enabled={features.core_platform} />
              <FeatureItem name="PostgreSQL + pgvector" enabled={features.postgres_pgvector} />
              <FeatureItem name="Supabase API" enabled={features.supabase_api} />
              <FeatureItem name="MCP Server" enabled={features.mcp_server} />
              <FeatureItem name="Snipara Engine" enabled={features.snipara_engine} />
              <FeatureItem name="Claude Code Integration" enabled={features.claude_code_integration} />
              <FeatureItem name="Cursor Integration" enabled={features.cursor_integration} />
              <FeatureItem name="Audit Logs" enabled={features.audit_logs} />
              <FeatureItem name="SOC 2 Documentation" enabled={features.soc2_docs} />
              <FeatureItem name="GDPR Documentation" enabled={features.gdpr_docs} />
              <FeatureItem name="LPD Documentation" enabled={features.lpd_docs} />
              <FeatureItem name="Dedicated CSM" enabled={features.dedicated_csm} />
              <FeatureItem name="SLA Guarantee" enabled={features.sla_guarantee} />
              <FeatureItem name="Architecture Reviews" enabled={features.architecture_reviews} />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Instance Information */}
      <Card className="bg-slate-900 border-slate-800">
        <CardHeader>
          <CardTitle className="text-white text-sm">Instance Information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="text-slate-400">Instance ID</span>
            <div className="flex items-center gap-2">
              <code className="text-slate-300 bg-slate-800 px-2 py-1 rounded text-xs font-mono">
                {instanceId || "Loading..."}
              </code>
              {instanceId && (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => handleCopy(instanceId, "instance")}
                  className="h-6 w-6 text-slate-400 hover:text-white"
                >
                  {copied === "instance" ? <CheckIcon /> : <CopyIcon />}
                </Button>
              )}
            </div>
          </div>
          {license?.support && (
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-400">Support Contact</span>
              <a href={`mailto:${license.support.email}`} className="text-emerald-400 hover:underline">
                {license.support.email}
              </a>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Clear License (only show if licensed) */}
      {licenseKey && (
        <Card className="bg-slate-900 border-red-900/50">
          <CardHeader>
            <CardTitle className="text-red-400 text-sm">Danger Zone</CardTitle>
          </CardHeader>
          <CardContent>
            <Button
              variant="destructive"
              onClick={clearLicense}
              className="bg-red-600 hover:bg-red-700"
            >
              Remove License
            </Button>
            <p className="text-xs text-slate-500 mt-2">
              This will remove the license from this instance. You can re-activate it later.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
