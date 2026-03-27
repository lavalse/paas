import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { allocatePortBlock } from "@/lib/ports";
import { generateSupersetFiles } from "@/lib/templates/superset";
import {
  deployApp,
  getRuntimePath,
  getProjectName,
} from "@/lib/docker";
import fs from "fs/promises";

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const { workspaceId, templateId } = await request.json();

    // Verify workspace ownership
    const workspace = await prisma.workspace.findFirst({
      where: { id: workspaceId, ownerId: user.id },
    });
    if (!workspace) {
      return NextResponse.json(
        { error: "Workspace not found" },
        { status: 404 }
      );
    }

    // Check if already installed
    const existing = await prisma.installedApp.findUnique({
      where: {
        workspaceId_templateId: { workspaceId, templateId },
      },
    });
    if (existing) {
      return NextResponse.json(
        { error: "App already installed in this workspace" },
        { status: 409 }
      );
    }

    // Get template
    const template = await prisma.appTemplate.findUnique({
      where: { id: templateId },
    });
    if (!template) {
      return NextResponse.json(
        { error: "Template not found" },
        { status: 404 }
      );
    }

    // Allocate ports
    const ports = await allocatePortBlock();

    // Create record first
    const app = await prisma.installedApp.create({
      data: {
        workspaceId,
        templateId,
        status: "DEPLOYING",
        port: ports.primary,
        runtimePath: "",
        url: `http://${process.env.HOST_IP || "localhost"}:${ports.primary}`,
      },
    });

    // Set up runtime directory
    const runtimePath = getRuntimePath(workspace.slug, app.id);
    const projectName = getProjectName(app.id);

    await fs.mkdir(runtimePath, { recursive: true });

    // Generate compose file + config files
    await generateSupersetFiles(runtimePath, {
      port: ports.primary,
      pgPort: ports.pg,
      redisPort: ports.redis,
      projectName,
    });

    // Update runtime path
    await prisma.installedApp.update({
      where: { id: app.id },
      data: { runtimePath },
    });

    // Deploy in background (don't await — it takes time to pull images)
    deployApp(runtimePath, projectName)
      .then(async () => {
        await prisma.installedApp.update({
          where: { id: app.id },
          data: { status: "RUNNING" },
        });
      })
      .catch(async (error) => {
        await prisma.installedApp.update({
          where: { id: app.id },
          data: {
            status: "ERROR",
            errorMessage:
              error instanceof Error ? error.message : "Deployment failed",
          },
        });
      });

    return NextResponse.json(
      {
        app: {
          id: app.id,
          status: "DEPLOYING",
          port: ports.primary,
          url: `http://${process.env.HOST_IP || "localhost"}:${ports.primary}`,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Deploy error:", error);
    return NextResponse.json(
      { error: "Deployment failed" },
      { status: 500 }
    );
  }
}
