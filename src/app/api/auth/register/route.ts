import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword, setSessionCookie } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { dispatchNotification } from "@/lib/notifications";
import { checkRateLimit } from "@/lib/rate-limit";

const registerSchema = z.object({
  fullName: z.string().min(2).max(100),
  mobile: z.string().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number"),
  email: z.string().email().optional().or(z.literal("")),
  password: z.string().min(6),
  role: z.enum(["CUSTOMER", "FAMILY"]).default("CUSTOMER"),
  preferredLanguage: z.enum(["en", "hi"]).default("en"),
  address: z.string().optional(),
  city: z.string().optional(),
  pinCode: z.string().optional(),
  emergencyName: z.string().optional(),
  emergencyPhone: z.string().optional(),
  relationshipToCare: z.string().optional(),
  referralCodeUsed: z.string().optional(),
  leadSource: z.string().optional(),
  consentPrivacy: z.literal(true),
  consentMarketing: z.boolean().default(false),
});

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for") || "local";
  if (!checkRateLimit(`reg:${ip}`, 20, 60_000)) {
    return NextResponse.json({ error: "Too many requests. Please wait a minute." }, { status: 429 });
  }

  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const data = parsed.data;

    const existing = await prisma.user.findUnique({ where: { mobile: data.mobile } });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this mobile number already exists." },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(data.password);
    const ownRefCode = `CS${data.mobile.slice(-4)}${Math.floor(100 + Math.random() * 900)}`;

    const user = await prisma.user.create({
      data: {
        fullName: data.fullName,
        mobile: data.mobile,
        email: data.email || null,
        passwordHash,
        role: data.role,
        preferredLanguage: data.preferredLanguage,
        address: data.address || null,
        city: data.city || null,
        pinCode: data.pinCode || null,
        emergencyName: data.emergencyName || null,
        emergencyPhone: data.emergencyPhone || null,
        relationshipToCare: data.relationshipToCare || null,
        referralCode: ownRefCode,
        referredByCode: data.referralCodeUsed || null,
        consentPrivacy: data.consentPrivacy,
        consentMarketing: data.consentMarketing,
      },
    });

    // Referral tracking (never issue reward until booking is verified)
    if (data.referralCodeUsed) {
      const referrer = await prisma.user.findUnique({
        where: { referralCode: data.referralCodeUsed.trim().toUpperCase() },
      });
      if (referrer && referrer.id !== user.id) {
        await prisma.referral.create({
          data: {
            referrerUserId: referrer.id,
            referredUserId: user.id,
            status: "PENDING",
          },
        });
      }
    }

    // Track customer acquisition lead
    await prisma.lead.create({
      data: {
        name: data.fullName,
        phone: data.mobile,
        city: data.city || "Patna",
        source: data.leadSource || "WEBSITE",
        status: "CONVERTED",
        convertedUserId: user.id,
      },
    });

    const token = await setSessionCookie({
      userId: user.id,
      role: user.role as "CUSTOMER" | "FAMILY",
      fullName: user.fullName,
    });

    await writeAuditLog({
      actorId: user.id,
      actorRole: user.role,
      action: "USER_REGISTERED",
      entityType: "User",
      entityId: user.id,
    });

    await dispatchNotification({
      userId: user.id,
      eventType: "REGISTRATION_SUCCESS",
      title: "Welcome to Care Saathi",
      message: "Your Care Saathi account has been created successfully.",
      channels: ["IN_APP"],
    });

    return NextResponse.json(
      {
        user: {
          id: user.id,
          fullName: user.fullName,
          mobile: user.mobile,
          role: user.role,
          preferredLanguage: user.preferredLanguage,
          referralCode: user.referralCode,
        },
        token,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json({ error: "Registration failed." }, { status: 500 });
  }
}
