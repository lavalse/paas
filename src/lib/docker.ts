import { execFile } from "child_process";
import { promisify } from "util";
import fs from "fs/promises";
import path from "path";

const execFileAsync = promisify(execFile);

const RUNTIME_DIR = path.join(process.cwd(), "runtime");

export async function deployApp(
  runtimePath: string,
  projectName: string
): Promise<void> {
  const opts = { cwd: runtimePath, maxBuffer: 10 * 1024 * 1024 };
  // Pull images first (can take minutes on first run)
  await execFileAsync("docker", ["compose", "-p", projectName, "pull"], {
    ...opts,
    timeout: 600000, // 10 minutes for image pull
  });
  await execFileAsync("docker", ["compose", "-p", projectName, "up", "-d"], {
    ...opts,
    timeout: 120000,
  });
}

export async function stopApp(
  runtimePath: string,
  projectName: string
): Promise<void> {
  await execFileAsync("docker", ["compose", "-p", projectName, "stop"], {
    cwd: runtimePath,
    timeout: 30000,
  });
}

export async function startApp(
  runtimePath: string,
  projectName: string
): Promise<void> {
  await execFileAsync("docker", ["compose", "-p", projectName, "up", "-d"], {
    cwd: runtimePath,
    timeout: 60000,
  });
}

export async function deleteApp(
  runtimePath: string,
  projectName: string
): Promise<void> {
  try {
    await execFileAsync(
      "docker",
      ["compose", "-p", projectName, "down", "-v", "--remove-orphans"],
      { cwd: runtimePath, timeout: 30000 }
    );
  } catch {
    // Containers may already be removed
  }

  // Remove runtime directory
  await fs.rm(runtimePath, { recursive: true, force: true });
}

export interface ContainerStatus {
  service: string;
  state: string;
  health: string;
}

export async function getAppStatus(
  runtimePath: string,
  projectName: string
): Promise<ContainerStatus[]> {
  try {
    const { stdout } = await execFileAsync(
      "docker",
      ["compose", "-p", projectName, "ps", "--format", "json"],
      { cwd: runtimePath, timeout: 15000 }
    );

    if (!stdout.trim()) return [];

    // Docker compose outputs one JSON object per line
    const containers = stdout
      .trim()
      .split("\n")
      .map((line) => {
        const c = JSON.parse(line);
        return {
          service: c.Service || c.Name || "",
          state: c.State || "",
          health: c.Health || "",
        };
      });

    return containers;
  } catch {
    return [];
  }
}

export function getRuntimePath(workspaceSlug: string, appId: string): string {
  return path.join(RUNTIME_DIR, `${workspaceSlug}-${appId}`);
}

export function getProjectName(appId: string): string {
  return `paas-${appId.substring(0, 8)}`;
}
