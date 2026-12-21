import { assertSeedAllowed } from '../prisma/seed-guard';
import { parseTrustProxyHops } from '../src/common/trust-proxy';
import { securityHeaders } from '../src/common/security-headers';

describe('assertSeedAllowed', () => {
  it('refuses to run in production by default', () => {
    expect(() => assertSeedAllowed({ NODE_ENV: 'production' })).toThrow(/Refusing to run the demo seed/);
  });
  it('refuses in production when the override is not exactly "true"', () => {
    expect(() => assertSeedAllowed({ NODE_ENV: 'production', ALLOW_PRODUCTION_SEED: '1' })).toThrow();
  });
  it('allows production only with the explicit override', () => {
    expect(() => assertSeedAllowed({ NODE_ENV: 'production', ALLOW_PRODUCTION_SEED: 'true' })).not.toThrow();
  });
  it('does not change development behavior', () => {
    expect(() => assertSeedAllowed({ NODE_ENV: 'development' })).not.toThrow();
    expect(() => assertSeedAllowed({})).not.toThrow();
  });
});

describe('parseTrustProxyHops', () => {
  it.each([
    [undefined, 0],
    ['', 0],
    ['   ', 0],
    ['0', 0],
    ['1', 1],
    [' 2 ', 2],
    ['10', 10],
    ['11', null],
    ['-1', null],
    ['1.5', null],
    ['abc', null],
  ])('%j -> %j', (input, expected) => {
    expect(parseTrustProxyHops(input as string | undefined)).toBe(expected);
  });
});

describe('securityHeaders', () => {
  const run = () => {
    const res = { setHeader: jest.fn() };
    const next = jest.fn();
    securityHeaders({} as any, res as any, next);
    return { res, next };
  };
  afterEach(() => { delete process.env.ENABLE_HSTS; });

  it('sets the four defensive headers and continues the request', () => {
    const { res, next } = run();
    expect(res.setHeader).toHaveBeenCalledWith('X-Content-Type-Options', 'nosniff');
    expect(res.setHeader).toHaveBeenCalledWith('X-Frame-Options', 'DENY');
    expect(res.setHeader).toHaveBeenCalledWith('Referrer-Policy', 'strict-origin-when-cross-origin');
    expect(res.setHeader).toHaveBeenCalledWith('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    expect(next).toHaveBeenCalledTimes(1);
  });
  it('does not send Strict-Transport-Security by default', () => {
    const { res } = run();
    expect(res.setHeader).not.toHaveBeenCalledWith('Strict-Transport-Security', expect.anything());
  });
  it('sends Strict-Transport-Security only when ENABLE_HSTS=true', () => {
    process.env.ENABLE_HSTS = 'true';
    const { res } = run();
    expect(res.setHeader).toHaveBeenCalledWith('Strict-Transport-Security', expect.stringContaining('max-age='));
  });
});
