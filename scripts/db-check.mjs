import { createRequire } from "node:module";
import { loadEnv, parseDatabaseUrl, buildAdapterConfig, fail } from "./_env.mjs";

loadEnv();

const require = createRequire(import.meta.url);
const { PrismaClient } = require("@prisma/client");
const { PrismaMariaDb } = require("@prisma/adapter-mariadb");

/** Print what the configured database actually contains. */
async function main() {
  const target = parseDatabaseUrl(process.env.DATABASE_URL);
  console.log(`\n${target.host}:${target.port}/${target.database}\n`);

  const prisma = new PrismaClient({
    adapter: new PrismaMariaDb(buildAdapterConfig(process.env.DATABASE_URL)),
  });
  const started = Date.now();
  try {
    const [users, admins, products, variants, orders] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { role: "ADMIN" } }),
      prisma.product.count(),
      prisma.productvariant.count(),
      prisma.order.count(),
    ]);
    const latency = Date.now() - started;
    console.log(`✔ Connected in ${latency} ms`);
    console.log(`  users      ${users}  (admins: ${admins})`);
    console.log(`  products   ${products}  (variants: ${variants})`);
    console.log(`  orders     ${orders}\n`);

    if (admins === 0) {
      console.log("  ! No ADMIN account exists. Run: npm run db:seed\n");
    }
    if (products === 0) {
      console.log("  ! No products. Restore a dump or run: npm run db:seed -- --demo\n");
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) =>
  fail(`Could not use the database: ${error instanceof Error ? error.message : String(error)}`),
);
