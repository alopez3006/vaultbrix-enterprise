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
} from "@/components/ui/dialog";
import { Mail, Link as LinkIcon, Image, Zap, Plus, FileText, Trash2 } from "lucide-react";
import { useFunctions } from "@/hooks/useApi";
import { useProject } from "@/contexts/ProjectContext";
import type { EdgeFunction } from "@/lib/api";

interface FunctionLog {
  timestamp: string;
  level: string;
  message: string;
}

const templates = [
  {
    id: "email",
    name: "Email Handler",
    Icon: Mail,
    description: "Send transactional emails via Resend",
    code: `import "jsr:@supabase/functions-js/edge-runtime.d.ts";

// Email handler using Resend API
// Set RESEND_API_KEY in your function environment variables

interface EmailRequest {
  to: string | string[];
  subject: string;
  html?: string;
  text?: string;
  from?: string;
}

Deno.serve(async (req: Request) => {
  // Only allow POST
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json" },
    });
  }

  try {
    const apiKey = Deno.env.get("RESEND_API_KEY");
    if (!apiKey) {
      return new Response(JSON.stringify({ error: "RESEND_API_KEY not configured" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }

    const { to, subject, html, text, from }: EmailRequest = await req.json();

    // Validate required fields
    if (!to || !subject || (!html && !text)) {
      return new Response(JSON.stringify({
        error: "Missing required fields: to, subject, and either html or text"
      }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Send email via Resend API
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": \`Bearer \${apiKey}\`,
      },
      body: JSON.stringify({
        from: from || "Vaultbrix <noreply@starbox-group.com>",
        to: Array.isArray(to) ? to : [to],
        subject,
        html,
        text,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      console.error("Resend API error:", data);
      return new Response(JSON.stringify({ error: data.message || "Failed to send email" }), {
        status: response.status,
        headers: { "Content-Type": "application/json" },
      });
    }

    console.log(\`Email sent to \${to}: \${data.id}\`);
    return new Response(JSON.stringify({ success: true, id: data.id }), {
      headers: { "Content-Type": "application/json" },
    });

  } catch (error) {
    console.error("Email handler error:", error);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
});`,
  },
  {
    id: "webhook",
    name: "Webhook Processor",
    Icon: LinkIcon,
    description: "Handle incoming webhooks with signature verification",
    code: `import "jsr:@supabase/functions-js/edge-runtime.d.ts";

// Webhook processor with optional signature verification
// Set WEBHOOK_SECRET in your function environment variables for signature verification

interface WebhookPayload {
  event: string;
  data: Record<string, unknown>;
  timestamp?: string;
}

// Verify HMAC signature (optional, for secure webhooks)
async function verifySignature(
  payload: string,
  signature: string | null,
  secret: string
): Promise<boolean> {
  if (!signature) return false;

  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(payload));
  const expectedSig = Array.from(new Uint8Array(sig))
    .map(b => b.toString(16).padStart(2, "0"))
    .join("");

  return \`sha256=\${expectedSig}\` === signature;
}

Deno.serve(async (req: Request) => {
  // Only allow POST
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json" },
    });
  }

  try {
    const rawBody = await req.text();
    const secret = Deno.env.get("WEBHOOK_SECRET");

    // Verify signature if secret is configured
    if (secret) {
      const signature = req.headers.get("x-webhook-signature") ||
                        req.headers.get("x-hub-signature-256");
      const isValid = await verifySignature(rawBody, signature, secret);

      if (!isValid) {
        console.warn("Invalid webhook signature");
        return new Response(JSON.stringify({ error: "Invalid signature" }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        });
      }
    }

    const payload: WebhookPayload = JSON.parse(rawBody);

    console.log(\`Webhook received: \${payload.event}\`, {
      timestamp: payload.timestamp || new Date().toISOString(),
      dataKeys: Object.keys(payload.data || {}),
    });

    // Process based on event type
    switch (payload.event) {
      case "user.created":
        console.log("Processing user creation:", payload.data);
        break;
      case "payment.completed":
        console.log("Processing payment:", payload.data);
        break;
      default:
        console.log(\`Unhandled event type: \${payload.event}\`);
    }

    return new Response(JSON.stringify({
      received: true,
      event: payload.event,
      processedAt: new Date().toISOString(),
    }), {
      headers: { "Content-Type": "application/json" },
    });

  } catch (error) {
    console.error("Webhook processing error:", error);
    return new Response(JSON.stringify({ error: "Failed to process webhook" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }
});`,
  },
  {
    id: "image",
    name: "Image Transform URL",
    Icon: Image,
    description: "Generate Supabase Storage image transform URLs",
    code: `import "jsr:@supabase/functions-js/edge-runtime.d.ts";

// Image transform URL generator
// Uses Supabase Storage built-in image transformations
// Docs: https://supabase.com/docs/guides/storage/serving/image-transformations

interface TransformRequest {
  bucket: string;
  path: string;
  width?: number;
  height?: number;
  quality?: number;
  format?: "origin" | "avif" | "webp";
  resize?: "cover" | "contain" | "fill";
}

Deno.serve(async (req: Request) => {
  // Allow GET for URL generation, POST for batch
  if (req.method !== "POST" && req.method !== "GET") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json" },
    });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ||
                        Deno.env.get("VAULTBRIX_URL");

    if (!supabaseUrl) {
      return new Response(JSON.stringify({
        error: "SUPABASE_URL or VAULTBRIX_URL not configured"
      }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }

    let params: TransformRequest;

    if (req.method === "GET") {
      const url = new URL(req.url);
      params = {
        bucket: url.searchParams.get("bucket") || "",
        path: url.searchParams.get("path") || "",
        width: url.searchParams.get("width") ? parseInt(url.searchParams.get("width")!) : undefined,
        height: url.searchParams.get("height") ? parseInt(url.searchParams.get("height")!) : undefined,
        quality: url.searchParams.get("quality") ? parseInt(url.searchParams.get("quality")!) : undefined,
        format: url.searchParams.get("format") as TransformRequest["format"],
        resize: url.searchParams.get("resize") as TransformRequest["resize"],
      };
    } else {
      params = await req.json();
    }

    const { bucket, path, width, height, quality, format, resize } = params;

    if (!bucket || !path) {
      return new Response(JSON.stringify({
        error: "Missing required fields: bucket and path"
      }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Build transform options string
    const transforms: string[] = [];
    if (width) transforms.push(\`width=\${width}\`);
    if (height) transforms.push(\`height=\${height}\`);
    if (quality) transforms.push(\`quality=\${quality}\`);
    if (format) transforms.push(\`format=\${format}\`);
    if (resize) transforms.push(\`resize=\${resize}\`);

    // Generate the transform URL
    const transformStr = transforms.length > 0 ? \`/\${transforms.join(",")}\` : "";
    const transformUrl = \`\${supabaseUrl}/storage/v1/render/image/public/\${bucket}/\${path}\${transformStr}\`;

    // Also provide direct URL for comparison
    const directUrl = \`\${supabaseUrl}/storage/v1/object/public/\${bucket}/\${path}\`;

    console.log(\`Generated transform URL for \${bucket}/\${path}\`, { width, height, format });

    return new Response(JSON.stringify({
      success: true,
      transformUrl,
      directUrl,
      transforms: { width, height, quality, format, resize },
    }), {
      headers: { "Content-Type": "application/json" },
    });

  } catch (error) {
    console.error("Image transform error:", error);
    return new Response(JSON.stringify({ error: "Failed to generate transform URL" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
});`,
  },
];

export default function FunctionsPage() {
  const { currentProject, isLoading: projectLoading, isAuthenticated } = useProject();
  const {
    functions,
    loading,
    error,
    fetchFunctions,
    deployFunction,
    updateFunction,
    deleteFunction,
    getLogs,
  } = useFunctions();

  // Dialog states
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [templateDialogOpen, setTemplateDialogOpen] = useState(false);
  const [logsDialogOpen, setLogsDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  // Form states
  const [newFunctionName, setNewFunctionName] = useState("");
  const [newFunctionCode, setNewFunctionCode] = useState(`import "jsr:@supabase/functions-js/edge-runtime.d.ts";

Deno.serve(async (req: Request) => {
  const data = { message: "Hello from Edge Function!" };

  return new Response(JSON.stringify(data), {
    headers: { "Content-Type": "application/json" },
  });
});`);
  const [verifyJwt, setVerifyJwt] = useState(true);

  // Selected items
  const [selectedFunction, setSelectedFunction] = useState<EdgeFunction | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState<typeof templates[0] | null>(null);
  const [functionLogs, setFunctionLogs] = useState<FunctionLog[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);

  // Fetch functions when project is ready (authenticated + project selected)
  useEffect(() => {
    if (isAuthenticated && currentProject) {
      fetchFunctions();
    }
  }, [isAuthenticated, currentProject, fetchFunctions]);

  // Calculate stats - use defensive checks for array operations
  const activeFunctions = Array.isArray(functions) ? functions.filter((f) => f?.status === "active").length : 0;
  const totalInvocations = Array.isArray(functions) ? functions.reduce((sum, f) => sum + (f?.invocationCount ?? 0), 0) : 0;

  const handleDeployFunction = async () => {
    if (!newFunctionName.trim()) return;

    const result = await deployFunction({
      name: newFunctionName.toLowerCase().replace(/\s+/g, "-"),
      entrypoint: "index.ts",
      verifyJwt,
      files: [{ name: "index.ts", content: newFunctionCode }],
    });

    if (result) {
      setCreateDialogOpen(false);
      setNewFunctionName("");
      setNewFunctionCode(`import "jsr:@supabase/functions-js/edge-runtime.d.ts";

Deno.serve(async (req: Request) => {
  const data = { message: "Hello from Edge Function!" };

  return new Response(JSON.stringify(data), {
    headers: { "Content-Type": "application/json" },
  });
});`);
    }
  };

  const handleDeployTemplate = async () => {
    if (!selectedTemplate) return;

    const result = await deployFunction({
      name: selectedTemplate.id + "-" + Date.now().toString(36),
      entrypoint: "index.ts",
      verifyJwt: true,
      files: [{ name: "index.ts", content: selectedTemplate.code }],
    });

    if (result) {
      setTemplateDialogOpen(false);
      setSelectedTemplate(null);
    }
  };

  const handleViewLogs = async (fn: EdgeFunction) => {
    setSelectedFunction(fn);
    setLogsDialogOpen(true);
    setLogsLoading(true);

    const logs = await getLogs(fn.id, 50);
    setFunctionLogs(logs as FunctionLog[]);
    setLogsLoading(false);
  };

  const handleToggleFunction = async (fn: EdgeFunction) => {
    const newStatus = fn.status === "active" ? "disabled" : "active";
    await updateFunction(fn.id, { status: newStatus });
  };

  const handleDeleteFunction = async () => {
    if (!selectedFunction) return;

    const success = await deleteFunction(selectedFunction.id);
    if (success) {
      setDeleteDialogOpen(false);
      setSelectedFunction(null);
    }
  };

  const openEditDialog = (fn: EdgeFunction) => {
    setSelectedFunction(fn);
    setVerifyJwt(fn.verifyJwt);
    setEditDialogOpen(true);
  };

  const handleUpdateFunction = async () => {
    if (!selectedFunction) return;

    const result = await updateFunction(selectedFunction.id, { verifyJwt });
    if (result) {
      setEditDialogOpen(false);
      setSelectedFunction(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Edge Functions</h1>
          <p className="text-muted-foreground">Serverless functions at the edge</p>
        </div>
        <Button
          className="bg-emerald-600 hover:bg-emerald-700"
          onClick={() => setCreateDialogOpen(true)}
        >
          <Plus className="w-4 h-4 mr-2" />
          New Function
        </Button>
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
            <CardDescription>Functions</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-foreground">{functions.length}</div>
            <div className="text-sm text-muted-foreground">{activeFunctions} active</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Invocations</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-foreground">{totalInvocations.toLocaleString()}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Avg Response</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-foreground">-</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Error Rate</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-emerald-400">0%</div>
          </CardContent>
        </Card>
      </div>

      {/* Functions List */}
      <Card>
        <CardHeader>
          <CardTitle>Deployed Functions</CardTitle>
          <CardDescription>Your serverless edge functions</CardDescription>
        </CardHeader>
        <CardContent>
          {loading && functions.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">Loading functions...</div>
          ) : functions.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No functions deployed yet. Create your first function or use a template.
            </div>
          ) : (
            <div className="space-y-4">
              {functions.map((fn) => (
                <div
                  key={fn.id}
                  className="flex items-center justify-between p-4 bg-muted/50 rounded-lg border"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 bg-purple-500/20 rounded-lg flex items-center justify-center">
                      <Zap className="w-5 h-5 text-yellow-400" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <code className="text-foreground font-mono">{fn.name}</code>
                        <Badge
                          className={
                            fn.status === "active"
                              ? "bg-emerald-600/20 text-emerald-400 border-0"
                              : fn.status === "deploying"
                              ? "bg-yellow-600/20 text-yellow-400 border-0"
                              : "bg-muted text-muted-foreground border-0"
                          }
                        >
                          {fn.status}
                        </Badge>
                        {fn.verifyJwt && (
                          <Badge variant="outline" className="border-blue-500/50 text-blue-400">
                            JWT
                          </Badge>
                        )}
                      </div>
                      <div className="text-sm text-muted-foreground">
                        v{fn.version} • Last deployed: {fn.deployedAt ? new Date(fn.deployedAt).toLocaleDateString() : "Never"}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-8">
                    <div className="text-right">
                      <div className="text-foreground">{(fn.invocationCount || 0).toLocaleString()}</div>
                      <div className="text-xs text-muted-foreground">invocations</div>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleViewLogs(fn)}
                      >
                        <FileText className="w-4 h-4 mr-2" />
                        Logs
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openEditDialog(fn)}
                      >
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className={
                          fn.status === "active"
                            ? "border-yellow-500/50 text-yellow-400 hover:bg-yellow-500/10"
                            : "border-emerald-500/50 text-emerald-400 hover:bg-emerald-500/10"
                        }
                        onClick={() => handleToggleFunction(fn)}
                      >
                        {fn.status === "active" ? "Disable" : "Enable"}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-red-500/50 text-red-400 hover:bg-red-500/10"
                        onClick={() => {
                          setSelectedFunction(fn);
                          setDeleteDialogOpen(true);
                        }}
                      >
                        <Trash2 className="w-4 h-4 mr-2" />
                        Delete
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Quick Deploy */}
      <Card>
        <CardHeader>
          <CardTitle>Quick Deploy</CardTitle>
          <CardDescription>Deploy a function from template</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {templates.map((template) => (
              <div
                key={template.id}
                onClick={() => {
                  setSelectedTemplate(template);
                  setTemplateDialogOpen(true);
                }}
                className="p-4 bg-muted/50 rounded-lg border hover:border-emerald-500/50 transition cursor-pointer"
              >
                <div className="text-lg mb-2 text-foreground flex items-center gap-2">
                  <template.Icon className="w-5 h-5" />
                  {template.name}
                </div>
                <div className="text-sm text-muted-foreground">{template.description}</div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Create Function Dialog */}
      <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Create New Function</DialogTitle>
            <DialogDescription>
              Write your Edge Function code in TypeScript/Deno.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Function Name</Label>
              <Input
                value={newFunctionName}
                onChange={(e) => setNewFunctionName(e.target.value)}
                placeholder="my-function"
              />
            </div>
            <div className="space-y-2">
              <Label>Code (index.ts)</Label>
              <textarea
                value={newFunctionCode}
                onChange={(e) => setNewFunctionCode(e.target.value)}
                className="w-full h-64 bg-muted border rounded-md p-3 font-mono text-sm text-foreground"
              />
            </div>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="verifyJwt"
                checked={verifyJwt}
                onChange={(e) => setVerifyJwt(e.target.checked)}
                className="rounded"
              />
              <Label htmlFor="verifyJwt">
                Require JWT authentication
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
              onClick={handleDeployFunction}
              disabled={!newFunctionName.trim() || loading}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              {loading ? "Deploying..." : "Deploy Function"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Deploy Template Dialog */}
      <Dialog open={templateDialogOpen} onOpenChange={setTemplateDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              Deploy {selectedTemplate && <selectedTemplate.Icon className="w-5 h-5" />} {selectedTemplate?.name}
            </DialogTitle>
            <DialogDescription>
              {selectedTemplate?.description}
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <p className="text-foreground/80">
              This will create a new Edge Function from the {selectedTemplate?.name} template. You can
              customize the code after deployment.
            </p>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setTemplateDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              onClick={handleDeployTemplate}
              disabled={loading}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              {loading ? "Deploying..." : "Deploy Function"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Logs Dialog */}
      <Dialog open={logsDialogOpen} onOpenChange={setLogsDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle>Logs: {selectedFunction?.name}</DialogTitle>
            <DialogDescription>Recent function invocation logs</DialogDescription>
          </DialogHeader>
          <div className="overflow-auto max-h-96 bg-background rounded p-4 font-mono text-sm border">
            {logsLoading ? (
              <div className="text-muted-foreground">Loading logs...</div>
            ) : functionLogs.length === 0 ? (
              <div className="text-muted-foreground">No logs available.</div>
            ) : (
              functionLogs.map((log, i) => (
                <div key={i} className="py-1 border-b">
                  <span className="text-muted-foreground">{new Date(log.timestamp).toISOString()}</span>
                  <span className={`ml-2 ${log.level === "error" ? "text-red-400" : "text-foreground/80"}`}>
                    [{log.level}]
                  </span>
                  <span className="ml-2 text-foreground">{log.message}</span>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Function Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Function: {selectedFunction?.name}</DialogTitle>
            <DialogDescription>Update function settings.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="editVerifyJwt"
                checked={verifyJwt}
                onChange={(e) => setVerifyJwt(e.target.checked)}
                className="rounded"
              />
              <Label htmlFor="editVerifyJwt">
                Require JWT authentication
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
              onClick={handleUpdateFunction}
              disabled={loading}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              {loading ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Function Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Function</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete <strong>{selectedFunction?.name}</strong>? This action cannot be
              undone.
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
              onClick={handleDeleteFunction}
              disabled={loading}
              className="bg-red-600 hover:bg-red-700"
            >
              {loading ? "Deleting..." : "Delete Function"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
