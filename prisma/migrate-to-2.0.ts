import { PrismaClient } from "@prisma/client";
import { encryptWorkspaceSecret } from "../src/lib/crypto";
import { slugify } from "../src/lib/format";

const prisma = new PrismaClient();

async function main() {
  console.log("Starting ImageHub 1.0 -> 2.0 safe data migration...");

  // 1. Migrate existing Admin -> User (PLATFORM_OWNER)
  const admins = await prisma.admin.findMany();
  let ownerUser = await prisma.user.findFirst({
    where: { role: "PLATFORM_OWNER" },
  });

  if (!ownerUser && admins.length > 0) {
    const primaryAdmin = admins[0];
    ownerUser = await prisma.user.upsert({
      where: { email: primaryAdmin.email },
      update: {
        role: "PLATFORM_OWNER",
        emailVerifiedAt: new Date(),
      },
      create: {
        email: primaryAdmin.email,
        name: primaryAdmin.name,
        passwordHash: primaryAdmin.passwordHash,
        role: "PLATFORM_OWNER",
        emailVerifiedAt: new Date(),
        lastLoginAt: primaryAdmin.lastLoginAt,
      },
    });
    console.log(`Migrated Admin ${primaryAdmin.email} -> User ${ownerUser.id}`);
  }

  if (!ownerUser) {
    console.log("No existing Admin or User found. Nothing to migrate.");
    return;
  }

  // 2. Ensure default Workspace exists for ownerUser
  let workspace = await prisma.workspace.findFirst({
    where: { ownerId: ownerUser.id },
  });

  if (!workspace) {
    const baseSlug = slugify(ownerUser.name || "personal") || "personal";
    workspace = await prisma.workspace.create({
      data: {
        name: "Personal Workspace",
        slug: `${baseSlug}-${ownerUser.id.slice(0, 6)}`,
        ownerId: ownerUser.id,
        members: {
          create: {
            userId: ownerUser.id,
            role: "OWNER",
          },
        },
      },
    });
    console.log(`Created owner workspace: ${workspace.name} (${workspace.id})`);
  }

  // 3. Migrate .env Neon & Cloudinary configs (if present) into workspace ProviderIntegrations
  let neonIntegration = await prisma.providerIntegration.findFirst({
    where: { workspaceId: workspace.id, provider: "NEON" },
  });

  if (!neonIntegration && process.env.NEON_API_KEY?.trim()) {
    const creds = JSON.stringify({
      apiKey: process.env.NEON_API_KEY.trim(),
    });
    neonIntegration = await prisma.providerIntegration.create({
      data: {
        workspaceId: workspace.id,
        provider: "NEON",
        integrationName: "Migrated Neon Account",
        encryptedCredentials: encryptWorkspaceSecret(creds, workspace.id, 1),
        encryptionKeyVersion: 1,
        organizationId: process.env.NEON_ORG_ID?.trim() || null,
        connectionStatus: "CONNECTED",
        lastValidatedAt: new Date(),
        metadata: {
          defaultRegion: process.env.NEON_DEFAULT_REGION || "aws-us-east-1",
          migratedFromV1: true,
        },
      },
    });
    console.log(`Migrated Neon integration -> ${neonIntegration.id}`);
  }

  let cloudinaryIntegration = await prisma.providerIntegration.findFirst({
    where: { workspaceId: workspace.id, provider: "CLOUDINARY" },
  });

  if (
    !cloudinaryIntegration &&
    process.env.CLOUDINARY_CLOUD_NAME?.trim() &&
    process.env.CLOUDINARY_API_KEY?.trim() &&
    process.env.CLOUDINARY_API_SECRET?.trim()
  ) {
    const creds = JSON.stringify({
      cloudName: process.env.CLOUDINARY_CLOUD_NAME.trim(),
      apiKey: process.env.CLOUDINARY_API_KEY.trim(),
      apiSecret: process.env.CLOUDINARY_API_SECRET.trim(),
    });
    cloudinaryIntegration = await prisma.providerIntegration.create({
      data: {
        workspaceId: workspace.id,
        provider: "CLOUDINARY",
        integrationName: "Migrated Cloudinary Account",
        encryptedCredentials: encryptWorkspaceSecret(creds, workspace.id, 1),
        encryptionKeyVersion: 1,
        connectionStatus: "CONNECTED",
        lastValidatedAt: new Date(),
        metadata: {
          cloudName: process.env.CLOUDINARY_CLOUD_NAME.trim(),
          rootFolder: process.env.CLOUDINARY_ROOT_FOLDER || "imagehub",
          migratedFromV1: true,
        },
      },
    });
    console.log(`Migrated Cloudinary integration -> ${cloudinaryIntegration.id}`);
  }

  // 4. Attach all existing v1.0 Projects (where workspaceId is null) to owner's Workspace
  const orphanProjects = await prisma.project.findMany({
    where: { workspaceId: null },
  });

  for (const proj of orphanProjects) {
    await prisma.project.update({
      where: { id: proj.id },
      data: {
        workspaceId: workspace.id,
        neonIntegrationId: proj.neonIntegrationId ?? neonIntegration?.id ?? null,
        cloudinaryIntegrationId:
          proj.cloudinaryIntegrationId ?? cloudinaryIntegration?.id ?? null,
      },
    });
    console.log(`Attached project ${proj.name} (${proj.publicId}) to workspace ${workspace.id}`);
  }

  // 5. Ensure instance_config exists
  await prisma.systemSetting.upsert({
    where: { key: "instance_config" },
    update: {},
    create: {
      key: "instance_config",
      value: {
        allowPublicRegistration:
          (process.env.IMAGEHUB_DEPLOYMENT_MODE || "self-hosted") === "hosted",
        requireEmailVerification:
          (process.env.IMAGEHUB_DEPLOYMENT_MODE || "self-hosted") === "hosted",
        instanceName: "ImageHub",
      },
    },
  });

  console.log("ImageHub 1.0 -> 2.0 migration completed safely.");
}

main()
  .catch((err) => {
    console.error("Migration error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
