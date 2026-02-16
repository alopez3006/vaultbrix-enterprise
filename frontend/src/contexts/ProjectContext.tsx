"use client";

import { createContext, useContext, useState, useEffect, ReactNode, useCallback } from "react";
import { useSession } from "next-auth/react";
import { api } from "@/lib/api";

export type Project = {
  id: string;
  name: string;
  tier: "Pro" | "Free" | "Enterprise";
  displayName?: string;
  slug?: string;
  status?: string;
};

// Map API plan to display tier
function mapPlanToTier(plan: string): "Pro" | "Free" | "Enterprise" {
  switch (plan?.toLowerCase()) {
    case "pro":
      return "Pro";
    case "enterprise":
      return "Enterprise";
    default:
      return "Free";
  }
}

type ProjectContextType = {
  currentProject: Project | null;
  setCurrentProject: (project: Project) => void;
  projects: Project[];
  isLoading: boolean;
  isAuthenticated: boolean; // True when we have a valid API token
  isSuperAdmin: boolean; // True when user is a platform super admin
  error: string | null;
  refetch: () => Promise<void>;
  // Feature flags for current project
  featureFlags: Record<string, boolean>;
  hasFeature: (feature: string) => boolean;
};

const ProjectContext = createContext<ProjectContextType | undefined>(undefined);

export function ProjectProvider({ children }: { children: ReactNode }) {
  const { data: session, status: sessionStatus } = useSession();
  const [projects, setProjects] = useState<Project[]>([]);
  const [currentProject, setCurrentProject] = useState<Project | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [featureFlags, setFeatureFlags] = useState<Record<string, boolean>>({});

  const fetchProjects = useCallback(async () => {
    if (sessionStatus !== "authenticated" || !session?.user?.email) {
      setIsLoading(false);
      setIsAuthenticated(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      // Always clear any stale token and get a fresh one
      // This prevents issues with tokens signed by old secrets after server restarts
      if (!api.getToken()) {
        console.log("[ProjectContext] No token, attempting exchange...");
      } else {
        console.log("[ProjectContext] Clearing existing token and getting fresh one...");
        api.clearToken();
      }

      const { projects: userProjects, user } = await api.exchangeToken();
      console.log("[ProjectContext] Token exchange successful, got", userProjects.length, "projects");

      // Mark as authenticated since we have a token now
      setIsAuthenticated(true);

      // Set super admin flag
      setIsSuperAdmin(user?.is_super_admin || false);

      // Map projects from token exchange response
      const mappedProjects = userProjects.map((p) => ({
        id: p.id,
        name: p.slug,
        tier: mapPlanToTier(p.plan),
        displayName: p.name,
        slug: p.slug,
        status: (p as { status?: string }).status || "active",
      }));

      setProjects(mappedProjects);

      // Set current project - restore from localStorage or use first one
      // Use functional update to avoid dependency on currentProject
      setCurrentProject((prevProject) => {
        // Don't override if already set (prevents re-setting on re-renders)
        if (prevProject) {
          // Ensure tenant ID is synced with current project
          api.setTenantId(prevProject.slug || prevProject.name);
          return prevProject;
        }

        if (mappedProjects.length === 0) {
          api.clearTenantId();
          return null;
        }

        let projectToSelect = mappedProjects[0];

        // Try to restore previously selected project from localStorage
        if (typeof window !== "undefined") {
          const savedProjectId = localStorage.getItem("vaultbrix_current_project");
          if (savedProjectId) {
            const savedProject = mappedProjects.find((p) => p.id === savedProjectId);
            if (savedProject) {
              projectToSelect = savedProject;
              console.log("[ProjectContext] Restored project from localStorage:", savedProject.slug);
            }
          }
        }

        // Sync tenant ID with API client
        api.setTenantId(projectToSelect.slug || projectToSelect.name);
        console.log("[ProjectContext] Set tenant ID to:", projectToSelect.slug);
        return projectToSelect;
      });
    } catch (err) {
      console.error("[ProjectContext] Failed to fetch projects:", err);
      setError(err instanceof Error ? err.message : "Failed to load projects");
      setIsAuthenticated(false);

      // Set empty projects list on error
      setProjects([]);
      // Clear tenant ID on error
      api.clearTenantId();
    } finally {
      setIsLoading(false);
    }
  // NOTE: Removed currentProject from dependencies to prevent re-fetching when project changes
  // The functional update pattern handles the previous project state internally
  }, [session, sessionStatus]);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  // Ensure API tenant ID stays synced with currentProject
  // This is a safeguard in case state gets out of sync
  useEffect(() => {
    if (currentProject) {
      const currentTenant = api.getTenantId();
      const expectedTenant = currentProject.slug || currentProject.name;
      if (currentTenant !== expectedTenant) {
        console.log("[ProjectContext] Syncing tenant ID:", expectedTenant);
        api.setTenantId(expectedTenant);
      }
    }
  }, [currentProject]);

  // Fetch feature flags for the current project
  const fetchFeatureFlags = useCallback(async () => {
    if (!api.hasTenant()) {
      setFeatureFlags({});
      return;
    }
    try {
      const result = await api.security.getFeatureFlags();
      setFeatureFlags(result.features || {});
    } catch (err) {
      console.error("[ProjectContext] Failed to fetch feature flags:", err);
      setFeatureFlags({});
    }
  }, []);

  // Fetch feature flags when project changes
  useEffect(() => {
    if (currentProject && isAuthenticated) {
      fetchFeatureFlags();
    }
  }, [currentProject, isAuthenticated, fetchFeatureFlags]);

  // Helper to check if a feature is available
  const hasFeature = useCallback((feature: string) => {
    return featureFlags[feature] === true;
  }, [featureFlags]);

  const handleSetCurrentProject = (project: Project) => {
    setCurrentProject(project);
    // Sync tenant ID with API client
    api.setTenantId(project.slug || project.name);
    // Store in localStorage for persistence
    if (typeof window !== "undefined") {
      localStorage.setItem("vaultbrix_current_project", project.id);
    }
  };

  return (
    <ProjectContext.Provider
      value={{
        currentProject,
        setCurrentProject: handleSetCurrentProject,
        projects,
        isLoading,
        isAuthenticated,
        isSuperAdmin,
        error,
        refetch: fetchProjects,
        featureFlags,
        hasFeature,
      }}
    >
      {children}
    </ProjectContext.Provider>
  );
}

export function useProject() {
  const context = useContext(ProjectContext);
  if (context === undefined) {
    throw new Error("useProject must be used within a ProjectProvider");
  }
  return context;
}
