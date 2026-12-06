import { NextResponse } from "next/server";
import { getSessionUser, hasRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { calculateBookingPrice } from "@/lib/pricing";
import { evaluateEligibility } from "@/lib/eligibility";
import { findMatchingCaregivers } from "@/lib/matching";
import { dispatchNotification } from "@/lib/notifications";
import { writeAuditLog } from "@/lib/audit";

export async function GET(req: Request) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let whereClause: Record<string, unknown> = { customerId: user.id };

  if (hasRole(user.role, ["ADMIN", "OPS_MANAGER"])) {
    whereClause = {};
  } else if (user.role === "CAREGIVER") {
    const cg = await prisma.caregiver.findUnique({ where: { userId: user.id } });
    whereClause = cg ? { caregiverId: cg.id } : { id: "__none__" };
  } else if (user.role === "FAMILY") {
    const auths = await prisma.familyAuthorization.findMany({
      where: { familyUserId: user.id, status: "ACTIVE" },
      select: { recipientId: true },
    });
    const recipientIds = auths.map((a) => a.recipientId);
    whereClause = {
      OR: [{ customerId: user.id }, { recipientId: { in: recipientIds } }],
    };
  }

  const bookings = await prisma.booking.findMany({
    where: whereClause,
    include: {
      recipient: { select: { id: true, fullName: true, age: true, gender: true, consentCareReports: true } },
      city: { select: { id: true, name: true } },
      caregiver: {
        select: {
          id: true,
          gender: true,
          bio: true,
          experienceYears: true,
          languages: true,
          ratingAverage: true,
          ratingCount: true,
          verificationStatus: true,
          user: { select: { fullName: true } },
        },
      },
      serviceItems: true,
      addOnItems: true,
      timeline: { orderBy: { createdAt: "asc" } },
      payment: true,
      invoice: true,
      careReport: true,
      review: true,
    },
    orderBy: { createdAt: "desc" },
  });

  // Never expose customer visit OTPs to the caregiver before customer shares them
  const sanitized =
    user.role === "CAREGIVER"
      ? bookings.map(({ arrivalOtp: _a, completionOtp: _c, ...rest }) => rest)
      : bookings;

  return NextResponse.json({ bookings: sanitized });
}

export async function POST(req: Request) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const {
      recipientId,
      cityId,
      serviceIds,
      addOnIds,
      durationMinutes,
      scheduledDate,
      timeSlot,
      caregiverGenderPref,
      instructions,
      couponCode,
      recurringFrequency, // NONE | DAILY | WEEKLY | WEEKDAYS
      subscriptionId,
      paymentMethod = "UPI", // UPI | COD
      preferredCaregiverId,
      location, // { houseFlatNo, streetLocality, landmark, cityName, stateName, pinCode, latitude, longitude, formattedAddress }
    } = body;

    const recipient = await prisma.careRecipient.findUnique({ where: { id: recipientId } });
    if (!recipient) {
      return NextResponse.json({ error: "Care recipient not found." }, { status: 404 });
    }

    // Check authorization if booking for someone else
    if (recipient.ownerUserId !== user.id && !hasRole(user.role, ["ADMIN", "OPS_MANAGER"])) {
      const famAuth = await prisma.familyAuthorization.findUnique({
        where: {
          recipientId_familyUserId: { recipientId: recipient.id, familyUserId: user.id },
        },
      });
      if (!famAuth || famAuth.status !== "ACTIVE" || !famAuth.canBook) {
        return NextResponse.json(
          { error: "You are not authorized to book for this care recipient." },
          { status: 403 }
        );
      }
    }

    const city = await prisma.city.findUnique({
      where: { id: cityId },
      include: {
        _count: {
          select: {
            caregivers: {
              where: { verificationStatus: "VERIFIED", trainingStatus: "COMPLETED", isSuspended: false },
            },
          },
        },
      },
    });
    if (
      !city ||
      !city.isActive ||
      !["ACTIVE", "LIMITED"].includes(city.availabilityStatus) ||
      city._count.caregivers === 0
    ) {
      return NextResponse.json(
        {
          error: `Real caregiver coverage is not yet active in ${city?.name || "this city"}. Bookings cannot be confirmed in unsupported service areas.`,
        },
        { status: 400 }
      );
    }

    const effectivePin = String(location?.pinCode || recipient.pinCode || "").trim();
    if (!/^\d{6}$/.test(effectivePin)) {
      return NextResponse.json({ error: "Please provide a valid 6-digit PIN code." }, { status: 400 });
    }

    const CITY_ALIASES: Record<string, string[]> = {
      bengaluru: ["bangalore"],
      gurugram: ["gurgaon"],
      prayagraj: ["allahabad"],
      vadodara: ["baroda"],
      kochi: ["cochin"],
      visakhapatnam: ["vizag"],
      thiruvananthapuram: ["trivandrum"],
      mysuru: ["mysore"],
      mangaluru: ["mangalore"],
      kolkata: ["calcutta"],
      pune: ["poona"],
    };

    const normalizeCityToken = (val: string) =>
      val.toLowerCase().replace(/[^a-z\s]/g, "").trim();

    const citiesMatch = (selectedCityName: string, locationCityName: string) => {
      const sel = normalizeCityToken(selectedCityName);
      const locCity = normalizeCityToken(locationCityName);
      if (!locCity) return true;
      if (locCity.includes(sel.split(" ")[0]) || sel.includes(locCity)) return true;
      const aliases = CITY_ALIASES[sel] || [];
      return aliases.some((a) => locCity.includes(a));
    };

    if (location?.cityName && !citiesMatch(city.name, String(location.cityName))) {
      return NextResponse.json(
        {
          error: `Selected address city (${location.cityName}) does not match selected service city (${city.name}).`,
        },
        { status: 400 }
      );
    }

    // Coverage check
    const areas = await prisma.serviceArea.findMany({
      where: { cityId: city.id, isActive: true },
    });
    const pinCovered = areas.some((a) => {
      try {
        return JSON.parse(a.pinCodes).includes(effectivePin);
      } catch {
        return false;
      }
    });
    if (!pinCovered) {
      return NextResponse.json(
        { error: `PIN ${effectivePin} is outside operational caregiver coverage in ${city.name}.` },
        { status: 400 }
      );
    }

    const structuredFullAddress =
      [
        location?.houseFlatNo,
        location?.streetLocality,
        location?.landmark ? `Near ${location.landmark}` : null,
        location?.cityName || city.name,
        location?.stateName || city.state,
        effectivePin,
      ]
        .filter(Boolean)
        .join(", ") || recipient.address;

    const resolvedFormattedAddress =
      (typeof location?.formattedAddress === "string" && location.formattedAddress.trim()) ||
      structuredFullAddress;

    const addressSnapshotValue =
      location?.houseFlatNo && location?.formattedAddress?.trim()
        ? `${location.houseFlatNo}, ${location.formattedAddress.trim()}`
        : structuredFullAddress;

    const eligibility = await evaluateEligibility({
      age: recipient.age,
      hasConditionNote: Boolean(recipient.personalCareNeeds || recipient.mobilityNeeds),
    });

    const quote = await calculateBookingPrice({
      cityId: city.id,
      pinCode: effectivePin,
      serviceIds: Array.isArray(serviceIds) ? serviceIds : [],
      addOnIds: Array.isArray(addOnIds) ? addOnIds : [],
      durationMinutes: Number(durationMinutes || 60),
      couponCode,
    });

    if (quote.serviceItems.length === 0) {
      return NextResponse.json({ error: "Select at least one valid service." }, { status: 400 });
    }

    // Check subscription credit if subscriptionId provided
    let usedSubscription = false;
    if (subscriptionId) {
      const sub = await prisma.subscription.findUnique({ where: { id: subscriptionId } });
      if (sub && sub.userId === user.id && sub.status === "ACTIVE" && sub.visitsRemaining > 0) {
        usedSubscription = true;
        await prisma.subscription.update({
          where: { id: sub.id },
          data: { visitsRemaining: { decrement: 1 } },
        });
      }
    }

    const services = await prisma.service.findMany({
      where: { id: { in: serviceIds } },
      select: { slug: true },
    });

    const parsedDate = new Date(scheduledDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (Number.isNaN(parsedDate.getTime()) || parsedDate < today) {
      return NextResponse.json(
        { error: "Please select today or a future date for your visit." },
        { status: 400 }
      );
    }
    const matches = await findMatchingCaregivers({
      cityId: city.id,
      pinCode: effectivePin,
      serviceSlugs: services.map((s) => s.slug),
      genderPref: caregiverGenderPref || recipient.caregiverGenderPref || "ANY",
      scheduledDate: parsedDate,
      timeSlot,
      preferredCaregiverId: preferredCaregiverId || null,
    });

    const matchedCaregiver = matches[0] ?? null;

    const chosenMethod = paymentMethod === "COD" ? "COD" : "UPI";
    let initialStatus = "AWAITING_PAYMENT";
    let initialPaymentStatus = chosenMethod === "COD" ? "COD_PENDING" : "AWAITING_PAYMENT";

    if (!eligibility.eligible) {
      initialStatus = "ELIGIBILITY_REVIEW_REQUIRED";
      await prisma.eligibilityReview.create({
        data: {
          userId: user.id,
          recipientName: recipient.fullName,
          recipientAge: recipient.age,
          reasonNote: recipient.personalCareNeeds || eligibility.reason,
          status: "PENDING",
        },
      });
    } else if (usedSubscription) {
      initialStatus = matchedCaregiver ? "CAREGIVER_ASSIGNED" : "CAREGIVER_ASSIGNMENT_PENDING";
      initialPaymentStatus = "PAYMENT_VERIFIED";
    } else if (chosenMethod === "COD") {
      initialStatus = matchedCaregiver ? "CAREGIVER_ASSIGNED" : "CAREGIVER_ASSIGNMENT_PENDING";
    }

    const totalPayable = usedSubscription ? 0 : quote.totalAmount;
    const commissionPct = 20;
    const platformCommissionAmt = Math.round((totalPayable * commissionPct) / 100);
    const caregiverEarningAmt = Math.max(0, totalPayable - platformCommissionAmt);
    const bookingCode = `CS-${Date.now().toString().slice(-6)}-${Math.floor(10 + Math.random() * 89)}`;

    // Increment coupon usage if applied
    if (quote.couponApplied && !usedSubscription) {
      await prisma.coupon.update({
        where: { code: quote.couponApplied },
        data: { usedCount: { increment: 1 } },
      });
    }

    let recurringGroupId: string | null = null;
    if (recurringFrequency && recurringFrequency !== "NONE") {
      const rec = await prisma.recurringSchedule.create({
        data: {
          customerId: user.id,
          recipientId: recipient.id,
          frequency: recurringFrequency,
          timeSlot,
          durationMins: Number(durationMinutes || 60),
          nextRunDate: new Date(parsedDate.getTime() + 7 * 24 * 60 * 60 * 1000),
        },
      });
      recurringGroupId = rec.id;
    }

    const arrivalOtp = String(Math.floor(1000 + Math.random() * 9000));
    const completionOtp = String(Math.floor(1000 + Math.random() * 9000));

    const booking = await prisma.booking.create({
      data: {
        bookingCode,
        customerId: user.id,
        recipientId: recipient.id,
        cityId: city.id,
        caregiverId: (usedSubscription || chosenMethod === "COD") && matchedCaregiver ? matchedCaregiver.caregiverId : null,
        preferredCaregiverId: preferredCaregiverId || null,
        arrivalOtp,
        completionOtp,
        subscriptionId: usedSubscription ? subscriptionId : null,
        recurringGroupId,
        scheduledDate: parsedDate,
        timeSlot,
        durationMinutes: Number(durationMinutes || 60),
        caregiverGenderPref: caregiverGenderPref || recipient.caregiverGenderPref || "ANY",
        instructions: instructions || recipient.specialInstructions || null,
        addressSnapshot: addressSnapshotValue,
        formattedAddress: resolvedFormattedAddress,
        houseFlatNo: location?.houseFlatNo || null,
        streetLocality: location?.streetLocality || null,
        landmark: location?.landmark || null,
        cityNameSnapshot: location?.cityName || city.name,
        stateSnapshot: location?.stateName || city.state,
        pinCode: effectivePin,
        latitude: typeof location?.latitude === "number" ? location.latitude : null,
        longitude: typeof location?.longitude === "number" ? location.longitude : null,
        status: initialStatus,
        paymentMethod: chosenMethod,
        paymentStatus: initialPaymentStatus,
        baseAmount: quote.baseAmount,
        addOnAmount: quote.addOnAmount,
        extraDurationAmount: quote.extraDurationAmount,
        travelCharge: quote.travelCharge,
        discountAmount: quote.discountAmount,
        couponCode: quote.couponApplied,
        taxRatePercent: quote.taxRatePercent,
        taxAmount: quote.taxAmount,
        totalAmount: totalPayable,
        platformCommissionAmt,
        caregiverEarningAmt,
        serviceItems: {
          create: quote.serviceItems.map((s) => ({
            serviceId: s.serviceId,
            title: s.title,
            price: s.price,
          })),
        },
        addOnItems: {
          create: quote.addOnItems.map((a) => ({
            addOnId: a.addOnId,
            title: a.title,
            price: a.price,
          })),
        },
        timeline: {
          create: [
            {
              status: initialStatus,
              note: !eligibility.eligible
                ? "Eligibility review required before confirmation."
                : usedSubscription
                  ? "Booked via active subscription plan."
                  : "Booking created; awaiting payment verification.",
              actorId: user.id,
              actorRole: user.role,
            },
          ],
        },
      },
      include: {
        serviceItems: true,
        addOnItems: true,
        timeline: true,
      },
    });

    await writeAuditLog({
      actorId: user.id,
      actorRole: user.role,
      action: "BOOKING_CREATED",
      entityType: "Booking",
      entityId: booking.id,
      details: { bookingCode, status: initialStatus },
    });

    await dispatchNotification({
      userId: user.id,
      eventType: !eligibility.eligible ? "ELIGIBILITY_REVIEW_REQUIRED" : "BOOKING_REQUEST_RECEIVED",
      title: !eligibility.eligible ? "Eligibility Review Requested" : `Booking ${bookingCode} Created`,
      message: !eligibility.eligible
        ? `Your request for ${recipient.fullName} is queued for authorized admin review.`
        : `Booking ${bookingCode} for ${recipient.fullName} on ${parsedDate.toDateString()} at ${timeSlot}.`,
      channels: ["IN_APP", "WHATSAPP", "EMAIL"],
    });

    return NextResponse.json({ booking, eligibility, matchedCaregiver }, { status: 201 });
  } catch (err) {
    console.error("Create booking error:", err);
    return NextResponse.json({ error: "Failed to create booking." }, { status: 500 });
  }
}
