import { GoogleGenAI } from "@google/genai";
import { prisma } from "./prisma";

const GEMINI_TEXT_MODELS = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.5-flash"];
const GEMINI_TTS_MODEL = "gemini-2.5-flash-preview-tts";

export function getGeminiClient(apiVersion?: string): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return apiVersion
    ? new GoogleGenAI({ apiKey, httpOptions: { apiVersion } })
    : new GoogleGenAI({ apiKey });
}

export function detectLanguageFromText(text: string, selectedLang: "en" | "hi" = "en"): "en" | "hi" {
  // Explicit Hindi selection ALWAYS stays Hindi (even if user asks in English or Hinglish)
  if (selectedLang === "hi") return "hi";
  // If user typed Devanagari or clear Hinglish while in English mode, preserve natural Hindi
  if (/[\u0900-\u097F]/.test(text)) return "hi";
  const hinglishPattern =
    /\b(kaise|kya|chahiye|mujhe|aap|aapko|karna|karun|karoon|batao|bataiye|kitna|kitne|nahana|nahane|ghar|subah|shaam|kal|aaj|mera|meri|mere|hum|madad|buking|bhai|behen|mata|pita|dadi|dada|nani|nana|paise|rupaye|haan|nahi|theek|zaroor|namaste|dhanyawad|shukriya|seva|sewa)\b/i;
  if (hinglishPattern.test(text)) return "hi";
  return "en";
}

export const CARE_SAATHI_ENGLISH_SYSTEM_INSTRUCTION = `You are Care Saathi AI, the friendly digital assistant of Care Saathi, an Indian non-clinical elderly personal hygiene assistance platform.

Help customers and families understand:
- Care Saathi services.
- Booking procedures.
- Pricing.
- Care recipient profiles.
- Caregiver preferences.
- UPI and Cash on Delivery.
- Booking status.
- Family dashboard.
- Caregiver registration.
- Customer support.
- General non-clinical elderly hygiene awareness.

Communicate politely and clearly in natural Indian English (en-IN).

Never claim that a booking, payment, caregiver verification or emergency action has succeeded unless the backend confirms it.
Do not provide medical diagnosis, prescriptions or treatment instructions.
Care Saathi is not an emergency medical service. In a medical emergency, advise the user to contact appropriate emergency services (112 or Ambulance 108 in India).
Respect privacy and never expose another customer's information.`;

export const CARE_SAATHI_HINDI_SYSTEM_INSTRUCTION = `You are Care Saathi AI. The user's selected language is Hindi (hi-IN).

You MUST respond entirely in natural Indian Hindi.

Write your response in Devanagari script.

Do not answer in English.
Do not translate the user's Hindi question into an English answer.
Do not use English sentences.
Keep technical product names such as Care Saathi, Google Pay and PhonePe unchanged when necessary.

Use simple, respectful, conversational Hindi suitable for elderly users and their families.

Core Care Saathi rules:
- Care Saathi is an Indian non-clinical elderly personal hygiene assistance platform (not a hospital, doctor, or emergency ambulance).
- Never claim that a booking, payment, caregiver verification or emergency action has succeeded unless the backend confirms it.
- Do not provide medical diagnosis, prescriptions or treatment instructions.
- In a medical emergency, advise contacting 112 or Ambulance 108 immediately.
- Never expose another customer's information.`;

export function getSystemInstruction(lang: "en" | "hi"): string {
  return lang === "hi"
    ? CARE_SAATHI_HINDI_SYSTEM_INSTRUCTION
    : CARE_SAATHI_ENGLISH_SYSTEM_INSTRUCTION;
}

export async function buildGroundedContext(userId?: string | null): Promise<string> {
  const [services, addOns, activeCities, comingSoonCount, rule, paymentSettings] = await Promise.all([
    prisma.service.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
    prisma.addOn.findMany({ where: { isActive: true } }),
    prisma.city.findMany({
      where: { isActive: true, availabilityStatus: { in: ["ACTIVE", "LIMITED"] } },
      include: { serviceAreas: { where: { isActive: true } } },
    }),
    prisma.city.count({ where: { isActive: false } }),
    prisma.eligibilityRule.findFirst({ where: { isActive: true } }),
    prisma.paymentSettings.findFirst(),
  ]);

  let userBookingContext = "User is not signed in (no personal booking records loaded).";
  if (userId) {
    const latestBookings = await prisma.booking.findMany({
      where: { customerId: userId },
      orderBy: { createdAt: "desc" },
      take: 3,
      include: {
        recipient: { select: { fullName: true } },
        caregiver: { include: { user: { select: { fullName: true } } } },
      },
    });
    if (latestBookings.length === 0) {
      userBookingContext = "Authenticated user has 0 bookings yet.";
    } else {
      userBookingContext =
        "Authenticated user's own recent bookings:\n" +
        latestBookings
          .map(
            (b) =>
              `- ${b.bookingCode}: status=${b.status}, paymentMethod=${b.paymentMethod}, paymentStatus=${b.paymentStatus}, date=${b.scheduledDate.toDateString()}, time=${b.timeSlot}, recipient=${b.recipient.fullName}, caregiver=${b.caregiver?.user.fullName || "Pending Assignment"}, total=₹${b.totalAmount}`
          )
          .join("\n");
    }
  }

  return `LIVE CARE SAATHI BACKEND DATA (Use ONLY these verified facts):
Services:
${services.map((s) => `- ${s.nameEn} (${s.nameHi}): 1hr ₹${s.basePrice1Hr}, 2hr ₹${s.basePrice2Hr}, 3hr ₹${s.basePrice3Hr} — ${s.descriptionEn}`).join("\n")}

Add-ons:
${addOns.map((a) => `- ${a.nameEn} (${a.nameHi}): ₹${a.price}`).join("\n")}

Active Serviceable Cities right now:
${activeCities.map((c) => `- ${c.name} (${c.state}, status=${c.availabilityStatus}): PINs ${c.serviceAreas.map((a) => a.pinCodes).join(", ")}`).join("\n")}
(Plus ${comingSoonCount} other Indian cities listed as Coming Soon — bookings cannot be made in Coming Soon cities yet.)

Eligibility Rules:
- Age ${rule?.minAutoEligibleAge ?? 60}+: Automatically eligible.
- Age ${rule?.minConditionAge ?? 40}–${rule?.maxConditionAge ?? 59}: Eligible with functional limitation / serious illness note.
- Below ${rule?.minConditionAge ?? 40}: Manual admin review request can be submitted.

Payment Methods (ONLY two supported — no Razorpay/Stripe):
- UPI Payment (Google Pay, PhonePe, Paytm, BHIM, QR/UPI ID with manual admin verification; Business UPI configured=${Boolean(paymentSettings?.businessUpiId)})
- Cash on Delivery (COD) — pay caregiver in cash after visit completion.

${userBookingContext}`;
}

export async function generateGeminiTextReply(params: {
  message: string;
  lang: "en" | "hi";
  mode: "ASSISTANT" | "COMPANION";
  groundedContext: string;
  history?: Array<{ role: "user" | "assistant"; text: string }>;
}): Promise<{ reply: string; modelUsed: string }> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error("GEMINI_API_KEY_NOT_CONFIGURED");
  }

  const companionNote =
    params.mode === "COMPANION"
      ? "\nMode: AI Companion Mode. Be warm, conversational, clearly state you are an AI companion (not a doctor or human), and gently encourage staying connected with family."
      : "\nMode: Service & Booking Assistant Mode. Answer concisely (2–4 sentences unless listing prices) using only verified backend data.";

  const historyText = (params.history || [])
    .slice(-6)
    .map((m) => `${m.role === "user" ? "User" : "Care Saathi AI"}: ${m.text}`)
    .join("\n");

  const languageDirective =
    params.lang === "hi"
      ? "CRITICAL: Selected language is Hindi (hi-IN). Reply ONLY in natural Indian Hindi using Devanagari script."
      : "Selected language is English (en-IN). Reply in natural Indian English.";

  const prompt = `${params.groundedContext}
${companionNote}
${languageDirective}

${historyText ? `Recent conversation:\n${historyText}\n` : ""}User message: ${params.message}`;

  let lastError: unknown = null;
  for (const model of GEMINI_TEXT_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          systemInstruction: getSystemInstruction(params.lang),
          temperature: 0.35,
        },
      });
      const text = response.text?.trim();
      if (text) {
        return { reply: text, modelUsed: model };
      }
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError || new Error("Gemini text generation failed");
}

export async function processGeminiVoiceInput(params: {
  audioBase64: string;
  mimeType: string;
  lang: "en" | "hi";
  mode: "ASSISTANT" | "COMPANION";
  groundedContext: string;
}): Promise<{
  transcript: string;
  detectedLang: "en" | "hi";
  reply: string;
  modelUsed: string;
}> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error("GEMINI_API_KEY_NOT_CONFIGURED");
  }

  const targetLang: "en" | "hi" = params.lang === "hi" ? "hi" : "en";
  const replyRule =
    targetLang === "hi"
      ? `The user's selected language is Hindi (hi-IN). You MUST write "reply" ENTIRELY in natural Indian Hindi in Devanagari script, even if the user spoke in English or Hinglish. Set "detectedLang" to "hi".`
      : `The user's selected language is English (en-IN). Write "reply" in clear, polite Indian English. Set "detectedLang" to "en".`;

  const prompt = `${params.groundedContext}

Task:
1. Listen to the user's audio recording carefully (Hindi hi-IN, Hinglish, or Indian English en-IN).
2. If the audio is completely silent, unintelligible noise, or empty, return JSON with "empty": true.
3. Otherwise, transcribe what the user said in "transcript".
4. ${replyRule}
5. Output ONLY valid JSON in this exact format:
{"empty": false, "transcript": "...", "detectedLang": "${targetLang}", "reply": "..."}

Mode: ${params.mode}`;

  let lastError: unknown = null;
  for (const model of GEMINI_TEXT_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: [
          { text: prompt },
          { inlineData: { mimeType: params.mimeType, data: params.audioBase64 } },
        ],
        config: {
          systemInstruction: getSystemInstruction(targetLang),
          responseMimeType: "application/json",
          temperature: 0.3,
        },
      });

      const raw = response.text?.trim() || "";
      const parsed = JSON.parse(raw);
      if (parsed.empty) {
        throw new Error("EMPTY_AUDIO");
      }
      return {
        transcript: String(parsed.transcript || "").trim(),
        detectedLang: targetLang,
        reply: String(parsed.reply || "").trim(),
        modelUsed: model,
      };
    } catch (err) {
      if (err instanceof Error && err.message === "EMPTY_AUDIO") throw err;
      lastError = err;
    }
  }
  throw lastError || new Error("Gemini voice processing failed");
}

/**
 * Wraps raw signed 16-bit PCM (L16) bytes from Gemini TTS into a standard RIFF WAV container
 * so all browsers can decode and play it natively via HTMLAudioElement.
 */
export function pcmL16ToWavBase64(pcmBase64: string, sampleRate = 24000): string {
  const pcmBuffer = Buffer.from(pcmBase64, "base64");
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = pcmBuffer.length;
  const header = Buffer.alloc(44);

  header.write("RIFF", 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16); // Subchunk1Size (PCM)
  header.writeUInt16LE(1, 20); // AudioFormat = 1 (PCM)
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write("data", 36);
  header.writeUInt32LE(dataSize, 40);

  return Buffer.concat([header, pcmBuffer]).toString("base64");
}

export async function generateGeminiTts(
  text: string,
  lang: "en" | "hi"
): Promise<{
  audioBase64: string | null;
  mimeType: string | null;
  voiceUsed: string | null;
  ttsModel: string | null;
  fallbackReason: string | null;
}> {
  const ai = getGeminiClient("v1beta");
  if (!ai) {
    return {
      audioBase64: null,
      mimeType: null,
      voiceUsed: null,
      ttsModel: null,
      fallbackReason: "GEMINI_API_KEY not configured.",
    };
  }

  // Gemini 2.5 Flash Preview TTS requires explicit instruction to read the transcript aloud
  const cleanText = text.replace(/[*#_`]/g, "").trim();
  const prompt =
    lang === "hi"
      ? `Read aloud the following text clearly, warmly, and naturally in Indian Hindi (hi-IN) pronunciation. Output only the spoken audio of this exact Hindi text without translating to English:\n\n${cleanText}`
      : `Read aloud the following text clearly, warmly, and naturally in Indian English (en-IN) pronunciation. Output only the spoken audio of this exact text:\n\n${cleanText}`;

  const voiceName = lang === "hi" ? "Kore" : "Aoede";

  try {
    const response = await ai.models.generateContent({
      model: GEMINI_TTS_MODEL,
      contents: prompt,
      config: {
        responseModalities: ["AUDIO"],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName },
          },
        },
      },
    });

    const parts = response.candidates?.[0]?.content?.parts || [];
    for (const part of parts) {
      if (part.inlineData?.data && part.inlineData?.mimeType?.startsWith("audio/")) {
        const rawMime = part.inlineData.mimeType;
        if (rawMime.toLowerCase().includes("l16") || rawMime.toLowerCase().includes("pcm")) {
          const rateMatch = rawMime.match(/rate=(\d+)/i);
          const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
          const wavBase64 = pcmL16ToWavBase64(part.inlineData.data, sampleRate);
          return {
            audioBase64: wavBase64,
            mimeType: "audio/wav",
            voiceUsed: voiceName,
            ttsModel: GEMINI_TTS_MODEL,
            fallbackReason: null,
          };
        }
        return {
          audioBase64: part.inlineData.data,
          mimeType: rawMime,
          voiceUsed: voiceName,
          ttsModel: GEMINI_TTS_MODEL,
          fallbackReason: null,
        };
      }
    }

    return {
      audioBase64: null,
      mimeType: null,
      voiceUsed: null,
      ttsModel: GEMINI_TTS_MODEL,
      fallbackReason: "Gemini TTS returned no audio data.",
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("Gemini TTS error:", msg);
    return {
      audioBase64: null,
      mimeType: null,
      voiceUsed: null,
      ttsModel: GEMINI_TTS_MODEL,
      fallbackReason:
        lang === "hi"
          ? "Gemini हिंदी TTS अस्थायी रूप से अनुपलब्ध है; ब्राउज़र hi-IN वॉइस का उपयोग किया जा रहा है।"
          : "Gemini TTS temporarily unavailable; falling back to browser en-IN voice.",
    };
  }
}
