"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  LogOut,
  Settings,
  Users,
  Database,
  BarChart3,
  ShieldCheck,
  ChevronLeft,
  Shield,
  Lock,
  FileText,
  Clock,
  Server,
  Bell,
  Key,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { useTheme } from "next-themes";
import { api } from "@/lib/api";

const WWW_URL = process.env.NEXT_PUBLIC_WWW_URL || "/";

const navigation = [
  { name: "Overview", href: "/admin", icon: BarChart3 },
  { name: "Services", href: "/admin/services", icon: Server },
  { name: "Projects", href: "/admin/projects", icon: Database },
  { name: "Users", href: "/admin/users", icon: Users },
  { name: "Super Admins", href: "/admin/super-admins", icon: ShieldCheck },
  { name: "Security", href: "/admin/security", icon: Shield },
  { name: "Lockouts", href: "/admin/security/lockouts", icon: Lock },
  { name: "Secret Rotation", href: "/admin/secrets", icon: Key },
  { name: "IR Drills", href: "/admin/compliance/ir-drills", icon: FileText },
  { name: "Scheduled Tasks", href: "/admin/compliance/scheduled-tasks", icon: Clock },
  { name: "Alert Settings", href: "/admin/settings", icon: Bell },
];

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session, status } = useSession();
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Check if user is super admin
  useEffect(() => {
    async function checkAdmin() {
      if (status === "unauthenticated") {
        router.push(`/login?callbackUrl=${encodeURIComponent(pathname)}`);
        return;
      }

      if (status === "authenticated" && session?.user?.email) {
        try {
          // Exchange token to get JWT with is_super_admin flag
          const result = await api.exchangeToken();

          if (!result.user?.is_super_admin) {
            // Not a super admin - redirect to dashboard
            router.push("/dashboard");
            return;
          }

          setIsAuthorized(true);
        } catch (error) {
          console.error("Admin check failed:", error);
          router.push("/dashboard");
        } finally {
          setLoading(false);
        }
      }
    }

    if (status !== "loading") {
      checkAdmin();
    }
  }, [status, session, router, pathname]);

  if (status === "loading" || loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-500 mx-auto mb-4"></div>
          <span className="text-muted-foreground">
            Verifying admin access...
          </span>
        </div>
      </div>
    );
  }

  if (!isAuthorized) {
    return null; // Redirect in progress
  }

  const userEmail = session?.user?.email || "";
  const userName = session?.user?.name || userEmail.split("@")[0] || "Admin";
  const userImage = session?.user?.image;
  const userInitials = userName.slice(0, 2).toUpperCase();

  return (
    <div className="min-h-screen bg-background">
      {/* Top Navigation */}
      <header className="sticky top-0 z-50 border-b border-border bg-background/90 backdrop-blur">
        <div className="flex h-14 items-center px-4 gap-4">
          <Link href={WWW_URL}>
            <Image
              src={
                mounted && resolvedTheme === "light"
                  ? "/brand/logo/vaultbrix-logo-light.svg"
                  : "/brand/logo/vaultbrix-logo.svg"
              }
              alt="VaultBrix"
              width={140}
              height={32}
              className="h-8 w-auto"
            />
          </Link>

          <div className="flex items-center gap-2 text-sm">
            <ShieldCheck className="h-4 w-4 text-red-400" />
            <span className="font-semibold text-red-400">Super Admin</span>
          </div>

          <div className="flex-1" />

          <Link
            href="/dashboard"
            className="text-muted-foreground hover:text-foreground text-sm flex items-center gap-1"
          >
            <ChevronLeft className="h-4 w-4" />
            Back to Dashboard
          </Link>

          <ThemeToggle />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="rounded-full">
                <Avatar className="h-8 w-8">
                  {userImage && <AvatarImage src={userImage} alt={userName} />}
                  <AvatarFallback className="bg-muted text-muted-foreground">
                    {userInitials}
                  </AvatarFallback>
                </Avatar>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="bg-popover border-border"
            >
              <DropdownMenuLabel className="text-foreground">
                {userEmail}
              </DropdownMenuLabel>
              <DropdownMenuSeparator className="bg-border" />
              <DropdownMenuItem
                asChild
                className="text-muted-foreground focus:bg-muted cursor-pointer"
              >
                <Link href="/dashboard/settings">
                  <Settings className="mr-2 h-4 w-4" />
                  Account Settings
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
        {/* Sidebar */}
        <aside className="w-64 flex-shrink-0 flex-col border-r border-border min-h-[calc(100vh-3.5rem)] hidden lg:flex">
          <nav className="flex-1 p-4 space-y-1">
            {navigation.map((item) => {
              // Exact match for most items, or startsWith for nested routes
              // But exclude parent matches when a child route is more specific
              const isExactMatch = pathname === item.href;
              const isNestedMatch = item.href !== "/admin" && pathname.startsWith(item.href + "/");
              // Check if a more specific nav item matches the current path
              const hasMoreSpecificMatch = navigation.some(
                (other) =>
                  other.href !== item.href &&
                  other.href.startsWith(item.href) &&
                  (pathname === other.href || pathname.startsWith(other.href + "/"))
              );
              const isActive = isExactMatch || (isNestedMatch && !hasMoreSpecificMatch);
              return (
                <Link key={item.name} href={item.href}>
                  <div
                    className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition ${
                      isActive
                        ? "bg-red-500/10 text-red-400 border border-red-500/20"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                    }`}
                  >
                    <item.icon className="h-4 w-4" />
                    {item.name}
                  </div>
                </Link>
              );
            })}
          </nav>
        </aside>

        {/* Main Content */}
        <main className="flex-1 min-w-0 overflow-hidden p-6">{children}</main>
      </div>
    </div>
  );
}
