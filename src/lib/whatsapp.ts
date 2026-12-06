export function getConfiguredWhatsAppNumber(): string | null {
  const raw = process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP || "";
  const digits = raw.replace(/\D/g, "");
  return digits.length >= 10 ? digits : null;
}

export function buildWhatsAppSupportUrl(params?: {
  bookingCode?: string;
  customText?: string;
}): string | null {
  const phone = getConfiguredWhatsAppNumber();
  if (!phone) return null;

  let message =
    params?.customText ||
    "Hello Care Saathi Support, I would like assistance with personal care services.";

  // Never include sensitive care, medical, or address details in pre-filled WhatsApp messages
  if (params?.bookingCode) {
    message = `Hello Care Saathi Support, I have an enquiry regarding booking reference ${params.bookingCode}.`;
  }

  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}
