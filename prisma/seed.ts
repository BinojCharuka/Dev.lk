import { PrismaClient } from "@prisma/client";
import { hash } from "@node-rs/argon2";

const prisma = new PrismaClient();

async function main() {
  const email = (process.env.ADMIN_EMAIL || "admin@imagehub.local").toLowerCase().trim();
  const name = process.env.ADMIN_NAME || "ImageHub Admin";
  const password = process.env.ADMIN_PASSWORD;

  if (!password || password.length < 12) {
    throw new Error(
      "ADMIN_PASSWORD must be set in environment and be at least 12 characters long."
    );
  }

  const passwordHash = await hash(password, {
    algorithm: 2, // Argon2id
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });

  const admin = await prisma.admin.upsert({
    where: { email },
    update: { name, passwordHash },
    create: { email, name, passwordHash },
  });

  await prisma.systemSetting.upsert({
    where: { key: "default_quotas" },
    update: {},
    create: {
      key: "default_quotas",
      value: {
        databaseQuotaMb: 500,
        storageQuotaMb: 500,
        maxUploadFileMb: 50,
        reservationTtlSeconds: 900,
      },
    },
  });

  console.log(`Seeded single admin: ${admin.email} (${admin.id})`);
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
