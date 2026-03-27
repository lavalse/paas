import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { deleteApp as dockerDeleteApp, getProjectName } from "@/lib/docker";

export async function GET(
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
      include: { template: true, workspace: true },
    });

    if (!app) {
      return NextResponse.json({ error: "App not found" }, { status: 404 });
    }

    return NextResponse.json({ app });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function DELETE(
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

    // Remove Docker resources
    if (app.runtimePath) {
      const projectName = getProjectName(app.id);
      await dockerDeleteApp(app.runtimePath, projectName);
    }

    // Delete from DB
    await prisma.installedApp.delete({ where: { id: appId } });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}
