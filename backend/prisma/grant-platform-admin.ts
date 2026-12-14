import 'dotenv/config';
import { Prisma, PrismaClient } from '@prisma/client';

// Usage (from backend/):  npm run grant-platform-admin -- someone@example.com
// Platform admin can ONLY be granted here (or by SQL). There is deliberately no API for it.
const email = process.argv[2]?.trim().toLowerCase();
if (!email) {
  console.error('Usage: npm run grant-platform-admin -- <email>');
  process.exit(1);
}
const prisma = new PrismaClient();
prisma.user
  .update({ where: { email }, data: { isPlatformAdmin: true } })
  .then((u) => console.log(`Granted platform admin to ${u.email}`))
  .catch((e) => {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2025') console.error('No user with that email');
    else console.error(`Failed (${e?.constructor?.name ?? 'Error'}). Is the database running and migrated?`);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());