"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { CheckCircle2, ShieldAlert, Clock, Bookmark, Share2, Search } from "lucide-react";
import { useApp } from "@/components/AppProvider";

interface ServiceItem {
  id: string;
  slug: string;
  nameEn: string;
  nameHi: string;
  descriptionEn: string;
  descriptionHi: string;
  inclusionsEn: string;
  exclusionsEn: string;
  basePrice1Hr: number;
  basePrice2Hr: number;
  basePrice3Hr: number;
}

interface AddOnItem {
  id: string;
  nameEn: string;
  nameHi: string;
  descriptionEn: string;
  price: number;
}

interface TipItem {
  id: string;
  slug: string;
  category: string;
  titleEn: string;
  titleHi: string;
  summaryEn: string;
  summaryHi: string;
  contentEn: string;
  contentHi: string;
  imageUrl?: string | null;
}

export default function ServicesPage() {
  const { lang, user } = useApp();
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [addOns, setAddOns] = useState<AddOnItem[]>([]);
  const [tips, setTips] = useState<TipItem[]>([]);
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const [q, setQ] = useState("");
  const [category, setCategory] = useState("ALL");
  const [shareMsg, setShareMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/catalog")
      .then((r) => r.json())
      .then((d) => {
        setServices(d.services || []);
        setAddOns(d.addOns || []);
      })
      .finally(() => setLoading(false));
  }, []);

  const loadTips = async (searchQuery = q, selectedCategory = category) => {
    const params = new URLSearchParams();
    if (searchQuery.trim()) params.set("q", searchQuery.trim());
    if (selectedCategory !== "ALL") params.set("category", selectedCategory);
    const res = await fetch(`/api/tips?${params.toString()}`);
    if (res.ok) {
      const d = await res.json();
      setTips(d.tips || []);
      setBookmarkedIds(d.bookmarkedIds || []);
    }
  };

  useEffect(() => {
    loadTips(q, category);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category]);

  const toggleBookmark = async (tipId: string) => {
    if (!user) {
      alert("Please sign in to save care tips.");
      return;
    }
    const res = await fetch("/api/tips", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "TOGGLE_BOOKMARK", tipId }),
    });
    if (res.ok) {
      loadTips(q, category);
    }
  };

  const handleShare = async (tip: TipItem) => {
    const title = lang === "hi" ? tip.titleHi : tip.titleEn;
    const summary = lang === "hi" ? tip.summaryHi : tip.summaryEn;
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title, text: summary });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    await navigator.clipboard?.writeText(`${title} — ${summary} (Care Saathi)`);
    setShareMsg(`Copied "${title}" to clipboard.`);
    setTimeout(() => setShareMsg(null), 2500);
  };

  const parseList = (raw: string): string[] => {
    try {
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 space-y-12">
      {/* 1. Care Services Page Heading */}
      <div className="grid items-center gap-8 lg:grid-cols-2">
        <div className="space-y-3">
          <span className="inline-block rounded-full bg-[#E7F2EF] px-3.5 py-1 text-xs font-bold text-[#0F625D]">
            Non-Clinical Personal Hygiene Assistance
          </span>
          <h1 className="text-3xl font-extrabold text-[#1D2927] sm:text-4xl">
            {lang === "hi" ? "हमारी व्यक्तिगत स्वच्छता सेवाएं" : "Our Personal Care Services"}
          </h1>
          <p className="text-sm text-[#64736F] leading-relaxed">
            Every Care Saathi service is focused on dignified, respectful daily hygiene at home. Caregivers do not perform medical procedures, injections, or clinical nursing.
          </p>
        </div>
        <div className="overflow-hidden rounded-2xl border border-[#E7E1D9] bg-white">
          <Image
            src="/images/service-hygiene.jpg"
            alt="Clean, calming personal hygiene essentials prepared for elderly home care"
            width={640}
            height={360}
            className="h-56 w-full object-cover"
          />
        </div>
      </div>

      {/* Non-Clinical Boundary Notice */}
      <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
        <ShieldAlert className="h-5 w-5 shrink-0 text-amber-700" />
        <div>
          <strong>Important Service Boundary:</strong> Care Saathi caregivers do not prescribe medicines, administer injections, or treat clinical wounds. Emergency support on this platform is not a replacement for ambulance (108) or national emergency services (112).
        </div>
      </div>

      {/* 2. All Existing Personal Hygiene Service Cards */}
      {loading ? (
        <div className="py-12 text-center text-sm text-[#64736F]">Loading services...</div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {services.map((svc) => {
            const inclusions = parseList(svc.inclusionsEn);
            return (
              <div
                key={svc.id}
                id={svc.slug}
                className="scroll-mt-24 flex flex-col justify-between rounded-2xl border border-[#E7E1D9] bg-white p-6 shadow-xs space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-4">
                    <h2 className="text-xl font-bold text-[#0F625D]">
                      {lang === "hi" ? svc.nameHi : svc.nameEn}
                    </h2>
                    <span className="shrink-0 rounded-lg bg-[#E7F2EF] px-3 py-1 text-xs font-bold text-[#0F625D]">
                      From ₹{svc.basePrice1Hr}
                    </span>
                  </div>
                  <p className="text-sm text-[#64736F]">
                    {lang === "hi" ? svc.descriptionHi : svc.descriptionEn}
                  </p>

                  {inclusions.length > 0 && (
                    <div className="pt-1">
                      <p className="text-xs font-semibold text-[#1D2927] mb-1.5">What&apos;s Included:</p>
                      <ul className="space-y-1 text-xs text-[#64736F]">
                        {inclusions.map((inc) => (
                          <li key={inc} className="flex items-center gap-1.5">
                            <CheckCircle2 className="h-3.5 w-3.5 text-[#0F625D]" /> {inc}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                <div className="border-t border-[#E7E1D9] pt-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5 text-xs text-[#64736F]">
                    <Clock className="h-3.5 w-3.5 text-[#0F625D]" />
                    <span>1 hr: ₹{svc.basePrice1Hr} • 2 hr: ₹{svc.basePrice2Hr} • 3 hr: ₹{svc.basePrice3Hr}</span>
                  </div>
                  <Link
                    href="/book"
                    className="rounded-xl bg-[#0F625D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#084C48]"
                  >
                    Select Service
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 3. Existing Add-ons and Service Information */}
      {addOns.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-bold text-[#1D2927]">
            {lang === "hi" ? "वैकल्पिक अतिरिक्त सेवाएं (Add-ons)" : "Optional Add-on Services"}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {addOns.map((ao) => (
              <div key={ao.id} className="flex items-start justify-between gap-3 rounded-2xl border border-[#E7E1D9] bg-white p-4">
                <div>
                  <h3 className="text-sm font-bold text-[#1D2927]">{lang === "hi" ? ao.nameHi : ao.nameEn}</h3>
                  <p className="mt-1 text-xs text-[#64736F]">{ao.descriptionEn}</p>
                </div>
                <span className="shrink-0 rounded-lg bg-[#FAF8F5] border border-[#E7E1D9] px-2.5 py-1 text-xs font-bold text-[#0F625D]">
                  +₹{ao.price}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 4, 5, 6, 7. Care Tips & Educational Resources (Embedded Directly at Bottom) */}
      <section className="border-t border-[#E7E1D9] pt-10 space-y-6">
        <div>
          <h2 className="text-2xl font-bold text-[#1D2927] sm:text-3xl">
            Care Tips &amp; Educational Resources
          </h2>
          <p className="mt-1 text-sm text-[#64736F]">
            Educational non-clinical guidance for seniors &amp; families (Hindi &amp; English). Not medical advice.
          </p>
        </div>

        {/* Category Filters & Search */}
        <div className="flex flex-wrap gap-3">
          <div className="flex flex-1 min-w-[220px] items-center gap-2 rounded-xl border border-[#E7E1D9] bg-white px-3">
            <Search className="h-4 w-4 text-[#64736F]" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && loadTips(q, category)}
              placeholder="Search care tips..."
              aria-label="Search care tips"
              className="w-full py-2.5 text-sm focus:outline-none"
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Filter care tips by category"
            className="rounded-xl border border-[#E7E1D9] bg-white px-4 py-2.5 text-sm"
          >
            <option value="ALL">All Categories</option>
            <option value="Bathing safety">Bathing safety</option>
            <option value="Fall-prevention awareness">Fall-prevention awareness</option>
            <option value="Maintaining dignity and privacy">Maintaining dignity &amp; privacy</option>
          </select>
          <button
            type="button"
            onClick={() => loadTips(q, category)}
            className="rounded-xl bg-[#0F625D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#084C48]"
          >
            Search
          </button>
        </div>

        {shareMsg && (
          <div className="rounded-xl bg-[#E7F2EF] p-3 text-xs font-medium text-[#084C48]">
            {shareMsg}
          </div>
        )}

        {/* Three Educational Tip Cards */}
        {tips.length === 0 ? (
          <div className="rounded-2xl border border-[#E7E1D9] bg-white p-8 text-center text-sm text-[#64736F]">
            No care tips matched your search.
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-3">
            {tips.map((tip) => {
              const isSaved = bookmarkedIds.includes(tip.id);
              return (
                <article
                  key={tip.id}
                  className="flex flex-col overflow-hidden rounded-2xl border border-[#E7E1D9] bg-white shadow-xs"
                >
                  {tip.imageUrl && (
                    <Image
                      src={tip.imageUrl}
                      alt={lang === "hi" ? tip.titleHi : tip.titleEn}
                      width={480}
                      height={260}
                      className="h-44 w-full object-cover"
                    />
                  )}
                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <span className="text-xs font-bold uppercase text-[#C26D3D]">
                        {tip.category}
                      </span>
                      <h3 className="mt-1 text-lg font-bold text-[#1D2927]">
                        {lang === "hi" ? tip.titleHi : tip.titleEn}
                      </h3>
                      <p className="mt-2 text-sm text-[#64736F]">
                        {lang === "hi" ? tip.summaryHi : tip.summaryEn}
                      </p>
                      <p className="mt-3 text-xs leading-relaxed text-[#1D2927]">
                        {lang === "hi" ? tip.contentHi : tip.contentEn}
                      </p>
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-[#E7E1D9] pt-3 text-xs">
                      <button
                        type="button"
                        onClick={() => toggleBookmark(tip.id)}
                        className={`flex items-center gap-1 font-semibold ${
                          isSaved ? "text-[#0F625D]" : "text-[#64736F] hover:text-[#0F625D]"
                        }`}
                      >
                        <Bookmark className="h-4 w-4" /> {isSaved ? "Saved" : "Save Tip"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleShare(tip)}
                        className="flex items-center gap-1 text-[#64736F] hover:text-[#0F625D]"
                      >
                        <Share2 className="h-4 w-4" /> Share
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
