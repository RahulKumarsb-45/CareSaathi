"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  HeartHandshake,
  Menu,
  X,
  ShieldAlert,
  Eye,
  Type,
  Globe,
  ChevronDown,
  User,
  CalendarCheck,
  Users,
  Settings,
  HelpCircle,
  LogOut,
  Accessibility,
} from "lucide-react";
import { useApp, type TextSize } from "./AppProvider";
import { t } from "@/lib/i18n";

export function Navbar() {
  const pathname = usePathname();
  const {
    user,
    lang,
    setLang,
    highContrast,
    setHighContrast,
    textSize,
    setTextSize,
    seniorMode,
    setSeniorMode,
    setSosOpen,
    refreshUser,
  } = useApp();
  const [menuOpen, setMenuOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  const dropdownRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLDivElement>(null);
  const copy = t(lang);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setDropdownOpen(false);
        setMoreOpen(false);
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const handleLogout = async () => {
    setDropdownOpen(false);
    setMenuOpen(false);
    await fetch("/api/auth/logout", { method: "POST" });
    await refreshUser();
    window.location.href = "/";
  };

  const primaryLinks = [
    { href: "/", label: copy.nav.home },
    { href: "/book", label: copy.nav.book },
    { href: "/services", label: copy.nav.services },
    { href: "/about", label: copy.nav.about },
  ];

  const secondaryLinks = [
    { href: "/family", label: copy.nav.family },
    { href: "/caregiver", label: copy.nav.caregiver },
  ];

  const allLinks = [...primaryLinks, ...secondaryLinks];

  const initials = user?.fullName
    ? user.fullName
        .split(" ")
        .map((p) => p[0])
        .join("")
        .slice(0, 2)
        .toUpperCase()
    : "";

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[#E7E1D9] bg-white/95 backdrop-blur shadow-xs">
      <div className="mx-auto flex min-h-[76px] lg:min-h-[92px] max-w-[1440px] items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        {/* Left: Prominent Brand & Logo (44–48px) */}
        <Link href="/" className="flex items-center gap-3 min-w-0 shrink-0" aria-label="Care Saathi Home">
          <div className="flex h-11 w-11 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-2xl bg-[#0F625D] text-white shadow-sm">
            <HeartHandshake className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <span className="block text-[20px] sm:text-[22px] font-bold leading-tight text-[#0F625D] whitespace-nowrap">
              {copy.brand}
            </span>
            <span className="hidden text-[13px] leading-snug text-[#64736F] xl:block whitespace-nowrap">
              {copy.tagline}
            </span>
          </div>
        </Link>

        {/* Center: Spacious 15–16px Navigation */}
        <nav className="hidden items-center gap-1 xl:gap-2 lg:flex" aria-label="Primary Navigation">
          {primaryLinks.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-xl px-3.5 py-2.5 text-[15px] font-medium transition-colors whitespace-nowrap ${
                  active
                    ? "bg-[#E7F2EF] font-semibold text-[#0F625D]"
                    : "text-[#1D2927] hover:bg-[#FAF8F5] hover:text-[#0F625D]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}

          {secondaryLinks.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`hidden xl:inline-flex rounded-xl px-3.5 py-2.5 text-[15px] font-medium transition-colors whitespace-nowrap ${
                  active
                    ? "bg-[#E7F2EF] font-semibold text-[#0F625D]"
                    : "text-[#1D2927] hover:bg-[#FAF8F5] hover:text-[#0F625D]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}

          {(user?.role === "ADMIN" || user?.role === "OPS_MANAGER") && (
            <Link
              href="/admin"
              className={`hidden xl:inline-flex rounded-xl px-3.5 py-2.5 text-[15px] font-semibold transition-colors whitespace-nowrap ${
                pathname === "/admin" ? "bg-amber-100 text-amber-900" : "text-amber-800 hover:bg-amber-50"
              }`}
            >
              {copy.nav.admin}
            </Link>
          )}

          {/* Compact More Dropdown for 1024px–1279px */}
          <div className="relative xl:hidden" ref={moreRef}>
            <button
              type="button"
              onClick={() => setMoreOpen(!moreOpen)}
              className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-[15px] font-medium text-[#1D2927] hover:bg-[#FAF8F5]"
            >
              More <ChevronDown className="h-4 w-4" />
            </button>
            {moreOpen && (
              <div className="absolute left-0 mt-2 w-52 rounded-xl border border-[#E7E1D9] bg-white p-1.5 shadow-lg">
                {secondaryLinks.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMoreOpen(false)}
                    className="block rounded-lg px-3.5 py-2.5 text-sm font-medium hover:bg-[#FAF8F5]"
                  >
                    {item.label}
                  </Link>
                ))}
                {(user?.role === "ADMIN" || user?.role === "OPS_MANAGER") && (
                  <Link
                    href="/admin"
                    onClick={() => setMoreOpen(false)}
                    className="block rounded-lg px-3.5 py-2.5 text-sm font-semibold text-amber-800 hover:bg-amber-50"
                  >
                    {copy.nav.admin}
                  </Link>
                )}
              </div>
            )}
          </div>
        </nav>

        {/* Right: Prominent Emergency Support + Profile Dropdown */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setSosOpen(true)}
            className="flex h-10 sm:h-11 items-center gap-2 rounded-xl bg-[#B91C1C] px-3.5 sm:px-4 text-xs sm:text-sm font-semibold text-white shadow-xs transition hover:bg-[#991B1B]"
            aria-label="Emergency Support"
          >
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline whitespace-nowrap">{copy.sosButton}</span>
            <span className="sm:hidden">SOS</span>
          </button>

          {user ? (
            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setDropdownOpen(!dropdownOpen)}
                className="flex h-10 sm:h-11 items-center gap-2.5 rounded-xl border border-[#E7E1D9] bg-[#FAF8F5] px-2.5 sm:px-3 text-sm font-semibold text-[#1D2927] transition hover:border-[#0F625D]"
                aria-expanded={dropdownOpen}
                aria-haspopup="menu"
                aria-label="Open profile and preferences menu"
              >
                {user.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={user.avatarUrl} alt={user.fullName} className="h-8 w-8 sm:h-9 sm:w-9 rounded-full object-cover shrink-0" />
                ) : (
                  <span className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-full bg-[#0F625D] text-xs font-bold text-white">
                    {initials}
                  </span>
                )}
                <span className="hidden max-w-[120px] truncate sm:inline">{user.fullName.split(" ")[0]}</span>
                <ChevronDown className="h-4 w-4 text-[#64736F] shrink-0" />
              </button>

              {dropdownOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-72 max-h-[82vh] overflow-y-auto rounded-2xl border border-[#E7E1D9] bg-white p-2 shadow-xl"
                >
                  {/* User Identity Header */}
                  <div className="border-b border-[#E7E1D9] px-3 py-2.5">
                    <p className="truncate text-sm font-bold text-[#1D2927]">{user.fullName}</p>
                    <p className="truncate text-xs text-[#64736F]">{user.mobile}</p>
                    {user.email && <p className="truncate text-[11px] text-[#64736F]">{user.email}</p>}
                  </div>

                  {/* Group 1: My Account */}
                  <div className="py-1.5">
                    <p className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#64736F]">
                      My Account
                    </p>
                    <Link href="/profile" role="menuitem" onClick={() => setDropdownOpen(false)} className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[#1D2927] hover:bg-[#FAF8F5]">
                      <User className="h-3.5 w-3.5 text-[#0F625D]" /> My Profile
                    </Link>
                    <Link href="/dashboard" role="menuitem" onClick={() => setDropdownOpen(false)} className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[#1D2927] hover:bg-[#FAF8F5]">
                      <CalendarCheck className="h-3.5 w-3.5 text-[#0F625D]" /> My Bookings
                    </Link>
                    <Link href="/family" role="menuitem" onClick={() => setDropdownOpen(false)} className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[#1D2927] hover:bg-[#FAF8F5]">
                      <Users className="h-3.5 w-3.5 text-[#0F625D]" /> Family Dashboard
                    </Link>
                    <Link href="/profile" role="menuitem" onClick={() => setDropdownOpen(false)} className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[#1D2927] hover:bg-[#FAF8F5]">
                      <Settings className="h-3.5 w-3.5 text-[#0F625D]" /> Account Settings
                    </Link>
                  </div>

                  {/* Group 2: Preferences */}
                  <div className="border-t border-[#E7E1D9] py-2 px-3 space-y-3">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#64736F]">
                      Preferences
                    </p>

                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="flex items-center gap-1.5 font-medium text-[#1D2927]">
                        <Globe className="h-3.5 w-3.5 text-[#0F625D]" /> Language
                      </span>
                      <div className="flex rounded-lg border border-[#E7E1D9] bg-[#FAF8F5] p-0.5 text-[11px] font-semibold">
                        <button
                          type="button"
                          onClick={() => setLang("en")}
                          className={`rounded-md px-2 py-1 transition ${
                            lang === "en" ? "bg-[#0F625D] text-white" : "text-[#64736F]"
                          }`}
                        >
                          English
                        </button>
                        <button
                          type="button"
                          onClick={() => setLang("hi")}
                          className={`rounded-md px-2 py-1 transition ${
                            lang === "hi" ? "bg-[#0F625D] text-white" : "text-[#64736F]"
                          }`}
                        >
                          हिंदी
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="flex items-center gap-1.5 font-medium text-[#1D2927]">
                        <Accessibility className="h-3.5 w-3.5 text-[#0F625D]" /> Senior Mode
                      </span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={seniorMode}
                        onClick={() => setSeniorMode(!seniorMode)}
                        className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                          seniorMode
                            ? "bg-[#0F625D] text-white"
                            : "border border-[#E7E1D9] bg-[#FAF8F5] text-[#64736F]"
                        }`}
                      >
                        {seniorMode ? "On" : "Off"}
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="flex items-center gap-1.5 font-medium text-[#1D2927]">
                        <Eye className="h-3.5 w-3.5 text-[#0F625D]" /> High Contrast
                      </span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={highContrast}
                        onClick={() => setHighContrast(!highContrast)}
                        className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                          highContrast
                            ? "bg-[#0F625D] text-white"
                            : "border border-[#E7E1D9] bg-[#FAF8F5] text-[#64736F]"
                        }`}
                      >
                        {highContrast ? "On" : "Off"}
                      </button>
                    </div>

                    <div className="space-y-1.5 text-xs">
                      <span className="flex items-center gap-1.5 font-medium text-[#1D2927]">
                        <Type className="h-3.5 w-3.5 text-[#0F625D]" /> Text Size
                      </span>
                      <div className="grid grid-cols-3 gap-1 rounded-lg border border-[#E7E1D9] bg-[#FAF8F5] p-0.5 text-[11px] font-semibold">
                        {(["small", "medium", "large"] as TextSize[]).map((sz) => (
                          <button
                            key={sz}
                            type="button"
                            onClick={() => setTextSize(sz)}
                            className={`rounded-md py-1 capitalize transition ${
                              textSize === sz ? "bg-[#0F625D] text-white" : "text-[#64736F]"
                            }`}
                          >
                            {sz}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Group 3: Support */}
                  <div className="border-t border-[#E7E1D9] py-1.5">
                    <p className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#64736F]">
                      Support
                    </p>
                    <Link href="/dashboard" role="menuitem" onClick={() => setDropdownOpen(false)} className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[#1D2927] hover:bg-[#FAF8F5]">
                      <HelpCircle className="h-3.5 w-3.5 text-[#0F625D]" /> Help &amp; Support
                    </Link>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setDropdownOpen(false);
                        setSosOpen(true);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-semibold text-[#B91C1C] hover:bg-red-50"
                    >
                      <ShieldAlert className="h-3.5 w-3.5" /> Emergency Support
                    </button>
                  </div>

                  {/* Group 4: Account */}
                  <div className="border-t border-[#E7E1D9] pt-1.5">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-semibold text-red-700 hover:bg-red-50"
                    >
                      <LogOut className="h-3.5 w-3.5" /> {copy.nav.logout}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <Link
              href="/auth"
              className="hidden h-11 items-center rounded-xl bg-[#0F625D] px-5 text-sm font-semibold text-white transition hover:bg-[#084C48] sm:inline-flex"
            >
              {copy.nav.login}
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMenuOpen(!menuOpen)}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E7E1D9] lg:hidden"
            aria-label="Toggle navigation menu"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {menuOpen && (
        <div className="border-t border-[#E7E1D9] bg-white px-4 py-4 lg:hidden space-y-3">
          <div className="flex flex-col gap-1 text-base font-medium">
            {allLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className={`rounded-xl px-3.5 py-2.5 ${pathname === item.href ? "bg-[#E7F2EF] font-semibold text-[#0F625D]" : "hover:bg-[#FAF8F5]"}`}
              >
                {item.label}
              </Link>
            ))}
            {(user?.role === "ADMIN" || user?.role === "OPS_MANAGER") && (
              <Link href="/admin" onClick={() => setMenuOpen(false)} className="rounded-xl px-3.5 py-2.5 font-semibold text-amber-800">
                {copy.nav.admin}
              </Link>
            )}
          </div>

          {!user && (
            <Link href="/auth" onClick={() => setMenuOpen(false)} className="block rounded-xl bg-[#0F625D] px-4 py-3 text-center text-sm font-semibold text-white">
              {copy.nav.login}
            </Link>
          )}
        </div>
      )}
    </header>
  );
}
