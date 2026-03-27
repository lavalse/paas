import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { getAppStatus, getProjectName } from "@/lib/docker";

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
      include: { template: true },
    });

    if (!app) {
      return NextResponse.json({ error: "App not found" }, { status: 404 });
    }

    const projectName = getProjectName(app.id);
    const containers = await getAppStatus(app.runtimePath, projectName);

    // Determine actual status from containers
    let actualStatus = app.status;
    if (containers.length > 0) {
      const runningCount = containers.filter(
        (c) => c.state === "running"
      ).length;
      if (runningCount > 0) {
        actualStatus = "RUNNING";
      } else {
        const exitedCount = containers.filter(
          (c) => c.state === "exited"
        ).length;
        if (exitedCount === containers.length) {
          actualStatus = "STOPPED";
        }
      }
    } else if (app.status === "RUNNING") {
      // Containers gone but DB says running — mark stopped
      actualStatus = "STOPPED";
    }

    // Update DB if status changed
    if (actualStatus !== app.status) {
      await prisma.installedApp.update({
        where: { id: appId },
        data: { status: actualStatus as "RUNNING" | "STOPPED" | "ERROR" },
      });
    }

    return NextResponse.json({
      status: actualStatus,
      containers,
      app: { ...app, status: actualStatus },
    });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}
