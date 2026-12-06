"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Users,
  ShieldCheck,
  FileText,
  Plus,
  Edit3,
  CalendarCheck,
  MapPin,
  UserCheck,
  X,
  Bell,
  Clock,
  MessageCircle,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { buildWhatsAppSupportUrl } from "@/lib/whatsapp";

const emptyRecForm = {
  fullName: "",
  relationship: "Mother",
  age: 68,
  gender: "FEMALE",
  contactPhone: "",
  address: "",
  city: "Patna",
  pinCode: "800001",
  emergencyContactName: "",
  emergencyContactPhone: "",
  caregiverGenderPref: "FEMALE",
  mobilityNeeds: "",
  personalCareNeeds: "",
  specialInstructions: "",
};

export default function FamilyDashboardPage() {
  const { user, loadingUser } = useApp();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [owned, setOwned] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [authorized, setAuthorized] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [granted, setGranted] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [bookings, setBookings] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [schedules, setSchedules] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [notifications, setNotifications] = useState<any[]>([]);
  const [routineForm, setRoutineForm] = useState({ recipientId: "", frequency: "WEEKLY", timeSlot: "09:00 AM", durationMins: 60 });
  const [loading, setLoading] = useState(true);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [recForm, setRecForm] = useState(emptyRecForm);

  const [recipientId, setRecipientId] = useState("");
  const [familyMobile, setFamilyMobile] = useState("");
  const [relationship, setRelationship] = useState("Son");
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [rRes, aRes, bRes, sRes, nRes] = await Promise.all([
        fetch("/api/recipients"),
        fetch("/api/family/authorizations"),
        fetch("/api/bookings"),
        fetch("/api/recurring"),
        fetch("/api/notifications"),
      ]);
      if (rRes.ok) {
        const rd = await rRes.json();
        setOwned(rd.owned || []);
        setAuthorized(rd.authorized || []);
        if (rd.owned?.[0] && !recipientId) {
          setRecipientId(rd.owned[0].id);
          setRoutineForm((prev) => ({ ...prev, recipientId: rd.owned[0].id }));
        }
      }
      if (aRes.ok) setGranted((await aRes.json()).granted || []);
      if (bRes.ok) setBookings((await bRes.json()).bookings || []);
      if (sRes.ok) setSchedules((await sRes.json()).schedules || []);
      if (nRes.ok) setNotifications((await nRes.json()).notifications || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const openAddModal = () => {
    setEditingId(null);
    setRecForm({
      ...emptyRecForm,
      emergencyContactName: user?.fullName || "",
      emergencyContactPhone: user?.mobile || "",
    });
    setShowForm(true);
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const openEditModal = (r: any) => {
    setEditingId(r.id);
    setRecForm({
      fullName: r.fullName || "",
      relationship: r.relationship || "Parent",
      age: r.age || 68,
      gender: r.gender || "FEMALE",
      contactPhone: r.contactPhone || "",
      address: r.address || "",
      city: r.city || "Patna",
      pinCode: r.pinCode || "",
      emergencyContactName: r.emergencyContactName || "",
      emergencyContactPhone: r.emergencyContactPhone || "",
      caregiverGenderPref: r.caregiverGenderPref || "ANY",
      mobilityNeeds: r.mobilityNeeds || "",
      personalCareNeeds: r.personalCareNeeds || "",
      specialInstructions: r.specialInstructions || "",
    });
    setShowForm(true);
  };

  const handleSaveRecipient = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const method = editingId ? "PATCH" : "POST";
    const payload = editingId
      ? { id: editingId, ...recForm, age: Number(recForm.age) }
      : { ...recForm, age: Number(recForm.age) };

    const res = await fetch("/api/recipients", {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const d = await res.json();
    if (res.ok) {
      setShowForm(false);
      setMsg({
        type: "ok",
        text: editingId ? "Care recipient updated." : "Care recipient added to your family profile.",
      });
      await loadAll();
    } else {
      setMsg({ type: "err", text: d.error || "Could not save care recipient." });
    }
  };

  const grantAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const res = await fetch("/api/family/authorizations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ recipientId, familyMobile, relationship }),
    });
    const d = await res.json();
    if (res.ok) {
      setMsg({ type: "ok", text: "Family authorization granted with explicit consent." });
      setFamilyMobile("");
      loadAll();
    } else {
      setMsg({ type: "err", text: d.error || "Authorization failed." });
    }
  };

  const revokeAccess = async (authorizationId: string) => {
    await fetch("/api/family/authorizations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ authorizationId, status: "REVOKED" }),
    });
    setMsg({ type: "ok", text: "Family access revoked." });
    loadAll();
  };

  if (loadingUser) {
    return <div className="mx-auto max-w-6xl px-4 py-16 text-center text-sm text-[#64736F]">Loading Family Dashboard...</div>;
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-[#1D2927]">Family Care Dashboard</h1>
        <p className="mt-2 text-sm text-[#64736F]">
          Sign in to manage parent profiles, book personal care, and control consent-based family access.
        </p>
        <Link href="/auth" className="mt-5 inline-block rounded-xl bg-[#0F625D] px-6 py-3 text-sm font-semibold text-white">
          Sign In / Register
        </Link>
      </div>
    );
  }

  const allRecipients = [...owned, ...authorized];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2.5 text-[#1D2927]">
            <Users className="h-7 w-7 text-[#0F625D]" /> Family Dashboard
          </h1>
          <p className="mt-1 text-sm text-[#64736F]">
            Manage parent profiles, consent-based family permissions, and visit reports.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#0F625D] bg-white px-4 py-2.5 text-sm font-semibold text-[#0F625D] hover:bg-[#E7F2EF]"
          >
            <Plus className="h-4 w-4" /> Add Care Recipient
          </button>
          <Link href="/book" className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F625D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#084C48]">
            <CalendarCheck className="h-4 w-4" /> Book Care for Parent
          </Link>
        </div>
      </div>

      {msg && (
        <div className={`rounded-xl p-3.5 text-sm border ${msg.type === "ok" ? "bg-[#E7F2EF] text-[#084C48] border-[#0F625D]/20" : "bg-red-50 text-red-800 border-red-200"}`}>
          {msg.text}
        </div>
      )}

      {/* Add / Edit Care Recipient Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto" role="dialog" aria-modal="true">
          <div className="my-8 w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E7E1D9] pb-3">
              <h2 className="text-lg font-bold text-[#1D2927]">
                {editingId ? "Edit Care Recipient" : "Add Care Recipient"}
              </h2>
              <button type="button" onClick={() => setShowForm(false)} aria-label="Close"><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleSaveRecipient} className="mt-4 grid gap-3.5 sm:grid-cols-2 text-sm">
              <div>
                <label className="block text-xs font-medium text-[#64736F]">Full Name *</label>
                <input required value={recForm.fullName} onChange={(e) => setRecForm({ ...recForm, fullName: e.target.value })} className="mt-1 w-full rounded-xl border border-[#E7E1D9] p-2.5" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#64736F]">Relationship *</label>
                <select value={recForm.relationship} onChange={(e) => setRecForm({ ...recForm, relationship: e.target.value })} className="mt-1 w-full rounded-xl border border-[#E7E1D9] p-2.5">
                  <option value="Mother">Mother</option>
                  <option value="Father">Father</option>
                  <option value="Spouse">Spouse</option>
                  <option value="Grandparent">Grandparent</option>
                  <option value="Self">Self</option>
                  <option value="Other Family Member">Other Family Member</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#64736F]">Age *</label>
                <input required type="number" min={1} max={120} value={recForm.age} onChange={(e) => setRecForm({ ...recForm, age: Number(e.target.value) })} className="mt-1 w-full rounded-xl border border-[#E7E1D9] p-2.5" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#64736F]">Gender (Care Preference) *</label>
                <select value={recForm.gender} onChange={(e) => setRecForm({ ...recForm, gender: e.target.value })} className="mt-1 w-full rounded-xl border border-[#E7E1D9] p-2.5">
                  <option value="FEMALE">Female</option>
                  <option value="MALE">Male</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#64736F]">Recipient Contact Phone (Optional)</label>
                <input value={recForm.contactPhone} onChange={(e) => setRecForm({ ...recForm, contactPhone: e.target.value })} className="mt-1 w-full rounded-xl border border-[#E7E1D9] p-2.5" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#64736F]">Preferred Caregiver Gender</label>
                <select value={recForm.caregiverGenderPref} onChange={(e) => setRecForm({ ...recForm, caregiverGenderPref: e.target.value })} className="mt-1 w-full rounded-xl border border-[#E7E1D9] p-2.5">
                  <option value="FEMALE">Female Caregiver</option>
                  <option value="MALE">Male Caregiver</option>
                  <option value="ANY">Any Verified Caregiver</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#64736F]">Home Address *</label>
                <input required value={recForm.address} onChange={(e) => setRecForm({ ...recForm, address: e.target.value })} className="mt-1 w-full rounded-xl border border-[#E7E1D9] p-2.5" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#64736F]">City *</label>
                <input required value={recForm.city} onChange={(e) => setRecForm({ ...recForm, city: e.target.value })} className="mt-1 w-full rounded-xl border border-[#E7E1D9] p-2.5" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#64736F]">6-Digit PIN Code *</label>
                <input required pattern="\d{6}" value={recForm.pinCode} onChange={(e) => setRecForm({ ...recForm, pinCode: e.target.value })} className="mt-1 w-full rounded-xl border border-[#E7E1D9] p-2.5" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#64736F]">Emergency Contact Name *</label>
                <input required value={recForm.emergencyContactName} onChange={(e) => setRecForm({ ...recForm, emergencyContactName: e.target.value })} className="mt-1 w-full rounded-xl border border-[#E7E1D9] p-2.5" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#64736F]">Emergency Contact Phone *</label>
                <input required value={recForm.emergencyContactPhone} onChange={(e) => setRecForm({ ...recForm, emergencyContactPhone: e.target.value })} className="mt-1 w-full rounded-xl border border-[#E7E1D9] p-2.5" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#64736F]">Mobility Assistance Needs (Optional)</label>
                <input value={recForm.mobilityNeeds} onChange={(e) => setRecForm({ ...recForm, mobilityNeeds: e.target.value })} placeholder="e.g. Uses walker, needs bathroom support" className="mt-1 w-full rounded-xl border border-[#E7E1D9] p-2.5" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#64736F]">Personal Hygiene Needs (Optional)</label>
                <input value={recForm.personalCareNeeds} onChange={(e) => setRecForm({ ...recForm, personalCareNeeds: e.target.value })} placeholder="e.g. Warm sponge bath, hair wash" className="mt-1 w-full rounded-xl border border-[#E7E1D9] p-2.5" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#64736F]">Additional Instructions (Optional)</label>
                <textarea rows={2} value={recForm.specialInstructions} onChange={(e) => setRecForm({ ...recForm, specialInstructions: e.target.value })} className="mt-1 w-full rounded-xl border border-[#E7E1D9] p-2.5" />
              </div>
              <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowForm(false)} className="rounded-xl border border-[#E7E1D9] px-4 py-2 font-medium">Cancel</button>
                <button type="submit" className="rounded-xl bg-[#0F625D] px-6 py-2 font-semibold text-white hover:bg-[#084C48]">
                  {editingId ? "Save Changes" : "Add Care Recipient"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Parents & Care Recipients Section */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-[#1D2927]">Parents &amp; Care Recipients</h2>
        {loading ? (
          <div className="rounded-2xl border border-[#E7E1D9] bg-white p-8 text-center text-sm text-[#64736F]">
            Loading care recipients...
          </div>
        ) : allRecipients.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#0F625D]/40 bg-white p-8 text-center space-y-3">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#E7F2EF] text-[#0F625D]">
              <Users className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-bold text-[#1D2927]">No Care Recipients Added Yet</h3>
            <p className="mx-auto max-w-md text-sm text-[#64736F]">
              Add your parent or elderly family member&apos;s profile to book personal hygiene care, manage caregiver preferences, and control family access.
            </p>
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F625D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#084C48]"
            >
              <Plus className="h-4 w-4" /> Add Your First Care Recipient
            </button>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {allRecipients.map((r) => {
              const initials = r.fullName.split(" ").map((p: string) => p[0]).join("").slice(0, 2).toUpperCase();
              const isOwner = !r.accessLevel;
              return (
                <div key={r.id} className="flex flex-col justify-between rounded-2xl border border-[#E7E1D9] bg-white p-5 shadow-xs space-y-4">
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#E7F2EF] text-sm font-bold text-[#0F625D]">
                          {initials}
                        </div>
                        <div>
                          <h3 className="font-bold text-[#1D2927]">{r.fullName}</h3>
                          <p className="text-xs text-[#64736F]">
                            {r.accessLevel ? r.accessLevel.relationship : r.relationship} • Age {r.age}
                          </p>
                        </div>
                      </div>
                      <span className="rounded-full bg-[#FAF8F5] border border-[#E7E1D9] px-2.5 py-0.5 text-[11px] font-semibold text-[#0F625D]">
                        {isOwner ? "Primary Owner" : "Authorized"}
                      </span>
                    </div>

                    <div className="mt-4 space-y-1.5 text-xs text-[#64736F]">
                      <p className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-[#0F625D]" /> {r.city} ({r.pinCode})
                      </p>
                      <p className="flex items-center gap-1.5">
                        <UserCheck className="h-3.5 w-3.5 text-[#0F625D]" /> Caregiver Pref: <strong>{r.caregiverGenderPref}</strong>
                      </p>
                      <p>Existing Bookings: <strong>{r._count?.bookings ?? 0}</strong></p>
                      {r.personalCareNeeds && <p className="line-clamp-2">Needs: {r.personalCareNeeds}</p>}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 border-t border-[#E7E1D9] pt-3 text-xs">
                    {isOwner && (
                      <button
                        type="button"
                        onClick={() => openEditModal(r)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E7E1D9] px-3 py-1.5 font-medium hover:bg-[#FAF8F5]"
                      >
                        <Edit3 className="h-3.5 w-3.5" /> Edit Details
                      </button>
                    )}
                    <Link
                      href="/book"
                      className="inline-flex items-center gap-1 rounded-lg bg-[#0F625D] px-3 py-1.5 font-semibold text-white hover:bg-[#084C48]"
                    >
                      Book Care
                    </Link>
                    <Link
                      href="/dashboard"
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E7E1D9] px-3 py-1.5 font-medium hover:bg-[#FAF8F5]"
                    >
                      Bookings
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Grant / Revoke Family Access */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#E7E1D9] bg-white p-6 space-y-4">
          <h2 className="text-lg font-bold flex items-center gap-2 text-[#1D2927]">
            <ShieldCheck className="h-5 w-5 text-[#0F625D]" /> Grant / Revoke Family Access
          </h2>
          <p className="text-xs text-[#64736F]">
            Only the primary account holder can authorize a registered family member. Access can be revoked anytime.
          </p>
          <form onSubmit={grantAccess} className="space-y-3 text-sm">
            <select
              required
              value={recipientId}
              onChange={(e) => setRecipientId(e.target.value)}
              className="w-full rounded-xl border border-[#E7E1D9] p-2.5"
            >
              <option value="">-- Select Care Recipient --</option>
              {owned.map((r) => (
                <option key={r.id} value={r.id}>{r.fullName}</option>
              ))}
            </select>
            <input
              required
              placeholder="Family Member Registered Mobile (10 digits)"
              value={familyMobile}
              onChange={(e) => setFamilyMobile(e.target.value)}
              className="w-full rounded-xl border border-[#E7E1D9] p-2.5"
            />
            <input
              required
              placeholder="Relationship (e.g. Son, Daughter)"
              value={relationship}
              onChange={(e) => setRelationship(e.target.value)}
              className="w-full rounded-xl border border-[#E7E1D9] p-2.5"
            />
            <button
              type="submit"
              disabled={owned.length === 0}
              className="w-full rounded-xl bg-[#0F625D] py-2.5 font-semibold text-white hover:bg-[#084C48] disabled:opacity-50"
            >
              Authorize Family Member
            </button>
          </form>

          {granted.length > 0 && (
            <div className="space-y-2 pt-2">
              {granted.map((g) => (
                <div key={g.id} className="flex items-center justify-between rounded-xl border border-[#E7E1D9] p-3 text-xs">
                  <div>
                    <strong>{g.familyUser.fullName}</strong> ({g.relationship}) • <span className="font-semibold text-[#0F625D]">{g.status}</span>
                  </div>
                  {g.status === "ACTIVE" && (
                    <button type="button" onClick={() => revokeAccess(g.id)} className="font-semibold text-red-700 hover:underline">
                      Revoke
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Visit History & Consent-Based Care Reports */}
        <div className="rounded-2xl border border-[#E7E1D9] bg-white p-6 space-y-4">
          <h2 className="text-lg font-bold flex items-center gap-2 text-[#1D2927]">
            <FileText className="h-5 w-5 text-[#0F625D]" /> Visit History &amp; Care Reports
          </h2>
          {bookings.length === 0 ? (
            <div className="rounded-xl bg-[#FAF8F5] p-6 text-center text-xs text-[#64736F] border border-[#E7E1D9]">
              No visits booked yet. Once a visit is scheduled or completed, its status and consent-based care report will appear here.
            </div>
          ) : (
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {bookings.map((b) => (
                <div key={b.id} className="rounded-xl bg-[#FAF8F5] p-4 border border-[#E7E1D9] text-sm">
                  <div className="flex justify-between font-semibold">
                    <span>{b.bookingCode} • {b.recipient?.fullName}</span>
                    <span className="text-xs text-[#0F625D]">{b.status}</span>
                  </div>
                  <p className="text-xs text-[#64736F] mt-1">
                    {new Date(b.scheduledDate).toDateString()} at {b.timeSlot} • Caregiver: {b.caregiver?.user?.fullName || "Pending Assignment"}
                    {b.caregiver?.experienceYears ? ` (${b.caregiver.experienceYears} yrs exp • ${b.caregiver.ratingAverage || "—"}★)` : ""}
                  </p>
                  {(b.arrivalOtp || b.checkInAt) && (
                    <p className="mt-1 text-[11px] text-[#0F625D]">
                      Arrival OTP: <strong>{b.arrivalOtp || "—"}</strong> • Completion OTP: <strong>{b.completionOtp || "—"}</strong>
                      {b.checkInAt ? ` • Checked in: ${new Date(b.checkInAt).toLocaleTimeString()}` : ""}
                      {b.checkOutAt ? ` • Completed: ${new Date(b.checkOutAt).toLocaleTimeString()}` : ""}
                    </p>
                  )}
                  {b.careReport && b.recipient?.consentCareReports ? (
                    <p className="mt-2 rounded-lg bg-white p-2.5 text-xs text-[#1D2927] border border-[#E7E1D9]">
                      <strong>Care Report ({b.careReport.visitStartTime} – {b.careReport.visitEndTime}):</strong>{" "}
                      {b.careReport.observations}
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Care Routine Planner & Peace-of-Mind Notifications */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#E7E1D9] bg-white p-6 space-y-4">
          <h2 className="text-lg font-bold flex items-center gap-2 text-[#1D2927]">
            <Clock className="h-5 w-5 text-[#0F625D]" /> Care Routine Planner
          </h2>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!routineForm.recipientId) return;
              const res = await fetch("/api/recurring", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(routineForm),
              });
              if (res.ok) {
                setMsg({ type: "ok", text: "Recurring personal hygiene routine scheduled with family reminder." });
                loadAll();
              }
            }}
            className="grid gap-2.5 sm:grid-cols-3 text-xs"
          >
            <select
              required
              value={routineForm.recipientId}
              onChange={(e) => setRoutineForm({ ...routineForm, recipientId: e.target.value })}
              className="rounded-xl border border-[#E7E1D9] p-2.5"
            >
              <option value="">Select Parent</option>
              {allRecipients.map((r) => (
                <option key={r.id} value={r.id}>{r.fullName}</option>
              ))}
            </select>
            <select
              value={routineForm.frequency}
              onChange={(e) => setRoutineForm({ ...routineForm, frequency: e.target.value })}
              className="rounded-xl border border-[#E7E1D9] p-2.5"
            >
              <option value="DAILY">Daily</option>
              <option value="WEEKLY">Weekly</option>
              <option value="WEEKDAYS">Weekdays</option>
            </select>
            <button type="submit" className="rounded-xl bg-[#0F625D] px-3 py-2.5 font-semibold text-white">
              + Add Routine
            </button>
          </form>

          <div className="space-y-2 text-xs">
            {schedules.length === 0 ? (
              <p className="text-[#64736F]">No recurring routines scheduled yet.</p>
            ) : (
              schedules.map((s) => (
                <div key={s.id} className="flex items-center justify-between rounded-xl border border-[#E7E1D9] bg-[#FAF8F5] p-3">
                  <div>
                    <strong>{s.recipientName}</strong> • {s.frequency} at {s.timeSlot} ({s.status})
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch("/api/recurring", {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            scheduleId: s.id,
                            status: s.status === "ACTIVE" ? "PAUSED" : "ACTIVE",
                          }),
                        });
                        loadAll();
                      }}
                      className="text-[#0F625D] font-semibold underline"
                    >
                      {s.status === "ACTIVE" ? "Pause" : "Resume"}
                    </button>
                    {s.status !== "CANCELLED" && (
                      <button
                        type="button"
                        onClick={async () => {
                          await fetch("/api/recurring", {
                            method: "PATCH",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ scheduleId: s.id, status: "CANCELLED" }),
                          });
                          loadAll();
                        }}
                        className="text-red-700 underline"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E7E1D9] bg-white p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold flex items-center gap-2 text-[#1D2927]">
              <Bell className="h-5 w-5 text-[#0F625D]" /> Family Notifications
            </h2>
            {(() => {
              const waUrl = buildWhatsAppSupportUrl();
              return waUrl ? (
                <a href={waUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg bg-[#16A34A] px-3 py-1.5 text-xs font-semibold text-white">
                  <MessageCircle className="h-3.5 w-3.5" /> WhatsApp Support
                </a>
              ) : null;
            })()}
          </div>
          {notifications.length === 0 ? (
            <p className="text-xs text-[#64736F]">No notifications yet.</p>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto text-xs">
              {notifications.map((n) => (
                <div key={n.id} className="rounded-xl border border-[#E7E1D9] bg-[#FAF8F5] p-3">
                  <strong className="block text-[#0F625D]">{n.title}</strong>
                  <span className="text-[#64736F]">{n.message}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
