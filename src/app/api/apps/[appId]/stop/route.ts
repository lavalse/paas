import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { stopApp as dockerStopApp, getProjectName } from "@/lib/docker";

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

    const projectName = getProjectName(app.id);
    await dockerStopApp(app.runtimePath, projectName);

    await prisma.installedApp.update({
      where: { id: appId },
      data: { status: "STOPPED" },
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to stop app" }, { status: 500 });
  }
}
