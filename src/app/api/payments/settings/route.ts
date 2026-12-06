import { NextResponse } from "next/server";
import { getSessionUser, hasRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";

export async function GET() {
  const settings = await prisma.paymentSettings.findFirst();
  const businessUpiId = settings?.businessUpiId?.trim() || null;
  return NextResponse.json({
    businessUpiId,
    businessDisplayName: settings?.businessDisplayName || "Care Saathi",
    isUpiEnabled: settings?.isUpiEnabled ?? true,
    isCodEnabled: settings?.isCodEnabled ?? true,
    isUpiConfigured: Boolean(businessUpiId),
  });
}

export async function PATCH(req: Request) {
  const user = await getSessionUser(req);
  if (!user || !hasRole(user.role, ["ADMIN", "OPS_MANAGER"])) {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }

  const body = await req.json();
  const businessUpiId =
    typeof body.businessUpiId === "string" ? body.businessUpiId.trim() || null : undefined;
  const businessDisplayName =
    typeof body.businessDisplayName === "string"
      ? body.businessDisplayName.trim() || "Care Saathi"
      : undefined;

  if (businessUpiId && !/^[\w.\-]{2,}@[a-zA-Z]{2,}$/.test(businessUpiId)) {
    return NextResponse.json(
      { error: "Enter a valid UPI ID format (e.g. business@bank)." },
      { status: 400 }
    );
  }

  const existing = await prisma.paymentSettings.findFirst();
  const updated = existing
    ? await prisma.paymentSettings.update({
        where: { id: existing.id },
        data: {
          businessUpiId,
          businessDisplayName,
          isUpiEnabled: typeof body.isUpiEnabled === "boolean" ? body.isUpiEnabled : undefined,
          isCodEnabled: typeof body.isCodEnabled === "boolean" ? body.isCodEnabled : undefined,
          updatedBy: user.id,
        },
      })
    : await prisma.paymentSettings.create({
        data: {
          businessUpiId: businessUpiId ?? null,
          businessDisplayName: businessDisplayName ?? "Care Saathi",
          isUpiEnabled: body.isUpiEnabled ?? true,
          isCodEnabled: body.isCodEnabled ?? true,
          updatedBy: user.id,
        },
      });

  await writeAuditLog({
    actorId: user.id,
    actorRole: user.role,
    action: "PAYMENT_SETTINGS_UPDATED",
    entityType: "PaymentSettings",
    entityId: updated.id,
  });

  return NextResponse.json({
    ...updated,
    isUpiConfigured: Boolean(updated.businessUpiId),
  });
}
