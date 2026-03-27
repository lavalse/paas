"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";

interface Workspace {
  id: string;
  name: string;
  slug: string;
  createdAt: string;
  _count: { installedApps: number };
}

export default function DashboardPage() {
  const router = useRouter();
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch("/api/workspaces")
      .then((r) => r.json())
      .then((d) => setWorkspaces(d.workspaces || []));
  }, []);

  async function createWorkspace(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setLoading(true);

    const res = await fetch("/api/workspaces", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name.trim() }),
    });

    if (res.ok) {
      const { workspace } = await res.json();
      setName("");
      setShowForm(false);
      router.push(`/dashboard/${workspace.slug}`);
      router.refresh();
    }
    setLoading(false);
  }

  async function deleteWorkspace(id: string) {
    if (!confirm("Delete this workspace? This will also remove all installed apps.")) return;
    await fetch(`/api/workspaces/${id}`, { method: "DELETE" });
    setWorkspaces((ws) => ws.filter((w) => w.id !== id));
    router.refresh();
  }

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Workspaces</h1>
        <button
          onClick={() => setShowForm(true)}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition text-sm"
        >
          + New Workspace
        </button>
      </div>

      {showForm && (
        <div className="mb-6 bg-white rounded-xl border p-6">
          <h2 className="text-lg font-semibold mb-4">Create Workspace</h2>
          <form onSubmit={createWorkspace} className="flex gap-3">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Workspace name..."
              className="flex-1 px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
              autoFocus
            />
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition"
            >
              {loading ? "Creating..." : "Create"}
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 text-gray-600 border rounded-lg hover:bg-gray-50 transition"
            >
              Cancel
            </button>
          </form>
        </div>
      )}

      {workspaces.length === 0 && !showForm ? (
        <div className="bg-white rounded-xl border p-12 text-center">
          <h2 className="text-lg font-semibold text-gray-900 mb-2">
            No workspaces yet
          </h2>
          <p className="text-gray-500 mb-4">
            Create a workspace to start deploying applications.
          </p>
          <button
            onClick={() => setShowForm(true)}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition text-sm"
          >
            Create your first workspace
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {workspaces.map((ws) => (
            <div
              key={ws.id}
              className="bg-white rounded-xl border p-6 hover:shadow-md transition cursor-pointer group"
            >
              <div
                onClick={() => router.push(`/dashboard/${ws.slug}`)}
                className="flex-1"
              >
                <h3 className="font-semibold text-gray-900 mb-1">{ws.name}</h3>
                <p className="text-sm text-gray-500 mb-3">/{ws.slug}</p>
                <div className="flex items-center gap-2 text-sm text-gray-400">
                  <span>{ws._count.installedApps} app(s) installed</span>
                </div>
              </div>
              <div className="mt-4 pt-3 border-t flex justify-between items-center">
                <button
                  onClick={() => router.push(`/dashboard/${ws.slug}`)}
                  className="text-sm text-blue-600 hover:underline"
                >
                  Open
                </button>
                <button
                  onClick={() => deleteWorkspace(ws.id)}
                  className="text-sm text-red-500 hover:text-red-700 opacity-0 group-hover:opacity-100 transition"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
