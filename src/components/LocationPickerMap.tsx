"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { MapPin, CheckCircle2, Navigation, Search, AlertCircle, X, Loader2 } from "lucide-react";
import {
  classifyGoogleMapsError,
  extractIndianAddressParts,
  getGoogleMapsApiKey,
  loadGoogleMapsModules,
  observeGoogleMapContainerError,
  subscribeMapsAuthFailure,
  type GoogleMapsModules,
} from "@/lib/google-maps";

export interface SelectedLocationData {
  formattedAddress: string;
  houseFlatNo: string;
  streetLocality: string;
  landmark: string;
  cityName: string;
  stateName: string;
  pinCode: string;
  latitude: number | null;
  longitude: number | null;
  confirmed: boolean;
}

interface LocationPickerMapProps {
  recipientKey?: string;
  cityName: string;
  stateName: string;
  centerLat?: number | null;
  centerLng?: number | null;
  initialLocation?: Partial<SelectedLocationData>;
  onChange: (loc: SelectedLocationData) => void;
}

interface AutocompleteItem {
  id: string;
  mainText: string;
  secondaryText: string;
  fullText: string;
  kind: "PLACES" | "GEOCODE_PIN";
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  prediction?: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  geoResult?: any;
}

const inputCls =
  "w-full min-h-[44px] rounded-xl border border-[#D8D0C5] bg-white px-3.5 py-2.5 text-sm sm:text-base text-[#1D2927] transition focus:border-[#0F625D] focus:outline-none focus:ring-2 focus:ring-[#0F625D]/15";

export function LocationPickerMap({
  recipientKey,
  cityName,
  stateName,
  centerLat,
  centerLng,
  initialLocation,
  onChange,
}: LocationPickerMapProps) {
  const mapsApiKey = getGoogleMapsApiKey();
  const [mapsReady, setMapsReady] = useState(false);
  const [mapsLoading, setMapsLoading] = useState(Boolean(mapsApiKey));
  const [mapsError, setMapsError] = useState<string | null>(null);
  const [apiNotice, setApiNotice] = useState<string | null>(null);
  const [locError, setLocError] = useState<string | null>(null);

  const [placesDisabled, setPlacesDisabled] = useState(false);
  const [searchQuery, setSearchQuery] = useState(initialLocation?.formattedAddress || "");
  const [searchingPlaces, setSearchingPlaces] = useState(false);
  const [suggestions, setSuggestions] = useState<AutocompleteItem[]>([]);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [emptySearchHint, setEmptySearchHint] = useState(false);

  const [loc, setLoc] = useState<SelectedLocationData>({
    formattedAddress: initialLocation?.formattedAddress || "",
    houseFlatNo: initialLocation?.houseFlatNo || "",
    streetLocality: initialLocation?.streetLocality || "",
    landmark: initialLocation?.landmark || "",
    cityName: initialLocation?.cityName || cityName,
    stateName: initialLocation?.stateName || stateName,
    pinCode: initialLocation?.pinCode || "",
    latitude: initialLocation?.latitude ?? centerLat ?? 25.5941,
    longitude: initialLocation?.longitude ?? centerLng ?? 85.1376,
    confirmed: Boolean(initialLocation?.confirmed),
  });

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const modulesRef = useRef<GoogleMapsModules | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mapRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const markerRef = useRef<any>(null);
  const isAdvancedMarkerRef = useRef(false);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const geocoderRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sessionTokenRef = useRef<any>(null);

  const skipAutocompleteRef = useRef(false);
  const geocodeBlockedRef = useRef(false);
  const placesBlockedRef = useRef(false);
  const manualPinDirtyRef = useRef(false);
  const lastRecipientKeyRef = useRef(recipientKey);

  useEffect(() => {
    onChangeRef.current(loc);
  }, [loc]);

  const moveMarkerOnMap = useCallback((lat: number, lng: number, zoomLevel?: number) => {
    const pos = { lat, lng };
    if (mapRef.current) {
      mapRef.current.panTo(pos);
      if (zoomLevel) mapRef.current.setZoom(zoomLevel);
    }
    if (markerRef.current) {
      if (isAdvancedMarkerRef.current) {
        markerRef.current.position = pos;
      } else if (typeof markerRef.current.setPosition === "function") {
        markerRef.current.setPosition(pos);
      }
    }
  }, []);

  // Sync recipient address smoothly without unmounting the Google Map instance
  useEffect(() => {
    if (recipientKey === lastRecipientKeyRef.current) return;
    lastRecipientKeyRef.current = recipientKey;
    manualPinDirtyRef.current = false;

    setLoc((prev) => ({
      ...prev,
      formattedAddress: initialLocation?.formattedAddress || prev.formattedAddress,
      streetLocality: initialLocation?.streetLocality || prev.streetLocality,
      pinCode: initialLocation?.pinCode || prev.pinCode,
      cityName: initialLocation?.cityName || cityName,
      stateName: initialLocation?.stateName || stateName,
      confirmed: false,
    }));

    if (initialLocation?.formattedAddress) {
      skipAutocompleteRef.current = true;
      setSearchQuery(initialLocation.formattedAddress);
    }
  }, [recipientKey, initialLocation, cityName, stateName]);

  // Sync city & state when user switches service city in CitySelector (preserve non-empty manual PIN if user typed one)
  useEffect(() => {
    setLoc((prev) => ({
      ...prev,
      cityName,
      stateName,
      latitude: centerLat ?? prev.latitude,
      longitude: centerLng ?? prev.longitude,
      confirmed: false,
    }));
    skipAutocompleteRef.current = true;
    setSearchQuery("");
    setSuggestions([]);
    setDropdownOpen(false);
    setEmptySearchHint(false);
    setLocError(null);
    if (centerLat != null && centerLng != null) {
      moveMarkerOnMap(centerLat, centerLng, 12);
    }
  }, [cityName, stateName, centerLat, centerLng, moveMarkerOnMap]);

  const reverseGeocodePosition = useCallback(
    async (lat: number, lng: number) => {
      const roundedLat = Number(lat.toFixed(6));
      const roundedLng = Number(lng.toFixed(6));

      setLoc((prev) => ({
        ...prev,
        latitude: roundedLat,
        longitude: roundedLng,
        confirmed: false,
      }));

      if (!geocoderRef.current || geocodeBlockedRef.current) return;

      try {
        const res = await geocoderRef.current.geocode({
          location: { lat: roundedLat, lng: roundedLng },
        });
        const first = res?.results?.[0];
        if (!first) {
          setApiNotice(
            "Map pin coordinates saved. Could not resolve an exact street here — please verify fields below."
          );
          return;
        }
        const parsed = extractIndianAddressParts(
          first.address_components,
          first.formatted_address,
          cityName,
          stateName
        );
        setApiNotice(null);
        if (parsed.formattedAddress) {
          skipAutocompleteRef.current = true;
          setSearchQuery(parsed.formattedAddress);
        }
        setLoc((prev) => ({
          ...prev,
          formattedAddress: parsed.formattedAddress || prev.formattedAddress,
          streetLocality: parsed.streetLocality || prev.streetLocality,
          landmark: prev.landmark || parsed.landmark,
          cityName: parsed.cityName || prev.cityName,
          stateName: parsed.stateName || prev.stateName,
          pinCode: !manualPinDirtyRef.current && parsed.pinCode ? parsed.pinCode : prev.pinCode,
          latitude: roundedLat,
          longitude: roundedLng,
          confirmed: false,
        }));
      } catch (err) {
        const classified = classifyGoogleMapsError(err, "Geocoding");
        if (classified.isFatalToService) {
          geocodeBlockedRef.current = true;
        }
        if (classified.userMessage) {
          setApiNotice(classified.userMessage);
        }
      }
    },
    [cityName, stateName]
  );

  // Load Google Maps JS + Marker + Places API (New) + Geocoding
  useEffect(() => {
    if (!mapsApiKey) {
      setMapsLoading(false);
      return;
    }

    let cancelled = false;
    const unsubscribeAuth = subscribeMapsAuthFailure((errMsg) => {
      if (!cancelled) {
        setMapsError(errMsg);
        setMapsReady(false);
        setMapsLoading(false);
      }
    });

    loadGoogleMapsModules()
      .then((mods) => {
        if (cancelled) return;
        modulesRef.current = mods;
        setMapsReady(true);
        setMapsLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        const classified = classifyGoogleMapsError(err, "Maps");
        setMapsError(classified.userMessage);
        setMapsLoading(false);
      });

    return () => {
      cancelled = true;
      unsubscribeAuth();
    };
  }, [mapsApiKey]);

  // Initialize interactive Map & visible Draggable/Clickable Marker
  useEffect(() => {
    if (!mapsReady || mapsError || !mapContainerRef.current || !modulesRef.current) return;

    const container = mapContainerRef.current;
    container.innerHTML = "";

    const { maps, marker: markerLib, MarkerClass, places, geocoding } = modulesRef.current;
    const startPos = {
      lat: Number(loc.latitude ?? centerLat ?? 25.5941),
      lng: Number(loc.longitude ?? centerLng ?? 85.1376),
    };

    const stopObserver = observeGoogleMapContainerError(container, (msg) => {
      setMapsError(msg);
      setMapsReady(false);
    });

    try {
      const useAdvancedFallback = !MarkerClass && Boolean(markerLib?.AdvancedMarkerElement);

      const map = new maps.Map(container, {
        center: startPos,
        zoom: 13,
        streetViewControl: false,
        mapTypeControl: false,
        fullscreenControl: true,
        ...(useAdvancedFallback ? { mapId: "CARE_SAATHI_MAP" } : {}),
      });
      mapRef.current = map;

      if (MarkerClass) {
        isAdvancedMarkerRef.current = false;
        const marker = new MarkerClass({
          position: startPos,
          map,
          draggable: true,
          title: "Drag to adjust your exact home location",
        });
        markerRef.current = marker;
        marker.addListener("dragend", () => {
          const pos = marker.getPosition();
          if (!pos) return;
          void reverseGeocodePosition(pos.lat(), pos.lng());
        });
      } else if (useAdvancedFallback) {
        isAdvancedMarkerRef.current = true;
        const advMarker = new markerLib.AdvancedMarkerElement({
          position: startPos,
          map,
          gmpDraggable: true,
          title: "Drag to adjust your exact home location",
        });
        markerRef.current = advMarker;
        advMarker.addListener("dragend", () => {
          const pos = advMarker.position;
          if (!pos) return;
          const lat = typeof pos.lat === "function" ? pos.lat() : pos.lat;
          const lng = typeof pos.lng === "function" ? pos.lng() : pos.lng;
          void reverseGeocodePosition(lat, lng);
        });
      } else {
        setMapsError("Google Maps marker library unavailable; manual address entry is active below.");
        return () => stopObserver();
      }

      if (geocoding?.Geocoder) {
        geocoderRef.current = new geocoding.Geocoder();
      } else if (
        typeof window !== "undefined" &&
        (window as unknown as { google?: { maps?: { Geocoder?: new () => unknown } } }).google?.maps
          ?.Geocoder
      ) {
        geocoderRef.current = new (
          window as unknown as { google: { maps: { Geocoder: new () => unknown } } }
        ).google.maps.Geocoder();
      }

      if (places?.AutocompleteSessionToken) {
        sessionTokenRef.current = new places.AutocompleteSessionToken();
      }

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      map.addListener("click", (ev: any) => {
        if (!ev?.latLng) return;
        const lat = ev.latLng.lat();
        const lng = ev.latLng.lng();
        moveMarkerOnMap(lat, lng);
        void reverseGeocodePosition(lat, lng);
      });
    } catch (err) {
      const classified = classifyGoogleMapsError(err, "Maps");
      setMapsError(classified.userMessage);
      setMapsReady(false);
    }

    return () => {
      stopObserver();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapsReady, mapsError]);

  // Places API (New) Autocomplete & Indian 6-digit PIN Lookup
  useEffect(() => {
    if (!mapsReady || mapsError || placesBlockedRef.current) return;
    if (skipAutocompleteRef.current) {
      skipAutocompleteRef.current = false;
      return;
    }

    const q = searchQuery.trim();
    if (q.length < 3) {
      setSuggestions([]);
      setDropdownOpen(false);
      setEmptySearchHint(false);
      return;
    }

    const timer = window.setTimeout(async () => {
      const placesLib = modulesRef.current?.places;
      const isPinQuery = /^\d{6}$/.test(q);
      setSearchingPlaces(true);
      setEmptySearchHint(false);

      let mapped: AutocompleteItem[] = [];
      let placesHadFatalError = false;
      let placesErrMessage: string | null = null;

      if (placesLib?.AutocompleteSuggestion?.fetchAutocompleteSuggestions) {
        try {
          if (!sessionTokenRef.current && placesLib.AutocompleteSessionToken) {
            sessionTokenRef.current = new placesLib.AutocompleteSessionToken();
          }
          const request: Record<string, unknown> = {
            input: q,
            includedRegionCodes: ["IN"],
            sessionToken: sessionTokenRef.current,
          };
          // Do not constrain a 6-digit cross-city PIN (e.g. 834012) to another city's bias
          if (!isPinQuery && centerLat != null && centerLng != null) {
            request.locationBias = {
              center: { lat: centerLat, lng: centerLng },
              radius: 40000,
            };
          }

          const { suggestions: raw } =
            await placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions(request);

          mapped = (raw || [])
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            .filter((s: any) => s?.placePrediction)
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            .map((s: any, idx: number) => {
              const p = s.placePrediction;
              return {
                id: String(p.placeId || `place-${idx}`),
                mainText: String(p.mainText?.text || p.text?.text || ""),
                secondaryText: String(p.secondaryText?.text || ""),
                fullText: String(p.text?.text || ""),
                kind: "PLACES" as const,
                prediction: p,
              };
            });
        } catch (err) {
          const classified = classifyGoogleMapsError(err, "Places Autocomplete");
          if (classified.kind !== "ZERO_RESULTS") {
            if (classified.isFatalToService) {
              placesBlockedRef.current = true;
              setPlacesDisabled(true);
              placesHadFatalError = true;
            }
            placesErrMessage = classified.userMessage;
          }
        }
      }

      // If searching a 6-digit Indian PIN code (e.g. 834012) and Places gave no hits, look up via Geocoder postalCode
      if (
        isPinQuery &&
        mapped.length === 0 &&
        !placesHadFatalError &&
        geocoderRef.current &&
        !geocodeBlockedRef.current
      ) {
        try {
          const geoRes = await geocoderRef.current.geocode({
            componentRestrictions: { country: "IN", postalCode: q },
          });
          if (geoRes?.results?.length > 0) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            mapped = geoRes.results.slice(0, 4).map((r: any, idx: number) => ({
              id: `geo-pin-${q}-${idx}`,
              mainText: `PIN ${q}`,
              secondaryText: String(r.formatted_address || "India"),
              fullText: String(r.formatted_address || q),
              kind: "GEOCODE_PIN" as const,
              geoResult: r,
            }));
            placesErrMessage = null;
          }
        } catch (err) {
          const classified = classifyGoogleMapsError(err, "Geocoding");
          if (classified.kind !== "ZERO_RESULTS") {
            if (classified.isFatalToService) {
              geocodeBlockedRef.current = true;
            }
            if (!placesErrMessage) placesErrMessage = classified.userMessage;
          }
        }
      }

      if (mapped.length > 0) {
        setSuggestions(mapped);
        setDropdownOpen(true);
        setEmptySearchHint(false);
        setApiNotice(null);
      } else {
        setSuggestions([]);
        setDropdownOpen(false);
        if (placesErrMessage) {
          setApiNotice(placesErrMessage);
          setEmptySearchHint(false);
        } else {
          setEmptySearchHint(true);
        }
      }
      setSearchingPlaces(false);
    }, 300);

    return () => window.clearTimeout(timer);
  }, [searchQuery, mapsReady, mapsError, centerLat, centerLng]);

  const handleSelectPrediction = async (item: AutocompleteItem) => {
    setDropdownOpen(false);
    setSuggestions([]);
    setEmptySearchHint(false);
    setLocError(null);
    setApiNotice(null);
    manualPinDirtyRef.current = false;

    if (item.kind === "GEOCODE_PIN" && item.geoResult) {
      const geoFirst = item.geoResult;
      const lat = geoFirst.geometry?.location?.lat?.() ?? null;
      const lng = geoFirst.geometry?.location?.lng?.() ?? null;
      const parsed = extractIndianAddressParts(
        geoFirst.address_components,
        geoFirst.formatted_address,
        cityName,
        stateName
      );
      skipAutocompleteRef.current = true;
      setSearchQuery(parsed.formattedAddress || item.fullText);
      if (lat != null && lng != null) moveMarkerOnMap(lat, lng, 14);
      setLoc((prev) => ({
        ...prev,
        formattedAddress: parsed.formattedAddress || prev.formattedAddress,
        streetLocality: parsed.streetLocality || prev.streetLocality,
        landmark: prev.landmark || parsed.landmark,
        cityName: parsed.cityName || prev.cityName,
        stateName: parsed.stateName || prev.stateName,
        pinCode: parsed.pinCode || prev.pinCode,
        latitude: lat != null ? Number(lat.toFixed(6)) : prev.latitude,
        longitude: lng != null ? Number(lng.toFixed(6)) : prev.longitude,
        confirmed: false,
      }));
      return;
    }

    try {
      const place = item.prediction.toPlace();
      await place.fetchFields({
        fields: ["displayName", "formattedAddress", "addressComponents", "location"],
      });

      const placesLib = modulesRef.current?.places;
      if (placesLib?.AutocompleteSessionToken) {
        sessionTokenRef.current = new placesLib.AutocompleteSessionToken();
      }

      const lat = place.location?.lat?.() ?? null;
      const lng = place.location?.lng?.() ?? null;
      const parsed = extractIndianAddressParts(
        place.addressComponents,
        place.formattedAddress || item.fullText,
        cityName,
        stateName
      );

      skipAutocompleteRef.current = true;
      setSearchQuery(parsed.formattedAddress || item.fullText);

      if (lat != null && lng != null) {
        moveMarkerOnMap(lat, lng, 16);
      }

      const displayNameText =
        typeof place.displayName === "string"
          ? place.displayName
          : place.displayName?.text || item.mainText;

      let resolvedPin = parsed.pinCode;

      if (!resolvedPin && lat != null && lng != null && geocoderRef.current && !geocodeBlockedRef.current) {
        try {
          const geoRes = await geocoderRef.current.geocode({ location: { lat, lng } });
          const geoFirst = geoRes?.results?.[0];
          if (geoFirst) {
            const geoParsed = extractIndianAddressParts(
              geoFirst.address_components,
              geoFirst.formatted_address,
              cityName,
              stateName
            );
            if (geoParsed.pinCode) resolvedPin = geoParsed.pinCode;
          }
        } catch (err) {
          const classified = classifyGoogleMapsError(err, "Geocoding");
          if (classified.isFatalToService) {
            geocodeBlockedRef.current = true;
          }
          if (classified.userMessage) setApiNotice(classified.userMessage);
        }
      }

      setLoc((prev) => ({
        ...prev,
        formattedAddress: parsed.formattedAddress || prev.formattedAddress,
        streetLocality: parsed.streetLocality || displayNameText || prev.streetLocality,
        landmark: prev.landmark || parsed.landmark,
        cityName: parsed.cityName || prev.cityName,
        stateName: parsed.stateName || prev.stateName,
        pinCode: resolvedPin || prev.pinCode,
        latitude: lat != null ? Number(lat.toFixed(6)) : prev.latitude,
        longitude: lng != null ? Number(lng.toFixed(6)) : prev.longitude,
        confirmed: false,
      }));
    } catch (err) {
      const classified = classifyGoogleMapsError(err, "Places Autocomplete");
      if (classified.isFatalToService) {
        placesBlockedRef.current = true;
        setPlacesDisabled(true);
      }
      if (classified.userMessage) setApiNotice(classified.userMessage);
    }
  };

  const updateField = (patch: Partial<SelectedLocationData>) => {
    setLocError(null);
    setLoc((prev) => ({ ...prev, ...patch, confirmed: patch.confirmed ?? false }));
  };

  const useCurrentGps = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setLocError("Device GPS is unavailable in this browser. Please enter your address below.");
      return;
    }
    setLocError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        moveMarkerOnMap(lat, lng, 16);
        if (geocodeBlockedRef.current || !geocoderRef.current) {
          setLoc((prev) => ({
            ...prev,
            latitude: lat,
            longitude: lng,
            confirmed: false,
          }));
          setApiNotice(
            "Current GPS coordinates saved. Please verify your street address and 6-digit PIN below."
          );
        } else {
          void reverseGeocodePosition(lat, lng);
        }
      },
      () =>
        setLocError(
          "Location permission was denied. Please search or enter your address manually below."
        )
    );
  };

  const confirmLocation = () => {
    if (!loc.houseFlatNo.trim() || !loc.streetLocality.trim()) {
      setLocError("Please enter House / Flat Number and Street / Locality.");
      return;
    }
    if (!/^\d{6}$/.test(loc.pinCode.trim())) {
      setLocError("Please enter a valid 6-digit PIN code.");
      return;
    }
    if (!loc.cityName.trim() || !loc.stateName.trim()) {
      setLocError("Please enter both City and State.");
      return;
    }
    const assembledFormatted =
      loc.formattedAddress.trim() ||
      [
        loc.houseFlatNo.trim(),
        loc.streetLocality.trim(),
        loc.landmark.trim() ? `Near ${loc.landmark.trim()}` : "",
        loc.cityName.trim(),
        loc.stateName.trim(),
        loc.pinCode.trim(),
      ]
        .filter(Boolean)
        .join(", ");

    setLocError(null);
    updateField({ formattedAddress: assembledFormatted, confirmed: true });
  };

  const singleBannerMessage = mapsError || apiNotice;

  return (
    <div className="space-y-4 pt-1">
      {/* Search Address + Use Current Location Bar */}
      {mapsApiKey && !mapsError && !placesDisabled && (
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[#64736F]" />
            <input
              type="text"
              role="combobox"
              aria-expanded={dropdownOpen}
              aria-autocomplete="list"
              aria-label="Search your Indian address, locality, landmark, or PIN code"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => suggestions.length > 0 && setDropdownOpen(true)}
              placeholder={`Search street, area, landmark, or PIN code (e.g. ${cityName})...`}
              className="w-full min-h-[46px] rounded-xl border border-[#D8D0C5] bg-white py-2.5 pl-10 pr-10 text-sm sm:text-base text-[#1D2927] focus:border-[#0F625D] focus:outline-none focus:ring-2 focus:ring-[#0F625D]/15"
            />
            {searchingPlaces ? (
              <Loader2 className="absolute right-3.5 top-3.5 h-4 w-4 animate-spin text-[#0F625D]" />
            ) : (
              searchQuery && (
                <button
                  type="button"
                  aria-label="Clear address search"
                  onClick={() => {
                    skipAutocompleteRef.current = true;
                    setSearchQuery("");
                    setSuggestions([]);
                    setDropdownOpen(false);
                    setEmptySearchHint(false);
                  }}
                  className="absolute right-3 top-3 rounded-md p-1 text-[#64736F] hover:bg-[#FAF8F5]"
                >
                  <X className="h-4 w-4" />
                </button>
              )
            )}

            {dropdownOpen && suggestions.length > 0 && (
              <ul
                role="listbox"
                aria-label="Address suggestions in India"
                className="absolute z-30 mt-1 max-h-60 w-full overflow-y-auto rounded-xl border border-[#D8D0C5] bg-white py-1 shadow-lg"
              >
                {suggestions.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => void handleSelectPrediction(item)}
                      className="flex w-full items-start gap-2.5 px-4 py-3 text-left text-sm hover:bg-[#E7F2EF]/60"
                    >
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#0F625D]" />
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-[#1D2927]">{item.mainText}</div>
                        {item.secondaryText && (
                          <div className="truncate text-xs text-[#64736F]">
                            {item.secondaryText}
                          </div>
                        )}
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {emptySearchHint && !searchingPlaces && (
              <p className="mt-1.5 text-xs text-[#64736F]">
                No autocomplete suggestions matched &ldquo;{searchQuery.trim()}&rdquo;. You can adjust the map pin or fill details below.
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={useCurrentGps}
            className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-xl border border-[#0F625D] bg-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#0F625D] hover:bg-[#E7F2EF]"
          >
            <Navigation className="h-4 w-4" /> Use Current Location
          </button>
        </div>
      )}

      {/* Standalone Current Location button when Map or Places is disabled */}
      {(!mapsApiKey || mapsError || placesDisabled) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-semibold text-[#1D2927]">
            Home Address Details ({cityName})
          </span>
          <button
            type="button"
            onClick={useCurrentGps}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#0F625D] bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-[#0F625D] hover:bg-[#E7F2EF]"
          >
            <Navigation className="h-4 w-4" /> Use Current Location
          </button>
        </div>
      )}

      {/* Single Clean Error / Fallback Notice Banner */}
      {singleBannerMessage && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs sm:text-sm text-amber-900">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{singleBannerMessage}</span>
        </div>
      )}

      {/* Interactive Google Map Container (Hidden cleanly when fallback is active — never leaves a blank box) */}
      {mapsApiKey && !mapsError && (
        <div className="space-y-1.5">
          <div className="relative h-[250px] sm:h-[280px] w-full rounded-2xl border border-[#D8D0C5] bg-[#FAF8F5] overflow-hidden">
            <div
              ref={mapContainerRef}
              style={{ width: "100%", height: "100%" }}
              aria-label="Interactive Google Map to select or adjust home location"
            />
            {mapsLoading && (
              <div className="absolute inset-0 flex items-center justify-center bg-white/90 text-sm font-medium text-[#64736F]">
                <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0F625D]" /> Loading Google Map...
              </div>
            )}
          </div>
          <p className="text-xs text-[#64736F]">
            Tap anywhere on the map or drag the pin to set your exact gate or building entrance.
          </p>
        </div>
      )}

      {/* Structured Address Fields Below Map */}
      <div className="grid gap-3.5 sm:grid-cols-2">
        <div>
          <label className="block text-xs sm:text-sm font-medium text-[#4b5c57]">
            House / Flat Number *
          </label>
          <input
            value={loc.houseFlatNo}
            onChange={(e) => updateField({ houseFlatNo: e.target.value })}
            placeholder="e.g. Flat 302, Shanti Residency"
            className={`mt-1 ${inputCls}`}
          />
        </div>
        <div>
          <label className="block text-xs sm:text-sm font-medium text-[#4b5c57]">
            Street / Locality *
          </label>
          <input
            value={loc.streetLocality}
            onChange={(e) => updateField({ streetLocality: e.target.value })}
            placeholder="e.g. Boring Road"
            className={`mt-1 ${inputCls}`}
          />
        </div>
        <div>
          <label className="block text-xs sm:text-sm font-medium text-[#4b5c57]">
            Landmark (Optional)
          </label>
          <input
            value={loc.landmark}
            onChange={(e) => updateField({ landmark: e.target.value })}
            placeholder="e.g. Near Children's Park"
            className={`mt-1 ${inputCls}`}
          />
        </div>
        <div>
          <label className="block text-xs sm:text-sm font-medium text-[#4b5c57]">
            PIN Code *
          </label>
          <input
            value={loc.pinCode}
            onChange={(e) => {
              manualPinDirtyRef.current = true;
              updateField({ pinCode: e.target.value.replace(/\D/g, "").slice(0, 6) });
            }}
            placeholder="6-digit PIN (e.g. 800001)"
            inputMode="numeric"
            className={`mt-1 ${inputCls}`}
          />
        </div>
        <div>
          <label className="block text-xs sm:text-sm font-medium text-[#4b5c57]">City *</label>
          <input
            value={loc.cityName}
            onChange={(e) => updateField({ cityName: e.target.value })}
            className={`mt-1 ${inputCls}`}
          />
        </div>
        <div>
          <label className="block text-xs sm:text-sm font-medium text-[#4b5c57]">State *</label>
          <input
            value={loc.stateName}
            onChange={(e) => updateField({ stateName: e.target.value })}
            className={`mt-1 ${inputCls}`}
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-xs sm:text-sm font-medium text-[#4b5c57]">
            Formatted Address
          </label>
          <input
            value={loc.formattedAddress}
            onChange={(e) => updateField({ formattedAddress: e.target.value })}
            placeholder="Full formatted street, area, city, state, PIN"
            className={`mt-1 ${inputCls}`}
          />
        </div>
      </div>

      {loc.latitude !== null && loc.longitude !== null && (
        <p className="text-xs text-[#64736F]">
          GPS Coordinates: <strong>{loc.latitude}, {loc.longitude}</strong>
        </p>
      )}

      {locError && (
        <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-red-800 border border-red-200">
          {locError}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <button
          type="button"
          onClick={confirmLocation}
          className={`inline-flex min-h-[46px] items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition ${
            loc.confirmed
              ? "bg-[#E7F2EF] text-[#0F625D] border border-[#0F625D]"
              : "bg-[#0F625D] text-white hover:bg-[#084C48]"
          }`}
        >
          <CheckCircle2 className="h-4 w-4" />
          {loc.confirmed ? "Location Confirmed ✓" : "Confirm Location"}
        </button>

        {loc.confirmed && (
          <span className="text-xs sm:text-sm font-medium text-[#0F625D] break-words">
            {[loc.houseFlatNo, loc.streetLocality, loc.cityName, loc.pinCode]
              .filter(Boolean)
              .join(", ")}
          </span>
        )}
      </div>
    </div>
  );
}
