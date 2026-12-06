import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { calculateBookingPrice } from "@/lib/pricing";
import { findMatchingCaregivers } from "@/lib/matching";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      cityId,
      pinCode,
      serviceIds,
      addOnIds,
      durationMinutes,
      couponCode,
      genderPref,
      scheduledDate,
      timeSlot,
      preferredCaregiverId,
    } = body;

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
    if (!city) {
      return NextResponse.json({ error: "Selected city not found." }, { status: 404 });
    }

    const areas = await prisma.serviceArea.findMany({
      where: { cityId: city.id, isActive: true },
    });
    const pinCovered = areas.some((a) => {
      try {
        const pins: string[] = JSON.parse(a.pinCodes);
        return pins.includes(String(pinCode));
      } catch {
        return false;
      }
    });

    const cityOperationallyActive =
      city.isActive &&
      ["ACTIVE", "LIMITED"].includes(city.availabilityStatus) &&
      city._count.caregivers > 0;

    const operationalAvailable = Boolean(cityOperationallyActive && pinCovered);

    let coverageWarning: string | null = null;
    if (!cityOperationallyActive) {
      coverageWarning = `${city.name} is displayed as Active in demo preview, but live caregiver operations are not yet launched there. Bookings cannot be confirmed until admin approval & verified caregivers are onboarded.`;
    } else if (!pinCovered) {
      coverageWarning = `PIN ${pinCode || "(not entered)"} in ${city.name} does not have active caregiver coverage yet. Live booking confirmation is blocked for unsupported PIN codes.`;
    }

    const quote = await calculateBookingPrice({
      cityId,
      pinCode: String(pinCode || ""),
      serviceIds: Array.isArray(serviceIds) ? serviceIds : [],
      addOnIds: Array.isArray(addOnIds) ? addOnIds : [],
      durationMinutes: Number(durationMinutes || 60),
      couponCode,
    });

    const services = await prisma.service.findMany({
      where: { id: { in: serviceIds || [] } },
      select: { slug: true },
    });

    const matches =
      operationalAvailable && scheduledDate && timeSlot
        ? await findMatchingCaregivers({
            cityId,
            pinCode: String(pinCode),
            serviceSlugs: services.map((s) => s.slug),
            genderPref: genderPref || "ANY",
            scheduledDate: new Date(scheduledDate),
            timeSlot,
            preferredCaregiverId: preferredCaregiverId || null,
          })
        : [];

    const preferredAvailable = preferredCaregiverId
      ? matches.some((m) => m.caregiverId === preferredCaregiverId)
      : null;

    return NextResponse.json({
      quote,
      availableCaregivers: matches,
      preferredAvailable,
      operationalAvailable,
      coverageWarning,
    });
  } catch (err) {
    console.error("Quote error:", err);
    return NextResponse.json({ error: "Failed to calculate quote." }, { status: 500 });
  }
}
