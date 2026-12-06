import { prisma } from "./prisma";

export async function writeAuditLog(params: {
  actorId?: string | null;
  actorRole?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  details?: Record<string, unknown> | string;
}) {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: params.actorId ?? null,
        actorRole: params.actorRole ?? null,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId ?? null,
        details:
          typeof params.details === "string"
            ? params.details
            : params.details
              ? JSON.stringify(params.details)
              : null,
      },
    });
  } catch (err) {
    console.error("AuditLog write failed:", err);
  }
}
