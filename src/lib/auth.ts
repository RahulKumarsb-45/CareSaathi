import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { prisma } from "./prisma";

export type UserRole = "CUSTOMER" | "FAMILY" | "CAREGIVER" | "ADMIN" | "OPS_MANAGER";

export interface SessionPayload {
  userId: string;
  role: UserRole;
  fullName: string;
}

const COOKIE_NAME = "caresaathi_session";

function getSecretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET || "care-saathi-dev-secret-change-in-production-min-32-chars";
  return new TextEncoder().encode(secret);
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getSecretKey());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (!payload.userId || !payload.role) return null;
    return {
      userId: String(payload.userId),
      role: String(payload.role) as UserRole,
      fullName: String(payload.fullName || ""),
    };
  } catch {
    return null;
  }
}

export async function setSessionCookie(payload: SessionPayload): Promise<string> {
  const token = await signSessionToken(payload);
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return token;
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

export async function getSessionUser(request?: Request) {
  let token: string | undefined;

  // Support Authorization: Bearer <token> for iOS app & API clients
  if (request) {
    const authHeader = request.headers.get("authorization");
    if (authHeader?.startsWith("Bearer ")) {
      token = authHeader.slice(7).trim();
    }
  }

  if (!token) {
    const cookieStore = await cookies();
    token = cookieStore.get(COOKIE_NAME)?.value;
  }

  if (!token) return null;
  const session = await verifySessionToken(token);
  if (!session) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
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

  if (!user || !user.isActive) return null;
  return user;
}

export function hasRole(role: string, allowed: UserRole[]): boolean {
  return allowed.includes(role as UserRole);
}
