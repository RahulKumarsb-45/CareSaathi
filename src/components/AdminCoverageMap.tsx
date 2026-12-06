"use client";

import React, { useEffect, useRef, useState } from "react";
import { MapPin, ShieldCheck, AlertCircle } from "lucide-react";
import {
  classifyGoogleMapsError,
  getGoogleMapsApiKey,
  loadGoogleMapsModules,
  observeGoogleMapContainerError,
  subscribeMapsAuthFailure,
} from "@/lib/google-maps";

export interface AdminCityLocation {
  id: string;
  name: string;
  state: string;
  isActive: boolean;
  demoActive?: boolean;
  availabilityStatus: string;
  centerLat?: number | null;
  centerLng?: number | null;
  serviceAreas?: Array<{
    id: string;
    name: string;
    pinCodes: string;
    isActive: boolean;
    radiusKm?: number;
  }>;
  _count?: { caregivers: number; bookings: number };
}

export interface AdminBookingLocation {
  id: string;
  bookingCode: string;
  city?: string | null;
  state?: string | null;
  pinCode: string;
  latitude?: number | null;
  longitude?: number | null;
  status: string;
}

function parsePinsSafe(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function AdminCoverageMap({
  cities,
  bookingLocations,
}: {
  cities: AdminCityLocation[];
  bookingLocations: AdminBookingLocation[];
}) {
  const mapsApiKey = getGoogleMapsApiKey();
  const [mapsReady, setMapsReady] = useState(false);
  const [mapsError, setMapsError] = useState<string | null>(null);
  const mapRef = useRef<HTMLDivElement>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mapsLibRef = useRef<{ maps: any; MarkerClass: any } | null>(null);

  useEffect(() => {
    if (!mapsApiKey) return;
    let cancelled = false;
    const unsub = subscribeMapsAuthFailure((msg) => {
      if (!cancelled) {
        setMapsError(msg);
        setMapsReady(false);
      }
    });
    loadGoogleMapsModules()
      .then((mods) => {
        if (!cancelled) {
          mapsLibRef.current = { maps: mods.maps, MarkerClass: mods.MarkerClass };
          setMapsReady(true);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setMapsError(classifyGoogleMapsError(err, "Maps").userMessage);
        }
      });
    return () => {
      cancelled = true;
      unsub();
    };
  }, [mapsApiKey]);

  useEffect(() => {
    if (!mapsReady || mapsError || !mapRef.current || !mapsLibRef.current) return;
    const { maps: gmaps, MarkerClass } = mapsLibRef.current;
    const container = mapRef.current;
    container.innerHTML = "";

    const stopObserver = observeGoogleMapContainerError(container, (msg) => {
      setMapsError(msg);
      setMapsReady(false);
    });

    try {
      const firstCoord =
        bookingLocations.find((b) => b.latitude && b.longitude) ||
        cities.find((c) => c.isActive && c.centerLat && c.centerLng);

      const center =
        firstCoord && "latitude" in firstCoord && firstCoord.latitude && firstCoord.longitude
          ? { lat: firstCoord.latitude, lng: firstCoord.longitude }
          : firstCoord && "centerLat" in firstCoord && firstCoord.centerLat && firstCoord.centerLng
          ? { lat: firstCoord.centerLat, lng: firstCoord.centerLng }
          : { lat: 25.5941, lng: 85.1376 };

      const map = new gmaps.Map(container, {
        center,
        zoom: 11,
        streetViewControl: false,
      });

      const infoWindow = new gmaps.InfoWindow();

      for (const c of cities) {
        if (!c.centerLat || !c.centerLng || !c.isActive) continue;
        new gmaps.Circle({
          map,
          center: { lat: c.centerLat, lng: c.centerLng },
          radius: 10000,
          strokeColor: "#0F625D",
          strokeOpacity: 0.7,
          strokeWeight: 1.5,
          fillColor: "#0F625D",
          fillOpacity: 0.12,
        });
      }

      for (const b of bookingLocations) {
        if (b.latitude == null || b.longitude == null || !MarkerClass) continue;
        const marker = new MarkerClass({
          map,
          position: { lat: b.latitude, lng: b.longitude },
          title: `${b.bookingCode} (${b.pinCode})`,
        });
        marker.addListener("click", () => {
          infoWindow.setContent(
            `<div style="font-size:12px"><strong>${b.bookingCode}</strong><br/>${b.city || ""}, PIN ${b.pinCode}<br/>Status: ${b.status}</div>`
          );
          infoWindow.open(map, marker);
        });
      }
    } catch (err) {
      setMapsError(classifyGoogleMapsError(err, "Maps").userMessage);
      setMapsReady(false);
    }

    return () => stopObserver();
  }, [mapsReady, mapsError, cities, bookingLocations]);

  const liveCities = cities.filter((c) => c.isActive);
  const demoCities = cities.filter((c) => c.demoActive ?? true);

  return (
    <div className="rounded-2xl border bg-white p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-[#1D2927]">
            <MapPin className="h-5 w-5 text-[#0F625D]" /> Service Coverage &amp; Booking Locations (Admin Only)
          </h2>
          <p className="text-xs text-[#64736F]">
            Customer coordinates are strictly restricted to authorized Care Saathi Admins.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs font-semibold">
          <span className="rounded-full bg-[#E7F2EF] px-3 py-1 text-[#0F625D]">
            Live Coverage: {liveCities.length} {liveCities.length === 1 ? "City" : "Cities"}
          </span>
          <span className="rounded-full bg-[#FAF8F5] border border-[#E7E1D9] px-3 py-1 text-[#1D2927]">
            Demo Display Active: {demoCities.length}
          </span>
        </div>
      </div>

      {mapsApiKey && !mapsError ? (
        <div
          ref={mapRef}
          className="h-72 w-full rounded-2xl border border-[#E7E1D9] bg-[#FAF8F5]"
          aria-label="Admin booking locations and coverage map"
        />
      ) : (
        <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            {mapsError ||
              "Set NEXT_PUBLIC_GOOGLE_MAPS_API_KEY in .env to render live interactive Google Map pins & radius circles. Showing structured Admin coordinates & PIN coverage below."}
          </span>
        </div>
      )}

      {/* Approved City & PIN Coverage Summary */}
      <div className="space-y-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#64736F]">
          Approved Operational Coverage &amp; Supported PIN Codes
        </h3>
        {liveCities.length === 0 ? (
          <p className="text-xs text-[#64736F]">No cities currently operationally active.</p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {liveCities.map((c) => (
              <div key={c.id} className="rounded-xl border border-[#E7E1D9] bg-[#FAF8F5] p-3 text-xs space-y-1">
                <div className="flex items-center justify-between font-bold text-[#0F625D]">
                  <span className="flex items-center gap-1">
                    <ShieldCheck className="h-3.5 w-3.5" /> {c.name}, {c.state}
                  </span>
                  <span>{c._count?.caregivers ?? 0} verified caregivers</span>
                </div>
                <div className="flex flex-wrap gap-1 pt-1">
                  {c.serviceAreas?.map((a) => (
                    <span
                      key={a.id}
                      className={`rounded-md border px-2 py-0.5 text-[11px] ${
                        a.isActive ? "bg-white text-[#1D2927] border-[#E7E1D9]" : "bg-gray-100 text-[#64736F] line-through"
                      }`}
                    >
                      {a.name}: <strong>{parsePinsSafe(a.pinCodes).join(", ")}</strong>
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Recent Booking Locations (Admin Only) */}
      <div className="space-y-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#64736F]">
          Recent Booking Locations ({bookingLocations.length})
        </h3>
        {bookingLocations.length === 0 ? (
          <p className="text-xs text-[#64736F]">No booking locations recorded yet.</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[#E7E1D9]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF8F5] text-[#64736F]">
                <tr>
                  <th className="p-2.5 font-semibold">Booking</th>
                  <th className="p-2.5 font-semibold">City &amp; State</th>
                  <th className="p-2.5 font-semibold">PIN Code</th>
                  <th className="p-2.5 font-semibold">Coordinates</th>
                  <th className="p-2.5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E1D9]">
                {bookingLocations.slice(0, 15).map((b) => (
                  <tr key={b.id}>
                    <td className="p-2.5 font-semibold text-[#1D2927]">{b.bookingCode}</td>
                    <td className="p-2.5 text-[#64736F]">
                      {b.city || "—"}
                      {b.state ? `, ${b.state}` : ""}
                    </td>
                    <td className="p-2.5 font-medium">{b.pinCode}</td>
                    <td className="p-2.5 text-[#64736F]">
                      {b.latitude != null && b.longitude != null
                        ? `${b.latitude.toFixed(4)}, ${b.longitude.toFixed(4)}`
                        : "PIN only"}
                    </td>
                    <td className="p-2.5">
                      <span className="rounded-full bg-[#E7F2EF] px-2 py-0.5 text-[10px] font-semibold text-[#0F625D]">
                        {b.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
