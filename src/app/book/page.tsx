"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  QrCode,
  Banknote,
  Copy,
  Smartphone,
  Upload,
  Volume2,
  UserPlus,
  HeartHandshake,
  Sparkles,
  Calendar,
  MapPin,
  Clock,
  Check,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { speakGuidance } from "@/lib/voice";
import { CitySelector, type CityItem } from "@/components/CitySelector";
import { LocationPickerMap, type SelectedLocationData } from "@/components/LocationPickerMap";

interface Recipient {
  id: string;
  fullName: string;
  relationship?: string;
  age: number;
  gender: string;
  address: string;
  city: string;
  pinCode: string;
  caregiverGenderPref: string;
  personalCareNeeds?: string | null;
}

interface CatalogData {
  cities: CityItem[];
  services: Array<{
    id: string;
    nameEn: string;
    nameHi: string;
    descriptionEn: string;
    basePrice1Hr: number;
    defaultDuration: number;
  }>;
  addOns: Array<{ id: string; nameEn: string; descriptionEn: string; price: number }>;
}

const RELATIONSHIP_OPTIONS = [
  "Mother",
  "Father",
  "Self",
  "Spouse",
  "Other Family Member",
] as const;

const TIME_SLOTS = [
  "07:00 AM",
  "08:00 AM",
  "09:00 AM",
  "11:00 AM",
  "04:00 PM",
  "05:00 PM",
] as const;

const DURATION_OPTIONS = [
  { minutes: 60, label: "1 Hour" },
  { minutes: 90, label: "1.5 Hours" },
  { minutes: 120, label: "2 Hours" },
  { minutes: 180, label: "3 Hours" },
] as const;

const FREQUENCY_OPTIONS = [
  { value: "NONE", label: "One-time Visit" },
  { value: "DAILY", label: "Daily" },
  { value: "WEEKLY", label: "Weekly" },
  { value: "WEEKDAYS", label: "Weekdays (Mon–Fri)" },
] as const;

const GENDER_PREF_OPTIONS = [
  { value: "ANY", label: "Any Suitable Verified Caregiver", hint: "Fastest caregiver availability" },
  { value: "FEMALE", label: "Female Caregiver", hint: "Verified female companion" },
  { value: "MALE", label: "Male Caregiver", hint: "Verified male companion" },
] as const;

const inputCls =
  "w-full min-h-[44px] rounded-xl border border-[#D8D0C5] bg-white px-3.5 py-2.5 text-sm sm:text-base text-[#1D2927] transition focus:border-[#0F625D] focus:outline-none focus:ring-2 focus:ring-[#0F625D]/15";

function StepHeader({
  stepNumber,
  title,
  subtitle,
  completed,
}: {
  stepNumber: number;
  title: string;
  subtitle?: string;
  completed?: boolean;
}) {
  return (
    <div className="flex items-start gap-3">
      <span
        className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold transition ${
          completed ? "bg-[#0F625D] text-white" : "bg-[#E7F2EF] text-[#0F625D]"
        }`}
      >
        {completed ? <Check className="h-4 w-4" /> : stepNumber}
      </span>
      <div>
        <h2 className="text-lg sm:text-xl font-bold text-[#1D2927]">
          Step {stepNumber} — {title}
        </h2>
        {subtitle && <p className="mt-0.5 text-xs sm:text-sm text-[#64736F]">{subtitle}</p>}
      </div>
    </div>
  );
}

export default function BookPage() {
  const { user, lang, seniorMode } = useApp();
  const [catalog, setCatalog] = useState<CatalogData | null>(null);
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [previousCaregivers, setPreviousCaregivers] = useState<Array<{ id: string; fullName: string }>>([]);
  const [preferredCaregiverId, setPreferredCaregiverId] = useState("");

  // Form state
  const [selectedRecipientId, setSelectedRecipientId] = useState("");
  const [selectedCityId, setSelectedCityId] = useState("");
  const [location, setLocation] = useState<SelectedLocationData | null>(null);
  const [selectedServices, setSelectedServices] = useState<string[]>([]);
  const [selectedAddOns, setSelectedAddOns] = useState<string[]>([]);
  const [durationMinutes, setDurationMinutes] = useState(60);
  const todayStr = new Date().toISOString().slice(0, 10);
  const [scheduledDate, setScheduledDate] = useState(() =>
    new Date(Date.now() + 86400000).toISOString().slice(0, 10)
  );
  const [timeSlot, setTimeSlot] = useState("09:00 AM");
  const [genderPref, setGenderPref] = useState("ANY");
  const [recurringFrequency, setRecurringFrequency] = useState("NONE");
  const [instructions, setInstructions] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"UPI" | "COD">("UPI");

  // Inline new recipient form
  const [showNewRec, setShowNewRec] = useState(false);
  const [recFormError, setRecFormError] = useState("");
  const [savingRecipient, setSavingRecipient] = useState(false);
  const [newRec, setNewRec] = useState({
    fullName: "",
    relationship: "Mother",
    age: 68,
    gender: "FEMALE",
    address: "",
    city: "Patna",
    pinCode: "800001",
    personalCareNeeds: "",
    emergencyContactName: "",
    emergencyContactPhone: "",
  });

  // Quote & result
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [quoteRes, setQuoteRes] = useState<any>(null);
  const [quoteError, setQuoteError] = useState("");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [createdBooking, setCreatedBooking] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  // UPI Payment screen state
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [upiSession, setUpiSession] = useState<any>(null);
  const [upiError, setUpiError] = useState("");
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [upiApp, setUpiApp] = useState("Google Pay");
  const [upiTransactionId, setUpiTransactionId] = useState("");
  const [paymentProof, setPaymentProof] = useState<string>("");
  const [paymentMsg, setPaymentMsg] = useState("");

  useEffect(() => {
    fetch("/api/catalog")
      .then((r) => r.json())
      .then((d) => {
        setCatalog(d);
        const activeCity =
          d.cities?.find(
            (c: CityItem) => c.isActive && ["ACTIVE", "LIMITED"].includes(c.availabilityStatus)
          ) || d.cities?.[0];
        if (activeCity) setSelectedCityId(activeCity.id);
        if (d.services?.[0]) setSelectedServices([d.services[0].id]);
      });
  }, []);

  const loadRecipients = async () => {
    if (!user) return;
    const [rRes, bRes] = await Promise.all([fetch("/api/recipients"), fetch("/api/bookings")]);
    if (rRes.ok) {
      const d = await rRes.json();
      const all: Recipient[] = [...(d.owned || []), ...(d.authorized || [])];
      setRecipients(all);
      if (all[0] && !selectedRecipientId) {
        setSelectedRecipientId(all[0].id);
        setGenderPref(all[0].caregiverGenderPref || "ANY");
        setShowNewRec(false);
      } else if (all.length === 0) {
        setShowNewRec(true);
      }
    }
    if (bRes.ok) {
      const bd = await bRes.json();
      const map = new Map<string, string>();
      for (const b of bd.bookings || []) {
        if (b.caregiver?.id && b.caregiver?.user?.fullName && b.caregiver?.verificationStatus === "VERIFIED") {
          map.set(b.caregiver.id, b.caregiver.user.fullName);
        }
      }
      setPreviousCaregivers(Array.from(map.entries()).map(([id, fullName]) => ({ id, fullName })));
    }
  };

  useEffect(() => {
    loadRecipients();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // Auto-calculate quote whenever key selections change
  useEffect(() => {
    const rec = recipients.find((r) => r.id === selectedRecipientId);
    const activePinCode = (location?.pinCode && location.pinCode.trim()) || rec?.pinCode || "";
    if (!selectedCityId || selectedServices.length === 0) {
      setQuoteRes(null);
      return;
    }
    const timer = setTimeout(async () => {
      setQuoteError("");
      const res = await fetch("/api/bookings/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cityId: selectedCityId,
          pinCode: activePinCode,
          serviceIds: selectedServices,
          addOnIds: selectedAddOns,
          durationMinutes,
          couponCode,
          genderPref,
          scheduledDate,
          timeSlot,
          preferredCaregiverId: preferredCaregiverId || undefined,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setQuoteError(d.error || "Unable to calculate quote.");
        setQuoteRes(null);
      } else {
        setQuoteRes(d);
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [
    recipients,
    selectedRecipientId,
    selectedCityId,
    location?.pinCode,
    selectedServices,
    selectedAddOns,
    durationMinutes,
    couponCode,
    genderPref,
    scheduledDate,
    timeSlot,
    preferredCaregiverId,
  ]);

  const handleRelationshipSelect = (rel: string) => {
    const inferredGender =
      rel === "Mother" ? "FEMALE" : rel === "Father" ? "MALE" : newRec.gender;
    setNewRec({ ...newRec, relationship: rel, gender: inferredGender });
  };

  const handleAddRecipient = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecFormError("");
    setSavingRecipient(true);
    try {
      const payload = {
        ...newRec,
        age: Number(newRec.age),
        gender:
          newRec.relationship === "Mother"
            ? "FEMALE"
            : newRec.relationship === "Father"
            ? "MALE"
            : newRec.gender,
      };
      const res = await fetch("/api/recipients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const d = await res.json();
      if (res.ok && d.recipient) {
        setShowNewRec(false);
        await loadRecipients();
        setSelectedRecipientId(d.recipient.id);
        setGenderPref(d.recipient.caregiverGenderPref || "ANY");
        setNewRec({
          fullName: "",
          relationship: "Mother",
          age: 68,
          gender: "FEMALE",
          address: "",
          city: selectedCityObj?.name || "Patna",
          pinCode: location?.pinCode || "800001",
          personalCareNeeds: "",
          emergencyContactName: "",
          emergencyContactPhone: "",
        });
      } else {
        setRecFormError(d.error || "Please check the required recipient fields.");
      }
    } finally {
      setSavingRecipient(false);
    }
  };

  const initUpiForBooking = async (bookingId: string) => {
    setUpiError("");
    const res = await fetch("/api/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "INIT_UPI", bookingId }),
    });
    const d = await res.json();
    if (!res.ok) {
      setUpiError(d.error || "UPI payment unavailable.");
      setUpiSession(null);
    } else {
      setUpiSession(d);
    }
  };

  const submitBooking = async () => {
    if (!selectedRecipientId) {
      setQuoteError("Please complete Step 1 by selecting or saving a care recipient.");
      return;
    }
    if (!selectedCityId) {
      setQuoteError("Please select a city in Step 2.");
      return;
    }
    if (!location?.confirmed) {
      setQuoteError(
        "Please enter House/Flat No, Street/Locality, PIN code and click 'Confirm Location' in Step 2."
      );
      return;
    }
    if (quoteRes && !quoteRes.operationalAvailable) {
      setQuoteError(
        quoteRes.coverageWarning ||
          "Verified caregiver coverage is not yet active in the selected city or PIN code."
      );
      return;
    }
    if (selectedServices.length === 0) {
      setQuoteError("Please select at least one service in Step 3.");
      return;
    }
    if (scheduledDate < todayStr) {
      setQuoteError("Please select today or a future date in Step 5.");
      return;
    }

    setLoading(true);
    setQuoteError("");
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipientId: selectedRecipientId,
          cityId: selectedCityId,
          serviceIds: selectedServices,
          addOnIds: selectedAddOns,
          durationMinutes,
          scheduledDate,
          timeSlot,
          caregiverGenderPref: genderPref,
          instructions,
          couponCode,
          recurringFrequency,
          paymentMethod,
          preferredCaregiverId: preferredCaregiverId || undefined,
          location,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setQuoteError(d.error || "Booking failed");
      } else {
        setCreatedBooking(d.booking);
        if (paymentMethod === "COD") {
          await fetch("/api/payments", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ mode: "SELECT_COD", bookingId: d.booking.id }),
          });
        } else if (d.booking.status !== "ELIGIBILITY_REVIEW_REQUIRED") {
          await initUpiForBooking(d.booking.id);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const handleScreenshotUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 350_000) {
      setUpiError("Screenshot must be smaller than 350 KB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setPaymentProof(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const submitUpiProof = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createdBooking) return;
    setLoading(true);
    setUpiError("");
    try {
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "SUBMIT_UPI_PROOF",
          bookingId: createdBooking.id,
          upiTransactionId,
          upiApp,
          paymentProof: paymentProof || undefined,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setUpiError(d.error || "Could not submit UPI reference.");
      } else {
        setPaymentMsg(d.message);
        setCreatedBooking({ ...createdBooking, paymentStatus: "VERIFICATION_PENDING" });
      }
    } finally {
      setLoading(false);
    }
  };

  const switchBookingToCod = async () => {
    if (!createdBooking) return;
    setLoading(true);
    try {
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "SELECT_COD", bookingId: createdBooking.id }),
      });
      const d = await res.json();
      if (res.ok) {
        setCreatedBooking(d.booking);
        setPaymentMethod("COD");
        setUpiError("");
      }
    } finally {
      setLoading(false);
    }
  };

  const selectedRecObj = recipients.find((r) => r.id === selectedRecipientId);
  const selectedCityObj = catalog?.cities.find((c) => c.id === selectedCityId);

  const selectedServiceObjs = useMemo(
    () => catalog?.services.filter((s) => selectedServices.includes(s.id)) || [],
    [catalog, selectedServices]
  );

  const selectedAddOnObjs = useMemo(
    () => catalog?.addOns.filter((a) => selectedAddOns.includes(a.id)) || [],
    [catalog, selectedAddOns]
  );

  // Step completion tracking for senior-friendly progress indicator
  const stepStates = useMemo(() => {
    const step1 = Boolean(selectedRecipientId);
    const step2 = Boolean(selectedCityId && location?.confirmed);
    const step3 = selectedServices.length > 0;
    const step4 = true; // optional step
    const step5 = Boolean(scheduledDate >= todayStr && timeSlot && durationMinutes);
    const step6 = Boolean(genderPref);
    const step7 = Boolean(paymentMethod);
    const step8 = Boolean(createdBooking);

    const list = [
      { id: 1, label: "Recipient", done: step1 },
      { id: 2, label: "Location", done: step2 },
      { id: 3, label: "Services", done: step3 },
      { id: 4, label: "Add-ons", done: step4 && step3 },
      { id: 5, label: "Date & Time", done: step5 },
      { id: 6, label: "Caregiver", done: step6 },
      { id: 7, label: "Payment", done: step7 },
      { id: 8, label: "Confirm", done: step8 },
    ];

    const firstIncomplete = list.find((s) => !s.done)?.id || 8;
    return { list, currentStep: firstIncomplete };
  }, [
    selectedRecipientId,
    selectedCityId,
    location?.confirmed,
    selectedServices.length,
    scheduledDate,
    todayStr,
    timeSlot,
    durationMinutes,
    genderPref,
    paymentMethod,
    createdBooking,
  ]);

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-[#1D2927]">Sign In to Book Personal Care</h1>
        <p className="mt-2 text-sm sm:text-base text-[#64736F]">
          To protect recipient privacy and manage consent, please sign in or create an account first.
        </p>
        <Link
          href="/auth"
          className="mt-6 inline-flex min-h-[46px] items-center justify-center rounded-xl bg-[#0F625D] px-6 py-3 font-semibold text-white hover:bg-[#084C48]"
        >
          Sign In / Register
        </Link>
      </div>
    );
  }

  const showGenderSelect = !["Mother", "Father"].includes(newRec.relationship);
  const confirmedDisplayAddress =
    location && (location.houseFlatNo || location.formattedAddress || location.streetLocality)
      ? [
          location.houseFlatNo,
          location.formattedAddress ||
            [
              location.streetLocality,
              location.landmark ? `Near ${location.landmark}` : null,
              location.cityName || selectedCityObj?.name,
              location.stateName || selectedCityObj?.state,
              location.pinCode,
            ]
              .filter(Boolean)
              .join(", "),
        ]
          .filter(Boolean)
          .join(", ")
      : selectedRecObj
      ? `${selectedRecObj.address}, ${selectedRecObj.city} (${selectedRecObj.pinCode})`
      : "";

  const readinessBlocker = !selectedRecipientId
    ? "Complete Step 1 (Care Recipient)"
    : !selectedCityId
    ? "Select a city in Step 2"
    : !location?.confirmed
    ? "Click 'Confirm Location' in Step 2"
    : selectedServices.length === 0
    ? "Select at least one service in Step 3"
    : quoteRes && !quoteRes.operationalAvailable
    ? "Live caregiver coverage is not yet active here"
    : null;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 pb-24 sm:px-6">
      {/* Page Heading */}
      <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-[#E7E1D9]">
        <div className="max-w-2xl">
          <h1 className="text-2xl font-extrabold text-[#1D2927] sm:text-3xl">
            Book Home Personal Care
          </h1>
          <p className="mt-1.5 text-sm sm:text-base text-[#64736F]">
            Follow the 8 simple steps below from top to bottom to schedule dignified non-clinical assistance at home.
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            speakGuidance(
              lang === "hi"
                ? "अपनी सेवा बुक करने के लिए, चरण 1 से 8 तक विकल्प चुनें और अंत में बुकिंग की पुष्टि करें।"
                : "To book personal care, follow steps 1 through 8 down the page and tap Confirm Booking.",
              lang
            )
          }
          className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#0F625D] bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-[#0F625D] hover:bg-[#E7F2EF] ${
            seniorMode ? "py-3 px-5 text-base" : ""
          }`}
        >
          <Volume2 className="h-4 w-4" /> {lang === "hi" ? "निर्देश सुनें" : "Voice Guidance"}
        </button>
      </div>

      {createdBooking ? (
        /* Booking Confirmation & Payment Completion View */
        <div className="mt-8 rounded-2xl border border-[#E7E1D9] bg-white p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E7E1D9] pb-4">
            <div className="flex items-center gap-3 text-[#0F625D]">
              <CheckCircle2 className="h-8 w-8 shrink-0" />
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-[#1D2927]">
                  Booking {createdBooking.bookingCode}
                </h2>
                <p className="text-sm text-[#64736F]">
                  Status: <strong>{createdBooking.status}</strong> • Payment:{" "}
                  <strong className="text-[#0F625D]">{createdBooking.paymentStatus}</strong>
                </p>
                {createdBooking.addressSnapshot && (
                  <p className="mt-1 text-xs sm:text-sm text-[#64736F]">
                    Visit Address: <strong className="text-[#1D2927]">{createdBooking.addressSnapshot}</strong>
                  </p>
                )}
              </div>
            </div>
            <div className="text-right">
              <span className="text-xs text-[#64736F] block">Total Amount</span>
              <span className="text-2xl font-extrabold text-[#0F625D]">₹{createdBooking.totalAmount}</span>
            </div>
          </div>

          {createdBooking.status === "ELIGIBILITY_REVIEW_REQUIRED" ? (
            <div className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900 border border-amber-200">
              An eligibility review request has been sent to our authorized admin team. Payment will open once approved.
            </div>
          ) : createdBooking.paymentMethod === "COD" || paymentMethod === "COD" ? (
            <div className="rounded-xl border border-[#E7E1D9] bg-[#FAF8F5] p-5 space-y-2">
              <div className="flex items-center gap-2 font-bold text-[#0F625D]">
                <Banknote className="h-5 w-5" /> Cash on Delivery Confirmed (COD Pending)
              </div>
              <p className="text-sm text-[#64736F]">
                Please pay <strong>₹{createdBooking.totalAmount}</strong> in cash to your caregiver after the visit is completed.
              </p>
            </div>
          ) : paymentMsg ? (
            <div className="rounded-xl border border-[#0F625D]/20 bg-[#E7F2EF] p-5 space-y-2 text-[#084C48]">
              <h3 className="font-bold">Payment Submitted — Verification Pending</h3>
              <p className="text-sm">{paymentMsg}</p>
            </div>
          ) : (
            <div className="space-y-5">
              {upiError && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 space-y-3">
                  <p>{upiError}</p>
                  <button
                    type="button"
                    onClick={switchBookingToCod}
                    className="rounded-xl bg-[#0F625D] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white"
                  >
                    Switch This Booking to Cash on Delivery (COD)
                  </button>
                </div>
              )}

              {upiSession && (
                <div className="grid gap-6 md:grid-cols-2">
                  <div className="rounded-xl border border-[#E7E1D9] bg-[#FAF8F5] p-6 space-y-4 text-center">
                    <h3 className="font-bold text-[#1D2927]">Scan &amp; Pay via Any UPI App</h3>
                    <p className="text-xs text-[#64736F]">Google Pay • PhonePe • Paytm • BHIM</p>
                    {upiSession.qrDataUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={upiSession.qrDataUrl}
                        alt="Care Saathi UPI QR Code"
                        className="mx-auto h-52 w-52 rounded-xl border border-[#E7E1D9] bg-white p-2"
                      />
                    )}
                    <div className="rounded-xl border border-[#E7E1D9] bg-white p-3 text-left text-xs space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span>UPI ID: <strong>{upiSession.upiId}</strong></span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(upiSession.upiId);
                            setCopiedUpi(true);
                            setTimeout(() => setCopiedUpi(false), 1800);
                          }}
                          className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold text-[#0F625D]"
                        >
                          <Copy className="h-3 w-3" /> {copiedUpi ? "Copied" : "Copy"}
                        </button>
                      </div>
                      <p>Account: <strong>{upiSession.accountName}</strong> • ₹{upiSession.amount}</p>
                    </div>
                    <a
                      href={upiSession.upiUri}
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#0F625D] py-3 text-sm font-semibold text-white hover:bg-[#084C48]"
                    >
                      <Smartphone className="h-4 w-4" /> Pay by any UPI app
                    </a>
                  </div>

                  <form onSubmit={submitUpiProof} className="rounded-xl border border-[#E7E1D9] bg-white p-6 space-y-4">
                    <h3 className="font-bold text-[#1D2927]">Submit UPI Payment Reference</h3>
                    <div>
                      <label className="block text-xs font-medium text-[#64736F]">UPI App Used</label>
                      <select value={upiApp} onChange={(e) => setUpiApp(e.target.value)} className={`mt-1 ${inputCls}`}>
                        <option>Google Pay</option>
                        <option>PhonePe</option>
                        <option>Paytm</option>
                        <option>BHIM</option>
                        <option>Other UPI App</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#64736F]">UPI Transaction / UTR Reference ID *</label>
                      <input
                        required
                        minLength={6}
                        value={upiTransactionId}
                        onChange={(e) => setUpiTransactionId(e.target.value)}
                        placeholder="e.g. 432198765432"
                        className={`mt-1 ${inputCls}`}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#64736F]">Payment Screenshot (Optional, max 350 KB)</label>
                      <label className="mt-1 flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-[#E7E1D9] p-3 text-xs text-[#64736F] hover:bg-[#FAF8F5]">
                        <Upload className="h-4 w-4 text-[#0F625D]" />
                        <span>{paymentProof ? "Screenshot attached ✓" : "Upload UPI screenshot"}</span>
                        <input type="file" accept="image/*" onChange={handleScreenshotUpload} className="hidden" />
                      </label>
                    </div>
                    <button type="submit" disabled={loading} className="min-h-[46px] w-full rounded-xl bg-[#0F625D] py-3 text-sm font-semibold text-white hover:bg-[#084C48]">
                      {loading ? "Submitting..." : "Submit for Admin Verification"}
                    </button>
                  </form>
                </div>
              )}
            </div>
          )}

          <Link href="/dashboard" className="inline-block text-sm font-semibold text-[#0F625D] underline">
            Go to My Dashboard →
          </Link>
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          {/* Guided Progress Strip */}
          <div className="rounded-2xl border border-[#E7E1D9] bg-white p-3.5 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                {stepStates.list.map((st) => {
                  const isCurrent = st.id === stepStates.currentStep;
                  return (
                    <a
                      key={st.id}
                      href={`#step-${st.id}`}
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-semibold transition ${
                        isCurrent
                          ? "bg-[#0F625D] text-white"
                          : st.done
                          ? "bg-[#E7F2EF] text-[#0F625D]"
                          : "bg-[#FAF8F5] text-[#64736F]"
                      }`}
                    >
                      <span>{st.done && !isCurrent ? "✓" : `${st.id}.`}</span>
                      <span>{st.label}</span>
                    </a>
                  );
                })}
              </div>
              {quoteRes?.quote && (
                <div className="text-xs sm:text-sm font-bold text-[#0F625D]">
                  Total: ₹{quoteRes.quote.totalAmount}
                </div>
              )}
            </div>
          </div>

          {/* STEP 1 — CARE RECIPIENT */}
          <section id="step-1" className="rounded-2xl border border-[#E7E1D9] bg-white p-5 sm:p-7 space-y-5">
            <StepHeader
              stepNumber={1}
              title="Care Recipient"
              subtitle="Choose who will receive personal hygiene assistance, or add a family member below."
              completed={Boolean(selectedRecipientId)}
            />

            {recipients.length > 0 && (
              <div className="grid gap-3 sm:grid-cols-2">
                {recipients.map((r) => {
                  const selected = r.id === selectedRecipientId && !showNewRec;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        setShowNewRec(false);
                        setSelectedRecipientId(r.id);
                        setGenderPref(r.caregiverGenderPref || "ANY");
                      }}
                      className={`flex min-h-[76px] items-start justify-between gap-3 rounded-xl border p-4 text-left transition ${
                        selected
                          ? "border-[#0F625D] bg-[#E7F2EF]/60 ring-1 ring-[#0F625D]"
                          : "border-[#E7E1D9] bg-[#FAF8F5] hover:bg-white"
                      }`}
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="font-bold text-sm sm:text-base text-[#1D2927] truncate">
                          {r.fullName}
                        </div>
                        <div className="text-xs sm:text-sm text-[#4b5c57]">
                          {r.relationship || "Family Member"} • Age {r.age}
                        </div>
                        <div className="text-xs text-[#64736F] truncate">
                          {r.city} ({r.pinCode})
                        </div>
                      </div>
                      {selected && <CheckCircle2 className="h-5 w-5 shrink-0 text-[#0F625D]" />}
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => {
                    setRecFormError("");
                    setShowNewRec((v) => !v);
                  }}
                  className={`flex min-h-[76px] items-center gap-3 rounded-xl border border-dashed p-4 text-left transition ${
                    showNewRec
                      ? "border-[#0F625D] bg-[#E7F2EF]/40 text-[#0F625D]"
                      : "border-[#D8D0C5] bg-white text-[#4b5c57] hover:border-[#0F625D]"
                  }`}
                >
                  <UserPlus className="h-5 w-5 shrink-0 text-[#0F625D]" />
                  <div>
                    <div className="text-sm sm:text-base font-semibold text-[#1D2927]">
                      {showNewRec ? "Hide New Recipient Form" : "Book for Someone Else"}
                    </div>
                    <div className="text-xs text-[#64736F]">Mother, Father, Self, Spouse, or Family</div>
                  </div>
                </button>
              </div>
            )}

            {(showNewRec || recipients.length === 0) && (
              <form onSubmit={handleAddRecipient} className="space-y-4 border-t border-[#E7E1D9] pt-4">
                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-[#1D2927]">
                    Who needs care? *
                  </label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {RELATIONSHIP_OPTIONS.map((rel) => {
                      const active = newRec.relationship === rel;
                      return (
                        <button
                          key={rel}
                          type="button"
                          onClick={() => handleRelationshipSelect(rel)}
                          className={`min-h-[42px] rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition ${
                            active
                              ? "bg-[#0F625D] text-white"
                              : "border border-[#D8D0C5] bg-[#FAF8F5] text-[#1D2927] hover:bg-white"
                          }`}
                        >
                          {rel}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid gap-3.5 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs sm:text-sm font-medium text-[#4b5c57]">
                      Recipient Full Name *
                    </label>
                    <input
                      required
                      placeholder="e.g. Kamla Devi"
                      value={newRec.fullName}
                      onChange={(e) => setNewRec({ ...newRec, fullName: e.target.value })}
                      className={`mt-1 ${inputCls}`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs sm:text-sm font-medium text-[#4b5c57]">
                      Age (Years) *
                    </label>
                    <input
                      required
                      type="number"
                      min={1}
                      max={120}
                      value={newRec.age}
                      onChange={(e) => setNewRec({ ...newRec, age: Number(e.target.value) })}
                      className={`mt-1 ${inputCls}`}
                    />
                  </div>

                  {showGenderSelect && (
                    <div className="sm:col-span-2">
                      <label className="block text-xs sm:text-sm font-medium text-[#4b5c57]">
                        Gender *
                      </label>
                      <div className="mt-1.5 flex gap-2">
                        {[
                          { value: "FEMALE", label: "Female" },
                          { value: "MALE", label: "Male" },
                        ].map((g) => (
                          <button
                            key={g.value}
                            type="button"
                            onClick={() => setNewRec({ ...newRec, gender: g.value })}
                            className={`min-h-[42px] flex-1 rounded-xl text-sm font-semibold transition ${
                              newRec.gender === g.value
                                ? "bg-[#0F625D] text-white"
                                : "border border-[#D8D0C5] bg-[#FAF8F5] text-[#1D2927]"
                            }`}
                          >
                            {g.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs sm:text-sm font-medium text-[#4b5c57]">
                      6-digit PIN Code *
                    </label>
                    <input
                      required
                      pattern="\d{6}"
                      inputMode="numeric"
                      placeholder="e.g. 800001"
                      value={newRec.pinCode}
                      onChange={(e) =>
                        setNewRec({ ...newRec, pinCode: e.target.value.replace(/\D/g, "").slice(0, 6) })
                      }
                      className={`mt-1 ${inputCls}`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs sm:text-sm font-medium text-[#4b5c57]">
                      City *
                    </label>
                    <input
                      required
                      placeholder="e.g. Patna"
                      value={newRec.city}
                      onChange={(e) => setNewRec({ ...newRec, city: e.target.value })}
                      className={`mt-1 ${inputCls}`}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs sm:text-sm font-medium text-[#4b5c57]">
                      Home Address *
                    </label>
                    <input
                      required
                      placeholder="House/Flat No, Street, Area"
                      value={newRec.address}
                      onChange={(e) => setNewRec({ ...newRec, address: e.target.value })}
                      className={`mt-1 ${inputCls}`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs sm:text-sm font-medium text-[#4b5c57]">
                      Emergency Contact Name *
                    </label>
                    <input
                      required
                      placeholder="Family member name"
                      value={newRec.emergencyContactName}
                      onChange={(e) => setNewRec({ ...newRec, emergencyContactName: e.target.value })}
                      className={`mt-1 ${inputCls}`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs sm:text-sm font-medium text-[#4b5c57]">
                      Emergency Contact Phone *
                    </label>
                    <input
                      required
                      placeholder="10-digit mobile number"
                      value={newRec.emergencyContactPhone}
                      onChange={(e) => setNewRec({ ...newRec, emergencyContactPhone: e.target.value })}
                      className={`mt-1 ${inputCls}`}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs sm:text-sm font-medium text-[#4b5c57]">
                      Mobility or Comfort Notes (Optional)
                    </label>
                    <input
                      placeholder="e.g. Uses walking stick, prefers warm water"
                      value={newRec.personalCareNeeds}
                      onChange={(e) => setNewRec({ ...newRec, personalCareNeeds: e.target.value })}
                      className={`mt-1 ${inputCls}`}
                    />
                  </div>
                </div>

                {recFormError && (
                  <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-red-800">
                    {recFormError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={savingRecipient}
                  className="min-h-[46px] rounded-xl bg-[#0F625D] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#084C48] disabled:opacity-60"
                >
                  {savingRecipient ? "Saving Recipient..." : "Save & Select Recipient"}
                </button>
              </form>
            )}
          </section>

          {/* STEP 2 — VISIT LOCATION */}
          <section id="step-2" className="rounded-2xl border border-[#E7E1D9] bg-white p-5 sm:p-7 space-y-5">
            <StepHeader
              stepNumber={2}
              title="Visit Location"
              subtitle="Select your service city and confirm your exact home address using Google Maps or manual entry."
              completed={Boolean(selectedCityId && location?.confirmed)}
            />

            {catalog && (
              <CitySelector
                cities={catalog.cities}
                selectedCityId={selectedCityId}
                onSelectCity={(c) => setSelectedCityId(c.id)}
                defaultContact={user.mobile}
              />
            )}

            {selectedCityObj && (
              <LocationPickerMap
                recipientKey={selectedRecipientId}
                cityName={selectedCityObj.name}
                stateName={selectedCityObj.state}
                centerLat={selectedCityObj.centerLat}
                centerLng={selectedCityObj.centerLng}
                initialLocation={{
                  formattedAddress: selectedRecObj
                    ? `${selectedRecObj.address}, ${selectedRecObj.city}, ${selectedCityObj.state} ${selectedRecObj.pinCode}`
                    : "",
                  streetLocality: selectedRecObj?.address || "",
                  pinCode: selectedRecObj?.pinCode || "",
                  cityName: selectedCityObj.name,
                  stateName: selectedCityObj.state,
                }}
                onChange={setLocation}
              />
            )}

            {selectedCityObj?.operationalActive && quoteRes?.coverageWarning && (
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs sm:text-sm text-amber-900">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{quoteRes.coverageWarning}</span>
              </div>
            )}
          </section>

          {/* STEP 3 — SELECT CARE SERVICES */}
          <section id="step-3" className="rounded-2xl border border-[#E7E1D9] bg-white p-5 sm:p-7 space-y-5">
            <StepHeader
              stepNumber={3}
              title="Select Care Services"
              subtitle="Tap one or more personal hygiene services needed during this visit."
              completed={selectedServices.length > 0}
            />

            <div className="grid gap-3.5 sm:grid-cols-2">
              {catalog?.services.map((s) => {
                const checked = selectedServices.includes(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() =>
                      setSelectedServices((prev) =>
                        checked ? prev.filter((x) => x !== s.id) : [...prev, s.id]
                      )
                    }
                    className={`flex flex-col justify-between rounded-xl border p-4 text-left transition ${
                      checked
                        ? "border-[#0F625D] bg-[#E7F2EF]/60 ring-1 ring-[#0F625D]"
                        : "border-[#E7E1D9] bg-[#FAF8F5] hover:bg-white"
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 font-bold text-sm sm:text-base text-[#0F625D]">
                          <HeartHandshake className="h-4 w-4 shrink-0" />
                          <span>{lang === "hi" ? s.nameHi : s.nameEn}</span>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            checked
                              ? "bg-[#0F625D] text-white"
                              : "bg-white border border-[#D8D0C5] text-[#64736F]"
                          }`}
                        >
                          {checked ? "Selected ✓" : "Select"}
                        </span>
                      </div>
                      <p className="mt-2 text-xs sm:text-sm text-[#64736F]">{s.descriptionEn}</p>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-[#E7E1D9]/70 pt-2.5 text-xs sm:text-sm font-semibold text-[#1D2927]">
                      <span>{s.defaultDuration} mins</span>
                      <span className="text-[#0F625D]">₹{s.basePrice1Hr}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* STEP 4 — ADDITIONAL SERVICES (OPTIONAL) */}
          <section id="step-4" className="rounded-2xl border border-[#E7E1D9] bg-white p-5 sm:p-7 space-y-5">
            <StepHeader
              stepNumber={4}
              title="Additional Services (Optional)"
              subtitle="Add extra grooming or dressing assistance if needed. Skip if not required."
              completed={true}
            />

            <div className="grid gap-3 sm:grid-cols-2">
              {catalog?.addOns.map((a) => {
                const checked = selectedAddOns.includes(a.id);
                return (
                  <label
                    key={a.id}
                    className={`flex min-h-[64px] cursor-pointer items-start justify-between gap-3 rounded-xl border p-4 text-xs sm:text-sm transition ${
                      checked
                        ? "border-[#0F625D] bg-[#E7F2EF]/50 ring-1 ring-[#0F625D]"
                        : "border-[#E7E1D9] bg-[#FAF8F5] hover:bg-white"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedAddOns((prev) =>
                            checked ? prev.filter((x) => x !== a.id) : [...prev, a.id]
                          )
                        }
                        className="mt-1 h-4 w-4 accent-[#0F625D]"
                      />
                      <div>
                        <strong className="block text-[#1D2927]">{a.nameEn}</strong>
                        <span className="text-[#64736F]">{a.descriptionEn}</span>
                      </div>
                    </div>
                    <span className="shrink-0 font-bold text-[#0F625D]">+₹{a.price}</span>
                  </label>
                );
              })}
            </div>
          </section>

          {/* STEP 5 — DATE & TIME */}
          <section id="step-5" className="rounded-2xl border border-[#E7E1D9] bg-white p-5 sm:p-7 space-y-5">
            <StepHeader
              stepNumber={5}
              title="Date & Time"
              subtitle="Pick a convenient visit date, time slot, duration, and visit frequency."
              completed={Boolean(scheduledDate >= todayStr && timeSlot)}
            />

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#1D2927]">
                  <Calendar className="h-4 w-4 text-[#0F625D]" /> Visit Date *
                </label>
                <input
                  type="date"
                  min={todayStr}
                  value={scheduledDate}
                  onChange={(e) => setScheduledDate(e.target.value)}
                  className={`mt-2 ${inputCls}`}
                />
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#1D2927]">
                  <Clock className="h-4 w-4 text-[#0F625D]" /> Duration *
                </label>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {DURATION_OPTIONS.map((d) => (
                    <button
                      key={d.minutes}
                      type="button"
                      onClick={() => setDurationMinutes(d.minutes)}
                      className={`min-h-[44px] rounded-xl px-2 py-2 text-xs sm:text-sm font-semibold transition ${
                        durationMinutes === d.minutes
                          ? "bg-[#0F625D] text-white"
                          : "border border-[#D8D0C5] bg-[#FAF8F5] text-[#1D2927] hover:bg-white"
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs sm:text-sm font-semibold text-[#1D2927]">
                Preferred Time Slot *
              </label>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-6">
                {TIME_SLOTS.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setTimeSlot(slot)}
                    className={`min-h-[44px] rounded-xl px-3 py-2 text-xs sm:text-sm font-semibold transition ${
                      timeSlot === slot
                        ? "bg-[#0F625D] text-white"
                        : "border border-[#D8D0C5] bg-[#FAF8F5] text-[#1D2927] hover:bg-white"
                    }`}
                  >
                    {slot}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs sm:text-sm font-semibold text-[#1D2927]">
                Visit Repeat Schedule
              </label>
              <div className="mt-2 flex flex-wrap gap-2">
                {FREQUENCY_OPTIONS.map((f) => (
                  <button
                    key={f.value}
                    type="button"
                    onClick={() => setRecurringFrequency(f.value)}
                    className={`min-h-[42px] rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition ${
                      recurringFrequency === f.value
                        ? "bg-[#0F625D] text-white"
                        : "border border-[#D8D0C5] bg-[#FAF8F5] text-[#1D2927] hover:bg-white"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* STEP 6 — CAREGIVER PREFERENCE */}
          <section id="step-6" className="rounded-2xl border border-[#E7E1D9] bg-white p-5 sm:p-7 space-y-5">
            <StepHeader
              stepNumber={6}
              title="Caregiver Preference"
              subtitle="Choose caregiver gender comfort and add any helpful home instructions."
              completed={Boolean(genderPref)}
            />

            <div className="grid gap-3 sm:grid-cols-3">
              {GENDER_PREF_OPTIONS.map((opt) => {
                const selected = genderPref === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setGenderPref(opt.value)}
                    className={`flex min-h-[76px] flex-col justify-between rounded-xl border p-4 text-left transition ${
                      selected
                        ? "border-[#0F625D] bg-[#E7F2EF]/60 ring-1 ring-[#0F625D]"
                        : "border-[#E7E1D9] bg-[#FAF8F5] hover:bg-white"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-sm font-bold text-[#1D2927]">{opt.label}</span>
                      {selected && <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0F625D]" />}
                    </div>
                    <span className="mt-1 text-xs text-[#64736F]">{opt.hint}</span>
                  </button>
                );
              })}
            </div>

            {previousCaregivers.length > 0 && (
              <div>
                <label className="block text-xs sm:text-sm font-medium text-[#4b5c57]">
                  Preferred Previous Caregiver (Optional)
                </label>
                <select
                  value={preferredCaregiverId}
                  onChange={(e) => setPreferredCaregiverId(e.target.value)}
                  className={`mt-1.5 ${inputCls}`}
                >
                  <option value="">No preference (match any suitable caregiver)</option>
                  {previousCaregivers.map((cg) => (
                    <option key={cg.id} value={cg.id}>
                      {cg.fullName}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs sm:text-sm font-medium text-[#4b5c57]">
                Special Care or Gate Instructions (Optional)
              </label>
              <textarea
                rows={2}
                placeholder="e.g. Ring left bell, warm water preferred..."
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#D8D0C5] bg-white px-3.5 py-2.5 text-sm sm:text-base text-[#1D2927] focus:border-[#0F625D] focus:outline-none focus:ring-2 focus:ring-[#0F625D]/15"
              />
            </div>

            {quoteRes?.operationalAvailable && (
              <div className="flex items-center gap-2 rounded-xl bg-[#E7F2EF]/70 px-4 py-3 text-xs sm:text-sm font-semibold text-[#0F625D]">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span>
                  {quoteRes.availableCaregivers?.length > 0
                    ? `${quoteRes.availableCaregivers.length} verified caregiver(s) available for this slot in ${selectedCityObj?.name}.`
                    : `Care Saathi Admin will assign a verified caregiver for your visit in ${selectedCityObj?.name}.`}
                </span>
              </div>
            )}
          </section>

          {/* STEP 7 — REVIEW & PAYMENT */}
          <section id="step-7" className="rounded-2xl border border-[#E7E1D9] bg-white p-5 sm:p-7 space-y-5">
            <StepHeader
              stepNumber={7}
              title="Review & Payment"
              subtitle="Choose how you would like to pay and add an optional coupon code."
              completed={Boolean(paymentMethod)}
            />

            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setPaymentMethod("UPI")}
                className={`rounded-xl border p-4 text-left transition ${
                  paymentMethod === "UPI"
                    ? "border-[#0F625D] bg-[#E7F2EF]/60 ring-1 ring-[#0F625D]"
                    : "border-[#E7E1D9] bg-[#FAF8F5] hover:bg-white"
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-bold text-[#0F625D] text-sm sm:text-base">
                    <QrCode className="h-5 w-5" /> Pay via UPI
                  </div>
                  {paymentMethod === "UPI" && <CheckCircle2 className="h-5 w-5 text-[#0F625D]" />}
                </div>
                <p className="mt-1 text-xs sm:text-sm text-[#64736F]">
                  Google Pay, PhonePe, Paytm, BHIM via QR or UPI ID.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod("COD")}
                className={`rounded-xl border p-4 text-left transition ${
                  paymentMethod === "COD"
                    ? "border-[#0F625D] bg-[#E7F2EF]/60 ring-1 ring-[#0F625D]"
                    : "border-[#E7E1D9] bg-[#FAF8F5] hover:bg-white"
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-bold text-[#0F625D] text-sm sm:text-base">
                    <Banknote className="h-5 w-5" /> Cash on Delivery
                  </div>
                  {paymentMethod === "COD" && <CheckCircle2 className="h-5 w-5 text-[#0F625D]" />}
                </div>
                <p className="mt-1 text-xs sm:text-sm text-[#64736F]">
                  Pay the caregiver in cash after the visit is completed.
                </p>
              </button>
            </div>

            <div className="max-w-sm">
              <label className="block text-xs sm:text-sm font-medium text-[#4b5c57]">
                Coupon Code (Optional)
              </label>
              <input
                placeholder="e.g. WELCOME100"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value)}
                className={`mt-1.5 ${inputCls}`}
              />
              {quoteRes?.quote?.couponApplied && (
                <p className="mt-1.5 text-xs font-semibold text-emerald-700">
                  Coupon {quoteRes.quote.couponApplied} applied (−₹{quoteRes.quote.discountAmount})
                </p>
              )}
              {quoteRes?.quote?.couponError && (
                <p className="mt-1.5 text-xs font-medium text-red-600">{quoteRes.quote.couponError}</p>
              )}
            </div>
          </section>

          {/* STEP 8 — CONFIRM BOOKING (SYNCHRONIZED SUMMARY + FINAL CONFIRMATION) */}
          <section id="step-8" className="rounded-2xl border-2 border-[#0F625D]/25 bg-white p-5 sm:p-7 space-y-6">
            <StepHeader
              stepNumber={8}
              title="Confirm Booking"
              subtitle="Review all details carefully before confirming your personal care visit."
              completed={Boolean(createdBooking)}
            />

            {/* Synchronized Booking Summary */}
            <div className="grid gap-6 md:grid-cols-2">
              <div className="space-y-3 rounded-xl bg-[#FAF8F5] p-4 sm:p-5 text-sm border border-[#E7E1D9]">
                <h3 className="font-bold text-[#1D2927] text-base">Visit Details</h3>

                <div className="space-y-2 text-xs sm:text-sm">
                  <div>
                    <span className="text-[#64736F] block">Care Recipient</span>
                    <strong className="text-[#1D2927]">
                      {selectedRecObj
                        ? `${selectedRecObj.fullName} (${selectedRecObj.relationship || "Family"}, Age ${selectedRecObj.age})`
                        : "Not selected"}
                    </strong>
                  </div>

                  <div>
                    <span className="text-[#64736F] block">Selected Services</span>
                    {selectedServiceObjs.length > 0 ? (
                      <ul className="mt-0.5 space-y-0.5 font-semibold text-[#1D2927]">
                        {selectedServiceObjs.map((s) => (
                          <li key={s.id}>
                            • {lang === "hi" ? s.nameHi : s.nameEn} (₹{s.basePrice1Hr})
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <strong className="text-red-700">No service selected</strong>
                    )}
                  </div>

                  <div>
                    <span className="text-[#64736F] block">Additional Services</span>
                    <strong className="text-[#1D2927]">
                      {selectedAddOnObjs.length > 0
                        ? selectedAddOnObjs.map((a) => `${a.nameEn} (+₹${a.price})`).join(", ")
                        : "None"}
                    </strong>
                  </div>

                  <div>
                    <span className="text-[#64736F] flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-[#0F625D]" /> Visit Address
                    </span>
                    <strong className="text-[#1D2927] break-words">
                      {confirmedDisplayAddress || "Pending address"}
                    </strong>
                    <span
                      className={`mt-0.5 block text-xs font-semibold ${
                        location?.confirmed ? "text-[#0F625D]" : "text-amber-700"
                      }`}
                    >
                      {location?.confirmed
                        ? `Address Confirmed ✓ (PIN ${location.pinCode})`
                        : "Confirm your address in Step 2"}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <div>
                      <span className="text-[#64736F] block">Date &amp; Time</span>
                      <strong className="text-[#1D2927]">
                        {scheduledDate} • {timeSlot}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[#64736F] block">Duration</span>
                      <strong className="text-[#1D2927]">{durationMinutes} mins</strong>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <span className="text-[#64736F] block">Caregiver Preference</span>
                      <strong className="text-[#1D2927]">
                        {GENDER_PREF_OPTIONS.find((g) => g.value === genderPref)?.label || genderPref}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[#64736F] block">Payment Method</span>
                      <strong className="text-[#0F625D]">
                        {paymentMethod === "UPI" ? "UPI Payment" : "Cash on Delivery"}
                      </strong>
                    </div>
                  </div>
                </div>
              </div>

              {/* Price Summary */}
              <div className="flex flex-col justify-between space-y-4 rounded-xl bg-[#FAF8F5] p-4 sm:p-5 border border-[#E7E1D9]">
                <div className="space-y-3">
                  <h3 className="font-bold text-[#1D2927] text-base">Price Summary</h3>

                  {quoteRes ? (
                    <div className="space-y-2.5 text-sm">
                      <div className="flex justify-between">
                        <span className="text-[#64736F]">Service Price</span>
                        <span className="font-semibold text-[#1D2927]">₹{quoteRes.quote.baseAmount}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#64736F]">Add-on Price</span>
                        <span className="font-semibold text-[#1D2927]">₹{quoteRes.quote.addOnAmount}</span>
                      </div>
                      {quoteRes.quote.extraDurationAmount > 0 && (
                        <div className="flex justify-between">
                          <span className="text-[#64736F]">Extra Duration</span>
                          <span className="font-semibold text-[#1D2927]">₹{quoteRes.quote.extraDurationAmount}</span>
                        </div>
                      )}
                      {quoteRes.quote.travelCharge > 0 && (
                        <div className="flex justify-between">
                          <span className="text-[#64736F]">Area Travel Charge</span>
                          <span className="font-semibold text-[#1D2927]">₹{quoteRes.quote.travelCharge}</span>
                        </div>
                      )}
                      {quoteRes.quote.discountAmount > 0 && (
                        <div className="flex justify-between text-emerald-700 font-medium">
                          <span>Discount ({quoteRes.quote.couponApplied})</span>
                          <span>−₹{quoteRes.quote.discountAmount}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-xs text-[#64736F]">
                        <span>
                          {quoteRes.quote.taxName} ({quoteRes.quote.taxRatePercent}%)
                        </span>
                        <span>₹{quoteRes.quote.taxAmount}</span>
                      </div>
                      <div className="flex justify-between border-t border-[#E7E1D9] pt-3 text-lg sm:text-xl font-extrabold text-[#0F625D]">
                        <span>Total Amount</span>
                        <span>₹{quoteRes.quote.totalAmount}</span>
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-[#64736F]">
                      Select your city and at least one service to calculate total payable.
                    </p>
                  )}
                </div>

                <div className="space-y-3">
                  {quoteRes && !quoteRes.operationalAvailable && quoteRes.coverageWarning && (
                    <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                      <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>{quoteRes.coverageWarning}</span>
                    </div>
                  )}

                  {quoteError && (
                    <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs sm:text-sm text-red-800">
                      <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>{quoteError}</span>
                    </div>
                  )}

                  {readinessBlocker && !quoteError && (
                    <p className="text-xs font-medium text-[#64736F]">{readinessBlocker}</p>
                  )}

                  <button
                    type="button"
                    onClick={submitBooking}
                    disabled={loading || !quoteRes || !quoteRes.operationalAvailable}
                    className="min-h-[52px] w-full rounded-xl bg-[#0F625D] py-3.5 text-base font-bold text-white shadow-sm transition hover:bg-[#084C48] disabled:opacity-50"
                  >
                    {loading
                      ? "Confirming Booking..."
                      : quoteRes && !quoteRes.operationalAvailable
                      ? "Coverage Not Yet Active Here"
                      : `Confirm Booking — ₹${quoteRes?.quote?.totalAmount ?? 0}`}
                  </button>
                </div>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
