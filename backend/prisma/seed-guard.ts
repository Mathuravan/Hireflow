type Env = Record<string, string | undefined>;

/** The public demo password. It is acceptable in development and test only. */
export const DEFAULT_DEMO_PASSWORD = 'DemoPassw0rd!';

/**
 * The demo seed creates accounts with a known password, so it must never run against a production database by accident.
 * Throws when NODE_ENV is "production" unless ALLOW_PRODUCTION_SEED is exactly "true".
 */
export function assertSeedAllowed(env: Env = process.env): void {
  if (env.NODE_ENV === 'production' && env.ALLOW_PRODUCTION_SEED !== 'true') {
    throw new Error('Refusing to run the demo seed in production. Set ALLOW_PRODUCTION_SEED=true only if you really intend to.');
  }
}

/**
 * Development and test may fall back to the public demo password.
 * Production may not: it needs its own SEED_PASSWORD (at least 12 characters, and not the public demo password).
 */
export function resolveSeedPassword(env: Env = process.env): string {
  const configured = env.SEED_PASSWORD?.trim();
  if (env.NODE_ENV === 'production') {
    if (!configured || configured.length < 12 || configured === DEFAULT_DEMO_PASSWORD) {
      throw new Error('Production seeding needs SEED_PASSWORD: at least 12 characters and not the public demo password.');
    }
  }
  return configured || DEFAULT_DEMO_PASSWORD;
}
