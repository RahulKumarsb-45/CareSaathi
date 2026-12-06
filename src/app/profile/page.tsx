"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { User, Camera, ShieldCheck, KeyRound, LogOut, CheckCircle2, AlertCircle } from "lucide-react";
import { useApp } from "@/components/AppProvider";

export default function ProfilePage() {
  const { user, loadingUser, refreshUser, lang } = useApp();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [form, setForm] = useState({
    fullName: "",
    email: "",
    dateOfBirth: "",
    gender: "",
    address: "",
    city: "",
    state: "",
    pinCode: "",
    emergencyName: "",
    emergencyPhone: "",
    avatarUrl: "",
    preferredLanguage: "en",
  });

  const [pwForm, setPwForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [pwMsg, setPwMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    if (user) {
      setForm({
        fullName: user.fullName || "",
        email: user.email || "",
        dateOfBirth: user.dateOfBirth || "",
        gender: user.gender || "",
        address: user.address || "",
        city: user.city || "",
        state: user.state || "",
        pinCode: user.pinCode || "",
        emergencyName: user.emergencyName || "",
        emergencyPhone: user.emergencyPhone || "",
        avatarUrl: user.avatarUrl || "",
        preferredLanguage: user.preferredLanguage || "en",
      });
    }
  }, [user]);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 350_000) {
      setStatusMsg({ type: "err", text: "Please select an image smaller than 350 KB." });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setForm((prev) => ({ ...prev, avatarUrl: reader.result as string }));
        setEditing(true);
      }
    };
    reader.readAsDataURL(file);
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg({ type: "err", text: data.error || "Could not save profile." });
        return;
      }
      await refreshUser();
      setEditing(false);
      setStatusMsg({ type: "ok", text: "Profile updated and saved to your account." });
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMsg(null);
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      setPwMsg({ type: "err", text: "New passwords do not match." });
      return;
    }
    const res = await fetch("/api/auth/change-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        currentPassword: pwForm.currentPassword,
        newPassword: pwForm.newPassword,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setPwMsg({ type: "err", text: data.error || "Password update failed." });
    } else {
      setPwMsg({ type: "ok", text: "Password updated successfully." });
      setPwForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    await refreshUser();
    window.location.href = "/";
  };

  if (loadingUser) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center text-sm text-[#64736F]">
        Loading your profile...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-[#1D2927]">Sign In to View Your Profile</h1>
        <p className="mt-2 text-sm text-[#64736F]">
          Your personal information is protected and only visible when signed in.
        </p>
        <Link href="/auth" className="mt-6 inline-block rounded-xl bg-[#0F625D] px-6 py-3 text-sm font-semibold text-white">
          Sign In / Register
        </Link>
      </div>
    );
  }

  const initials = user.fullName
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 space-y-8">
      {/* Top Profile Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E7E1D9] bg-white p-6 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="relative">
            {form.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={form.avatarUrl}
                alt={user.fullName}
                className="h-16 w-16 rounded-full object-cover border border-[#E7E1D9]"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#E7F2EF] text-xl font-bold text-[#0F625D]">
                {initials}
              </div>
            )}
            <label className="absolute -bottom-1 -right-1 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-[#0F625D] text-white shadow hover:bg-[#084C48]" title="Update Profile Photo">
              <Camera className="h-3.5 w-3.5" />
              <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
            </label>
          </div>
          <div>
            <h1 className="text-2xl font-bold text-[#1D2927]">{user.fullName}</h1>
            <p className="text-sm text-[#64736F]">
              {user.mobile} {user.email ? `• ${user.email}` : ""}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {!editing && (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="rounded-xl bg-[#0F625D] px-4 py-2 text-sm font-semibold text-white hover:bg-[#084C48]"
            >
              {lang === "hi" ? "प्रोफ़ाइल संपादित करें" : "Edit Profile"}
            </button>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7E1D9] bg-white px-4 py-2 text-sm font-medium text-[#1D2927] hover:bg-[#FAF8F5]"
          >
            <LogOut className="h-4 w-4" /> Sign Out
          </button>
        </div>
      </div>

      {statusMsg && (
        <div
          className={`flex items-center gap-2 rounded-xl p-3.5 text-sm ${
            statusMsg.type === "ok"
              ? "bg-[#E7F2EF] text-[#084C48] border border-[#0F625D]/20"
              : "bg-red-50 text-red-800 border border-red-200"
          }`}
        >
          {statusMsg.type === "ok" ? <CheckCircle2 className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
          <span>{statusMsg.text}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Personal Information Form */}
        <form onSubmit={saveProfile} className="lg:col-span-2 rounded-2xl border border-[#E7E1D9] bg-white p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-[#E7E1D9] pb-3">
            <h2 className="flex items-center gap-2 text-lg font-bold text-[#1D2927]">
              <User className="h-5 w-5 text-[#0F625D]" /> Personal Information
            </h2>
            {editing && <span className="text-xs font-semibold text-[#0F625D]">Editing Mode</span>}
          </div>

          <div className="grid gap-4 sm:grid-cols-2 text-sm">
            <div>
              <label className="block text-xs font-medium text-[#64736F]">Full Name</label>
              <input
                disabled={!editing}
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="mt-1 w-full rounded-xl border border-[#E7E1D9] bg-[#FAF8F5] p-2.5 disabled:opacity-75"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64736F]">Mobile Number</label>
              <input
                disabled
                value={user.mobile}
                className="mt-1 w-full rounded-xl border border-[#E7E1D9] bg-gray-100 p-2.5 text-[#64736F]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64736F]">Email Address</label>
              <input
                disabled={!editing}
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="Add your email address"
                className="mt-1 w-full rounded-xl border border-[#E7E1D9] bg-[#FAF8F5] p-2.5 disabled:opacity-75"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64736F]">Date of Birth (Optional)</label>
              <input
                disabled={!editing}
                type="date"
                value={form.dateOfBirth}
                onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                className="mt-1 w-full rounded-xl border border-[#E7E1D9] bg-[#FAF8F5] p-2.5 disabled:opacity-75"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64736F]">Gender (Voluntary)</label>
              <select
                disabled={!editing}
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
                className="mt-1 w-full rounded-xl border border-[#E7E1D9] bg-[#FAF8F5] p-2.5 disabled:opacity-75"
              >
                <option value="">Prefer not to say</option>
                <option value="FEMALE">Female</option>
                <option value="MALE">Male</option>
                <option value="OTHER">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64736F]">Preferred Language</label>
              <select
                disabled={!editing}
                value={form.preferredLanguage}
                onChange={(e) => setForm({ ...form, preferredLanguage: e.target.value })}
                className="mt-1 w-full rounded-xl border border-[#E7E1D9] bg-[#FAF8F5] p-2.5 disabled:opacity-75"
              >
                <option value="en">English</option>
                <option value="hi">हिंदी (Hindi)</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#64736F]">Address</label>
              <input
                disabled={!editing}
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="House / Flat No., Street, Locality"
                className="mt-1 w-full rounded-xl border border-[#E7E1D9] bg-[#FAF8F5] p-2.5 disabled:opacity-75"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64736F]">City</label>
              <input
                disabled={!editing}
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="mt-1 w-full rounded-xl border border-[#E7E1D9] bg-[#FAF8F5] p-2.5 disabled:opacity-75"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64736F]">State</label>
              <input
                disabled={!editing}
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
                placeholder="e.g. Bihar"
                className="mt-1 w-full rounded-xl border border-[#E7E1D9] bg-[#FAF8F5] p-2.5 disabled:opacity-75"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64736F]">PIN Code</label>
              <input
                disabled={!editing}
                value={form.pinCode}
                onChange={(e) => setForm({ ...form, pinCode: e.target.value })}
                placeholder="6-digit PIN"
                className="mt-1 w-full rounded-xl border border-[#E7E1D9] bg-[#FAF8F5] p-2.5 disabled:opacity-75"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64736F]">Emergency Contact Name</label>
              <input
                disabled={!editing}
                value={form.emergencyName}
                onChange={(e) => setForm({ ...form, emergencyName: e.target.value })}
                className="mt-1 w-full rounded-xl border border-[#E7E1D9] bg-[#FAF8F5] p-2.5 disabled:opacity-75"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#64736F]">Emergency Contact Phone</label>
              <input
                disabled={!editing}
                value={form.emergencyPhone}
                onChange={(e) => setForm({ ...form, emergencyPhone: e.target.value })}
                className="mt-1 w-full rounded-xl border border-[#E7E1D9] bg-[#FAF8F5] p-2.5 disabled:opacity-75"
              />
            </div>
          </div>

          {editing && (
            <div className="flex gap-3 pt-2">
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-[#0F625D] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#084C48]"
              >
                {saving ? "Saving..." : "Save Changes"}
              </button>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="rounded-xl border border-[#E7E1D9] px-5 py-2.5 text-sm font-medium"
              >
                Cancel
              </button>
            </div>
          )}
        </form>

        {/* Right Column: Account Info & Password */}
        <div className="space-y-6">
          <div className="rounded-2xl border border-[#E7E1D9] bg-white p-6 space-y-3 text-sm">
            <h2 className="flex items-center gap-2 text-lg font-bold text-[#1D2927]">
              <ShieldCheck className="h-5 w-5 text-[#0F625D]" /> Account Information
            </h2>
            <div className="flex justify-between py-1 border-b border-[#E7E1D9]">
              <span className="text-[#64736F]">Role</span>
              <span className="font-semibold text-[#0F625D]">{user.role}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-[#E7E1D9]">
              <span className="text-[#64736F]">Account Status</span>
              <span className="font-semibold text-emerald-700">Active</span>
            </div>
            <div className="flex justify-between py-1 border-b border-[#E7E1D9]">
              <span className="text-[#64736F]">Mobile Status</span>
              <span>{user.mobileVerified ? "Verified" : "Registered"}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-[#E7E1D9]">
              <span className="text-[#64736F]">Email Status</span>
              <span>{user.email ? (user.emailVerified ? "Verified" : "Unverified") : "Not set"}</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-[#64736F]">Member Since</span>
              <span>{user.createdAt ? new Date(user.createdAt).toLocaleDateString() : "—"}</span>
            </div>
          </div>

          <form onSubmit={changePassword} className="rounded-2xl border border-[#E7E1D9] bg-white p-6 space-y-3 text-sm">
            <h2 className="flex items-center gap-2 text-lg font-bold text-[#1D2927]">
              <KeyRound className="h-5 w-5 text-[#0F625D]" /> Change Password
            </h2>
            {pwMsg && (
              <p className={`text-xs p-2 rounded-lg ${pwMsg.type === "ok" ? "bg-[#E7F2EF] text-[#084C48]" : "bg-red-50 text-red-700"}`}>
                {pwMsg.text}
              </p>
            )}
            <input
              type="password"
              required
              placeholder="Current Password"
              value={pwForm.currentPassword}
              onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
              className="w-full rounded-xl border border-[#E7E1D9] p-2.5 text-sm"
            />
            <input
              type="password"
              required
              minLength={6}
              placeholder="New Password (min 6 chars)"
              value={pwForm.newPassword}
              onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
              className="w-full rounded-xl border border-[#E7E1D9] p-2.5 text-sm"
            />
            <input
              type="password"
              required
              placeholder="Confirm New Password"
              value={pwForm.confirmPassword}
              onChange={(e) => setPwForm({ ...pwForm, confirmPassword: e.target.value })}
              className="w-full rounded-xl border border-[#E7E1D9] p-2.5 text-sm"
            />
            <button type="submit" className="w-full rounded-xl bg-[#0F625D] py-2.5 font-semibold text-white hover:bg-[#084C48]">
              Update Password
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
