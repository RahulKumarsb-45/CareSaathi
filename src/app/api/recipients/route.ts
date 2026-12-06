import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { evaluateEligibility } from "@/lib/eligibility";

const recipientSchema = z.object({
  fullName: z.string().min(2),
  relationship: z.string().min(2).default("Parent"),
  age: z.number().int().min(1).max(120),
  gender: z.enum(["FEMALE", "MALE", "OTHER"]),
  contactPhone: z.string().optional().nullable(),
  address: z.string().min(5),
  city: z.string().min(2),
  pinCode: z.string().regex(/^\d{6}$/, "Valid 6-digit PIN required"),
  mobilityNeeds: z.string().optional().nullable(),
  personalCareNeeds: z.string().optional().nullable(),
  allergiesPrecautions: z.string().optional().nullable(),
  emergencyContactName: z.string().min(2),
  emergencyContactPhone: z.string().min(10),
  caregiverGenderPref: z.enum(["ANY", "FEMALE", "MALE"]).default("ANY"),
  specialInstructions: z.string().optional().nullable(),
  consentCareReports: z.boolean().default(true),
});

export async function GET(req: Request) {
  const user = await getSessionUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const owned = await prisma.careRecipient.findMany({
    where: { ownerUserId: user.id },
    include: {
      _count: { select: { bookings: true } },
      familyAccess: {
        where: { status: "ACTIVE" },
        select: { id: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const authorized = await prisma.familyAuthorization.findMany({
    where: { familyUserId: user.id, status: "ACTIVE" },
    include: {
      recipient: {
        include: { _count: { select: { bookings: true } } },
      },
    },
  });

  const authRecipients = authorized.map((a) => ({
    ...a.recipient,
    accessLevel: {
      canBook: a.canBook,
      canViewReports: a.canViewReports && a.recipient.consentCareReports,
      canViewInvoices: a.canViewInvoices,
      relationship: a.relationship,
    },
  }));

  return NextResponse.json({
    owned,
    authorized: authRecipients,
  });
}

export async function POST(req: Request) {
  const user = await getSessionUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = recipientSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid recipient details", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const recipient = await prisma.careRecipient.create({
    data: {
      ownerUserId: user.id,
      fullName: d.fullName.trim(),
      relationship: d.relationship,
      age: d.age,
      gender: d.gender,
      contactPhone: d.contactPhone || null,
      address: d.address.trim(),
      city: d.city.trim(),
      pinCode: d.pinCode.trim(),
      mobilityNeeds: d.mobilityNeeds || null,
      personalCareNeeds: d.personalCareNeeds || null,
      allergiesPrecautions: d.allergiesPrecautions || null,
      emergencyContactName: d.emergencyContactName.trim(),
      emergencyContactPhone: d.emergencyContactPhone.trim(),
      caregiverGenderPref: d.caregiverGenderPref,
      specialInstructions: d.specialInstructions || null,
      consentCareReports: d.consentCareReports,
    },
  });

  const eligibility = await evaluateEligibility({
    age: d.age,
    hasConditionNote: Boolean(d.personalCareNeeds || d.mobilityNeeds),
  });

  if (!eligibility.eligible && eligibility.requiresManualReview) {
    await prisma.eligibilityReview.create({
      data: {
        userId: user.id,
        recipientName: d.fullName,
        recipientAge: d.age,
        reasonNote: d.personalCareNeeds || d.mobilityNeeds || "Requested manual review",
        status: "PENDING",
      },
    });
  }

  return NextResponse.json({ recipient, eligibility }, { status: 201 });
}

export async function PATCH(req: Request) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { id, ...rest } = body;
  if (!id) return NextResponse.json({ error: "Recipient id required" }, { status: 400 });

  const existing = await prisma.careRecipient.findUnique({ where: { id } });
  if (!existing || existing.ownerUserId !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = recipientSchema.partial().safeParse(rest);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update payload" }, { status: 400 });
  }

  const updated = await prisma.careRecipient.update({
    where: { id },
    data: parsed.data,
  });

  return NextResponse.json({ recipient: updated });
}
