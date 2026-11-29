import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

type Tx = Prisma.TransactionClient;

@Injectable()
export class AuditService {
  /** Always called with the caller's transaction client so the audit row commits atomically. */
  record(
    tx: Tx,
    e: { organizationId?: string | null; actorId: string; action: string; entityType: string; entityId: string; metadata?: Prisma.InputJsonValue },
  ) {
    return tx.auditEvent.create({ data: { ...e, organizationId: e.organizationId ?? null } });
  }
}
