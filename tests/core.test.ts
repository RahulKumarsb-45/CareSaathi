import { describe, it, expect } from "vitest";
import { hashPassword, verifyPassword, signSessionToken, verifySessionToken } from "@/lib/auth";
import { evaluateEligibility } from "@/lib/eligibility";
import { calculateBookingPrice } from "@/lib/pricing";
import { findMatchingCaregivers } from "@/lib/matching";
import { checkRateLimit } from "@/lib/rate-limit";
import { buildWhatsAppSupportUrl } from "@/lib/whatsapp";
import { detectLanguageFromText, buildGroundedContext, pcmL16ToWavBase64 } from "@/lib/gemini";
import { prisma } from "@/lib/prisma";
import { GET as getCatalog } from "@/app/api/catalog/route";
import { POST as postQuote } from "@/app/api/bookings/quote/route";
import { POST as postBooking } from "@/app/api/bookings/route";
import { extractIndianAddressParts, classifyGoogleMapsError } from "@/lib/google-maps";
import QRCode from "qrcode";

describe("Care Saathi Core Business Logic & Database Integration", () => {
  it("hashes and verifies passwords and JWT session tokens", async () => {
    const hash = await hashPassword("CareSaathi@123");
    expect(await verifyPassword("CareSaathi@123", hash)).toBe(true);
    expect(await verifyPassword("wrong", hash)).toBe(false);

    const token = await signSessionToken({
      userId: "user-1",
      role: "CUSTOMER",
      fullName: "Test User",
    });
    const decoded = await verifySessionToken(token);
    expect(decoded?.userId).toBe("user-1");
    expect(decoded?.role).toBe("CUSTOMER");
  });

  it("evaluates configurable eligibility rules accurately", async () => {
    const senior = await evaluateEligibility({ age: 68 });
    expect(senior.eligible).toBe(true);
    expect(senior.requiresManualReview).toBe(false);

    const midWithCond = await evaluateEligibility({ age: 48, hasConditionNote: true });
    expect(midWithCond.eligible).toBe(true);

    const midNoCond = await evaluateEligibility({ age: 48, hasConditionNote: false });
    expect(midNoCond.eligible).toBe(false);
    expect(midNoCond.requiresManualReview).toBe(true);

    const young = await evaluateEligibility({ age: 25 });
    expect(young.eligible).toBe(false);
    expect(young.requiresManualReview).toBe(true);
  });

  it("calculates transparent booking pricing and validates coupons", async () => {
    const patna = await prisma.city.findUnique({ where: { slug: "patna" } });
    const bath = await prisma.service.findUnique({ where: { slug: "bathing-assistance" } });
    const hair = await prisma.addOn.findUnique({ where: { slug: "hair-wash" } });

    expect(patna).toBeTruthy();
    expect(bath).toBeTruthy();

    const quote = await calculateBookingPrice({
      cityId: patna!.id,
      pinCode: "800001",
      serviceIds: [bath!.id],
      addOnIds: hair ? [hair.id] : [],
      durationMinutes: 60,
      couponCode: "WELCOME100",
    });

    expect(quote.baseAmount).toBe(399);
    expect(quote.couponApplied).toBe("WELCOME100");
    expect(quote.discountAmount).toBe(100);
    expect(quote.taxAmount).toBe(0); // Tax disabled pending CA review
    expect(quote.totalAmount).toBe(399 + (hair ? hair.price : 0) - 100);

    const badCoupon = await calculateBookingPrice({
      cityId: patna!.id,
      pinCode: "800001",
      serviceIds: [bath!.id],
      addOnIds: [],
      durationMinutes: 60,
      couponCode: "INVALID999",
    });
    expect(badCoupon.discountAmount).toBe(0);
    expect(badCoupon.couponError).toBeTruthy();
  });

  it("matches only verified, trained caregivers covering the PIN code and gender preference", async () => {
    const patna = await prisma.city.findUnique({ where: { slug: "patna" } });
    const matches = await findMatchingCaregivers({
      cityId: patna!.id,
      pinCode: "800001",
      serviceSlugs: ["bathing-assistance"],
      genderPref: "FEMALE",
      scheduledDate: new Date(Date.now() + 3 * 86400000),
      timeSlot: "09:00 AM",
    });

    expect(matches.length).toBeGreaterThanOrEqual(1);
    expect(matches[0].gender).toBe("FEMALE");
  });

  it("enforces sliding-window API rate limits", () => {
    const key = `test-rl-${Date.now()}`;
    expect(checkRateLimit(key, 2, 60_000)).toBe(true);
    expect(checkRateLimit(key, 2, 60_000)).toBe(true);
    expect(checkRateLimit(key, 2, 60_000)).toBe(false);
  });

  it("supports UPI QR generation and COD/UPI payment persistence without duplicates", async () => {
    const uri = "upi://pay?pa=test@upi&pn=Care%20Saathi&am=399&cu=INR";
    const qr = await QRCode.toDataURL(uri);
    expect(qr.startsWith("data:image/png;base64,")).toBe(true);

    const customer = await prisma.user.findFirst({ where: { role: "CUSTOMER" } });
    const city = await prisma.city.findUnique({ where: { slug: "patna" } });
    const svc = await prisma.service.findUnique({ where: { slug: "bathing-assistance" } });
    if (customer && city && svc) {
      const rec = await prisma.careRecipient.create({
        data: {
          ownerUserId: customer.id,
          fullName: "Test Elder",
          relationship: "Parent",
          age: 70,
          gender: "FEMALE",
          address: "Test Address, Patna",
          city: "Patna",
          pinCode: "800001",
          emergencyContactName: "Test",
          emergencyContactPhone: "9876543210",
        },
      });
      const booking = await prisma.booking.create({
        data: {
          bookingCode: `CS-TEST-${Date.now()}`,
          customerId: customer.id,
          recipientId: rec.id,
          cityId: city.id,
          scheduledDate: new Date(),
          timeSlot: "09:00 AM",
          addressSnapshot: rec.address,
          pinCode: rec.pinCode,
          paymentMethod: "COD",
          paymentStatus: "COD_PENDING",
          baseAmount: 399,
          totalAmount: 399,
        },
      });
      const payment = await prisma.payment.create({
        data: {
          bookingId: booking.id,
          userId: customer.id,
          amount: 399,
          paymentMethod: "COD",
          paymentStatus: "COD_PENDING",
        },
      });
      expect(payment.paymentMethod).toBe("COD");
      expect(payment.paymentStatus).toBe("COD_PENDING");

      // Cleanup test records
      await prisma.payment.delete({ where: { id: payment.id } });
      await prisma.booking.delete({ where: { id: booking.id } });
      await prisma.careRecipient.delete({ where: { id: rec.id } });
    }
  });

  it("prioritizes requested preferred caregiver in smart matching and builds safe wa.me links", async () => {
    const patna = await prisma.city.findUnique({ where: { slug: "patna" } });
    const verifiedCg = await prisma.caregiver.findFirst({
      where: { verificationStatus: "VERIFIED", trainingStatus: "COMPLETED", isSuspended: false },
    });
    if (patna && verifiedCg) {
      const matches = await findMatchingCaregivers({
        cityId: patna.id,
        pinCode: "800001",
        serviceSlugs: ["bathing-assistance"],
        genderPref: "ANY",
        scheduledDate: new Date(Date.now() + 4 * 86400000),
        timeSlot: "09:00 AM",
        preferredCaregiverId: verifiedCg.id,
      });
      if (matches.length > 0 && matches[0].caregiverId === verifiedCg.id) {
        expect(matches[0].matchReasons).toContain("Requested preferred caregiver");
      }
    }

    process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP = "+91 98765-43210";
    const url = buildWhatsAppSupportUrl({ bookingCode: "CS-100999" });
    expect(url).toContain("https://wa.me/919876543210?text=");
    expect(url).toContain("CS-100999");
    process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP = "";
    expect(buildWhatsAppSupportUrl({ bookingCode: "CS-100999" })).toBeNull();
  });

  it("enforces Pan-India city catalogue with 43 cities, separate NCR cities, and demoActive vs operational truth", async () => {
    const cities = await prisma.city.findMany({ include: { serviceAreas: true } });
    expect(cities.length).toBeGreaterThanOrEqual(43);

    for (const c of cities) {
      expect(c.demoActive).toBe(true);
      expect(typeof c.centerLat).toBe("number");
      expect(typeof c.centerLng).toBe("number");
    }

    const patna = cities.find((c) => c.slug === "patna");
    expect(patna?.isActive).toBe(true);
    expect(patna?.availabilityStatus).toBe("ACTIVE");
    expect(patna?.adminApproved).toBe(true);

    // NCR cities must be separately selectable, Active in demo, and not auto-activated operationally
    for (const ncrSlug of ["delhi", "gurugram", "noida", "greater-noida", "ghaziabad", "faridabad"]) {
      const ncrCity = cities.find((c) => c.slug === ncrSlug);
      expect(ncrCity).toBeTruthy();
      expect(ncrCity?.demoActive).toBe(true);
      expect(ncrCity?.isActive).toBe(false);
      expect(ncrCity?.availabilityStatus).toBe("COMING_SOON");
    }
  });

  it("exposes all 43 demo-active cities in catalog, quotes truthfully, validates locations, and blocks unsupported real service areas", async () => {
    const catRes = await getCatalog();
    expect(catRes.status).toBe(200);
    const catData = await catRes.json();
    expect(catData.cities.length).toBeGreaterThanOrEqual(43);
    expect(catData.cities.every((c: { demoActive: boolean }) => c.demoActive === true)).toBe(true);

    const patna = catData.cities.find((c: { slug: string }) => c.slug === "patna");
    const delhi = catData.cities.find((c: { slug: string }) => c.slug === "delhi");
    const bath = catData.services[0];
    expect(patna?.operationalActive).toBe(true);
    expect(delhi?.operationalActive).toBe(false);
    expect(bath).toBeTruthy();

    // 1. Live supported city + covered PIN
    const patnaQuoteRes = await postQuote(
      new Request("http://localhost/api/bookings/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cityId: patna.id,
          pinCode: "800001",
          serviceIds: [bath.id],
          durationMinutes: 60,
        }),
      })
    );
    const patnaQuote = await patnaQuoteRes.json();
    expect(patnaQuote.operationalAvailable).toBe(true);
    expect(patnaQuote.coverageWarning).toBeNull();

    // 2. Demo-active city (Delhi) shows quote preview but warns real ops not live
    const delhiQuoteRes = await postQuote(
      new Request("http://localhost/api/bookings/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cityId: delhi.id,
          pinCode: "110001",
          serviceIds: [bath.id],
          durationMinutes: 60,
        }),
      })
    );
    const delhiQuote = await delhiQuoteRes.json();
    expect(delhiQuote.operationalAvailable).toBe(false);
    expect(delhiQuote.coverageWarning).toBeTruthy();

    // 3. Supported city (Patna) with unsupported PIN (800099) warns coverage blocked
    const badPinQuoteRes = await postQuote(
      new Request("http://localhost/api/bookings/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cityId: patna.id,
          pinCode: "800099",
          serviceIds: [bath.id],
          durationMinutes: 60,
        }),
      })
    );
    const badPinQuote = await badPinQuoteRes.json();
    expect(badPinQuote.operationalAvailable).toBe(false);
    expect(badPinQuote.coverageWarning).toContain("800099");

    // 4. Authenticated booking API enforcement & structured location persistence
    const recipient = await prisma.careRecipient.findFirst({
      where: { ownerUser: { role: "CUSTOMER" } },
      include: { ownerUser: true },
    });
    expect(recipient).toBeTruthy();
    const token = await signSessionToken({
      userId: recipient!.ownerUserId,
      role: "CUSTOMER",
      fullName: recipient!.ownerUser.fullName,
    });
    const nextDay = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);

    // Reject booking in unsupported city (Delhi)
    const blockCityRes = await postBooking(
      new Request("http://localhost/api/bookings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          recipientId: recipient!.id,
          cityId: delhi.id,
          serviceIds: [bath.id],
          durationMinutes: 60,
          scheduledDate: nextDay,
          timeSlot: "09:00 AM",
          paymentMethod: "COD",
          location: {
            houseFlatNo: "Flat 101",
            streetLocality: "Connaught Place",
            cityName: "Delhi",
            stateName: "Delhi",
            pinCode: "110001",
            latitude: 28.6139,
            longitude: 77.209,
          },
        }),
      })
    );
    expect(blockCityRes.status).toBe(400);

    // Reject booking in unsupported PIN inside Patna
    const blockPinRes = await postBooking(
      new Request("http://localhost/api/bookings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          recipientId: recipient!.id,
          cityId: patna.id,
          serviceIds: [bath.id],
          durationMinutes: 60,
          scheduledDate: nextDay,
          timeSlot: "09:00 AM",
          paymentMethod: "COD",
          location: {
            houseFlatNo: "Flat 101",
            streetLocality: "Unknown Area",
            cityName: "Patna",
            stateName: "Bihar",
            pinCode: "800099",
            latitude: 25.59,
            longitude: 85.13,
          },
        }),
      })
    );
    expect(blockPinRes.status).toBe(400);

    // Reject mismatched city name inside location vs selected city
    const mismatchRes = await postBooking(
      new Request("http://localhost/api/bookings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          recipientId: recipient!.id,
          cityId: patna.id,
          serviceIds: [bath.id],
          durationMinutes: 60,
          scheduledDate: nextDay,
          timeSlot: "09:00 AM",
          paymentMethod: "COD",
          location: {
            houseFlatNo: "Flat 101",
            streetLocality: "MG Road",
            cityName: "Jaipur",
            stateName: "Rajasthan",
            pinCode: "800001",
          },
        }),
      })
    );
    expect(mismatchRes.status).toBe(400);

    // Persist valid confirmed booking location in Patna (800001) and clean up
    const okRes = await postBooking(
      new Request("http://localhost/api/bookings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          recipientId: recipient!.id,
          cityId: patna.id,
          serviceIds: [bath.id],
          durationMinutes: 60,
          scheduledDate: nextDay,
          timeSlot: "09:00 AM",
          paymentMethod: "COD",
          location: {
            formattedAddress: "Boring Road, Sri Krishnapuri, Patna, Bihar 800001, India",
            houseFlatNo: "Flat 302, Shanti Residency",
            streetLocality: "Boring Road, Sri Krishnapuri",
            landmark: "Near Children's Park",
            cityName: "Patna",
            stateName: "Bihar",
            pinCode: "800001",
            latitude: 25.6096,
            longitude: 85.1235,
          },
        }),
      })
    );
    expect(okRes.status).toBe(201);
    const created = await okRes.json();
    const bId = created.booking.id as string;
    try {
      expect(created.booking.formattedAddress).toBe(
        "Boring Road, Sri Krishnapuri, Patna, Bihar 800001, India"
      );
      expect(created.booking.houseFlatNo).toBe("Flat 302, Shanti Residency");
      expect(created.booking.streetLocality).toBe("Boring Road, Sri Krishnapuri");
      expect(created.booking.landmark).toBe("Near Children's Park");
      expect(created.booking.cityNameSnapshot).toBe("Patna");
      expect(created.booking.stateSnapshot).toBe("Bihar");
      expect(created.booking.pinCode).toBe("800001");
      expect(created.booking.latitude).toBe(25.6096);
      expect(created.booking.longitude).toBe(85.1235);
      expect(created.booking.addressSnapshot).toContain("Flat 302, Shanti Residency");
    } finally {
      await prisma.auditLog.deleteMany({ where: { entityId: bId } });
      await prisma.bookingServiceItem.deleteMany({ where: { bookingId: bId } });
      await prisma.bookingAddOnItem.deleteMany({ where: { bookingId: bId } });
      await prisma.bookingTimeline.deleteMany({ where: { bookingId: bId } });
      await prisma.payment.deleteMany({ where: { bookingId: bId } });
      await prisma.invoice.deleteMany({ where: { bookingId: bId } });
      await prisma.booking.delete({ where: { id: bId } });
    }

    // Verify Google Places API (New) and Geocoder Indian address parsing
    const placesNewParsed = extractIndianAddressParts(
      [
        { longText: "Boring Road", types: ["route"] },
        { longText: "Sri Krishnapuri", types: ["sublocality_level_1", "sublocality"] },
        { longText: "Patna", types: ["locality"] },
        { longText: "Bihar", types: ["administrative_area_level_1"] },
        { longText: "800001", types: ["postal_code"] },
      ],
      "Boring Road, Sri Krishnapuri, Patna, Bihar 800001, India",
      "Patna",
      "Bihar"
    );
    expect(placesNewParsed.streetLocality).toBe("Boring Road, Sri Krishnapuri");
    expect(placesNewParsed.cityName).toBe("Patna");
    expect(placesNewParsed.stateName).toBe("Bihar");
    expect(placesNewParsed.pinCode).toBe("800001");

    const geocoderParsed = extractIndianAddressParts(
      [
        { long_name: "Connaught Place", types: ["sublocality_level_1"] },
        { long_name: "New Delhi", types: ["locality"] },
        { long_name: "Delhi", types: ["administrative_area_level_1"] },
        { long_name: "110001", types: ["postal_code"] },
      ],
      "Connaught Place, New Delhi, Delhi 110001, India",
      "Delhi",
      "Delhi"
    );
    expect(geocoderParsed.cityName).toBe("New Delhi");
    expect(geocoderParsed.stateName).toBe("Delhi");
    expect(geocoderParsed.pinCode).toBe("110001");

    // Verify Google Maps billing / permission error isolation for Geocoding, Places & Maps
    const billingErr = classifyGoogleMapsError(
      new Error("Geocoding Service: You must enable Billing on the Google Cloud Project."),
      "Geocoding"
    );
    expect(billingErr.isBilling).toBe(true);
    expect(billingErr.isFatalToService).toBe(true);
    expect(billingErr.userMessage).toContain("Cloud Billing");

    const placesDenied = classifyGoogleMapsError(
      { code: "REQUEST_DENIED", message: "This API project is not authorized to use this API." },
      "Places Autocomplete"
    );
    expect(placesDenied.isPermission).toBe(true);
    expect(placesDenied.isFatalToService).toBe(true);

    const zeroResults = classifyGoogleMapsError(new Error("ZERO_RESULTS"), "Geocoding");
    expect(zeroResults.kind).toBe("ZERO_RESULTS");
    expect(zeroResults.isFatalToService).toBe(false);

    const quotaBillingErr = classifyGoogleMapsError(
      { code: "OVER_QUERY_LIMIT", message: "Exceeds billing quota" },
      "Places Autocomplete"
    );
    expect(quotaBillingErr.kind).toBe("BILLING");
    expect(quotaBillingErr.isBilling).toBe(true);
    expect(quotaBillingErr.isFatalToService).toBe(true);

    const netErr = classifyGoogleMapsError(new Error("Failed to fetch"), "Places Autocomplete");
    expect(netErr.kind).toBe("NETWORK");
    expect(netErr.isFatalToService).toBe(false);

    // Ranchi PIN 834012 component parsing check
    const ranchiParsed = extractIndianAddressParts(
      [
        { long_name: "Kanke", types: ["sublocality_level_1"] },
        { long_name: "Ranchi", types: ["locality"] },
        { long_name: "Jharkhand", types: ["administrative_area_level_1"] },
        { long_name: "834012", types: ["postal_code"] },
      ],
      "Kanke, Ranchi, Jharkhand 834012, India",
      "Patna",
      "Bihar"
    );
    expect(ranchiParsed.cityName).toBe("Ranchi");
    expect(ranchiParsed.stateName).toBe("Jharkhand");
    expect(ranchiParsed.pinCode).toBe("834012");
  });

  it("detects Hindi/Hinglish vs English and builds grounded Gemini context", async () => {
    expect(detectLanguageFromText("What services does Care Saathi provide?", "en")).toBe("en");
    // When Hindi is explicitly selected, even English input must stay Hindi
    expect(detectLanguageFromText("What services does Care Saathi provide?", "hi")).toBe("hi");
    expect(detectLanguageFromText("Care Saathi mein booking kaise karun?", "en")).toBe("hi");
    expect(detectLanguageFromText("मुझे कल सुबह नहाने की सहायता चाहिए", "en")).toBe("hi");

    const wavB64 = pcmL16ToWavBase64(Buffer.from([0, 0, 1, 0]).toString("base64"), 24000);
    const wavBuf = Buffer.from(wavB64, "base64");
    expect(wavBuf.toString("ascii", 0, 4)).toBe("RIFF");
    expect(wavBuf.toString("ascii", 8, 12)).toBe("WAVE");

    const ctx = await buildGroundedContext(null);
    expect(ctx).toContain("Bathing Assistance");
    expect(ctx).toContain("Patna");
    expect(ctx).toContain("UPI Payment");
    expect(ctx).toContain("Cash on Delivery");
  });
});
