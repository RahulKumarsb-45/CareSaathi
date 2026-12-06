import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";

const updateProfileSchema = z.object({
  fullName: z.string().min(2).max(100).optional(),
  email: z.string().email().optional().or(z.literal("")).nullable(),
  preferredLanguage: z.enum(["en", "hi"]).optional(),
  avatarUrl: z.string().max(400_000).optional().nullable(),
  dateOfBirth: z.string().max(30).optional().nullable(),
  gender: z.enum(["FEMALE", "MALE", "OTHER", "PREFER_NOT_TO_SAY", ""]).optional().nullable(),
  address: z.string().max(300).optional().nullable(),
  city: z.string().max(100).optional().nullable(),
  state: z.string().max(100).optional().nullable(),
  pinCode: z
    .string()
    .regex(/^\d{6}$/, "PIN code must be 6 digits")
    .optional()
    .or(z.literal(""))
    .nullable(),
  emergencyName: z.string().max(100).optional().nullable(),
  emergencyPhone: z.string().max(20).optional().nullable(),
  consentVoiceData: z.boolean().optional(),
  consentMarketing: z.boolean().optional(),
});

export async function GET(req: Request) {
  const user = await getSessionUser(req);
  if (!user) {
    return NextResponse.json({ user: null }, { status: 200 });
  }
  return NextResponse.json({ user });
}

export async function PATCH(req: Request) {
  const user = await getSessionUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid profile input", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const normalizedEmail = d.email === undefined ? undefined : d.email ? d.email.trim().toLowerCase() : null;

    if (normalizedEmail && normalizedEmail !== user.email) {
      const existingEmail = await prisma.user.findUnique({ where: { email: normalizedEmail } });
      if (existingEmail && existingEmail.id !== user.id) {
        return NextResponse.json({ error: "Email address is already in use." }, { status: 409 });
      }
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        fullName: d.fullName?.trim(),
        email: normalizedEmail,
        emailVerified: normalizedEmail && normalizedEmail !== user.email ? false : undefined,
        preferredLanguage: d.preferredLanguage,
        avatarUrl: d.avatarUrl === undefined ? undefined : d.avatarUrl || null,
        dateOfBirth: d.dateOfBirth === undefined ? undefined : d.dateOfBirth || null,
        gender: d.gender === undefined ? undefined : d.gender || null,
        address: d.address === undefined ? undefined : d.address || null,
        city: d.city === undefined ? undefined : d.city || null,
        state: d.state === undefined ? undefined : d.state || null,
        pinCode: d.pinCode === undefined ? undefined : d.pinCode || null,
        emergencyName: d.emergencyName === undefined ? undefined : d.emergencyName || null,
        emergencyPhone: d.emergencyPhone === undefined ? undefined : d.emergencyPhone || null,
        consentVoiceData: d.consentVoiceData,
        consentMarketing: d.consentMarketing,
      },
      select: {
        id: true,
        fullName: true,
        mobile: true,
        email: true,
        role: true,
        preferredLanguage: true,
        avatarUrl: true,
        dateOfBirth: true,
        gender: true,
        address: true,
        city: true,
        state: true,
        pinCode: true,
        emailVerified: true,
        mobileVerified: true,
        emergencyName: true,
        emergencyPhone: true,
        relationshipToCare: true,
        referralCode: true,
        isActive: true,
        consentVoiceData: true,
        consentMarketing: true,
        createdAt: true,
      },
    });

    await writeAuditLog({
      actorId: user.id,
      actorRole: user.role,
      action: "PROFILE_UPDATED",
      entityType: "User",
      entityId: user.id,
    });

    return NextResponse.json({ user: updated });
  } catch (err) {
    console.error("Profile update error:", err);
    return NextResponse.json({ error: "Failed to update profile." }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const user = await getSessionUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  await prisma.user.update({
    where: { id: user.id },
    data: { deletionRequested: true },
  });
  await writeAuditLog({
    actorId: user.id,
    actorRole: user.role,
    action: "ACCOUNT_DELETION_REQUESTED",
    entityType: "User",
    entityId: user.id,
  });
  return NextResponse.json({
    ok: true,
    message:
      "Account deletion request recorded. Subject to lawful invoice and safety record-retention requirements.",
  });
}
