import { NextResponse } from "next/server";
import { getSessionUser, hasRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { dispatchNotification } from "@/lib/notifications";
import { writeAuditLog } from "@/lib/audit";

export async function POST(req: Request) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { bookingId, action, reason, refundAmount } = await req.json();
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { payment: true },
  });
  if (!booking || !booking.payment) {
    return NextResponse.json({ error: "Paid booking not found" }, { status: 404 });
  }

  if (action === "REQUEST") {
    if (booking.customerId !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    await prisma.payment.update({
      where: { id: booking.payment.id },
      data: { paymentStatus: "REFUND_INITIATED", refundReason: reason || "Customer requested refund" },
    });
    await prisma.booking.update({
      where: { id: booking.id },
      data: {
        status: "REFUND_PENDING",
        paymentStatus: "REFUND_INITIATED",
        timeline: {
          create: { status: "REFUND_PENDING", note: reason || "Refund requested", actorId: user.id, actorRole: user.role },
        },
      },
    });
    return NextResponse.json({ ok: true, status: "REFUND_INITIATED" });
  }

  if (action === "APPROVE") {
    if (!hasRole(user.role, ["ADMIN", "OPS_MANAGER"])) {
      return NextResponse.json({ error: "Admin required" }, { status: 403 });
    }
    const amt = Number(refundAmount ?? booking.payment.amount);
    await prisma.payment.update({
      where: { id: booking.payment.id },
      data: { paymentStatus: "REFUNDED", refundAmount: amt, refundedAt: new Date() },
    });
    await prisma.booking.update({
      where: { id: booking.id },
      data: {
        status: "REFUNDED",
        paymentStatus: "REFUNDED",
        timeline: {
          create: { status: "REFUNDED", note: `Refund of ₹${amt} approved`, actorId: user.id, actorRole: user.role },
        },
      },
    });
    await dispatchNotification({
      userId: booking.customerId,
      eventType: "REFUND_UPDATE",
      title: "Refund Processed",
      message: `Refund of ₹${amt} for booking ${booking.bookingCode} has been approved.`,
      channels: ["IN_APP", "EMAIL"],
    });
    await writeAuditLog({
      actorId: user.id,
      actorRole: user.role,
      action: "REFUND_APPROVED",
      entityType: "Payment",
      entityId: booking.payment.id,
      details: { amt },
    });
    return NextResponse.json({ ok: true, status: "REFUNDED" });
  }

  return NextResponse.json({ error: "Invalid refund action" }, { status: 400 });
}
