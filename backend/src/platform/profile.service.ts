import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ProfileDto } from './dto/platform.dto';

const clean = (v?: string) => v?.trim() || null;

/** A user can only ever read or write THEIR OWN profile: the id comes from the authenticated identity. */
@Injectable()
export class ProfileService {
  constructor(private prisma: PrismaService) {}

  async get(userId: string) {
    const p = await this.prisma.candidateProfile.findUnique({ where: { userId } });
    return { headline: p?.headline ?? null, phone: p?.phone ?? null, location: p?.location ?? null, summary: p?.summary ?? null, skills: p?.skills ?? [] };
  }

  async upsert(userId: string, dto: ProfileDto) {
    const data = {
      headline: clean(dto.headline), phone: clean(dto.phone), location: clean(dto.location), summary: clean(dto.summary),
      skills: (dto.skills ?? []).map((s) => s.trim()).filter(Boolean),
    };
    const p = await this.prisma.candidateProfile.upsert({ where: { userId }, update: data, create: { userId, ...data } });
    return { headline: p.headline, phone: p.phone, location: p.location, summary: p.summary, skills: p.skills };
  }
}
