"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/AppProvider";

export default function AuthPage() {
  const router = useRouter();
  const { refreshUser } = useApp();
  const [tab, setTab] = useState<"LOGIN" | "REGISTER">("LOGIN");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Login state
  const [mobileOrEmail, setMobileOrEmail] = useState("");
  const [password, setPassword] = useState("");

  // Register state
  const [fullName, setFullName] = useState("");
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [role, setRole] = useState<"CUSTOMER" | "FAMILY">("CUSTOMER");
  const [city, setCity] = useState("Patna");
  const [pinCode, setPinCode] = useState("800001");
  const [referralCodeUsed, setReferralCodeUsed] = useState("");
  const [consentPrivacy, setConsentPrivacy] = useState(true);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mobileOrEmail, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Login failed");
        return;
      }
      await refreshUser();
      if (data.user.role === "ADMIN" || data.user.role === "OPS_MANAGER") router.push("/admin");
      else if (data.user.role === "CAREGIVER") router.push("/caregiver");
      else if (data.user.role === "FAMILY") router.push("/family");
      else router.push("/dashboard");
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          mobile,
          email,
          password: regPassword,
          role,
          city,
          pinCode,
          referralCodeUsed,
          consentPrivacy,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Registration failed");
        return;
      }
      await refreshUser();
      router.push("/dashboard");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <div className="rounded-3xl border border-[#e2ddd5] bg-white p-6 shadow-sm sm:p-8">
        <div className="flex rounded-xl bg-[#faf8f5] p-1 text-sm font-semibold">
          <button
            type="button"
            onClick={() => setTab("LOGIN")}
            className={`flex-1 rounded-lg py-2 ${tab === "LOGIN" ? "bg-[#0f5c58] text-white" : "text-[#4b5c57]"}`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => setTab("REGISTER")}
            className={`flex-1 rounded-lg py-2 ${tab === "REGISTER" ? "bg-[#0f5c58] text-white" : "text-[#4b5c57]"}`}
          >
            Create Account
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-xl bg-red-50 p-3 text-xs font-medium text-red-800 border border-red-200">
            {error}
          </div>
        )}

        {tab === "LOGIN" ? (
          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label className="block text-sm font-medium">Mobile Number or Email</label>
              <input
                required
                value={mobileOrEmail}
                onChange={(e) => setMobileOrEmail(e.target.value)}
                placeholder="e.g. 9876500001"
                className="mt-1 w-full rounded-xl border border-[#e2ddd5] p-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium">Password</label>
              <input
                required
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#e2ddd5] p-3 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-[#0F625D] py-3 text-sm font-semibold text-white hover:bg-[#084C48]"
            >
              {loading ? "Signing in..." : "Sign In"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleRegister} className="mt-6 space-y-3.5">
            <div>
              <label className="block text-sm font-medium">Full Name</label>
              <input required value={fullName} onChange={(e) => setFullName(e.target.value)} className="mt-1 w-full rounded-xl border border-[#e2ddd5] p-2.5 text-sm" />
            </div>
            <div>
              <label className="block text-sm font-medium">10-Digit Mobile Number</label>
              <input required value={mobile} onChange={(e) => setMobile(e.target.value)} placeholder="98XXXXXXXX" className="mt-1 w-full rounded-xl border border-[#e2ddd5] p-2.5 text-sm" />
            </div>
            <div>
              <label className="block text-sm font-medium">Email (Optional)</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 w-full rounded-xl border border-[#e2ddd5] p-2.5 text-sm" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium">Account Type</label>
                <select value={role} onChange={(e) => setRole(e.target.value as "CUSTOMER" | "FAMILY")} className="mt-1 w-full rounded-xl border border-[#e2ddd5] p-2.5 text-sm">
                  <option value="CUSTOMER">Self / Primary</option>
                  <option value="FAMILY">Family Member</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium">PIN Code</label>
                <input required value={pinCode} onChange={(e) => setPinCode(e.target.value)} className="mt-1 w-full rounded-xl border border-[#e2ddd5] p-2.5 text-sm" />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium">City</label>
              <input value={city} onChange={(e) => setCity(e.target.value)} className="mt-1 w-full rounded-xl border border-[#e2ddd5] p-2.5 text-sm" />
            </div>
            <div>
              <label className="block text-sm font-medium">Referral Code (Optional)</label>
              <input value={referralCodeUsed} onChange={(e) => setReferralCodeUsed(e.target.value)} className="mt-1 w-full rounded-xl border border-[#e2ddd5] p-2.5 text-sm" />
            </div>
            <div>
              <label className="block text-sm font-medium">Password (min 6 chars)</label>
              <input required type="password" value={regPassword} onChange={(e) => setRegPassword(e.target.value)} className="mt-1 w-full rounded-xl border border-[#e2ddd5] p-2.5 text-sm" />
            </div>
            <label className="flex items-start gap-2 text-xs text-[#4b5c57]">
              <input type="checkbox" checked={consentPrivacy} onChange={(e) => setConsentPrivacy(e.target.checked)} required className="mt-0.5" />
              <span>I consent to Care Saathi processing my details to coordinate non-clinical personal hygiene care.</span>
            </label>
            <button type="submit" disabled={loading} className="w-full rounded-xl bg-[#0f5c58] py-3 text-sm font-semibold text-white">
              {loading ? "Creating Account..." : "Register"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
