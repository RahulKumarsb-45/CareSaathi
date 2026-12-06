import { NextResponse } from "next/server";
import { getSessionUser, hasRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";

export async function GET(req: Request) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const isAdmin = hasRole(user.role, ["ADMIN", "OPS_MANAGER"]);
  const incidents = await prisma.incident.findMany({
    where: isAdmin ? {} : { reporterUserId: user.id },
    include: { reporter: { select: { fullName: true, mobile: true, role: true } } },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ incidents });
}

export async function POST(req: Request) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { bookingId, category, severity, description } = await req.json();
  const incident = await prisma.incident.create({
    data: {
      reporterUserId: user.id,
      bookingId: bookingId || null,
      category: category || "SAFETY_CONCERN",
      severity: severity || (category === "SOS" ? "CRITICAL" : "MEDIUM"),
      description: String(description || "Emergency/safety support request submitted."),
      status: category === "SOS" ? "ESCALATED" : "OPEN",
    },
  });

  await writeAuditLog({
    actorId: user.id,
    actorRole: user.role,
    action: "INCIDENT_REPORTED",
    entityType: "Incident",
    entityId: incident.id,
    details: { category: incident.category, severity: incident.severity },
  });

  return NextResponse.json({
    incident,
    disclaimer:
      "Safety report logged for authorized Care Saathi support escalation. For medical emergencies, please call 112 or 108 directly.",
  }, { status: 201 });
}

export async function PATCH(req: Request) {
  const user = await getSessionUser(req);
  if (!user || !hasRole(user.role, ["ADMIN", "OPS_MANAGER"])) {
    return NextResponse.json({ error: "Admin required" }, { status: 403 });
  }

  const { incidentId, status, investigationNotes } = await req.json();
  const updated = await prisma.incident.update({
    where: { id: incidentId },
    data: {
      status,
      investigationNotes,
      ...(status === "RESOLVED" ? { resolvedBy: user.id, resolvedAt: new Date() } : {}),
    },
  });

  await writeAuditLog({
    actorId: user.id,
    actorRole: user.role,
    action: "INCIDENT_UPDATED",
    entityType: "Incident",
    entityId: updated.id,
    details: { status },
  });

  return NextResponse.json({ incident: updated });
}
