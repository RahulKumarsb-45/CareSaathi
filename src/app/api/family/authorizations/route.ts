import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";

export async function GET(req: Request) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const granted = await prisma.familyAuthorization.findMany({
    where: { grantorUserId: user.id },
    include: {
      recipient: { select: { id: true, fullName: true } },
      familyUser: { select: { id: true, fullName: true, mobile: true } },
    },
  });

  const received = await prisma.familyAuthorization.findMany({
    where: { familyUserId: user.id, status: "ACTIVE" },
    include: {
      recipient: { select: { id: true, fullName: true, city: true, age: true } },
      grantorUser: { select: { id: true, fullName: true } },
    },
  });

  return NextResponse.json({ granted, received });
}

export async function POST(req: Request) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { recipientId, familyMobile, relationship, canBook, canViewReports, canViewInvoices } =
    await req.json();

  const recipient = await prisma.careRecipient.findUnique({ where: { id: recipientId } });
  if (!recipient || recipient.ownerUserId !== user.id) {
    return NextResponse.json(
      { error: "Only the care recipient owner can grant family authorization." },
      { status: 403 }
    );
  }

  const familyUser = await prisma.user.findUnique({ where: { mobile: String(familyMobile) } });
  if (!familyUser) {
    return NextResponse.json(
      { error: "Family member must first register on Care Saathi with that mobile number." },
      { status: 404 }
    );
  }

  const auth = await prisma.familyAuthorization.upsert({
    where: {
      recipientId_familyUserId: { recipientId: recipient.id, familyUserId: familyUser.id },
    },
    update: {
      relationship: relationship || "Family Member",
      canBook: Boolean(canBook ?? true),
      canViewReports: Boolean(canViewReports ?? true),
      canViewInvoices: Boolean(canViewInvoices ?? true),
      status: "ACTIVE",
    },
    create: {
      recipientId: recipient.id,
      grantorUserId: user.id,
      familyUserId: familyUser.id,
      relationship: relationship || "Family Member",
      canBook: Boolean(canBook ?? true),
      canViewReports: Boolean(canViewReports ?? true),
      canViewInvoices: Boolean(canViewInvoices ?? true),
      status: "ACTIVE",
    },
  });

  await writeAuditLog({
    actorId: user.id,
    actorRole: user.role,
    action: "FAMILY_AUTH_GRANTED",
    entityType: "FamilyAuthorization",
    entityId: auth.id,
  });

  return NextResponse.json({ authorization: auth }, { status: 201 });
}

export async function PATCH(req: Request) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { authorizationId, status } = await req.json();
  const existing = await prisma.familyAuthorization.findUnique({
    where: { id: authorizationId },
  });
  if (!existing || existing.grantorUserId !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const updated = await prisma.familyAuthorization.update({
    where: { id: authorizationId },
    data: { status: status === "REVOKED" ? "REVOKED" : "ACTIVE" },
  });

  await writeAuditLog({
    actorId: user.id,
    actorRole: user.role,
    action: "FAMILY_AUTH_UPDATED",
    entityType: "FamilyAuthorization",
    entityId: updated.id,
    details: { status: updated.status },
  });

  return NextResponse.json({ authorization: updated });
}
