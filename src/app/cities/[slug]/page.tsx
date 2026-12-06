import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import type { Metadata } from "next";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const city = await prisma.city.findUnique({ where: { slug } });
  if (!city) return { title: "City Not Found | Care Saathi" };
  return {
    title: city.seoTitle || `Elderly Personal Care Services in ${city.name} | Care Saathi`,
    description: city.seoDesc || `Dignified non-clinical personal hygiene assistance at home in ${city.name}.`,
  };
}

export default async function CityLandingPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const city = await prisma.city.findUnique({
    where: { slug },
    include: { serviceAreas: { where: { isActive: true } } },
  });

  if (!city) notFound();

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 space-y-6">
      <span className="inline-block rounded-full bg-[#0f5c58]/10 px-4 py-1 text-xs font-bold text-[#0f5c58]">
        {city.isActive ? `Active Operations • ${city.name}` : `Expanding Soon • ${city.name}`}
      </span>
      <h1 className="text-3xl font-extrabold text-[#1a2421]">
        Elderly Personal Care Services in {city.name}, {city.state}
      </h1>
      <p className="text-base text-[#4b5c57]">
        {city.isActive
          ? `Care Saathi offers verified, non-clinical personal hygiene, bathing, and bathroom assistance at home in ${city.name}.`
          : `Care Saathi has not yet launched active caregiver operations in ${city.name}. We never accept bookings without verified local coverage.`}
      </p>

      {city.isActive ? (
        <div className="rounded-2xl border border-[#e2ddd5] bg-white p-6 space-y-4">
          <h2 className="text-lg font-bold">Covered Service Areas & PIN Codes</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {city.serviceAreas.map((area) => (
              <div key={area.id} className="rounded-xl bg-[#faf8f5] p-4 border text-sm">
                <strong className="block text-[#0f5c58]">{area.name}</strong>
                <span className="text-xs text-[#4b5c57]">PINs: {JSON.parse(area.pinCodes).join(", ")}</span>
              </div>
            ))}
          </div>
          <Link href="/book" className="inline-block rounded-xl bg-[#0f5c58] px-6 py-3 text-sm font-semibold text-white">
            Book Personal Care in {city.name}
          </Link>
        </div>
      ) : (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
          Operations in {city.name} are currently inactive. Check back soon or contact support for pilot expansion updates.
        </div>
      )}
    </div>
  );
}
