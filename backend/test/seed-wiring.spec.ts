
import { readFileSync } from 'fs';
import { join } from 'path';

describe('prisma/seed.ts production guard wiring', () => {
  const source = readFileSync(
    join(__dirname, '..', 'prisma', 'seed.ts'),
    'utf8',
  );

  it('imports both seed guard functions', () => {
    expect(source).toMatch(
      /import\s*\{\s*assertSeedAllowed\s*,\s*resolveSeedPassword\s*\}\s*from\s*['"]\.\/seed-guard['"]/,
    );
  });

  it('calls the production guard', () => {
    expect(source).toContain('assertSeedAllowed(env)');
  });

  it('validates the password before database operations', () => {
    const guardCall = source.indexOf('assertSeedAllowed(env)');
    const passwordCheck = source.indexOf('resolveSeedPassword(env)');
    const firstWrite = source.search(
      /prisma\.\w+\.(upsert|create|update|delete)\s*\(/,
    );

    expect(guardCall).toBeGreaterThanOrEqual(0);
    expect(passwordCheck).toBeGreaterThan(guardCall);
    expect(firstWrite).toBeGreaterThan(passwordCheck);
  });
});
