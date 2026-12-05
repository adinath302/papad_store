import { createRequire } from "node:module";
import crypto from "node:crypto";
import { loadEnv, parseDatabaseUrl, buildAdapterConfig, fail } from "../scripts/_env.mjs";

loadEnv();

const require = createRequire(import.meta.url);
const { PrismaClient } = require("@prisma/client");
const { PrismaMariaDb } = require("@prisma/adapter-mariadb");
const bcrypt = require("bcryptjs");

const DEMO = process.argv.includes("--demo");
const OWNER_EMAIL = (process.env.OWNER_EMAIL || "adinathgaware23072003@gmail.com")
  .trim()
  .toLowerCase();

function generatePassword() {
  // Readable but strong: 6 groups of base32-ish characters.
  return crypto.randomBytes(12).toString("base64url");
}

async function main() {
  const target = parseDatabaseUrl(process.env.DATABASE_URL);
  console.log(
    `\nSeeding ${target.host}:${target.port}/${target.database} as ${target.user}\n`,
  );

  const prisma = new PrismaClient({
    adapter: new PrismaMariaDb(buildAdapterConfig(process.env.DATABASE_URL)),
  });

  try {
    const existing = await prisma.user.findUnique({ where: { email: OWNER_EMAIL } });

    if (existing) {
      if (existing.role !== "ADMIN") {
        await prisma.user.update({ where: { id: existing.id }, data: { role: "ADMIN" } });
        console.log(`✔ Promoted existing account to ADMIN: ${OWNER_EMAIL}`);
      } else {
        console.log(`✔ Admin account already present: ${OWNER_EMAIL} (password unchanged)`);
      }
    } else {
      const password = process.env.SEED_ADMIN_PASSWORD || generatePassword();
      await prisma.user.create({
        data: {
          email: OWNER_EMAIL,
          name: "Admin",
          role: "ADMIN",
          password: await bcrypt.hash(password, 10),
        },
      });
      console.log(`✔ Created admin account: ${OWNER_EMAIL}`);
      if (!process.env.SEED_ADMIN_PASSWORD) {
        console.log("\n  ┌──────────────────────────────────────────────┐");
        console.log("  │  TEMPORARY ADMIN PASSWORD (shown once)       │");
        console.log("  └──────────────────────────────────────────────┘");
        console.log(`  ${password}\n`);
        console.log("  Sign in, then change it under Profile → Password.");
        console.log("  Re-running the seed will NOT change it again.\n");
      }
    }

    if (DEMO) {
      const count = await prisma.product.count();
      if (count > 0) {
        console.log(`✔ Demo product skipped: ${count} product(s) already exist`);
      } else {
        await prisma.product.create({
          data: {
            name: "Demo Papad (500g)",
            nameMarathi: "डेमो पापड",
            description:
              "Placeholder product created by the seed script so the catalogue is not empty. Delete it from the admin panel.",
            stock: 25,
            weight: 500,
            productType: "weight",
            productvariant: {
              create: [
                { label: "250g", price: 90, weight: 250 },
                { label: "500g", price: 160, weight: 500 },
              ],
            },
          },
        });
        console.log("✔ Created 1 demo product with two variants");
      }
    }

    console.log("\nSeed complete.\n");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  fail(`Seed failed: ${error instanceof Error ? error.message : String(error)}`);
});
