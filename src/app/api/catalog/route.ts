import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const [cities, services, addOns, plans, taxConfig, eligibilityRule] = await Promise.all([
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
      orderBy: [{ isActive: "desc" }, { region: "asc" }, { name: "asc" }],
    }),
    prisma.service.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.addOn.findMany({
      where: { isActive: true },
      orderBy: { price: "asc" },
    }),
    prisma.subscriptionPlan.findMany({
      where: { isActive: true },
      orderBy: { price: "asc" },
    }),
    prisma.taxConfig.findFirst(),
    prisma.eligibilityRule.findFirst({ where: { isActive: true } }),
  ]);

  const enrichedCities = cities.map((c) => ({
    ...c,
    operationalActive: Boolean(
      c.isActive &&
        ["ACTIVE", "LIMITED"].includes(c.availabilityStatus) &&
        c._count.caregivers > 0
    ),
  }));

  return NextResponse.json({
    cities: enrichedCities,
    services,
    addOns,
    plans,
    taxConfig,
    eligibilityRule,
  });
}
