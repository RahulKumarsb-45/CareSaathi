"use client";

import React, { useMemo, useState } from "react";
import { Search, MapPin, CheckCircle2, ChevronDown, BellRing } from "lucide-react";

export interface CityItem {
  id: string;
  name: string;
  slug: string;
  state: string;
  region?: string;
  isActive: boolean;
  demoActive?: boolean;
  operationalActive?: boolean;
  availabilityStatus: string;
  isMetro: boolean;
  centerLat?: number | null;
  centerLng?: number | null;
  serviceAreas: Array<{ id: string; name: string; pinCodes: string; isActive: boolean }>;
}

interface CitySelectorProps {
  cities: CityItem[];
  selectedCityId: string;
  onSelectCity: (city: CityItem) => void;
  defaultContact?: string;
}

function parsePins(pinCodes: string): string[] {
  try {
    const parsed = JSON.parse(pinCodes);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function CitySelector({
  cities,
  selectedCityId,
  onSelectCity,
  defaultContact = "",
}: CitySelectorProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [showNotifyForm, setShowNotifyForm] = useState(false);
  const [notifyPin, setNotifyPin] = useState("");
  const [notifyContact, setNotifyContact] = useState(defaultContact);
  const [notifyMsg, setNotifyMsg] = useState("");

  const isCityOperational = (c: CityItem) =>
    c.operationalActive ?? (c.isActive && ["ACTIVE", "LIMITED"].includes(c.availabilityStatus));

  const isCityDemoActive = (c: CityItem) => c.demoActive ?? true;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return cities;
    return cities.filter((c) => {
      const matchesName =
        c.name.toLowerCase().includes(q) ||
        c.state.toLowerCase().includes(q) ||
        (c.region || "").toLowerCase().includes(q);
      const matchesPin = c.serviceAreas.some((a) => {
        const pins = parsePins(a.pinCodes);
        return pins.some((p) => p.includes(q)) || a.name.toLowerCase().includes(q);
      });
      return matchesName || matchesPin;
    });
  }, [cities, query]);

  const selectedCity = cities.find((c) => c.id === selectedCityId);

  const coveredPins = useMemo(() => {
    if (!selectedCity) return [];
    const set = new Set<string>();
    for (const a of selectedCity.serviceAreas) {
      if (!a.isActive) continue;
      for (const p of parsePins(a.pinCodes)) set.add(p);
    }
    return Array.from(set);
  }, [selectedCity]);

  const submitExpansionRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCity) return;
    const res = await fetch("/api/cities/expansion", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        cityName: selectedCity.name,
        pinCode: notifyPin,
        contactInfo: notifyContact,
      }),
    });
    const d = await res.json();
    setNotifyMsg(res.ok ? d.message : d.error || "Could not submit request.");
  };

  return (
    <div className="space-y-3">
      {/* Compact City Combobox / Picker */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label="Select service city"
          className="flex min-h-[48px] w-full items-center justify-between gap-3 rounded-xl border border-[#D8D0C5] bg-white px-4 py-2.5 text-left transition hover:border-[#0F625D] focus:border-[#0F625D] focus:outline-none focus:ring-2 focus:ring-[#0F625D]/15"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <MapPin className="h-4 w-4 shrink-0 text-[#0F625D]" />
            <div className="min-w-0">
              <span className="block truncate text-sm sm:text-base font-semibold text-[#1D2927]">
                {selectedCity ? `${selectedCity.name}, ${selectedCity.state}` : "Choose a city..."}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {selectedCity && (
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  isCityOperational(selectedCity)
                    ? "bg-[#E7F2EF] text-[#0F625D]"
                    : "bg-amber-50 text-amber-800"
                }`}
              >
                {isCityOperational(selectedCity) ? "Caregivers Available" : "Active (Demo)"}
              </span>
            )}
            <ChevronDown
              className={`h-4 w-4 text-[#64736F] transition-transform ${open ? "rotate-180" : ""}`}
            />
          </div>
        </button>

        {open && (
          <div className="mt-2 rounded-xl border border-[#D8D0C5] bg-white p-3 shadow-lg space-y-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#64736F]" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Search ${cities.length} Indian cities, states, or PIN codes...`}
                aria-label="Search Indian cities or PIN codes"
                className="w-full min-h-[42px] rounded-lg border border-[#E7E1D9] bg-[#FAF8F5] py-2 pl-9 pr-3 text-sm focus:border-[#0F625D] focus:bg-white focus:outline-none"
              />
            </div>

            {filtered.length === 0 ? (
              <p className="py-3 text-center text-xs text-[#64736F]">
                No cities matched &ldquo;{query}&rdquo;.
              </p>
            ) : (
              <ul
                role="listbox"
                aria-label="Available Indian cities"
                className="max-h-60 overflow-y-auto divide-y divide-[#F1ECE4]"
              >
                {filtered.map((c) => {
                  const isSelected = c.id === selectedCityId;
                  const demoActive = isCityDemoActive(c);
                  return (
                    <li key={c.id}>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectCity(c);
                          setOpen(false);
                          setQuery("");
                          setShowNotifyForm(false);
                          setNotifyMsg("");
                        }}
                        className={`flex min-h-[44px] w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm transition hover:bg-[#FAF8F5] ${
                          isSelected ? "bg-[#E7F2EF]/60 font-semibold text-[#0F625D]" : "text-[#1D2927]"
                        }`}
                      >
                        <div className="min-w-0 flex items-center gap-2">
                          {isSelected && <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0F625D]" />}
                          <span className="truncate">{c.name}</span>
                          <span className="truncate text-xs text-[#64736F]">• {c.state}</span>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            demoActive ? "bg-[#E7F2EF] text-[#0F625D]" : "bg-gray-100 text-[#64736F]"
                          }`}
                        >
                          {demoActive ? "Active" : "Paused"}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </div>

      {/* Concise Coverage Status for Selected City */}
      {selectedCity && isCityOperational(selectedCity) && coveredPins.length > 0 && (
        <p className="text-xs sm:text-sm text-[#4b5c57]">
          Covered PIN codes in <strong>{selectedCity.name}</strong>:{" "}
          <span className="font-medium text-[#0F625D]">{coveredPins.join(", ")}</span>
        </p>
      )}

      {selectedCity && !isCityOperational(selectedCity) && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs sm:text-sm text-amber-900 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-medium">
              <BellRing className="h-4 w-4 shrink-0" />
              <span>
                {selectedCity.name} is active for demo preview — verified caregivers are not yet operating here.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowNotifyForm((v) => !v)}
              className="font-semibold underline hover:text-amber-950"
            >
              {showNotifyForm ? "Hide alert form" : "Notify me on launch"}
            </button>
          </div>
          {showNotifyForm && (
            <form onSubmit={submitExpansionRequest} className="grid gap-2 sm:grid-cols-3 pt-1">
              <input
                required
                placeholder="Mobile or Email *"
                value={notifyContact}
                onChange={(e) => setNotifyContact(e.target.value)}
                className="min-h-[40px] rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs sm:text-sm"
              />
              <input
                placeholder="Preferred PIN Code"
                value={notifyPin}
                onChange={(e) => setNotifyPin(e.target.value)}
                className="min-h-[40px] rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs sm:text-sm"
              />
              <button
                type="submit"
                className="min-h-[40px] rounded-lg bg-[#0F625D] px-3 py-1.5 text-xs sm:text-sm font-semibold text-white hover:bg-[#084C48]"
              >
                Notify Me
              </button>
              {notifyMsg && <p className="sm:col-span-3 font-semibold text-[#0F625D]">{notifyMsg}</p>}
            </form>
          )}
        </div>
      )}
    </div>
  );
}
