import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Seeding database...");

  // Super Admin
  const adminPassword = await bcrypt.hash("Admin@123456", 12);
  const admin = await prisma.user.upsert({
    where: { email: "admin@construction-pm.com" },
    update: {},
    create: {
      name: "Super Administrator",
      nameAr: "المدير العام",
      email: "admin@construction-pm.com",
      password: adminPassword,
      role: "SUPER_ADMIN",
      isActive: true,
    },
  });
  console.log("✅ Super Admin created:", admin.email);

  // Sample Project Manager
  const pmPassword = await bcrypt.hash("PM@123456", 12);
  const pm = await prisma.user.upsert({
    where: { email: "pm@construction-pm.com" },
    update: {},
    create: {
      name: "Ahmed Al-Rashidi",
      nameAr: "أحمد الرشيدي",
      email: "pm@construction-pm.com",
      password: pmPassword,
      role: "PROJECT_MANAGER",
      isActive: true,
    },
  });
  console.log("✅ Project Manager created:", pm.email);

  // Sample Engineer
  const engPassword = await bcrypt.hash("Eng@123456", 12);
  const engineer = await prisma.user.upsert({
    where: { email: "engineer@construction-pm.com" },
    update: {},
    create: {
      name: "Omar Khalil",
      nameAr: "عمر خليل",
      email: "engineer@construction-pm.com",
      password: engPassword,
      role: "ENGINEER",
      isActive: true,
    },
  });
  console.log("✅ Engineer created:", engineer.email);

  // Sample Project — Al-Amal Residential Complex
  const project = await prisma.project.upsert({
    where: { id: "project-al-amal" },
    update: {},
    create: {
      id: "project-al-amal",
      name: "Al-Amal Residential Complex",
      nameAr: "مجمع الأمل السكني",
      description: "A modern residential complex in Baghdad",
      descriptionAr: "مجمع سكني حديث في بغداد",
      location: "Baghdad, Iraq",
      locationAr: "بغداد، العراق",
      startDate: new Date("2024-01-01"),
      endDate: new Date("2026-12-31"),
      isActive: true,
    },
  });
  console.log("✅ Project created:", project.name);

  // Assign PM to Project
  await prisma.projectAssignment.upsert({
    where: {
      projectId_userId: {
        projectId: project.id,
        userId: pm.id,
      },
    },
    update: {},
    create: {
      projectId: project.id,
      userId: pm.id,
    },
  });
  console.log("✅ PM assigned to project");

  // Sample Zone
  const zone = await prisma.zone.upsert({
    where: { id: "zone-block-a" },
    update: {},
    create: {
      id: "zone-block-a",
      name: "Block A - Foundations",
      nameAr: "المبنى أ - الأساسات",
      description: "Foundation work for Block A",
      projectId: project.id,
    },
  });
  console.log("✅ Zone created:", zone.name);

  // Assign engineer to zone
  await prisma.zoneEngineer.upsert({
    where: {
      zoneId_userId: {
        zoneId: zone.id,
        userId: engineer.id,
      },
    },
    update: {},
    create: {
      zoneId: zone.id,
      userId: engineer.id,
    },
  });
  console.log("✅ Engineer assigned to zone");

  console.log("\n🎉 Seed complete!");
  console.log("────────────────────────────────────");
  console.log("Super Admin → admin@construction-pm.com  / Admin@123456");
  console.log("Project Manager → pm@construction-pm.com / PM@123456");
  console.log("Engineer → engineer@construction-pm.com / Eng@123456");
  console.log("────────────────────────────────────");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
