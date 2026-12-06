"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import { Bookmark, Share2, Search } from "lucide-react";
import { useApp } from "@/components/AppProvider";

interface Tip {
  id: string;
  category: string;
  titleEn: string;
  titleHi: string;
  summaryEn: string;
  summaryHi: string;
  contentEn: string;
  contentHi: string;
  imageUrl?: string | null;
}

export default function CareTipsPage() {
  const { lang, user } = useApp();
  const [tips, setTips] = useState<Tip[]>([]);
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("ALL");

  const loadTips = async () => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (category !== "ALL") params.set("category", category);
    const res = await fetch(`/api/tips?${params.toString()}`);
    if (res.ok) {
      const d = await res.json();
      setTips(d.tips || []);
      setBookmarkedIds(d.bookmarkedIds || []);
    }
  };

  useEffect(() => {
    loadTips();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category]);

  const toggleBookmark = async (tipId: string) => {
    if (!user) return alert("Sign in to bookmark tips.");
    const res = await fetch("/api/tips", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "TOGGLE_BOOKMARK", tipId }),
    });
    if (res.ok) loadTips();
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Care Tips & Educational Resources</h1>
        <p className="mt-1 text-sm text-[#4b5c57]">
          Educational non-clinical guidance for seniors & families (Hindi & English). Not medical advice.
        </p>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="flex flex-1 items-center gap-2 rounded-xl border border-[#e2ddd5] bg-white px-3">
          <Search className="h-4 w-4 text-[#4b5c57]" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && loadTips()}
            placeholder="Search care tips..."
            className="w-full py-2.5 text-sm focus:outline-none"
          />
        </div>
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="rounded-xl border border-[#e2ddd5] bg-white px-4 py-2.5 text-sm">
          <option value="ALL">All Categories</option>
          <option value="Bathing safety">Bathing safety</option>
          <option value="Fall-prevention awareness">Fall-prevention awareness</option>
          <option value="Maintaining dignity and privacy">Maintaining dignity & privacy</option>
        </select>
        <button type="button" onClick={loadTips} className="rounded-xl bg-[#0f5c58] px-5 py-2.5 text-sm font-semibold text-white">
          Search
        </button>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {tips.map((tip) => {
          const isSaved = bookmarkedIds.includes(tip.id);
          return (
            <article key={tip.id} className="overflow-hidden rounded-2xl border border-[#e2ddd5] bg-white flex flex-col">
              {tip.imageUrl && (
                <Image src={tip.imageUrl} alt={tip.titleEn} width={480} height={260} className="h-44 w-full object-cover" />
              )}
              <div className="flex flex-1 flex-col justify-between p-5">
                <div>
                  <span className="text-xs font-bold uppercase text-[#c26d3d]">{tip.category}</span>
                  <h2 className="mt-1 text-lg font-bold">{lang === "hi" ? tip.titleHi : tip.titleEn}</h2>
                  <p className="mt-2 text-sm text-[#4b5c57]">{lang === "hi" ? tip.summaryHi : tip.summaryEn}</p>
                  <p className="mt-3 text-xs leading-relaxed text-[#1a2421]">
                    {lang === "hi" ? tip.contentHi : tip.contentEn}
                  </p>
                </div>
                <div className="mt-4 flex items-center justify-between border-t pt-3 text-xs">
                  <button type="button" onClick={() => toggleBookmark(tip.id)} className={`flex items-center gap-1 font-semibold ${isSaved ? "text-[#0f5c58]" : "text-[#4b5c57]"}`}>
                    <Bookmark className="h-4 w-4" /> {isSaved ? "Saved" : "Save Tip"}
                  </button>
                  <button
                    type="button"
                    onClick={() => navigator.clipboard?.writeText(`${tip.titleEn} - Care Saathi`)}
                    className="flex items-center gap-1 text-[#4b5c57] hover:text-[#0f5c58]"
                  >
                    <Share2 className="h-4 w-4" /> Share
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
