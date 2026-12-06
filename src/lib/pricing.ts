import { prisma } from "./prisma";

export interface PriceQuoteInput {
  cityId: string;
  pinCode: string;
  serviceIds: string[];
  addOnIds: string[];
  durationMinutes: number; // 60 | 120 | 180 | 90 | 150
  couponCode?: string;
}

export interface PriceBreakdown {
  baseAmount: number;
  addOnAmount: number;
  extraDurationAmount: number;
  travelCharge: number;
  discountAmount: number;
  couponApplied: string | null;
  couponError: string | null;
  taxName: string;
  sacCode: string;
  taxRatePercent: number;
  isTaxEnabled: boolean;
  taxAmount: number;
  totalAmount: number;
  serviceItems: Array<{ serviceId: string; title: string; price: number }>;
  addOnItems: Array<{ addOnId: string; title: string; price: number }>;
}

export async function calculateBookingPrice(
  input: PriceQuoteInput
): Promise<PriceBreakdown> {
  const services = await prisma.service.findMany({
    where: { id: { in: input.serviceIds }, isActive: true },
  });

  const cityPricing = await prisma.pricingConfig.findMany({
    where: { cityId: input.cityId, serviceId: { in: input.serviceIds }, isActive: true },
  });
  const pricingMap = new Map(cityPricing.map((p) => [p.serviceId, p]));

  let baseAmount = 0;
  const serviceItems: Array<{ serviceId: string; title: string; price: number }> = [];

  for (const svc of services) {
    const override = pricingMap.get(svc.id);
    let unitPrice = override ? override.price1Hr : svc.basePrice1Hr;
    if (input.durationMinutes >= 180) {
      unitPrice = override ? override.price3Hr : svc.basePrice3Hr;
    } else if (input.durationMinutes >= 120) {
      unitPrice = override ? override.price2Hr : svc.basePrice2Hr;
    }
    baseAmount += unitPrice;
    serviceItems.push({ serviceId: svc.id, title: svc.nameEn, price: unitPrice });
  }

  let extraDurationAmount = 0;
  if (input.durationMinutes === 90 || input.durationMinutes === 150) {
    const sampleOverride = cityPricing[0];
    extraDurationAmount = sampleOverride ? sampleOverride.extra30 : 200;
  } else if (input.durationMinutes > 180) {
    const extraHours = Math.ceil((input.durationMinutes - 180) / 60);
    const sampleOverride = cityPricing[0];
    extraDurationAmount = extraHours * (sampleOverride ? sampleOverride.extra60 : 350);
  }

  const addOns = input.addOnIds.length
    ? await prisma.addOn.findMany({
        where: { id: { in: input.addOnIds }, isActive: true },
      })
    : [];

  let addOnAmount = 0;
  const addOnItems: Array<{ addOnId: string; title: string; price: number }> = [];
  for (const ao of addOns) {
    addOnAmount += ao.price;
    addOnItems.push({ addOnId: ao.id, title: ao.nameEn, price: ao.price });
  }

  // Travel charge from matching service area PIN code
  let travelCharge = 0;
  const areas = await prisma.serviceArea.findMany({
    where: { cityId: input.cityId, isActive: true },
  });
  for (const area of areas) {
    try {
      const pins: string[] = JSON.parse(area.pinCodes);
      if (pins.includes(input.pinCode)) {
        travelCharge = area.travelCharge;
        break;
      }
    } catch {
      // ignore malformed JSON
    }
  }

  const subtotalBeforeDiscount =
    baseAmount + addOnAmount + extraDurationAmount + travelCharge;

  let discountAmount = 0;
  let couponApplied: string | null = null;
  let couponError: string | null = null;

  if (input.couponCode && input.couponCode.trim()) {
    const code = input.couponCode.trim().toUpperCase();
    const coupon = await prisma.coupon.findUnique({ where: { code } });
    if (!coupon || !coupon.isActive) {
      couponError = "Coupon code is invalid or inactive.";
    } else if (coupon.expiresAt < new Date()) {
      couponError = "Coupon code has expired.";
    } else if (coupon.usedCount >= coupon.maxUses) {
      couponError = "Coupon usage limit reached.";
    } else if (coupon.cityId && coupon.cityId !== input.cityId) {
      couponError = "Coupon is not valid in this city.";
    } else if (subtotalBeforeDiscount < coupon.minBookingAmount) {
      couponError = `Minimum booking amount ₹${coupon.minBookingAmount} required.`;
    } else {
      discountAmount =
        coupon.discountType === "PERCENT"
          ? Math.round((subtotalBeforeDiscount * coupon.discountValue) / 100)
          : Math.min(coupon.discountValue, subtotalBeforeDiscount);
      couponApplied = coupon.code;
    }
  }

  const taxableAmount = Math.max(0, subtotalBeforeDiscount - discountAmount);
  const taxConfig = await prisma.taxConfig.findFirst();
  const isTaxEnabled = Boolean(taxConfig?.isTaxEnabled && (taxConfig?.ratePercent ?? 0) > 0);
  const taxRatePercent = isTaxEnabled ? taxConfig!.ratePercent : 0;
  const taxAmount = isTaxEnabled
    ? Math.round((taxableAmount * taxRatePercent) / 100)
    : 0;

  return {
    baseAmount,
    addOnAmount,
    extraDurationAmount,
    travelCharge,
    discountAmount,
    couponApplied,
    couponError,
    taxName: taxConfig?.taxName ?? "GST",
    sacCode: taxConfig?.sacCode ?? "999799",
    taxRatePercent,
    isTaxEnabled,
    taxAmount,
    totalAmount: taxableAmount + taxAmount,
    serviceItems,
    addOnItems,
  };
}
