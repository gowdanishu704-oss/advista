import { NextResponse } from "next/server";
import { Country, State, City } from "country-state-city";

export interface LocationCountry {
  code: string;
  name: string;
}

export interface LocationState {
  code: string;
  name: string;
}

const COUNTRY_ALIASES: Record<string, string> = {
  uae: "AE",
  uk: "GB",
  usa: "US",
  us: "US",
};

// Module-level cached country list (250 countries, sorted alphabetically)
const ALL_COUNTRIES: LocationCountry[] = Country.getAllCountries()
  .map((c) => ({
    code: c.isoCode,
    name: c.name,
  }))
  .sort((a, b) => a.name.localeCompare(b.name));

const COUNTRY_BY_CODE = new Map<string, LocationCountry>(
  ALL_COUNTRIES.map((c) => [c.code.toUpperCase(), c])
);

const COUNTRY_BY_NAME = new Map<string, LocationCountry>(
  ALL_COUNTRIES.map((c) => [c.name.toLowerCase(), c])
);

function resolveCountry(query: string): LocationCountry | null {
  const trimmed = query.trim();
  if (!trimmed) return null;

  const lower = trimmed.toLowerCase();
  const aliasCode = COUNTRY_ALIASES[lower];
  if (aliasCode) {
    return COUNTRY_BY_CODE.get(aliasCode) || null;
  }

  return (
    COUNTRY_BY_CODE.get(trimmed.toUpperCase()) ||
    COUNTRY_BY_NAME.get(lower) ||
    null
  );
}

function getSortedStates(countryCode: string): LocationState[] {
  return State.getStatesOfCountry(countryCode)
    .map((s) => ({
      code: s.isoCode,
      name: s.name,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

function getSortedCities(countryCode: string, stateCode?: string): string[] {
  const rawCities = stateCode
    ? City.getCitiesOfState(countryCode, stateCode)
    : City.getCitiesOfCountry(countryCode) || [];

  const unique = new Set<string>();
  for (const c of rawCities) {
    if (c.name) {
      unique.add(c.name);
    }
  }
  return Array.from(unique).sort((a, b) => a.localeCompare(b));
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const countryParam = searchParams.get("country") || searchParams.get("countryCode");
    const stateParam = searchParams.get("state") || searchParams.get("stateCode");
    const includeDefaultCities = searchParams.get("includeDefaultCities") === "true";

    // No country specified -> return full country list
    if (!countryParam) {
      return NextResponse.json(
        {
          success: true,
          countries: ALL_COUNTRIES,
        },
        {
          headers: {
            "Cache-Control": "public, max-age=86400, stale-while-revalidate=86400",
          },
        }
      );
    }

    const country = resolveCountry(countryParam);
    if (!country) {
      return NextResponse.json(
        {
          success: true,
          country: null,
          states: [],
          cities: [],
        },
        { status: 200 }
      );
    }

    const states = getSortedStates(country.code);

    // If state parameter is specified, resolve state and return its cities
    if (stateParam !== null && stateParam.trim() !== "") {
      const trimmedState = stateParam.trim();
      const lowerState = trimmedState.toLowerCase();
      const matchedState =
        states.find((s) => s.code.toLowerCase() === lowerState) ||
        states.find((s) => s.name.toLowerCase() === lowerState) ||
        null;

      const cities = matchedState
        ? getSortedCities(country.code, matchedState.code)
        : states.length === 0
          ? getSortedCities(country.code)
          : [];

      return NextResponse.json(
        {
          success: true,
          country,
          state: matchedState,
          states,
          cities,
        },
        {
          headers: {
            "Cache-Control": "public, max-age=86400, stale-while-revalidate=86400",
          },
        }
      );
    }

    // Only country specified: return states, and optionally default cities for the first state (or country)
    let cities: string[] = [];
    const defaultState: string = states[0]?.name || "";

    if (includeDefaultCities) {
      if (states.length > 0) {
        cities = getSortedCities(country.code, states[0].code);
      } else {
        cities = getSortedCities(country.code);
      }
    } else if (states.length === 0) {
      cities = getSortedCities(country.code);
    }

    return NextResponse.json(
      {
        success: true,
        country,
        states,
        defaultState,
        cities,
      },
      {
        headers: {
          "Cache-Control": "public, max-age=86400, stale-while-revalidate=86400",
        },
      }
    );
  } catch (error) {
    console.error("Locations API error:", error);
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to load location data" } },
      { status: 500 }
    );
  }
}
