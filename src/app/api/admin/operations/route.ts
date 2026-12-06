import { NextResponse } from "next/server";
import { getSessionUser, hasRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";

export async function GET(req: Request) {
  const user = await getSessionUser(req);
  if (!user || !hasRole(user.role, ["ADMIN", "OPS_MANAGER"])) {
    return NextResponse.json({ error: "Admin required" }, { status: 403 });
  }

  const [
    totalCustomers,
    totalCaregivers,
    verifiedCaregivers,
    pendingApps,
    bookings,
    subscriptions,
    payouts,
    expenses,
    leads,
    coupons,
    partnerships,
    legalDocs,
    eligibilityReviews,
    cities,
    services,
    taxConfig,
    eligibilityRule,
    auditLogs,
    expansionRequests,
  ] = await Promise.all([
    prisma.user.count({ where: { role: { in: ["CUSTOMER", "FAMILY"] } } }),
    prisma.caregiver.count(),
    prisma.caregiver.count({ where: { verificationStatus: "VERIFIED", isSuspended: false } }),
    prisma.caregiverApplication.count({ where: { status: { in: ["APPLIED", "UNDER_REVIEW", "VERIFICATION_PENDING"] } } }),
    prisma.booking.findMany({
      include: {
        city: { select: { name: true } },
        serviceItems: true,
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.subscription.findMany({ include: { plan: true } }),
    prisma.caregiverPayout.findMany({
      include: {
        caregiver: { include: { user: { select: { fullName: true } } } },
        booking: { select: { bookingCode: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.operationalExpense.findMany({ orderBy: { incurredAt: "desc" } }),
    prisma.lead.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.coupon.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.partnership.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.legalDocument.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.eligibilityReview.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.city.findMany({
      include: {
        serviceAreas: true,
        _count: {
          select: {
            caregivers: {
              where: { verificationStatus: "VERIFIED", trainingStatus: "COMPLETED", isSuspended: false },
            },
            bookings: true,
          },
        },
      },
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
    }),
    prisma.service.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.taxConfig.findFirst(),
    prisma.eligibilityRule.findFirst({ where: { isActive: true } }),
    prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 30 }),
    prisma.cityExpansionRequest.findMany({ orderBy: { createdAt: "desc" }, take: 50 }),
  ]);

  const paidBookings = bookings.filter((b) =>
    ["PAYMENT_VERIFIED", "CASH_COLLECTED", "PAYMENT_COMPLETED", "PAYMENT_SUCCESSFUL"].includes(
      b.paymentStatus
    )
  );
  const completedBookings = bookings.filter((b) => b.status === "SERVICE_COMPLETED");
  const cancelledBookings = bookings.filter((b) => b.status === "CANCELLED");

  const grossBookingRevenue = paidBookings.reduce((s, b) => s + b.totalAmount, 0);
  const subscriptionRevenue = subscriptions.reduce((s, sub) => s + sub.plan.price, 0);
  const platformCommission = paidBookings.reduce((s, b) => s + b.platformCommissionAmt, 0);
  const caregiverPayables = paidBookings.reduce((s, b) => s + b.caregiverEarningAmt, 0);
  const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);
  const estimatedOperatingProfit = platformCommission + subscriptionRevenue - totalExpenses;

  const bookingLocations = bookings.map((b) => ({
    id: b.id,
    bookingCode: b.bookingCode,
    city: b.cityNameSnapshot || b.city?.name,
    state: b.stateSnapshot,
    pinCode: b.pinCode,
    latitude: b.latitude,
    longitude: b.longitude,
    status: b.status,
  }));

  return NextResponse.json({
    metrics: {
      totalCustomers,
      totalCaregivers,
      verifiedCaregivers,
      pendingApps,
      totalBookings: bookings.length,
      completedBookings: completedBookings.length,
      cancelledBookings: cancelledBookings.length,
      grossBookingRevenue,
      subscriptionRevenue,
      platformCommission,
      caregiverPayables,
      totalExpenses,
      estimatedOperatingProfit,
    },
    payouts,
    expenses,
    leads,
    coupons,
    partnerships,
    legalDocs,
    eligibilityReviews,
    cities,
    services,
    taxConfig,
    eligibilityRule,
    auditLogs,
    expansionRequests,
    bookingLocations,
  });
}

export async function POST(req: Request) {
  const user = await getSessionUser(req);
  if (!user || !hasRole(user.role, ["ADMIN", "OPS_MANAGER"])) {
    return NextResponse.json({ error: "Admin required" }, { status: 403 });
  }

  const body = await req.json();
  const { action } = body;

  if (action === "APPROVE_PAYOUT" || action === "MARK_PAYOUT_PAID") {
    const payout = await prisma.caregiverPayout.update({
      where: { id: body.payoutId },
      data: {
        status: action === "APPROVE_PAYOUT" ? "APPROVED" : "PAID",
        approvedBy: user.id,
        ...(action === "MARK_PAYOUT_PAID"
          ? { paidAt: new Date(), payoutReference: body.payoutReference || `PAYOUT-${Date.now()}` }
          : {}),
      },
    });
    await writeAuditLog({
      actorId: user.id,
      actorRole: user.role,
      action,
      entityType: "CaregiverPayout",
      entityId: payout.id,
    });
    return NextResponse.json({ payout });
  }

  if (action === "UPDATE_ELIGIBILITY_RULE") {
    const existing = await prisma.eligibilityRule.findFirst({ where: { isActive: true } });
    const rule = existing
      ? await prisma.eligibilityRule.update({
          where: { id: existing.id },
          data: {
            minAutoEligibleAge: Number(body.minAutoEligibleAge),
            minConditionAge: Number(body.minConditionAge),
            maxConditionAge: Number(body.maxConditionAge),
            updatedBy: user.id,
          },
        })
      : await prisma.eligibilityRule.create({
          data: {
            minAutoEligibleAge: Number(body.minAutoEligibleAge),
            minConditionAge: Number(body.minConditionAge),
            maxConditionAge: Number(body.maxConditionAge),
            updatedBy: user.id,
          },
        });
    return NextResponse.json({ rule });
  }

  if (action === "REVIEW_ELIGIBILITY") {
    const review = await prisma.eligibilityReview.update({
      where: { id: body.reviewId },
      data: {
        status: body.status,
        adminNote: body.adminNote || null,
        reviewedBy: user.id,
        reviewedAt: new Date(),
      },
    });
    return NextResponse.json({ review });
  }

  if (action === "UPDATE_TAX_CONFIG") {
    const existing = await prisma.taxConfig.findFirst();
    const tax = existing
      ? await prisma.taxConfig.update({
          where: { id: existing.id },
          data: {
            taxName: body.taxName || "GST",
            sacCode: body.sacCode || "999799",
            ratePercent: Number(body.ratePercent || 0),
            isTaxEnabled: Boolean(body.isTaxEnabled),
            legalNote: body.legalNote || existing.legalNote,
          },
        })
      : await prisma.taxConfig.create({ data: body });
    return NextResponse.json({ taxConfig: tax });
  }

  if (action === "CREATE_COUPON") {
    const coupon = await prisma.coupon.create({
      data: {
        code: String(body.code).trim().toUpperCase(),
        discountType: body.discountType || "FIXED",
        discountValue: Number(body.discountValue),
        minBookingAmount: Number(body.minBookingAmount || 0),
        maxUses: Number(body.maxUses || 100),
        expiresAt: new Date(body.expiresAt),
        isActive: true,
      },
    });
    return NextResponse.json({ coupon }, { status: 201 });
  }

  if (action === "ADD_EXPENSE") {
    const expense = await prisma.operationalExpense.create({
      data: {
        category: body.category || "OPERATIONS",
        description: body.description,
        amount: Number(body.amount),
        city: body.city || "Patna",
        recordedBy: user.id,
      },
    });
    return NextResponse.json({ expense }, { status: 201 });
  }

  if (action === "ADD_LEAD") {
    const lead = await prisma.lead.create({
      data: {
        name: body.name,
        phone: body.phone,
        city: body.city || "Patna",
        source: body.source || "WEBSITE",
        status: body.status || "NEW",
        followUpNote: body.followUpNote || null,
      },
    });
    return NextResponse.json({ lead }, { status: 201 });
  }

  if (action === "ADD_PARTNERSHIP") {
    const partnership = await prisma.partnership.create({
      data: {
        orgName: body.orgName,
        partnerType: body.partnerType || "HOSPITAL",
        contactName: body.contactName,
        contactPhone: body.contactPhone,
        city: body.city || "Patna",
        status: body.status || "ENQUIRY",
        notes: body.notes || null,
      },
    });
    return NextResponse.json({ partnership }, { status: 201 });
  }

  if (action === "TOGGLE_CITY" || action === "UPDATE_CITY_STATUS") {
    const targetStatus =
      body.availabilityStatus || (body.isActive ? "ACTIVE" : "COMING_SOON");

    // Operational Rule: Never mark a city ACTIVE without >= 1 verified & trained caregiver
    if (targetStatus === "ACTIVE" || targetStatus === "LIMITED") {
      const eligibleCaregivers = await prisma.caregiver.count({
        where: {
          cityId: body.cityId,
          verificationStatus: "VERIFIED",
          trainingStatus: "COMPLETED",
          isSuspended: false,
        },
      });
      if (eligibleCaregivers === 0) {
        return NextResponse.json(
          {
            error:
              "Cannot activate city: at least 1 verified and trained caregiver must be assigned to this city first.",
          },
          { status: 400 }
        );
      }
    }

    const city = await prisma.city.update({
      where: { id: body.cityId },
      data: {
        availabilityStatus: targetStatus,
        isActive: targetStatus === "ACTIVE" || targetStatus === "LIMITED",
        adminApproved: targetStatus === "ACTIVE" || targetStatus === "LIMITED",
        ...(targetStatus === "ACTIVE" ? { launchDate: new Date() } : {}),
      },
    });
    return NextResponse.json({ city });
  }

  if (action === "TOGGLE_CITY_DEMO") {
    const city = await prisma.city.update({
      where: { id: body.cityId },
      data: { demoActive: Boolean(body.demoActive) },
    });
    return NextResponse.json({ city });
  }

  if (action === "TOGGLE_SERVICE_AREA") {
    const area = await prisma.serviceArea.update({
      where: { id: body.areaId },
      data: { isActive: Boolean(body.isActive) },
    });
    return NextResponse.json({ area });
  }

  if (action === "ADD_CITY") {
    const name = String(body.name || "").trim();
    const state = String(body.state || "").trim();
    const region = String(body.region || "Other").trim();
    if (!name || !state) {
      return NextResponse.json({ error: "City name and state required" }, { status: 400 });
    }
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    const city = await prisma.city.create({
      data: {
        name,
        slug,
        state,
        country: "India",
        region,
        isMetro: Boolean(body.isMetro),
        demoActive: true,
        isActive: false,
        availabilityStatus: "COMING_SOON",
        adminApproved: false,
        caregiverCapacity: Number(body.caregiverCapacity || 0),
        seoTitle: `Elderly Personal Care Services in ${name} | Care Saathi`,
        seoDesc: `Non-clinical elderly personal hygiene assistance at home in ${name}.`,
      },
    });
    return NextResponse.json({ city }, { status: 201 });
  }

  if (action === "ADD_SERVICE_AREA") {
    const pins = String(body.pinCodes || "")
      .split(",")
      .map((p) => p.trim())
      .filter((p) => /^\d{6}$/.test(p));
    if (!body.cityId || !body.name || pins.length === 0) {
      return NextResponse.json(
        { error: "City, locality name, and at least one valid 6-digit PIN code are required." },
        { status: 400 }
      );
    }
    const area = await prisma.serviceArea.create({
      data: {
        cityId: body.cityId,
        name: String(body.name).trim(),
        pinCodes: JSON.stringify(pins),
        travelCharge: Number(body.travelCharge || 0),
        isActive: true,
      },
    });
    return NextResponse.json({ area }, { status: 201 });
  }

  if (action === "UPDATE_SERVICE_PRICE") {
    const service = await prisma.service.update({
      where: { id: body.serviceId },
      data: {
        basePrice1Hr: Number(body.basePrice1Hr),
        basePrice2Hr: Number(body.basePrice2Hr),
        basePrice3Hr: Number(body.basePrice3Hr),
      },
    });
    return NextResponse.json({ service });
  }

  if (action === "ADD_LEGAL_DOC") {
    const doc = await prisma.legalDocument.create({
      data: {
        title: body.title,
        docType: body.docType,
        version: body.version || "1.0",
        fileRef: body.fileRef || "internal-vault-pending",
        expiresAt: body.expiresAt ? new Date(body.expiresAt) : null,
      },
    });
    return NextResponse.json({ doc }, { status: 201 });
  }

  return NextResponse.json({ error: "Invalid admin action" }, { status: 400 });
}
