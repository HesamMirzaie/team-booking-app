import { AuditRepository } from "@/server/repositories/audit-repository";

export class AuditService {
  constructor(private readonly audit: AuditRepository) {}

  record(args: { organizationId: string; actorUserId?: string; action: string; entityType: string; entityId: string; metadata?: Record<string, unknown> }) {
    return this.audit.record({ ...args, actorUserId: args.actorUserId ?? null, metadata: args.metadata ?? {} });
  }

  list(organizationId: string, cursor?: Date) {
    return this.audit.list(organizationId, cursor);
  }
}
