"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { ShieldCheck, HeartHandshake, Lock, CheckCircle2, Users, Sparkles, PhoneCall } from "lucide-react";
import { useApp } from "@/components/AppProvider";

export default function AboutPage() {
  const { lang } = useApp();

  const coreValues = [
    { title: "Dignity First", desc: "Every interaction respects the elder's personal boundaries, pace, and comfort." },
    { title: "Privacy & Respect", desc: "Strict consent-based care and confidential handling of family information." },
    { title: "Verified Caregivers", desc: "Structured identity screening, reference checks, and mandatory non-clinical training." },
    { title: "Transparent Pricing", desc: "Upfront hourly rates and add-ons shown clearly before confirmation." },
    { title: "Family Trust", desc: "Consent-gated care reports and revocable family dashboard permissions." },
    { title: "Accessible Assistance", desc: "Bilingual Hindi/English support, voice assistant, and senior-friendly design." },
  ];

  const faqs = [
    {
      q: "Is Care Saathi a hospital or nursing agency?",
      a: "No. Care Saathi provides strictly non-clinical personal hygiene assistance at home (such as bathing, bathroom support, and grooming). We do not provide medical diagnosis, injections, or clinical nursing.",
    },
    {
      q: "Who is eligible for Care Saathi services?",
      a: "Adults aged 60 and above are eligible automatically. Individuals aged 40–59 with a serious illness or functional limitation are also eligible, and requests below 40 can be submitted for manual admin review.",
    },
    {
      q: "Can I choose a female or male caregiver?",
      a: "Yes. You can specify a female or male caregiver preference during booking, subject to verified caregiver availability in your service area.",
    },
    {
      q: "How does family authorization work?",
      a: "The primary account holder can grant or revoke access for registered family members anytime. Care reports are only shared with explicit recipient consent.",
    },
  ];

  return (
    <div className="space-y-16 pb-16">
      {/* 1. Hero / About Care Saathi */}
      <section className="border-b border-[#E7E1D9] bg-white py-14">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-2">
          <div className="space-y-4">
            <span className="inline-block rounded-full bg-[#E7F2EF] px-4 py-1 text-xs font-bold text-[#0F625D]">
              Care Saathi — Dignity, Comfort &amp; Care at Home
            </span>
            <h1 className="text-3xl font-extrabold text-[#1D2927] sm:text-4xl">
              {lang === "hi" ? "केयर साथी के बारे में" : "About Care Saathi"}
            </h1>
            <p className="text-base text-[#64736F] leading-relaxed">
              Care Saathi is designed to make respectful personal hygiene assistance more accessible for elderly individuals and families. We connect families with caregivers for non-clinical daily personal hygiene support in the comfort of their homes.
            </p>
          </div>
          <div className="overflow-hidden rounded-3xl border border-[#E7E1D9] shadow-sm">
            <Image
              src="/images/family-trust.jpg"
              alt="Indian family smiling together with elderly parents at home"
              width={720}
              height={480}
              className="h-[320px] w-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* 2, 3, 4. Our Story, Mission, Vision */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 grid gap-6 md:grid-cols-3">
        <div className="rounded-2xl border border-[#E7E1D9] bg-white p-6 space-y-2">
          <h2 className="text-lg font-bold text-[#0F625D]">Our Story</h2>
          <p className="text-sm text-[#64736F] leading-relaxed">
            Care Saathi was created to bridge a deeply personal gap: helping seniors who struggle with daily bathing, bathroom mobility, and grooming receive respectful support at home without feeling like they are in a hospital.
          </p>
        </div>
        <div className="rounded-2xl border border-[#E7E1D9] bg-white p-6 space-y-2">
          <h2 className="text-lg font-bold text-[#0F625D]">Our Mission</h2>
          <p className="text-sm text-[#64736F] leading-relaxed">
            To help older adults maintain dignity, comfort, privacy, and independence through respectful personal care assistance.
          </p>
        </div>
        <div className="rounded-2xl border border-[#E7E1D9] bg-white p-6 space-y-2">
          <h2 className="text-lg font-bold text-[#0F625D]">Our Vision</h2>
          <p className="text-sm text-[#64736F] leading-relaxed">
            To build a trusted and accessible home personal-care support network for families across India.
          </p>
        </div>
      </section>

      {/* 5. Why Choose Care Saathi (Core Values) */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 space-y-6">
        <h2 className="text-2xl font-bold text-[#1D2927]">Why Choose Care Saathi?</h2>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {coreValues.map((v) => (
            <div key={v.title} className="rounded-2xl border border-[#E7E1D9] bg-white p-5 space-y-2">
              <CheckCircle2 className="h-5 w-5 text-[#0F625D]" />
              <h3 className="font-bold text-[#1D2927]">{v.title}</h3>
              <p className="text-xs text-[#64736F] leading-relaxed">{v.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 6. How Our Platform Works */}
      <section className="border-y border-[#E7E1D9] bg-white py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 space-y-6">
          <h2 className="text-2xl font-bold text-[#1D2927]">How Our Platform Works</h2>
          <div className="grid gap-5 sm:grid-cols-4 text-sm">
            {[
              { step: "1", title: "Add Recipient & Check Eligibility", desc: "Select yourself or a parent and review transparent eligibility rules." },
              { step: "2", title: "Choose Hygiene Services", desc: "Pick bathing, bathroom, or grooming assistance and view upfront pricing." },
              { step: "3", title: "Verified Caregiver Match", desc: "We match trained, verified caregivers by PIN code and gender preference." },
              { step: "4", title: "Consent-First Home Visit", desc: "Caregiver checks in with verbal consent and shares a non-clinical visit report." },
            ].map((s) => (
              <div key={s.step} className="rounded-2xl border border-[#E7E1D9] bg-[#FAF8F5] p-5 space-y-2">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#0F625D] text-xs font-bold text-white">
                  {s.step}
                </span>
                <h3 className="font-bold text-[#1D2927]">{s.title}</h3>
                <p className="text-xs text-[#64736F]">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7 & 8. Care Standards & Safety & Privacy */}
      <section id="standards" className="mx-auto max-w-7xl px-4 sm:px-6 grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-[#E7E1D9] bg-white p-6 space-y-3">
          <h2 className="flex items-center gap-2 text-xl font-bold text-[#1D2927]">
            <Sparkles className="h-5 w-5 text-[#0F625D]" /> Our Care Standards
          </h2>
          <p className="text-sm text-[#64736F] leading-relaxed">
            Caregivers follow a strict code of conduct: always ask for verbal consent before starting any task, maintain privacy with towels and closed doors, and stop immediately if the recipient feels uncomfortable.
          </p>
        </div>
        <div id="privacy" className="rounded-2xl border border-[#E7E1D9] bg-white p-6 space-y-3">
          <h2 className="flex items-center gap-2 text-xl font-bold text-[#1D2927]">
            <Lock className="h-5 w-5 text-[#0F625D]" /> Safety &amp; Privacy
          </h2>
          <p className="text-sm text-[#64736F] leading-relaxed">
            Identity documents are reviewed privately by authorized administrators and never displayed publicly. Family access requires explicit authorization and can be revoked at any time.
          </p>
        </div>
      </section>

      {/* 9. FAQs */}
      <section id="faq" className="mx-auto max-w-4xl px-4 sm:px-6 space-y-4">
        <h2 className="text-2xl font-bold text-[#1D2927]">Frequently Asked Questions</h2>
        <div className="space-y-3">
          {faqs.map((f) => (
            <div key={f.q} className="rounded-2xl border border-[#E7E1D9] bg-white p-5">
              <h3 className="font-bold text-[#0F625D] text-sm">{f.q}</h3>
              <p className="mt-1.5 text-xs text-[#64736F] leading-relaxed">{f.a}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 10 & 11. Contact & Book CTA */}
      <section id="contact" className="mx-auto max-w-5xl px-4 sm:px-6">
        <div className="rounded-3xl bg-[#0F625D] p-8 text-white sm:p-10 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="space-y-2 max-w-xl">
            <h2 className="text-2xl font-bold">Ready to Arrange Dignified Care at Home?</h2>
            <p className="text-sm text-white/85">
              Book a non-clinical personal hygiene visit or reach our support desk via your dashboard. For medical emergencies, always dial 112 or 108.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/book" className="rounded-xl bg-white px-6 py-3 text-sm font-semibold text-[#0F625D] hover:bg-[#E7F2EF]">
              Book Personal Care
            </Link>
            <Link href="/dashboard" className="inline-flex items-center gap-1.5 rounded-xl border border-white/40 px-5 py-3 text-sm font-semibold text-white hover:bg-white/10">
              <PhoneCall className="h-4 w-4" /> Contact Support
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
