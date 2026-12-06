import { NextResponse } from "next/server";
import { getSessionUser, hasRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const bookingId = searchParams.get("bookingId");
  if (!bookingId) return NextResponse.json({ error: "bookingId required" }, { status: 400 });

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { recipient: true, careReport: true, caregiver: true },
  });
  if (!booking || !booking.careReport) {
    return NextResponse.json({ error: "Care report not found" }, { status: 404 });
  }

  const isAdmin = hasRole(user.role, ["ADMIN", "OPS_MANAGER"]);
  const isOwner = booking.customerId === user.id;
  const isCaregiver = booking.caregiver?.userId === user.id;

  if (!isAdmin && !isOwner && !isCaregiver) {
    const auth = await prisma.familyAuthorization.findUnique({
      where: {
        recipientId_familyUserId: { recipientId: booking.recipientId, familyUserId: user.id },
      },
    });
    if (!auth || auth.status !== "ACTIVE" || !auth.canViewReports || !booking.recipient.consentCareReports) {
      return NextResponse.json(
        { error: "Access denied: care recipient consent or family authorization missing." },
        { status: 403 }
      );
    }
  }

  return NextResponse.json({ careReport: booking.careReport });
}

export async function POST(req: Request) {
  const user = await getSessionUser(req);
  if (!user || user.role !== "CAREGIVER") {
    return NextResponse.json({ error: "Caregiver authentication required" }, { status: 403 });
  }

  const cg = await prisma.caregiver.findUnique({ where: { userId: user.id } });
  if (!cg) return NextResponse.json({ error: "Caregiver profile not found" }, { status: 404 });

  const {
    bookingId,
    servicePerformed,
    visitStartTime,
    visitEndTime,
    tasksCompleted,
    observations,
    familyAttentionReq,
    familyAttentionNote,
    incidentFlagged,
  } = await req.json();

  const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
  if (!booking || booking.caregiverId !== cg.id) {
    return NextResponse.json({ error: "Assigned booking not found" }, { status: 404 });
  }

  const report = await prisma.careReport.upsert({
    where: { bookingId: booking.id },
    update: {
      servicePerformed,
      visitStartTime,
      visitEndTime,
      tasksCompleted: JSON.stringify(tasksCompleted || []),
      observations,
      familyAttentionReq: Boolean(familyAttentionReq),
      familyAttentionNote: familyAttentionNote || null,
      incidentFlagged: Boolean(incidentFlagged),
    },
    create: {
      bookingId: booking.id,
      caregiverId: cg.id,
      servicePerformed,
      visitStartTime,
      visitEndTime,
      tasksCompleted: JSON.stringify(tasksCompleted || []),
      observations,
      familyAttentionReq: Boolean(familyAttentionReq),
      familyAttentionNote: familyAttentionNote || null,
      incidentFlagged: Boolean(incidentFlagged),
    },
  });

  return NextResponse.json({ careReport: report }, { status: 201 });
}
