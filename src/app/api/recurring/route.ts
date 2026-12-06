import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { dispatchNotification } from "@/lib/notifications";

export async function GET(req: Request) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const auths = await prisma.familyAuthorization.findMany({
    where: { familyUserId: user.id, status: "ACTIVE" },
    select: { recipientId: true },
  });
  const recipientIds = auths.map((a) => a.recipientId);

  const schedules = await prisma.recurringSchedule.findMany({
    where: {
      OR: [{ customerId: user.id }, { recipientId: { in: recipientIds } }],
    },
    orderBy: { createdAt: "desc" },
  });

  const recipients = await prisma.careRecipient.findMany({
    where: { id: { in: schedules.map((s) => s.recipientId) } },
    select: { id: true, fullName: true },
  });
  const recMap = new Map(recipients.map((r) => [r.id, r.fullName]));

  return NextResponse.json({
    schedules: schedules.map((s) => ({
      ...s,
      recipientName: recMap.get(s.recipientId) || "Care Recipient",
    })),
  });
}

export async function POST(req: Request) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { recipientId, frequency, weekdays, timeSlot, durationMins, nextRunDate } = await req.json();
  const recipient = await prisma.careRecipient.findUnique({ where: { id: recipientId } });
  if (!recipient) return NextResponse.json({ error: "Recipient not found" }, { status: 404 });

  const schedule = await prisma.recurringSchedule.create({
    data: {
      customerId: user.id,
      recipientId: recipient.id,
      frequency: frequency || "WEEKLY",
      weekdaysJson: weekdays ? JSON.stringify(weekdays) : null,
      timeSlot: timeSlot || "09:00 AM",
      durationMins: Number(durationMins || 60),
      nextRunDate: nextRunDate ? new Date(nextRunDate) : new Date(Date.now() + 86400000),
      status: "ACTIVE",
    },
  });

  await dispatchNotification({
    userId: user.id,
    eventType: "ROUTINE_REMINDER",
    title: `Care Routine Scheduled for ${recipient.fullName}`,
    message: `${schedule.frequency} personal hygiene routine at ${schedule.timeSlot} (${schedule.durationMins} mins).`,
    channels: ["IN_APP"],
  });

  return NextResponse.json({ schedule }, { status: 201 });
}

export async function PATCH(req: Request) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { scheduleId, status, timeSlot, nextRunDate } = await req.json();
  const existing = await prisma.recurringSchedule.findUnique({ where: { id: scheduleId } });
  if (!existing || existing.customerId !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const updated = await prisma.recurringSchedule.update({
    where: { id: scheduleId },
    data: {
      status: status || undefined,
      timeSlot: timeSlot || undefined,
      nextRunDate: nextRunDate ? new Date(nextRunDate) : undefined,
    },
  });

  return NextResponse.json({ schedule: updated });
}
