import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import {
  buildGroundedContext,
  detectLanguageFromText,
  generateGeminiTextReply,
  generateGeminiTts,
  processGeminiVoiceInput,
} from "@/lib/gemini";

export async function POST(req: Request) {
  const user = await getSessionUser(req);

  try {
    const contentType = req.headers.get("content-type") || "";
    let audioBase64 = "";
    let mimeType = "audio/webm";
    let transcriptHint = "";
    let selectedLang: "en" | "hi" = "en";
    let mode: "ASSISTANT" | "COMPANION" = "ASSISTANT";

    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      const file = form.get("audio") as File | null;
      transcriptHint = String(form.get("transcriptHint") || "").trim();
      selectedLang = form.get("lang") === "hi" ? "hi" : "en";
      mode = form.get("mode") === "COMPANION" ? "COMPANION" : "ASSISTANT";

      if (file && file.size > 0) {
        if (file.size > 6 * 1024 * 1024) {
          return NextResponse.json(
            {
              error:
                selectedLang === "hi"
                  ? "ऑडियो रिकॉर्डिंग बहुत लंबी है। कृपया 1 मिनट से कम बोलें।"
                  : "Audio recording is too long. Please keep voice messages under 1 minute.",
            },
            { status: 400 }
          );
        }
        const buf = Buffer.from(await file.arrayBuffer());
        audioBase64 = buf.toString("base64");
        mimeType = file.type || "audio/webm";
      }
    } else {
      const body = await req.json();
      audioBase64 = String(body.audioBase64 || "");
      mimeType = String(body.mimeType || "audio/webm");
      transcriptHint = String(body.transcriptHint || "").trim();
      selectedLang = body.lang === "hi" ? "hi" : "en";
      mode = body.mode === "COMPANION" ? "COMPANION" : "ASSISTANT";
    }

    if (!audioBase64 && !transcriptHint) {
      return NextResponse.json(
        {
          error:
            selectedLang === "hi"
              ? "कोई आवाज़ रिकॉर्ड नहीं हुई। कृपया बोलना शुरू करें बटन दबाकर स्पष्ट बोलें।"
              : "No audio was captured. Please tap Start Speaking and speak clearly.",
          code: "EMPTY_AUDIO",
        },
        { status: 400 }
      );
    }

    const groundedContext = await buildGroundedContext(user?.id);
    let transcript = transcriptHint;
    // Enforce selectedLang === "hi" -> strictly Hindi response & Hindi audio
    let responseLang: "en" | "hi" = selectedLang;
    let reply = "";
    let modelUsed = "";

    if (audioBase64) {
      try {
        const voiceRes = await processGeminiVoiceInput({
          audioBase64,
          mimeType,
          lang: selectedLang,
          mode,
          groundedContext,
        });
        transcript = voiceRes.transcript || transcriptHint;
        responseLang = selectedLang === "hi" ? "hi" : voiceRes.detectedLang;
        reply = voiceRes.reply;
        modelUsed = voiceRes.modelUsed;
      } catch (err) {
        if (err instanceof Error && err.message === "EMPTY_AUDIO" && !transcriptHint) {
          return NextResponse.json(
            {
              error:
                selectedLang === "hi"
                  ? "ऑडियो खाली था या सुनाई नहीं दिया। कृपया फिर से बोलें।"
                  : "The voice recording was empty or unclear. Please try speaking again.",
              code: "EMPTY_AUDIO",
            },
            { status: 400 }
          );
        }
        if (transcriptHint) {
          responseLang =
            selectedLang === "hi" ? "hi" : detectLanguageFromText(transcriptHint, selectedLang);
          const textRes = await generateGeminiTextReply({
            message: transcriptHint,
            lang: responseLang,
            mode,
            groundedContext,
          });
          transcript = transcriptHint;
          reply = textRes.reply;
          modelUsed = textRes.modelUsed;
        } else {
          throw err;
        }
      }
    } else if (transcriptHint) {
      responseLang =
        selectedLang === "hi" ? "hi" : detectLanguageFromText(transcriptHint, selectedLang);
      const textRes = await generateGeminiTextReply({
        message: transcriptHint,
        lang: responseLang,
        mode,
        groundedContext,
      });
      transcript = transcriptHint;
      reply = textRes.reply;
      modelUsed = textRes.modelUsed;
    }

    const locale = responseLang === "hi" ? "hi-IN" : "en-IN";
    const tts = await generateGeminiTts(reply, responseLang);

    return NextResponse.json({
      transcript,
      reply,
      detectedLang: responseLang,
      locale,
      provider: modelUsed,
      ttsModel: tts.ttsModel,
      voiceUsed: tts.voiceUsed,
      audioBase64: tts.audioBase64,
      audioMimeType: tts.mimeType,
      useBrowserTts: !tts.audioBase64,
      ttsFallbackReason: tts.fallbackReason,
    });
  } catch (err) {
    console.error("Voice AI error:", err);
    return NextResponse.json(
      {
        error: "Unable to process voice request right now. Please try again or switch to Text Chat.",
      },
      { status: 500 }
    );
  }
}
