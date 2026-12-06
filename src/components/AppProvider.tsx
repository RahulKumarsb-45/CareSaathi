"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import type { Lang } from "@/lib/i18n";

export type TextSize = "small" | "medium" | "large";

export interface AuthUser {
  id: string;
  fullName: string;
  mobile: string;
  email?: string | null;
  role: "CUSTOMER" | "FAMILY" | "CAREGIVER" | "ADMIN" | "OPS_MANAGER";
  preferredLanguage: string;
  avatarUrl?: string | null;
  dateOfBirth?: string | null;
  gender?: string | null;
  city?: string | null;
  state?: string | null;
  pinCode?: string | null;
  address?: string | null;
  emailVerified?: boolean;
  mobileVerified?: boolean;
  emergencyName?: string | null;
  emergencyPhone?: string | null;
  referralCode: string;
  consentVoiceData?: boolean;
  createdAt?: string;
}

interface AppContextValue {
  user: AuthUser | null;
  loadingUser: boolean;
  refreshUser: () => Promise<void>;
  lang: Lang;
  setLang: (l: Lang) => void;
  highContrast: boolean;
  setHighContrast: (v: boolean) => void;
  textSize: TextSize;
  setTextSize: (s: TextSize) => void;
  largeText: boolean;
  setLargeText: (v: boolean) => void;
  seniorMode: boolean;
  setSeniorMode: (v: boolean) => void;
  sosOpen: boolean;
  setSosOpen: (v: boolean) => void;
}

const PREFS_STORAGE_KEY = "caresaathi_user_prefs";
const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loadingUser, setLoadingUser] = useState(true);
  const [lang, setLangState] = useState<Lang>("en");
  const [highContrast, setHighContrastState] = useState(false);
  const [textSize, setTextSizeState] = useState<TextSize>("medium");
  const [seniorMode, setSeniorModeState] = useState(false);
  const [sosOpen, setSosOpen] = useState(false);

  const savePrefs = (next: {
    lang?: Lang;
    highContrast?: boolean;
    textSize?: TextSize;
    seniorMode?: boolean;
  }) => {
    if (typeof window === "undefined") return;
    try {
      const current = JSON.parse(localStorage.getItem(PREFS_STORAGE_KEY) || "{}");
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify({ ...current, ...next }));
    } catch {
      // ignore storage errors
    }
  };

  const setLang = (l: Lang) => {
    setLangState(l);
    savePrefs({ lang: l });
    if (user) {
      fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preferredLanguage: l }),
      }).catch(() => {});
    }
  };

  const setHighContrast = (v: boolean) => {
    setHighContrastState(v);
    savePrefs({ highContrast: v });
  };

  const setTextSize = (s: TextSize) => {
    setTextSizeState(s);
    savePrefs({ textSize: s });
  };

  const setLargeText = (v: boolean) => {
    setTextSize(v ? "large" : "medium");
  };

  const setSeniorMode = (v: boolean) => {
    setSeniorModeState(v);
    const nextSize: TextSize = v ? "large" : "medium";
    setTextSizeState(nextSize);
    savePrefs({ seniorMode: v, textSize: nextSize });
  };

  const refreshUser = async () => {
    try {
      const res = await fetch("/api/auth/me");
      if (res.ok) {
        const data = await res.json();
        setUser(data.user ?? null);
        if (data.user?.preferredLanguage === "hi" || data.user?.preferredLanguage === "en") {
          setLangState(data.user.preferredLanguage);
          savePrefs({ lang: data.user.preferredLanguage });
        }
      }
    } finally {
      setLoadingUser(false);
    }
  };

  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const stored = JSON.parse(localStorage.getItem(PREFS_STORAGE_KEY) || "{}");
        if (stored.lang === "en" || stored.lang === "hi") setLangState(stored.lang);
        if (typeof stored.highContrast === "boolean") setHighContrastState(stored.highContrast);
        if (["small", "medium", "large"].includes(stored.textSize)) {
          setTextSizeState(stored.textSize);
        }
        if (typeof stored.seniorMode === "boolean") setSeniorModeState(stored.seniorMode);
      } catch {
        // ignore parse errors
      }
    }
    refreshUser();
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("high-contrast", highContrast);
    root.classList.toggle("small-text", textSize === "small");
    root.classList.toggle("large-text", textSize === "large");
  }, [highContrast, textSize]);

  return (
    <AppContext.Provider
      value={{
        user,
        loadingUser,
        refreshUser,
        lang,
        setLang,
        highContrast,
        setHighContrast,
        textSize,
        setTextSize,
        largeText: textSize === "large",
        setLargeText,
        seniorMode,
        setSeniorMode,
        sosOpen,
        setSosOpen,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
