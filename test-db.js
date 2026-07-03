const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function test() {
  console.log('Testing MySQL database connection...');
  try {
    const count = await prisma.company.count();
    console.log('Success! Total companies:', count);
  } catch (err) {
    console.error('Connection Error:', err);
  } finally {
    await prisma.$disconnect();
  }
}

test();
