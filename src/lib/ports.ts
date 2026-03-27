import { prisma } from "./prisma";

const PORT_RANGE_START = 10000;
const PORT_RANGE_END = 10999;
const BLOCK_SIZE = 10;

export async function allocatePortBlock(): Promise<{
  primary: number;
  pg: number;
  redis: number;
}> {
  // Get all ports currently in use
  const apps = await prisma.installedApp.findMany({
    where: { status: { not: "ERROR" } },
    select: { port: true },
  });

  const usedPorts = new Set(apps.map((a) => a.port));

  // Find next available block
  for (let port = PORT_RANGE_START; port <= PORT_RANGE_END; port += BLOCK_SIZE) {
    if (!usedPorts.has(port)) {
      return {
        primary: port,      // Superset UI
        pg: port + 1,       // Internal PostgreSQL
        redis: port + 2,    // Internal Redis
      };
    }
  }

  throw new Error("No available ports in range");
}
