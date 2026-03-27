import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function main() {
  await prisma.appTemplate.upsert({
    where: { name: "Apache Superset" },
    update: {},
    create: {
      name: "Apache Superset",
      description:
        "Modern data exploration and visualization platform. Connect to any SQL database, create interactive dashboards, and share insights.",
      icon: "chart-bar",
    },
  });

  console.log("Seed complete: Apache Superset template created");
}

main()
  .then(() => prisma.$disconnect())
  .catch((e) => {
    console.error(e);
    prisma.$disconnect();
    process.exit(1);
  });
