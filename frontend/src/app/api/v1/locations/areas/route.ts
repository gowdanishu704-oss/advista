import { NextResponse } from "next/server";
import { Country, State, City } from "country-state-city";
import {
  resolveCityCoordinates,
  getSeedLocalitiesForCity,
  haversineKm,
  TargetArea,
} from "@/lib/geoTargeting";

function findNearestKnownCity(lat: number, lng: number): {
  cityName: string;
  stateName: string;
  countryCode: string;
  countryName: string;
  distanceKm: number;
} | null {
  const allCities = City.getAllCities();
  let best: {
    name: string;
    stateCode: string;
    countryCode: string;
    distanceKm: number;
  } | null = null;

  for (const c of allCities) {
    if (!c.latitude || !c.longitude) continue;
    const cLat = Number(c.latitude);
    const cLng = Number(c.longitude);
    if (!Number.isFinite(cLat) || !Number.isFinite(cLng)) continue;
    // Fast bounding pre-filter (~2 degrees ~ 220 km) before haversine
    if (Math.abs(cLat - lat) > 2.5 || Math.abs(cLng - lng) > 2.5) continue;
    const dist = haversineKm(lat, lng, cLat, cLng);
    if (!best || dist < best.distanceKm) {
      best = {
        name: c.name,
        stateCode: c.stateCode,
        countryCode: c.countryCode,
        distanceKm: dist,
      };
    }
  }

  if (!best) return null;
  const countryObj = Country.getCountryByCode(best.countryCode);
  const stateObj = State.getStateByCodeAndCountry(best.stateCode, best.countryCode);
  return {
    cityName: best.name,
    stateName: stateObj?.name || best.stateCode,
    countryCode: best.countryCode,
    countryName: countryObj?.name || best.countryCode,
    distanceKm: best.distanceKm,
  };
}

async function fetchNominatimAutocomplete(
  query: string,
  cityName: string,
  countryCode: string,
  center: { lat: number; lng: number }
): Promise<TargetArea[]> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 1800);
    const viewbox = [
      (center.lng - 0.35).toFixed(4),
      (center.lat + 0.35).toFixed(4),
      (center.lng + 0.35).toFixed(4),
      (center.lat - 0.35).toFixed(4),
    ].join(",");
    const params = new URLSearchParams({
      q: `${query}, ${cityName}`,
      format: "jsonv2",
      addressdetails: "1",
      limit: "6",
      countrycodes: countryCode.toLowerCase(),
      viewbox,
    });
    const res = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
      headers: { "User-Agent": "AdvistaCampaignBuilder/1.0" },
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!res.ok) return [];
    const items = (await res.json()) as Array<{
      place_id: number;
      display_name: string;
      name?: string;
      lat: string;
      lon: string;
      address?: {
        suburb?: string;
        neighbourhood?: string;
        quarter?: string;
        city_district?: string;
        town?: string;
        city?: string;
      };
    }>;

    return items
      .map((item) => {
        const localityName =
          item.address?.neighbourhood ||
          item.address?.suburb ||
          item.address?.quarter ||
          item.name ||
          item.display_name.split(",")[0].trim();
        return {
          name: localityName,
          placeId: `osm_${item.place_id}`,
          lat: Number(Number(item.lat).toFixed(6)),
          lng: Number(Number(item.lon).toFixed(6)),
          source: "search" as const,
        };
      })
      .filter((x) => x.name && Number.isFinite(x.lat) && Number.isFinite(x.lng));
  } catch {
    return [];
  }
}

async function fetchNominatimReverse(
  lat: number,
  lng: number
): Promise<{
  locality?: string;
  city?: string;
  state?: string;
  countryCode?: string;
  countryName?: string;
  placeId?: string;
} | null> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 1800);
    const params = new URLSearchParams({
      lat: String(lat),
      lon: String(lng),
      format: "jsonv2",
      addressdetails: "1",
    });
    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?${params.toString()}`, {
      headers: { "User-Agent": "AdvistaCampaignBuilder/1.0" },
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!res.ok) return null;
    const data = (await res.json()) as {
      place_id?: number;
      name?: string;
      address?: {
        neighbourhood?: string;
        suburb?: string;
        quarter?: string;
        residential?: string;
        city_district?: string;
        city?: string;
        town?: string;
        village?: string;
        state?: string;
        country?: string;
        country_code?: string;
      };
    };
    const addr = data.address;
    if (!addr) return null;
    const locality =
      addr.neighbourhood ||
      addr.suburb ||
      addr.quarter ||
      addr.residential ||
      addr.city_district ||
      data.name ||
      addr.city ||
      addr.town ||
      addr.village;
    return {
      locality,
      city: addr.city || addr.town || addr.village,
      state: addr.state,
      countryCode: addr.country_code?.toUpperCase(),
      countryName: addr.country,
      placeId: data.place_id ? `osm_${data.place_id}` : undefined,
    };
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const mode = searchParams.get("mode") || "autocomplete";
    const countryInput = searchParams.get("country") || "";
    const stateInput = searchParams.get("state") || "";
    const cityInput = searchParams.get("city") || "";

    // Reverse geocoding for "Drop a pin" and "Use my live location"
    if (mode === "reverse") {
      const lat = Number(searchParams.get("lat"));
      const lng = Number(searchParams.get("lng"));
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
        return NextResponse.json(
          { error: { code: "VALIDATION_ERROR", message: "Valid latitude and longitude coordinates are required." } },
          { status: 400 }
        );
      }

      const googleKey = process.env.GOOGLE_MAPS_API_KEY;
      const mapboxToken = process.env.MAPBOX_ACCESS_TOKEN;

      let resolvedLocality: string | undefined;
      let resolvedCity: string | undefined;
      let resolvedState: string | undefined;
      let resolvedCountryCode: string | undefined;
      let resolvedCountryName: string | undefined;
      let placeId = `pin_${lat.toFixed(4)}_${lng.toFixed(4)}`;

      // 1. Live Google Geocoding if configured
      if (googleKey) {
        try {
          const gRes = await fetch(
            `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${encodeURIComponent(googleKey)}`
          );
          if (gRes.ok) {
            const gJson = await gRes.json();
            const first = gJson?.results?.[0];
            if (first?.address_components) {
              placeId = first.place_id || placeId;
              for (const comp of first.address_components as Array<{ long_name: string; short_name: string; types: string[] }>) {
                if (!resolvedLocality && (comp.types.includes("sublocality_level_1") || comp.types.includes("neighborhood"))) {
                  resolvedLocality = comp.long_name;
                }
                if (!resolvedCity && comp.types.includes("locality")) {
                  resolvedCity = comp.long_name;
                }
                if (!resolvedState && comp.types.includes("administrative_area_level_1")) {
                  resolvedState = comp.long_name;
                }
                if (!resolvedCountryCode && comp.types.includes("country")) {
                  resolvedCountryCode = comp.short_name;
                  resolvedCountryName = comp.long_name;
                }
              }
            }
          }
        } catch {
          // Fall back cleanly below
        }
      } else if (mapboxToken) {
        try {
          const mRes = await fetch(
            `https://api.mapbox.com/geocoding/v5/mapbox.places/${lng},${lat}.json?types=neighborhood,locality,place,region,country&access_token=${encodeURIComponent(mapboxToken)}`
          );
          if (mRes.ok) {
            const mJson = await mRes.json();
            const features = (mJson?.features || []) as Array<{ id: string; text: string; short_code?: string; place_type: string[] }>;
            for (const f of features) {
              if (!resolvedLocality && (f.place_type.includes("neighborhood") || f.place_type.includes("locality"))) {
                resolvedLocality = f.text;
                placeId = f.id;
              }
              if (!resolvedCity && f.place_type.includes("place")) resolvedCity = f.text;
              if (!resolvedState && f.place_type.includes("region")) resolvedState = f.text;
              if (!resolvedCountryName && f.place_type.includes("country")) {
                resolvedCountryName = f.text;
                resolvedCountryCode = f.short_code?.toUpperCase();
              }
            }
          }
        } catch {
          // Fall back cleanly below
        }
      }

      // 2. Nearest seeded locality check within 8 km
      if (!resolvedLocality) {
        const refCity = cityInput || findNearestKnownCity(lat, lng)?.cityName || "";
        if (refCity) {
          const seeds = getSeedLocalitiesForCity(refCity, { lat, lng });
          let closestSeed: { name: string; placeId: string; dist: number } | null = null;
          for (const s of seeds) {
            const dist = haversineKm(lat, lng, s.lat, s.lng);
            if (!closestSeed || dist < closestSeed.dist) {
              closestSeed = { name: s.name, placeId: s.placeId, dist };
            }
          }
          if (closestSeed && closestSeed.dist <= 6) {
            resolvedLocality = closestSeed.name;
            placeId = closestSeed.placeId;
          }
        }
      }

      // 3. Nominatim reverse geocode fallback if no paid API key
      if (!resolvedLocality) {
        const nom = await fetchNominatimReverse(lat, lng);
        if (nom) {
          resolvedLocality = nom.locality || resolvedLocality;
          resolvedCity = nom.city || resolvedCity;
          resolvedState = nom.state || resolvedState;
          resolvedCountryCode = nom.countryCode || resolvedCountryCode;
          resolvedCountryName = nom.countryName || resolvedCountryName;
          if (nom.placeId) placeId = nom.placeId;
        }
      }

      // 4. Deterministic country-state-city nearest city fallback
      if (!resolvedCity || !resolvedState || !resolvedCountryName) {
        const nearestCity = findNearestKnownCity(lat, lng);
        if (nearestCity) {
          resolvedCity = resolvedCity || nearestCity.cityName;
          resolvedState = resolvedState || nearestCity.stateName;
          resolvedCountryCode = resolvedCountryCode || nearestCity.countryCode;
          resolvedCountryName = resolvedCountryName || nearestCity.countryName;
        }
      }

      const finalCity = resolvedCity || cityInput || "Selected City";
      const finalState = resolvedState || stateInput || "";
      const finalCountryName = resolvedCountryName || countryInput || "";
      const finalLocality =
        resolvedLocality ||
        `${finalCity} (${lat.toFixed(3)}, ${lng.toFixed(3)})`;

      let outsideSelectedCity = false;
      if (cityInput.trim()) {
        const selectedCenter = resolveCityCoordinates(countryInput || "India", stateInput, cityInput);
        const distFromSelected = haversineKm(lat, lng, selectedCenter.lat, selectedCenter.lng);
        const sameCityName =
          resolvedCity &&
          resolvedCity.toLowerCase() === selectedCenter.cityName.toLowerCase();
        outsideSelectedCity = !sameCityName && distFromSelected > 45;
      }

      return NextResponse.json({
        success: true,
        location: {
          name: finalLocality,
          locality: finalLocality,
          city: finalCity,
          state: finalState,
          countryCode: resolvedCountryCode || "IN",
          countryName: finalCountryName,
          placeId,
          lat: Number(lat.toFixed(6)),
          lng: Number(lng.toFixed(6)),
          outsideSelectedCity,
        },
      });
    }

    // Autocomplete or city center metadata
    const centerInfo = resolveCityCoordinates(countryInput || "India", stateInput, cityInput || "Bengaluru");
    const q = (searchParams.get("q") || "").trim();

    if (!cityInput.trim()) {
      return NextResponse.json({
        success: true,
        cityCenter: { lat: centerInfo.lat, lng: centerInfo.lng },
        suggestions: [],
      });
    }

    const googleKey = process.env.GOOGLE_MAPS_API_KEY;
    const mapboxToken = process.env.MAPBOX_ACCESS_TOKEN;
    let suggestions: TargetArea[] = [];

    if (googleKey && q.length >= 2) {
      try {
        const acRes = await fetch(
          `https://maps.googleapis.com/maps/api/place/autocomplete/json?input=${encodeURIComponent(
            `${q}, ${centerInfo.cityName}`
          )}&components=country:${centerInfo.countryCode.toLowerCase()}&location=${centerInfo.lat},${centerInfo.lng}&radius=35000&key=${encodeURIComponent(googleKey)}`
        );
        if (acRes.ok) {
          const acJson = await acRes.json();
          const preds = (acJson?.predictions || []).slice(0, 5) as Array<{
            place_id: string;
            structured_formatting?: { main_text?: string };
            description: string;
          }>;
          const details = await Promise.all(
            preds.map(async (p) => {
              const dRes = await fetch(
                `https://maps.googleapis.com/maps/api/place/details/json?place_id=${encodeURIComponent(
                  p.place_id
                )}&fields=geometry,name&key=${encodeURIComponent(googleKey)}`
              );
              if (!dRes.ok) return null;
              const dJson = await dRes.json();
              const loc = dJson?.result?.geometry?.location;
              if (!loc) return null;
              return {
                name: p.structured_formatting?.main_text || dJson?.result?.name || p.description.split(",")[0],
                placeId: p.place_id,
                lat: Number(loc.lat),
                lng: Number(loc.lng),
                source: "search" as const,
              };
            })
          );
          suggestions = details.filter((d): d is NonNullable<typeof d> => d !== null);
        }
      } catch {
        // Fallback cleanly below
      }
    } else if (mapboxToken && q.length >= 2) {
      try {
        const mRes = await fetch(
          `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(
            `${q} ${centerInfo.cityName}`
          )}.json?country=${centerInfo.countryCode.toLowerCase()}&types=neighborhood,locality,place&proximity=${centerInfo.lng},${centerInfo.lat}&limit=6&access_token=${encodeURIComponent(mapboxToken)}`
        );
        if (mRes.ok) {
          const mJson = await mRes.json();
          suggestions = ((mJson?.features || []) as Array<{ id: string; text: string; center: [number, number] }>).map(
            (f) => ({
              name: f.text,
              placeId: f.id,
              lat: Number(f.center[1]),
              lng: Number(f.center[0]),
              source: "search" as const,
            })
          );
        }
      } catch {
        // Fallback cleanly below
      }
    }

    if (suggestions.length === 0) {
      const seedMatches = getSeedLocalitiesForCity(
        centerInfo.cityName,
        { lat: centerInfo.lat, lng: centerInfo.lng },
        q
      ).map((item) => ({
        ...item,
        source: "search" as const,
      }));
      suggestions = seedMatches;

      if (q.length >= 2 && suggestions.length === 0) {
        const osmResults = await fetchNominatimAutocomplete(
          q,
          centerInfo.cityName,
          centerInfo.countryCode,
          { lat: centerInfo.lat, lng: centerInfo.lng }
        );
        const seen = new Set(suggestions.map((s) => s.name.toLowerCase()));
        for (const item of osmResults) {
          if (!seen.has(item.name.toLowerCase())) {
            seen.add(item.name.toLowerCase());
            suggestions.push(item);
          }
        }
      }
    }

    return NextResponse.json({
      success: true,
      cityCenter: {
        lat: centerInfo.lat,
        lng: centerInfo.lng,
        city: centerInfo.cityName,
        state: centerInfo.stateName,
        countryCode: centerInfo.countryCode,
      },
      suggestions: suggestions.slice(0, 8),
    });
  } catch (error) {
    console.error("GET /api/v1/locations/areas error:", error);
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to resolve hyper-local areas" } },
      { status: 500 }
    );
  }
}
