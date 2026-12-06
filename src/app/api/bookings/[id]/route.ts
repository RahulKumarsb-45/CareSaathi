import { NextResponse } from "next/server";
import { getSessionUser, hasRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { dispatchNotification } from "@/lib/notifications";
import { writeAuditLog } from "@/lib/audit";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const body = await req.json();
  const {
    action,
    status,
    caregiverId,
    scheduledDate,
    timeSlot,
    note,
    consentVerifiedAtVisit,
    checkInLocationNote,
    arrivalOtp,
    completionOtp,
  } = body;

  const booking = await prisma.booking.findUnique({
    where: { id },
    include: { caregiver: true },
  });
  if (!booking) return NextResponse.json({ error: "Booking not found." }, { status: 404 });

  const isAdmin = hasRole(user.role, ["ADMIN", "OPS_MANAGER"]);
  const isOwner = booking.customerId === user.id;
  const isAssignedCaregiver = booking.caregiver?.userId === user.id;

  if (!isAdmin && !isOwner && !isAssignedCaregiver) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const updateData: Record<string, unknown> = {};
  let timelineStatus = status || booking.status;
  let timelineNote = note || "Booking updated";

  if (action === "ASSIGN_CAREGIVER") {
    if (!isAdmin) return NextResponse.json({ error: "Admin required" }, { status: 403 });
    const cg = await prisma.caregiver.findUnique({
      where: { id: caregiverId },
      include: { user: true },
    });
    if (!cg || cg.verificationStatus !== "VERIFIED" || cg.isSuspended) {
      return NextResponse.json(
        { error: "Only verified, active caregivers can be assigned." },
        { status: 400 }
      );
    }
    updateData.caregiverId = cg.id;
    updateData.status = "CAREGIVER_ASSIGNED";
    timelineStatus = "CAREGIVER_ASSIGNED";
    timelineNote = `Assigned verified caregiver ${cg.user.fullName}`;

    await dispatchNotification({
      userId: booking.customerId,
      eventType: "CAREGIVER_ASSIGNED",
      title: "Caregiver Assigned",
      message: `${cg.user.fullName} has been assigned to booking ${booking.bookingCode}.`,
      channels: ["IN_APP", "WHATSAPP"],
    });
    await dispatchNotification({
      userId: cg.userId,
      eventType: "NEW_ASSIGNMENT",
      title: "New Visit Assigned",
      message: `You have been assigned to booking ${booking.bookingCode} at ${booking.timeSlot}.`,
      channels: ["IN_APP", "SMS"],
    });
  } else if (action === "RESCHEDULE") {
    if (!isOwner && !isAdmin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    if (scheduledDate) updateData.scheduledDate = new Date(scheduledDate);
    if (timeSlot) updateData.timeSlot = timeSlot;
    timelineStatus = booking.status;
    timelineNote = `Rescheduled to ${scheduledDate || booking.scheduledDate.toDateString()} ${timeSlot || booking.timeSlot}`;
  } else if (action === "CANCEL") {
    if (!isOwner && !isAdmin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    updateData.status = isAdmin ? "CANCELLED" : "CANCELLATION_REQUESTED";
    timelineStatus = String(updateData.status);
    timelineNote = note || "Cancellation requested";
  } else if (action === "CAREGIVER_STATUS") {
    if (!isAssignedCaregiver && !isAdmin) {
      return NextResponse.json({ error: "Caregiver or Admin required" }, { status: 403 });
    }
    const allowed = [
      "CAREGIVER_ON_THE_WAY",
      "SERVICE_STARTED",
      "SERVICE_COMPLETED",
    ];
    if (!allowed.includes(status)) {
      return NextResponse.json({ error: "Invalid caregiver status transition" }, { status: 400 });
    }
    if (status === "SERVICE_STARTED") {
      if (booking.checkInAt || booking.arrivalOtpVerifiedAt) {
        return NextResponse.json(
          { error: "Duplicate check-in prevented: visit has already started." },
          { status: 409 }
        );
      }
      if (!consentVerifiedAtVisit) {
        return NextResponse.json(
          { error: "Customer verbal/visit consent must be confirmed before starting service." },
          { status: 400 }
        );
      }
      if (booking.arrivalOtp && String(arrivalOtp || "").trim() !== booking.arrivalOtp) {
        return NextResponse.json(
          { error: "Invalid Arrival OTP. Please ask the customer/family for the 4-digit Arrival OTP." },
          { status: 400 }
        );
      }
      updateData.consentVerifiedAtVisit = true;
      updateData.arrivalOtpVerifiedAt = new Date();
      updateData.checkInAt = new Date();
      updateData.checkInLocationNote = checkInLocationNote || "Checked in at customer address";
    }
    if (status === "SERVICE_COMPLETED") {
      if (booking.checkOutAt || booking.completionOtpVerifiedAt) {
        return NextResponse.json(
          { error: "Duplicate check-out prevented: visit is already completed." },
          { status: 409 }
        );
      }
      if (!booking.checkInAt) {
        return NextResponse.json(
          { error: "Caregiver must check in with Arrival OTP before completing the visit." },
          { status: 400 }
        );
      }
      if (booking.completionOtp && String(completionOtp || "").trim() !== booking.completionOtp) {
        return NextResponse.json(
          { error: "Invalid Completion OTP. Please ask the customer/family for the 4-digit Completion OTP." },
          { status: 400 }
        );
      }
      updateData.completionOtpVerifiedAt = new Date();
      updateData.checkOutAt = new Date();
      // Create pending caregiver payout if paid
      if (booking.caregiverId && booking.totalAmount > 0) {
        const existingPayout = await prisma.caregiverPayout.findUnique({
          where: { bookingId: booking.id },
        });
        if (!existingPayout) {
          await prisma.caregiverPayout.create({
            data: {
              caregiverId: booking.caregiverId,
              bookingId: booking.id,
              grossAmount: booking.totalAmount,
              commissionAmount: booking.platformCommissionAmt,
              netPayable: booking.caregiverEarningAmt,
              status: "PENDING",
            },
          });
        }
      }
    }
    updateData.status = status;
    timelineStatus = status;
    timelineNote = note || `Status updated to ${status}`;

    await dispatchNotification({
      userId: booking.customerId,
      eventType: status,
      title: `Booking ${booking.bookingCode} Update`,
      message: `Your service status is now: ${status.replace(/_/g, " ")}.`,
      channels: ["IN_APP"],
    });
  } else if (isAdmin && status) {
    updateData.status = status;
    timelineStatus = status;
    timelineNote = note || `Admin updated status to ${status}`;
  }

  const updated = await prisma.booking.update({
    where: { id: booking.id },
    data: {
      ...updateData,
      timeline: {
        create: {
          status: timelineStatus,
          note: timelineNote,
          actorId: user.id,
          actorRole: user.role,
        },
      },
    },
    include: {
      timeline: { orderBy: { createdAt: "asc" } },
      caregiver: { include: { user: { select: { fullName: true } } } },
    },
  });

  await writeAuditLog({
    actorId: user.id,
    actorRole: user.role,
    action: `BOOKING_${action || "UPDATED"}`,
    entityType: "Booking",
    entityId: booking.id,
    details: { status: updated.status },
  });

  return NextResponse.json({ booking: updated });
}
