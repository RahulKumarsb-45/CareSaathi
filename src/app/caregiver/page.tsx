"use client";

import React, { useEffect, useState } from "react";
import { ShieldCheck, GraduationCap, Wallet, CheckCircle2 } from "lucide-react";
import { useApp } from "@/components/AppProvider";

export default function CaregiverPortalPage() {
  const { user } = useApp();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [cgData, setCgData] = useState<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [bookings, setBookings] = useState<any[]>([]);
  const [reportObs, setReportObs] = useState<Record<string, string>>({});
  const [otpInputs, setOtpInputs] = useState<Record<string, { arrival?: string; completion?: string }>>({});
  const [banner, setBanner] = useState("");

  // Public Caregiver Application Form
  const [appForm, setAppForm] = useState({
    fullName: "",
    mobile: "",
    gender: "FEMALE",
    city: "Patna",
    pinCode: "800001",
    education: "12th Pass",
    experienceYears: 2,
    referenceName: "",
    referencePhone: "",
  });

  const loadCaregiver = async () => {
    const [cRes, bRes] = await Promise.all([fetch("/api/caregivers"), fetch("/api/bookings")]);
    if (cRes.ok) setCgData(await cRes.json());
    if (bRes.ok) setBookings((await bRes.json()).bookings || []);
  };

  useEffect(() => {
    if (user?.role === "CAREGIVER") loadCaregiver();
  }, [user]);

  const submitApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/caregivers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "APPLY", ...appForm }),
    });
    if (res.ok) {
      setBanner("Application submitted! Our recruitment team will review your identity & references.");
      setAppForm({ ...appForm, fullName: "", mobile: "", referenceName: "", referencePhone: "" });
    }
  };

  const updateVisitStatus = async (bookingId: string, status: string) => {
    const otps = otpInputs[bookingId] || {};
    const res = await fetch(`/api/bookings/${bookingId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "CAREGIVER_STATUS",
        status,
        consentVerifiedAtVisit: true,
        arrivalOtp: otps.arrival,
        completionOtp: otps.completion,
      }),
    });
    const d = await res.json();
    setBanner(res.ok ? `Visit updated to ${status}` : d.error);
    loadCaregiver();
  };

  const submitCareReport = async (bookingId: string) => {
    const res = await fetch("/api/care-reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bookingId,
        servicePerformed: "Non-clinical personal hygiene assistance",
        visitStartTime: "09:00 AM",
        visitEndTime: "10:00 AM",
        tasksCompleted: ["Hygiene check", "Warm water bath / sponge"],
        observations: reportObs[bookingId] || "Completed respectfully with recipient comfort.",
      }),
    });
    if (res.ok) {
      setBanner("Care report submitted.");
      loadCaregiver();
    }
  };

  const completeQuiz = async (moduleId: string) => {
    const res = await fetch("/api/caregivers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "SUBMIT_QUIZ", moduleId, answers: [1] }),
    });
    const d = await res.json();
    setBanner(`Quiz completed: ${d.scorePercent}% (${d.passed ? "PASSED" : "Try again"})`);
    loadCaregiver();
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 space-y-8">
      {banner && <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">{banner}</div>}

      {user?.role === "CAREGIVER" && cgData?.caregiver ? (
        <div className="space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold">Caregiver Portal</h1>
              <p className="text-sm text-[#4b5c57]">
                Verification: <strong>{cgData.caregiver.verificationStatus}</strong> • Training: <strong>{cgData.caregiver.trainingStatus}</strong>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={async () => {
                  const res = await fetch("/api/caregivers", {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      action: "UPDATE_AVAILABILITY",
                      isAvailable: !cgData.caregiver.isAvailable,
                    }),
                  });
                  if (res.ok) {
                    setBanner(
                      !cgData.caregiver.isAvailable
                        ? "You are now marked Available for bookings."
                        : "You are now marked Unavailable."
                    );
                    loadCaregiver();
                  }
                }}
                className={`rounded-xl px-4 py-2 text-xs font-semibold text-white ${
                  cgData.caregiver.isAvailable ? "bg-[#0F625D]" : "bg-gray-500"
                }`}
              >
                {cgData.caregiver.isAvailable ? "Available for Visits" : "Unavailable"}
              </button>
              <div className="flex items-center gap-2 rounded-xl bg-white border border-[#E7E1D9] px-4 py-2 text-sm">
                <ShieldCheck className="h-5 w-5 text-[#0F625D]" />
                <span>Rating: <strong>{cgData.caregiver.ratingAverage || "—"} ★</strong></span>
              </div>
            </div>
          </div>

          {/* Caregiver Profile Summary */}
          <section className="rounded-2xl border border-[#E7E1D9] bg-white p-6 grid gap-4 sm:grid-cols-4 text-xs">
            <div>
              <span className="text-[#64736F] block">Caregiver Name</span>
              <strong className="text-sm text-[#1D2927]">{user.fullName}</strong>
            </div>
            <div>
              <span className="text-[#64736F] block">City &amp; Contact</span>
              <strong className="text-sm text-[#1D2927]">{cgData.caregiver.city?.name || user.city || "Patna"} • {user.mobile}</strong>
            </div>
            <div>
              <span className="text-[#64736F] block">Experience</span>
              <strong className="text-sm text-[#1D2927]">{cgData.caregiver.experienceYears} years</strong>
            </div>
            <div>
              <span className="text-[#64736F] block">Service PIN Areas</span>
              <strong className="text-sm text-[#1D2927]">{cgData.caregiver.serviceAreas}</strong>
            </div>
          </section>

          {/* Assignments */}
          <section className="rounded-2xl border border-[#e2ddd5] bg-white p-6 space-y-4">
            <h2 className="text-xl font-bold">Assigned Visits & Check-In / Check-Out</h2>
            {bookings.length === 0 ? (
              <p className="text-sm text-[#4b5c57]">No assigned visits yet.</p>
            ) : (
              bookings.map((b) => (
                <div key={b.id} className="rounded-xl bg-[#faf8f5] p-4 border border-[#e2ddd5] space-y-3 text-sm">
                  <div className="flex flex-wrap justify-between gap-2">
                    <div>
                      <strong>{b.bookingCode}</strong> — {b.recipient?.fullName} ({b.timeSlot})
                      <p className="text-xs text-[#4b5c57]">{b.addressSnapshot} • Instructions: {b.instructions || "None"}</p>
                      <p className="text-xs font-semibold text-[#0F625D] mt-0.5">
                        Payment: {b.paymentMethod} ({b.paymentStatus}) • Amount: ₹{b.totalAmount}
                      </p>
                    </div>
                    <span className="rounded-full bg-white border px-3 py-1 text-xs font-bold">{b.status}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button type="button" onClick={() => updateVisitStatus(b.id, "CAREGIVER_ON_THE_WAY")} className="rounded-lg border bg-white px-3 py-1.5 text-xs font-semibold">On the Way</button>
                    {!b.checkInAt && (
                      <div className="flex items-center gap-1.5">
                        <input
                          placeholder="Arrival OTP"
                          maxLength={4}
                          value={otpInputs[b.id]?.arrival || ""}
                          onChange={(e) =>
                            setOtpInputs({
                              ...otpInputs,
                              [b.id]: { ...otpInputs[b.id], arrival: e.target.value },
                            })
                          }
                          className="w-24 rounded-lg border bg-white px-2.5 py-1.5 text-xs"
                        />
                        <button type="button" onClick={() => updateVisitStatus(b.id, "SERVICE_STARTED")} className="rounded-lg bg-[#0F625D] px-3 py-1.5 text-xs font-semibold text-white">
                          Verify Arrival &amp; Start
                        </button>
                      </div>
                    )}
                    {b.checkInAt && !b.checkOutAt && (
                      <div className="flex items-center gap-1.5">
                        <input
                          placeholder="Completion OTP"
                          maxLength={4}
                          value={otpInputs[b.id]?.completion || ""}
                          onChange={(e) =>
                            setOtpInputs({
                              ...otpInputs,
                              [b.id]: { ...otpInputs[b.id], completion: e.target.value },
                            })
                          }
                          className="w-28 rounded-lg border bg-white px-2.5 py-1.5 text-xs"
                        />
                        <button type="button" onClick={() => updateVisitStatus(b.id, "SERVICE_COMPLETED")} className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white">
                          Verify Completion &amp; End
                        </button>
                      </div>
                    )}
                    {b.paymentMethod === "COD" &&
                      b.status === "SERVICE_COMPLETED" &&
                      b.paymentStatus === "COD_PENDING" && (
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await fetch("/api/payments", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                mode: "CAREGIVER_COLLECT_COD",
                                bookingId: b.id,
                              }),
                            });
                            const d = await res.json();
                            setBanner(
                              res.ok
                                ? `Recorded ₹${b.totalAmount} cash collection.`
                                : d.error || "Failed to record cash"
                            );
                            loadCaregiver();
                          }}
                          className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                        >
                          Record Cash Collection (₹{b.totalAmount})
                        </button>
                      )}
                  </div>
                  {b.status === "SERVICE_COMPLETED" && !b.careReport && (
                    <div className="flex gap-2 pt-2">
                      <input
                        placeholder="Non-clinical visit observations..."
                        value={reportObs[b.id] || ""}
                        onChange={(e) => setReportObs({ ...reportObs, [b.id]: e.target.value })}
                        className="flex-1 rounded-lg border bg-white p-2 text-xs"
                      />
                      <button type="button" onClick={() => submitCareReport(b.id)} className="rounded-lg bg-[#c26d3d] px-3 py-1.5 text-xs font-semibold text-white">
                        Submit Care Report
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </section>

          {/* Training & Payouts */}
          <div className="grid gap-6 md:grid-cols-2">
            <section className="rounded-2xl border border-[#e2ddd5] bg-white p-6 space-y-3">
              <h2 className="flex items-center gap-2 text-lg font-bold"><GraduationCap className="h-5 w-5 text-[#0f5c58]" /> Mandatory Training Modules</h2>
              {cgData.trainingModules?.map((m: { id: string; titleEn: string; topic: string }) => {
                const done = cgData.caregiver.trainingRecords?.find((r: { moduleId: string; passed: boolean }) => r.moduleId === m.id && r.passed);
                return (
                  <div key={m.id} className="flex items-center justify-between rounded-xl border p-3 text-xs">
                    <div>
                      <strong className="block">{m.titleEn}</strong>
                      <span className="text-[#4b5c57]">{m.topic}</span>
                    </div>
                    {done ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold"><CheckCircle2 className="h-4 w-4" /> Passed</span>
                    ) : (
                      <button type="button" onClick={() => completeQuiz(m.id)} className="rounded-lg bg-[#0f5c58] px-3 py-1.5 text-white">
                        Take Quiz
                      </button>
                    )}
                  </div>
                );
              })}
            </section>

            <section className="rounded-2xl border border-[#e2ddd5] bg-white p-6 space-y-3">
              <h2 className="flex items-center gap-2 text-lg font-bold"><Wallet className="h-5 w-5 text-[#0f5c58]" /> Earnings & Payouts</h2>
              {cgData.caregiver.payouts?.map((p: { id: string; netPayable: number; status: string; grossAmount: number }) => (
                <div key={p.id} className="flex items-center justify-between rounded-xl bg-[#faf8f5] p-3 text-xs border">
                  <span>Net Payable: <strong>₹{p.netPayable}</strong> (Gross ₹{p.grossAmount})</span>
                  <span className="font-bold text-[#0f5c58]">{p.status}</span>
                </div>
              ))}
            </section>
          </div>
        </div>
      ) : (
        <div className="mx-auto max-w-2xl rounded-3xl border border-[#e2ddd5] bg-white p-8">
          <h1 className="text-2xl font-bold text-[#0f5c58]">Apply to Become a Care Saathi Caregiver</h1>
          <p className="mt-1 text-sm text-[#4b5c57]">
            Join our verified, dignified non-clinical personal care team. All applicants undergo identity verification, reference checks, and mandatory training.
          </p>
          <form onSubmit={submitApplication} className="mt-6 grid gap-4 sm:grid-cols-2 text-sm">
            <input required placeholder="Full Name" value={appForm.fullName} onChange={(e) => setAppForm({ ...appForm, fullName: e.target.value })} className="rounded-xl border p-2.5" />
            <input required placeholder="Mobile Number" value={appForm.mobile} onChange={(e) => setAppForm({ ...appForm, mobile: e.target.value })} className="rounded-xl border p-2.5" />
            <select value={appForm.gender} onChange={(e) => setAppForm({ ...appForm, gender: e.target.value })} className="rounded-xl border p-2.5">
              <option value="FEMALE">Female Caregiver</option>
              <option value="MALE">Male Caregiver</option>
            </select>
            <input required placeholder="City (e.g. Patna)" value={appForm.city} onChange={(e) => setAppForm({ ...appForm, city: e.target.value })} className="rounded-xl border p-2.5" />
            <input required placeholder="PIN Code" value={appForm.pinCode} onChange={(e) => setAppForm({ ...appForm, pinCode: e.target.value })} className="rounded-xl border p-2.5" />
            <input required type="number" placeholder="Years of Experience" value={appForm.experienceYears} onChange={(e) => setAppForm({ ...appForm, experienceYears: Number(e.target.value) })} className="rounded-xl border p-2.5" />
            <input placeholder="Reference Name" value={appForm.referenceName} onChange={(e) => setAppForm({ ...appForm, referenceName: e.target.value })} className="rounded-xl border p-2.5" />
            <input placeholder="Reference Phone" value={appForm.referencePhone} onChange={(e) => setAppForm({ ...appForm, referencePhone: e.target.value })} className="rounded-xl border p-2.5" />
            <button type="submit" className="rounded-xl bg-[#0f5c58] py-3 font-semibold text-white sm:col-span-2">
              Submit Caregiver Application
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
