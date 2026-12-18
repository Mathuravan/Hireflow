import { ForbiddenException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { MODULE_METADATA } from '@nestjs/common/constants';
import { Test } from '@nestjs/testing';
import { OrgRole } from '@prisma/client';
import { PlatformAdminGuard } from '../src/common/platform-admin.guard';
import { CommonModule } from '../src/common/common.module';
import { PrismaModule } from '../src/prisma/prisma.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { OrgsModule } from '../src/orgs/orgs.module';
import { OrgsService } from '../src/orgs/orgs.service';
import { PlatformModule } from '../src/platform/platform.module';
import { OrgAccessService } from '../src/common/org-access.service';
import { AuditService } from '../src/common/audit.service';
import { AdminService } from '../src/platform/admin.service';
import { CandidatesService } from '../src/platform/candidates.service';
import { ProfileService } from '../src/platform/profile.service';
import { CANDIDATE, ORG_A, ORG_B, RECRUITER_A, membershipLookup } from './helpers';

const ctx = (user?: unknown) => ({ switchToHttp: () => ({ getRequest: () => ({ user }) }) }) as any;

describe('PlatformAdminGuard module registration', () => {
  it.each([OrgsModule, PlatformModule])('%s registers the guard as a local provider', (module) => {
    const providers = Reflect.getMetadata(MODULE_METADATA.PROVIDERS, module) as unknown[];
    expect(providers).toContain(PlatformAdminGuard);
  });

  it.each([
    { module: OrgsModule, method: 'POST', path: '/orgs', body: { name: 'QA Org', slug: 'qa-org' } },
    { module: PlatformModule, method: 'GET', path: '/admin/overview' },
  ])('blocks a non-platform user at $method $path', async ({ module, method, path, body }) => {
    const prisma = { user: { findUnique: jest.fn().mockResolvedValue({ isPlatformAdmin: false }) } };
    const builder = Test.createTestingModule({ imports: [PrismaModule, CommonModule, module] })
      .overrideProvider(PrismaService).useValue(prisma);
    if (module === OrgsModule) builder.overrideProvider(OrgsService).useValue({ create: jest.fn() });

    const fixture = await builder.compile();
    const app = fixture.createNestApplication();
    app.use((req: { user?: { id: string } }, _res: unknown, next: () => void) => {
      req.user = { id: 'ordinary-user' };
      next();
    });
    await app.listen(0);
    try {
      const response = await fetch(`${await app.getUrl()}${path}`, {
        method,
        ...(body ? { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}),
      });
      expect(response.status).toBe(403);
      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { id: 'ordinary-user' },
        select: { isPlatformAdmin: true },
      });
    } finally {
      await app.close();
    }
  }, 30000);
});

describe('PlatformAdminGuard', () => {
  it('rejects a request with no authenticated user (401)', async () => {
    const guard = new PlatformAdminGuard({ user: { findUnique: jest.fn() } } as any);
    await expect(guard.canActivate(ctx(undefined))).rejects.toBeInstanceOf(UnauthorizedException);
  });
  it('rejects a normal user, even an organization ADMIN (403)', async () => {
    const findUnique = jest.fn().mockResolvedValue({ isPlatformAdmin: false });
    const guard = new PlatformAdminGuard({ user: { findUnique } } as any);
    await expect(guard.canActivate(ctx({ id: RECRUITER_A }))).rejects.toBeInstanceOf(ForbiddenException);
    expect(findUnique).toHaveBeenCalledWith({ where: { id: RECRUITER_A }, select: { isPlatformAdmin: true } });
  });
  it('allows a platform admin', async () => {
    const guard = new PlatformAdminGuard({ user: { findUnique: jest.fn().mockResolvedValue({ isPlatformAdmin: true }) } } as any);
    await expect(guard.canActivate(ctx({ id: 'admin' }))).resolves.toBe(true);
  });
});

describe('CandidatesService: tenant-scoped candidate view', () => {
  function setup() {
    const m: any = { membership: { findUnique: jest.fn() }, application: { findMany: jest.fn() }, user: { findUniqueOrThrow: jest.fn() } };
    membershipLookup(m);
    return { m, svc: new CandidatesService(m, new OrgAccessService(m)) };
  }
  it('403 when the caller has no membership in the requested org', async () => {
    const { m, svc } = setup();
    await expect(svc.detail(RECRUITER_A, ORG_B, CANDIDATE)).rejects.toBeInstanceOf(ForbiddenException);
    expect(m.application.findMany).not.toHaveBeenCalled();
  });
  it('404 when the candidate never applied to this org, and the query is scoped to the membership org', async () => {
    const { m, svc } = setup();
    m.application.findMany.mockResolvedValue([]);
    await expect(svc.detail(RECRUITER_A, ORG_A, CANDIDATE)).rejects.toBeInstanceOf(NotFoundException);
    expect(m.application.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { candidateId: CANDIDATE, job: { organizationId: ORG_A } } }));
    expect(m.user.findUniqueOrThrow).not.toHaveBeenCalled(); // no personal data is read without an application link
  });
  it('returns the candidate and only this org\'s applications', async () => {
    const { m, svc } = setup();
    m.application.findMany.mockResolvedValue([{ id: 'a1', stage: 'SCREENING', job: { id: 'j1', title: 'Dev' }, history: [] }]);
    m.user.findUniqueOrThrow.mockResolvedValue({ id: CANDIDATE, name: 'Casey', email: 'c@x.test', profile: null });
    const out = await svc.detail(RECRUITER_A, ORG_A, CANDIDATE);
    expect(out.user.id).toBe(CANDIDATE);
    expect(out.applications).toHaveLength(1);
  });
});

describe('ProfileService: own profile only', () => {
  it('upserts by the authenticated user id, trims text and turns blanks into null', async () => {
    const upsert = jest.fn(async ({ update }: any) => ({ ...update }));
    const svc = new ProfileService({ candidateProfile: { upsert, findUnique: jest.fn() } } as any);
    await svc.upsert(CANDIDATE, { headline: '  Dev  ', phone: '   ', skills: [' ts ', '', 'sql'] });
    expect(upsert).toHaveBeenCalledWith(expect.objectContaining({
      where: { userId: CANDIDATE },
      update: { headline: 'Dev', phone: null, location: null, summary: null, skills: ['ts', 'sql'] },
    }));
  });
  it('get returns empty defaults when no profile exists', async () => {
    const svc = new ProfileService({ candidateProfile: { findUnique: jest.fn().mockResolvedValue(null) } } as any);
    expect(await svc.get(CANDIDATE)).toEqual({ headline: null, phone: null, location: null, summary: null, skills: [] });
  });
});

describe('AdminService.createOrg', () => {
  function setup() {
    const m: any = {
      user: { findUnique: jest.fn() },
      organization: { create: jest.fn() },
      membership: { create: jest.fn() },
      auditEvent: { create: jest.fn() },
    };
    m.$transaction = jest.fn(async (fn: any) => fn(m));
    return { m, svc: new AdminService(m, new AuditService()) };
  }
  it('404 when the named admin user does not exist, and nothing is created', async () => {
    const { m, svc } = setup();
    m.user.findUnique.mockResolvedValue(null);
    await expect(svc.createOrg('actor', { name: 'Zed Corp', slug: 'zed', adminEmail: 'no@one.test' })).rejects.toBeInstanceOf(NotFoundException);
    expect(m.organization.create).not.toHaveBeenCalled();
  });
  it('creates the org and makes the named user its ADMIN, with an audit event', async () => {
    const { m, svc } = setup();
    m.user.findUnique.mockResolvedValue({ id: 'u1' });
    m.organization.create.mockResolvedValue({ id: 'o1' });
    await svc.createOrg('actor', { name: 'Zed Corp', slug: 'zed', adminEmail: 'a@b.test' });
    expect(m.membership.create).toHaveBeenCalledWith({ data: { userId: 'u1', organizationId: 'o1', role: OrgRole.ADMIN } });
    expect(m.auditEvent.create).toHaveBeenCalledTimes(1);
  });
});
