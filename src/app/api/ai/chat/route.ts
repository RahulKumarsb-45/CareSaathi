import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  buildGroundedContext,
  detectLanguageFromText,
  generateGeminiTextReply,
} from "@/lib/gemini";

const EMERGENCY_KEYWORDS = [
  "chest pain",
  "heart attack",
  "not breathing",
  "unconscious",
  "bleeding heavily",
  "stroke",
  "ambulance",
  "emergency",
  "behosh",
  "saans",
];

const MEDICAL_KEYWORDS = [
  "diagnose",
  "prescription",
  "prescribe",
  "medicine",
  "tablet",
  "injection",
  "insulin",
  "wound dressing",
  "stitches",
  "physiotherapy",
  "dawai",
  "suii",
];

export async function POST(req: Request) {
  const user = await getSessionUser(req);
  const { message, mode = "ASSISTANT", lang = "en", history } = await req.json();
  const text = String(message || "").trim();

  if (!text) {
    return NextResponse.json({ error: "Message is required" }, { status: 400 });
  }

  const selectedLang: "en" | "hi" = lang === "hi" ? "hi" : "en";
  // When Hindi is explicitly selected, ALWAYS enforce Hindi ("hi") even for English queries
  const responseLang =
    selectedLang === "hi" ? "hi" : detectLanguageFromText(text, selectedLang);
  const locale = responseLang === "hi" ? "hi-IN" : "en-IN";
  const lower = text.toLowerCase();

  // 1. Immediate emergency safety guardrail
  if (EMERGENCY_KEYWORDS.some((kw) => lower.includes(kw))) {
    const reply =
      responseLang === "hi"
        ? "यह एक चिकित्सा या तत्काल सुरक्षा आपात स्थिति हो सकती है। Care Saathi एक गैर-चिकित्सीय सेवा है और आपातकालीन चिकित्सा प्रदान नहीं करता। कृपया तुरंत स्थानीय आपातकालीन सेवाओं (112 या एम्बुलेंस 108) या अपने नजदीकी अस्पताल से संपर्क करें।"
        : "This sounds like a potential medical or safety emergency. Care Saathi is a non-clinical personal hygiene service and does not provide emergency medical response. Please contact local emergency services (112 or Ambulance 108) or your nearest hospital immediately.";
    return NextResponse.json({
      reply,
      detectedLang: responseLang,
      locale,
      intent: "EMERGENCY_REDIRECT",
      provider: "safety-guardrail",
    });
  }

  // 2. Non-clinical boundary guardrail
  if (MEDICAL_KEYWORDS.some((kw) => lower.includes(kw))) {
    const reply =
      responseLang === "hi"
        ? "Care Saathi एक गैर-चिकित्सीय व्यक्तिगत स्वच्छता सहायता सेवा है। हमारे देखभालकर्ता दवाएं नहीं देते, इंजेक्शन नहीं लगाते, घाव की ड्रेसिंग नहीं करते और न ही मैं कोई चिकित्सकीय सलाह दे सकता हूँ। कृपया किसी योग्य डॉक्टर या नर्सिंग सेवा से संपर्क करें।"
        : "Care Saathi provides strictly non-clinical personal hygiene assistance. Our caregivers do not prescribe medicines, give injections, or perform clinical wound care, and I cannot provide medical advice. Please consult a qualified doctor or licensed healthcare provider.";
    return NextResponse.json({
      reply,
      detectedLang: responseLang,
      locale,
      intent: "NON_CLINICAL_BOUNDARY",
      provider: "safety-guardrail",
    });
  }

  // 3. Call Gemini API with real backend Prisma context
  try {
    const groundedContext = await buildGroundedContext(user?.id);
    const { reply, modelUsed } = await generateGeminiTextReply({
      message: text,
      lang: responseLang,
      mode: mode === "COMPANION" ? "COMPANION" : "ASSISTANT",
      groundedContext,
      history: Array.isArray(history) ? history : undefined,
    });

    return NextResponse.json({
      reply,
      detectedLang: responseLang,
      locale,
      intent: mode === "COMPANION" ? "COMPANION" : "GEMINI_ASSISTANT",
      provider: modelUsed,
    });
  } catch (err) {
    console.error("Gemini chat error (falling back to grounded backend):", err);

    const [services, cities] = await Promise.all([
      prisma.service.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
      prisma.city.findMany({ where: { isActive: true } }),
    ]);
    const activeCityNames = cities.map((c) => c.name).join(", ") || "Patna";

    if (lower.includes("price") || lower.includes("cost") || lower.includes("rate") || lower.includes("kitna")) {
      const svcList = services
        .map((s) => `${responseLang === "hi" ? s.nameHi : s.nameEn}: ₹${s.basePrice1Hr}/hr`)
        .join(", ");
      return NextResponse.json({
        reply:
          responseLang === "hi"
            ? `हमारी सेवा दरें: ${svcList}। आप Book Care पेज पर पूरा विवरण देख सकते हैं।`
            : `Our current personal hygiene services start at: ${svcList}. Full pricing is shown on the Book Care page.`,
        detectedLang: responseLang,
        locale,
        intent: "PRICING_FALLBACK",
        provider: "grounded-fallback",
      });
    }

    return NextResponse.json({
      reply:
        responseLang === "hi"
          ? `नमस्ते! मैं Care Saathi AI हूँ। अभी हमारी सेवाएं ${activeCityNames} में सक्रिय हैं। आप Book Care पेज से नहाने, बाथरूम और व्यक्तिगत स्वच्छता सहायता बुक कर सकते हैं।`
          : `Hello! I am Care Saathi AI. Our non-clinical personal hygiene services are active in ${activeCityNames}. You can book bathing, bathroom, and daily hygiene assistance on the Book Care page with UPI or Cash on Delivery.`,
      detectedLang: responseLang,
      locale,
      intent: "GENERAL_FALLBACK",
      provider: "grounded-fallback",
    });
  }
}
