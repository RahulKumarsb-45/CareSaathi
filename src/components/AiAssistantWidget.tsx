"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  MessageCircle,
  Mic,
  Square,
  Volume2,
  Pause,
  Play,
  RotateCcw,
  X,
  Send,
  Sparkles,
  Keyboard,
  AlertCircle,
} from "lucide-react";
import { useApp } from "./AppProvider";

interface ChatMsg {
  role: "user" | "assistant";
  text: string;
  locale?: "en-IN" | "hi-IN";
  audioBase64?: string | null;
  audioMimeType?: string | null;
}

type InteractionMode = "TEXT" | "VOICE";
type AssistantRole = "ASSISTANT" | "COMPANION";
type PlaybackState = "IDLE" | "PLAYING" | "PAUSED";

function getGreeting(lang: "en" | "hi"): ChatMsg {
  return {
    role: "assistant",
    text:
      lang === "hi"
        ? "नमस्ते! मैं केयर साथी एआई हूँ (मैं एक डिजिटल सहायक हूँ, डॉक्टर नहीं)। टेक्स्ट या वॉइस मोड चुनकर सेवाओं, कीमतों और बुकिंग के बारे में पूछें।"
        : "Hello! I am Care Saathi AI (an AI assistant, not a doctor). Choose Text Chat or Voice Chat to ask about services, pricing, or booking.",
    locale: lang === "hi" ? "hi-IN" : "en-IN",
  };
}

export function AiAssistantWidget() {
  const { lang: appLang, setLang } = useApp();
  const aiLang: "en" | "hi" = appLang === "hi" ? "hi" : "en";

  const [open, setOpen] = useState(false);
  const [interactionMode, setInteractionMode] = useState<InteractionMode>("TEXT");
  const [assistantRole, setAssistantRole] = useState<AssistantRole>("ASSISTANT");

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Voice recording & playback state (ONLY used in VOICE mode)
  const [recording, setRecording] = useState(false);
  const [playbackState, setPlaybackState] = useState<PlaybackState>("IDLE");
  const [ttsNotice, setTtsNotice] = useState<string | null>(null);

  const [messages, setMessages] = useState<ChatMsg[]>(() => [getGreeting(aiLang)]);

  const interactionModeRef = useRef<InteractionMode>(interactionMode);
  interactionModeRef.current = interactionMode;

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const speechRecRef = useRef<any>(null);
  const transcriptHintRef = useRef<string>("");
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const lastVoiceMsgRef = useRef<ChatMsg | null>(null);

  // Sync initial greeting if user hasn't started chatting yet and persisted preference loads
  useEffect(() => {
    setMessages((prev) => {
      if (prev.length === 1 && prev[0].role === "assistant") {
        return [getGreeting(aiLang)];
      }
      return prev;
    });
  }, [aiLang]);

  const stopAllAudio = () => {
    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current.currentTime = 0;
      audioElRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setPlaybackState("IDLE");
  };

  const stopRecordingTracks = () => {
    if (speechRecRef.current) {
      try {
        speechRecRef.current.abort();
      } catch {
        // ignore
      }
      speechRecRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  const cancelVoiceActivity = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      try {
        mediaRecorderRef.current.onstop = null;
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    mediaRecorderRef.current = null;
    stopRecordingTracks();
    setRecording(false);
    stopAllAudio();
  };

  useEffect(() => {
    return () => {
      cancelVoiceActivity();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const switchInteractionMode = (next: InteractionMode) => {
    cancelVoiceActivity();
    setErrorMsg(null);
    setTtsNotice(null);
    setInteractionMode(next);
  };

  const handleSelectLanguage = (nextLang: "en" | "hi") => {
    stopAllAudio();
    setErrorMsg(null);
    setTtsNotice(null);
    setLang(nextLang);
  };

  const closeWidget = () => {
    cancelVoiceActivity();
    setOpen(false);
  };

  // Decode base64 WAV/audio safely into an Object URL and play ONLY in Voice Mode
  const playVoiceResponse = (msg: ChatMsg) => {
    if (interactionModeRef.current !== "VOICE") return;
    stopAllAudio();
    setTtsNotice(null);

    const targetLocale: "en-IN" | "hi-IN" =
      msg.locale || (aiLang === "hi" ? "hi-IN" : "en-IN");

    if (msg.audioBase64 && msg.audioMimeType) {
      try {
        const binary = atob(msg.audioBase64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
          bytes[i] = binary.charCodeAt(i);
        }
        const blob = new Blob([bytes], { type: msg.audioMimeType });
        const url = URL.createObjectURL(blob);
        audioUrlRef.current = url;

        const audio = new Audio(url);
        audioElRef.current = audio;
        audio.onended = () => setPlaybackState("IDLE");
        audio.onerror = () => {
          setPlaybackState("IDLE");
          speakWithBrowserTts(msg.text, targetLocale);
        };
        setPlaybackState("PLAYING");
        audio.play().catch(() => {
          setPlaybackState("IDLE");
          speakWithBrowserTts(msg.text, targetLocale);
        });
        return;
      } catch {
        // fallback below
      }
    }

    speakWithBrowserTts(msg.text, targetLocale);
  };

  const speakWithBrowserTts = (text: string, locale: "en-IN" | "hi-IN") => {
    if (interactionModeRef.current !== "VOICE") return;
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setTtsNotice(
        locale === "hi-IN"
          ? "इस ब्राउज़र में वॉइस प्लेबैक उपलब्ध नहीं है। कृपया स्क्रीन पर हिंदी उत्तर पढ़ें।"
          : "Voice playback is not supported in this browser. Please read the answer on screen."
      );
      return;
    }

    window.speechSynthesis.cancel();
    const attemptSpeak = () => {
      const voices = window.speechSynthesis.getVoices();
      const targetPrefix = locale === "hi-IN" ? "hi" : "en";
      const matchedVoice =
        voices.find((v) => v.lang.toLowerCase() === locale.toLowerCase()) ||
        voices.find((v) => v.lang.toLowerCase().startsWith(targetPrefix));

      // NEVER silently fall back to an English voice for Hindi text
      if (locale === "hi-IN" && !matchedVoice) {
        setTtsNotice(
          "Gemini TTS अस्थायी रूप से अनुपलब्ध है और आपके ब्राउज़र में हिंदी (hi-IN) वॉइस इंस्टॉल नहीं है, इसलिए अंग्रेजी आवाज़ नहीं चलाई गई।"
        );
        setPlaybackState("IDLE");
        return;
      }

      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = locale;
      utter.rate = 0.96;
      if (matchedVoice) utter.voice = matchedVoice;
      utter.onstart = () => setPlaybackState("PLAYING");
      utter.onend = () => setPlaybackState("IDLE");
      utter.onerror = () => {
        setPlaybackState("IDLE");
        setTtsNotice(
          locale === "hi-IN"
            ? "हिंदी वॉइस प्लेबैक में त्रुटि आई। कृपया Replay दबाएं या टेक्स्ट पढ़ें।"
            : "Audio playback encountered an error. Tap Replay or read the response above."
        );
      };
      setPlaybackState("PLAYING");
      window.speechSynthesis.speak(utter);
    };

    if (window.speechSynthesis.getVoices().length === 0) {
      const onVoices = () => {
        window.speechSynthesis.removeEventListener("voiceschanged", onVoices);
        attemptSpeak();
      };
      window.speechSynthesis.addEventListener("voiceschanged", onVoices);
      setTimeout(() => {
        window.speechSynthesis.removeEventListener("voiceschanged", onVoices);
        if (interactionModeRef.current === "VOICE") attemptSpeak();
      }, 400);
    } else {
      attemptSpeak();
    }
  };

  const pauseAudio = () => {
    if (audioElRef.current) {
      audioElRef.current.pause();
      setPlaybackState("PAUSED");
    } else if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.pause();
      setPlaybackState("PAUSED");
    }
  };

  const resumeAudio = () => {
    if (audioElRef.current) {
      audioElRef.current.play().catch(() => {});
      setPlaybackState("PLAYING");
    } else if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.resume();
      setPlaybackState("PLAYING");
    }
  };

  // MODE A: TEXT CHAT (Strictly NO audio, NO speechSynthesis, NO microphone)
  const sendTextMessage = async () => {
    const content = input.trim();
    if (!content || loading) return;
    stopAllAudio();
    setErrorMsg(null);
    const updatedHistory = [...messages, { role: "user" as const, text: content }];
    setMessages(updatedHistory);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: content,
          mode: assistantRole,
          lang: aiLang,
          history: updatedHistory.slice(-6),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Unable to get a response.");
        return;
      }
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: data.reply,
          locale: data.locale || (aiLang === "hi" ? "hi-IN" : "en-IN"),
        },
      ]);
    } catch {
      setErrorMsg(
        aiLang === "hi"
          ? "नेटवर्क समस्या। कृपया दोबारा प्रयास करें।"
          : "Network interruption. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  // MODE B: VOICE CHAT
  const startSpeaking = async () => {
    if (recording || loading) return;
    stopAllAudio();
    setErrorMsg(null);
    setTtsNotice(null);
    transcriptHintRef.current = "";

    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setErrorMsg(
        aiLang === "hi"
          ? "इस ब्राउज़र में माइक्रोफ़ोन उपलब्ध नहीं है। कृपया Text Chat का उपयोग करें।"
          : "Microphone access is unavailable in this browser. Please switch to Text Chat."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const preferredMime = MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : MediaRecorder.isTypeSupported("audio/mp4")
          ? "audio/mp4"
          : "";
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        stopRecordingTracks();
        setRecording(false);
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        const hint = transcriptHintRef.current.trim();

        if (blob.size < 400 && !hint) {
          setErrorMsg(
            aiLang === "hi"
              ? "कोई आवाज़ रिकॉर्ड नहीं हुई। कृपया Start Speaking दबाकर स्पष्ट बोलें।"
              : "Empty voice recording detected. Please tap Start Speaking and speak clearly."
          );
          return;
        }

        await submitVoiceBlob(blob, hint);
      };

      const SpeechRec =
        (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
          .SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;
      if (SpeechRec) {
        try {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const sr = new (SpeechRec as any)();
          sr.lang = aiLang === "hi" ? "hi-IN" : "en-IN";
          sr.interimResults = false;
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          sr.onresult = (ev: any) => {
            transcriptHintRef.current = ev.results?.[0]?.[0]?.transcript || "";
          };
          sr.onerror = () => {};
          speechRecRef.current = sr;
          sr.start();
        } catch {
          // Gemini audio input handles transcription directly
        }
      }

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch (err) {
      stopRecordingTracks();
      setRecording(false);
      const name = err instanceof Error ? err.name : "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        setErrorMsg(
          aiLang === "hi"
            ? "माइक्रोफ़ोन की अनुमति अस्वीकार कर दी गई है। कृपया अनुमति दें या Text Chat उपयोग करें।"
            : "Microphone permission was denied. Please allow microphone access or switch to Text Chat."
        );
      } else {
        setErrorMsg(
          aiLang === "hi"
            ? "माइक्रोफ़ोन शुरू नहीं हो सका। कृपया Text Chat का उपयोग करें।"
            : "Microphone unavailable. Please check your device or use Text Chat."
        );
      }
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    } else {
      stopRecordingTracks();
      setRecording(false);
    }
  };

  const submitVoiceBlob = async (blob: Blob, transcriptHint: string) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const formData = new FormData();
      formData.append("audio", blob, "voice-query.webm");
      if (transcriptHint) formData.append("transcriptHint", transcriptHint);
      formData.append("lang", aiLang);
      formData.append("mode", assistantRole);

      const res = await fetch("/api/ai/voice", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Voice processing failed.");
        return;
      }

      const userBubble: ChatMsg = {
        role: "user",
        text: data.transcript || transcriptHint || (aiLang === "hi" ? "🎙️ वॉइस प्रश्न" : "🎙️ Voice query"),
      };
      const assistantBubble: ChatMsg = {
        role: "assistant",
        text: data.reply,
        locale: data.locale || (aiLang === "hi" ? "hi-IN" : "en-IN"),
        audioBase64: data.audioBase64,
        audioMimeType: data.audioMimeType,
      };
      lastVoiceMsgRef.current = assistantBubble;
      setMessages((prev) => [...prev, userBubble, assistantBubble]);

      if (interactionModeRef.current === "VOICE") {
        if (data.ttsFallbackReason && !data.audioBase64) {
          setTtsNotice(data.ttsFallbackReason);
        }
        playVoiceResponse(assistantBubble);
      }
    } catch {
      setErrorMsg(
        aiLang === "hi"
          ? "नेटवर्क समस्या के कारण वॉइस संदेश नहीं भेजा जा सका।"
          : "Network error while sending voice message. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const lastAssistantVoiceMsg =
    lastVoiceMsgRef.current ||
    [...messages].reverse().find((m) => m.role === "assistant") ||
    null;

  return (
    <div className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-50">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex items-center gap-2 rounded-full bg-[#0F625D] px-5 py-3.5 text-sm font-semibold text-white shadow-xl transition hover:bg-[#084C48]"
          aria-label="Open Care Saathi AI Assistant"
        >
          <MessageCircle className="h-5 w-5" />
          <span>{aiLang === "hi" ? "केयर साथी AI" : "Care Saathi AI"}</span>
        </button>
      ) : (
        <div className="flex h-[560px] w-[370px] max-w-[94vw] flex-col overflow-hidden rounded-2xl border border-[#E7E1D9] bg-white shadow-2xl">
          {/* Header */}
          <div className="flex items-center justify-between bg-[#0F625D] px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <div className="text-sm font-bold leading-tight">Care Saathi AI</div>
                <p className="text-[11px] text-white/80">
                  {aiLang === "hi" ? "गैर-चिकित्सीय सहायक • डॉक्टर नहीं" : "Non-clinical Assistant • Not a doctor"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={closeWidget}
              className="rounded-lg p-1.5 hover:bg-white/15"
              aria-label="Close assistant"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Primary Toggle: [ Text Chat ] [ Voice Chat ] + Persistent Language (HI / EN Only) */}
          <div className="flex items-center justify-between gap-2 border-b border-[#E7E1D9] bg-[#FAF8F5] px-3 py-2">
            <div className="flex flex-1 rounded-xl border border-[#E7E1D9] bg-white p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => switchInteractionMode("TEXT")}
                className={`flex flex-1 items-center justify-center gap-1 rounded-lg py-1.5 transition ${
                  interactionMode === "TEXT" ? "bg-[#0F625D] text-white" : "text-[#64736F]"
                }`}
              >
                <Keyboard className="h-3.5 w-3.5" /> Text Chat
              </button>
              <button
                type="button"
                onClick={() => switchInteractionMode("VOICE")}
                className={`flex flex-1 items-center justify-center gap-1 rounded-lg py-1.5 transition ${
                  interactionMode === "VOICE" ? "bg-[#0F625D] text-white" : "text-[#64736F]"
                }`}
              >
                <Mic className="h-3.5 w-3.5" /> Voice Chat
              </button>
            </div>

            {/* Strictly Hindi (hi-IN) & English (en-IN) only */}
            <div className="flex rounded-xl border border-[#E7E1D9] bg-white p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => handleSelectLanguage("en")}
                className={`rounded-lg px-2 py-1.5 ${aiLang === "en" ? "bg-[#E7F2EF] text-[#0F625D]" : "text-[#64736F]"}`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => handleSelectLanguage("hi")}
                className={`rounded-lg px-2 py-1.5 ${aiLang === "hi" ? "bg-[#E7F2EF] text-[#0F625D]" : "text-[#64736F]"}`}
              >
                हिंदी
              </button>
            </div>
          </div>

          {/* Role Sub-Toggle */}
          <div className="flex items-center justify-between border-b border-[#E7E1D9] bg-white px-3 py-1.5 text-[11px]">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setAssistantRole("ASSISTANT")}
                className={`font-semibold ${assistantRole === "ASSISTANT" ? "text-[#0F625D] underline" : "text-[#64736F]"}`}
              >
                Service &amp; Booking
              </button>
              <span className="text-[#E7E1D9]">|</span>
              <button
                type="button"
                onClick={() => setAssistantRole("COMPANION")}
                className={`font-semibold ${assistantRole === "COMPANION" ? "text-[#C26D3D] underline" : "text-[#64736F]"}`}
              >
                Companion Mode
              </button>
            </div>
            <span className="font-semibold text-[#0F625D]">
              {interactionMode === "TEXT"
                ? aiLang === "hi"
                  ? "Text • हिंदी"
                  : "Text • EN"
                : aiLang === "hi"
                  ? "Voice • hi-IN"
                  : "Voice • en-IN"}
            </span>
          </div>

          {/* Chat History */}
          <div className="flex-1 space-y-3 overflow-y-auto p-3.5 text-sm">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`max-w-[86%] rounded-2xl px-3.5 py-2.5 leading-relaxed ${
                  m.role === "user"
                    ? "ml-auto bg-[#0F625D] text-white"
                    : "border border-[#E7E1D9] bg-[#FAF8F5] text-[#1D2927]"
                }`}
              >
                {m.text}
              </div>
            ))}

            {recording && (
              <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-800">
                <span className="h-2.5 w-2.5 animate-ping rounded-full bg-red-600" />
                <span>{aiLang === "hi" ? "सुन रहा हूँ... हिंदी में बोलें" : "Listening... Speak clearly"}</span>
              </div>
            )}

            {loading && (
              <div className="text-xs font-medium text-[#64736F]">
                {aiLang === "hi" ? "Care Saathi AI हिंदी उत्तर तैयार कर रहा है..." : "Processing with Care Saathi AI..."}
              </div>
            )}

            {errorMsg && (
              <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-2.5 text-xs text-red-800">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {ttsNotice && interactionMode === "VOICE" && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-900">
                {ttsNotice}
              </div>
            )}
          </div>

          {/* Bottom Controls: Strictly Separated by Active Mode */}
          {interactionMode === "TEXT" ? (
            <div className="border-t border-[#E7E1D9] bg-white p-3">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && sendTextMessage()}
                  placeholder={aiLang === "hi" ? "अपना सवाल हिंदी में लिखें..." : "Type your question here..."}
                  aria-label="Type message to Care Saathi AI"
                  className="flex-1 rounded-xl border border-[#E7E1D9] px-3.5 py-2.5 text-sm focus:border-[#0F625D] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={sendTextMessage}
                  disabled={loading || !input.trim()}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0F625D] text-white transition hover:bg-[#084C48] disabled:opacity-50"
                  aria-label="Send message"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
            </div>
          ) : (
            <div className="border-t border-[#E7E1D9] bg-[#FAF8F5] p-3 space-y-2.5">
              <div className="flex items-center justify-center">
                {!recording ? (
                  <button
                    type="button"
                    onClick={startSpeaking}
                    disabled={loading}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F625D] py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#084C48] disabled:opacity-50"
                  >
                    <Mic className="h-5 w-5" />
                    <span>{aiLang === "hi" ? "हिंदी में बोलना शुरू करें" : "Start Speaking"}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopRecording}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-red-700"
                  >
                    <Square className="h-4 w-4 fill-current" />
                    <span>{aiLang === "hi" ? "रिकॉर्डिंग रोकें" : "Stop Recording"}</span>
                  </button>
                )}
              </div>

              {lastAssistantVoiceMsg && (
                <div className="flex flex-wrap items-center justify-center gap-1.5 text-[11px] font-semibold">
                  {playbackState === "IDLE" && (
                    <button
                      type="button"
                      onClick={() => playVoiceResponse(lastAssistantVoiceMsg)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E7E1D9] bg-white px-2.5 py-1.5 text-[#0F625D] hover:bg-[#E7F2EF]"
                    >
                      <Volume2 className="h-3.5 w-3.5" /> Play Audio
                    </button>
                  )}
                  {playbackState === "PLAYING" && (
                    <button
                      type="button"
                      onClick={pauseAudio}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E7E1D9] bg-white px-2.5 py-1.5 text-[#1D2927]"
                    >
                      <Pause className="h-3.5 w-3.5" /> Pause
                    </button>
                  )}
                  {playbackState === "PAUSED" && (
                    <button
                      type="button"
                      onClick={resumeAudio}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E7E1D9] bg-white px-2.5 py-1.5 text-[#0F625D]"
                    >
                      <Play className="h-3.5 w-3.5" /> Resume
                    </button>
                  )}
                  {playbackState !== "IDLE" && (
                    <button
                      type="button"
                      onClick={stopAllAudio}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-red-700"
                    >
                      <Square className="h-3 w-3 fill-current" /> Stop
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => playVoiceResponse(lastAssistantVoiceMsg)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E7E1D9] bg-white px-2.5 py-1.5 text-[#64736F] hover:text-[#0F625D]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Replay
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
