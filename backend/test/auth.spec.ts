import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { AuthService } from '../src/auth/auth.service';

const jwt = new JwtService({ secret: 'x'.repeat(40) });

describe('AuthService', () => {
  it('register stores a bcrypt hash (never the plaintext) and does not return it', async () => {
    const create = jest.fn(async ({ data }: any) => ({ id: 'u1', tokenVersion: 0, ...data }));
    const svc = new AuthService({ user: { create } } as any, jwt);
    const out = await svc.register({ email: 'a@b.test', name: 'A', password: 'correct horse battery' });
    const stored = create.mock.calls[0][0].data.passwordHash as string;
    expect(stored).not.toContain('correct horse');
    expect(await bcrypt.compare('correct horse battery', stored)).toBe(true);
    expect(JSON.stringify(out.user)).not.toContain('passwordHash');
    expect(out.token.split('.')).toHaveLength(3);
  });

  it('register maps duplicate email to 409', async () => {
    const create = jest.fn().mockRejectedValue(new Prisma.PrismaClientKnownRequestError('dup', { code: 'P2002', clientVersion: 't' }));
    const svc = new AuthService({ user: { create } } as any, jwt);
    await expect(svc.register({ email: 'a@b.test', name: 'A', password: 'correct horse battery' })).rejects.toBeInstanceOf(ConflictException);
  });

  it('login gives the same 401 for unknown email and wrong password', async () => {
    const hash = await bcrypt.hash('right-password-1', 4);
    const findUnique = jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 'u', email: 'a@b.test', name: 'A', passwordHash: hash, tokenVersion: 0 });
    const svc = new AuthService({ user: { findUnique } } as any, jwt);
    const e1 = await svc.login({ email: 'no@one.test', password: 'whatever-1234' }).catch((e) => e);
    const e2 = await svc.login({ email: 'a@b.test', password: 'wrong-password-1' }).catch((e) => e);
    expect(e1).toBeInstanceOf(UnauthorizedException);
    expect(e2).toBeInstanceOf(UnauthorizedException);
    expect(e1.message).toBe(e2.message);
  });
});
