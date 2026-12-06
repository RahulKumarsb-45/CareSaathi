export function speakGuidance(text: string, lang: "en" | "hi" = "en") {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const locale = lang === "hi" ? "hi-IN" : "en-IN";
  const prefix = lang === "hi" ? "hi" : "en";
  const voices = window.speechSynthesis.getVoices();
  const matched =
    voices.find((v) => v.lang.toLowerCase() === locale.toLowerCase()) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(prefix));

  // Never silently use an English voice for Hindi text
  if (lang === "hi" && voices.length > 0 && !matched) {
    return;
  }

  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = locale;
  utter.rate = 0.92;
  if (matched) utter.voice = matched;
  window.speechSynthesis.speak(utter);
}
