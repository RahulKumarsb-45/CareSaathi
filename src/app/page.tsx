"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ShieldCheck,
  Star,
  CheckCircle2,
  CalendarCheck,
  ArrowRight,
  Lock,
  HeartHandshake,
  Users,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { t } from "@/lib/i18n";

interface ServiceItem {
  id: string;
  slug: string;
  nameEn: string;
  nameHi: string;
  descriptionEn: string;
  descriptionHi: string;
  basePrice1Hr: number;
  basePrice2Hr: number;
}

interface ReviewItem {
  id: string;
  overallRating: number;
  comment: string | null;
  isVerifiedBooking: boolean;
  createdAt: string;
  customer: { fullName: string };
  caregiver: { user: { fullName: string } };
}

export default function HomePage() {
  const { lang } = useApp();
  const copy = t(lang);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);

  useEffect(() => {
    fetch("/api/catalog")
      .then((r) => r.json())
      .then((d) => setServices(d.services || []));
    fetch("/api/reviews")
      .then((r) => r.json())
      .then((d) => setReviews(d.reviews || []));
  }, []);

  return (
    <div>
      {/* 1. Hero Section */}
      <section className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-2 lg:py-16">
        <div className="space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#0F625D]/20 bg-[#E7F2EF] px-4 py-1.5 text-xs font-semibold text-[#0F625D]">
            <ShieldCheck className="h-4 w-4" />
            <span>{copy.nonClinicalBadge}</span>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-[#1D2927] sm:text-5xl leading-tight">
            {copy.heroTitle}
          </h1>
          <p className="text-base text-[#64736F] sm:text-lg leading-relaxed">
            {copy.heroSubtitle}
          </p>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/book"
              className="inline-flex items-center gap-2 rounded-xl bg-[#0F625D] px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#084C48]"
            >
              <CalendarCheck className="h-5 w-5" />
              {copy.ctaBook}
            </Link>
            <Link
              href="/caregiver"
              className="inline-flex items-center gap-2 rounded-xl border border-[#0F625D] bg-white px-6 py-3.5 text-sm font-semibold text-[#0F625D] transition hover:bg-[#E7F2EF]"
            >
              {copy.ctaJoinCaregiver}
            </Link>
          </div>
        </div>

        <div className="overflow-hidden rounded-3xl border border-[#E7E1D9] bg-white shadow-md">
          <Image
            src="/images/hero-care.jpg"
            alt="Respectful Care Saathi caregiver assisting an elderly Indian grandmother at home"
            width={800}
            height={560}
            className="h-[360px] w-full object-cover sm:h-[430px]"
            priority
          />
        </div>
      </section>

      {/* 2. Trust and Safety Highlights */}
      <section className="border-y border-[#E7E1D9] bg-white py-8">
        <div className="mx-auto grid max-w-7xl gap-4 px-4 sm:grid-cols-2 lg:grid-cols-4 sm:px-6 text-sm">
          {[
            { icon: ShieldCheck, title: "Caregiver Screening Process", desc: "Identity, reference & training verification before assignment." },
            { icon: CheckCircle2, title: "Transparent Pricing", desc: "Upfront hourly rates starting at ₹399 with zero hidden charges." },
            { icon: Lock, title: "Respectful Personal Care", desc: "Consent-first hygiene assistance preserving privacy & dignity." },
            { icon: Users, title: "Family-Centred Support", desc: "Consent-based care reports & revocable family permissions." },
          ].map((item) => (
            <div key={item.title} className="flex items-start gap-3 rounded-xl bg-[#FAF8F5] p-4 border border-[#E7E1D9]">
              <item.icon className="h-5 w-5 shrink-0 text-[#0F625D] mt-0.5" />
              <div>
                <h2 className="font-bold text-[#1D2927] text-sm">{item.title}</h2>
                <p className="text-xs text-[#64736F] mt-0.5">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Our Personal Care Services */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-2xl font-bold text-[#1D2927] sm:text-3xl">
              {lang === "hi" ? "हमारी व्यक्तिगत देखभाल सेवाएं" : "Our Personal Care Services"}
            </h2>
            <p className="mt-1.5 text-sm text-[#64736F]">
              Non-clinical daily personal hygiene assistance at home. Not a medical or nursing service.
            </p>
          </div>
          <Link href="/services" className="inline-flex items-center gap-1 text-sm font-semibold text-[#0F625D] hover:underline">
            View All Services <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((svc) => (
            <div key={svc.id} className="flex flex-col justify-between rounded-2xl border border-[#E7E1D9] bg-white p-6 shadow-xs transition hover:border-[#0F625D]/40">
              <div>
                <h3 className="text-lg font-bold text-[#0F625D]">
                  {lang === "hi" ? svc.nameHi : svc.nameEn}
                </h3>
                <p className="mt-2 text-sm text-[#64736F]">
                  {lang === "hi" ? svc.descriptionHi : svc.descriptionEn}
                </p>
              </div>
              <div className="mt-5 flex items-center justify-between border-t border-[#E7E1D9] pt-4 text-sm">
                <div>
                  <span className="font-bold text-[#1D2927]">₹{svc.basePrice1Hr}</span>
                  <span className="text-xs text-[#64736F]"> / 1 hr • ₹{svc.basePrice2Hr} / 2 hr</span>
                </div>
                <Link href="/book" className="font-semibold text-[#0F625D] hover:underline">
                  Select →
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 4. How Care Saathi Works */}
      <section className="border-y border-[#E7E1D9] bg-white py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 space-y-8">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-2xl font-bold text-[#1D2927] sm:text-3xl">How Care Saathi Works</h2>
            <p className="mt-1.5 text-sm text-[#64736F]">Simple, transparent steps designed for seniors and busy families.</p>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { n: "01", title: "Create Profile & Check Eligibility", desc: "Add your parent's details and preferences securely." },
              { n: "02", title: "Select Services & Schedule", desc: "Choose hygiene assistance, duration, and preferred caregiver gender." },
              { n: "03", title: "Verified Caregiver Match", desc: "Matched with a screened, trained caregiver covering your PIN code." },
              { n: "04", title: "Respectful Visit & Report", desc: "Consent-verified check-in and optional family care report." },
            ].map((s) => (
              <div key={s.n} className="rounded-2xl border border-[#E7E1D9] bg-[#FAF8F5] p-5 space-y-2">
                <span className="text-xs font-extrabold text-[#0F625D]">{s.n}</span>
                <h3 className="font-bold text-[#1D2927]">{s.title}</h3>
                <p className="text-xs text-[#64736F]">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Why Choose Care Saathi */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <div className="overflow-hidden rounded-3xl border border-[#E7E1D9] bg-white shadow-xs">
            <Image
              src="/images/family-trust.jpg"
              alt="Indian family smiling together with elderly parents at home"
              width={720}
              height={500}
              className="h-[340px] w-full object-cover"
            />
          </div>
          <div className="space-y-4">
            <h2 className="text-2xl font-bold text-[#1D2927] sm:text-3xl">Why Families Choose Care Saathi</h2>
            <p className="text-sm text-[#64736F] leading-relaxed">
              Managing personal hygiene for an aging parent from another city or alongside work is stressful. Care Saathi brings structure, consent, and accountability to home personal care.
            </p>
            <ul className="space-y-2.5 text-sm text-[#1D2927]">
              <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-[#0F625D]" /> Dignity First: recipients can pause or stop care anytime</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-[#0F625D]" /> Non-clinical clarity: no false medical promises</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-[#0F625D]" /> Bilingual English &amp; Hindi website + voice assistant</li>
            </ul>
            <Link href="/family" className="inline-block rounded-xl bg-[#0F625D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#084C48]">
              Open Family Dashboard
            </Link>
          </div>
        </div>
      </section>

      {/* 6. About Care Saathi */}
      <section className="border-y border-[#E7E1D9] bg-[#E7F2EF]/50 py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 space-y-8">
          <div className="max-w-3xl space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#0F625D]">About Care Saathi</span>
            <h2 className="text-2xl font-bold text-[#1D2927] sm:text-3xl">Dignity, Comfort &amp; Care at Home</h2>
            <p className="text-sm text-[#64736F] leading-relaxed">
              Care Saathi is designed to make respectful personal hygiene assistance more accessible for elderly individuals and families. We connect families with caregivers for non-clinical daily personal hygiene support in the comfort of their homes.
            </p>
          </div>
          <div className="grid gap-5 md:grid-cols-2">
            <div className="rounded-2xl border border-[#E7E1D9] bg-white p-6">
              <h3 className="font-bold text-[#0F625D]">Our Mission</h3>
              <p className="mt-1.5 text-sm text-[#64736F]">
                To help older adults maintain dignity, comfort, privacy, and independence through respectful personal care assistance.
              </p>
            </div>
            <div className="rounded-2xl border border-[#E7E1D9] bg-white p-6">
              <h3 className="font-bold text-[#0F625D]">Our Vision</h3>
              <p className="mt-1.5 text-sm text-[#64736F]">
                To build a trusted and accessible home personal-care support network for families across India.
              </p>
            </div>
          </div>
          <Link href="/about" className="inline-flex items-center gap-1 text-sm font-semibold text-[#0F625D] hover:underline">
            Read Our Story &amp; Care Standards <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* 7. Caregiver Introduction / Join Our Team */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="rounded-3xl border border-[#E7E1D9] bg-white p-8 sm:p-10 grid gap-8 items-center lg:grid-cols-2">
          <div className="space-y-3">
            <h2 className="text-2xl font-bold text-[#1D2927]">Caregivers Who Lead With Respect</h2>
            <p className="text-sm text-[#64736F] leading-relaxed">
              Every caregiver applicant goes through identity verification, reference checks, and mandatory non-clinical hygiene &amp; dignity training before receiving assignments.
            </p>
            <Link href="/caregiver" className="inline-flex items-center gap-2 rounded-xl border border-[#0F625D] px-5 py-2.5 text-sm font-semibold text-[#0F625D] hover:bg-[#E7F2EF]">
              <HeartHandshake className="h-4 w-4" /> Apply as a Caregiver
            </Link>
          </div>
          <div className="overflow-hidden rounded-2xl border border-[#E7E1D9]">
            <Image
              src="/images/care-tips.jpg"
              alt="Safe home mobility illustration with grab bar and non-slip mat"
              width={600}
              height={340}
              className="h-56 w-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* 8. Family Testimonials (Real Completed Bookings Only) */}
      <section className="border-y border-[#E7E1D9] bg-white py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-[#1D2927] sm:text-3xl">What Families Say About Care Saathi</h2>
            <p className="mt-1 text-sm text-[#64736F]">Every family deserves care they can trust.</p>
          </div>

          {reviews.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#E7E1D9] bg-[#FAF8F5] p-8 text-center space-y-2">
              <p className="text-base font-semibold text-[#1D2927]">
                Be among the first families to share their experience.
              </p>
              <p className="text-xs text-[#64736F]">
                Verified reviews appear here automatically after families complete a Care Saathi visit.
              </p>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {reviews.slice(0, 4).map((rev) => {
                const initials = rev.customer.fullName.split(" ").map((p) => p[0]).join("").slice(0, 2).toUpperCase();
                return (
                  <div key={rev.id} className="flex flex-col justify-between rounded-2xl border border-[#E7E1D9] bg-[#FAF8F5] p-5 space-y-3">
                    <div>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-0.5 text-amber-500">
                          {Array.from({ length: rev.overallRating }).map((_, i) => (
                            <Star key={i} className="h-4 w-4 fill-current" />
                          ))}
                        </div>
                        {rev.isVerifiedBooking && (
                          <span className="rounded-full bg-[#E7F2EF] px-2 py-0.5 text-[10px] font-semibold text-[#0F625D]">
                            Verified Booking
                          </span>
                        )}
                      </div>
                      <p className="mt-3 text-xs text-[#1D2927] leading-relaxed">
                        {rev.comment || "Rated 5 stars."}
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5 border-t border-[#E7E1D9] pt-3">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0F625D] text-xs font-bold text-white">
                        {initials}
                      </span>
                      <div className="text-xs">
                        <strong className="block text-[#1D2927]">{rev.customer.fullName}</strong>
                        <span className="text-[#64736F]">{new Date(rev.createdAt).toLocaleDateString()}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* 9. Frequently Asked Questions */}
      <section className="mx-auto max-w-4xl px-4 py-14 sm:px-6 space-y-5">
        <h2 className="text-2xl font-bold text-[#1D2927] text-center">Frequently Asked Questions</h2>
        <div className="space-y-3">
          {[
            { q: "Are Care Saathi caregivers medical nurses?", a: "No. They are trained for non-clinical personal hygiene assistance (bathing, bathroom support, grooming) and do not perform clinical procedures." },
            { q: "How are caregivers screened?", a: "Every caregiver completes identity document review, reference checks, and mandatory privacy & safety training before receiving assignments." },
            { q: "Can I cancel or reschedule a visit?", a: "Yes, bookings can be rescheduled or cancelled from your Dashboard with clear cancellation terms." },
          ].map((f) => (
            <div key={f.q} className="rounded-2xl border border-[#E7E1D9] bg-white p-5">
              <h3 className="text-sm font-bold text-[#0F625D]">{f.q}</h3>
              <p className="mt-1 text-xs text-[#64736F]">{f.a}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 10. Final Book Care CTA */}
      <section className="mx-auto max-w-6xl px-4 pb-14 sm:px-6">
        <div className="rounded-3xl bg-[#0F625D] p-8 text-center text-white sm:p-12 space-y-4">
          <h2 className="text-2xl font-bold sm:text-3xl">Give Your Loved Ones Dignified Personal Care</h2>
          <p className="mx-auto max-w-xl text-sm text-white/85">
            Book a single visit or recurring support with transparent pricing and verified local caregivers.
          </p>
          <Link
            href="/book"
            className="inline-block rounded-xl bg-white px-7 py-3.5 text-sm font-semibold text-[#0F625D] hover:bg-[#E7F2EF]"
          >
            {copy.ctaBook}
          </Link>
        </div>
      </section>
    </div>
  );
}
