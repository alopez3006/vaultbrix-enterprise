"use client";

import { ArrowUpRight, Lock } from "lucide-react";
import { Button } from "./button";
import { cn } from "@/lib/utils";

interface UpgradePromptProps {
  feature: string;
  minimumPlan: string;
  description?: string;
  className?: string;
  variant?: "inline" | "overlay" | "banner";
}

/**
 * UpgradePrompt component for displaying plan upgrade prompts
 * when a feature is not available on the current plan.
 */
export function UpgradePrompt({
  feature,
  minimumPlan,
  description,
  className,
  variant = "inline",
}: UpgradePromptProps) {
  const handleUpgrade = () => {
    window.open("https://app.vaultbrix.com/billing", "_blank");
  };

  if (variant === "banner") {
    return (
      <div
        className={cn(
          "flex items-center justify-between p-4 rounded-lg border border-amber-500/30 bg-amber-500/10",
          className
        )}
      >
        <div className="flex items-center gap-3">
          <Lock className="h-5 w-5 text-amber-400 flex-shrink-0" />
          <div>
            <p className="font-medium text-amber-200">{feature} requires {minimumPlan}</p>
            {description && (
              <p className="text-sm text-amber-300/70 mt-0.5">{description}</p>
            )}
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={handleUpgrade}
          className="border-amber-500/30 text-amber-300 hover:bg-amber-500/20 flex-shrink-0"
        >
          Upgrade
          <ArrowUpRight className="h-4 w-4 ml-1" />
        </Button>
      </div>
    );
  }

  if (variant === "overlay") {
    return (
      <div
        className={cn(
          "absolute inset-0 flex items-center justify-center bg-background/80 backdrop-blur-sm rounded-lg z-10",
          className
        )}
      >
        <div className="text-center p-6 max-w-sm">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-amber-500/20 mb-4">
            <Lock className="h-6 w-6 text-amber-400" />
          </div>
          <h3 className="text-lg font-medium text-foreground mb-2">{feature}</h3>
          <p className="text-sm text-muted-foreground mb-4">
            {description || `This feature requires the ${minimumPlan} plan or higher.`}
          </p>
          <Button onClick={handleUpgrade} className="bg-amber-600 hover:bg-amber-700">
            Upgrade to {minimumPlan}
            <ArrowUpRight className="h-4 w-4 ml-1" />
          </Button>
        </div>
      </div>
    );
  }

  // Default: inline
  return (
    <div
      className={cn(
        "flex items-center gap-2 px-3 py-2 rounded-md bg-amber-500/10 border border-amber-500/30 text-sm",
        className
      )}
    >
      <Lock className="h-4 w-4 text-amber-400 flex-shrink-0" />
      <span className="text-amber-300">
        Requires {minimumPlan}
      </span>
      <Button
        variant="link"
        size="sm"
        onClick={handleUpgrade}
        className="text-amber-400 hover:text-amber-300 p-0 h-auto"
      >
        Upgrade
        <ArrowUpRight className="h-3 w-3 ml-0.5" />
      </Button>
    </div>
  );
}

/**
 * FeatureGate component that conditionally renders children
 * or shows an upgrade prompt based on feature availability.
 */
interface FeatureGateProps {
  feature: string;
  hasFeature: boolean;
  minimumPlan: string;
  featureLabel?: string;
  description?: string;
  variant?: "inline" | "overlay" | "banner";
  children: React.ReactNode;
}

export function FeatureGate({
  feature,
  hasFeature,
  minimumPlan,
  featureLabel,
  description,
  variant = "banner",
  children,
}: FeatureGateProps) {
  if (hasFeature) {
    return <>{children}</>;
  }

  return (
    <UpgradePrompt
      feature={featureLabel || feature}
      minimumPlan={minimumPlan}
      description={description}
      variant={variant}
    />
  );
}

/**
 * GatedButton component for buttons that require a specific plan.
 * Shows an upgrade prompt tooltip or disables the button if the feature is not available.
 */
interface GatedButtonProps {
  hasFeature: boolean;
  minimumPlan: string;
  featureLabel?: string;
  children: React.ReactNode;
  onClick?: () => void;
  className?: string;
  variant?: "default" | "outline" | "ghost" | "destructive";
  size?: "default" | "sm" | "lg" | "icon";
  disabled?: boolean;
}

export function GatedButton({
  hasFeature,
  minimumPlan,
  featureLabel,
  children,
  onClick,
  className,
  variant = "outline",
  size = "default",
  disabled = false,
}: GatedButtonProps) {
  if (!hasFeature) {
    return (
      <Button
        variant={variant}
        size={size}
        disabled
        className={cn("opacity-50 cursor-not-allowed", className)}
        title={`Requires ${minimumPlan} plan`}
      >
        <Lock className="h-4 w-4 mr-1" />
        {children}
      </Button>
    );
  }

  return (
    <Button
      variant={variant}
      size={size}
      onClick={onClick}
      disabled={disabled}
      className={className}
    >
      {children}
    </Button>
  );
}
