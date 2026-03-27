import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Link from "next/link";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getUser();
  if (!user) redirect("/login");

  const workspaces = await prisma.workspace.findMany({
    where: { ownerId: user.id },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      <aside className="w-64 bg-white border-r flex flex-col">
        <div className="p-4 border-b">
          <Link href="/dashboard" className="text-lg font-bold text-gray-900">
            PaaS Platform
          </Link>
        </div>

        <nav className="flex-1 p-4 overflow-y-auto">
          <div className="mb-4">
            <Link
              href="/dashboard"
              className="flex items-center gap-2 px-3 py-2 text-sm text-gray-700 rounded-lg hover:bg-gray-100 transition"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
              </svg>
              Dashboard
            </Link>
          </div>

          <div className="mb-2 px-3 text-xs font-semibold text-gray-400 uppercase tracking-wider">
            Workspaces
          </div>

          {workspaces.length === 0 ? (
            <p className="px-3 text-sm text-gray-400">No workspaces yet</p>
          ) : (
            <ul className="space-y-1">
              {workspaces.map((ws) => (
                <li key={ws.id}>
                  <Link
                    href={`/dashboard/${ws.slug}`}
                    className="flex items-center gap-2 px-3 py-2 text-sm text-gray-700 rounded-lg hover:bg-gray-100 transition"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
                    </svg>
                    {ws.name}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </nav>

        <div className="p-4 border-t">
          <div className="text-sm text-gray-600 mb-2">{user.name}</div>
          <form
            action={async () => {
              "use server";
              const { clearAuthCookie } = await import("@/lib/auth");
              await clearAuthCookie();
              redirect("/login");
            }}
          >
            <button
              type="submit"
              className="text-sm text-gray-500 hover:text-gray-700 transition"
            >
              Log Out
            </button>
          </form>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-y-auto">{children}</main>
    </div>
  );
}
