
import * as bcrypt from 'bcryptjs';
import type { PrismaClient } from '@prisma/client';

import { runSeed } from '../prisma/seed';
import {
  DEFAULT_DEMO_PASSWORD,
  resolveSeedPassword,
} from '../prisma/seed-guard';

const quiet = () => undefined;
const STRONG_PRODUCTION_PASSWORD = 'Str0ng-Production-Pass!';

/**
 * Creates a fake Prisma client for testing.
 * All database methods are Jest mocks, so no real database is used.
 */
function createFakePrisma(existingJobCount = 0) {
  let idCounter = 0;

  const createUpsertMock = () =>
    jest.fn(async (args: any) => ({
      id: `test-id-${++idCounter}`,
      ...(args.create ?? {}),
    }));

  const prismaMock = {
    user: {
      upsert: createUpsertMock(),
    },
    organization: {
      upsert: createUpsertMock(),
    },
    membership: {
      upsert: createUpsertMock(),
    },
    job: {
      count: jest.fn().mockResolvedValue(existingJobCount),
      create: jest.fn().mockResolvedValue({}),
    },
  };

  const databaseCalls = [
    prismaMock.user.upsert,
    prismaMock.organization.upsert,
    prismaMock.membership.upsert,
    prismaMock.job.count,
    prismaMock.job.create,
  ];

  return {
    prisma: prismaMock as unknown as PrismaClient,
    mocks: prismaMock,
    databaseCalls,
  };
}

/**
 * Confirms that no database method was called.
 */
function expectNoDatabaseCalls(databaseCalls: jest.Mock[]) {
  for (const databaseCall of databaseCalls) {
    expect(databaseCall).not.toHaveBeenCalled();
  }
}

describe('runSeed - production safety checks', () => {
  it('refuses to run in production by default', async () => {
    const { prisma, databaseCalls } = createFakePrisma();

    await expect(
      runSeed(
        prisma,
        {
          NODE_ENV: 'production',
          SEED_PASSWORD: STRONG_PRODUCTION_PASSWORD,
        },
        quiet,
      ),
    ).rejects.toThrow(/Refusing to run the demo seed/);

    expectNoDatabaseCalls(databaseCalls);
  });

  it('refuses production when the override is not exactly true', async () => {
    const { prisma, databaseCalls } = createFakePrisma();

    await expect(
      runSeed(
        prisma,
        {
          NODE_ENV: 'production',
          ALLOW_PRODUCTION_SEED: 'yes',
          SEED_PASSWORD: STRONG_PRODUCTION_PASSWORD,
        },
        quiet,
      ),
    ).rejects.toThrow();

    expectNoDatabaseCalls(databaseCalls);
  });

  it('refuses production when SEED_PASSWORD is missing', async () => {
    const { prisma, databaseCalls } = createFakePrisma();

    await expect(
      runSeed(
        prisma,
        {
          NODE_ENV: 'production',
          ALLOW_PRODUCTION_SEED: 'true',
        },
        quiet,
      ),
    ).rejects.toThrow(/SEED_PASSWORD/);

    expectNoDatabaseCalls(databaseCalls);
  });

  it('refuses the public demo password in production', async () => {
    const { prisma, databaseCalls } = createFakePrisma();

    await expect(
      runSeed(
        prisma,
        {
          NODE_ENV: 'production',
          ALLOW_PRODUCTION_SEED: 'true',
          SEED_PASSWORD: DEFAULT_DEMO_PASSWORD,
        },
        quiet,
      ),
    ).rejects.toThrow(/SEED_PASSWORD/);

    expectNoDatabaseCalls(databaseCalls);
  });

  it('refuses production passwords shorter than 12 characters', async () => {
    const { prisma, databaseCalls } = createFakePrisma();

    await expect(
      runSeed(
        prisma,
        {
          NODE_ENV: 'production',
          ALLOW_PRODUCTION_SEED: 'true',
          SEED_PASSWORD: 'short-pass',
        },
        quiet,
      ),
    ).rejects.toThrow();

    expectNoDatabaseCalls(databaseCalls);
  });
});

describe('runSeed - allowed seed operations', () => {
  it('allows production seeding only with the override and a valid password', async () => {
    const { prisma, mocks } = createFakePrisma();

    await runSeed(
      prisma,
      {
        NODE_ENV: 'production',
        ALLOW_PRODUCTION_SEED: 'true',
        SEED_PASSWORD: STRONG_PRODUCTION_PASSWORD,
      },
      quiet,
    );

    expect(mocks.user.upsert).toHaveBeenCalledTimes(4);

    const storedPasswordHash =
      mocks.user.upsert.mock.calls[0][0].create.passwordHash as string;

    expect(storedPasswordHash).not.toContain(
      STRONG_PRODUCTION_PASSWORD,
    );

    expect(
      bcrypt.compareSync(
        STRONG_PRODUCTION_PASSWORD,
        storedPasswordHash,
      ),
    ).toBe(true);
  });

  it('uses the existing demo password in development when no password is configured', async () => {
    const { prisma, mocks } = createFakePrisma();

    await runSeed(
      prisma,
      {
        NODE_ENV: 'development',
      },
      quiet,
    );

    const storedPasswordHash =
      mocks.user.upsert.mock.calls[0][0].create.passwordHash as string;

    expect(
      bcrypt.compareSync(
        DEFAULT_DEMO_PASSWORD,
        storedPasswordHash,
      ),
    ).toBe(true);
  });

  it('allows the seed to run in the test environment', async () => {
    const { prisma, mocks } = createFakePrisma();

    await runSeed(
      prisma,
      {
        NODE_ENV: 'test',
      },
      quiet,
    );

    expect(mocks.user.upsert).toHaveBeenCalledTimes(4);
  });

  it('creates five demo jobs only when the job table is empty', async () => {
    const emptyDatabase = createFakePrisma(0);

    await runSeed(
      emptyDatabase.prisma,
      {
        NODE_ENV: 'development',
      },
      quiet,
    );

    expect(emptyDatabase.mocks.job.create).toHaveBeenCalledTimes(5);

    const databaseWithJobs = createFakePrisma(7);

    await runSeed(
      databaseWithJobs.prisma,
      {
        NODE_ENV: 'development',
      },
      quiet,
    );

    expect(
      databaseWithJobs.mocks.job.create,
    ).not.toHaveBeenCalled();
  });

  it('does not overwrite existing users, organizations or memberships', async () => {
    const { prisma, mocks } = createFakePrisma();

    await runSeed(
      prisma,
      {
        NODE_ENV: 'development',
      },
      quiet,
    );

    const allUpsertCalls = [
      ...mocks.user.upsert.mock.calls,
      ...mocks.organization.upsert.mock.calls,
      ...mocks.membership.upsert.mock.calls,
    ];

    for (const [args] of allUpsertCalls) {
      expect(args.update).toEqual({});
    }
  });
});

describe('resolveSeedPassword - password validation', () => {
  it('trims configured passwords outside production', () => {
    expect(
      resolveSeedPassword({
        SEED_PASSWORD: '  example-password  ',
      }),
    ).toBe('example-password');
  });

  it('uses the default demo password when the configured password is blank or missing', () => {
    expect(
      resolveSeedPassword({
        SEED_PASSWORD: '   ',
      }),
    ).toBe(DEFAULT_DEMO_PASSWORD);

    expect(
      resolveSeedPassword({}),
    ).toBe(DEFAULT_DEMO_PASSWORD);
  });

  it('accepts a valid production password', () => {
    expect(
      resolveSeedPassword({
        NODE_ENV: 'production',
        SEED_PASSWORD: STRONG_PRODUCTION_PASSWORD,
      }),
    ).toBe(STRONG_PRODUCTION_PASSWORD);
  });

  it('rejects blank, short and default passwords in production', () => {
    expect(() =>
      resolveSeedPassword({
        NODE_ENV: 'production',
        SEED_PASSWORD: '   ',
      }),
    ).toThrow();

    expect(() =>
      resolveSeedPassword({
        NODE_ENV: 'production',
        SEED_PASSWORD: 'tooshort',
      }),
    ).toThrow();

    expect(() =>
      resolveSeedPassword({
        NODE_ENV: 'production',
        SEED_PASSWORD: DEFAULT_DEMO_PASSWORD,
      }),
    ).toThrow();
  });
});
