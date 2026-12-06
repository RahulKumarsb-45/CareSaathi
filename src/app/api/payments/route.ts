import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { getSessionUser, hasRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { findMatchingCaregivers } from "@/lib/matching";
import { dispatchNotification } from "@/lib/notifications";
import { writeAuditLog } from "@/lib/audit";

export async function GET(req: Request) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const method = searchParams.get("method");
  const status = searchParams.get("status");

  const isAdmin = hasRole(user.role, ["ADMIN", "OPS_MANAGER"]);

  const payments = await prisma.payment.findMany({
    where: {
      ...(isAdmin ? {} : { userId: user.id }),
      ...(method && method !== "ALL" ? { paymentMethod: method } : {}),
      ...(status && status !== "ALL" ? { paymentStatus: status } : {}),
    },
    include: {
      booking: {
        select: {
          id: true,
          bookingCode: true,
          scheduledDate: true,
          timeSlot: true,
          status: true,
          totalAmount: true,
        },
      },
      user: { select: { id: true, fullName: true, mobile: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ payments });
}

export async function POST(req: Request) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { mode } = body;

  // 1. Initialize UPI Payment Screen (generates real upi:// intent + QR code)
  if (mode === "INIT_UPI") {
    const { bookingId } = body;
    const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
    if (!booking || booking.customerId !== user.id) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }
    if (booking.status === "ELIGIBILITY_REVIEW_REQUIRED") {
      return NextResponse.json(
        { error: "Payment is disabled until eligibility review is approved." },
        { status: 400 }
      );
    }

    const settings = await prisma.paymentSettings.findFirst();
    const businessUpiId = settings?.businessUpiId?.trim();
    if (!settings?.isUpiEnabled || !businessUpiId) {
      return NextResponse.json(
        {
          error:
            "Care Saathi Business UPI ID has not been configured by the administrator yet. Please select Cash on Delivery or contact support.",
          notConfigured: true,
        },
        { status: 503 }
      );
    }

    const existing = await prisma.payment.findUnique({ where: { bookingId: booking.id } });
    if (existing && ["PAYMENT_VERIFIED", "PAYMENT_COMPLETED"].includes(existing.paymentStatus)) {
      return NextResponse.json(
        { error: "Payment for this booking is already verified." },
        { status: 409 }
      );
    }

    const payment = await prisma.payment.upsert({
      where: { bookingId: booking.id },
      update: {
        paymentMethod: "UPI",
        amount: booking.totalAmount,
        paymentStatus:
          existing?.paymentStatus === "VERIFICATION_PENDING"
            ? "VERIFICATION_PENDING"
            : "AWAITING_PAYMENT",
      },
      create: {
        bookingId: booking.id,
        userId: user.id,
        amount: booking.totalAmount,
        paymentMethod: "UPI",
        paymentStatus: "AWAITING_PAYMENT",
      },
    });

    const pn = encodeURIComponent(settings.businessDisplayName || "Care Saathi");
    const tn = encodeURIComponent(`Care Saathi ${booking.bookingCode}`);
    const upiUri = `upi://pay?pa=${encodeURIComponent(businessUpiId)}&pn=${pn}&am=${booking.totalAmount}&cu=INR&tn=${tn}`;
    const qrDataUrl = await QRCode.toDataURL(upiUri, { width: 260, margin: 2 });

    return NextResponse.json({
      payment,
      businessUpiId,
      businessDisplayName: settings.businessDisplayName || "Care Saathi",
      upiUri,
      qrDataUrl,
      amount: booking.totalAmount,
      bookingCode: booking.bookingCode,
    });
  }

  // 2. Customer Submits UPI Transaction Reference & Optional Screenshot
  if (mode === "SUBMIT_UPI_PROOF") {
    const { bookingId, upiTransactionId, upiApp, paymentProof } = body;
    const txId = String(upiTransactionId || "").trim();
    if (txId.length < 6) {
      return NextResponse.json(
        { error: "Please enter a valid UPI transaction/reference ID (at least 6 characters)." },
        { status: 400 }
      );
    }
    if (paymentProof && String(paymentProof).length > 500_000) {
      return NextResponse.json(
        { error: "Screenshot must be smaller than 350 KB." },
        { status: 400 }
      );
    }

    const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
    if (!booking || booking.customerId !== user.id) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    const existing = await prisma.payment.findUnique({ where: { bookingId: booking.id } });
    if (
      existing &&
      ["VERIFICATION_PENDING", "PAYMENT_VERIFIED", "PAYMENT_COMPLETED"].includes(
        existing.paymentStatus
      )
    ) {
      return NextResponse.json(
        { error: "A UPI payment proof has already been submitted or verified for this booking." },
        { status: 409 }
      );
    }

    const duplicateTx = await prisma.payment.findFirst({
      where: { upiTransactionId: txId, NOT: { bookingId: booking.id } },
    });
    if (duplicateTx) {
      return NextResponse.json(
        { error: "This UPI transaction ID has already been submitted for another booking." },
        { status: 409 }
      );
    }

    const payment = await prisma.payment.upsert({
      where: { bookingId: booking.id },
      update: {
        paymentMethod: "UPI",
        upiApp: upiApp || "Other UPI App",
        upiTransactionId: txId,
        paymentProof: paymentProof || null,
        paymentStatus: "VERIFICATION_PENDING",
        rejectionReason: null,
      },
      create: {
        bookingId: booking.id,
        userId: user.id,
        amount: booking.totalAmount,
        paymentMethod: "UPI",
        upiApp: upiApp || "Other UPI App",
        upiTransactionId: txId,
        paymentProof: paymentProof || null,
        paymentStatus: "VERIFICATION_PENDING",
      },
    });

    await prisma.booking.update({
      where: { id: booking.id },
      data: {
        paymentMethod: "UPI",
        paymentStatus: "VERIFICATION_PENDING",
        timeline: {
          create: {
            status: "VERIFICATION_PENDING",
            note: `UPI reference ${txId} submitted; awaiting admin verification.`,
            actorId: user.id,
            actorRole: user.role,
          },
        },
      },
    });

    await writeAuditLog({
      actorId: user.id,
      actorRole: user.role,
      action: "UPI_PROOF_SUBMITTED",
      entityType: "Payment",
      entityId: payment.id,
      details: { bookingCode: booking.bookingCode, upiTransactionId: txId },
    });

    return NextResponse.json({
      payment,
      message: "Payment proof submitted. Admin verification is pending.",
    });
  }

  // 3. Customer Selects Cash on Delivery (COD)
  if (mode === "SELECT_COD") {
    const { bookingId } = body;
    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: { serviceItems: { include: { service: true } } },
    });
    if (!booking || booking.customerId !== user.id) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    const existing = await prisma.payment.findUnique({ where: { bookingId: booking.id } });
    if (existing && ["PAYMENT_VERIFIED", "CASH_COLLECTED", "PAYMENT_COMPLETED"].includes(existing.paymentStatus)) {
      return NextResponse.json({ error: "Payment already completed for this booking." }, { status: 409 });
    }

    const payment = await prisma.payment.upsert({
      where: { bookingId: booking.id },
      update: { paymentMethod: "COD", paymentStatus: "COD_PENDING" },
      create: {
        bookingId: booking.id,
        userId: user.id,
        amount: booking.totalAmount,
        paymentMethod: "COD",
        paymentStatus: "COD_PENDING",
      },
    });

    // Match caregiver if eligible
    let newStatus = booking.status;
    let caregiverId = booking.caregiverId;
    if (booking.status !== "ELIGIBILITY_REVIEW_REQUIRED" && !caregiverId) {
      const matches = await findMatchingCaregivers({
        cityId: booking.cityId,
        pinCode: booking.pinCode,
        serviceSlugs: booking.serviceItems.map((s) => s.service.slug),
        genderPref: booking.caregiverGenderPref,
        scheduledDate: booking.scheduledDate,
        timeSlot: booking.timeSlot,
      });
      if (matches[0]) {
        caregiverId = matches[0].caregiverId;
        newStatus = "CAREGIVER_ASSIGNED";
      } else {
        newStatus = "CAREGIVER_ASSIGNMENT_PENDING";
      }
    }

    const updatedBooking = await prisma.booking.update({
      where: { id: booking.id },
      data: {
        paymentMethod: "COD",
        paymentStatus: "COD_PENDING",
        status: newStatus,
        caregiverId,
        timeline: {
          create: {
            status: newStatus,
            note: "Cash on Delivery selected. Pay caregiver after service completion.",
            actorId: user.id,
            actorRole: user.role,
          },
        },
      },
    });

    await dispatchNotification({
      userId: user.id,
      eventType: "COD_BOOKING_CONFIRMED",
      title: `Booking ${booking.bookingCode} Confirmed (Cash on Delivery)`,
      message: `Please pay ₹${booking.totalAmount} in cash to your caregiver after the visit is completed.`,
      channels: ["IN_APP"],
    });

    return NextResponse.json({ payment, booking: updatedBooking });
  }

  // 4. Caregiver Records COD Cash Collection After Service Completion
  if (mode === "CAREGIVER_COLLECT_COD") {
    if (user.role !== "CAREGIVER") {
      return NextResponse.json({ error: "Caregiver access required" }, { status: 403 });
    }
    const { bookingId, codNotes } = body;
    const cg = await prisma.caregiver.findUnique({ where: { userId: user.id } });
    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: { payment: true },
    });
    if (!cg || !booking || booking.caregiverId !== cg.id) {
      return NextResponse.json({ error: "Assigned booking not found" }, { status: 404 });
    }
    if (booking.status !== "SERVICE_COMPLETED") {
      return NextResponse.json(
        { error: "COD cash collection can only be recorded after marking service completed." },
        { status: 400 }
      );
    }

    const payment = await prisma.payment.upsert({
      where: { bookingId: booking.id },
      update: {
        paymentMethod: "COD",
        paymentStatus: "CASH_COLLECTED",
        codCollectedBy: user.id,
        codCollectedAt: new Date(),
        codNotes: codNotes || "Cash collected after service completion",
      },
      create: {
        bookingId: booking.id,
        userId: booking.customerId,
        amount: booking.totalAmount,
        paymentMethod: "COD",
        paymentStatus: "CASH_COLLECTED",
        codCollectedBy: user.id,
        codCollectedAt: new Date(),
        codNotes: codNotes || "Cash collected after service completion",
      },
    });

    await prisma.booking.update({
      where: { id: booking.id },
      data: {
        paymentStatus: "CASH_COLLECTED",
        timeline: {
          create: {
            status: "CASH_COLLECTED",
            note: `Caregiver recorded ₹${booking.totalAmount} cash collection.`,
            actorId: user.id,
            actorRole: user.role,
          },
        },
      },
    });

    const invoice = await prisma.invoice.upsert({
      where: { bookingId: booking.id },
      update: {},
      create: {
        invoiceNumber: `INV-${booking.bookingCode}`,
        bookingId: booking.id,
        subtotal:
          booking.baseAmount +
          booking.addOnAmount +
          booking.extraDurationAmount +
          booking.travelCharge,
        discount: booking.discountAmount,
        taxRate: booking.taxRatePercent,
        taxAmount: booking.taxAmount,
        totalAmount: booking.totalAmount,
      },
    });

    await dispatchNotification({
      userId: booking.customerId,
      eventType: "COD_PAYMENT_CONFIRMED",
      title: `Cash Payment Recorded for ${booking.bookingCode}`,
      message: `₹${booking.totalAmount} cash collected. Invoice ${invoice.invoiceNumber} is ready.`,
      channels: ["IN_APP"],
    });

    return NextResponse.json({ payment, invoice });
  }

  // 5. Admin Verifies or Rejects UPI Submission
  if (mode === "ADMIN_VERIFY_UPI") {
    if (!hasRole(user.role, ["ADMIN", "OPS_MANAGER"])) {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    const { paymentId, decision, rejectionReason } = body; // APPROVED | REJECTED
    const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
    if (!payment || !payment.bookingId) {
      return NextResponse.json({ error: "Payment record not found" }, { status: 404 });
    }

    const booking = await prisma.booking.findUnique({
      where: { id: payment.bookingId },
      include: { serviceItems: { include: { service: true } } },
    });
    if (!booking) return NextResponse.json({ error: "Booking not found" }, { status: 404 });

    if (decision === "REJECTED") {
      const updated = await prisma.payment.update({
        where: { id: payment.id },
        data: {
          paymentStatus: "PAYMENT_FAILED",
          verifiedBy: user.id,
          verifiedAt: new Date(),
          rejectionReason: rejectionReason || "UPI transaction could not be verified.",
        },
      });
      await prisma.booking.update({
        where: { id: booking.id },
        data: {
          paymentStatus: "PAYMENT_FAILED",
          timeline: {
            create: {
              status: "PAYMENT_FAILED",
              note: rejectionReason || "UPI payment verification rejected by admin.",
              actorId: user.id,
              actorRole: user.role,
            },
          },
        },
      });
      await dispatchNotification({
        userId: booking.customerId,
        eventType: "PAYMENT_FAILED",
        title: `UPI Verification Failed (${booking.bookingCode})`,
        message: rejectionReason || "Please re-check your UPI reference ID and resubmit.",
        channels: ["IN_APP"],
      });
      return NextResponse.json({ payment: updated });
    }

    // APPROVED
    const updatedPayment = await prisma.payment.update({
      where: { id: payment.id },
      data: {
        paymentStatus: "PAYMENT_VERIFIED",
        verifiedBy: user.id,
        verifiedAt: new Date(),
        rejectionReason: null,
      },
    });

    const matches = await findMatchingCaregivers({
      cityId: booking.cityId,
      pinCode: booking.pinCode,
      serviceSlugs: booking.serviceItems.map((s) => s.service.slug),
      genderPref: booking.caregiverGenderPref,
      scheduledDate: booking.scheduledDate,
      timeSlot: booking.timeSlot,
    });
    const best = matches[0] ?? null;
    const newBookingStatus = best ? "CAREGIVER_ASSIGNED" : "CAREGIVER_ASSIGNMENT_PENDING";

    const updatedBooking = await prisma.booking.update({
      where: { id: booking.id },
      data: {
        paymentStatus: "PAYMENT_VERIFIED",
        status: newBookingStatus,
        caregiverId: booking.caregiverId || best?.caregiverId || null,
        timeline: {
          create: [
            {
              status: "PAYMENT_VERIFIED",
              note: `UPI payment verified by admin (${payment.upiTransactionId}).`,
              actorId: user.id,
              actorRole: user.role,
            },
            {
              status: newBookingStatus,
              note: best ? `Matched caregiver ${best.fullName}` : "Awaiting caregiver assignment",
            },
          ],
        },
      },
    });

    const invoice = await prisma.invoice.upsert({
      where: { bookingId: booking.id },
      update: {},
      create: {
        invoiceNumber: `INV-${booking.bookingCode}`,
        bookingId: booking.id,
        subtotal:
          booking.baseAmount +
          booking.addOnAmount +
          booking.extraDurationAmount +
          booking.travelCharge,
        discount: booking.discountAmount,
        taxRate: booking.taxRatePercent,
        taxAmount: booking.taxAmount,
        totalAmount: booking.totalAmount,
      },
    });

    await writeAuditLog({
      actorId: user.id,
      actorRole: user.role,
      action: "UPI_PAYMENT_VERIFIED",
      entityType: "Payment",
      entityId: payment.id,
    });

    await dispatchNotification({
      userId: booking.customerId,
      eventType: "PAYMENT_VERIFIED",
      title: `Payment Verified (${booking.bookingCode})`,
      message: `Your UPI payment of ₹${booking.totalAmount} is verified. Invoice ${invoice.invoiceNumber} issued.`,
      channels: ["IN_APP", "EMAIL"],
    });

    return NextResponse.json({ payment: updatedPayment, booking: updatedBooking, invoice });
  }

  // 6. Admin Reconciles COD (PAYMENT_COMPLETED or COD_COLLECTION_DISPUTED)
  if (mode === "ADMIN_RECONCILE_COD") {
    if (!hasRole(user.role, ["ADMIN", "OPS_MANAGER"])) {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    const { paymentId, status } = body; // PAYMENT_COMPLETED | COD_COLLECTION_DISPUTED | CASH_COLLECTED
    const payment = await prisma.payment.update({
      where: { id: paymentId },
      data: {
        paymentStatus: status,
        verifiedBy: user.id,
        verifiedAt: new Date(),
      },
    });
    if (payment.bookingId) {
      await prisma.booking.update({
        where: { id: payment.bookingId },
        data: { paymentStatus: status },
      });
    }
    await writeAuditLog({
      actorId: user.id,
      actorRole: user.role,
      action: "COD_RECONCILED",
      entityType: "Payment",
      entityId: payment.id,
      details: { status },
    });
    return NextResponse.json({ payment });
  }

  return NextResponse.json({ error: "Invalid payment mode" }, { status: 400 });
}
