import { NextResponse } from "next/server";
import { getSessionUser, hasRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { dispatchNotification } from "@/lib/notifications";

export async function GET(req: Request) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const isAdmin = hasRole(user.role, ["ADMIN", "OPS_MANAGER"]);
  const tickets = await prisma.supportTicket.findMany({
    where: isAdmin ? {} : { userId: user.id },
    include: { user: { select: { fullName: true, mobile: true } } },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ tickets });
}

export async function POST(req: Request) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { bookingId, category, subject, message } = await req.json();
  const ticket = await prisma.supportTicket.create({
    data: {
      userId: user.id,
      bookingId: bookingId || null,
      category: category || "GENERAL",
      subject: String(subject),
      message: String(message),
    },
  });

  return NextResponse.json({ ticket }, { status: 201 });
}

export async function PATCH(req: Request) {
  const user = await getSessionUser(req);
  if (!user || !hasRole(user.role, ["ADMIN", "OPS_MANAGER"])) {
    return NextResponse.json({ error: "Admin required" }, { status: 403 });
  }

  const { ticketId, status, adminReply } = await req.json();
  const ticket = await prisma.supportTicket.update({
    where: { id: ticketId },
    data: { status, adminReply },
  });

  await dispatchNotification({
    userId: ticket.userId,
    eventType: "SUPPORT_UPDATE",
    title: `Support Ticket Update: ${ticket.subject}`,
    message: adminReply || `Ticket status updated to ${status}.`,
    channels: ["IN_APP", "EMAIL"],
  });

  return NextResponse.json({ ticket });
}
