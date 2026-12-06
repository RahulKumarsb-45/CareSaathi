import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { dispatchNotification } from "@/lib/notifications";

export async function GET(req: Request) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const subscriptions = await prisma.subscription.findMany({
    where: { userId: user.id },
    include: {
      plan: true,
      recipient: { select: { id: true, fullName: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ subscriptions });
}

export async function POST(req: Request) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { planId, recipientId, consentConfirmed } = await req.json();
  if (!consentConfirmed) {
    return NextResponse.json(
      { error: "Explicit consent to subscription billing terms is required." },
      { status: 400 }
    );
  }

  const plan = await prisma.subscriptionPlan.findUnique({ where: { id: planId } });
  const recipient = await prisma.careRecipient.findUnique({ where: { id: recipientId } });
  if (!plan || !recipient || recipient.ownerUserId !== user.id) {
    return NextResponse.json({ error: "Invalid plan or care recipient." }, { status: 400 });
  }

  const endDate = new Date(Date.now() + plan.validityDays * 24 * 60 * 60 * 1000);
  const sub = await prisma.subscription.create({
    data: {
      userId: user.id,
      recipientId: recipient.id,
      planId: plan.id,
      visitsRemaining: plan.visitsPerMonth,
      endDate,
      paymentMode: "UPI",
    },
    include: { plan: true },
  });

  await prisma.payment.create({
    data: {
      subscriptionId: sub.id,
      userId: user.id,
      amount: plan.price,
      paymentMethod: "UPI",
      paymentStatus: "AWAITING_PAYMENT",
    },
  });

  await dispatchNotification({
    userId: user.id,
    eventType: "SUBSCRIPTION_ACTIVATED",
    title: `${plan.name} Activated`,
    message: `${plan.visitsPerMonth} visits available for ${recipient.fullName} until ${endDate.toDateString()}.`,
    channels: ["IN_APP", "EMAIL"],
  });

  return NextResponse.json({ subscription: sub }, { status: 201 });
}
