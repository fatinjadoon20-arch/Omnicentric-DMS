const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();

async function main() {
  console.log("Connecting to Hostinger MySQL database...");
  const email = "admin@omnicentric.com";
  
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.log(`Super Admin user already exists with ID: ${existing.id}`);
    console.log(`Email: ${existing.email} | Role: ${existing.role} | Active: ${existing.active}`);
    return;
  }

  const hashedPassword = await bcrypt.hash("admin123", 10);
  const superAdmin = await prisma.user.create({
    data: {
      name: "Super Admin",
      email: email,
      passwordHash: hashedPassword,
      role: "SUPER_ADMIN",
      active: true,
    },
  });

  console.log("SUCCESS! Created Super Admin profile:");
  console.log(`ID: ${superAdmin.id}`);
  console.log(`Name: ${superAdmin.name}`);
  console.log(`Email: ${superAdmin.email}`);
  console.log(`Role: ${superAdmin.role}`);
  console.log("Password: admin123");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
