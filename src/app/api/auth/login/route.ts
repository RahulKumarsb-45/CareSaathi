import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { verifyPassword, setSessionCookie, UserRole } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { checkRateLimit } from "@/lib/rate-limit";

const loginSchema = z.object({
  mobileOrEmail: z.string().min(3),
  password: z.string().min(1),
});

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for") || "local";
  if (!checkRateLimit(`login:${ip}`, 30, 60_000)) {
    return NextResponse.json({ error: "Too many login attempts." }, { status: 429 });
  }

  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid credentials format." }, { status: 400 });
    }
    const { mobileOrEmail, password } = parsed.data;

    const user = await prisma.user.findFirst({
      where: {
        OR: [{ mobile: mobileOrEmail.trim() }, { email: mobileOrEmail.trim().toLowerCase() }],
      },
    });

    if (!user || !user.isActive) {
      return NextResponse.json({ error: "Invalid mobile/email or password." }, { status: 401 });
    }

    const ok = await verifyPassword(password, user.passwordHash);
    if (!ok) {
      return NextResponse.json({ error: "Invalid mobile/email or password." }, { status: 401 });
    }

    const token = await setSessionCookie({
      userId: user.id,
      role: user.role as UserRole,
      fullName: user.fullName,
    });

    await writeAuditLog({
      actorId: user.id,
      actorRole: user.role,
      action: "USER_LOGIN",
      entityType: "User",
      entityId: user.id,
    });

    return NextResponse.json({
      user: {
        id: user.id,
        fullName: user.fullName,
        mobile: user.mobile,
        email: user.email,
        role: user.role,
        preferredLanguage: user.preferredLanguage,
        referralCode: user.referralCode,
      },
      token,
    });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "Login failed." }, { status: 500 });
  }
}
