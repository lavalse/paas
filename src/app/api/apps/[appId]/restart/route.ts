import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { startApp, getProjectName } from "@/lib/docker";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ appId: string }> }
) {
  try {
    const user = await requireUser();
    const { appId } = await params;

    const app = await prisma.installedApp.findFirst({
      where: {
        id: appId,
        workspace: { ownerId: user.id },
      },
    });

    if (!app) {
      return NextResponse.json({ error: "App not found" }, { status: 404 });
    }

    await prisma.installedApp.update({
      where: { id: appId },
      data: { status: "DEPLOYING", errorMessage: null },
    });

    const projectName = getProjectName(app.id);

    startApp(app.runtimePath, projectName)
      .then(async () => {
        await prisma.installedApp.update({
          where: { id: appId },
          data: { status: "RUNNING" },
        });
      })
      .catch(async (error) => {
        await prisma.installedApp.update({
          where: { id: appId },
          data: {
            status: "ERROR",
            errorMessage:
              error instanceof Error ? error.message : "Restart failed",
          },
        });
      });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Failed to restart app" },
      { status: 500 }
    );
  }
}
