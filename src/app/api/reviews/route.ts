import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser, hasRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const reviewSchema = z.object({
  bookingId: z.string().min(1),
  overallRating: z.number().int().min(1).max(5),
  behaviourRating: z.number().int().min(1).max(5),
  punctualityRating: z.number().int().min(1).max(5),
  professionalRating: z.number().int().min(1).max(5),
  communicationRating: z.number().int().min(1).max(5),
  comment: z.string().max(1000).optional(),
});

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const caregiverId = searchParams.get("caregiverId");

  const reviews = await prisma.review.findMany({
    where: {
      isModerated: false,
      ...(caregiverId ? { caregiverId } : {}),
    },
    select: {
      id: true,
      overallRating: true,
      behaviourRating: true,
      punctualityRating: true,
      professionalRating: true,
      communicationRating: true,
      comment: true,
      isVerifiedBooking: true,
      createdAt: true,
      caregiver: { select: { id: true, user: { select: { fullName: true } } } },
      // Never expose private customer phone/address/email in public reviews
      customer: { select: { fullName: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  const total = reviews.length;
  const average =
    total > 0
      ? Number((reviews.reduce((acc, r) => acc + r.overallRating, 0) / total).toFixed(2))
      : 0;

  const distribution = [5, 4, 3, 2, 1].map((star) => ({
    star,
    count: reviews.filter((r) => r.overallRating === star).length,
  }));

  return NextResponse.json({ reviews, summary: { total, average, distribution } });
}

export async function POST(req: Request) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = reviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid review rating data" }, { status: 400 });
  }
  const d = parsed.data;

  const booking = await prisma.booking.findUnique({
    where: { id: d.bookingId },
    include: { review: true },
  });

  if (!booking || booking.customerId !== user.id) {
    return NextResponse.json({ error: "Booking not found for this customer." }, { status: 404 });
  }
  if (booking.status !== "SERVICE_COMPLETED") {
    return NextResponse.json(
      { error: "Reviews can only be submitted after service completion." },
      { status: 400 }
    );
  }
  if (booking.review) {
    return NextResponse.json(
      { error: "A review has already been submitted for this booking." },
      { status: 409 }
    );
  }
  if (!booking.caregiverId) {
    return NextResponse.json({ error: "No caregiver assigned to rate." }, { status: 400 });
  }

  const review = await prisma.review.create({
    data: {
      bookingId: booking.id,
      customerId: user.id,
      caregiverId: booking.caregiverId,
      overallRating: d.overallRating,
      behaviourRating: d.behaviourRating,
      punctualityRating: d.punctualityRating,
      professionalRating: d.professionalRating,
      communicationRating: d.communicationRating,
      comment: d.comment || null,
      isVerifiedBooking: true,
    },
  });

  // Update caregiver rating aggregate
  const cgReviews = await prisma.review.findMany({
    where: { caregiverId: booking.caregiverId, isModerated: false },
    select: { overallRating: true },
  });
  const avg =
    cgReviews.reduce((sum, r) => sum + r.overallRating, 0) / Math.max(1, cgReviews.length);

  await prisma.caregiver.update({
    where: { id: booking.caregiverId },
    data: { ratingAverage: Number(avg.toFixed(2)), ratingCount: cgReviews.length },
  });

  return NextResponse.json({ review }, { status: 201 });
}

export async function PATCH(req: Request) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { reviewId, action, reason } = await req.json();
  if (action === "REPORT") {
    const updated = await prisma.review.update({
      where: { id: reviewId },
      data: { reportedConcern: reason || "Concern reported by user" },
    });
    return NextResponse.json({ review: updated });
  }

  if (action === "MODERATE") {
    if (!hasRole(user.role, ["ADMIN", "OPS_MANAGER"])) {
      return NextResponse.json({ error: "Admin required" }, { status: 403 });
    }
    const updated = await prisma.review.update({
      where: { id: reviewId },
      data: { isModerated: true, moderationReason: reason || "Moderated by admin" },
    });
    return NextResponse.json({ review: updated });
  }

  return NextResponse.json({ error: "Invalid action" }, { status: 400 });
}
