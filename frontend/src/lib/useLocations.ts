"use client";

import { useState, useEffect, useRef, useCallback } from "react";

export interface LocationCountry {
  code: string;
  name: string;
}

const FALLBACK_COUNTRIES: LocationCountry[] = [
  { code: "IN", name: "India" },
  { code: "US", name: "United States" },
  { code: "GB", name: "United Kingdom" },
  { code: "AE", name: "United Arab Emirates" },
];

// Client-side module caches so repeated switches are instant
let cachedCountries: LocationCountry[] | null = null;
let countriesPromise: Promise<LocationCountry[]> | null = null;
const statesCache = new Map<string, string[]>();
const citiesCache = new Map<string, string[]>();

function normalizeKey(value: string): string {
  return value.trim().toLowerCase();
}

export async function fetchAllCountries(): Promise<LocationCountry[]> {
  if (cachedCountries) return cachedCountries;
  if (countriesPromise) return countriesPromise;

  countriesPromise = fetch("/api/v1/locations")
    .then((res) => res.json())
    .then((data) => {
      if (data?.success && Array.isArray(data.countries) && data.countries.length > 0) {
        cachedCountries = data.countries;
        return data.countries as LocationCountry[];
      }
      return FALLBACK_COUNTRIES;
    })
    .catch(() => FALLBACK_COUNTRIES)
    .finally(() => {
      countriesPromise = null;
    });

  return countriesPromise;
}

export async function fetchStatesAndDefaultCities(country: string): Promise<{
  resolvedCountryName: string;
  states: string[];
  defaultState: string;
  cities: string[];
}> {
  const key = normalizeKey(country);
  if (!key) {
    return { resolvedCountryName: "", states: [], defaultState: "", cities: [] };
  }

  const cachedStates = statesCache.get(key);
  if (cachedStates !== undefined) {
    const defaultState = cachedStates[0] || "";
    const cityKey = `${key}::${normalizeKey(defaultState)}`;
    const cachedDefaultCities = citiesCache.get(cityKey);
    if (cachedDefaultCities !== undefined) {
      return {
        resolvedCountryName: country,
        states: cachedStates,
        defaultState,
        cities: cachedDefaultCities,
      };
    }
  }

  try {
    const params = new URLSearchParams({
      country: country.trim(),
      includeDefaultCities: "true",
    });
    const res = await fetch(`/api/v1/locations?${params.toString()}`);
    const data = await res.json();
    const resolvedName: string = data?.country?.name || country;
    const states: string[] = Array.isArray(data?.states)
      ? data.states.map((s: { name: string }) => s.name)
      : [];
    const defaultState: string = data?.defaultState || states[0] || "";
    const cities: string[] = Array.isArray(data?.cities) ? data.cities : [];

    statesCache.set(key, states);
    statesCache.set(normalizeKey(resolvedName), states);
    citiesCache.set(`${key}::${normalizeKey(defaultState)}`, cities);
    citiesCache.set(`${normalizeKey(resolvedName)}::${normalizeKey(defaultState)}`, cities);

    return { resolvedCountryName: resolvedName, states, defaultState, cities };
  } catch {
    return { resolvedCountryName: country, states: [], defaultState: "", cities: [] };
  }
}

export async function fetchStatesForCountry(country: string): Promise<string[]> {
  const key = normalizeKey(country);
  if (!key) return [];
  const cached = statesCache.get(key);
  if (cached !== undefined) return cached;

  try {
    const params = new URLSearchParams({ country: country.trim() });
    const res = await fetch(`/api/v1/locations?${params.toString()}`);
    const data = await res.json();
    const states: string[] = Array.isArray(data?.states)
      ? data.states.map((s: { name: string }) => s.name)
      : [];
    statesCache.set(key, states);
    if (data?.country?.name) {
      statesCache.set(normalizeKey(data.country.name), states);
    }
    if (states.length === 0 && Array.isArray(data?.cities)) {
      citiesCache.set(`${key}::`, data.cities);
    }
    return states;
  } catch {
    return [];
  }
}

export async function fetchCitiesForState(country: string, state: string): Promise<string[]> {
  const countryKey = normalizeKey(country);
  if (!countryKey) return [];
  const stateKey = normalizeKey(state);
  const cacheKey = `${countryKey}::${stateKey}`;
  const cached = citiesCache.get(cacheKey);
  if (cached !== undefined) return cached;

  try {
    const params = new URLSearchParams({ country: country.trim() });
    if (state.trim()) {
      params.set("state", state.trim());
    }
    const res = await fetch(`/api/v1/locations?${params.toString()}`);
    const data = await res.json();
    const cities: string[] = Array.isArray(data?.cities) ? data.cities : [];
    citiesCache.set(cacheKey, cities);
    if (data?.country?.name) {
      citiesCache.set(`${normalizeKey(data.country.name)}::${stateKey}`, cities);
    }
    return cities;
  } catch {
    return [];
  }
}

interface UseLocationsParams {
  country: string;
  state: string;
}

export function useLocations({ country, state }: UseLocationsParams) {
  const [countries, setCountries] = useState<LocationCountry[]>(
    () => cachedCountries || FALLBACK_COUNTRIES
  );
  const [states, setStates] = useState<string[]>(() => {
    const cached = statesCache.get(normalizeKey(country));
    if (cached !== undefined) return cached;
    return state ? [state] : [];
  });
  const [cities, setCities] = useState<string[]>(() => {
    const cached = citiesCache.get(`${normalizeKey(country)}::${normalizeKey(state)}`);
    return cached !== undefined ? cached : [];
  });
  const [isLoadingStates, setIsLoadingStates] = useState(false);
  const [isLoadingCities, setIsLoadingCities] = useState(false);

  const actionSeqRef = useRef(0);

  // Load all countries once on mount
  useEffect(() => {
    let active = true;
    fetchAllCountries().then((list) => {
      if (active && list.length > 0) {
        setCountries(list);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Keep states & cities synchronized with active country + state
  useEffect(() => {
    let active = true;

    if (!country) {
      Promise.resolve().then(() => {
        if (!active) return;
        setStates([]);
        setCities([]);
        setIsLoadingStates(false);
        setIsLoadingCities(false);
      });
      return () => {
        active = false;
      };
    }

    const countryKey = normalizeKey(country);
    const stateKey = normalizeKey(state);
    const hasCachedStates = statesCache.has(countryKey);
    const hasCachedCities = citiesCache.has(`${countryKey}::${stateKey}`);

    Promise.all([
      fetchStatesForCountry(country),
      fetchCitiesForState(country, state),
    ]).then(([loadedStates, loadedCities]) => {
      if (!active) return;
      setStates(loadedStates);
      setCities(loadedCities);
      setIsLoadingStates(false);
      setIsLoadingCities(false);
    });

    if (!hasCachedStates || !hasCachedCities) {
      Promise.resolve().then(() => {
        if (!active) return;
        if (!hasCachedStates) setIsLoadingStates(true);
        if (!hasCachedCities) setIsLoadingCities(true);
      });
    }

    return () => {
      active = false;
    };
  }, [country, state]);

  const selectCountry = useCallback(
    async (
      newCountry: string,
      callbacks: {
        onCountry: (val: string) => void;
        onState: (val: string) => void;
        onCity: (val: string) => void;
      }
    ) => {
      const seq = ++actionSeqRef.current;
      callbacks.onCountry(newCountry);
      setIsLoadingStates(true);
      setIsLoadingCities(true);

      const { resolvedCountryName, states: nextStates, defaultState, cities: nextCities } =
        await fetchStatesAndDefaultCities(newCountry);

      if (actionSeqRef.current !== seq) return;

      if (resolvedCountryName && resolvedCountryName !== newCountry) {
        callbacks.onCountry(resolvedCountryName);
      }
      setStates(nextStates);
      setCities(nextCities);
      callbacks.onState(defaultState);
      callbacks.onCity(nextCities[0] || "");
      setIsLoadingStates(false);
      setIsLoadingCities(false);
    },
    []
  );

  const selectState = useCallback(
    async (
      currentCountry: string,
      newState: string,
      callbacks: {
        onState: (val: string) => void;
        onCity: (val: string) => void;
      }
    ) => {
      const seq = ++actionSeqRef.current;
      callbacks.onState(newState);
      setIsLoadingCities(true);

      const nextCities = await fetchCitiesForState(currentCountry, newState);
      if (actionSeqRef.current !== seq) return;

      setCities(nextCities);
      callbacks.onCity(nextCities[0] || "");
      setIsLoadingCities(false);
    },
    []
  );

  return {
    countries,
    states,
    cities,
    isLoadingStates,
    isLoadingCities,
    selectCountry,
    selectState,
  };
}
