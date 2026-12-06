"use client";

// Shared Google Maps JavaScript API + Places API (New) + Geocoding loader & Indian address parser.
// Reads NEXT_PUBLIC_GOOGLE_MAPS_API_KEY exclusively from environment variables.

export interface ParsedIndianAddress {
  formattedAddress: string;
  streetLocality: string;
  landmark: string;
  cityName: string;
  stateName: string;
  pinCode: string;
}

export interface GoogleMapsModules {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  maps: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  marker: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  places: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  geocoding: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  MarkerClass: any;
}

export type MapsErrorKind =
  | "BILLING"
  | "PERMISSION"
  | "ZERO_RESULTS"
  | "NETWORK"
  | "INVALID_REQUEST"
  | "UNKNOWN";

export interface ClassifiedMapsError {
  kind: MapsErrorKind;
  isBilling: boolean;
  isPermission: boolean;
  isFatalToService: boolean;
  userMessage: string;
}

let cachedLoadPromise: Promise<GoogleMapsModules> | null = null;
let globalAuthFailureMessage: string | null = null;
const authFailureListeners = new Set<(message: string) => void>();

export function getGoogleMapsApiKey(): string {
  return process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() || "";
}

export function subscribeMapsAuthFailure(cb: (message: string) => void): () => void {
  if (globalAuthFailureMessage) {
    cb(globalAuthFailureMessage);
  }
  authFailureListeners.add(cb);
  return () => {
    authFailureListeners.delete(cb);
  };
}

function notifyAuthFailure(message: string) {
  globalAuthFailureMessage = message;
  for (const listener of authFailureListeners) {
    listener(message);
  }
}

export function classifyGoogleMapsError(
  err: unknown,
  serviceLabel: "Maps" | "Places Autocomplete" | "Geocoding"
): ClassifiedMapsError {
  const raw =
    err instanceof Error
      ? err.message
      : typeof err === "object" && err !== null && "message" in err
      ? String((err as { message: unknown }).message)
      : String(err || "");
  const code =
    typeof err === "object" && err !== null && "code" in err
      ? String((err as { code: unknown }).code)
      : "";
  const status =
    typeof err === "object" && err !== null && "status" in err
      ? String((err as { status: unknown }).status)
      : "";
  const combined = `${code} ${status} ${raw}`.toLowerCase();

  if (combined.includes("zero_results") || combined.includes("no results")) {
    return {
      kind: "ZERO_RESULTS",
      isBilling: false,
      isPermission: false,
      isFatalToService: false,
      userMessage: "",
    };
  }

  const isBilling =
    combined.includes("billing") ||
    combined.includes("enable billing") ||
    combined.includes("billingnotenabled") ||
    combined.includes("over_query_limit");

  if (isBilling) {
    return {
      kind: "BILLING",
      isBilling: true,
      isPermission: true,
      isFatalToService: true,
      userMessage:
        serviceLabel === "Geocoding"
          ? "Google Cloud Billing is required for Geocoding auto-fill. Your map coordinates are preserved — please enter or confirm your address & PIN below."
          : serviceLabel === "Places Autocomplete"
          ? "Google Cloud Billing is required on this project for Places Autocomplete. Please enter your address & PIN manually below."
          : "Google Cloud Billing is required on this Google Cloud project to render Google Maps. Manual address & PIN entry is ready below.",
    };
  }

  const isPermission =
    combined.includes("request_denied") ||
    combined.includes("permission_denied") ||
    combined.includes("not authorized") ||
    combined.includes("api_key") ||
    combined.includes("apinotactivated") ||
    combined.includes("apitargetblocked") ||
    combined.includes("referer") ||
    combined.includes("referernotallowed") ||
    combined.includes("not activated") ||
    combined.includes("403");

  if (isPermission) {
    return {
      kind: "PERMISSION",
      isBilling: false,
      isPermission: true,
      isFatalToService: true,
      userMessage: `${serviceLabel} is not authorized or enabled for this Google Cloud API key/domain. Please use manual address & PIN entry below.`,
    };
  }

  const isNetwork =
    combined.includes("network") ||
    combined.includes("failed to fetch") ||
    combined.includes("timeout") ||
    combined.includes("timed out") ||
    combined.includes("offline");

  if (isNetwork) {
    return {
      kind: "NETWORK",
      isBilling: false,
      isPermission: false,
      isFatalToService: false,
      userMessage: `Could not reach ${serviceLabel} due to a network error. Manual address entry remains available below.`,
    };
  }

  const isInvalid =
    combined.includes("invalid_request") || combined.includes("invalid_argument");

  if (isInvalid) {
    return {
      kind: "INVALID_REQUEST",
      isBilling: false,
      isPermission: false,
      isFatalToService: false,
      userMessage: `Please enter a fuller locality name or fill in your street address and 6-digit PIN below.`,
    };
  }

  return {
    kind: "UNKNOWN",
    isBilling: false,
    isPermission: false,
    isFatalToService: false,
    userMessage:
      serviceLabel === "Geocoding"
        ? "Could not auto-fill address for this pin — your coordinates are kept and you can edit fields below."
        : `${serviceLabel} is temporarily unavailable. You can adjust fields manually below.`,
  };
}

/**
 * Watches a rendered Google Map container for Google's `.gm-err-container` overlay
 * (e.g. BillingNotEnabledMapError or RefererNotAllowedMapError) and switches cleanly to fallback.
 */
export function observeGoogleMapContainerError(
  container: HTMLElement,
  onError: (msg: string) => void
): () => void {
  const check = () => {
    const errEl = container.querySelector(".gm-err-container, .gm-err-title, .gm-err-message");
    if (errEl) {
      const txt = (container.textContent || "").toLowerCase();
      const msg = txt.includes("billing")
        ? "Google Cloud Billing must be enabled on this project to display Google Maps tiles. Manual address & PIN entry is active below."
        : "Google Maps could not load for this key/referrer configuration. Manual address & PIN entry is active below.";
      notifyAuthFailure(msg);
      onError(msg);
      return true;
    }
    return false;
  };

  if (check()) return () => {};

  const observer = new MutationObserver(() => {
    if (check()) {
      observer.disconnect();
    }
  });
  observer.observe(container, { childList: true, subtree: true });
  return () => observer.disconnect();
}

export function loadGoogleMapsModules(): Promise<GoogleMapsModules> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Google Maps can only load in the browser."));
  }

  if (globalAuthFailureMessage) {
    return Promise.reject(new Error(globalAuthFailureMessage));
  }

  const apiKey = getGoogleMapsApiKey();
  if (!apiKey) {
    return Promise.reject(new Error("NEXT_PUBLIC_GOOGLE_MAPS_API_KEY is not configured."));
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const win = window as any;

  const importRequiredLibraries = async (): Promise<GoogleMapsModules> => {
    if (!win.google?.maps?.importLibrary) {
      throw new Error("Google Maps importLibrary is unavailable.");
    }
    const [maps, marker, places, geocoding] = await Promise.all([
      win.google.maps.importLibrary("maps"),
      win.google.maps.importLibrary("marker").catch(() => null),
      win.google.maps.importLibrary("places").catch(() => null),
      win.google.maps.importLibrary("geocoding").catch(() => null),
    ]);
    const MarkerClass = win.google?.maps?.Marker || marker?.Marker || maps?.Marker || null;
    return { maps, marker, places, geocoding, MarkerClass };
  };

  if (win.google?.maps?.importLibrary) {
    return importRequiredLibraries();
  }

  if (cachedLoadPromise) {
    return cachedLoadPromise;
  }

  cachedLoadPromise = new Promise<GoogleMapsModules>((resolve, reject) => {
    win.gm_authFailure = () => {
      const msg =
        "Google Maps authentication or Cloud Billing check failed — please verify Billing/API restrictions in Google Cloud Console. Manual address entry is active below.";
      notifyAuthFailure(msg);
      cachedLoadPromise = null;
      reject(new Error(msg));
    };

    const existing = document.getElementById("care-saathi-gmaps-js") as HTMLScriptElement | null;
    if (existing) {
      const checkReady = () => {
        importRequiredLibraries().then(resolve).catch((err) => {
          cachedLoadPromise = null;
          reject(err);
        });
      };
      if (win.google?.maps?.importLibrary) {
        checkReady();
      } else {
        existing.addEventListener("load", checkReady, { once: true });
        existing.addEventListener(
          "error",
          () => {
            cachedLoadPromise = null;
            reject(new Error("Failed to load Google Maps script; manual address fallback is active."));
          },
          { once: true }
        );
      }
      return;
    }

    const callbackName = "__careSaathiGoogleMapsInit";
    const timeoutId = window.setTimeout(() => {
      cachedLoadPromise = null;
      reject(new Error("Google Maps timed out while loading; manual address fallback is active."));
    }, 12000);

    win[callbackName] = () => {
      window.clearTimeout(timeoutId);
      importRequiredLibraries().then(resolve).catch((err) => {
        cachedLoadPromise = null;
        reject(err);
      });
    };

    const script = document.createElement("script");
    script.id = "care-saathi-gmaps-js";
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(
      apiKey
    )}&loading=async&v=weekly&libraries=places,marker&callback=${callbackName}`;
    script.async = true;
    script.defer = true;
    script.onerror = () => {
      window.clearTimeout(timeoutId);
      cachedLoadPromise = null;
      reject(new Error("Google Maps failed to load; manual address fallback is active."));
    };
    document.head.appendChild(script);
  });

  return cachedLoadPromise;
}

/**
 * Normalizes both Google Places API (New) `AddressComponent` (`longText`)
 * and Geocoder `address_components` (`long_name`) into structured Indian fields.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function extractIndianAddressParts(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  components: any[] | undefined | null,
  formattedAddress: string | undefined | null,
  fallbackCity: string,
  fallbackState: string
): ParsedIndianAddress {
  let streetNumber = "";
  let route = "";
  let sublocality2 = "";
  let sublocality1 = "";
  let neighborhood = "";
  let locality = "";
  let district = "";
  let state = "";
  let pin = "";
  let poiLandmark = "";

  for (const comp of components || []) {
    const types: string[] = Array.isArray(comp?.types) ? comp.types : [];
    const longVal: string = comp?.longText || comp?.long_name || "";
    if (!longVal) continue;

    if (types.includes("street_number")) {
      streetNumber = longVal;
    } else if (types.includes("route")) {
      route = route ? `${route}, ${longVal}` : longVal;
    } else if (types.includes("sublocality_level_2")) {
      sublocality2 = sublocality2 ? `${sublocality2}, ${longVal}` : longVal;
    } else if (types.includes("sublocality_level_1") || types.includes("sublocality")) {
      if (!sublocality1) sublocality1 = longVal;
    } else if (types.includes("neighborhood")) {
      if (!neighborhood) neighborhood = longVal;
    } else if (types.includes("locality")) {
      locality = longVal;
    } else if (types.includes("administrative_area_level_3") || types.includes("postal_town")) {
      if (!district) district = longVal;
    } else if (types.includes("administrative_area_level_1")) {
      state = longVal;
    } else if (types.includes("postal_code")) {
      const cleaned = longVal.replace(/\D/g, "");
      if (cleaned.length === 6) pin = cleaned;
    } else if (types.includes("point_of_interest") || types.includes("establishment")) {
      if (!poiLandmark) poiLandmark = longVal;
    }
  }

  const streetParts = [
    [streetNumber, route].filter(Boolean).join(" ").trim(),
    sublocality2,
    sublocality1 || neighborhood,
  ].filter(Boolean);

  const uniqueStreetParts = Array.from(new Set(streetParts));
  const resolvedCity = locality || district || fallbackCity;
  const resolvedState = state || fallbackState;

  return {
    formattedAddress: formattedAddress?.trim() || "",
    streetLocality: uniqueStreetParts.join(", "),
    landmark: poiLandmark,
    cityName: resolvedCity,
    stateName: resolvedState,
    pinCode: pin,
  };
}
