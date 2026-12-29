/**
 * Interactive API docs (/docs and /docs-json) are on in development and test, and OFF in production
 * unless ENABLE_SWAGGER is exactly "true".
 */
export function swaggerEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.NODE_ENV !== 'production' || env.ENABLE_SWAGGER === 'true';
}
