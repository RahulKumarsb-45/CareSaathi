import { prisma } from "./prisma";

export async function dispatchNotification(params: {
  userId: string;
  eventType: string;
  title: string;
  message: string;
  channels?: Array<"IN_APP" | "WHATSAPP" | "SMS" | "EMAIL">;
  isPromotional?: boolean;
}) {
  const channels = params.channels ?? ["IN_APP"];
  const user = await prisma.user.findUnique({
    where: { id: params.userId },
    select: { id: true, mobile: true, email: true, consentMarketing: true },
  });
  if (!user) return [];

  if (params.isPromotional && !user.consentMarketing) {
    return [];
  }

  const results = [];
  for (const channel of channels) {
    let deliveryStatus = "SENT";
    if (channel === "WHATSAPP") {
      deliveryStatus =
        process.env.WHATSAPP_API_URL && process.env.WHATSAPP_API_TOKEN
          ? "QUEUED"
          : "PROVIDER_NOT_CONFIGURED";
    } else if (channel === "SMS") {
      deliveryStatus =
        process.env.SMS_PROVIDER_URL && process.env.SMS_PROVIDER_KEY
          ? "QUEUED"
          : "PROVIDER_NOT_CONFIGURED";
    } else if (channel === "EMAIL") {
      deliveryStatus =
        process.env.SMTP_HOST && process.env.SMTP_USER && user.email
          ? "QUEUED"
          : "PROVIDER_NOT_CONFIGURED";
    }

    const n = await prisma.notification.create({
      data: {
        userId: user.id,
        channel,
        eventType: params.eventType,
        title: params.title,
        message: params.message,
        deliveryStatus,
      },
    });
    results.push(n);
  }
  return results;
}
