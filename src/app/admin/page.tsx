"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { BarChart3, Download, ShieldAlert, Users, Building2, Settings } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { AdminCoverageMap } from "@/components/AdminCoverageMap";

export default function AdminDashboardPage() {
  const { user } = useApp();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [ops, setOps] = useState<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [cgData, setCgData] = useState<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [incidents, setIncidents] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [payments, setPayments] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [allBookings, setAllBookings] = useState<any[]>([]);
  const [payFilter, setPayFilter] = useState<"ALL" | "UPI" | "COD">("ALL");
  const [upiIdInput, setUpiIdInput] = useState("");
  const [upiNameInput, setUpiNameInput] = useState("Care Saathi");
  const [tab, setTab] = useState<"OVERVIEW" | "PAYMENTS" | "RECRUITMENT" | "FINANCE" | "CRM" | "CONFIG">("OVERVIEW");
  const [msg, setMsg] = useState("");

  // Quick forms
  const [couponCode, setCouponCode] = useState("");
  const [couponVal, setCouponVal] = useState(100);
  const [expenseDesc, setExpenseDesc] = useState("");
  const [expenseAmt, setExpenseAmt] = useState(500);
  const [leadName, setLeadName] = useState("");
  const [leadPhone, setLeadPhone] = useState("");
  const [newCityName, setNewCityName] = useState("");
  const [newCityState, setNewCityState] = useState("");
  const [areaCityId, setAreaCityId] = useState("");
  const [areaName, setAreaName] = useState("");
  const [areaPins, setAreaPins] = useState("");

  const loadAdmin = async () => {
    const [oRes, cRes, iRes, pRes, psRes, bRes] = await Promise.all([
      fetch("/api/admin/operations"),
      fetch("/api/caregivers"),
      fetch("/api/incidents"),
      fetch("/api/payments"),
      fetch("/api/payments/settings"),
      fetch("/api/bookings"),
    ]);
    if (oRes.ok) setOps(await oRes.json());
    if (cRes.ok) setCgData(await cRes.json());
    if (iRes.ok) setIncidents((await iRes.json()).incidents || []);
    if (pRes.ok) setPayments((await pRes.json()).payments || []);
    if (bRes.ok) setAllBookings((await bRes.json()).bookings || []);
    if (psRes.ok) {
      const ps = await psRes.json();
      setUpiIdInput(ps.businessUpiId || "");
      setUpiNameInput(ps.businessDisplayName || "Care Saathi");
    }
  };

  useEffect(() => {
    if (user && (user.role === "ADMIN" || user.role === "OPS_MANAGER")) {
      loadAdmin();
    }
  }, [user]);

  const adminPost = async (payload: Record<string, unknown>, successText: string) => {
    const res = await fetch("/api/admin/operations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const d = await res.json();
    if (res.ok) {
      setMsg(successText);
      loadAdmin();
    } else {
      setMsg(d.error || "Operation failed");
    }
  };

  const exportCsv = () => {
    if (!ops?.metrics) return;
    const rows = [
      ["Metric", "Value"],
      ["Total Customers", ops.metrics.totalCustomers],
      ["Verified Caregivers", ops.metrics.verifiedCaregivers],
      ["Total Bookings", ops.metrics.totalBookings],
      ["Gross Booking Revenue (INR)", ops.metrics.grossBookingRevenue],
      ["Subscription Revenue (INR)", ops.metrics.subscriptionRevenue],
      ["Platform Commission (INR)", ops.metrics.platformCommission],
      ["Caregiver Payables (INR)", ops.metrics.caregiverPayables],
      ["Operational Expenses (INR)", ops.metrics.totalExpenses],
      ["Estimated Operating Profit (INR)", ops.metrics.estimatedOperatingProfit],
    ];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "care-saathi-financial-report.csv";
    a.click();
  };

  if (!user || (user.role !== "ADMIN" && user.role !== "OPS_MANAGER")) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold">Authorized Admin Access Required</h1>
        <Link href="/auth" className="mt-4 inline-block rounded-xl bg-[#0f5c58] px-6 py-3 text-white">Sign In as Admin</Link>
      </div>
    );
  }

  const m = ops?.metrics || {};

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Admin, Operations & Founder Dashboard</h1>
          <p className="text-sm text-[#4b5c57]">Real-time database metrics • Pilot Launch Control</p>
        </div>
        <button type="button" onClick={exportCsv} className="inline-flex items-center gap-2 rounded-xl border bg-white px-4 py-2 text-xs font-semibold">
          <Download className="h-4 w-4" /> Export Financial CSV
        </button>
      </div>

      {msg && <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">{msg}</div>}

      <div className="flex flex-wrap gap-2 border-b border-[#e2ddd5] pb-3 text-xs font-semibold">
        {(["OVERVIEW", "PAYMENTS", "RECRUITMENT", "FINANCE", "CRM", "CONFIG"] as const).map((tName) => (
          <button
            key={tName}
            type="button"
            onClick={() => setTab(tName)}
            className={`rounded-xl px-4 py-2 ${tab === tName ? "bg-[#0f5c58] text-white" : "bg-white border"}`}
          >
            {tName}
          </button>
        ))}
      </div>

      {tab === "OVERVIEW" && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border bg-white p-5">
              <div className="flex items-center gap-2 text-xs text-[#4b5c57]"><Users className="h-4 w-4" /> Customers</div>
              <div className="mt-1 text-2xl font-extrabold text-[#0f5c58]">{m.totalCustomers ?? 0}</div>
            </div>
            <div className="rounded-2xl border bg-white p-5">
              <div className="flex items-center gap-2 text-xs text-[#4b5c57]"><BarChart3 className="h-4 w-4" /> Bookings (Completed)</div>
              <div className="mt-1 text-2xl font-extrabold text-[#0f5c58]">{m.totalBookings ?? 0} ({m.completedBookings ?? 0})</div>
            </div>
            <div className="rounded-2xl border bg-white p-5">
              <div className="text-xs text-[#4b5c57]">Gross Booking Value</div>
              <div className="mt-1 text-2xl font-extrabold">₹{m.grossBookingRevenue ?? 0}</div>
            </div>
            <div className="rounded-2xl border bg-white p-5">
              <div className="text-xs text-[#4b5c57]">Est. Operating Profit (Comm + Sub - Exp)</div>
              <div className="mt-1 text-2xl font-extrabold text-emerald-700">₹{m.estimatedOperatingProfit ?? 0}</div>
            </div>
          </div>

          <div className="rounded-2xl border bg-white p-6">
            <h2 className="flex items-center gap-2 text-lg font-bold text-red-700"><ShieldAlert className="h-5 w-5" /> Safety Incidents & Escalations</h2>
            <div className="mt-3 space-y-2 text-xs">
              {incidents.length === 0 ? <p>No open incidents.</p> : incidents.map((inc) => (
                <div key={inc.id} className="flex items-center justify-between rounded-xl border p-3">
                  <div>
                    <strong>{inc.category} ({inc.severity})</strong>: {inc.description}
                  </div>
                  <span className="font-bold">{inc.status}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border bg-white p-6">
            <h2 className="text-lg font-bold text-[#1D2927]">Visit Verification Records (Arrival &amp; Completion OTPs)</h2>
            <div className="mt-3 space-y-2 text-xs">
              {allBookings.length === 0 ? (
                <p className="text-[#64736F]">No visit records yet.</p>
              ) : (
                allBookings.slice(0, 15).map((b) => (
                  <div key={b.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3">
                    <div>
                      <strong>{b.bookingCode}</strong> ({b.status}) • Caregiver: {b.caregiver?.user?.fullName || "Unassigned"}
                    </div>
                    <div className="text-[#64736F]">
                      Check-In: {b.checkInAt ? new Date(b.checkInAt).toLocaleString() : "Pending"} • Check-Out:{" "}
                      {b.checkOutAt ? new Date(b.checkOutAt).toLocaleString() : "Pending"}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {tab === "PAYMENTS" && (
        <div className="space-y-6">
          {/* Business UPI Settings */}
          <div className="rounded-2xl border bg-white p-6 space-y-3">
            <h2 className="text-lg font-bold">Business UPI Settings</h2>
            <div className="flex flex-wrap gap-3 text-xs">
              <input
                placeholder="Business UPI ID (e.g. caresaathi@sbi)"
                value={upiIdInput}
                onChange={(e) => setUpiIdInput(e.target.value)}
                className="flex-1 min-w-[220px] rounded-xl border p-2.5"
              />
              <input
                placeholder="Business Display Name"
                value={upiNameInput}
                onChange={(e) => setUpiNameInput(e.target.value)}
                className="w-52 rounded-xl border p-2.5"
              />
              <button
                type="button"
                onClick={async () => {
                  const res = await fetch("/api/payments/settings", {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      businessUpiId: upiIdInput,
                      businessDisplayName: upiNameInput,
                    }),
                  });
                  const d = await res.json();
                  setMsg(res.ok ? "Business UPI settings saved." : d.error || "Failed to save");
                }}
                className="rounded-xl bg-[#0F625D] px-5 py-2.5 font-semibold text-white"
              >
                Save UPI Settings
              </button>
            </div>
          </div>

          {/* Payments Table / Cards */}
          <div className="rounded-2xl border bg-white p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-bold">UPI &amp; COD Payment Verification</h2>
              <div className="flex gap-2 text-xs">
                {(["ALL", "UPI", "COD"] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setPayFilter(f)}
                    className={`rounded-lg px-3 py-1.5 font-semibold ${payFilter === f ? "bg-[#0F625D] text-white" : "border bg-[#FAF8F5]"}`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3 text-xs">
              {payments
                .filter((p) => payFilter === "ALL" || p.paymentMethod === payFilter)
                .map((p) => (
                  <div key={p.id} className="rounded-xl border p-4 flex flex-wrap items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="font-bold text-sm">
                        {p.booking?.bookingCode || "Subscription"} • ₹{p.amount} ({p.paymentMethod})
                      </div>
                      <div className="text-[#64736F]">
                        Customer: {p.user?.fullName} ({p.user?.mobile}) • Status: <strong className="text-[#0F625D]">{p.paymentStatus}</strong>
                      </div>
                      {p.upiTransactionId && (
                        <div>UPI Ref: <strong>{p.upiTransactionId}</strong> ({p.upiApp})</div>
                      )}
                      {p.paymentProof && (
                        <a href={p.paymentProof} target="_blank" rel="noreferrer" className="text-[#0F625D] underline">
                          View Payment Screenshot
                        </a>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {p.paymentMethod === "UPI" && p.paymentStatus === "VERIFICATION_PENDING" && (
                        <>
                          <button
                            type="button"
                            onClick={async () => {
                              await fetch("/api/payments", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ mode: "ADMIN_VERIFY_UPI", paymentId: p.id, decision: "APPROVED" }),
                              });
                              setMsg("UPI payment verified.");
                              loadAdmin();
                            }}
                            className="rounded-lg bg-emerald-700 px-3 py-1.5 font-semibold text-white"
                          >
                            Verify UPI
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await fetch("/api/payments", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  mode: "ADMIN_VERIFY_UPI",
                                  paymentId: p.id,
                                  decision: "REJECTED",
                                  rejectionReason: "Transaction ID not found in bank statement.",
                                }),
                              });
                              setMsg("UPI payment rejected.");
                              loadAdmin();
                            }}
                            className="rounded-lg bg-red-700 px-3 py-1.5 font-semibold text-white"
                          >
                            Reject
                          </button>
                        </>
                      )}

                      {p.paymentMethod === "COD" && ["COD_PENDING", "CASH_COLLECTED"].includes(p.paymentStatus) && (
                        <>
                          <button
                            type="button"
                            onClick={async () => {
                              await fetch("/api/payments", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ mode: "ADMIN_RECONCILE_COD", paymentId: p.id, status: "PAYMENT_COMPLETED" }),
                              });
                              setMsg("COD marked completed.");
                              loadAdmin();
                            }}
                            className="rounded-lg bg-emerald-700 px-3 py-1.5 font-semibold text-white"
                          >
                            Mark COD Completed
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await fetch("/api/payments", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ mode: "ADMIN_RECONCILE_COD", paymentId: p.id, status: "COD_COLLECTION_DISPUTED" }),
                              });
                              setMsg("COD marked disputed.");
                              loadAdmin();
                            }}
                            className="rounded-lg border border-red-600 px-3 py-1.5 font-semibold text-red-700"
                          >
                            Dispute COD
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {tab === "RECRUITMENT" && (
        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border bg-white p-6 space-y-3">
            <h2 className="text-lg font-bold">Caregiver Applications</h2>
            {cgData?.applications?.map((a: { id: string; fullName: string; city: string; status: string }) => (
              <div key={a.id} className="flex items-center justify-between rounded-xl border p-3 text-xs">
                <div><strong>{a.fullName}</strong> ({a.city}) — {a.status}</div>
                {a.status === "APPLIED" && (
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch("/api/caregivers", {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ action: "UPDATE_APPLICATION", applicationId: a.id, status: "APPROVED" }),
                      });
                      loadAdmin();
                    }}
                    className="rounded-lg bg-[#0f5c58] px-3 py-1 text-white"
                  >
                    Approve to Onboarding
                  </button>
                )}
              </div>
            ))}
          </div>
          <div className="rounded-2xl border bg-white p-6 space-y-3">
            <h2 className="text-lg font-bold">Caregiver Verification Roster</h2>
            {cgData?.caregivers?.map((c: { id: string; verificationStatus: string; trainingStatus: string; user: { fullName: string } }) => (
              <div key={c.id} className="flex items-center justify-between rounded-xl border p-3 text-xs">
                <div><strong>{c.user.fullName}</strong> • {c.verificationStatus} • Training: {c.trainingStatus}</div>
                {c.verificationStatus !== "VERIFIED" && (
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch("/api/caregivers", {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ action: "UPDATE_CAREGIVER_VERIFICATION", caregiverId: c.id, verificationStatus: "VERIFIED" }),
                      });
                      loadAdmin();
                    }}
                    className="rounded-lg bg-emerald-700 px-3 py-1 text-white"
                  >
                    Mark Verified
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "FINANCE" && (
        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border bg-white p-6 space-y-3">
            <h2 className="text-lg font-bold">Caregiver Payout Approvals</h2>
            {ops?.payouts?.map((p: { id: string; netPayable: number; status: string; caregiver: { user: { fullName: string } }; booking: { bookingCode: string } }) => (
              <div key={p.id} className="flex items-center justify-between rounded-xl border p-3 text-xs">
                <div><strong>{p.caregiver.user.fullName}</strong> ({p.booking.bookingCode}) — ₹{p.netPayable} [{p.status}]</div>
                {p.status === "PENDING" && (
                  <button type="button" onClick={() => adminPost({ action: "APPROVE_PAYOUT", payoutId: p.id }, "Payout approved")} className="rounded-lg bg-[#0f5c58] px-3 py-1 text-white">
                    Approve
                  </button>
                )}
                {p.status === "APPROVED" && (
                  <button type="button" onClick={() => adminPost({ action: "MARK_PAYOUT_PAID", payoutId: p.id }, "Payout marked paid")} className="rounded-lg bg-emerald-700 px-3 py-1 text-white">
                    Mark Paid
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="rounded-2xl border bg-white p-6 space-y-3">
            <h2 className="text-lg font-bold">Record Operational Expense</h2>
            <div className="flex gap-2">
              <input placeholder="Description" value={expenseDesc} onChange={(e) => setExpenseDesc(e.target.value)} className="flex-1 rounded-xl border p-2 text-xs" />
              <input type="number" value={expenseAmt} onChange={(e) => setExpenseAmt(Number(e.target.value))} className="w-24 rounded-xl border p-2 text-xs" />
              <button type="button" onClick={() => adminPost({ action: "ADD_EXPENSE", description: expenseDesc, amount: expenseAmt }, "Expense recorded")} className="rounded-xl bg-[#0f5c58] px-4 text-xs font-semibold text-white">
                Add
              </button>
            </div>
            <div className="space-y-1.5 text-xs">
              {ops?.expenses?.map((e: { id: string; description: string; amount: number }) => (
                <div key={e.id} className="flex justify-between border-b py-1"><span>{e.description}</span><strong>₹{e.amount}</strong></div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === "CRM" && (
        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border bg-white p-6 space-y-3">
            <h2 className="text-lg font-bold">Customer Acquisition CRM</h2>
            <div className="flex gap-2">
              <input placeholder="Lead Name" value={leadName} onChange={(e) => setLeadName(e.target.value)} className="flex-1 rounded-xl border p-2 text-xs" />
              <input placeholder="Phone" value={leadPhone} onChange={(e) => setLeadPhone(e.target.value)} className="w-32 rounded-xl border p-2 text-xs" />
              <button type="button" onClick={() => adminPost({ action: "ADD_LEAD", name: leadName, phone: leadPhone, source: "GOOGLE_SEARCH" }, "Lead added")} className="rounded-xl bg-[#0f5c58] px-3 text-xs text-white">Add</button>
            </div>
            {ops?.leads?.map((l: { id: string; name: string; source: string; status: string }) => (
              <div key={l.id} className="flex justify-between rounded-xl border p-2.5 text-xs">
                <span><strong>{l.name}</strong> • {l.source}</span>
                <span className="font-semibold">{l.status}</span>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border bg-white p-6 space-y-3">
            <h2 className="text-lg font-bold">Marketing Coupons</h2>
            <div className="flex gap-2">
              <input placeholder="CODE (e.g. CARE50)" value={couponCode} onChange={(e) => setCouponCode(e.target.value)} className="flex-1 rounded-xl border p-2 text-xs" />
              <input type="number" value={couponVal} onChange={(e) => setCouponVal(Number(e.target.value))} className="w-20 rounded-xl border p-2 text-xs" />
              <button type="button" onClick={() => adminPost({ action: "CREATE_COUPON", code: couponCode, discountValue: couponVal, expiresAt: new Date(Date.now() + 30 * 86400000).toISOString() }, "Coupon created")} className="rounded-xl bg-[#0f5c58] px-3 text-xs text-white">Create</button>
            </div>
            {ops?.coupons?.map((c: { id: string; code: string; discountValue: number; usedCount: number }) => (
              <div key={c.id} className="flex justify-between rounded-xl border p-2.5 text-xs">
                <strong>{c.code} (₹{c.discountValue} off)</strong>
                <span>Used: {c.usedCount}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "CONFIG" && (
        <div className="space-y-6">
          <AdminCoverageMap
            cities={ops?.cities || []}
            bookingLocations={ops?.bookingLocations || []}
          />

          <div className="grid gap-6 lg:grid-cols-2">
            {/* City & Service Area Management */}
            <div className="rounded-2xl border bg-white p-6 space-y-4">
              <h2 className="flex items-center gap-2 text-lg font-bold">
                <Building2 className="h-5 w-5 text-[#0F625D]" /> Pan-India City &amp; Coverage Management
              </h2>

              <div className="flex flex-wrap gap-2 text-xs">
                <input placeholder="City Name" value={newCityName} onChange={(e) => setNewCityName(e.target.value)} className="flex-1 rounded-xl border p-2" />
                <input placeholder="State" value={newCityState} onChange={(e) => setNewCityState(e.target.value)} className="w-36 rounded-xl border p-2" />
                <button type="button" onClick={() => adminPost({ action: "ADD_CITY", name: newCityName, state: newCityState }, "City added")} className="rounded-xl bg-[#0F625D] px-3 py-2 font-semibold text-white">
                  + Add City
                </button>
              </div>

              <div className="flex flex-wrap gap-2 text-xs border-t pt-3">
                <select value={areaCityId} onChange={(e) => setAreaCityId(e.target.value)} className="rounded-xl border p-2">
                  <option value="">Select City for PINs</option>
                  {ops?.cities?.map((c: { id: string; name: string }) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
                <input placeholder="Locality Name" value={areaName} onChange={(e) => setAreaName(e.target.value)} className="flex-1 rounded-xl border p-2" />
                <input placeholder="PINs (comma-sep)" value={areaPins} onChange={(e) => setAreaPins(e.target.value)} className="w-36 rounded-xl border p-2" />
                <button type="button" onClick={() => adminPost({ action: "ADD_SERVICE_AREA", cityId: areaCityId, name: areaName, pinCodes: areaPins }, "Service area added")} className="rounded-xl border border-[#0F625D] px-3 py-2 font-semibold text-[#0F625D]">
                  + Add Area
                </button>
              </div>

              <div className="max-h-96 overflow-y-auto space-y-2">
                {ops?.cities?.map((c: { id: string; name: string; state: string; region?: string; demoActive?: boolean; availabilityStatus: string; isPilot: boolean; adminApproved?: boolean; serviceAreas?: Array<{ id: string; name: string; pinCodes: string; isActive: boolean }>; _count?: { caregivers: number; bookings: number } }) => (
                  <div key={c.id} className="rounded-xl border p-3 text-xs space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <strong>{c.name}, {c.state}</strong> {c.isPilot && "(Pilot)"} {c.region && `• ${c.region}`}
                        <span className="block text-[#64736F]">
                          Verified Caregivers: {c._count?.caregivers ?? 0} • Bookings: {c._count?.bookings ?? 0} • Live Approved: {c.adminApproved ? "Yes" : "No"}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            adminPost(
                              { action: "TOGGLE_CITY_DEMO", cityId: c.id, demoActive: !(c.demoActive ?? true) },
                              `${c.name} demo display ${(c.demoActive ?? true) ? "paused" : "activated"}`
                            )
                          }
                          className={`rounded-lg border px-2 py-1 text-[11px] font-semibold ${
                            (c.demoActive ?? true)
                              ? "border-[#0F625D]/30 bg-[#E7F2EF] text-[#0F625D]"
                              : "border-gray-300 bg-gray-100 text-[#64736F]"
                          }`}
                        >
                          {(c.demoActive ?? true) ? "Demo Active" : "Demo Paused"}
                        </button>
                        <select
                          value={c.availabilityStatus}
                          onChange={(e) =>
                            adminPost(
                              { action: "UPDATE_CITY_STATUS", cityId: c.id, availabilityStatus: e.target.value },
                              `${c.name} operational status updated`
                            )
                          }
                          className="rounded-lg border p-1.5 text-xs font-semibold"
                        >
                          <option value="ACTIVE">Live Active</option>
                          <option value="LIMITED">Live Limited</option>
                          <option value="COMING_SOON">Not Launched</option>
                          <option value="UNAVAILABLE">Unavailable</option>
                        </select>
                      </div>
                    </div>
                    {c.serviceAreas && c.serviceAreas.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {c.serviceAreas.map((area) => {
                          let pinsText = area.pinCodes;
                          try {
                            pinsText = JSON.parse(area.pinCodes).join(", ");
                          } catch {
                            /* keep raw */
                          }
                          return (
                            <button
                              key={area.id}
                              type="button"
                              onClick={() =>
                                adminPost(
                                  { action: "TOGGLE_SERVICE_AREA", areaId: area.id, isActive: !area.isActive },
                                  `${area.name} ${area.isActive ? "deactivated" : "activated"}`
                                )
                              }
                              className={`rounded-md border px-2 py-0.5 text-[11px] text-left ${
                                area.isActive ? "bg-[#E7F2EF] text-[#0F625D] border-[#0F625D]/30" : "bg-gray-100 text-[#64736F]"
                              }`}
                            >
                              {area.name} [{pinsText}] ({area.isActive ? "Active" : "Inactive"})
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Tax, Caregiver Service Areas & Expansion Requests */}
            <div className="space-y-6">
              <div className="rounded-2xl border bg-white p-6 space-y-3">
                <h2 className="flex items-center gap-2 text-lg font-bold"><Users className="h-5 w-5 text-[#0F625D]" /> Caregiver Service Areas</h2>
                {!cgData?.caregivers?.length ? (
                  <p className="text-xs text-[#64736F]">No caregivers registered yet.</p>
                ) : (
                  <div className="max-h-56 overflow-y-auto space-y-2 text-xs">
                    {cgData.caregivers.map((cg: { id: string; verificationStatus: string; serviceAreas: string; city?: { name: string }; user?: { fullName: string } }) => {
                      let cgAreas = cg.serviceAreas;
                      try {
                        cgAreas = JSON.parse(cg.serviceAreas).join(", ");
                      } catch {
                        /* keep raw */
                      }
                      return (
                        <div key={cg.id} className="rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <strong>{cg.user?.fullName || "Caregiver"}</strong> ({cg.city?.name || "Unassigned"})
                            <span className="block text-[#64736F]">PIN Coverage: {cgAreas}</span>
                          </div>
                          <span className="rounded-full bg-[#E7F2EF] px-2 py-0.5 text-[10px] font-semibold text-[#0F625D]">
                            {cg.verificationStatus}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border bg-white p-6 space-y-3">
                <h2 className="flex items-center gap-2 text-lg font-bold"><Settings className="h-5 w-5 text-[#0F625D]" /> Tax &amp; Eligibility Rules</h2>
                <p className="text-xs text-[#4b5c57]">
                  Tax Config: <strong>{ops?.taxConfig?.taxName}</strong> ({ops?.taxConfig?.ratePercent}% • Enabled: {String(ops?.taxConfig?.isTaxEnabled)})
                </p>
                <p className="text-xs text-[#4b5c57]">
                  Eligibility: Auto-eligible at <strong>{ops?.eligibilityRule?.minAutoEligibleAge}+</strong>, Condition review at <strong>{ops?.eligibilityRule?.minConditionAge}–{ops?.eligibilityRule?.maxConditionAge}</strong>
                </p>
              </div>

              <div className="rounded-2xl border bg-white p-6 space-y-3">
                <h2 className="text-lg font-bold">City Expansion Requests</h2>
                {ops?.expansionRequests?.length === 0 ? (
                  <p className="text-xs text-[#64736F]">No expansion requests yet.</p>
                ) : (
                  <div className="max-h-64 overflow-y-auto space-y-2 text-xs">
                    {ops?.expansionRequests?.map((req: { id: string; cityName: string; pinCode: string | null; contactInfo: string; createdAt: string }) => (
                      <div key={req.id} className="rounded-xl border p-3 flex justify-between">
                        <div>
                          <strong>{req.cityName}</strong> {req.pinCode ? `(${req.pinCode})` : ""}
                          <span className="block text-[#64736F]">Contact: {req.contactInfo}</span>
                        </div>
                        <span className="text-[#64736F]">{new Date(req.createdAt).toLocaleDateString()}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
