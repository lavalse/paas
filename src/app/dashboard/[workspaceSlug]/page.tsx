"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";

interface AppTemplate {
  id: string;
  name: string;
  description: string;
  icon: string;
}

interface InstalledApp {
  id: string;
  status: string;
  port: number;
  url: string;
  errorMessage: string | null;
  createdAt: string;
  template: AppTemplate;
}

interface Workspace {
  id: string;
  name: string;
  slug: string;
  installedApps: InstalledApp[];
}

export default function WorkspaceDetailPage() {
  const params = useParams();
  const router = useRouter();
  const slug = params.workspaceSlug as string;

  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [templates, setTemplates] = useState<AppTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [deploying, setDeploying] = useState<string | null>(null);

  const loadWorkspace = useCallback(async () => {
    const res = await fetch(`/api/workspaces/by-slug/${slug}`);
    if (res.ok) {
      const data = await res.json();
      setWorkspace(data.workspace);
    }
    setLoading(false);
  }, [slug]);

  useEffect(() => {
    loadWorkspace();
    fetch("/api/templates")
      .then((r) => r.json())
      .then((d) => setTemplates(d.templates || []));
  }, [loadWorkspace]);

  // Poll for deploying apps
  useEffect(() => {
    const hasDeploying = workspace?.installedApps.some(
      (a) => a.status === "DEPLOYING" || a.status === "PENDING"
    );
    if (!hasDeploying) return;

    const interval = setInterval(loadWorkspace, 5000);
    return () => clearInterval(interval);
  }, [workspace, loadWorkspace]);

  async function deployApp(templateId: string) {
    if (!workspace) return;
    setDeploying(templateId);

    const res = await fetch("/api/apps", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workspaceId: workspace.id, templateId }),
    });

    if (res.ok) {
      await loadWorkspace();
    } else {
      const data = await res.json();
      alert(data.error || "Deployment failed");
    }
    setDeploying(null);
  }

  async function stopApp(appId: string) {
    await fetch(`/api/apps/${appId}/stop`, { method: "POST" });
    await loadWorkspace();
  }

  async function restartApp(appId: string) {
    await fetch(`/api/apps/${appId}/restart`, { method: "POST" });
    await loadWorkspace();
  }

  async function deleteApp(appId: string) {
    if (!confirm("Delete this app? This will remove all data.")) return;
    await fetch(`/api/apps/${appId}`, { method: "DELETE" });
    await loadWorkspace();
    router.refresh();
  }

  if (loading) {
    return (
      <div className="p-8 text-gray-500">Loading workspace...</div>
    );
  }

  if (!workspace) {
    return (
      <div className="p-8">
        <h1 className="text-xl font-bold text-gray-900 mb-2">
          Workspace not found
        </h1>
        <button
          onClick={() => router.push("/dashboard")}
          className="text-blue-600 hover:underline"
        >
          Back to dashboard
        </button>
      </div>
    );
  }

  const installedTemplateIds = new Set(
    workspace.installedApps.map((a) => a.template.id)
  );

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">{workspace.name}</h1>
        <p className="text-gray-500">/{workspace.slug}</p>
      </div>

      {/* Installed Apps */}
      {workspace.installedApps.length > 0 && (
        <div className="mb-8">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            Installed Apps
          </h2>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {workspace.installedApps.map((app) => (
              <div key={app.id} className="bg-white rounded-xl border p-6">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h3 className="font-semibold text-gray-900">
                      {app.template.name}
                    </h3>
                    <p className="text-sm text-gray-500">Port {app.port}</p>
                  </div>
                  <StatusBadge status={app.status} />
                </div>

                {app.errorMessage && (
                  <div className="mb-3 p-2 bg-red-50 text-red-700 rounded text-sm">
                    {app.errorMessage}
                  </div>
                )}

                {app.status === "RUNNING" && (
                  <a
                    href={app.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block mb-3 text-sm text-blue-600 hover:underline"
                  >
                    {app.url} &rarr;
                  </a>
                )}

                <div className="flex gap-2 mt-2">
                  {app.status === "RUNNING" && (
                    <button
                      onClick={() => stopApp(app.id)}
                      className="px-3 py-1 text-sm border rounded hover:bg-gray-50 transition"
                    >
                      Stop
                    </button>
                  )}
                  {app.status === "STOPPED" && (
                    <button
                      onClick={() => restartApp(app.id)}
                      className="px-3 py-1 text-sm bg-green-600 text-white rounded hover:bg-green-700 transition"
                    >
                      Start
                    </button>
                  )}
                  {(app.status === "STOPPED" || app.status === "ERROR") && (
                    <button
                      onClick={() => deleteApp(app.id)}
                      className="px-3 py-1 text-sm text-red-600 border border-red-200 rounded hover:bg-red-50 transition"
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* App Catalog */}
      <div>
        <h2 className="text-lg font-semibold text-gray-900 mb-4">
          App Catalog
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {templates.map((tmpl) => {
            const isInstalled = installedTemplateIds.has(tmpl.id);
            const isDeploying = deploying === tmpl.id;

            return (
              <div
                key={tmpl.id}
                className="bg-white rounded-xl border p-6"
              >
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                    <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                    </svg>
                  </div>
                  <h3 className="font-semibold text-gray-900">{tmpl.name}</h3>
                </div>
                <p className="text-sm text-gray-500 mb-4">
                  {tmpl.description}
                </p>
                <button
                  onClick={() => deployApp(tmpl.id)}
                  disabled={isInstalled || isDeploying}
                  className="w-full py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
                >
                  {isInstalled
                    ? "Already Installed"
                    : isDeploying
                    ? "Deploying..."
                    : "Deploy"}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    PENDING: "bg-yellow-100 text-yellow-800",
    DEPLOYING: "bg-blue-100 text-blue-800",
    RUNNING: "bg-green-100 text-green-800",
    STOPPED: "bg-gray-100 text-gray-800",
    ERROR: "bg-red-100 text-red-800",
  };

  return (
    <span
      className={`px-2 py-1 rounded-full text-xs font-medium ${
        styles[status] || "bg-gray-100 text-gray-800"
      }`}
    >
      {status}
    </span>
  );
}
