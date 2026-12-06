"use client";

import React, { useState } from "react";
import { ShieldAlert, PhoneCall, X } from "lucide-react";
import { useApp } from "./AppProvider";

export function SosModal() {
  const { sosOpen, setSosOpen, user } = useApp();
  const [description, setDescription] = useState("");
  const [submittedMsg, setSubmittedMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!sosOpen) return null;

  const submitSos = async () => {
    setSubmitting(true);
    try {
      const res = await fetch("/api/incidents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: "SOS",
          severity: "CRITICAL",
          description: description || "Emergency support button triggered by user.",
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setSubmittedMsg(data.disclaimer || "Support escalation logged.");
      } else {
        setSubmittedMsg("Please sign in or call 112 / 108 directly for immediate emergency help.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#e2ddd5] pb-3">
          <div className="flex items-center gap-2 text-red-700">
            <ShieldAlert className="h-6 w-6" />
            <h2 className="text-lg font-bold">Emergency & Safety Support</h2>
          </div>
          <button type="button" onClick={() => setSosOpen(false)} aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4 text-sm">
          <div className="rounded-xl bg-red-50 p-3 text-red-900 border border-red-200">
            <strong>Important:</strong> Care Saathi is not an ambulance or emergency medical service.
            For medical emergencies, call <strong>112</strong> (National Emergency) or <strong>108</strong> (Ambulance) immediately.
          </div>

          <div className="grid grid-cols-2 gap-3">
            <a
              href="tel:112"
              className="flex items-center justify-center gap-2 rounded-xl bg-red-700 py-3 font-semibold text-white hover:bg-red-800"
            >
              <PhoneCall className="h-4 w-4" /> Call 112
            </a>
            <a
              href="tel:108"
              className="flex items-center justify-center gap-2 rounded-xl border border-red-700 py-3 font-semibold text-red-700 hover:bg-red-50"
            >
              <PhoneCall className="h-4 w-4" /> Ambulance 108
            </a>
          </div>

          {user ? (
            <div className="space-y-2">
              <label className="block font-medium">Log Safety Escalation to Care Saathi Support:</label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the safety concern or urgent booking issue..."
                className="w-full rounded-xl border border-[#e2ddd5] p-2.5 text-sm"
              />
              <button
                type="button"
                onClick={submitSos}
                disabled={submitting}
                className="w-full rounded-xl bg-[#0f5c58] py-2.5 font-semibold text-white hover:bg-[#0a423f]"
              >
                {submitting ? "Logging..." : "Submit Urgent Support Escalation"}
              </button>
              {submittedMsg && (
                <p className="rounded-lg bg-emerald-50 p-2.5 text-xs text-emerald-900">{submittedMsg}</p>
              )}
            </div>
          ) : (
            <p className="text-xs text-[#4b5c57]">
              Sign in to automatically share your active booking details with authorized support personnel.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
