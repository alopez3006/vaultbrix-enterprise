"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import {
  CheckIcon,
  ChevronDownIcon,
  LogOut,
  Settings,
  CreditCard,
  LayoutDashboard,
  Database,
  KeyRound,
  HardDrive,
  Zap,
  Brain,
  Receipt,
  Cog,
  Menu,
  ArrowRightLeft,
  ShieldCheck,
  Shield,
  Users,
  ClipboardCheck,
} from "lucide-react";
import { ProjectProvider, useProject } from "@/contexts/ProjectContext";
import { ThemeToggle } from "@/components/theme-toggle";
import { CreateProjectModal } from "@/components/CreateProjectModal";
import { useTheme } from "next-themes";
import { useMigrations } from "@/hooks/useApi";

// Marketing site URL (www subdomain)
const WWW_URL = process.env.NEXT_PUBLIC_WWW_URL || "/";

// Navigation items with optional feature requirements
interface NavItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  requiredFeature?: string; // SOC 2 feature required to show this item
}

const navigation: NavItem[] = [
  { name: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { name: "Database", href: "/dashboard/database", icon: Database },
  { name: "Migrations", href: "/dashboard/migrations", icon: ArrowRightLeft },
  { name: "Auth", href: "/dashboard/auth", icon: KeyRound },
  { name: "Storage", href: "/dashboard/storage", icon: HardDrive },
  { name: "Functions", href: "/dashboard/functions", icon: Zap },
  { name: "AI Context", href: "/dashboard/ai-context", icon: Brain },
  // SOC 2 Compliance (gated by plan features)
  { name: "Security", href: "/dashboard/security", icon: Shield },
  { name: "Access Reviews", href: "/dashboard/access-reviews", icon: Users, requiredFeature: "access_reviews" },
  { name: "Compliance", href: "/dashboard/compliance", icon: ClipboardCheck, requiredFeature: "compliance_reports" },
  // Account
  { name: "Billing", href: "/dashboard/billing", icon: Receipt },
  { name: "Settings", href: "/dashboard/settings", icon: Cog },
];

function DashboardContent({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session, status } = useSession();
  const { currentProject, setCurrentProject, projects, isLoading: projectsLoading, isAuthenticated, isSuperAdmin, error: authError, hasFeature } = useProject();

  // Filter navigation items based on feature availability
  const filteredNavigation = navigation.filter((item) => {
    if (!item.requiredFeature) return true;
    return hasFeature(item.requiredFeature);
  });
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  // Track in-progress migrations for indicator
  const { migrations, fetchMigrations } = useMigrations(currentProject?.id);
  const hasActiveMigration = migrations.some(
    (m) => m.status === "pending" || m.status === "analyzing" || m.status === "migrating" || m.status === "verifying"
  );

  // Fetch migrations periodically to update indicator
  useEffect(() => {
    if (currentProject?.id && isAuthenticated) {
      fetchMigrations();
      const interval = setInterval(fetchMigrations, 10000); // Check every 10s
      return () => clearInterval(interval);
    }
  }, [currentProject?.id, isAuthenticated, fetchMigrations]);

  // Avoid hydration mismatch for theme-dependent content
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Standard hydration pattern
    setMounted(true);
  }, []);

  // Redirect to login if not authenticated
  useEffect(() => {
    if (status === "unauthenticated") {
      router.push(`/login?callbackUrl=${encodeURIComponent(pathname)}`);
    }
  }, [status, router, pathname]);

  // Show loading while checking auth
  if (status === "loading") {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500 mx-auto mb-4"></div>
          <span className="text-muted-foreground">Loading...</span>
        </div>
      </div>
    );
  }

  // Don't render dashboard if not authenticated
  if (status === "unauthenticated") {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500 mx-auto mb-4"></div>
          <span className="text-muted-foreground">Redirecting to login...</span>
        </div>
      </div>
    );
  }

  // Wait for token exchange to complete before rendering children
  // This prevents API calls from being made before the JWT token is available
  if (projectsLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500 mx-auto mb-4"></div>
          <span className="text-muted-foreground">Loading projects...</span>
        </div>
      </div>
    );
  }

  // Show error if token exchange failed
  if (!isAuthenticated && authError) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center max-w-md">
          <div className="text-red-500 text-4xl mb-4">!</div>
          <h2 className="text-xl font-semibold text-foreground mb-2">Authentication Error</h2>
          <p className="text-muted-foreground mb-4">{authError}</p>
          <button
            onClick={() => signOut({ callbackUrl: "/login" })}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg"
          >
            Sign Out & Try Again
          </button>
        </div>
      </div>
    );
  }

  // If not authenticated and no error, show loading (edge case)
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500 mx-auto mb-4"></div>
          <span className="text-muted-foreground">Connecting to API...</span>
        </div>
      </div>
    );
  }

  const userEmail = session?.user?.email || "";
  const userName = session?.user?.name || userEmail.split("@")[0] || "User";
  const userImage = session?.user?.image;
  const userInitials = userName.slice(0, 2).toUpperCase();

  // Determine tier badge style
  const getTierStyle = (tier: string) => {
    switch (tier) {
      case "Pro":
        return "border-emerald-500/50 text-emerald-400 bg-emerald-500/10";
      case "Enterprise":
        return "border-purple-500/50 text-purple-400 bg-purple-500/10";
      default:
        return "border-border text-muted-foreground";
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Top Navigation */}
      <header className="sticky top-0 z-50 border-b border-border bg-background/90 backdrop-blur">
        <div className="flex h-14 items-center px-4 gap-4">
          {/* Mobile Menu */}
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden text-muted-foreground">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-64 bg-card border-border p-0">
              <div className="p-4 border-b border-border">
                <Link href={WWW_URL}>
                  <Image
                    src={mounted && resolvedTheme === "light" ? "/brand/logo/vaultbrix-logo-light.svg" : "/brand/logo/vaultbrix-logo.svg"}
                    alt="VaultBrix"
                    width={140}
                    height={32}
                    className="h-8 w-auto"
                  />
                </Link>
              </div>
              <nav className="p-2">
                {filteredNavigation.map((item) => (
                  <Link key={item.name} href={item.href}>
                    <div
                      className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition ${
                        pathname === item.href
                          ? "bg-muted text-foreground"
                          : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                      }`}
                    >
                      <item.icon className="h-4 w-4" />
                      {item.name}
                      {item.name === "Migrations" && hasActiveMigration && (
                        <span className="ml-auto flex h-2 w-2">
                          <span className="animate-ping absolute inline-flex h-2 w-2 rounded-full bg-yellow-400 opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-2 w-2 bg-yellow-500"></span>
                        </span>
                      )}
                    </div>
                  </Link>
                ))}
              </nav>
            </SheetContent>
          </Sheet>

          {/* Logo - links to marketing site */}
          <Link href={WWW_URL}>
            <Image
              src={mounted && resolvedTheme === "light" ? "/brand/logo/vaultbrix-logo-light.svg" : "/brand/logo/vaultbrix-logo.svg"}
              alt="VaultBrix"
              width={140}
              height={32}
              className="h-8 w-auto hidden sm:block"
            />
            <Image
              src={mounted && resolvedTheme === "light" ? "/brand/icons/vaultbrix-icon-light.svg" : "/brand/icons/icon-master.png"}
              alt="VaultBrix"
              width={32}
              height={32}
              className="h-8 w-8 rounded sm:hidden"
            />
          </Link>

          {/* Project Selector */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="text-muted-foreground hover:text-foreground gap-2">
                {projectsLoading ? (
                  <span className="text-muted-foreground">Loading...</span>
                ) : currentProject ? (
                  <>
                    <Badge variant="outline" className={getTierStyle(currentProject.tier)}>
                      {currentProject.tier}
                    </Badge>
                    <span>{currentProject.displayName || currentProject.name}</span>
                  </>
                ) : (
                  <span className="text-muted-foreground">No projects</span>
                )}
                <ChevronDownIcon className="h-4 w-4 text-muted-foreground" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="bg-popover border-border">
              <DropdownMenuLabel className="text-muted-foreground">Projects</DropdownMenuLabel>
              <DropdownMenuSeparator className="bg-border" />
              {projects.length === 0 ? (
                <DropdownMenuItem disabled className="text-muted-foreground">
                  No projects yet
                </DropdownMenuItem>
              ) : (
                projects.map((project) => (
                  <DropdownMenuItem
                    key={project.id}
                    className="text-foreground focus:bg-muted cursor-pointer"
                    onClick={() => setCurrentProject(project)}
                  >
                    <div className="flex items-center justify-between w-full">
                      <div className="flex items-center">
                        <Badge variant="outline" className={`mr-2 text-xs ${getTierStyle(project.tier)}`}>
                          {project.tier}
                        </Badge>
                        {project.displayName || project.name}
                      </div>
                      {currentProject?.id === project.id && (
                        <CheckIcon className="h-4 w-4 text-emerald-400 ml-2" />
                      )}
                    </div>
                  </DropdownMenuItem>
                ))
              )}
              <DropdownMenuSeparator className="bg-border" />
              <DropdownMenuItem
                className="text-emerald-400 focus:bg-muted cursor-pointer"
                onSelect={() => setCreateModalOpen(true)}
              >
                + New Project
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Spacer */}
          <div className="flex-1" />

          {/* Right Side */}
          {isSuperAdmin && (
            <Link
              href="/admin"
              className="text-red-400 hover:text-red-300 text-sm hidden sm:flex items-center gap-1.5"
            >
              <ShieldCheck className="h-4 w-4" />
              Super Admin
            </Link>
          )}
          <Link href="/docs" className="text-muted-foreground hover:text-foreground text-sm hidden sm:block">
            Docs
          </Link>
          <Link href="/support" className="text-muted-foreground hover:text-foreground text-sm hidden sm:block">
            Support
          </Link>
          <ThemeToggle />

          {/* User Menu */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="rounded-full">
                <Avatar className="h-8 w-8">
                  {userImage && <AvatarImage src={userImage} alt={userName} />}
                  <AvatarFallback className="bg-muted text-muted-foreground">{userInitials}</AvatarFallback>
                </Avatar>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="bg-popover border-border">
              <DropdownMenuLabel className="text-foreground">{userEmail}</DropdownMenuLabel>
              <DropdownMenuSeparator className="bg-border" />
              {isSuperAdmin && (
                <>
                  <DropdownMenuItem asChild className="text-red-400 focus:bg-muted cursor-pointer">
                    <Link href="/admin">
                      <ShieldCheck className="mr-2 h-4 w-4" />
                      Super Admin
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator className="bg-border" />
                </>
              )}
              <DropdownMenuItem asChild className="text-muted-foreground focus:bg-muted cursor-pointer">
                <Link href="/dashboard/settings">
                  <Settings className="mr-2 h-4 w-4" />
                  Account Settings
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild className="text-muted-foreground focus:bg-muted cursor-pointer">
                <Link href="/dashboard/billing">
                  <CreditCard className="mr-2 h-4 w-4" />
                  Billing
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator className="bg-border" />
              <DropdownMenuItem
                className="text-red-400 focus:bg-muted cursor-pointer"
                onClick={() => signOut({ callbackUrl: "/" })}
              >
                <LogOut className="mr-2 h-4 w-4" />
                Sign Out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <div className="flex">
        {/* Sidebar - Desktop */}
        <aside className="hidden lg:flex w-64 flex-shrink-0 flex-col border-r border-border min-h-[calc(100vh-3.5rem)]">
          <nav className="flex-1 p-4 space-y-1">
            {filteredNavigation.map((item) => (
              <Link key={item.name} href={item.href}>
                <div
                  className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition ${
                    pathname === item.href
                      ? "bg-muted text-foreground"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                  }`}
                >
                  <item.icon className="h-4 w-4" />
                  {item.name}
                  {item.name === "Migrations" && hasActiveMigration && (
                    <span className="ml-auto flex h-2 w-2 relative">
                      <span className="animate-ping absolute inline-flex h-2 w-2 rounded-full bg-yellow-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-yellow-500"></span>
                    </span>
                  )}
                </div>
              </Link>
            ))}
          </nav>

          {/* Bottom Section */}
          <div className="p-4 border-t border-border">
            <div className="rounded-lg bg-muted/50 p-4">
              <div className="text-sm text-muted-foreground mb-2">AI Context Usage</div>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-bold text-foreground">0</span>
                <span className="text-muted-foreground">/ 10,000</span>
              </div>
              <div className="mt-2 h-2 bg-muted rounded-full overflow-hidden">
                <div className="h-full bg-emerald-500 rounded-full" style={{ width: "0%" }} />
              </div>
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 min-w-0 overflow-hidden p-6">{children}</main>
      </div>

      {/* Create Project Modal */}
      <CreateProjectModal
        open={createModalOpen}
        onOpenChange={setCreateModalOpen}
      />
    </div>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ProjectProvider>
      <DashboardContent>{children}</DashboardContent>
    </ProjectProvider>
  );
}
