"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Star, Bell, FileText, ShieldAlert, MessageCircle, KeyRound } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { buildWhatsAppSupportUrl } from "@/lib/whatsapp";

export default function CustomerDashboardPage() {
  const { user } = useApp();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [bookings, setBookings] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [notifications, setNotifications] = useState<any[]>([]);
  const [reviewText, setReviewText] = useState<Record<string, string>>({});
  const [ticketSubject, setTicketSubject] = useState("");
  const [ticketMsg, setTicketMsg] = useState("");
  const [statusBanner, setStatusBanner] = useState("");

  const loadData = async () => {
    const [bRes, nRes] = await Promise.all([fetch("/api/bookings"), fetch("/api/notifications")]);
    if (bRes.ok) setBookings((await bRes.json()).bookings || []);
    if (nRes.ok) setNotifications((await nRes.json()).notifications || []);
  };

  useEffect(() => {
    if (user) loadData();
  }, [user]);

  const submitReview = async (bookingId: string) => {
    const res = await fetch("/api/reviews", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bookingId,
        overallRating: 5,
        behaviourRating: 5,
        punctualityRating: 5,
        professionalRating: 5,
        communicationRating: 5,
        comment: reviewText[bookingId] || "Respectful and punctual service.",
      }),
    });
    const d = await res.json();
    if (res.ok) {
      setStatusBanner("Thank you! Your verified 5-star review has been published.");
      loadData();
    } else {
      setStatusBanner(d.error || "Could not submit review");
    }
  };

  const submitTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/support", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ category: "BOOKING", subject: ticketSubject, message: ticketMsg }),
    });
    if (res.ok) {
      setTicketSubject("");
      setTicketMsg("");
      setStatusBanner("Support ticket submitted.");
    }
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold">Customer Dashboard</h1>
        <Link href="/auth" className="mt-4 inline-block rounded-xl bg-[#0f5c58] px-6 py-3 text-white">Sign In</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Welcome, {user.fullName}</h1>
          <p className="text-sm text-[#4b5c57]">
            Your Referral Code: <strong className="text-[#0f5c58]">{user.referralCode}</strong>
          </p>
        </div>
        <Link href="/book" className="rounded-xl bg-[#0f5c58] px-5 py-2.5 text-sm font-semibold text-white">
          + New Booking
        </Link>
      </div>

      {statusBanner && <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">{statusBanner}</div>}

      {/* Bookings List */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold">My Bookings & Invoices</h2>
        {bookings.length === 0 ? (
          <p className="rounded-2xl border border-[#e2ddd5] bg-white p-6 text-sm text-[#4b5c57]">No bookings yet.</p>
        ) : (
          bookings.map((b) => (
            <div key={b.id} className="rounded-2xl border border-[#e2ddd5] bg-white p-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold text-[#0f5c58]">{b.bookingCode}</span>
                  <h3 className="text-lg font-bold">{b.recipient?.fullName} • {new Date(b.scheduledDate).toDateString()} ({b.timeSlot})</h3>
                </div>
                <span className="rounded-full bg-[#faf8f5] border px-3 py-1 text-xs font-bold">{b.status}</span>
              </div>

              <div className="text-sm text-[#4b5c57]">
                Caregiver: <strong>{b.caregiver?.user?.fullName || "Pending Assignment"}</strong> • Total: <strong>₹{b.totalAmount}</strong> ({b.paymentMethod} • {b.paymentStatus})
                {b.invoice && (
                  <span className="ml-3 inline-flex items-center gap-1 text-[#0f5c58]">
                    <FileText className="h-3.5 w-3.5" /> Invoice {b.invoice.invoiceNumber}
                  </span>
                )}
              </div>

              {/* Visit Verification OTPs & WhatsApp Enquiry */}
              {!["CANCELLED", "SERVICE_COMPLETED", "REFUNDED"].includes(b.status) && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#E7F2EF]/60 p-3 text-xs border border-[#0F625D]/20">
                  <div className="flex flex-wrap items-center gap-4">
                    <span className="inline-flex items-center gap-1 font-semibold text-[#0F625D]">
                      <KeyRound className="h-3.5 w-3.5" />
                      Arrival OTP: <strong className="text-sm">{b.arrivalOtp || "—"}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-[#0F625D]">
                      Completion OTP: <strong className="text-sm">{b.completionOtp || "—"}</strong>
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {(() => {
                      const waUrl = buildWhatsAppSupportUrl({ bookingCode: b.bookingCode });
                      return waUrl ? (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg bg-[#16A34A] px-3 py-1.5 font-semibold text-white hover:bg-[#15803D]"
                        >
                          <MessageCircle className="h-3.5 w-3.5" /> WhatsApp Enquiry
                        </a>
                      ) : null;
                    })()}
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch(`/api/bookings/${b.id}`, {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ action: "CANCEL", note: "Cancelled by customer" }),
                        });
                        loadData();
                      }}
                      className="rounded-lg border border-red-300 px-3 py-1.5 font-semibold text-red-700 hover:bg-red-50"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {/* Care Report (Consent-based) */}
              {b.careReport && (
                <div className="rounded-xl bg-[#faf8f5] p-3 text-xs border border-[#e2ddd5]">
                  <strong>Visit Care Report ({b.careReport.visitStartTime} – {b.careReport.visitEndTime}):</strong>{" "}
                  {b.careReport.observations}
                </div>
              )}

              {/* Verified Review Form */}
              {b.status === "SERVICE_COMPLETED" && !b.review && (
                <div className="flex flex-wrap gap-2 pt-2">
                  <input
                    placeholder="Share your feedback on this completed visit..."
                    value={reviewText[b.id] || ""}
                    onChange={(e) => setReviewText({ ...reviewText, [b.id]: e.target.value })}
                    className="flex-1 rounded-xl border p-2 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => submitReview(b.id)}
                    className="inline-flex items-center gap-1 rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-white"
                  >
                    <Star className="h-3.5 w-3.5" /> Submit 5★ Review
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </section>

      {/* Notifications & Support */}
      <div className="grid gap-6 md:grid-cols-2">
        <section className="rounded-2xl border border-[#e2ddd5] bg-white p-6">
          <h2 className="flex items-center gap-2 text-lg font-bold"><Bell className="h-5 w-5 text-[#0f5c58]" /> Notifications</h2>
          <div className="mt-4 space-y-2.5 max-h-64 overflow-y-auto">
            {notifications.map((n) => (
              <div key={n.id} className="rounded-xl bg-[#faf8f5] p-3 text-xs border border-[#e2ddd5]">
                <strong className="block text-[#0f5c58]">{n.title}</strong>
                <span className="text-[#4b5c57]">{n.message}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-[#e2ddd5] bg-white p-6">
          <h2 className="flex items-center gap-2 text-lg font-bold"><ShieldAlert className="h-5 w-5 text-[#c26d3d]" /> Customer Support</h2>
          <form onSubmit={submitTicket} className="mt-4 space-y-3">
            <input required placeholder="Subject" value={ticketSubject} onChange={(e) => setTicketSubject(e.target.value)} className="w-full rounded-xl border p-2.5 text-sm" />
            <textarea required rows={3} placeholder="Describe your question or concern..." value={ticketMsg} onChange={(e) => setTicketMsg(e.target.value)} className="w-full rounded-xl border p-2.5 text-sm" />
            <button type="submit" className="rounded-xl bg-[#0f5c58] px-5 py-2.5 text-sm font-semibold text-white">
              Submit Support Ticket
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
