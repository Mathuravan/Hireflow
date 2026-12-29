import { swaggerEnabled } from '../src/common/swagger-flag';

describe('swaggerEnabled', () => {
  it('is on in development, in test, and when NODE_ENV is unset', () => {
    expect(swaggerEnabled({ NODE_ENV: 'development' })).toBe(true);
    expect(swaggerEnabled({ NODE_ENV: 'test' })).toBe(true);
    expect(swaggerEnabled({})).toBe(true);
  });
  it('is off in production by default', () => {
    expect(swaggerEnabled({ NODE_ENV: 'production' })).toBe(false);
  });
  it('is off in production unless the override is exactly "true"', () => {
    expect(swaggerEnabled({ NODE_ENV: 'production', ENABLE_SWAGGER: 'TRUE' })).toBe(false);
    expect(swaggerEnabled({ NODE_ENV: 'production', ENABLE_SWAGGER: '1' })).toBe(false);
    expect(swaggerEnabled({ NODE_ENV: 'production', ENABLE_SWAGGER: '' })).toBe(false);
  });
  it('can be switched on explicitly in production', () => {
    expect(swaggerEnabled({ NODE_ENV: 'production', ENABLE_SWAGGER: 'true' })).toBe(true);
  });
});
