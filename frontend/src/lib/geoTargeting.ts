import { Country, State, City } from "country-state-city";

export type RadiusKmOption = 1 | 3 | 5 | 10 | 25;

export const ALLOWED_RADIUS_KM: RadiusKmOption[] = [1, 3, 5, 10, 25];
export const DEFAULT_RADIUS_KM: RadiusKmOption = 3;
export const MAX_TARGET_AREAS = 10;

export interface TargetArea {
  name: string;
  placeId?: string;
  lat: number;
  lng: number;
  source?: "search" | "pin" | "live";
}

export interface CampaignLocationPayload {
  country: string;
  state: string;
  city: string;
  areas: TargetArea[];
  radiusKm: number;
}

export interface MetaCustomLocation {
  latitude: number;
  longitude: number;
  radius: number;
  distance_unit: "kilometer";
}

export interface MetaCityLocation {
  key: string;
  name: string;
  region?: string;
  country?: string;
}

export interface MetaGeoLocations {
  custom_locations?: MetaCustomLocation[];
  cities?: MetaCityLocation[];
}

export interface LocalitySeedEntry {
  name: string;
  placeId: string;
  lat: number;
  lng: number;
}

const CITY_LOCALITIES: Record<string, LocalitySeedEntry[]> = {
  bengaluru: [
    { name: "Koramangala", placeId: "loc_blr_koramangala", lat: 12.9352, lng: 77.6245 },
    { name: "Indiranagar", placeId: "loc_blr_indiranagar", lat: 12.9784, lng: 77.6408 },
    { name: "HSR Layout", placeId: "loc_blr_hsr", lat: 12.9121, lng: 77.6446 },
    { name: "Whitefield", placeId: "loc_blr_whitefield", lat: 12.9698, lng: 77.75 },
    { name: "Jayanagar", placeId: "loc_blr_jayanagar", lat: 12.9308, lng: 77.5838 },
    { name: "Malleshwaram", placeId: "loc_blr_malleshwaram", lat: 13.0068, lng: 77.5692 },
    { name: "Electronic City", placeId: "loc_blr_ecity", lat: 12.8452, lng: 77.6602 },
    { name: "JP Nagar", placeId: "loc_blr_jpnagar", lat: 12.9063, lng: 77.5857 },
    { name: "Hebbal", placeId: "loc_blr_hebbal", lat: 13.0354, lng: 77.5988 },
    { name: "Marathahalli", placeId: "loc_blr_marathahalli", lat: 12.9592, lng: 77.6974 },
    { name: "MG Road", placeId: "loc_blr_mgroad", lat: 12.9756, lng: 77.6066 },
    { name: "BTM Layout", placeId: "loc_blr_btm", lat: 12.9166, lng: 77.6101 },
    { name: "Yelahanka", placeId: "loc_blr_yelahanka", lat: 13.1007, lng: 77.5963 },
    { name: "Rajajinagar", placeId: "loc_blr_rajajinagar", lat: 12.9982, lng: 77.553 },
  ],
  bangalore: [],
  mumbai: [
    { name: "Bandra West", placeId: "loc_bom_bandra", lat: 19.0596, lng: 72.8295 },
    { name: "Andheri West", placeId: "loc_bom_andheri", lat: 19.1364, lng: 72.8296 },
    { name: "Lower Parel", placeId: "loc_bom_lowerparel", lat: 18.9977, lng: 72.8376 },
    { name: "Powai", placeId: "loc_bom_powai", lat: 19.1176, lng: 72.906 },
    { name: "Juhu", placeId: "loc_bom_juhu", lat: 19.1075, lng: 72.8263 },
    { name: "Colaba", placeId: "loc_bom_colaba", lat: 18.9067, lng: 72.8147 },
    { name: "BKC (Bandra Kurla Complex)", placeId: "loc_bom_bkc", lat: 19.0653, lng: 72.868 },
    { name: "Dadar", placeId: "loc_bom_dadar", lat: 19.0178, lng: 72.8478 },
    { name: "Worli", placeId: "loc_bom_worli", lat: 19.0166, lng: 72.8152 },
    { name: "Malad West", placeId: "loc_bom_malad", lat: 19.1874, lng: 72.8484 },
  ],
  delhi: [
    { name: "Connaught Place", placeId: "loc_del_cp", lat: 28.6315, lng: 77.2167 },
    { name: "Hauz Khas", placeId: "loc_del_hk", lat: 28.5494, lng: 77.2001 },
    { name: "Saket", placeId: "loc_del_saket", lat: 28.5245, lng: 77.2066 },
    { name: "Dwarka", placeId: "loc_del_dwarka", lat: 28.5921, lng: 77.046 },
    { name: "Greater Kailash", placeId: "loc_del_gk", lat: 28.5482, lng: 77.2345 },
    { name: "Lajpat Nagar", placeId: "loc_del_lajpat", lat: 28.5677, lng: 77.2433 },
    { name: "Karol Bagh", placeId: "loc_del_karol", lat: 28.6514, lng: 77.1907 },
    { name: "Vasant Kunj", placeId: "loc_del_vasant", lat: 28.5205, lng: 77.1594 },
    { name: "Rohini", placeId: "loc_del_rohini", lat: 28.7383, lng: 77.0822 },
  ],
  "new delhi": [],
  hyderabad: [
    { name: "Gachibowli", placeId: "loc_hyd_gachibowli", lat: 17.4401, lng: 78.3489 },
    { name: "HITEC City", placeId: "loc_hyd_hitec", lat: 17.4435, lng: 78.3772 },
    { name: "Banjara Hills", placeId: "loc_hyd_banjara", lat: 17.4156, lng: 78.4347 },
    { name: "Jubilee Hills", placeId: "loc_hyd_jubilee", lat: 17.4326, lng: 78.4071 },
    { name: "Madhapur", placeId: "loc_hyd_madhapur", lat: 17.4483, lng: 78.3915 },
    { name: "Kondapur", placeId: "loc_hyd_kondapur", lat: 17.4622, lng: 78.3568 },
    { name: "Kukatpally", placeId: "loc_hyd_kukatpally", lat: 17.4948, lng: 78.3996 },
  ],
  chennai: [
    { name: "Adyar", placeId: "loc_maa_adyar", lat: 13.0012, lng: 80.2565 },
    { name: "Anna Nagar", placeId: "loc_maa_annanagar", lat: 13.085, lng: 80.2101 },
    { name: "T. Nagar", placeId: "loc_maa_tnagar", lat: 13.0418, lng: 80.2341 },
    { name: "Velachery", placeId: "loc_maa_velachery", lat: 12.9815, lng: 80.218 },
    { name: "Nungambakkam", placeId: "loc_maa_nungambakkam", lat: 13.0569, lng: 80.2425 },
    { name: "Mylapore", placeId: "loc_maa_mylapore", lat: 13.0368, lng: 80.2676 },
  ],
  pune: [
    { name: "Koregaon Park", placeId: "loc_pnq_kp", lat: 18.5362, lng: 73.894 },
    { name: "Hinjewadi", placeId: "loc_pnq_hinjewadi", lat: 18.5913, lng: 73.7389 },
    { name: "Baner", placeId: "loc_pnq_baner", lat: 18.559, lng: 73.7868 },
    { name: "Kothrud", placeId: "loc_pnq_kothrud", lat: 18.5074, lng: 73.8077 },
    { name: "Viman Nagar", placeId: "loc_pnq_viman", lat: 18.5679, lng: 73.9143 },
    { name: "Kharadi", placeId: "loc_pnq_kharadi", lat: 18.5515, lng: 73.9348 },
    { name: "Aundh", placeId: "loc_pnq_aundh", lat: 18.558, lng: 73.8075 },
  ],
  kolkata: [
    { name: "Park Street", placeId: "loc_ccu_parkst", lat: 22.5513, lng: 88.3526 },
    { name: "Salt Lake", placeId: "loc_ccu_saltlake", lat: 22.5867, lng: 88.4173 },
    { name: "New Town", placeId: "loc_ccu_newtown", lat: 22.5826, lng: 88.481 },
    { name: "Ballygunge", placeId: "loc_ccu_ballygunge", lat: 22.528, lng: 88.3659 },
  ],
  ahmedabad: [
    { name: "SG Highway", placeId: "loc_amd_sg", lat: 23.0258, lng: 72.5075 },
    { name: "Satellite", placeId: "loc_amd_satellite", lat: 23.0262, lng: 72.5245 },
    { name: "Navrangpura", placeId: "loc_amd_navrangpura", lat: 23.037, lng: 72.5612 },
    { name: "Prahlad Nagar", placeId: "loc_amd_prahlad", lat: 23.0124, lng: 72.512 },
  ],
  dubai: [
    { name: "Downtown Dubai", placeId: "loc_dxb_downtown", lat: 25.1972, lng: 55.2744 },
    { name: "Dubai Marina", placeId: "loc_dxb_marina", lat: 25.0805, lng: 55.1403 },
    { name: "Business Bay", placeId: "loc_dxb_bbay", lat: 25.185, lng: 55.265 },
    { name: "Jumeirah", placeId: "loc_dxb_jumeirah", lat: 25.2116, lng: 55.2435 },
  ],
  london: [
    { name: "Soho", placeId: "loc_lon_soho", lat: 51.5136, lng: -0.1365 },
    { name: "Shoreditch", placeId: "loc_lon_shoreditch", lat: 51.5229, lng: -0.0778 },
    { name: "Canary Wharf", placeId: "loc_lon_canary", lat: 51.5054, lng: -0.0235 },
    { name: "Kensington", placeId: "loc_lon_kensington", lat: 51.4988, lng: -0.1749 },
  ],
  "new york": [
    { name: "Midtown Manhattan", placeId: "loc_nyc_midtown", lat: 40.7549, lng: -73.984 },
    { name: "SoHo", placeId: "loc_nyc_soho", lat: 40.7233, lng: -74.003 },
    { name: "Williamsburg", placeId: "loc_nyc_williamsburg", lat: 40.7081, lng: -73.9571 },
    { name: "Upper East Side", placeId: "loc_nyc_ues", lat: 40.7736, lng: -73.9566 },
  ],
};
CITY_LOCALITIES.bangalore = CITY_LOCALITIES.bengaluru;
CITY_LOCALITIES["new delhi"] = CITY_LOCALITIES.delhi;

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function resolveCountryIso(countryInput: string): { code: string; name: string } | null {
  const trimmed = countryInput.trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  const all = Country.getAllCountries();
  const byCode = all.find((c) => c.isoCode.toLowerCase() === lower);
  if (byCode) return { code: byCode.isoCode, name: byCode.name };
  const byName = all.find((c) => c.name.toLowerCase() === lower);
  if (byName) return { code: byName.isoCode, name: byName.name };
  return null;
}

export function resolveCityCoordinates(
  countryInput: string,
  stateInput: string,
  cityInput: string
): { lat: number; lng: number; cityName: string; stateName: string; countryCode: string; countryName: string } {
  const resolvedCountry = resolveCountryIso(countryInput);
  const countryCode = resolvedCountry?.code || "IN";
  const countryName = resolvedCountry?.name || countryInput || "India";

  const states = State.getStatesOfCountry(countryCode);
  const matchedState =
    states.find(
      (s) =>
        s.name.toLowerCase() === stateInput.trim().toLowerCase() ||
        s.isoCode.toLowerCase() === stateInput.trim().toLowerCase()
    ) || null;

  const rawCities = matchedState
    ? City.getCitiesOfState(countryCode, matchedState.isoCode)
    : City.getCitiesOfCountry(countryCode) || [];

  const targetCityLower = cityInput.trim().toLowerCase();
  const matchedCity =
    rawCities.find((c) => c.name.toLowerCase() === targetCityLower) ||
    rawCities.find((c) => c.name.toLowerCase().includes(targetCityLower)) ||
    null;

  if (matchedCity && matchedCity.latitude && matchedCity.longitude) {
    return {
      lat: Number(matchedCity.latitude),
      lng: Number(matchedCity.longitude),
      cityName: matchedCity.name,
      stateName: matchedState?.name || stateInput,
      countryCode,
      countryName,
    };
  }

  // Known seed fallback for aliases like Bengaluru/Bangalore
  const seedList = CITY_LOCALITIES[targetCityLower];
  if (seedList && seedList.length > 0) {
    return {
      lat: seedList[0].lat,
      lng: seedList[0].lng,
      cityName: cityInput || "Bengaluru",
      stateName: matchedState?.name || stateInput,
      countryCode,
      countryName,
    };
  }

  // Fallback to Bengaluru default center if unknown
  return {
    lat: 12.9716,
    lng: 77.5946,
    cityName: cityInput || "Bengaluru",
    stateName: matchedState?.name || stateInput || "Karnataka",
    countryCode,
    countryName,
  };
}

export function getSeedLocalitiesForCity(
  cityInput: string,
  center: { lat: number; lng: number },
  query = ""
): LocalitySeedEntry[] {
  const key = cityInput.trim().toLowerCase();
  const curated = CITY_LOCALITIES[key];
  const baseList: LocalitySeedEntry[] =
    curated && curated.length > 0
      ? curated
      : [
          {
            name: `${cityInput} Central`,
            placeId: `loc_${key.replace(/[^a-z0-9]/g, "_")}_central`,
            lat: Number(center.lat.toFixed(4)),
            lng: Number(center.lng.toFixed(4)),
          },
          {
            name: `${cityInput} North`,
            placeId: `loc_${key.replace(/[^a-z0-9]/g, "_")}_north`,
            lat: Number((center.lat + 0.025).toFixed(4)),
            lng: Number(center.lng.toFixed(4)),
          },
          {
            name: `${cityInput} South`,
            placeId: `loc_${key.replace(/[^a-z0-9]/g, "_")}_south`,
            lat: Number((center.lat - 0.025).toFixed(4)),
            lng: Number(center.lng.toFixed(4)),
          },
          {
            name: `${cityInput} East`,
            placeId: `loc_${key.replace(/[^a-z0-9]/g, "_")}_east`,
            lat: Number(center.lat.toFixed(4)),
            lng: Number((center.lng + 0.028).toFixed(4)),
          },
          {
            name: `${cityInput} West`,
            placeId: `loc_${key.replace(/[^a-z0-9]/g, "_")}_west`,
            lat: Number(center.lat.toFixed(4)),
            lng: Number((center.lng - 0.028).toFixed(4)),
          },
          {
            name: `${cityInput} Business District`,
            placeId: `loc_${key.replace(/[^a-z0-9]/g, "_")}_cbd`,
            lat: Number((center.lat + 0.012).toFixed(4)),
            lng: Number((center.lng + 0.014).toFixed(4)),
          },
        ];

  const q = query.trim().toLowerCase();
  if (!q) return baseList.slice(0, 8);
  return baseList.filter((item) => item.name.toLowerCase().includes(q)).slice(0, 8);
}

export function validateAndNormalizeLocationTargeting(
  rawLocation: Partial<CampaignLocationPayload> | undefined,
  platform: string
):
  | {
      valid: true;
      normalized: CampaignLocationPayload;
      metaGeoLocations?: MetaGeoLocations;
    }
  | {
      valid: false;
      message: string;
    } {
  const isGoogleOnly = platform === "Google Ads";
  const countryRaw = (rawLocation?.country || "").trim();
  const state = (rawLocation?.state || "").trim();
  const city = (rawLocation?.city || "").trim();
  const resolvedCountry = resolveCountryIso(countryRaw);
  const countryCode = resolvedCountry?.code || countryRaw || "IN";

  if (isGoogleOnly) {
    return {
      valid: true,
      normalized: {
        country: countryCode,
        state,
        city,
        areas: [],
        radiusKm: DEFAULT_RADIUS_KM,
      },
    };
  }

  const radiusKm = Number(rawLocation?.radiusKm ?? DEFAULT_RADIUS_KM);
  if (!Number.isFinite(radiusKm) || radiusKm < 1 || radiusKm > 80) {
    return {
      valid: false,
      message: "Meta custom location radius must be at least 1 km and at most 80 km.",
    };
  }

  const rawAreas = Array.isArray(rawLocation?.areas) ? rawLocation!.areas : [];
  if (rawAreas.length > MAX_TARGET_AREAS) {
    return {
      valid: false,
      message: `You can target at most ${MAX_TARGET_AREAS} areas per campaign.`,
    };
  }

  const areas: TargetArea[] = [];
  for (const area of rawAreas) {
    const lat = Number(area?.lat);
    const lng = Number(area?.lng);
    const name = typeof area?.name === "string" ? area.name.trim() : "";
    if (!name || !Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return {
        valid: false,
        message: "Each selected target area must include a valid name and geographic coordinates.",
      };
    }
    areas.push({
      name,
      placeId: typeof area.placeId === "string" ? area.placeId : undefined,
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      source: area.source === "live" || area.source === "pin" ? area.source : "search",
    });
  }

  const metaGeoLocations: MetaGeoLocations =
    areas.length > 0
      ? {
          custom_locations: areas.map((a) => ({
            latitude: a.lat,
            longitude: a.lng,
            radius: Math.max(1, Math.round(radiusKm)),
            distance_unit: "kilometer",
          })),
        }
      : city
        ? {
            cities: [
              {
                key: city.toLowerCase().replace(/[^a-z0-9]+/g, "_"),
                name: city,
                region: state || undefined,
                country: countryCode,
              },
            ],
          }
        : {};

  return {
    valid: true,
    normalized: {
      country: countryCode,
      state,
      city,
      areas,
      radiusKm: Math.max(1, Math.round(radiusKm)),
    },
    metaGeoLocations,
  };
}
