import { PrismaClient, OrgRole, JobStatus } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { assertSeedAllowed, resolveSeedPassword } from './seed-guard';

type Env = Record<string, string | undefined>;

/**
 * All seeding logic. The guards run FIRST, before hashing and before any database call.
 * Exported so tests can run it against a fake client; running this file directly (ts-node prisma/seed.ts) seeds for real.
 */
export async function runSeed(
  prisma: PrismaClient,
  env: Env = process.env,
  log: (message: string) => void = console.log,
): Promise<void> {
  assertSeedAllowed(env);
  const password = resolveSeedPassword(env);

  const passwordHash = await bcrypt.hash(password, 12);
  const mkUser = (email: string, name: string) =>
    prisma.user.upsert({ where: { email }, update: {}, create: { email, name, passwordHash } });

  const [admin, recruiter, , otherRecruiter] = await Promise.all([
    mkUser('admin@acme.test', 'Ada Admin'),
    mkUser('recruiter@acme.test', 'Rey Recruiter'),
    mkUser('candidate@demo.test', 'Casey Candidate'),
    mkUser('recruiter@globex.test', 'Gus Globex'),
  ]);

  const acme = await prisma.organization.upsert({ where: { slug: 'acme' }, update: {}, create: { slug: 'acme', name: 'Acme Corp' } });
  const globex = await prisma.organization.upsert({ where: { slug: 'globex' }, update: {}, create: { slug: 'globex', name: 'Globex Inc' } });

  const member = (userId: string, organizationId: string, role: OrgRole) =>
    prisma.membership.upsert({ where: { userId_organizationId: { userId, organizationId } }, update: {}, create: { userId, organizationId, role } });
  await member(admin.id, acme.id, OrgRole.ADMIN);
  await member(recruiter.id, acme.id, OrgRole.RECRUITER);
  await member(otherRecruiter.id, globex.id, OrgRole.RECRUITER);

  // Idempotent: jobs are only created when the table is empty.
  if ((await prisma.job.count()) === 0) {
    const jobs = [
      { organizationId: acme.id, title: 'Senior Backend Engineer', location: 'Colombo', employmentType: 'FULL_TIME' },
      { organizationId: acme.id, title: 'Product Designer', location: 'Remote', employmentType: 'CONTRACT' },
      { organizationId: acme.id, title: 'QA Intern', location: 'Colombo', employmentType: 'INTERNSHIP' },
      { organizationId: globex.id, title: 'DevOps Engineer', location: 'Remote', employmentType: 'FULL_TIME' },
    ];
    for (const j of jobs) {
      await prisma.job.create({
        data: { ...j, description: `Join ${j.title} team and help build great products.`, status: JobStatus.PUBLISHED, publishedAt: new Date() },
      });
    }
    await prisma.job.create({
      data: { organizationId: acme.id, title: 'Unpublished Draft Role', location: 'Kandy', description: 'Draft, must not appear publicly.', status: JobStatus.DRAFT },
    });
  }
  log('Seed complete. Demo logins: admin@acme.test, recruiter@acme.test, candidate@demo.test, recruiter@globex.test');
}

// Runs only when this file is executed directly (npm run seed / prisma db seed), never when imported by a test.
if (require.main === module) {
  require('dotenv/config'); // loaded here so importing this file has no side effects
  const prisma = new PrismaClient();
  runSeed(prisma)
    .catch((e: unknown) => {
      console.error(e instanceof Error ? e.message : e);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
